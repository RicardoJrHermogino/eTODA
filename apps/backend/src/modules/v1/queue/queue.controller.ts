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

import { QueueService, type QueueActor } from "./queue.service"

@Controller()
export class QueueController {
	constructor(
		private readonly queueService: QueueService,
		private readonly rbacService: RbacService
	) {}

	@RequirePermissions("queue:read")
	@Implement(v1.queue.list)
	async listQueue(@Session() session?: UserSession) {
		return implement(v1.queue.list).handler(async ({ input }) => {
			return this.queueService.getQueueFor(input.terminalId, await this.actor(session))
		})
	}

	@RequirePermissions("queue:manage")
	@Implement(v1.queue.snapshot)
	async getSnapshot(@Session() session?: UserSession) {
		return implement(v1.queue.snapshot).handler(async ({ input }) => {
			return this.queueService.getSnapshot(input.terminalId, await this.actor(session))
		})
	}

	@UseGuards(DriverApprovedGuard)
	@RequireApprovedDriver()
	@Implement(v1.queue.join)
	async joinQueue(@Session() session?: UserSession) {
		return implement(v1.queue.join).handler(async ({ input }) => {
			const userId = session?.user?.id
			if (!userId) {
				throw new UnauthorizedException("Authentication required")
			}

			return this.queueService.joinQueue(userId, input)
		})
	}

	@UseGuards(DriverApprovedGuard)
	@RequireApprovedDriver()
	@Implement(v1.queue.leave)
	async leaveQueue(@Session() session?: UserSession) {
		return implement(v1.queue.leave).handler(async ({ input }) => {
			const userId = session?.user?.id
			if (!userId) {
				throw new UnauthorizedException("Authentication required")
			}

			return this.queueService.leaveQueue(userId, input.terminalId)
		})
	}

	@RequirePermissions("queue:manage")
	@Implement(v1.queue.override)
	async overrideQueue(@Session() session?: UserSession) {
		return implement(v1.queue.override).handler(async ({ input }) => {
			const userId = session?.user?.id
			if (!userId) {
				throw new UnauthorizedException("Authentication required")
			}

			const isAdmin = await this.rbacService.hasRole(userId, ADMIN_ROLE)
			return this.queueService.overridePosition(input, userId, isAdmin)
		})
	}

	@RequirePermissions("queue:manage")
	@Implement(v1.queue.auditLogs)
	async listAuditLogs(@Session() session?: UserSession) {
		return implement(v1.queue.auditLogs).handler(async ({ input }) => {
			return this.queueService.listAuditLogs(input, await this.actor(session))
		})
	}

	private async actor(session?: UserSession): Promise<QueueActor> {
		const userId = session?.user?.id
		if (!userId) {
			throw new UnauthorizedException("Authentication required")
		}
		return { userId, isAdmin: await this.rbacService.hasRole(userId, ADMIN_ROLE) }
	}
}
