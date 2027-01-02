import { ConflictException } from "@nestjs/common"

import type { BookingCancelBy, DriverQueueEffect } from "@repo/contracts"
import type { BookingStatus } from "@repo/db/schema"

/** Allowed booking status transitions (TOR §8–§10). */
export const BOOKING_TRANSITIONS: Readonly<Record<BookingStatus, readonly BookingStatus[]>> = {
	requested: ["assigned", "cancelled", "unserved"],
	pending: ["assigned", "cancelled", "unserved"],
	assigned: ["accepted", "requested", "cancelled", "unserved"],
	accepted: ["en_route", "requested", "cancelled"],
	en_route: ["onboard", "requested", "cancelled"],
	onboard: ["completed"],
	in_progress: ["completed"],
	completed: [],
	cancelled: [],
	unserved: [],
}

export const OPEN_BOOKING_STATUSES: readonly BookingStatus[] = [
	"requested",
	"pending",
	"assigned",
	"accepted",
	"en_route",
	"onboard",
	"in_progress",
]

/** Soft SLA after which a passenger or officer may report a driver no-show. */
export const DRIVER_NO_SHOW_SLA_SEC = 600

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
	return BOOKING_TRANSITIONS[from].includes(to)
}

export function assertTransition(from: BookingStatus, to: BookingStatus): void {
	if (!canTransition(from, to)) {
		throw new ConflictException({
			code: "INVALID_BOOKING_TRANSITION",
			message: `Cannot move booking from '${from}' to '${to}'`,
			from,
			to,
		})
	}
}

export interface CancelQueueDecision {
	effect: DriverQueueEffect
	message: string
}

/**
 * Resolves the TOR §9 queue effect of a cancellation.
 * `heldFromQueue` is false when the driver was dispatched from the post-trip pool.
 */
export function resolveCancelQueueEffect(input: {
	status: BookingStatus
	cancelBy: BookingCancelBy
	acceptedAt: Date | null
	now: Date
	cancelRestoreSec: number
	hasDriver: boolean
	heldFromQueue: boolean
}): CancelQueueDecision {
	if (!input.hasDriver) {
		return { effect: "none", message: "The booking was cancelled before a driver was assigned." }
	}

	const effect = resolveEffect(input)
	if (!input.heldFromQueue) {
		return {
			effect: "none",
			message:
				effect === "restored_front"
					? "The booking was cancelled. Your post-trip availability has been restored."
					: "The booking was cancelled. You can rejoin a terminal queue when ready.",
		}
	}

	if (effect === "restored_front") {
		return {
			effect,
			message:
				input.status === "assigned"
					? "The passenger cancelled before you accepted. You keep your #1 spot in the queue."
					: `The booking was cancelled within ${input.cancelRestoreSec} seconds of acceptance. You are back at #1 in the queue.`,
		}
	}

	return {
		effect,
		message:
			input.cancelBy === "driver"
				? "You cancelled this booking, so you were moved to the end of the queue."
				: `The booking was cancelled ${input.cancelRestoreSec} seconds or more after acceptance, so you were moved to the end of the queue.`,
	}
}

export function resolveEffect(input: {
	status: BookingStatus
	cancelBy: BookingCancelBy
	acceptedAt: Date | null
	now: Date
	cancelRestoreSec: number
}): Exclude<DriverQueueEffect, "none"> {
	if (input.status === "assigned") return "restored_front"
	if (input.cancelBy === "driver") return "sent_to_end"
	if (!input.acceptedAt) return "restored_front"

	const elapsedMs = input.now.getTime() - input.acceptedAt.getTime()
	return elapsedMs < input.cancelRestoreSec * 1000 ? "restored_front" : "sent_to_end"
}
