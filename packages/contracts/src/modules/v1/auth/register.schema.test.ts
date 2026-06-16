import { describe, expect, it } from "vitest"

import { RegisterInputSchema } from "./register.schema"

const validInput = {
	name: "Juan Dela Cruz",
	email: "juan@example.com",
	password: "supersecret",
	contactNumber: "+63 917 555 1234",
	role: "Driver" as const,
	privacyConsentAccepted: true,
}

describe("RegisterInputSchema", () => {
	it("accepts a complete passenger/driver/officer registration", () => {
		const result = RegisterInputSchema.parse(validInput)
		expect(result.role).toBe("Driver")
		expect(result.privacyConsentAccepted).toBe(true)
	})

	it("rejects when the privacy notice is not accepted", () => {
		const result = RegisterInputSchema.safeParse({
			...validInput,
			privacyConsentAccepted: false,
		})
		expect(result.success).toBe(false)
		if (!result.success) {
			expect(result.error.issues.some(issue => issue.path[0] === "privacyConsentAccepted")).toBe(
				true
			)
		}
	})

	it("rejects Admin as a public self-registration role", () => {
		const result = RegisterInputSchema.safeParse({ ...validInput, role: "Admin" })
		expect(result.success).toBe(false)
	})

	it("rejects an unknown role", () => {
		const result = RegisterInputSchema.safeParse({ ...validInput, role: "Superuser" })
		expect(result.success).toBe(false)
	})

	it("requires a contact number", () => {
		const result = RegisterInputSchema.safeParse({ ...validInput, contactNumber: "" })
		expect(result.success).toBe(false)
	})

	it("rejects an invalid contact number", () => {
		const result = RegisterInputSchema.safeParse({ ...validInput, contactNumber: "not-a-phone!!" })
		expect(result.success).toBe(false)
	})

	it("rejects a short password", () => {
		const result = RegisterInputSchema.safeParse({ ...validInput, password: "short" })
		expect(result.success).toBe(false)
	})

	it("rejects an invalid email", () => {
		const result = RegisterInputSchema.safeParse({ ...validInput, email: "nope" })
		expect(result.success).toBe(false)
	})
})
