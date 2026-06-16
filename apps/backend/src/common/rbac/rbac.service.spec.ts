import { RbacService } from "./rbac.service"

jest.mock("@repo/contracts", () => ({
	ADMIN_ROLE: "Admin",
	PERMISSION_NAMES: [
		"booking:read",
		"booking:create",
		"booking:manage",
		"booking:*",
		"users:read",
		"users:manage",
	],
}))

jest.mock("@repo/db/schema", () => ({
	permissions: { id: "permissionId", name: "permissionName" },
	rolePermissions: { roleId: "roleId", permissionId: "permissionId" },
	roles: { id: "roleId", name: "roleName" },
	userRoles: { userId: "userId", roleId: "roleId" },
	users: { id: "userId" },
}))

jest.mock("@/common/database/database.client", () => ({
	db: {
		select: jest.fn(),
		insert: jest.fn(),
		delete: jest.fn(),
	},
}))

describe("RbacService", () => {
	it("returns all resolved roles and catalog-ordered permissions from the cached resolved set", async () => {
		const cacheService = {
			get: jest.fn(() => ({
				roleNames: new Set(["Passenger", "Admin", "Owner"]),
				permissionNames: new Set(["users:read", "booking:read", "booking:*", "billing:read"]),
			})),
			set: jest.fn(),
			invalidate: jest.fn(),
		}

		const service = new RbacService(cacheService as never)

		await expect(service.getUserAccess("user-1")).resolves.toEqual({
			roles: ["Admin", "Owner", "Passenger"],
			permissions: ["booking:read", "booking:*", "users:read"],
		})
		expect(cacheService.get).toHaveBeenCalledWith("user-1")
		expect(cacheService.set).not.toHaveBeenCalled()
	})
})
