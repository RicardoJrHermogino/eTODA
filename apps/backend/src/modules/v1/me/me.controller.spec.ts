import { UnauthorizedException } from "@nestjs/common"
import { Test, type TestingModule } from "@nestjs/testing"

import { RbacService } from "@/common/rbac/rbac.service"

import { MeController } from "./me.controller"
import { MeService } from "./me.service"

jest.mock("@orpc/nest", () => ({
	Implement: () => () => undefined,
}))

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
	ROLE_NAMES: ["Admin", "Officer", "Driver", "Passenger"],
}))

jest.mock("@/common/rbac/rbac.service", () => ({
	RbacService: jest.fn(),
}))

jest.mock("./me.service", () => ({
	MeService: jest.fn(),
}))

jest.mock("@orpc/server", () => ({
	implement: jest.fn(() => ({
		handler: jest.fn((fn: () => unknown) => fn()),
	})),
}))

jest.mock("@/config/api-versions.config", () => ({
	v1: {
		me: {
			permissions: {},
			context: {},
		},
	},
}))

jest.mock("@thallesp/nestjs-better-auth", () => ({
	Session: () => () => undefined,
}))

describe("MeController", () => {
	let controller: MeController
	let rbacService: { getUserAccess: jest.Mock }
	let meService: { getUserContext: jest.Mock }

	beforeEach(async () => {
		rbacService = {
			getUserAccess: jest.fn(),
		}
		meService = {
			getUserContext: jest.fn(),
		}

		const module: TestingModule = await Test.createTestingModule({
			controllers: [MeController],
			providers: [
				{ provide: RbacService, useValue: rbacService },
				{ provide: MeService, useValue: meService },
			],
		}).compile()

		controller = module.get(MeController)
	})

	it("returns the current user's roles and permissions", async () => {
		rbacService.getUserAccess.mockResolvedValue({
			roles: ["Passenger"],
			permissions: ["booking:read"],
		})

		await expect(controller.getPermissions({ user: { id: "user-1" } } as never)).resolves.toEqual({
			roles: ["Passenger"],
			permissions: ["booking:read"],
		})
		expect(rbacService.getUserAccess).toHaveBeenCalledWith("user-1")
	})

	it("returns the current user's enriched auth and driver context", async () => {
		const expected = {
			roles: ["Driver"],
			permissions: ["queue:read", "booking:read"],
			driverProfile: {
				id: 7,
				todaId: 1,
				status: "approved",
				isOnline: true,
				tricycleNumber: "TRI-007",
			},
			officerTodaIds: [],
		}
		meService.getUserContext.mockResolvedValue(expected)

		await expect(controller.getContext({ user: { id: "driver-user-1" } } as never)).resolves.toEqual(
			expected
		)
		expect(meService.getUserContext).toHaveBeenCalledWith("driver-user-1")
	})

	it("throws UnauthorizedException if the session is missing", async () => {
		await expect(controller.getPermissions(undefined)).rejects.toBeInstanceOf(UnauthorizedException)
		await expect(controller.getContext(undefined)).rejects.toBeInstanceOf(UnauthorizedException)
		expect(rbacService.getUserAccess).not.toHaveBeenCalled()
		expect(meService.getUserContext).not.toHaveBeenCalled()
	})
})
