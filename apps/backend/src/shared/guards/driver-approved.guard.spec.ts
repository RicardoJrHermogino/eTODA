import { ForbiddenException, UnauthorizedException, type ExecutionContext } from "@nestjs/common"
import type { Reflector } from "@nestjs/core"

import { DriverApprovedGuard, type ApprovedDriverRecord } from "./driver-approved.guard"

jest.mock("@repo/db/schema", () => ({
	drivers: {},
}))

jest.mock("@/common/database/database.client", () => ({
	db: {},
}))

function createMockContext(request: Record<string, unknown>): ExecutionContext {
	return {
		getHandler: () => ({}),
		getClass: () => ({}),
		switchToHttp: () => ({
			getRequest: () => request,
		}),
	} as unknown as ExecutionContext
}

describe("DriverApprovedGuard", () => {
	const reflector = {
		getAllAndOverride: jest.fn(),
	} as unknown as Reflector

	beforeEach(() => {
		jest.clearAllMocks()
	})

	it("passes through when @RequireApprovedDriver is not applied", async () => {
		;(reflector.getAllAndOverride as jest.Mock).mockReturnValue(false)
		const lookup = jest.fn()
		const guard = new DriverApprovedGuard(reflector, lookup)

		await expect(guard.canActivate(createMockContext({}))).resolves.toBe(true)
		expect(lookup).not.toHaveBeenCalled()
	})

	it("throws UnauthorizedException when session is absent", async () => {
		;(reflector.getAllAndOverride as jest.Mock).mockReturnValue(true)
		const guard = new DriverApprovedGuard(reflector, jest.fn())

		await expect(guard.canActivate(createMockContext({}))).rejects.toBeInstanceOf(
			UnauthorizedException
		)
	})

	it("blocks pending and suspended drivers with DRIVER_NOT_APPROVED", async () => {
		;(reflector.getAllAndOverride as jest.Mock).mockReturnValue(true)

		for (const status of ["pending", "suspended", "rejected"]) {
			const guard = new DriverApprovedGuard(reflector, async () => ({
				id: 1,
				todaId: 1,
				status,
				isOnline: false,
			}))

			await expect(
				guard.canActivate(createMockContext({ session: { user: { id: "u-1" } } }))
			).rejects.toThrow(ForbiddenException)
		}
	})

	it("allows approved drivers and attaches driver record to request", async () => {
		;(reflector.getAllAndOverride as jest.Mock).mockReturnValue(true)
		const driver: ApprovedDriverRecord = {
			id: 4,
			todaId: 2,
			status: "approved",
			isOnline: true,
		}
		const request: Record<string, unknown> = { session: { user: { id: "u-approved" } } }
		const guard = new DriverApprovedGuard(reflector, async () => driver)

		await expect(guard.canActivate(createMockContext(request))).resolves.toBe(true)
		expect(request.driver).toEqual(driver)
	})
})
