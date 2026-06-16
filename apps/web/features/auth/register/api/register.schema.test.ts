import { describe, expect, it } from "vitest"

import { RegisterSchema, SIGNUP_ROLES } from "./register.schema"

const validInput = {
	name: "Maria Santos",
	email: "maria@example.com",
	password: "supersecret",
	contactNumber: "09171234567",
	role: "Passenger" as const,
	privacyConsentAccepted: true,
}

describe("RegisterSchema (web)", () => {
	it("exposes the public self-registration roles", () => {
		expect(SIGNUP_ROLES).toEqual(["Passenger", "Driver", "Officer"])
		expect(SIGNUP_ROLES).not.toContain("Admin")
	})

	it("accepts a valid registration with role + privacy consent", () => {
		expect(RegisterSchema.safeParse(validInput).success).toBe(true)
	})

	it("rejects submission when privacy consent is not accepted", () => {
		const result = RegisterSchema.safeParse({ ...validInput, privacyConsentAccepted: false })
		expect(result.success).toBe(false)
	})

	it("rejects a missing contact number", () => {
		const result = RegisterSchema.safeParse({ ...validInput, contactNumber: "" })
		expect(result.success).toBe(false)
	})

	it("rejects Admin self-registration", () => {
		const result = RegisterSchema.safeParse({ ...validInput, role: "Admin" })
		expect(result.success).toBe(false)
	})
})
