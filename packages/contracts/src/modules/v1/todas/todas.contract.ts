import { oc } from "@orpc/contract"
import { z } from "zod"

import {
	CreateTodaApplicationSchema,
	ListTodasQuerySchema,
	ReviewTodaSchema,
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
}
