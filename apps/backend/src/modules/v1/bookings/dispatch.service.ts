import { Injectable, NotFoundException } from "@nestjs/common"
import { and, eq, gt, inArray, isNotNull } from "drizzle-orm"

import {
	bookingDispatchAttempts,
	bookings,
	DEFAULT_TODA_SETTINGS,
	drivers,
	notifications,
	terminals,
	todas,
	type TodaSettings,
} from "@repo/db/schema"

import { db } from "@/common/database/database.client"
import {
	ACTIVE_BOOKING_STATUSES,
	DISPATCHABLE_BOOKING_STATUSES,
	QueueService,
} from "@/modules/v1/queue/queue.service"
import { GeofenceService } from "@/modules/v1/terminals/geofence.service"

export type DispatchPath =
	| "terminal_fifo"
	| "post_trip_nearby"
	| "street_fallback_terminal_fifo"
	| "unserved"

export interface DispatchCandidate {
	driverId: number
	distanceMeters: number
}

export interface DispatchResult {
	bookingId: number
	path: DispatchPath
	status: "assigned" | "unserved"
	driverId: number | null
	terminalId: number | null
	distanceMeters: number | null
	timeoutAt: Date | null
	candidatesEvaluated: DispatchCandidate[]
}

export interface DispatchOptions {
	excludeDriverIds?: number[]
	now?: Date
}

function toFiniteNumber(value: string | number | null | undefined): number | null {
	if (value === null || value === undefined || value === "") return null
	const parsed = typeof value === "number" ? value : Number(value)
	return Number.isFinite(parsed) ? parsed : null
}

@Injectable()
export class DispatchService {
	constructor(
		private readonly queueService: QueueService,
		private readonly geofenceService: GeofenceService
	) {}

	/**
	 * Hybrid dispatch engine (TOR §8):
	 * - Terminal booking (explicit terminalId or pickup inside an active terminal geofence):
	 *   strictly assigns terminal #1 via `QueueService.assignNext`.
	 * - Street booking:
	 *   1. Finds approved, online, idle drivers with `post_trip_available_until > now`
	 *      within `toda.settings.nearbyRadiusM` (default 400m) via Haversine distance.
	 *   2. Assigns nearest eligible driver and records `booking_dispatch_attempt`.
	 *   3. Falls back to nearest active terminal's #1 FIFO queue if none available.
	 *   4. Marks booking `unserved` and notifies passenger (BOOK-07) if still unfulfilled.
	 */
	async dispatchBooking(bookingId: number, options: DispatchOptions = {}): Promise<DispatchResult> {
		const now = options.now ?? new Date()
		const excludeDriverIds = options.excludeDriverIds ?? []

		const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1)

		if (!booking) {
			throw new NotFoundException(`Booking #${bookingId} not found`)
		}

		const [toda] = await db
			.select({ id: todas.id, settings: todas.settings })
			.from(todas)
			.where(eq(todas.id, booking.todaId))
			.limit(1)

		const settings: TodaSettings = {
			...DEFAULT_TODA_SETTINGS,
			...(toda?.settings ?? {}),
		}

		const activeTerminals = await db
			.select()
			.from(terminals)
			.where(and(eq(terminals.todaId, booking.todaId), eq(terminals.isActive, true)))

		const pickupLat = toFiniteNumber(booking.pickupLat)
		const pickupLng = toFiniteNumber(booking.pickupLng)

		// Determine if pickup falls inside an active terminal geofence or explicitly targets one
		let matchedTerminal = booking.terminalId
			? (activeTerminals.find(t => t.id === booking.terminalId) ?? null)
			: null

		if (!matchedTerminal && pickupLat !== null && pickupLng !== null) {
			matchedTerminal = this.findTerminalAt(activeTerminals, pickupLat, pickupLng)
		}

		const isTerminalBooking =
			matchedTerminal !== null &&
			(booking.bookingType === "terminal" || booking.terminalId !== null)

		// 1. Terminal FIFO path (strict #1)
		if (isTerminalBooking) {
			if (matchedTerminal) {
				const assignment = await this.queueService.assignNext(matchedTerminal.id, booking.id, {
					excludeDriverIds,
				})
				if (assignment) {
					return {
						bookingId: booking.id,
						path: "terminal_fifo",
						status: "assigned",
						driverId: assignment.driverId,
						terminalId: matchedTerminal.id,
						distanceMeters: null,
						timeoutAt: assignment.timeoutAt,
						candidatesEvaluated: [],
					}
				}
			}

			return this.markUnserved(booking.id, booking.passengerId, now, [])
		}

		// 2. Street / nearby post-trip driver path
		let candidatesEvaluated: DispatchCandidate[] = []

		if (pickupLat !== null && pickupLng !== null) {
			const postTripDrivers = await db
				.select()
				.from(drivers)
				.where(
					and(
						eq(drivers.todaId, booking.todaId),
						eq(drivers.status, "approved"),
						eq(drivers.isOnline, true),
						gt(drivers.postTripAvailableUntil, now),
						isNotNull(drivers.currentLat),
						isNotNull(drivers.currentLng)
					)
				)

			const busyBookings = await db
				.select({ assignedDriverId: bookings.assignedDriverId })
				.from(bookings)
				.where(
					and(
						eq(bookings.todaId, booking.todaId),
						isNotNull(bookings.assignedDriverId),
						inArray(bookings.status, [...ACTIVE_BOOKING_STATUSES])
					)
				)

			const busyDriverIds = new Set(
				busyBookings.map(row => row.assignedDriverId).filter((id): id is number => id !== null)
			)
			const excludedSet = new Set(excludeDriverIds)

			candidatesEvaluated = postTripDrivers
				.filter(driver => !busyDriverIds.has(driver.id) && !excludedSet.has(driver.id))
				.map(driver => {
					const lat = toFiniteNumber(driver.currentLat)!
					const lng = toFiniteNumber(driver.currentLng)!
					return {
						driverId: driver.id,
						distanceMeters: this.geofenceService.haversineDistanceMeters(
							pickupLat,
							pickupLng,
							lat,
							lng
						),
					}
				})
				.filter(candidate => candidate.distanceMeters <= settings.nearbyRadiusM)
				.sort((a, b) => a.distanceMeters - b.distanceMeters)

			for (const nearest of candidatesEvaluated) {
				const timeoutAt = new Date(now.getTime() + settings.acceptWindowSec * 1000)
				const assigned = await this.assignPostTripDriver(
					booking.id,
					nearest.driverId,
					now,
					timeoutAt
				)
				if (!assigned) continue

				return {
					bookingId: booking.id,
					path: "post_trip_nearby",
					status: "assigned",
					driverId: nearest.driverId,
					terminalId: null,
					distanceMeters: nearest.distanceMeters,
					timeoutAt,
					candidatesEvaluated,
				}
			}
		}

		// 3. Fallback to nearest active terminal #1 FIFO
		const fallbackTerminal = this.selectNearestTerminal(activeTerminals, pickupLat, pickupLng)
		if (fallbackTerminal) {
			const assignment = await this.queueService.assignNext(fallbackTerminal.id, booking.id, {
				excludeDriverIds,
			})
			if (assignment) {
				return {
					bookingId: booking.id,
					path: "street_fallback_terminal_fifo",
					status: "assigned",
					driverId: assignment.driverId,
					terminalId: fallbackTerminal.id,
					distanceMeters: null,
					timeoutAt: assignment.timeoutAt,
					candidatesEvaluated,
				}
			}
		}

		// 4. Neither post-trip nearby nor terminal FIFO available -> mark unserved & notify passenger
		return this.markUnserved(booking.id, booking.passengerId, now, candidatesEvaluated)
	}

	/** Returns the first terminal whose geofence contains the given point. */
	findTerminalAt(
		candidates: Array<typeof terminals.$inferSelect>,
		lat: number,
		lng: number
	): typeof terminals.$inferSelect | null {
		for (const terminal of candidates) {
			try {
				if (this.geofenceService.isInsideGeofence(terminal, lat, lng).inside) {
					return terminal
				}
			} catch {
				// Skip misconfigured terminals without crashing dispatch
			}
		}
		return null
	}

	private async assignPostTripDriver(
		bookingId: number,
		driverId: number,
		now: Date,
		timeoutAt: Date
	): Promise<boolean> {
		return db.transaction(async tx => {
			const [driver] = await tx
				.select({ id: drivers.id })
				.from(drivers)
				.where(and(eq(drivers.id, driverId), gt(drivers.postTripAvailableUntil, now)))
				.for("update")
			if (!driver) return false

			const [booking] = await tx
				.select({ id: bookings.id })
				.from(bookings)
				.where(
					and(
						eq(bookings.id, bookingId),
						inArray(bookings.status, [...DISPATCHABLE_BOOKING_STATUSES])
					)
				)
				.for("update")
			if (!booking) return false

			await tx
				.update(bookings)
				.set({
					bookingType: "street",
					terminalId: null,
					assignedDriverId: driverId,
					status: "assigned",
					assignedAt: now,
					updatedAt: now,
				})
				.where(eq(bookings.id, bookingId))

			await tx
				.update(drivers)
				.set({ postTripAvailableUntil: null, updatedAt: now })
				.where(eq(drivers.id, driverId))

			await tx.insert(bookingDispatchAttempts).values({
				bookingId,
				driverId,
				queuePosition: 0,
				sentAt: now,
				timeoutAt,
			})

			return true
		})
	}

	/**
	 * Opens the post-trip nearby dispatch window for a driver immediately after
	 * completing a trip (TOR §8).
	 */
	async activatePostTripWindow(
		driverId: number,
		todaId: number,
		now: Date = new Date()
	): Promise<Date> {
		const [toda] = await db
			.select({ settings: todas.settings })
			.from(todas)
			.where(eq(todas.id, todaId))
			.limit(1)

		const postTripMin = toda?.settings?.postTripMin ?? DEFAULT_TODA_SETTINGS.postTripMin
		const postTripAvailableUntil = new Date(now.getTime() + postTripMin * 60_000)

		await db
			.update(drivers)
			.set({
				postTripAvailableUntil,
				updatedAt: now,
			})
			.where(eq(drivers.id, driverId))

		return postTripAvailableUntil
	}

	private selectNearestTerminal(
		activeTerminals: Array<typeof terminals.$inferSelect>,
		pickupLat: number | null,
		pickupLng: number | null
	): typeof terminals.$inferSelect | null {
		if (activeTerminals.length === 0) return null
		if (pickupLat === null || pickupLng === null) return activeTerminals[0]!

		let best = activeTerminals[0]!
		let bestDistance = Number.POSITIVE_INFINITY

		for (const terminal of activeTerminals) {
			const cLat = toFiniteNumber(terminal.centerLat)
			const cLng = toFiniteNumber(terminal.centerLng)
			if (cLat === null || cLng === null) continue

			const dist = this.geofenceService.haversineDistanceMeters(pickupLat, pickupLng, cLat, cLng)
			if (dist < bestDistance) {
				bestDistance = dist
				best = terminal
			}
		}

		return best
	}

	private async markUnserved(
		bookingId: number,
		passengerId: string,
		now: Date,
		candidatesEvaluated: DispatchCandidate[]
	): Promise<DispatchResult> {
		const [marked] = await db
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
			.returning({ id: bookings.id })

		if (marked)
			await db.insert(notifications).values({
				userId: passengerId,
				type: "booking",
				title: "No available tricycle driver right now",
				body: "We could not find an available driver for your booking at the moment. Please try again shortly.",
				data: { bookingId, status: "unserved" },
			})

		return {
			bookingId,
			path: "unserved",
			status: "unserved",
			driverId: null,
			terminalId: null,
			distanceMeters: null,
			timeoutAt: null,
			candidatesEvaluated,
		}
	}
}
