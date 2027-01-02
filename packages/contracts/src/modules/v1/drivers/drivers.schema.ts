import { z } from "zod"

import {
	LatitudeSchema,
	LongitudeSchema,
	QueryBooleanSchema,
} from "../terminals/terminals.schema.js"

export const DriverStatusSchema = z.enum([
	"pending",
	"approved",
	"rejected",
	"suspended",
	"inactive",
])

export type DriverStatus = z.infer<typeof DriverStatusSchema>

const dateLike = z
	.union([z.date(), z.string()])
	.transform(val => (typeof val === "string" ? new Date(val) : val))

export const DriverSchema = z.object({
	id: z.number().int().positive(),
	userId: z.string(),
	todaId: z.number().int().positive(),
	licenseNumber: z.string().min(1),
	tricycleNumber: z.string().min(1),
	membershipNumber: z.string().nullable(),
	vehicleInfo: z.string().nullable(),
	status: DriverStatusSchema,
	isOnline: z.boolean(),
	currentLat: z.coerce.number().min(-90).max(90).nullable(),
	currentLng: z.coerce.number().min(-180).max(180).nullable(),
	locationUpdatedAt: dateLike.nullable(),
	postTripAvailableUntil: dateLike.nullable(),
	averageRating: z.coerce.number().min(0).max(5).nullable(),
	reviewedById: z.string().nullable(),
	reviewedAt: dateLike.nullable(),
	rejectionReason: z.string().nullable(),
	createdAt: dateLike,
	updatedAt: dateLike,
})

export type Driver = z.infer<typeof DriverSchema>

export const ListDriversQuerySchema = z.object({
	todaId: z.coerce.number().int().positive().optional(),
	status: DriverStatusSchema.optional(),
	isOnline: QueryBooleanSchema.optional(),
})

export const RegisterDriverSchema = z.object({
	todaId: z.number().int().positive(),
	licenseNumber: z.string().trim().min(3, "License number is required").max(64),
	tricycleNumber: z.string().trim().min(1, "Tricycle/plate number is required").max(64),
	membershipNumber: z.string().trim().max(64).optional(),
	vehicleInfo: z.string().trim().max(255).optional(),
})

export type RegisterDriverInput = z.infer<typeof RegisterDriverSchema>

export const ReviewDriverSchema = z
	.object({
		id: z.coerce.number().int().positive(),
		status: z.enum(["approved", "rejected", "suspended", "inactive"]),
		rejectionReason: z.string().trim().max(500).optional(),
	})
	.refine(
		data =>
			data.status !== "rejected" ||
			Boolean(data.rejectionReason && data.rejectionReason.length > 0),
		{
			message: "Rejection reason is required when rejecting a driver",
			path: ["rejectionReason"],
		}
	)

export type ReviewDriverInput = z.infer<typeof ReviewDriverSchema>

export const UpdateDriverLocationSchema = z.object({
	lat: LatitudeSchema,
	lng: LongitudeSchema,
})

export type UpdateDriverLocationInput = z.infer<typeof UpdateDriverLocationSchema>

export const ToggleDriverOnlineSchema = z.object({
	isOnline: z.boolean(),
})

export type ToggleDriverOnlineInput = z.infer<typeof ToggleDriverOnlineSchema>
