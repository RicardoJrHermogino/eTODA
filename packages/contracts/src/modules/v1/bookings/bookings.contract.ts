import { oc } from "@orpc/contract"
import { z } from "zod"

import {
	BookingHistoryQuerySchema,
	BookingHistoryResponseSchema,
	BookingIdSchema,
	BookingSchema,
	CancelBookingResponseSchema,
	CancelBookingSchema,
	CreateBookingSchema,
	ListBookingsQuerySchema,
	ReportNoShowResponseSchema,
	ReportNoShowSchema,
	RespondBookingSchema,
	TransitionBookingSchema,
	TripHistoryQuerySchema,
	TripHistoryResponseSchema,
} from "./bookings.schema.js"

export const bookingsContract = {
	list: oc
		.route({
			method: "GET",
			path: "/bookings",
			summary: "List bookings",
			description: "List passenger, driver, or TODA bookings with optional filters",
			tags: ["Bookings"],
		})
		.input(ListBookingsQuerySchema)
		.output(z.array(BookingSchema)),

	history: oc
		.route({
			method: "GET",
			path: "/bookings/history",
			summary: "Ride history",
			description: "Paginated passenger or driver ride history, newest first",
			tags: ["Bookings"],
		})
		.input(BookingHistoryQuerySchema)
		.output(BookingHistoryResponseSchema),

	tripHistory: oc
		.route({
			method: "GET",
			path: "/bookings/trips",
			summary: "Officer trip history",
			description: "Filter TODA trips by terminal, driver, status, and date range",
			tags: ["Bookings"],
		})
		.input(TripHistoryQuerySchema)
		.output(TripHistoryResponseSchema),

	get: oc
		.route({
			method: "GET",
			path: "/bookings/{id}",
			summary: "Get booking by ID",
			description: "Retrieve booking state, assigned driver, and timestamps",
			tags: ["Bookings"],
		})
		.input(BookingIdSchema)
		.output(BookingSchema),

	create: oc
		.route({
			method: "POST",
			path: "/bookings",
			summary: "Create passenger booking",
			description:
				"Create a booking and trigger hybrid dispatch (terminal FIFO or post-trip nearby)",
			tags: ["Bookings"],
		})
		.input(CreateBookingSchema)
		.output(BookingSchema),

	respond: oc
		.route({
			method: "POST",
			path: "/bookings/{id}/respond",
			summary: "Driver respond to assignment",
			description: "Accept, pass, or reject an assigned booking within the accept window",
			tags: ["Bookings"],
		})
		.input(RespondBookingSchema)
		.output(BookingSchema),

	transition: oc
		.route({
			method: "PATCH",
			path: "/bookings/{id}/status",
			summary: "Transition active trip status",
			description: "Advance an accepted booking through en_route, onboard, and completed states",
			tags: ["Bookings"],
		})
		.input(TransitionBookingSchema)
		.output(BookingSchema),

	cancel: oc
		.route({
			method: "POST",
			path: "/bookings/{id}/cancel",
			summary: "Cancel booking",
			description: "Cancel a booking and apply TOR time-based queue restoration rules",
			tags: ["Bookings"],
		})
		.input(CancelBookingSchema)
		.output(CancelBookingResponseSchema),

	reportNoShow: oc
		.route({
			method: "POST",
			path: "/bookings/{id}/no-show",
			summary: "Report driver no-show",
			description:
				"Release a driver who missed the no-show SLA, log a penalty flag, and reassign the booking",
			tags: ["Bookings"],
		})
		.input(ReportNoShowSchema)
		.output(ReportNoShowResponseSchema),
}
