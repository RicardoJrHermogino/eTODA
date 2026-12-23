import { Controller, UnauthorizedException } from "@nestjs/common"
import { Implement } from "@orpc/nest"
import { implement } from "@orpc/server"
import { AllowAnonymous, Session, type UserSession } from "@thallesp/nestjs-better-auth"

import { ADMIN_ROLE } from "@repo/contracts"

import { RbacService } from "@/common/rbac/rbac.service"
import { v1 } from "@/config/api-versions.config"
import { RequirePermissions } from "@/shared/decorators/require-permissions.decorator"

import { FaresService } from "./fares.service"

@Controller()
export class FaresController {
	constructor(
		private readonly faresService: FaresService,
		private readonly rbacService: RbacService
	) {}

	@AllowAnonymous()
	@Implement(v1.fares.estimate)
	async estimateFare() {
		return implement(v1.fares.estimate).handler(async ({ input }) => {
			return this.faresService.estimateFare(input)
		})
	}

	@RequirePermissions("toda:manage")
	@Implement(v1.fares.upsertConfig)
	async upsertConfig(@Session() session?: UserSession) {
		return implement(v1.fares.upsertConfig).handler(async ({ input }) => {
			const userId = session?.user?.id
			if (!userId) {
				throw new UnauthorizedException("Authentication required")
			}

			const isAdmin = await this.rbacService.hasRole(userId, ADMIN_ROLE)
			return this.faresService.upsertConfig(input, userId, isAdmin)
		})
	}

	@AllowAnonymous()
	@Implement(v1.fares.listZoneFares)
	async listZoneFares() {
		return implement(v1.fares.listZoneFares).handler(async ({ input }) => {
			return this.faresService.listZoneFares(input.todaId)
		})
	}

	@RequirePermissions("toda:manage")
	@Implement(v1.fares.createZoneFare)
	async createZoneFare(@Session() session?: UserSession) {
		return implement(v1.fares.createZoneFare).handler(async ({ input }) => {
			const userId = session?.user?.id
			if (!userId) {
				throw new UnauthorizedException("Authentication required")
			}

			const isAdmin = await this.rbacService.hasRole(userId, ADMIN_ROLE)
			return this.faresService.createZoneFare(input, userId, isAdmin)
		})
	}
}
