import { oc } from "@orpc/contract"
import { z } from "zod"

import {
	CreateZoneFareSchema,
	FareConfigSchema,
	FareEstimateRequestSchema,
	FareEstimateResponseSchema,
	UpsertFareConfigSchema,
	ZoneFareSchema,
} from "./fares.schema.js"

export const faresContract = {
	estimate: oc
		.route({
			method: "POST",
			path: "/fares/estimate",
			summary: "Estimate ride fare",
			description: "Calculate estimated PHP fare using zone flat rate or distance formula",
			tags: ["Fares"],
		})
		.input(FareEstimateRequestSchema)
		.output(FareEstimateResponseSchema),

	upsertConfig: oc
		.route({
			method: "PUT",
			path: "/fares/config",
			summary: "Create or update TODA fare configuration",
			description: "Configure base fare, minimum distance, and per-km rate for a TODA",
			tags: ["Fares"],
		})
		.input(UpsertFareConfigSchema)
		.output(FareConfigSchema),

	listZoneFares: oc
		.route({
			method: "GET",
			path: "/fares/zones",
			summary: "List zone flat fares",
			description: "List configured zone-to-zone flat fares for a TODA",
			tags: ["Fares"],
		})
		.input(z.object({ todaId: z.coerce.number().int().positive() }))
		.output(z.array(ZoneFareSchema)),

	createZoneFare: oc
		.route({
			method: "POST",
			path: "/fares/zones",
			summary: "Create zone flat fare",
			description: "Add a zone-to-zone flat fare entry for a TODA",
			tags: ["Fares"],
		})
		.input(CreateZoneFareSchema)
		.output(ZoneFareSchema),
}
