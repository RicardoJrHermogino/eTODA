import { z } from "zod"

export const LatitudeSchema = z.number().min(-90).max(90)
export const LongitudeSchema = z.number().min(-180).max(180)

export const GeoPointSchema = z.object({
	lat: LatitudeSchema,
	lng: LongitudeSchema,
})

export type GeoPoint = z.infer<typeof GeoPointSchema>

const LinearRingSchema = z
	.array(z.tuple([LongitudeSchema, LatitudeSchema]))
	.min(4, "GeoJSON polygon ring requires at least 4 coordinates")

export const GeoPolygonSchema = z.object({
	type: z.literal("Polygon"),
	coordinates: z.array(LinearRingSchema).min(1),
})

export type GeoPolygon = z.infer<typeof GeoPolygonSchema>

const dateLike = z
	.union([z.date(), z.string()])
	.transform(val => (typeof val === "string" ? new Date(val) : val))

export const TerminalSchema = z.object({
	id: z.number().int().positive(),
	todaId: z.number().int().positive(),
	name: z.string().min(1).max(200),
	geofenceGeojson: GeoPolygonSchema.nullable(),
	centerLat: z.coerce.number().min(-90).max(90).nullable(),
	centerLng: z.coerce.number().min(-180).max(180).nullable(),
	radiusM: z.number().int().min(10).max(5000),
	isActive: z.boolean(),
	createdAt: dateLike,
	updatedAt: dateLike,
})

export type Terminal = z.infer<typeof TerminalSchema>

export const TerminalIdSchema = z.object({
	id: z.coerce.number().int().positive(),
})

/** Query-string boolean that treats "false" and "0" as false. */
export const QueryBooleanSchema = z.union([
	z.boolean(),
	z.enum(["true", "false", "1", "0"]).transform(val => val === "true" || val === "1"),
])

export const ListTerminalsQuerySchema = z.object({
	todaId: z.coerce.number().int().positive().optional(),
	activeOnly: QueryBooleanSchema.optional(),
})

export type ListTerminalsQuery = z.infer<typeof ListTerminalsQuerySchema>

export const CreateTerminalSchema = z
	.object({
		todaId: z.number().int().positive(),
		name: z.string().trim().min(2, "Terminal name is required").max(200),
		geofenceGeojson: GeoPolygonSchema.optional(),
		centerLat: LatitudeSchema.optional(),
		centerLng: LongitudeSchema.optional(),
		radiusM: z.number().int().min(10).max(5000).default(100),
		isActive: z.boolean().default(true),
	})
	.refine(
		data =>
			Boolean(data.geofenceGeojson) ||
			(data.centerLat !== undefined && data.centerLng !== undefined),
		{
			message: "Provide either geofenceGeojson or both centerLat and centerLng",
			path: ["geofenceGeojson"],
		}
	)

export type CreateTerminalInput = z.infer<typeof CreateTerminalSchema>

export const UpdateTerminalSchema = z.object({
	id: z.coerce.number().int().positive(),
	name: z.string().trim().min(2).max(200).optional(),
	geofenceGeojson: GeoPolygonSchema.nullable().optional(),
	centerLat: LatitudeSchema.nullable().optional(),
	centerLng: LongitudeSchema.nullable().optional(),
	radiusM: z.number().int().min(10).max(5000).optional(),
	isActive: z.boolean().optional(),
})

export type UpdateTerminalInput = z.infer<typeof UpdateTerminalSchema>
