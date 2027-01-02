import { Controller, UnauthorizedException } from "@nestjs/common"
import { Implement } from "@orpc/nest"
import { implement } from "@orpc/server"
import { Session, type UserSession } from "@thallesp/nestjs-better-auth"

import { ADMIN_ROLE } from "@repo/contracts"

import { RbacService } from "@/common/rbac/rbac.service"
import { v1 } from "@/config/api-versions.config"
import { RequirePermissions } from "@/shared/decorators/require-permissions.decorator"

import { TerminalsService, type TerminalActor } from "./terminals.service"

@Controller()
export class TerminalsController {
	constructor(
		private readonly terminalsService: TerminalsService,
		private readonly rbacService: RbacService
	) {}

	@Implement(v1.terminals.list)
	async list(@Session() session?: UserSession) {
		return implement(v1.terminals.list).handler(async ({ input }) => {
			return this.terminalsService.list(input, await this.actor(session))
		})
	}

	@Implement(v1.terminals.get)
	async get(@Session() session?: UserSession) {
		return implement(v1.terminals.get).handler(async ({ input }) => {
			return this.terminalsService.get(input.id, await this.actor(session))
		})
	}

	@RequirePermissions("toda:manage")
	@Implement(v1.terminals.create)
	async create(@Session() session?: UserSession) {
		return implement(v1.terminals.create).handler(async ({ input }) => {
			return this.terminalsService.create(input, await this.actor(session))
		})
	}

	@RequirePermissions("toda:manage")
	@Implement(v1.terminals.update)
	async update(@Session() session?: UserSession) {
		return implement(v1.terminals.update).handler(async ({ input }) => {
			return this.terminalsService.update(input, await this.actor(session))
		})
	}

	@RequirePermissions("toda:manage")
	@Implement(v1.terminals.delete)
	async delete(@Session() session?: UserSession) {
		return implement(v1.terminals.delete).handler(async ({ input }) => {
			return this.terminalsService.delete(input.id, await this.actor(session))
		})
	}

	private async actor(session?: UserSession): Promise<TerminalActor> {
		const userId = session?.user?.id
		if (!userId) {
			throw new UnauthorizedException("Authentication required")
		}
		const [isAdmin, canManage] = await Promise.all([
			this.rbacService.hasRole(userId, ADMIN_ROLE),
			this.rbacService.hasPermission(userId, "toda:manage"),
		])
		return { userId, isAdmin, canManage }
	}
}
