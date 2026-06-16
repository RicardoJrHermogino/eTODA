import { z } from "zod"

/**
 * RBAC catalog — eTODA roles and permissions.
 *
 * Shared role and permission constants, Zod enums, and inferred types.
 * Consumed by the backend RBAC guard, seed scripts, and the frontend.
 */

// ---------------------------------------------------------------------------
// Role names
// ---------------------------------------------------------------------------

/** Canonical eTODA role names. Order is significant for display only. */
export const ROLE_NAMES = ["Admin", "Officer", "Driver", "Passenger"] as const

/** Zod enum validating a role name. */
export const RoleNameSchema = z.enum(ROLE_NAMES)

/**
 * The super-role. The RBAC guard short-circuits and grants access when a
 * principal holds this role, regardless of the required permission.
 */
export const ADMIN_ROLE = "Admin" as const

/** A valid role name. */
export type RoleName = z.infer<typeof RoleNameSchema>

/**
 * Roles a member of the public may select during self-registration.
 *
 * `Admin` is intentionally excluded: administrators are seeded or assigned by an
 * existing administrator, never granted through public sign-up. The registration
 * contract and the auth sign-up hooks both validate against this list so a
 * crafted request cannot escalate a new account to a privileged role.
 */
export const PUBLIC_SIGNUP_ROLE_NAMES = ["Passenger", "Driver", "Officer"] as const

/** Zod enum validating a role name allowed for public self-registration. */
export const PublicSignupRoleNameSchema = z.enum(PUBLIC_SIGNUP_ROLE_NAMES)

/** A role name a member of the public may self-assign at registration. */
export type PublicSignupRoleName = z.infer<typeof PublicSignupRoleNameSchema>

// ---------------------------------------------------------------------------
// Permission catalog
// ---------------------------------------------------------------------------

/**
 * Permission naming convention: `resource:action`.
 *
 * Wildcard semantics: `resource:*` grants all actions on that resource.
 */
export const PERMISSION_NAMES = [
	// Platform administration
	"platform:read",
	"platform:manage",
	// TODA management
	"toda:read",
	"toda:create",
	"toda:manage",
	"toda:*",
	// Driver management
	"driver:read",
	"driver:manage",
	"driver:*",
	// Queue management
	"queue:read",
	"queue:manage",
	"queue:*",
	// Bookings
	"booking:read",
	"booking:create",
	"booking:manage",
	"booking:*",
	// Attendance
	"attendance:read",
	"attendance:manage",
	"attendance:*",
	// Dues
	"dues:read",
	"dues:manage",
	"dues:*",
	// Announcements
	"announcement:read",
	"announcement:manage",
	"announcement:*",
	// Reports
	"report:read",
	"report:export",
	// User management (system admin)
	"users:read",
	"users:manage",
] as const

/** Zod enum validating a permission name. */
export const PermissionNameSchema = z.enum(PERMISSION_NAMES)

/** A valid permission name. */
export type PermissionName = z.infer<typeof PermissionNameSchema>
