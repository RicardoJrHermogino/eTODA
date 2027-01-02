import { oc } from "@orpc/contract"
import { z } from "zod"

import {
	CreateTerminalSchema,
	ListTerminalsQuerySchema,
	TerminalIdSchema,
	TerminalSchema,
	UpdateTerminalSchema,
} from "./terminals.schema.js"

export const terminalsContract = {
	list: oc
		.route({
			method: "GET",
			path: "/terminals",
			summary: "List terminals",
			description: "List pilahan terminals filtered by TODA or active flag",
			tags: ["Terminals"],
		})
		.input(ListTerminalsQuerySchema)
		.output(z.array(TerminalSchema)),

	get: oc
		.route({
			method: "GET",
			path: "/terminals/{id}",
			summary: "Get terminal by ID",
			description: "Retrieve terminal details and geofence configuration",
			tags: ["Terminals"],
		})
		.input(TerminalIdSchema)
		.output(TerminalSchema),

	create: oc
		.route({
			method: "POST",
			path: "/terminals",
			summary: "Create terminal",
			description: "Create a new pilahan terminal with geofence polygon or radius",
			tags: ["Terminals"],
		})
		.input(CreateTerminalSchema)
		.output(TerminalSchema),

	update: oc
		.route({
			method: "PATCH",
			path: "/terminals/{id}",
			summary: "Update terminal",
			description: "Update terminal geofence, name, or active status",
			tags: ["Terminals"],
		})
		.input(UpdateTerminalSchema)
		.output(TerminalSchema),

	delete: oc
		.route({
			method: "DELETE",
			path: "/terminals/{id}",
			summary: "Delete terminal",
			description: "Delete a terminal that has no queued drivers or active trips",
			tags: ["Terminals"],
		})
		.input(TerminalIdSchema)
		.output(z.object({ success: z.boolean() })),
}
