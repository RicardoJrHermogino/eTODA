import { describe, expect, it } from "vitest"

import {
	MeContextSchema,
	MePermissionsSchema,
	type MeContext,
	type MePermissions,
} from "./me.schema"

describe("MePermissionsSchema", () => {
	it("parses current-user roles and permissions", () => {
		const result: MePermissions = MePermissionsSchema.parse({
			roles: ["Officer", "Passenger"],
			permissions: ["booking:*", "users:read"],
		})

		expect(result.roles).toEqual(["Officer", "Passenger"])
		expect(result.permissions).toEqual(["booking:*", "users:read"])
	})

	it("allows an admin role without expanded permissions", () => {
		const result = MePermissionsSchema.parse({
			roles: ["Admin"],
			permissions: [],
		})

		expect(result).toEqual({ roles: ["Admin"], permissions: [] })
	})

	it("allows custom non-catalog role names from the database", () => {
		const result = MePermissionsSchema.parse({
			roles: ["Owner"],
			permissions: [],
		})

		expect(result.roles).toEqual(["Owner"])
	})

	it("rejects non-catalog permission names", () => {
		const result = MePermissionsSchema.safeParse({
			roles: ["Owner"],
			permissions: ["billing:read"],
		})

		expect(result.success).toBe(false)
	})
})

describe("MeContextSchema", () => {
	it("parses driver profile and officer TODA IDs alongside access", () => {
		const parsed: MeContext = MeContextSchema.parse({
			roles: ["Driver"],
			permissions: ["queue:read", "booking:read"],
			driverProfile: {
				id: 12,
				todaId: 3,
				status: "pending",
				isOnline: false,
				tricycleNumber: "TRI-108",
			},
			officerTodaIds: [],
		})

		expect(parsed.driverProfile?.status).toBe("pending")
		expect(parsed.officerTodaIds).toEqual([])
	})

	it("accepts null driverProfile for non-driver accounts", () => {
		const parsed = MeContextSchema.parse({
			roles: ["Officer"],
			permissions: ["toda:read", "driver:*"],
			driverProfile: null,
			officerTodaIds: [1, 2],
		})

		expect(parsed.driverProfile).toBeNull()
		expect(parsed.officerTodaIds).toEqual([1, 2])
	})
})
