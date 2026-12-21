import { oc } from "@orpc/contract"
import { z } from "zod"

import {
	DriverSchema,
	ListDriversQuerySchema,
	RegisterDriverSchema,
	ReviewDriverSchema,
	ToggleDriverOnlineSchema,
	UpdateDriverLocationSchema,
} from "./drivers.schema.js"

export const driversContract = {
	list: oc
		.route({
			method: "GET",
			path: "/drivers",
			summary: "List drivers",
			description: "List driver roster filtered by TODA, status, or online flag",
			tags: ["Drivers"],
		})
		.input(ListDriversQuerySchema)
		.output(z.array(DriverSchema)),

	register: oc
		.route({
			method: "POST",
			path: "/drivers/register",
			summary: "Apply as a TODA driver",
			description: "Submit driver onboarding application for an Approved TODA",
			tags: ["Drivers"],
		})
		.input(RegisterDriverSchema)
		.output(DriverSchema),

	review: oc
		.route({
			method: "PATCH",
			path: "/drivers/{id}/review",
			summary: "Review driver application or status",
			description: "Approve, reject, suspend, or deactivate a driver",
			tags: ["Drivers"],
		})
		.input(ReviewDriverSchema)
		.output(DriverSchema),

	updateLocation: oc
		.route({
			method: "PATCH",
			path: "/drivers/me/location",
			summary: "Update current GPS location",
			description: "Persist driver coordinates and freshness timestamp",
			tags: ["Drivers"],
		})
		.input(UpdateDriverLocationSchema)
		.output(DriverSchema),

	toggleOnline: oc
		.route({
			method: "PATCH",
			path: "/drivers/me/online",
			summary: "Toggle driver online status",
			description: "Switch driver availability online or offline",
			tags: ["Drivers"],
		})
		.input(ToggleDriverOnlineSchema)
		.output(DriverSchema),
}
