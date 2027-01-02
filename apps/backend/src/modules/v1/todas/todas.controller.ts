import { Controller, UnauthorizedException } from "@nestjs/common"
import { Implement } from "@orpc/nest"
import { implement } from "@orpc/server"
import { AllowAnonymous, Session, type UserSession } from "@thallesp/nestjs-better-auth"

import { ADMIN_ROLE } from "@repo/contracts"

import { RbacService } from "@/common/rbac/rbac.service"
import { v1 } from "@/config/api-versions.config"
import { RequirePermissions } from "@/shared/decorators/require-permissions.decorator"

import { TodasService } from "./todas.service"

@Controller()
export class TodasController {
	constructor(
		private readonly todasService: TodasService,
		private readonly rbacService: RbacService
	) {}

	@AllowAnonymous()
	@Implement(v1.todas.list)
	async listTodas(@Session() session?: UserSession) {
		return implement(v1.todas.list).handler(async ({ input }) => {
			const userId = session?.user?.id
			const canReadAll = userId
				? await this.rbacService.hasPermission(userId, "platform:manage")
				: false

			return this.todasService.list({ status: input.status, canReadAll })
		})
	}

	@RequirePermissions("toda:read")
	@Implement(v1.todas.get)
	async getToda() {
		return implement(v1.todas.get).handler(async ({ input }) => {
			return this.todasService.getById(input.id)
		})
	}

	@RequirePermissions("toda:create")
	@Implement(v1.todas.apply)
	async applyToda(@Session() session?: UserSession) {
		return implement(v1.todas.apply).handler(async ({ input }) => {
			const userId = session?.user?.id
			if (!userId) {
				throw new UnauthorizedException("Authentication required")
			}

			return this.todasService.apply(input, userId)
		})
	}

	@RequirePermissions("platform:manage")
	@Implement(v1.todas.review)
	async reviewToda(@Session() session?: UserSession) {
		return implement(v1.todas.review).handler(async ({ input }) => {
			const userId = session?.user?.id
			if (!userId) {
				throw new UnauthorizedException("Authentication required")
			}

			return this.todasService.review(input, userId)
		})
	}

	@RequirePermissions("toda:manage")
	@Implement(v1.todas.updateSettings)
	async updateSettings(@Session() session?: UserSession) {
		return implement(v1.todas.updateSettings).handler(async ({ input }) => {
			const userId = session?.user?.id
			if (!userId) {
				throw new UnauthorizedException("Authentication required")
			}

			const isAdmin = await this.rbacService.hasRole(userId, ADMIN_ROLE)
			return this.todasService.updateSettings(input, userId, isAdmin)
		})
	}

	@RequirePermissions("toda:create")
	@Implement(v1.todas.requestDocumentUpload)
	async requestDocumentUpload() {
		return implement(v1.todas.requestDocumentUpload).handler(async ({ input }) => {
			return this.todasService.requestDocumentUpload(input)
		})
	}

	@RequirePermissions("toda:create")
	@Implement(v1.todas.attachDocument)
	async attachDocument(@Session() session?: UserSession) {
		return implement(v1.todas.attachDocument).handler(async ({ input }) => {
			const userId = session?.user?.id
			if (!userId) {
				throw new UnauthorizedException("Authentication required")
			}

			return this.todasService.attachDocument(input, userId)
		})
	}

	@RequirePermissions("toda:read")
	@Implement(v1.todas.listDocuments)
	async listDocuments() {
		return implement(v1.todas.listDocuments).handler(async ({ input }) => {
			return this.todasService.listDocuments(input.id)
		})
	}
}
