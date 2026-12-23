import {
	BadRequestException,
	ConflictException,
	ForbiddenException,
	Injectable,
	NotFoundException,
} from "@nestjs/common"
import { and, desc, eq, inArray, type SQL } from "drizzle-orm"

import type {
	Driver,
	DriverStatus,
	RegisterDriverInput,
	ReviewDriverInput,
	ToggleDriverOnlineInput,
	UpdateDriverLocationInput,
} from "@repo/contracts"
import {
	drivers,
	notifications,
	queueAuditLogs,
	queueEntries,
	todas,
	users,
} from "@repo/db/schema"

import { db } from "@/common/database/database.client"
import { sendTransactionalEmail } from "@/common/email/transactional-email"

function toNullableNumber(value: string | number | null | undefined): number | null {
	if (value === null || value === undefined || value === "") return null
	const parsed = typeof value === "number" ? value : Number(value)
	return Number.isFinite(parsed) ? parsed : null
}

function mapDriverRow(row: typeof drivers.$inferSelect): Driver {
	return {
		id: row.id,
		userId: row.userId,
		todaId: row.todaId,
		licenseNumber: row.licenseNumber,
		tricycleNumber: row.tricycleNumber,
		membershipNumber: row.membershipNumber ?? null,
		vehicleInfo: row.vehicleInfo ?? null,
		status: row.status,
		isOnline: row.isOnline,
		currentLat: toNullableNumber(row.currentLat),
		currentLng: toNullableNumber(row.currentLng),
		locationUpdatedAt: row.locationUpdatedAt ?? null,
		postTripAvailableUntil: row.postTripAvailableUntil ?? null,
		averageRating: toNullableNumber(row.averageRating),
		reviewedById: row.reviewedById ?? null,
		reviewedAt: row.reviewedAt ?? null,
		rejectionReason: row.rejectionReason ?? null,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt,
	}
}

export interface ListDriversFilter {
	todaId?: number
	status?: DriverStatus
	isOnline?: boolean
}

@Injectable()
export class DriversService {
	async list(
		filter: ListDriversFilter,
		requesterUserId: string,
		isAdmin: boolean
	): Promise<Driver[]> {
		const conditions: SQL[] = []

		if (!isAdmin) {
			const ownedTodas = await db
				.select({ id: todas.id })
				.from(todas)
				.where(eq(todas.applicantUserId, requesterUserId))
			const ownedIds = ownedTodas.map(row => row.id)

			if (ownedIds.length === 0) {
				return []
			}

			if (filter.todaId !== undefined) {
				if (!ownedIds.includes(filter.todaId)) {
					throw new ForbiddenException("Officers can only view drivers belonging to their own TODA")
				}
				conditions.push(eq(drivers.todaId, filter.todaId))
			} else {
				conditions.push(inArray(drivers.todaId, ownedIds))
			}
		} else if (filter.todaId !== undefined) {
			conditions.push(eq(drivers.todaId, filter.todaId))
		}

		if (filter.status !== undefined) {
			conditions.push(eq(drivers.status, filter.status))
		}

		if (filter.isOnline !== undefined) {
			conditions.push(eq(drivers.isOnline, filter.isOnline))
		}

		const rows =
			conditions.length > 0
				? await db
						.select()
						.from(drivers)
						.where(and(...conditions))
						.orderBy(desc(drivers.createdAt))
				: await db.select().from(drivers).orderBy(desc(drivers.createdAt))

		return rows.map(mapDriverRow)
	}

	async register(input: RegisterDriverInput, userId: string): Promise<Driver> {
		const [toda] = await db.select().from(todas).where(eq(todas.id, input.todaId)).limit(1)
		if (!toda) {
			throw new NotFoundException(`TODA #${input.todaId} not found`)
		}

		if (toda.status !== "approved") {
			throw new BadRequestException({
				code: "TODA_NOT_APPROVED",
				message: `Cannot apply to TODA "${toda.name}" because its status is "${toda.status}"`,
				todaId: toda.id,
				todaStatus: toda.status,
			})
		}

		const [existingDriver] = await db
			.select({ id: drivers.id })
			.from(drivers)
			.where(eq(drivers.userId, userId))
			.limit(1)

		if (existingDriver) {
			throw new ConflictException({
				code: "DRIVER_ALREADY_REGISTERED",
				message: "Driver account is already registered to a TODA",
			})
		}

		const [created] = await db
			.insert(drivers)
			.values({
				userId,
				todaId: input.todaId,
				licenseNumber: input.licenseNumber,
				tricycleNumber: input.tricycleNumber,
				membershipNumber: input.membershipNumber ?? null,
				vehicleInfo: input.vehicleInfo ?? null,
				status: "pending",
				isOnline: false,
			})
			.returning()

		return mapDriverRow(created!)
	}

	async review(
		input: ReviewDriverInput,
		reviewerUserId: string,
		isAdmin: boolean
	): Promise<Driver> {
		const [existing] = await db.select().from(drivers).where(eq(drivers.id, input.id)).limit(1)
		if (!existing) {
			throw new NotFoundException(`Driver #${input.id} not found`)
		}

		if (!isAdmin) {
			const [toda] = await db
				.select({ id: todas.id, applicantUserId: todas.applicantUserId })
				.from(todas)
				.where(eq(todas.id, existing.todaId))
				.limit(1)

			if (!toda || toda.applicantUserId !== reviewerUserId) {
				throw new ForbiddenException("Officers can only manage drivers belonging to their own TODA")
			}
		}

		if (input.status === "rejected" && !input.rejectionReason?.trim()) {
			throw new BadRequestException("Rejection reason is required when rejecting a driver")
		}

		const now = new Date()
		const shouldForceOffline =
			input.status === "suspended" || input.status === "inactive" || input.status === "rejected"

		const [updated] = await db
			.update(drivers)
			.set({
				status: input.status,
				isOnline: shouldForceOffline ? false : existing.isOnline,
				postTripAvailableUntil: shouldForceOffline ? null : existing.postTripAvailableUntil,
				reviewedById: reviewerUserId,
				reviewedAt: now,
				rejectionReason:
					input.status === "rejected" ? (input.rejectionReason?.trim() ?? null) : null,
				updatedAt: now,
			})
			.where(eq(drivers.id, input.id))
			.returning()

		if (shouldForceOffline) {
			await this.removeDriverFromQueue(existing.id, existing.todaId, reviewerUserId, input.status)
		}

		const mapped = mapDriverRow(updated!)

		if (input.status === "approved" || input.status === "rejected") {
			await this.notifyReviewOutcome(mapped, input.status)
		}

		return mapped
	}

	async updateLocation(userId: string, input: UpdateDriverLocationInput): Promise<Driver> {
		const [existing] = await db.select().from(drivers).where(eq(drivers.userId, userId)).limit(1)
		if (!existing) {
			throw new NotFoundException("Driver profile not found")
		}

		const now = new Date()
		const [updated] = await db
			.update(drivers)
			.set({
				currentLat: input.lat.toFixed(7),
				currentLng: input.lng.toFixed(7),
				locationUpdatedAt: now,
				updatedAt: now,
			})
			.where(eq(drivers.id, existing.id))
			.returning()

		return mapDriverRow(updated!)
	}

	async toggleOnline(userId: string, input: ToggleDriverOnlineInput): Promise<Driver> {
		const [existing] = await db.select().from(drivers).where(eq(drivers.userId, userId)).limit(1)
		if (!existing) {
			throw new NotFoundException("Driver profile not found")
		}

		const now = new Date()
		const [updated] = await db
			.update(drivers)
			.set({
				isOnline: input.isOnline,
				postTripAvailableUntil: input.isOnline ? existing.postTripAvailableUntil : null,
				updatedAt: now,
			})
			.where(eq(drivers.id, existing.id))
			.returning()

		if (!input.isOnline) {
			await this.removeDriverFromQueue(existing.id, existing.todaId, userId, "went_offline")
		}

		return mapDriverRow(updated!)
	}

	private async removeDriverFromQueue(
		driverId: number,
		todaId: number,
		performedById: string,
		reason: string
	): Promise<void> {
		const removedEntries = await db
			.delete(queueEntries)
			.where(eq(queueEntries.driverId, driverId))
			.returning()

		for (const entry of removedEntries) {
			await db.insert(queueAuditLogs).values({
				todaId,
				terminalId: entry.terminalId ?? null,
				driverId,
				action: "removed_from_queue",
				previousPosition: entry.position,
				newPosition: null,
				reason,
				performedById,
			})
		}
	}

	private async notifyReviewOutcome(
		driver: Driver,
		outcome: "approved" | "rejected"
	): Promise<void> {
		const [driverUser] = await db
			.select({ email: users.email, name: users.name })
			.from(users)
			.where(eq(users.id, driver.userId))
			.limit(1)

		const title =
			outcome === "approved"
				? "Your eTODA driver application has been approved"
				: "Update on your eTODA driver application"

		const body =
			outcome === "approved"
				? `Congratulations! Your driver profile (${driver.tricycleNumber}) is approved. You can now go online and join your terminal queue.`
				: `Your driver application (${driver.tricycleNumber}) was rejected.${driver.rejectionReason ? ` Reason: ${driver.rejectionReason}` : ""}`

		await db.insert(notifications).values({
			userId: driver.userId,
			type: "account",
			title,
			body,
			data: { driverId: driver.id, todaId: driver.todaId, status: outcome },
		})

		if (driverUser?.email) {
			await sendTransactionalEmail({
				to: driverUser.email,
				subject: title,
				text: body,
				html: `<p>${body}</p>`,
				kind: `driver-${outcome}`,
			})
		}
	}
}
