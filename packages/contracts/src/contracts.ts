/**
 * Central contract registry
 * Re-exports version routers
 */

// V1 contracts (routers)
export { v1Contract } from "./modules/v1/v1.contract.js"
export type { V1Contract } from "./modules/v1/v1.contract.js"

// Example todos schemas + types
export {
	TodoSchema,
	CreateTodoSchema,
	UpdateTodoRequestSchema,
} from "./modules/v1/examples/todos/todos.schema.js"
export type {
	Todo,
	CreateTodoInput,
	UpdateTodoRequest,
} from "./modules/v1/examples/todos/todos.schema.js"

// RBAC catalog (shared constants, enums, types)
export * from "./modules/v1/rbac/rbac.catalog.js"

// RBAC administration contract + schemas
export { rbacContract } from "./modules/v1/rbac/rbac.contract.js"
export {
	RoleSchema,
	CreateRoleSchema,
	UpdateRoleRequestSchema,
	SetRolePermissionsRequestSchema,
	RoleIdSchema,
	DeleteRoleResponseSchema,
	PermissionSchema,
	UserWithRolesSchema,
	AssignRoleRequestSchema,
	RemoveRoleRequestSchema,
	UserRoleMutationResponseSchema,
} from "./modules/v1/rbac/rbac.schema.js"
export type {
	Role,
	CreateRoleInput,
	UpdateRoleRequest,
	SetRolePermissionsRequest,
	PermissionCatalogEntry,
	UserWithRoles,
	AssignRoleRequest,
	RemoveRoleRequest,
} from "./modules/v1/rbac/rbac.schema.js"

// Auth registration contract (shared web form + backend sign-up validation)
export { RegisterInputSchema } from "./modules/v1/auth/register.schema.js"
export type { RegisterInput } from "./modules/v1/auth/register.schema.js"

// Current-user access schemas
export { meContract } from "./modules/v1/me/me.contract.js"
export {
	MePermissionsSchema,
	MeDriverProfileSchema,
	MeContextSchema,
} from "./modules/v1/me/me.schema.js"
export type { MePermissions, MeDriverProfile, MeContext } from "./modules/v1/me/me.schema.js"

// Core eTODA v1 contracts & schemas
export { todasContract } from "./modules/v1/todas/todas.contract.js"
export * from "./modules/v1/todas/todas.schema.js"

export { terminalsContract } from "./modules/v1/terminals/terminals.contract.js"
export * from "./modules/v1/terminals/terminals.schema.js"

export { driversContract } from "./modules/v1/drivers/drivers.contract.js"
export * from "./modules/v1/drivers/drivers.schema.js"

export { faresContract } from "./modules/v1/fares/fares.contract.js"
export * from "./modules/v1/fares/fares.schema.js"

export { queueContract } from "./modules/v1/queue/queue.contract.js"
export * from "./modules/v1/queue/queue.schema.js"

export { bookingsContract } from "./modules/v1/bookings/bookings.contract.js"
export * from "./modules/v1/bookings/bookings.schema.js"

// Future versions:
// export { v2Contract, type V2Contract } from "./modules/v2/v2.contract.js"
// export const v2 = { ... }
// export type { Todo as V2Todo, ... } from "./modules/v2/..."
