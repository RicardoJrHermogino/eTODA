import {
	PUBLIC_SIGNUP_ROLE_NAMES,
	RegisterInputSchema,
	type RegisterInput,
} from "@repo/contracts"

/**
 * Registration form schema.
 *
 * Single source of truth lives in `@repo/contracts` so the web form and the
 * backend sign-up validation never drift apart.
 */
export const RegisterSchema = RegisterInputSchema

export type Register = RegisterInput

/** Roles a new user may pick during public self-registration. */
export const SIGNUP_ROLES = PUBLIC_SIGNUP_ROLE_NAMES

/** Human-friendly descriptions shown beside each selectable role. */
export const SIGNUP_ROLE_DESCRIPTIONS: Record<(typeof PUBLIC_SIGNUP_ROLE_NAMES)[number], string> = {
	Passenger: "Book tricycle rides from a TODA near you",
	Driver: "Join a TODA, manage your queue, and accept bookings",
	Officer: "Manage a TODA's drivers, queue, dues, and announcements",
}
