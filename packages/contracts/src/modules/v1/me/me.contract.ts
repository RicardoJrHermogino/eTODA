import { oc } from "@orpc/contract"

import { MeContextSchema, MePermissionsSchema } from "./me.schema.js"

export const meContract = {
	permissions: oc
		.route({
			method: "GET",
			path: "/me/permissions",
			summary: "Get current user permissions",
			description: "Return the current user's role names and effective permission names.",
			tags: ["Me"],
		})
		.output(MePermissionsSchema),

	context: oc
		.route({
			method: "GET",
			path: "/me/context",
			summary: "Get current user auth and TODA context",
			description:
				"Return the current user's roles, effective permissions, linked driver profile status, and officer TODA IDs.",
			tags: ["Me"],
		})
		.output(MeContextSchema),
}
