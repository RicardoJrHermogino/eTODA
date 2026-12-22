import { z } from "zod"

import { LatitudeSchema, LongitudeSchema } from "../terminals/terminals.schema.js"

export const BookingStatusSchema = z.enum([
	"requested",
	"pending",
	"assigned",
	"accepted",
	"en_route",
	"onboard",
	"in_progress",
	"completed",
	"cancelled",
	"unserved",
])

export type BookingStatus = z.infer<typeof BookingStatusSchema>

export const BookingTypeSchema = z.enum(["terminal", "street"])
export type BookingType = z.infer<typeof BookingTypeSchema>

export const BookingCancelBySchema = z.enum(["passenger", "driver", "system"])
export type BookingCancelBy = z.infer<typeof BookingCancelBySchema>

const dateLike = z
	.union([z.date(), z.string()])
	.transform(val => (typeof val === "string" ? new Date(val) : val))

export const BookingSchema = z.object({
	id: z.number().int().positive(),
	passengerId: z.string(),
	todaId: z.number().int().positive(),
	terminalId: z.number().int().positive().nullable(),
	assignedDriverId: z.number().int().positive().nullable(),
	bookingType: BookingTypeSchema,
	pickupLocation: z.string().min(1),
	destinationLocation: z.string().min(1),
	pickupLat: z.coerce.number().min(-90).max(90).nullable(),
	pickupLng: z.coerce.number().min(-180).max(180).nullable(),
	destinationLat: z.coerce.number().min(-90).max(90).nullable(),
	destinationLng: z.coerce.number().min(-180).max(180).nullable(),
	estimatedFare: z.coerce.number().nonnegative().nullable(),
	estimatedDistanceKm: z.coerce.number().nonnegative().nullable(),
	status: BookingStatusSchema,
	cancelReason: z.string().nullable(),
	cancelBy: BookingCancelBySchema.nullable(),
	assignedAt: dateLike.nullable(),
	acceptedAt: dateLike.nullable(),
	startedAt: dateLike.nullable(),
	completedAt: dateLike.nullable(),
	createdAt: dateLike,
	updatedAt: dateLike,
})

export type Booking = z.infer<typeof BookingSchema>

export const BookingIdSchema = z.object({
	id: z.coerce.number().int().positive(),
})

export const CreateBookingSchema = z.object({
	todaId: z.number().int().positive(),
	terminalId: z.number().int().positive().optional(),
	pickupLocation: z.string().trim().min(2, "Pickup location is required").max(300),
	destinationLocation: z.string().trim().min(2, "Destination is required").max(300),
	pickupLat: LatitudeSchema,
	pickupLng: LongitudeSchema,
	destinationLat: LatitudeSchema,
	destinationLng: LongitudeSchema,
})

export type CreateBookingInput = z.infer<typeof CreateBookingSchema>

export const RespondBookingSchema = z.object({
	id: z.coerce.number().int().positive(),
	action: z.enum(["accept", "pass", "reject"]),
})

export type RespondBookingInput = z.infer<typeof RespondBookingSchema>

export const TransitionBookingSchema = z.object({
	id: z.coerce.number().int().positive(),
	status: z.enum(["en_route", "onboard", "completed"]),
})

export type TransitionBookingInput = z.infer<typeof TransitionBookingSchema>

export const CancelBookingSchema = z.object({
	id: z.coerce.number().int().positive(),
	reason: z.string().trim().min(3, "Cancellation reason is required").max(500),
})

export type CancelBookingInput = z.infer<typeof CancelBookingSchema>

export const CancelBookingResponseSchema = z.object({
	booking: BookingSchema,
	driverQueueEffect: z.enum(["none", "restored_front", "sent_to_end"]),
	driverMessage: z.string(),
})

export const ListBookingsQuerySchema = z.object({
	todaId: z.coerce.number().int().positive().optional(),
	status: BookingStatusSchema.optional(),
	limit: z.coerce.number().int().min(1).max(100).default(25),
})
