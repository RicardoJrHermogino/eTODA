import { Controller, UnauthorizedException, UseGuards } from "@nestjs/common"
import { Implement } from "@orpc/nest"
import { implement } from "@orpc/server"
import { Session, type UserSession } from "@thallesp/nestjs-better-auth"

import { ADMIN_ROLE } from "@repo/contracts"

import { RbacService } from "@/common/rbac/rbac.service"
import { v1 } from "@/config/api-versions.config"
import { RequireApprovedDriver } from "@/shared/decorators/require-approved-driver.decorator"
import { RequirePermissions } from "@/shared/decorators/require-permissions.decorator"
import { DriverApprovedGuard } from "@/shared/guards/driver-approved.guard"

import { DriversService } from "./drivers.service"

@Controller()
export class DriversController {
	constructor(
		private readonly driversService: DriversService,
		private readonly rbacService: RbacService
	) {}

	@RequirePermissions("driver:read")
	@Implement(v1.drivers.list)
	async listDrivers(@Session() session?: UserSession) {
		return implement(v1.drivers.list).handler(async ({ input }) => {
			const userId = session?.user?.id
			if (!userId) {
				throw new UnauthorizedException("Authentication required")
			}

			const isAdmin = await this.rbacService.hasRole(userId, ADMIN_ROLE)
			return this.driversService.list(input, userId, isAdmin)
		})
	}

	@Implement(v1.drivers.register)
	async registerDriver(@Session() session?: UserSession) {
		return implement(v1.drivers.register).handler(async ({ input }) => {
			const userId = session?.user?.id
			if (!userId) {
				throw new UnauthorizedException("Authentication required")
			}

			return this.driversService.register(input, userId)
		})
	}

	@RequirePermissions("driver:manage")
	@Implement(v1.drivers.review)
	async reviewDriver(@Session() session?: UserSession) {
		return implement(v1.drivers.review).handler(async ({ input }) => {
			const userId = session?.user?.id
			if (!userId) {
				throw new UnauthorizedException("Authentication required")
			}

			const isAdmin = await this.rbacService.hasRole(userId, ADMIN_ROLE)
			return this.driversService.review(input, userId, isAdmin)
		})
	}

	@UseGuards(DriverApprovedGuard)
	@RequireApprovedDriver()
	@Implement(v1.drivers.updateLocation)
	async updateLocation(@Session() session?: UserSession) {
		return implement(v1.drivers.updateLocation).handler(async ({ input }) => {
			const userId = session?.user?.id
			if (!userId) {
				throw new UnauthorizedException("Authentication required")
			}

			return this.driversService.updateLocation(userId, input)
		})
	}

	@UseGuards(DriverApprovedGuard)
	@RequireApprovedDriver()
	@Implement(v1.drivers.toggleOnline)
	async toggleOnline(@Session() session?: UserSession) {
		return implement(v1.drivers.toggleOnline).handler(async ({ input }) => {
			const userId = session?.user?.id
			if (!userId) {
				throw new UnauthorizedException("Authentication required")
			}

			return this.driversService.toggleOnline(userId, input)
		})
	}
}
