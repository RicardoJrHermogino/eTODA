import {
	BadRequestException,
	ConflictException,
	ForbiddenException,
	Inject,
	Injectable,
	Logger,
	NotFoundException,
	Optional,
	type OnModuleDestroy,
	type OnModuleInit,
} from "@nestjs/common"
import { and, count, desc, eq, gte, inArray, isNull, lte, or, sql, type SQL } from "drizzle-orm"

import type {
	Booking,
	BookingHistoryQuery,
	BookingHistoryResponse,
	CancelBookingInput,
	CancelBookingResponse,
	CreateBookingInput,
	ListBookingsQuery,
	ReportNoShowInput,
	ReportNoShowResponse,
	RespondBookingInput,
	TransitionBookingInput,
	TripHistoryQuery,
	TripHistoryResponse,
} from "@repo/contracts"
import {
	bookingDispatchAttempts,
	bookings,
	DEFAULT_TODA_SETTINGS,
	drivers,
	notifications,
	penalties,
	terminals,
	todas,
	type BookingCancelBy,
	type BookingStatus,
	type TodaSettings,
} from "@repo/db/schema"

import { db } from "@/common/database/database.client"
import {
	driverChannel,
	REALTIME_PUBLISHER,
	type RealtimePublisher,
} from "@/common/realtime/realtime.types"
import { FaresService } from "@/modules/v1/fares/fares.service"
import { QueueService } from "@/modules/v1/queue/queue.service"

import {
	assertTransition,
	DRIVER_NO_SHOW_SLA_SEC,
	OPEN_BOOKING_STATUSES,
	resolveCancelQueueEffect,
	resolveEffect,
} from "./booking-lifecycle"
import { DispatchService } from "./dispatch.service"

type BookingRow = typeof bookings.$inferSelect
type DriverRow = typeof drivers.$inferSelect
type AttemptRow = typeof bookingDispatchAttempts.$inferSelect

export interface BookingActor {
	userId: string
	isAdmin: boolean
}

const TIMEOUT_SWEEP_MS = 5_000

function toNumber(value: string | null): number | null {
	return value === null || value === undefined ? null : Number(value)
}

export function mapBooking(row: BookingRow): Booking {
	return {
		id: row.id,
		passengerId: row.passengerId,
		todaId: row.todaId,
		terminalId: row.terminalId ?? null,
		assignedDriverId: row.assignedDriverId ?? null,
		bookingType: row.bookingType,
		pickupLocation: row.pickupLocation,
		destinationLocation: row.destinationLocation,
		pickupLat: toNumber(row.pickupLat),
		pickupLng: toNumber(row.pickupLng),
		destinationLat: toNumber(row.destinationLat),
		destinationLng: toNumber(row.destinationLng),
		estimatedFare: toNumber(row.estimatedFare),
		estimatedDistanceKm: toNumber(row.estimatedDistanceKm),
		status: row.status,
		cancelReason: row.cancelReason ?? null,
		cancelBy: row.cancelBy ?? null,
		assignedAt: row.assignedAt ?? null,
		acceptedAt: row.acceptedAt ?? null,
		startedAt: row.startedAt ?? null,
		completedAt: row.completedAt ?? null,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt,
	}
}

@Injectable()
export class BookingsService implements OnModuleInit, OnModuleDestroy {
	private readonly logger = new Logger(BookingsService.name)
	private sweeper: NodeJS.Timeout | null = null
	private readonly timers = new Map<number, NodeJS.Timeout>()
	private sweeping = false

	constructor(
		private readonly dispatchService: DispatchService,
		private readonly queueService: QueueService,
		private readonly faresService: FaresService,
		@Optional() @Inject(REALTIME_PUBLISHER) private readonly realtime?: RealtimePublisher
	) {}

	onModuleInit(): void {
		this.sweeper = setInterval(() => void this.sweepExpiredAssignments(), TIMEOUT_SWEEP_MS)
		this.sweeper.unref()
	}

	onModuleDestroy(): void {
		if (this.sweeper) clearInterval(this.sweeper)
		this.sweeper = null
		for (const timer of this.timers.values()) clearTimeout(timer)
		this.timers.clear()
	}

	async list(query: ListBookingsQuery, actor: BookingActor): Promise<Booking[]> {
		const conditions: SQL[] = []
		const visibility = await this.visibilityFor(actor, query.scope)
		if (visibility === null) return []
		if (visibility) conditions.push(visibility)
		if (query.todaId !== undefined) conditions.push(eq(bookings.todaId, query.todaId))
		if (query.status !== undefined) conditions.push(eq(bookings.status, query.status))

		const rows = await db
			.select()
			.from(bookings)
			.where(conditions.length > 0 ? and(...conditions) : undefined)
			.orderBy(desc(bookings.createdAt), desc(bookings.id))
			.limit(query.limit ?? 25)
			.offset(query.offset ?? 0)

		return rows.map(mapBooking)
	}

	async history(query: BookingHistoryQuery, userId: string): Promise<BookingHistoryResponse> {
		const page = query.page ?? 1
		const limit = query.limit ?? 25

		let owner: SQL
		if (query.role === "driver") {
			const driver = await this.findDriverByUser(userId)
			if (!driver) {
				throw new ForbiddenException({
					code: "DRIVER_PROFILE_REQUIRED",
					message: "A driver profile is required to view driver ride history",
				})
			}
			owner = eq(bookings.assignedDriverId, driver.id)
		} else {
			owner = eq(bookings.passengerId, userId)
		}

		const where = query.status ? and(owner, eq(bookings.status, query.status)) : owner

		const [rows, [totals]] = await Promise.all([
			db
				.select()
				.from(bookings)
				.where(where)
				.orderBy(desc(bookings.createdAt), desc(bookings.id))
				.limit(limit)
				.offset((page - 1) * limit),
			db.select({ total: count() }).from(bookings).where(where),
		])

		let completedEarnings: number | null = null
		if (query.role === "driver") {
			const [earnings] = await db
				.select({ sum: sql<string>`coalesce(sum(${bookings.estimatedFare}), 0)` })
				.from(bookings)
				.where(and(owner, eq(bookings.status, "completed")))
			completedEarnings = Number(earnings?.sum ?? 0)
		}

		const total = Number(totals?.total ?? 0)
		return {
			items: rows.map(mapBooking),
			page,
			limit,
			total,
			hasMore: page * limit < total,
			completedEarnings,
		}
	}

	async tripHistory(query: TripHistoryQuery, actor: BookingActor): Promise<TripHistoryResponse> {
		const page = query.page ?? 1
		const limit = query.limit ?? 25
		if (query.from && query.to && query.from > query.to) {
			throw new BadRequestException("'from' must be earlier than 'to'")
		}

		const conditions: SQL[] = []
		if (!actor.isAdmin) {
			const owned = await db
				.select({ id: todas.id })
				.from(todas)
				.where(eq(todas.applicantUserId, actor.userId))
			const ownedIds = owned.map(row => row.id)
			if (query.todaId !== undefined && !ownedIds.includes(query.todaId)) {
				throw new ForbiddenException("Officers can only view trips for their own TODA")
			}
			if (ownedIds.length === 0) return { items: [], page, limit, total: 0, hasMore: false }
			conditions.push(inArray(bookings.todaId, ownedIds))
		}
		if (query.todaId !== undefined) conditions.push(eq(bookings.todaId, query.todaId))
		if (query.terminalId !== undefined) {
			conditions.push(eq(bookings.terminalId, query.terminalId))
		}
		if (query.driverId !== undefined) {
			conditions.push(eq(bookings.assignedDriverId, query.driverId))
		}
		if (query.status !== undefined) conditions.push(eq(bookings.status, query.status))
		if (query.from !== undefined) conditions.push(gte(bookings.createdAt, query.from))
		if (query.to !== undefined) conditions.push(lte(bookings.createdAt, query.to))

		const where = conditions.length > 0 ? and(...conditions) : undefined
		const [rows, [totals]] = await Promise.all([
			db
				.select()
				.from(bookings)
				.where(where)
				.orderBy(desc(bookings.createdAt), desc(bookings.id))
				.limit(limit)
				.offset((page - 1) * limit),
			db.select({ total: count() }).from(bookings).where(where),
		])

		const total = Number(totals?.total ?? 0)
		return { items: rows.map(mapBooking), page, limit, total, hasMore: page * limit < total }
	}

	async get(id: number, actor: BookingActor): Promise<Booking> {
		const booking = await this.findBooking(id)
		await this.assertCanView(booking, actor)
		return mapBooking(booking)
	}

	async create(input: CreateBookingInput, passengerId: string): Promise<Booking> {
		const [toda] = await db
			.select({ id: todas.id, status: todas.status })
			.from(todas)
			.where(eq(todas.id, input.todaId))
			.limit(1)

		if (!toda) {
			throw new NotFoundException(`TODA #${input.todaId} not found`)
		}
		if (toda.status !== "approved") {
			throw new BadRequestException({
				code: "TODA_NOT_AVAILABLE",
				message: "This TODA is not accepting bookings",
			})
		}

		const [open] = await db
			.select({ id: bookings.id })
			.from(bookings)
			.where(
				and(
					eq(bookings.passengerId, passengerId),
					inArray(bookings.status, [...OPEN_BOOKING_STATUSES])
				)
			)
			.limit(1)

		if (open) {
			throw new ConflictException({
				code: "BOOKING_ALREADY_ACTIVE",
				message: "You already have an active booking",
				bookingId: open.id,
			})
		}

		const activeTerminals = await db
			.select()
			.from(terminals)
			.where(and(eq(terminals.todaId, input.todaId), eq(terminals.isActive, true)))

		let terminal: typeof terminals.$inferSelect | null
		if (input.terminalId !== undefined) {
			terminal = activeTerminals.find(t => t.id === input.terminalId) ?? null
			if (!terminal) {
				throw new BadRequestException({
					code: "INVALID_TERMINAL",
					message: `Terminal #${input.terminalId} is not an active terminal of this TODA`,
				})
			}
		} else {
			terminal = this.dispatchService.findTerminalAt(
				activeTerminals,
				input.pickupLat,
				input.pickupLng
			)
		}

		const estimate = await this.faresService.estimateFare({
			todaId: input.todaId,
			pickupLat: input.pickupLat,
			pickupLng: input.pickupLng,
			destinationLat: input.destinationLat,
			destinationLng: input.destinationLng,
			fromZone: input.fromZone,
			toZone: input.toZone,
		})

		const now = new Date()
		const [created] = await db
			.insert(bookings)
			.values({
				passengerId,
				todaId: input.todaId,
				terminalId: terminal?.id ?? null,
				bookingType: terminal ? "terminal" : "street",
				pickupLocation: input.pickupLocation,
				destinationLocation: input.destinationLocation,
				pickupLat: input.pickupLat.toFixed(7),
				pickupLng: input.pickupLng.toFixed(7),
				destinationLat: input.destinationLat.toFixed(7),
				destinationLng: input.destinationLng.toFixed(7),
				estimatedFare: estimate.estimatedFare.toFixed(2),
				estimatedDistanceKm: estimate.estimatedDistanceKm.toFixed(2),
				status: "requested",
				createdAt: now,
				updatedAt: now,
			})
			.returning()

		try {
			await this.dispatch(created!.id)
		} catch (error) {
			await db
				.update(bookings)
				.set({ status: "unserved", updatedAt: new Date() })
				.where(and(eq(bookings.id, created!.id), eq(bookings.status, "requested")))
			throw error
		}

		const latest = mapBooking(await this.findBooking(created!.id))
		await this.emitBookingStatus(latest)
		return latest
	}

	async respond(input: RespondBookingInput, userId: string, now = new Date()): Promise<Booking> {
		const driver = await this.requireDriver(userId)
		const booking = await this.findBooking(input.id)
		this.assertAssignedDriver(booking, driver)

		if (booking.status !== "assigned") {
			throw new ConflictException({
				code: "INVALID_BOOKING_TRANSITION",
				message: `Booking #${booking.id} is '${booking.status}' and is no longer awaiting a response`,
				from: booking.status,
			})
		}

		const attempt = await this.latestAttempt(booking.id, driver.id)
		if (attempt && attempt.timeoutAt.getTime() <= now.getTime()) {
			await this.expireAssignment(booking.id, now)
			throw new ConflictException({
				code: "ACCEPT_WINDOW_EXPIRED",
				message: "The accept window for this booking has expired",
			})
		}

		if (input.action !== "accept") {
			await this.releaseAndRedispatch(booking, driver.id, "pass", userId, now)
			const passed = mapBooking(await this.findBooking(booking.id))
			await this.emitBookingStatus(passed)
			return passed
		}

		assertTransition(booking.status, "accepted")
		const updated = await this.updateIfCurrent(booking, {
			status: "accepted",
			acceptedAt: now,
			updatedAt: now,
		})
		this.clearTimer(booking.id)

		await db
			.update(bookingDispatchAttempts)
			.set({ response: "accept", respondedAt: now })
			.where(
				and(
					eq(bookingDispatchAttempts.bookingId, booking.id),
					eq(bookingDispatchAttempts.driverId, driver.id),
					isNull(bookingDispatchAttempts.response)
				)
			)

		await this.notify(
			booking.passengerId,
			"A driver accepted your booking",
			`Tricycle ${driver.tricycleNumber} is on the way to ${booking.pickupLocation}.`,
			{ bookingId: booking.id, status: "accepted", driverId: driver.id }
		)

		const accepted = mapBooking(updated)
		await this.emitBookingStatus(accepted)
		return accepted
	}

	async transition(
		input: TransitionBookingInput,
		userId: string,
		now = new Date()
	): Promise<Booking> {
		const driver = await this.requireDriver(userId)
		const booking = await this.findBooking(input.id)
		this.assertAssignedDriver(booking, driver)

		if (input.status === "completed" && booking.status === "completed") {
			return mapBooking(booking)
		}

		assertTransition(booking.status, input.status)

		const patch: Partial<BookingRow> = { status: input.status, updatedAt: now }
		if (input.status === "onboard") patch.startedAt = now
		if (input.status === "completed") patch.completedAt = now

		let updated: BookingRow
		try {
			updated = await this.updateIfCurrent(booking, patch)
		} catch (error) {
			const latest = await this.findBooking(booking.id)
			if (input.status === "completed" && latest.status === "completed") {
				return mapBooking(latest)
			}
			throw error
		}

		if (input.status === "completed") {
			const until = await this.dispatchService.activatePostTripWindow(
				driver.id,
				booking.todaId,
				now
			)
			await this.realtime?.publishPostTrip(driver.id, until)
		}

		const transitioned = mapBooking(updated)
		await this.emitBookingStatus(transitioned)
		return transitioned
	}

	async cancel(
		input: CancelBookingInput,
		actor: BookingActor,
		now = new Date()
	): Promise<CancelBookingResponse> {
		const booking = await this.findBooking(input.id)
		const driver = booking.assignedDriverId ? await this.findDriver(booking.assignedDriverId) : null
		const cancelBy = await this.resolveCancelBy(booking, driver, actor)
		const settings = await this.todaSettings(booking.todaId)

		if (booking.status === "cancelled") {
			return this.describeExistingCancel(booking, driver, settings)
		}

		assertTransition(booking.status, "cancelled")

		if (cancelBy === "driver" && booking.status === "assigned") {
			throw new BadRequestException({
				code: "USE_RESPOND_ENDPOINT",
				message: "Pass or reject this booking through the respond endpoint",
			})
		}

		let updated: BookingRow
		try {
			updated = await this.updateIfCurrent(booking, {
				status: "cancelled",
				cancelReason: input.reason,
				cancelBy,
				updatedAt: now,
			})
		} catch (error) {
			const latest = await this.findBooking(booking.id)
			if (latest.status === "cancelled") {
				return this.describeExistingCancel(latest, driver, settings)
			}
			throw error
		}
		this.clearTimer(booking.id)

		const attempt = driver ? await this.latestAttempt(booking.id, driver.id) : null
		const terminalId = this.queueTerminalFor(booking, attempt)
		const ruleInput = {
			status: booking.status,
			cancelBy,
			acceptedAt: booking.acceptedAt,
			now,
			cancelRestoreSec: settings.cancelRestoreSec,
		}
		const decision = resolveCancelQueueEffect({
			...ruleInput,
			hasDriver: driver !== null,
			heldFromQueue: terminalId !== null,
		})

		if (driver) {
			if (terminalId !== null) {
				if (decision.effect === "restored_front") {
					await this.queueService.restoreDriverToFront(
						terminalId,
						driver.id,
						booking.id,
						input.reason,
						actor.userId
					)
				} else {
					await this.queueService.sendDriverToEnd({
						terminalId,
						driverId: driver.id,
						bookingId: booking.id,
						action: "cancel_sent_to_end",
						reason: input.reason,
						performedById: actor.userId,
					})
				}
			} else if (resolveEffect(ruleInput) === "restored_front") {
				await this.dispatchService.activatePostTripWindow(driver.id, booking.todaId, now)
			}

			await this.notify(driver.userId, "Booking cancelled", decision.message, {
				bookingId: booking.id,
				status: "cancelled",
				driverQueueEffect: decision.effect,
			})
		}

		if (cancelBy !== "passenger") {
			await this.notify(booking.passengerId, "Your booking was cancelled", input.reason, {
				bookingId: booking.id,
				status: "cancelled",
			})
		}

		const cancelled = {
			booking: mapBooking(updated),
			driverQueueEffect: decision.effect,
			driverMessage: decision.message,
		}
		await this.realtime?.publishBookingCancelled(booking.id, driver?.id ?? null, cancelled)
		return cancelled
	}

	async reportNoShow(
		input: ReportNoShowInput,
		actor: BookingActor,
		now = new Date()
	): Promise<ReportNoShowResponse> {
		const booking = await this.findBooking(input.id)
		if (booking.passengerId !== actor.userId && !(await this.managesToda(booking.todaId, actor))) {
			throw new ForbiddenException("Only the passenger or a TODA officer can report a no-show")
		}

		if (
			(booking.status !== "accepted" && booking.status !== "en_route") ||
			!booking.assignedDriverId
		) {
			throw new ConflictException({
				code: "INVALID_BOOKING_TRANSITION",
				message: `A no-show cannot be reported while the booking is '${booking.status}'`,
				from: booking.status,
			})
		}

		const acceptedAt = booking.acceptedAt ?? booking.updatedAt
		const reportableAt = new Date(acceptedAt.getTime() + DRIVER_NO_SHOW_SLA_SEC * 1000)
		if (now < reportableAt) {
			throw new BadRequestException({
				code: "NO_SHOW_SLA_NOT_REACHED",
				message: `A no-show can be reported ${DRIVER_NO_SHOW_SLA_SEC / 60} minutes after the driver accepted`,
				reportableAt: reportableAt.toISOString(),
			})
		}

		const driverId = booking.assignedDriverId
		const attempt = await this.latestAttempt(booking.id, driverId)
		await this.updateIfCurrent(booking, this.releasePatch(booking, now))

		const reason = input.reason ?? "Driver did not arrive within the no-show SLA"
		const [penalty] = await db
			.insert(penalties)
			.values({
				driverId,
				todaId: booking.todaId,
				amount: "0.00",
				reason: `No-show flag for booking #${booking.id}: ${reason}`,
				issuedById: actor.userId,
				createdAt: now,
			})
			.returning({ id: penalties.id })

		const terminalId = this.queueTerminalFor(booking, attempt)
		if (terminalId !== null) {
			await this.queueService.sendDriverToEnd({
				terminalId,
				driverId,
				bookingId: booking.id,
				action: "no_show",
				reason,
				performedById: actor.userId,
			})
		}

		const driver = await this.findDriver(driverId)
		if (driver) {
			await this.notify(
				driver.userId,
				"No-show reported",
				`Booking #${booking.id} was reassigned and a no-show flag was logged.`,
				{ bookingId: booking.id, penaltyId: penalty!.id }
			)
		}

		await this.redispatch(booking.id)
		return {
			booking: mapBooking(await this.findBooking(booking.id)),
			penalizedDriverId: driverId,
			penaltyId: penalty!.id,
		}
	}

	/** Times out an unanswered assignment and advances dispatch to the next driver. */
	async expireAssignment(bookingId: number, now = new Date(), force = false): Promise<boolean> {
		const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1)
		if (!booking || booking.status !== "assigned" || !booking.assignedDriverId) return false

		const attempt = await this.latestAttempt(booking.id, booking.assignedDriverId)
		if (!force && (!attempt || attempt.timeoutAt.getTime() > now.getTime())) return false

		try {
			await this.releaseAndRedispatch(booking, booking.assignedDriverId, "timeout", undefined, now)
			return true
		} catch (error) {
			if (error instanceof ConflictException) return false
			throw error
		}
	}

	async sweepExpiredAssignments(now = new Date()): Promise<void> {
		if (this.sweeping) return
		this.sweeping = true
		try {
			const expired = await db
				.select({ bookingId: bookings.id })
				.from(bookings)
				.innerJoin(
					bookingDispatchAttempts,
					and(
						eq(bookingDispatchAttempts.bookingId, bookings.id),
						eq(bookingDispatchAttempts.driverId, bookings.assignedDriverId)
					)
				)
				.where(
					and(
						eq(bookings.status, "assigned"),
						isNull(bookingDispatchAttempts.response),
						lte(bookingDispatchAttempts.timeoutAt, now)
					)
				)
				.limit(100)

			for (const { bookingId } of expired) {
				await this.expireAssignment(bookingId, now)
			}
		} catch (error) {
			this.logger.error(`Failed to expire booking assignments: ${String(error)}`)
		} finally {
			this.sweeping = false
		}
	}

	private async dispatch(bookingId: number, excludeDriverIds: number[] = []): Promise<void> {
		const result = await this.dispatchService.dispatchBooking(bookingId, { excludeDriverIds })
		this.clearTimer(bookingId)
		if (result.status !== "assigned" || !result.timeoutAt || !result.driverId) return

		const driver = await this.findDriver(result.driverId)
		if (driver) {
			await this.notify(
				driver.userId,
				"New booking request",
				"A passenger booking is waiting for your response.",
				{ bookingId, status: "assigned", expiresAt: result.timeoutAt.toISOString() }
			)
		}
		const assigned = mapBooking(await this.findBooking(bookingId))
		await this.realtime?.publishBookingAssigned({
			bookingId,
			driverId: result.driverId,
			expiresAt: result.timeoutAt,
			booking: assigned,
		})
		await this.emitBookingStatus(assigned)

		if (this.sweeper) {
			const delay = Math.max(0, result.timeoutAt.getTime() - Date.now())
			const timer = setTimeout(() => {
				this.timers.delete(bookingId)
				this.expireAssignment(bookingId).catch(error =>
					this.logger.error(`Failed to expire booking #${bookingId}: ${String(error)}`)
				)
			}, delay + 50)
			timer.unref()
			this.timers.set(bookingId, timer)
		}
	}

	private async redispatch(bookingId: number): Promise<void> {
		const attempts = await db
			.select({ driverId: bookingDispatchAttempts.driverId })
			.from(bookingDispatchAttempts)
			.where(eq(bookingDispatchAttempts.bookingId, bookingId))

		await this.dispatch(bookingId, Array.from(new Set(attempts.map(a => a.driverId))))
	}

	private async releaseAndRedispatch(
		booking: BookingRow,
		driverId: number,
		response: "pass" | "timeout",
		performedById: string | undefined,
		now: Date
	): Promise<void> {
		const attempt = await this.latestAttempt(booking.id, driverId)
		await this.updateIfCurrent(booking, this.releasePatch(booking, now))
		this.clearTimer(booking.id)

		await db
			.update(bookingDispatchAttempts)
			.set({ response, respondedAt: now })
			.where(
				and(
					eq(bookingDispatchAttempts.bookingId, booking.id),
					eq(bookingDispatchAttempts.driverId, driverId),
					isNull(bookingDispatchAttempts.response)
				)
			)

		const terminalId = this.queueTerminalFor(booking, attempt)
		if (terminalId !== null) {
			await this.queueService.sendDriverToEnd({
				terminalId,
				driverId,
				bookingId: booking.id,
				action: response === "timeout" ? "rotated_timeout" : "rotated_reject",
				reason: response === "timeout" ? "Accept window expired" : "Driver passed/rejected",
				performedById,
			})
		}

		await this.redispatch(booking.id)
	}

	private releasePatch(booking: BookingRow, now: Date): Partial<BookingRow> {
		return {
			status: "requested",
			assignedDriverId: null,
			assignedAt: null,
			acceptedAt: null,
			terminalId: booking.bookingType === "street" ? null : booking.terminalId,
			updatedAt: now,
		}
	}

	private clearTimer(bookingId: number): void {
		const timer = this.timers.get(bookingId)
		if (timer) clearTimeout(timer)
		this.timers.delete(bookingId)
	}

	private queueTerminalFor(booking: BookingRow, attempt: AttemptRow | null): number | null {
		if (!booking.terminalId || !attempt || attempt.queuePosition <= 0) return null
		return booking.terminalId
	}

	private async describeExistingCancel(
		booking: BookingRow,
		driver: DriverRow | null,
		settings: TodaSettings
	): Promise<CancelBookingResponse> {
		const attempt = driver ? await this.latestAttempt(booking.id, driver.id) : null
		const priorStatus: BookingStatus = !driver
			? "requested"
			: booking.acceptedAt
				? "accepted"
				: "assigned"
		const decision = resolveCancelQueueEffect({
			status: priorStatus,
			cancelBy: booking.cancelBy ?? "system",
			acceptedAt: booking.acceptedAt,
			now: booking.updatedAt,
			cancelRestoreSec: settings.cancelRestoreSec,
			hasDriver: driver !== null,
			heldFromQueue: this.queueTerminalFor(booking, attempt) !== null,
		})
		return {
			booking: mapBooking(booking),
			driverQueueEffect: decision.effect,
			driverMessage: decision.message,
		}
	}

	private async resolveCancelBy(
		booking: BookingRow,
		driver: DriverRow | null,
		actor: BookingActor
	): Promise<BookingCancelBy> {
		if (booking.passengerId === actor.userId) return "passenger"
		if (driver?.userId === actor.userId) return "driver"
		if (await this.managesToda(booking.todaId, actor)) return "system"
		throw new ForbiddenException("You cannot cancel this booking")
	}

	private async assertCanView(booking: BookingRow, actor: BookingActor): Promise<void> {
		if (actor.isAdmin || booking.passengerId === actor.userId) return
		if (booking.assignedDriverId) {
			const driver = await this.findDriverByUser(actor.userId)
			if (driver?.id === booking.assignedDriverId) return
		}
		if (await this.managesToda(booking.todaId, actor)) return
		throw new ForbiddenException("You cannot view this booking")
	}

	private async managesToda(todaId: number, actor: BookingActor): Promise<boolean> {
		if (actor.isAdmin) return true
		const [toda] = await db
			.select({ applicantUserId: todas.applicantUserId })
			.from(todas)
			.where(eq(todas.id, todaId))
			.limit(1)
		return toda?.applicantUserId === actor.userId
	}

	/** Returns undefined for unrestricted access and null when nothing is visible. */
	private async visibilityFor(
		actor: BookingActor,
		scope: ListBookingsQuery["scope"]
	): Promise<SQL | undefined | null> {
		const asPassenger = eq(bookings.passengerId, actor.userId)
		if (scope === "passenger") return asPassenger

		if (scope === "driver") {
			const driver = await this.findDriverByUser(actor.userId)
			return driver ? eq(bookings.assignedDriverId, driver.id) : null
		}

		if (actor.isAdmin) return undefined

		const owned = await db
			.select({ id: todas.id })
			.from(todas)
			.where(eq(todas.applicantUserId, actor.userId))
		const asOfficer =
			owned.length > 0
				? inArray(
						bookings.todaId,
						owned.map(t => t.id)
					)
				: null

		if (scope === "toda") return asOfficer

		const driver = await this.findDriverByUser(actor.userId)
		const parts = [asPassenger]
		if (driver) parts.push(eq(bookings.assignedDriverId, driver.id))
		if (asOfficer) parts.push(asOfficer)
		return or(...parts)
	}

	private async updateIfCurrent(
		booking: BookingRow,
		patch: Partial<BookingRow>
	): Promise<BookingRow> {
		const [updated] = await db
			.update(bookings)
			.set(patch)
			.where(
				and(
					eq(bookings.id, booking.id),
					eq(bookings.status, booking.status),
					booking.assignedDriverId === null
						? isNull(bookings.assignedDriverId)
						: eq(bookings.assignedDriverId, booking.assignedDriverId)
				)
			)
			.returning()

		if (!updated) {
			throw new ConflictException({
				code: "BOOKING_STATE_CHANGED",
				message: `Booking #${booking.id} was updated by another request`,
			})
		}
		return updated
	}

	private assertAssignedDriver(booking: BookingRow, driver: DriverRow): void {
		if (booking.assignedDriverId !== driver.id) {
			throw new ForbiddenException({
				code: "BOOKING_NOT_ASSIGNED_TO_DRIVER",
				message: "This booking is not assigned to you",
			})
		}
	}

	private async findBooking(id: number): Promise<BookingRow> {
		const [booking] = await db.select().from(bookings).where(eq(bookings.id, id)).limit(1)
		if (!booking) throw new NotFoundException(`Booking #${id} not found`)
		return booking
	}

	private async findDriver(id: number): Promise<DriverRow | null> {
		const [driver] = await db.select().from(drivers).where(eq(drivers.id, id)).limit(1)
		return driver ?? null
	}

	private async findDriverByUser(userId: string): Promise<DriverRow | null> {
		const [driver] = await db.select().from(drivers).where(eq(drivers.userId, userId)).limit(1)
		return driver ?? null
	}

	private async requireDriver(userId: string): Promise<DriverRow> {
		const driver = await this.findDriverByUser(userId)
		if (!driver || driver.status !== "approved") {
			throw new ForbiddenException({
				code: "DRIVER_NOT_APPROVED",
				message: "Only approved drivers can manage trips",
			})
		}
		return driver
	}

	private async latestAttempt(bookingId: number, driverId: number): Promise<AttemptRow | null> {
		const [attempt] = await db
			.select()
			.from(bookingDispatchAttempts)
			.where(
				and(
					eq(bookingDispatchAttempts.bookingId, bookingId),
					eq(bookingDispatchAttempts.driverId, driverId)
				)
			)
			.orderBy(desc(bookingDispatchAttempts.id))
			.limit(1)
		return attempt ?? null
	}

	private async todaSettings(todaId: number): Promise<TodaSettings> {
		const [toda] = await db
			.select({ settings: todas.settings })
			.from(todas)
			.where(eq(todas.id, todaId))
			.limit(1)
		return { ...DEFAULT_TODA_SETTINGS, ...(toda?.settings ?? {}) }
	}

	private async notify(
		userId: string,
		title: string,
		body: string,
		data: Record<string, unknown>
	): Promise<void> {
		await db.insert(notifications).values({ userId, type: "booking", title, body, data })
	}

	private async emitBookingStatus(booking: Booking): Promise<void> {
		await this.realtime?.publishBookingStatus(booking.id, booking)
		if (booking.assignedDriverId) {
			await this.realtime?.publish(
				driverChannel(booking.assignedDriverId),
				"booking.status_changed",
				booking
			)
		}
	}
}
