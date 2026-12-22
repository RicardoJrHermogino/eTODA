import { z } from "zod"

import { PermissionNameSchema } from "../rbac/rbac.catalog.js"

export const MePermissionsSchema = z.object({
	roles: z.array(z.string()),
	permissions: z.array(PermissionNameSchema),
})

export type MePermissions = z.infer<typeof MePermissionsSchema>

export const MeDriverProfileSchema = z.object({
	id: z.number().int().positive(),
	todaId: z.number().int().positive(),
	status: z.enum(["pending", "approved", "rejected", "suspended", "inactive"]),
	isOnline: z.boolean(),
	tricycleNumber: z.string(),
})

export type MeDriverProfile = z.infer<typeof MeDriverProfileSchema>

export const MeContextSchema = MePermissionsSchema.extend({
	driverProfile: MeDriverProfileSchema.nullable(),
	officerTodaIds: z.array(z.number().int().positive()),
})

export type MeContext = z.infer<typeof MeContextSchema>
