import { NotFoundException } from "@nestjs/common"

import { roles as ROLES, userRoles as USER_ROLES, users as USERS } from "@repo/db/schema"

import { RbacService } from "./rbac.service"

jest.mock("@repo/contracts", () => ({
	ADMIN_ROLE: "Admin",
	PERMISSION_NAMES: ["booking:read"],
}))

jest.mock("@repo/db/schema", () => ({
	permissions: { id: "permissionId", name: "permissionName" },
	rolePermissions: { roleId: "roleId", permissionId: "permissionId" },
	roles: { __table: "roles" },
	userRoles: { __table: "user_roles" },
	users: { __table: "users" },
}))

// Each test installs its own select/insert/delete behavior on this object.
const db = {
	select: jest.fn(),
	insert: jest.fn(),
	delete: jest.fn(),
}

jest.mock("@/common/database/database.client", () => ({
	get db() {
		return db
	},
}))

/**
 * Builds a `db.select()` mock that resolves rows based on the table passed to
 * `.from()`, mirroring the chainable Drizzle query builder used by RbacService.
 */
function mockSelect(rowsByTable: Map<unknown, unknown[]>) {
	db.select.mockImplementation(() => ({
		from: (table: unknown) => ({
			where: () => Promise.resolve(rowsByTable.get(table) ?? []),
		}),
	}))
}

describe("RbacService.assignRole", () => {
	let cacheService: { get: jest.Mock; set: jest.Mock; invalidate: jest.Mock }
	let service: RbacService
	let onConflictDoNothing: jest.Mock
	let values: jest.Mock

	beforeEach(() => {
		jest.clearAllMocks()
		cacheService = { get: jest.fn(), set: jest.fn(), invalidate: jest.fn() }
		service = new RbacService(cacheService as never)

		onConflictDoNothing = jest.fn().mockResolvedValue(undefined)
		values = jest.fn().mockReturnValue({ onConflictDoNothing })
		db.insert.mockReturnValue({ values })
	})

	it("assigns an existing role to an existing user and invalidates the cache", async () => {
		mockSelect(
			new Map<unknown, unknown[]>([
				[USERS, [{ id: "user-1" }]],
				[ROLES, [{ id: 7, name: "Driver" }]],
			])
		)

		await service.assignRole("user-1", "Driver")

		expect(db.insert).toHaveBeenCalledWith(USER_ROLES)
		expect(values).toHaveBeenCalledWith({ userId: "user-1", roleId: 7 })
		expect(onConflictDoNothing).toHaveBeenCalledTimes(1)
		expect(cacheService.invalidate).toHaveBeenCalledWith("user-1")
	})

	it("throws when the target user does not exist", async () => {
		mockSelect(new Map<unknown, unknown[]>([[USERS, []]]))

		await expect(service.assignRole("ghost", "Driver")).rejects.toBeInstanceOf(NotFoundException)
		expect(db.insert).not.toHaveBeenCalled()
	})

	it("throws when the role does not exist", async () => {
		mockSelect(
			new Map<unknown, unknown[]>([
				[USERS, [{ id: "user-1" }]],
				[ROLES, []],
			])
		)

		await expect(service.assignRole("user-1", "Nonexistent")).rejects.toBeInstanceOf(
			NotFoundException
		)
		expect(db.insert).not.toHaveBeenCalled()
	})
})
