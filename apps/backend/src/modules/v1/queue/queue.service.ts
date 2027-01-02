import {
	BadRequestException,
	ConflictException,
	ForbiddenException,
	Inject,
	Injectable,
	NotFoundException,
	Optional,
} from "@nestjs/common"
import { and, asc, desc, eq, gte, inArray, isNull, lte, type SQL } from "drizzle-orm"

import type {
	JoinQueueInput,
	OverrideQueueInput,
	QueueAuditLog,
	QueueEntry,
	QueueSnapshot,
} from "@repo/contracts"
import {
	bookingDispatchAttempts,
	bookings,
	DEFAULT_TODA_SETTINGS,
	drivers,
	queueAuditLogs,
	queueEntries,
	terminals,
	todas,
	users,
	type BookingStatus,
} from "@repo/db/schema"

import { db } from "@/common/database/database.client"
import { REALTIME_PUBLISHER, type RealtimePublisher } from "@/common/realtime/realtime.types"
import { GeofenceService } from "@/modules/v1/terminals/geofence.service"

export const ACTIVE_BOOKING_STATUSES: readonly BookingStatus[] = [
	"assigned",
	"accepted",
	"en_route",
	"onboard",
	"in_progress",
]

/** Booking states in which dispatch may still assign a driver. */
export const DISPATCHABLE_BOOKING_STATUSES: readonly BookingStatus[] = ["requested", "pending"]

export interface QueueAssignmentResult {
	driverId: number
	bookingId: number
	terminalId: number
	queuePosition: number
	acceptWindowSec: number
	timeoutAt: Date
}

export interface ListQueueAuditLogsFilter {
	todaId?: number
	terminalId?: number
	driverId?: number
	action?: string
	from?: Date
	to?: Date
	limit?: number
	offset?: number
}

export interface QueueActor {
	userId: string
	isAdmin: boolean
}

/**
 * Pure helper: returns entries reordered so `driverId` sits at 1-based `newPosition`,
 * with all positions normalized to contiguous `1..n`.
 */
export function computeReorderedQueue<T extends { driverId: number; position: number }>(
	entries: readonly T[],
	driverId: number,
	newPosition: number
): Array<T & { position: number }> {
	const sorted = [...entries].sort((a, b) => a.position - b.position)
	const idx = sorted.findIndex(item => item.driverId === driverId)
	if (idx === -1) {
		throw new NotFoundException(`Driver #${driverId} is not currently in this queue`)
	}

	const [target] = sorted.splice(idx, 1)
	const clampedIndex = Math.min(Math.max(newPosition - 1, 0), sorted.length)
	sorted.splice(clampedIndex, 0, target!)

	return sorted.map((item, i) => ({
		...item,
		position: i + 1,
	}))
}

function mapQueueEntry(row: typeof queueEntries.$inferSelect): QueueEntry {
	return {
		id: row.id,
		todaId: row.todaId,
		terminalId: row.terminalId ?? null,
		driverId: row.driverId,
		position: row.position,
		isActive: row.isActive,
		joinedAt: row.joinedAt,
		updatedAt: row.updatedAt,
	}
}

function mapQueueAuditLog(row: typeof queueAuditLogs.$inferSelect): QueueAuditLog {
	return {
		id: row.id,
		todaId: row.todaId,
		terminalId: row.terminalId ?? null,
		driverId: row.driverId,
		bookingId: row.bookingId ?? null,
		action: row.action,
		previousPosition: row.previousPosition ?? null,
		newPosition: row.newPosition ?? null,
		reason: row.reason ?? null,
		metadata:
			row.metadata && typeof row.metadata === "object"
				? (row.metadata as Record<string, unknown>)
				: null,
		performedById: row.performedById ?? null,
		createdAt: row.createdAt,
	}
}

@Injectable()
export class QueueService {
	constructor(
		private readonly geofenceService: GeofenceService,
		@Optional() @Inject(REALTIME_PUBLISHER) private readonly realtime?: RealtimePublisher
	) {}

	private async emitQueueUpdated(terminalId: number | null | undefined): Promise<void> {
		if (!terminalId || !this.realtime) return
		await this.realtime.publishQueueUpdated(terminalId)
	}

	async getQueue(terminalId: number): Promise<QueueEntry[]> {
		const rows = await db
			.select()
			.from(queueEntries)
			.where(and(eq(queueEntries.terminalId, terminalId), eq(queueEntries.isActive, true)))
			.orderBy(asc(queueEntries.position))

		return rows.map((row, idx) => ({
			...mapQueueEntry(row),
			position: idx + 1,
		}))
	}

	/** Live queue for a caller who belongs to or manages the terminal's TODA. */
	async getQueueFor(terminalId: number, actor: QueueActor): Promise<QueueEntry[]> {
		const terminal = await this.findTerminal(terminalId)
		if (!actor.isAdmin) {
			const [driver] = await db
				.select({ todaId: drivers.todaId })
				.from(drivers)
				.where(eq(drivers.userId, actor.userId))
				.limit(1)
			if (driver?.todaId !== terminal.todaId) {
				await this.assertManagesToda(terminal.todaId, actor)
			}
		}
		return this.getQueue(terminalId)
	}

	async getSnapshot(terminalId: number, actor: QueueActor): Promise<QueueSnapshot> {
		const terminal = await this.findTerminal(terminalId)
		await this.assertManagesToda(terminal.todaId, actor)

		const rows = await db
			.select({
				entry: queueEntries,
				driverName: users.name,
				tricycleNumber: drivers.tricycleNumber,
				isOnline: drivers.isOnline,
			})
			.from(queueEntries)
			.innerJoin(drivers, eq(queueEntries.driverId, drivers.id))
			.innerJoin(users, eq(drivers.userId, users.id))
			.where(and(eq(queueEntries.terminalId, terminalId), eq(queueEntries.isActive, true)))
			.orderBy(asc(queueEntries.position))

		return {
			terminalId: terminal.id,
			todaId: terminal.todaId,
			terminalName: terminal.name,
			isActive: terminal.isActive,
			entries: rows.map((row, idx) => ({
				...mapQueueEntry(row.entry),
				position: idx + 1,
				driverName: row.driverName,
				tricycleNumber: row.tricycleNumber,
				isOnline: row.isOnline,
			})),
			generatedAt: new Date(),
		}
	}

	private async findTerminal(terminalId: number) {
		const [terminal] = await db
			.select()
			.from(terminals)
			.where(eq(terminals.id, terminalId))
			.limit(1)
		if (!terminal) throw new NotFoundException(`Terminal #${terminalId} not found`)
		return terminal
	}

	private async assertManagesToda(todaId: number, actor: QueueActor): Promise<void> {
		if (actor.isAdmin) return
		const [toda] = await db
			.select({ applicantUserId: todas.applicantUserId })
			.from(todas)
			.where(eq(todas.id, todaId))
			.limit(1)
		if (toda?.applicantUserId !== actor.userId) {
			throw new ForbiddenException("You can only access queues for your own TODA")
		}
	}

	async joinQueue(userId: string, input: JoinQueueInput): Promise<QueueEntry> {
		const [driver] = await db.select().from(drivers).where(eq(drivers.userId, userId)).limit(1)
		if (!driver) {
			throw new NotFoundException("Driver profile not found")
		}

		if (driver.status !== "approved") {
			throw new ForbiddenException({
				code: "DRIVER_NOT_APPROVED",
				message: "Only approved drivers can join a terminal queue",
			})
		}

		const [terminal] = await db
			.select()
			.from(terminals)
			.where(eq(terminals.id, input.terminalId))
			.limit(1)

		if (!terminal || !terminal.isActive) {
			throw new NotFoundException(`Active terminal #${input.terminalId} not found`)
		}

		if (driver.todaId !== terminal.todaId) {
			throw new ForbiddenException({
				code: "TODA_MISMATCH",
				message: "Driver cannot join a terminal belonging to another TODA",
			})
		}

		const [activeBooking] = await db
			.select({ id: bookings.id })
			.from(bookings)
			.where(
				and(
					eq(bookings.assignedDriverId, driver.id),
					inArray(bookings.status, [...ACTIVE_BOOKING_STATUSES])
				)
			)
			.limit(1)

		if (activeBooking) {
			throw new BadRequestException({
				code: "DRIVER_ON_ACTIVE_TRIP",
				message: "Cannot join queue while assigned to an active trip",
				bookingId: activeBooking.id,
			})
		}

		// Geofence check (FRE-92) using submitted GPS coordinates
		this.geofenceService.assertInsideGeofence(terminal, input.lat, input.lng)

		const now = new Date()

		const created = await db.transaction(async tx => {
			// Lock terminal row to serialize concurrent joins/assignments on this pilahan
			await tx
				.select({ id: terminals.id })
				.from(terminals)
				.where(eq(terminals.id, terminal.id))
				.for("update")

			const existingEntries = await tx
				.select()
				.from(queueEntries)
				.where(and(eq(queueEntries.terminalId, terminal.id), eq(queueEntries.isActive, true)))
				.orderBy(asc(queueEntries.position))
				.for("update")

			if (existingEntries.some(entry => entry.driverId === driver.id)) {
				throw new ConflictException({
					code: "ALREADY_IN_QUEUE",
					message: "Driver is already in this terminal queue",
				})
			}

			const [elsewhere] = await tx
				.select({ terminalId: queueEntries.terminalId })
				.from(queueEntries)
				.where(and(eq(queueEntries.todaId, terminal.todaId), eq(queueEntries.driverId, driver.id)))
				.limit(1)

			if (elsewhere) {
				throw new ConflictException({
					code: "ALREADY_IN_QUEUE",
					message: "Driver is already queued at another terminal",
					terminalId: elsewhere.terminalId,
				})
			}

			const nextPosition = existingEntries.length + 1

			const [created] = await tx
				.insert(queueEntries)
				.values({
					todaId: terminal.todaId,
					terminalId: terminal.id,
					driverId: driver.id,
					position: nextPosition,
					isActive: true,
					joinedAt: now,
					updatedAt: now,
				})
				.returning()

			await tx
				.update(drivers)
				.set({
					isOnline: true,
					postTripAvailableUntil: null,
					currentLat: input.lat.toFixed(7),
					currentLng: input.lng.toFixed(7),
					locationUpdatedAt: now,
					updatedAt: now,
				})
				.where(eq(drivers.id, driver.id))

			await tx.insert(queueAuditLogs).values({
				todaId: terminal.todaId,
				terminalId: terminal.id,
				driverId: driver.id,
				action: "joined",
				previousPosition: null,
				newPosition: nextPosition,
				performedById: userId,
			})

			return mapQueueEntry(created!)
		})
		this.realtime?.touchDriver(created.driverId)
		await this.emitQueueUpdated(created.terminalId)
		return created
	}

	async leaveQueue(userId: string, terminalId: number): Promise<{ success: boolean }> {
		const [driver] = await db.select().from(drivers).where(eq(drivers.userId, userId)).limit(1)
		if (!driver) {
			throw new NotFoundException("Driver profile not found")
		}

		const result = await db.transaction(async tx => {
			await tx
				.select({ id: terminals.id })
				.from(terminals)
				.where(eq(terminals.id, terminalId))
				.for("update")

			const entries = await tx
				.select()
				.from(queueEntries)
				.where(and(eq(queueEntries.terminalId, terminalId), eq(queueEntries.isActive, true)))
				.orderBy(asc(queueEntries.position))
				.for("update")

			const target = entries.find(entry => entry.driverId === driver.id)
			if (!target) {
				throw new NotFoundException("Driver is not currently in this terminal queue")
			}

			await tx.delete(queueEntries).where(eq(queueEntries.id, target.id))

			const remaining = entries.filter(entry => entry.id !== target.id)
			const now = new Date()
			for (let i = 0; i < remaining.length; i++) {
				const expectedPos = i + 1
				if (remaining[i]!.position !== expectedPos) {
					await tx
						.update(queueEntries)
						.set({ position: expectedPos, updatedAt: now })
						.where(eq(queueEntries.id, remaining[i]!.id))
				}
			}

			await tx.insert(queueAuditLogs).values({
				todaId: target.todaId,
				terminalId,
				driverId: driver.id,
				action: "left",
				previousPosition: target.position,
				newPosition: null,
				performedById: userId,
			})

			return { success: true }
		})
		await this.emitQueueUpdated(terminalId)
		return result
	}

	/**
	 * Atomically locks the terminal queue (`SELECT ... FOR UPDATE`), pops driver #1,
	 * re-indexes remaining drivers to 1..n, assigns the booking, and records both
	 * `booking_dispatch_attempt` and `queue_audit_log`.
	 */
	async assignNext(
		terminalId: number,
		bookingId: number,
		options: { excludeDriverIds?: number[]; performedById?: string } = {}
	): Promise<QueueAssignmentResult | null> {
		const excludeSet = new Set(options.excludeDriverIds ?? [])

		const assignment = await db.transaction(async tx => {
			const [terminal] = await tx
				.select()
				.from(terminals)
				.where(eq(terminals.id, terminalId))
				.for("update")

			if (!terminal) {
				throw new NotFoundException(`Terminal #${terminalId} not found`)
			}

			const entries = await tx
				.select()
				.from(queueEntries)
				.where(and(eq(queueEntries.terminalId, terminalId), eq(queueEntries.isActive, true)))
				.orderBy(asc(queueEntries.position))
				.for("update")

			const head = entries.find(entry => !excludeSet.has(entry.driverId))
			if (!head) {
				return null
			}

			const [toda] = await tx
				.select({ settings: todas.settings })
				.from(todas)
				.where(eq(todas.id, terminal.todaId))
				.limit(1)

			const [booking] = await tx
				.select({ status: bookings.status })
				.from(bookings)
				.where(eq(bookings.id, bookingId))
				.for("update")

			if (!booking || !DISPATCHABLE_BOOKING_STATUSES.includes(booking.status)) {
				return null
			}

			const acceptWindowSec =
				toda?.settings?.acceptWindowSec ?? DEFAULT_TODA_SETTINGS.acceptWindowSec
			const now = new Date()
			const timeoutAt = new Date(now.getTime() + acceptWindowSec * 1000)

			// Pop head from queue and re-index remaining to contiguous 1..n
			await tx.delete(queueEntries).where(eq(queueEntries.id, head.id))
			const remaining = entries.filter(entry => entry.id !== head.id)
			for (let i = 0; i < remaining.length; i++) {
				const expectedPos = i + 1
				if (remaining[i]!.position !== expectedPos) {
					await tx
						.update(queueEntries)
						.set({ position: expectedPos, updatedAt: now })
						.where(eq(queueEntries.id, remaining[i]!.id))
				}
			}

			await tx
				.update(bookings)
				.set({
					terminalId,
					assignedDriverId: head.driverId,
					status: "assigned",
					assignedAt: now,
					updatedAt: now,
				})
				.where(eq(bookings.id, bookingId))

			await tx.insert(bookingDispatchAttempts).values({
				bookingId,
				driverId: head.driverId,
				queuePosition: head.position,
				sentAt: now,
				timeoutAt,
			})

			await tx.insert(queueAuditLogs).values({
				todaId: terminal.todaId,
				terminalId,
				driverId: head.driverId,
				bookingId,
				action: "assigned",
				previousPosition: head.position,
				newPosition: null,
				performedById: options.performedById ?? null,
			})

			return {
				driverId: head.driverId,
				bookingId,
				terminalId,
				queuePosition: head.position,
				acceptWindowSec,
				timeoutAt,
			}
		})
		if (assignment) await this.emitQueueUpdated(assignment.terminalId)
		return assignment
	}

	async handleReject(
		bookingId: number,
		driverId: number,
		performedById?: string
	): Promise<QueueAssignmentResult | null> {
		return this.rotateAndReassign(bookingId, driverId, "pass", performedById)
	}

	async handleAcceptTimeout(bookingId: number): Promise<QueueAssignmentResult | null> {
		const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1)

		if (!booking || !booking.assignedDriverId || booking.status !== "assigned") {
			return null
		}

		return this.rotateAndReassign(bookingId, booking.assignedDriverId, "timeout")
	}

	private async rotateAndReassign(
		bookingId: number,
		driverId: number,
		response: "pass" | "timeout",
		performedById?: string
	): Promise<QueueAssignmentResult | null> {
		const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1)

		if (!booking) {
			throw new NotFoundException(`Booking #${bookingId} not found`)
		}

		const now = new Date()

		const [released] = await db
			.update(bookings)
			.set({ assignedDriverId: null, status: "requested", assignedAt: null, updatedAt: now })
			.where(
				and(
					eq(bookings.id, bookingId),
					eq(bookings.assignedDriverId, driverId),
					eq(bookings.status, "assigned")
				)
			)
			.returning({ id: bookings.id })

		if (!released) {
			return null
		}

		await db
			.update(bookingDispatchAttempts)
			.set({ response, respondedAt: now })
			.where(
				and(
					eq(bookingDispatchAttempts.bookingId, bookingId),
					eq(bookingDispatchAttempts.driverId, driverId),
					isNull(bookingDispatchAttempts.response)
				)
			)

		const priorAttempts = await db
			.select({ driverId: bookingDispatchAttempts.driverId })
			.from(bookingDispatchAttempts)
			.where(eq(bookingDispatchAttempts.bookingId, bookingId))

		const triedDriverIds = Array.from(new Set([...priorAttempts.map(a => a.driverId), driverId]))

		if (booking.terminalId) {
			// Rotate driver to the back of the terminal queue
			await this.sendDriverToEnd({
				terminalId: booking.terminalId,
				driverId,
				bookingId,
				action: response === "timeout" ? "rotated_timeout" : "rotated_reject",
				reason: response === "timeout" ? "Accept window expired" : "Driver passed/rejected",
				performedById,
			})

			const nextAssignment = await this.assignNext(booking.terminalId, bookingId, {
				excludeDriverIds: triedDriverIds,
				performedById,
			})

			if (nextAssignment) {
				return nextAssignment
			}
		}

		// No more eligible drivers -> mark booking unserved
		await db
			.update(bookings)
			.set({
				assignedDriverId: null,
				status: "unserved",
				updatedAt: now,
			})
			.where(
				and(
					eq(bookings.id, bookingId),
					inArray(bookings.status, [...DISPATCHABLE_BOOKING_STATUSES])
				)
			)

		return null
	}

	/**
	 * Places a driver at the back of a terminal queue, inserting them when they
	 * were previously popped for an assignment.
	 */
	async sendDriverToEnd(input: {
		terminalId: number
		driverId: number
		bookingId: number
		action: string
		reason: string
		performedById?: string
	}): Promise<QueueEntry> {
		const { terminalId, driverId, bookingId } = input

		const placed = await db.transaction(async tx => {
			const [terminal] = await tx
				.select()
				.from(terminals)
				.where(eq(terminals.id, terminalId))
				.for("update")

			if (!terminal) {
				throw new NotFoundException(`Terminal #${terminalId} not found`)
			}

			const entries = await tx
				.select()
				.from(queueEntries)
				.where(and(eq(queueEntries.terminalId, terminalId), eq(queueEntries.isActive, true)))
				.orderBy(asc(queueEntries.position))
				.for("update")

			const now = new Date()
			const existing = entries.find(e => e.driverId === driverId)
			let placed: QueueEntry

			if (existing) {
				const reordered = computeReorderedQueue(entries, driverId, entries.length)
				for (const item of reordered) {
					await tx
						.update(queueEntries)
						.set({ position: item.position, updatedAt: now })
						.where(eq(queueEntries.id, item.id))
				}
				placed = { ...mapQueueEntry(existing), position: entries.length }
			} else {
				const [inserted] = await tx
					.insert(queueEntries)
					.values({
						todaId: terminal.todaId,
						terminalId,
						driverId,
						position: entries.length + 1,
						isActive: true,
						joinedAt: now,
						updatedAt: now,
					})
					.returning()
				placed = mapQueueEntry(inserted!)
			}

			await tx.insert(queueAuditLogs).values({
				todaId: terminal.todaId,
				terminalId,
				driverId,
				bookingId,
				action: input.action,
				previousPosition: existing?.position ?? 1,
				newPosition: placed.position,
				reason: input.reason,
				performedById: input.performedById ?? null,
			})

			return placed
		})
		await this.emitQueueUpdated(terminalId)
		return placed
	}

	async restoreDriverToFront(
		terminalId: number,
		driverId: number,
		bookingId: number,
		reason: string,
		performedById?: string
	): Promise<QueueEntry> {
		const restored = await db.transaction(async tx => {
			const [terminal] = await tx
				.select()
				.from(terminals)
				.where(eq(terminals.id, terminalId))
				.for("update")

			if (!terminal) {
				throw new NotFoundException(`Terminal #${terminalId} not found`)
			}

			const entries = await tx
				.select()
				.from(queueEntries)
				.where(and(eq(queueEntries.terminalId, terminalId), eq(queueEntries.isActive, true)))
				.orderBy(asc(queueEntries.position))
				.for("update")

			const now = new Date()
			const existing = entries.find(e => e.driverId === driverId)

			if (existing) {
				const reordered = computeReorderedQueue(entries, driverId, 1)
				for (const item of reordered) {
					await tx
						.update(queueEntries)
						.set({ position: item.position, updatedAt: now })
						.where(eq(queueEntries.id, item.id))
				}
				await tx.insert(queueAuditLogs).values({
					todaId: terminal.todaId,
					terminalId,
					driverId,
					bookingId,
					action: "restored_front",
					previousPosition: existing.position,
					newPosition: 1,
					reason,
					performedById: performedById ?? null,
				})
				return { ...mapQueueEntry(existing), position: 1 }
			}

			for (const entry of entries) {
				await tx
					.update(queueEntries)
					.set({ position: entry.position + 1, updatedAt: now })
					.where(eq(queueEntries.id, entry.id))
			}

			const [inserted] = await tx
				.insert(queueEntries)
				.values({
					todaId: terminal.todaId,
					terminalId,
					driverId,
					position: 1,
					isActive: true,
					joinedAt: now,
					updatedAt: now,
				})
				.returning()

			await tx.insert(queueAuditLogs).values({
				todaId: terminal.todaId,
				terminalId,
				driverId,
				bookingId,
				action: "restored_front",
				previousPosition: null,
				newPosition: 1,
				reason,
				performedById: performedById ?? null,
			})

			return mapQueueEntry(inserted!)
		})
		await this.emitQueueUpdated(terminalId)
		return restored
	}

	/** Removes a driver from whichever terminal queue they are in and closes the gap. */
	async removeDriver(
		driverId: number,
		reason: string,
		performedById?: string | null
	): Promise<QueueEntry | null> {
		const [current] = await db
			.select()
			.from(queueEntries)
			.where(eq(queueEntries.driverId, driverId))
			.limit(1)
		if (!current) return null

		const removed = await db.transaction(async tx => {
			if (current.terminalId !== null) {
				await tx
					.select({ id: terminals.id })
					.from(terminals)
					.where(eq(terminals.id, current.terminalId))
					.for("update")
			}

			const [removed] = await tx
				.delete(queueEntries)
				.where(eq(queueEntries.id, current.id))
				.returning()
			if (!removed) return null

			if (removed.terminalId !== null) {
				const remaining = await tx
					.select()
					.from(queueEntries)
					.where(
						and(eq(queueEntries.terminalId, removed.terminalId), eq(queueEntries.isActive, true))
					)
					.orderBy(asc(queueEntries.position))
				const now = new Date()
				for (let i = 0; i < remaining.length; i++) {
					if (remaining[i]!.position !== i + 1) {
						await tx
							.update(queueEntries)
							.set({ position: i + 1, updatedAt: now })
							.where(eq(queueEntries.id, remaining[i]!.id))
					}
				}
			}

			await tx.insert(queueAuditLogs).values({
				todaId: removed.todaId,
				terminalId: removed.terminalId ?? null,
				driverId,
				action: "removed_from_queue",
				previousPosition: removed.position,
				newPosition: null,
				reason,
				performedById: performedById ?? null,
			})

			return mapQueueEntry(removed)
		})
		await this.emitQueueUpdated(removed?.terminalId)
		return removed
	}

	async overridePosition(
		input: OverrideQueueInput,
		officerUserId: string,
		isAdmin: boolean
	): Promise<QueueEntry[]> {
		const [terminal] = await db
			.select()
			.from(terminals)
			.where(eq(terminals.id, input.terminalId))
			.limit(1)

		if (!terminal) {
			throw new NotFoundException(`Terminal #${input.terminalId} not found`)
		}

		if (!isAdmin) {
			const [toda] = await db
				.select({ applicantUserId: todas.applicantUserId })
				.from(todas)
				.where(eq(todas.id, terminal.todaId))
				.limit(1)

			if (!toda || toda.applicantUserId !== officerUserId) {
				throw new ForbiddenException("Officers can only override queues for their own TODA")
			}
		}

		if (input.action === "reorder" && !input.newPosition) {
			throw new BadRequestException("newPosition is required when action is 'reorder'")
		}

		const updated = await db.transaction(async tx => {
			await tx
				.select({ id: terminals.id })
				.from(terminals)
				.where(eq(terminals.id, terminal.id))
				.for("update")

			const entries = await tx
				.select()
				.from(queueEntries)
				.where(and(eq(queueEntries.terminalId, terminal.id), eq(queueEntries.isActive, true)))
				.orderBy(asc(queueEntries.position))
				.for("update")

			const target = entries.find(entry => entry.driverId === input.driverId)
			if (!target) {
				throw new NotFoundException(`Driver #${input.driverId} is not in this terminal queue`)
			}

			const now = new Date()

			if (input.action === "force_remove") {
				await tx.delete(queueEntries).where(eq(queueEntries.id, target.id))
				const remaining = entries.filter(entry => entry.id !== target.id)
				const updated: QueueEntry[] = []

				for (let i = 0; i < remaining.length; i++) {
					const expectedPos = i + 1
					if (remaining[i]!.position !== expectedPos) {
						await tx
							.update(queueEntries)
							.set({ position: expectedPos, updatedAt: now })
							.where(eq(queueEntries.id, remaining[i]!.id))
					}
					updated.push({ ...mapQueueEntry(remaining[i]!), position: expectedPos })
				}

				await tx.insert(queueAuditLogs).values({
					todaId: terminal.todaId,
					terminalId: terminal.id,
					driverId: input.driverId,
					action: "override_force_remove",
					previousPosition: target.position,
					newPosition: null,
					reason: input.reason,
					performedById: officerUserId,
				})

				return updated
			}

			const reordered = computeReorderedQueue(entries, input.driverId, input.newPosition!)
			for (const item of reordered) {
				await tx
					.update(queueEntries)
					.set({ position: item.position, updatedAt: now })
					.where(eq(queueEntries.id, item.id))
			}

			const moved = reordered.find(item => item.driverId === input.driverId)!
			await tx.insert(queueAuditLogs).values({
				todaId: terminal.todaId,
				terminalId: terminal.id,
				driverId: input.driverId,
				action: "override_reorder",
				previousPosition: target.position,
				newPosition: moved.position,
				reason: input.reason,
				performedById: officerUserId,
			})

			return reordered.map(mapQueueEntry)
		})
		await this.emitQueueUpdated(terminal.id)
		return updated
	}

	async listAuditLogs(
		filter: ListQueueAuditLogsFilter,
		actor: QueueActor
	): Promise<QueueAuditLog[]> {
		const conditions: SQL[] = []
		if (!actor.isAdmin) {
			const owned = await db
				.select({ id: todas.id })
				.from(todas)
				.where(eq(todas.applicantUserId, actor.userId))
			const ownedIds = owned.map(row => row.id)
			if (filter.todaId !== undefined && !ownedIds.includes(filter.todaId)) {
				throw new ForbiddenException("Officers can only view audit logs for their own TODA")
			}
			if (ownedIds.length === 0) return []
			conditions.push(inArray(queueAuditLogs.todaId, ownedIds))
		}
		if (filter.todaId !== undefined) conditions.push(eq(queueAuditLogs.todaId, filter.todaId))
		if (filter.action !== undefined) conditions.push(eq(queueAuditLogs.action, filter.action))
		if (filter.from !== undefined) conditions.push(gte(queueAuditLogs.createdAt, filter.from))
		if (filter.to !== undefined) conditions.push(lte(queueAuditLogs.createdAt, filter.to))
		if (filter.terminalId !== undefined) {
			conditions.push(eq(queueAuditLogs.terminalId, filter.terminalId))
		}
		if (filter.driverId !== undefined) {
			conditions.push(eq(queueAuditLogs.driverId, filter.driverId))
		}

		const limit = Math.min(Math.max(filter.limit ?? 50, 1), 200)

		const rows = await db
			.select()
			.from(queueAuditLogs)
			.where(conditions.length > 0 ? and(...conditions) : undefined)
			.orderBy(desc(queueAuditLogs.createdAt), desc(queueAuditLogs.id))
			.limit(limit)
			.offset(filter.offset ?? 0)

		return rows.map(mapQueueAuditLog)
	}
}
