import { z } from "zod"

export const TodaStatusSchema = z.enum([
	"pending",
	"under_review",
	"approved",
	"rejected",
	"suspended",
	"archived",
])

export type TodaStatus = z.infer<typeof TodaStatusSchema>

const todaSettingsFields = {
	acceptWindowSec: z.number().int().min(10).max(300),
	postTripMin: z.number().int().min(1).max(60),
	nearbyRadiusM: z.number().int().min(50).max(5000),
	cancelRestoreSec: z.number().int().min(0).max(600),
	offlineGraceSec: z.number().int().min(15).max(900),
}

export const TodaSettingsSchema = z.object({
	acceptWindowSec: todaSettingsFields.acceptWindowSec.default(45),
	postTripMin: todaSettingsFields.postTripMin.default(12),
	nearbyRadiusM: todaSettingsFields.nearbyRadiusM.default(400),
	cancelRestoreSec: todaSettingsFields.cancelRestoreSec.default(120),
	offlineGraceSec: todaSettingsFields.offlineGraceSec.default(180),
})

/** Partial settings without defaults, so omitted keys keep their stored values. */
export const TodaSettingsPatchSchema = z.object(todaSettingsFields).partial()

export type TodaSettings = z.infer<typeof TodaSettingsSchema>

const dateLike = z
	.union([z.date(), z.string()])
	.transform(val => (typeof val === "string" ? new Date(val) : val))

export const TodaSchema = z.object({
	id: z.number().int().positive(),
	name: z.string().min(1).max(200),
	description: z.string().nullable(),
	contactEmail: z.string().email().nullable(),
	contactPhone: z.string().max(32).nullable(),
	address: z.string().max(500).nullable(),
	status: TodaStatusSchema,
	isPoblacion: z.boolean(),
	settings: TodaSettingsSchema,
	serviceAreaGeojson: z.record(z.string(), z.unknown()).nullable(),
	applicantUserId: z.string().nullable(),
	approvedById: z.string().nullable(),
	approvedAt: dateLike.nullable(),
	rejectionReason: z.string().nullable(),
	createdAt: dateLike,
	updatedAt: dateLike,
})

export type Toda = z.infer<typeof TodaSchema>

export const TodaIdSchema = z.object({
	id: z.coerce.number().int().positive(),
})

export const ListTodasQuerySchema = z.object({
	status: TodaStatusSchema.optional(),
})

export const CreateTodaApplicationSchema = z.object({
	name: z.string().trim().min(2, "TODA name is required").max(200),
	description: z.string().trim().max(1000).optional(),
	contactEmail: z.string().trim().email("Invalid email").optional(),
	contactPhone: z.string().trim().min(7).max(32).optional(),
	address: z.string().trim().min(3).max(500).optional(),
	isPoblacion: z.boolean().default(false),
	serviceAreaGeojson: z.record(z.string(), z.unknown()).optional(),
})

export type CreateTodaApplicationInput = z.infer<typeof CreateTodaApplicationSchema>

export const ReviewTodaSchema = z
	.object({
		id: z.coerce.number().int().positive(),
		status: z.enum(["under_review", "approved", "rejected", "suspended", "archived"]),
		rejectionReason: z.string().trim().max(500).optional(),
	})
	.refine(
		data =>
			data.status !== "rejected" ||
			Boolean(data.rejectionReason && data.rejectionReason.length > 0),
		{
			message: "Rejection reason is required when rejecting a TODA",
			path: ["rejectionReason"],
		}
	)

export type ReviewTodaInput = z.infer<typeof ReviewTodaSchema>

export const UpdateTodaSettingsSchema = z.object({
	id: z.coerce.number().int().positive(),
	settings: TodaSettingsPatchSchema.optional(),
	serviceAreaGeojson: z.record(z.string(), z.unknown()).nullable().optional(),
})

export type UpdateTodaSettingsInput = z.infer<typeof UpdateTodaSettingsSchema>

export const TodaDocumentSchema = z.object({
	id: z.number().int().positive(),
	todaId: z.number().int().positive(),
	documentType: z.string().min(1).max(100),
	fileKey: z.string().min(1),
	fileName: z.string().min(1).max(255),
	mimeType: z.string().nullable(),
	uploadedById: z.string().nullable(),
	downloadUrl: z.string().url(),
	createdAt: dateLike,
})

export type TodaDocument = z.infer<typeof TodaDocumentSchema>

export const RequestTodaDocUploadSchema = z.object({
	id: z.coerce.number().int().positive(),
	documentType: z.string().trim().min(2).max(100),
	filename: z.string().trim().min(1).max(255),
	contentType: z.string().trim().min(3).max(120),
	sizeBytes: z.number().int().positive(),
})

export type RequestTodaDocUploadInput = z.infer<typeof RequestTodaDocUploadSchema>

export const PresignedUploadResponseSchema = z.object({
	fileKey: z.string().min(1),
	uploadUrl: z.string().url(),
	method: z.literal("PUT"),
	expiresInSec: z.number().int().positive(),
	mode: z.enum(["r2", "dev-stub"]),
})

export const AttachTodaDocumentSchema = z.object({
	id: z.coerce.number().int().positive(),
	documentType: z.string().trim().min(2).max(100),
	fileKey: z.string().trim().min(1),
	fileName: z.string().trim().min(1).max(255),
	mimeType: z.string().trim().max(120).optional(),
})

export type AttachTodaDocumentInput = z.infer<typeof AttachTodaDocumentSchema>
