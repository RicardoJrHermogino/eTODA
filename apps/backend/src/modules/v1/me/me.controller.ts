import { Controller, UnauthorizedException } from "@nestjs/common"
import { Implement } from "@orpc/nest"
import { implement } from "@orpc/server"
import { Session, type UserSession } from "@thallesp/nestjs-better-auth"

import { RbacService } from "@/common/rbac/rbac.service"
import { v1 } from "@/config/api-versions.config"

import { MeService } from "./me.service"

@Controller()
export class MeController {
	constructor(
		private readonly rbacService: RbacService,
		private readonly meService: MeService
	) {}

	@Implement(v1.me.permissions)
	async getPermissions(@Session() session?: UserSession) {
		return implement(v1.me.permissions).handler(async () => {
			const userId = session?.user?.id
			if (!userId) {
				throw new UnauthorizedException("Authentication required")
			}

			return this.rbacService.getUserAccess(userId)
		})
	}

	@Implement(v1.me.context)
	async getContext(@Session() session?: UserSession) {
		return implement(v1.me.context).handler(async () => {
			const userId = session?.user?.id
			if (!userId) {
				throw new UnauthorizedException("Authentication required")
			}

			return this.meService.getUserContext(userId)
		})
	}
}
