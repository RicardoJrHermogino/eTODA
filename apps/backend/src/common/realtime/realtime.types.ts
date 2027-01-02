export const REALTIME_EVENT_TYPES = [
	"queue.updated",
	"booking.assigned",
	"booking.status_changed",
	"booking.cancelled",
	"driver.post_trip_updated",
	"heartbeat",
	"snapshot",
] as const

export type RealtimeEventType = (typeof REALTIME_EVENT_TYPES)[number]

export interface RealtimeEvent<T = unknown> {
	id: string
	channel: string
	type: RealtimeEventType
	payload: T
	occurredAt: string
}

export const REALTIME_PUBLISHER = Symbol("REALTIME_PUBLISHER")

export interface RealtimePublisher {
	publish(channel: string, type: RealtimeEventType, payload: unknown): Promise<void>
	publishQueueUpdated(terminalId: number): Promise<void>
	publishBookingAssigned(input: {
		bookingId: number
		driverId: number
		expiresAt: Date
		booking: unknown
	}): Promise<void>
	publishBookingStatus(bookingId: number, payload: unknown): Promise<void>
	publishBookingCancelled(
		bookingId: number,
		driverId: number | null,
		payload: unknown
	): Promise<void>
	publishPostTrip(driverId: number, until: Date | null): Promise<void>
	touchDriver(driverId: number, at?: number): void
}

export function terminalQueueChannel(terminalId: number): string {
	return `terminal:${terminalId}:queue`
}

export function driverChannel(driverId: number): string {
	return `driver:${driverId}`
}

export function bookingChannel(bookingId: number): string {
	return `booking:${bookingId}`
}

const CHANNEL_PATTERN = /^(terminal:[1-9]\d*:queue|driver:[1-9]\d*|booking:[1-9]\d*)$/

export function isRealtimeChannel(value: string): boolean {
	return CHANNEL_PATTERN.test(value)
}
