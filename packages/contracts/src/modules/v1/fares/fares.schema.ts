import { z } from "zod"

import { LatitudeSchema, LongitudeSchema } from "../terminals/terminals.schema.js"

const dateLike = z
	.union([z.date(), z.string()])
	.transform(val => (typeof val === "string" ? new Date(val) : val))

export const FareConfigSchema = z.object({
	id: z.number().int().positive(),
	todaId: z.number().int().positive(),
	baseFare: z.coerce.number().nonnegative(),
	minimumDistanceKm: z.coerce.number().nonnegative(),
	perKmRate: z.coerce.number().nonnegative(),
	isActive: z.boolean(),
	updatedById: z.string().nullable(),
	createdAt: dateLike,
	updatedAt: dateLike,
})

export type FareConfig = z.infer<typeof FareConfigSchema>

export const UpsertFareConfigSchema = z.object({
	todaId: z.number().int().positive(),
	baseFare: z.number().nonnegative().max(10000),
	minimumDistanceKm: z.number().nonnegative().max(100).default(0),
	perKmRate: z.number().nonnegative().max(1000),
	isActive: z.boolean().default(true),
})

export type UpsertFareConfigInput = z.infer<typeof UpsertFareConfigSchema>

export const ZoneFareSchema = z.object({
	id: z.number().int().positive(),
	todaId: z.number().int().positive(),
	fromZone: z.string().min(1).max(120),
	toZone: z.string().min(1).max(120),
	flatFare: z.coerce.number().nonnegative(),
	isActive: z.boolean(),
	createdAt: dateLike,
	updatedAt: dateLike,
})

export type ZoneFare = z.infer<typeof ZoneFareSchema>

export const CreateZoneFareSchema = z.object({
	todaId: z.number().int().positive(),
	fromZone: z.string().trim().min(1).max(120),
	toZone: z.string().trim().min(1).max(120),
	flatFare: z.number().nonnegative().max(10000),
	isActive: z.boolean().default(true),
})

export type CreateZoneFareInput = z.infer<typeof CreateZoneFareSchema>

export const FareEstimateRequestSchema = z.object({
	todaId: z.coerce.number().int().positive(),
	pickupLat: LatitudeSchema,
	pickupLng: LongitudeSchema,
	destinationLat: LatitudeSchema,
	destinationLng: LongitudeSchema,
	fromZone: z.string().trim().max(120).optional(),
	toZone: z.string().trim().max(120).optional(),
})

export type FareEstimateRequest = z.infer<typeof FareEstimateRequestSchema>

export const FareEstimateResponseSchema = z.object({
	estimatedFare: z.number().nonnegative(),
	estimatedDistanceKm: z.number().nonnegative(),
	pricingSource: z.enum(["zone_flat", "distance_formula"]),
	currency: z.literal("PHP"),
})

export type FareEstimateResponse = z.infer<typeof FareEstimateResponseSchema>
