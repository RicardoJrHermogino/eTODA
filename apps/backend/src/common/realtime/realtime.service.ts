import {
	ForbiddenException,
	Injectable,
	NotFoundException,
	UnauthorizedException,
} from "@nestjs/common"
import { and, eq } from "drizzle-orm"

import { ADMIN_ROLE } from "@repo/contracts"
import { bookings, drivers, queueEntries, terminals, todas } from "@repo/db/schema"

import { db } from "@/common/database/database.client"
import { RbacService } from "@/common/rbac/rbac.service"

import { RealtimeBus } from "./realtime.bus"
import {
	bookingChannel,
	driverChannel,
	isRealtimeChannel,
	terminalQueueChannel,
	type RealtimeEvent,
	type RealtimeEventType,
	type RealtimePublisher,
} from "./realtime.types"

export interface RealtimeActor {
	userId: string
	isAdmin: boolean
}

@Injectable()
export class RealtimeService implements RealtimePublisher {
	private readonly lastSeen = new Map<number, number>()

	constructor(
		private readonly bus: RealtimeBus,
		private readonly rbacService: RbacService
	) {}

	async publish(channel: string, type: RealtimeEventType, payload: unknown): Promise<void> {
		await this.bus.publish(channel, type, payload)
	}

	subscribe(channel: string, listener: (event: RealtimeEvent) => void): () => void {
		return this.bus.subscribe(channel, listener)
	}

	touchDriver(driverId: number, at = Date.now()): void {
		this.lastSeen.set(driverId, at)
	}

	lastSeenAt(driverId: number): number | null {
		return this.lastSeen.get(driverId) ?? null
	}

	async driverIdForUser(userId: string): Promise<number | null> {
		const [driver] = await db
			.select({ id: drivers.id })
			.from(drivers)
			.where(eq(drivers.userId, userId))
			.limit(1)
		return driver?.id ?? null
	}

	async resolveActor(userId: string | undefined): Promise<RealtimeActor> {
		if (!userId) throw new UnauthorizedException("Authentication required")
		return { userId, isAdmin: await this.rbacService.hasRole(userId, ADMIN_ROLE) }
	}

	parseChannels(raw: string | string[] | undefined): string[] {
		const values = Array.isArray(raw) ? raw : (raw ?? "").split(",")
		const channels = Array.from(
			new Set(values.map(value => value.trim()).filter(value => value.length > 0))
		)
		if (channels.length === 0) {
			throw new ForbiddenException("Subscribe to at least one realtime channel")
		}
		for (const channel of channels) {
			if (!isRealtimeChannel(channel)) {
				throw new ForbiddenException(`Unsupported realtime channel '${channel}'`)
			}
		}
		return channels
	}

	async assertCanSubscribe(actor: RealtimeActor, channel: string): Promise<void> {
		if (actor.isAdmin) return

		if (channel.startsWith("terminal:")) {
			const terminalId = Number(channel.split(":")[1])
			const [terminal] = await db
				.select({ id: terminals.id, todaId: terminals.todaId })
				.from(terminals)
				.where(eq(terminals.id, terminalId))
				.limit(1)
			if (!terminal) throw new NotFoundException(`Terminal #${terminalId} not found`)
			if (await this.belongsToToda(actor.userId, terminal.todaId)) return
			throw new ForbiddenException("You cannot subscribe to this terminal queue")
		}

		if (channel.startsWith("driver:")) {
			const driverId = Number(channel.split(":")[1])
			const [driver] = await db
				.select({ id: drivers.id, userId: drivers.userId, todaId: drivers.todaId })
				.from(drivers)
				.where(eq(drivers.id, driverId))
				.limit(1)
			if (!driver) throw new NotFoundException(`Driver #${driverId} not found`)
			if (driver.userId === actor.userId) return
			if (await this.managesToda(actor.userId, driver.todaId)) return
			throw new ForbiddenException("You cannot subscribe to this driver channel")
		}

		const bookingId = Number(channel.split(":")[1])
		const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1)
		if (!booking) throw new NotFoundException(`Booking #${bookingId} not found`)
		if (booking.passengerId === actor.userId) return
		if (booking.assignedDriverId) {
			const [driver] = await db
				.select({ userId: drivers.userId })
				.from(drivers)
				.where(eq(drivers.id, booking.assignedDriverId))
				.limit(1)
			if (driver?.userId === actor.userId) return
		}
		if (await this.managesToda(actor.userId, booking.todaId)) return
		throw new ForbiddenException("You cannot subscribe to this booking")
	}

	async snapshot(channel: string): Promise<unknown> {
		if (channel.startsWith("terminal:")) {
			const terminalId = Number(channel.split(":")[1])
			const entries = await db
				.select()
				.from(queueEntries)
				.where(and(eq(queueEntries.terminalId, terminalId), eq(queueEntries.isActive, true)))
			return {
				terminalId,
				entries: entries
					.sort((a, b) => a.position - b.position)
					.map((entry, idx) => ({
						id: entry.id,
						todaId: entry.todaId,
						terminalId: entry.terminalId,
						driverId: entry.driverId,
						position: idx + 1,
						isActive: entry.isActive,
						joinedAt: entry.joinedAt,
						updatedAt: entry.updatedAt,
					})),
			}
		}

		if (channel.startsWith("driver:")) {
			const driverId = Number(channel.split(":")[1])
			const [driver] = await db.select().from(drivers).where(eq(drivers.id, driverId)).limit(1)
			if (!driver) throw new NotFoundException(`Driver #${driverId} not found`)
			const [active] = await db
				.select()
				.from(bookings)
				.where(eq(bookings.assignedDriverId, driverId))
				.limit(1)
			return {
				driverId,
				isOnline: driver.isOnline,
				postTripAvailableUntil: driver.postTripAvailableUntil,
				booking: active ?? null,
			}
		}

		const bookingId = Number(channel.split(":")[1])
		const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1)
		if (!booking) throw new NotFoundException(`Booking #${bookingId} not found`)
		return { booking }
	}

	async publishQueueUpdated(terminalId: number): Promise<void> {
		const payload = await this.snapshot(terminalQueueChannel(terminalId))
		await this.publish(terminalQueueChannel(terminalId), "queue.updated", payload)
	}

	async publishBookingAssigned(input: {
		bookingId: number
		driverId: number
		expiresAt: Date
		booking: unknown
	}): Promise<void> {
		const payload = {
			booking: input.booking,
			driverId: input.driverId,
			expiresAt: input.expiresAt.toISOString(),
		}
		await this.publish(driverChannel(input.driverId), "booking.assigned", payload)
		await this.publish(bookingChannel(input.bookingId), "booking.assigned", payload)
	}

	async publishBookingStatus(bookingId: number, payload: unknown): Promise<void> {
		await this.publish(bookingChannel(bookingId), "booking.status_changed", payload)
	}

	async publishBookingCancelled(
		bookingId: number,
		driverId: number | null,
		payload: unknown
	): Promise<void> {
		await this.publish(bookingChannel(bookingId), "booking.cancelled", payload)
		if (driverId) await this.publish(driverChannel(driverId), "booking.cancelled", payload)
	}

	async publishPostTrip(driverId: number, until: Date | null): Promise<void> {
		await this.publish(driverChannel(driverId), "driver.post_trip_updated", {
			driverId,
			postTripAvailableUntil: until?.toISOString() ?? null,
		})
	}

	private async belongsToToda(userId: string, todaId: number): Promise<boolean> {
		if (await this.managesToda(userId, todaId)) return true
		const [driver] = await db
			.select({ id: drivers.id })
			.from(drivers)
			.where(and(eq(drivers.userId, userId), eq(drivers.todaId, todaId)))
			.limit(1)
		return Boolean(driver)
	}

	private async managesToda(userId: string, todaId: number): Promise<boolean> {
		const [toda] = await db
			.select({ applicantUserId: todas.applicantUserId })
			.from(todas)
			.where(eq(todas.id, todaId))
			.limit(1)
		return toda?.applicantUserId === userId
	}
}
