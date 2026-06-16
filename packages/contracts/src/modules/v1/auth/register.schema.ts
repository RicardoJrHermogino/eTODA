import { z } from "zod"

import { PublicSignupRoleNameSchema } from "../rbac/rbac.catalog.js"

/**
 * Registration input contract — shared between the web form (TanStack Form +
 * Zod) and the backend auth sign-up hooks.
 *
 * Fields beyond Better Auth's built-in name/email/password:
 *  - `contactNumber`     — stored on the user record (RA 10173 contactability).
 *  - `role`              — one of the public self-registration roles only.
 *  - `privacyConsentAccepted` — must be `true`; the server records the consent
 *    timestamp (`privacyConsentAt`) when the account is created.
 */
const CONTACT_NUMBER_PATTERN = /^[0-9+()\-\s]{7,20}$/

export const RegisterInputSchema = z.object({
	name: z.string().trim().min(1, "Full name is required").max(120, "Full name is too long"),
	email: z.email("Please enter a valid email address"),
	password: z
		.string()
		.min(8, "Password must be at least 8 characters")
		.max(128, "Password is too long"),
	contactNumber: z
		.string()
		.trim()
		.min(1, "Contact number is required")
		.regex(CONTACT_NUMBER_PATTERN, "Please enter a valid contact number"),
	role: PublicSignupRoleNameSchema,
	privacyConsentAccepted: z
		.boolean()
		.refine(value => value === true, {
			message: "You must accept the Privacy Notice to continue",
		}),
})

export type RegisterInput = z.infer<typeof RegisterInputSchema>
