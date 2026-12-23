import { oc } from "@orpc/contract"
import { z } from "zod"

import {
	AttachTodaDocumentSchema,
	CreateTodaApplicationSchema,
	ListTodasQuerySchema,
	PresignedUploadResponseSchema,
	RequestTodaDocUploadSchema,
	ReviewTodaSchema,
	TodaDocumentSchema,
	TodaIdSchema,
	TodaSchema,
	UpdateTodaSettingsSchema,
} from "./todas.schema.js"

export const todasContract = {
	list: oc
		.route({
			method: "GET",
			path: "/todas",
			summary: "List TODAs",
			description: "List TODA records with optional status filter",
			tags: ["TODAs"],
		})
		.input(ListTodasQuerySchema)
		.output(z.array(TodaSchema)),

	get: oc
		.route({
			method: "GET",
			path: "/todas/{id}",
			summary: "Get TODA by ID",
			description: "Retrieve a single TODA profile and its dispatch settings",
			tags: ["TODAs"],
		})
		.input(TodaIdSchema)
		.output(TodaSchema),

	apply: oc
		.route({
			method: "POST",
			path: "/todas",
			summary: "Submit TODA application",
			description: "Submit a new TODA onboarding application",
			tags: ["TODAs"],
		})
		.input(CreateTodaApplicationSchema)
		.output(TodaSchema),

	review: oc
		.route({
			method: "PATCH",
			path: "/todas/{id}/review",
			summary: "Review TODA status",
			description: "Approve, reject, suspend, or archive a TODA (Admin only)",
			tags: ["TODAs"],
		})
		.input(ReviewTodaSchema)
		.output(TodaSchema),

	updateSettings: oc
		.route({
			method: "PATCH",
			path: "/todas/{id}/settings",
			summary: "Update TODA dispatch settings",
			description: "Update accept window, post-trip window, nearby radius, and grace timers",
			tags: ["TODAs"],
		})
		.input(UpdateTodaSettingsSchema)
		.output(TodaSchema),

	requestDocumentUpload: oc
		.route({
			method: "POST",
			path: "/todas/{id}/documents/upload-url",
			summary: "Request R2 presigned upload URL for TODA document",
			description: "Generate a short-lived presigned PUT URL for uploading supporting TODA documents",
			tags: ["TODAs"],
		})
		.input(RequestTodaDocUploadSchema)
		.output(PresignedUploadResponseSchema),

	attachDocument: oc
		.route({
			method: "POST",
			path: "/todas/{id}/documents",
			summary: "Attach uploaded R2 document to TODA",
			description: "Persist uploaded TODA supporting document metadata and return presigned download URL",
			tags: ["TODAs"],
		})
		.input(AttachTodaDocumentSchema)
		.output(TodaDocumentSchema),

	listDocuments: oc
		.route({
			method: "GET",
			path: "/todas/{id}/documents",
			summary: "List TODA documents",
			description: "List uploaded supporting documents for a TODA with presigned download URLs",
			tags: ["TODAs"],
		})
		.input(TodaIdSchema)
		.output(z.array(TodaDocumentSchema)),
}
