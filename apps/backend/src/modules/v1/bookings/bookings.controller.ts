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

import { BookingsService, type BookingActor } from "./bookings.service"

function requireUserId(session?: UserSession): string {
	const userId = session?.user?.id
	if (!userId) {
		throw new UnauthorizedException("Authentication required")
	}
	return userId
}

@Controller()
export class BookingsController {
	constructor(
		private readonly bookingsService: BookingsService,
		private readonly rbacService: RbacService
	) {}

	@RequirePermissions("booking:read")
	@Implement(v1.bookings.list)
	async list(@Session() session?: UserSession) {
		return implement(v1.bookings.list).handler(async ({ input }) => {
			return this.bookingsService.list(input, await this.actor(session))
		})
	}

	// Declared before `get` so `/bookings/history` is not captured by `/bookings/{id}`.
	@RequirePermissions("booking:read")
	@Implement(v1.bookings.history)
	async history(@Session() session?: UserSession) {
		return implement(v1.bookings.history).handler(async ({ input }) => {
			return this.bookingsService.history(input, requireUserId(session))
		})
	}

	@RequirePermissions("toda:manage")
	@Implement(v1.bookings.tripHistory)
	async tripHistory(@Session() session?: UserSession) {
		return implement(v1.bookings.tripHistory).handler(async ({ input }) => {
			return this.bookingsService.tripHistory(input, await this.actor(session))
		})
	}

	@RequirePermissions("booking:read")
	@Implement(v1.bookings.get)
	async get(@Session() session?: UserSession) {
		return implement(v1.bookings.get).handler(async ({ input }) => {
			return this.bookingsService.get(input.id, await this.actor(session))
		})
	}

	@RequirePermissions("booking:create")
	@Implement(v1.bookings.create)
	async create(@Session() session?: UserSession) {
		return implement(v1.bookings.create).handler(async ({ input }) => {
			return this.bookingsService.create(input, requireUserId(session))
		})
	}

	@RequirePermissions("booking:manage")
	@UseGuards(DriverApprovedGuard)
	@RequireApprovedDriver()
	@Implement(v1.bookings.respond)
	async respond(@Session() session?: UserSession) {
		return implement(v1.bookings.respond).handler(async ({ input }) => {
			return this.bookingsService.respond(input, requireUserId(session))
		})
	}

	@RequirePermissions("booking:manage")
	@UseGuards(DriverApprovedGuard)
	@RequireApprovedDriver()
	@Implement(v1.bookings.transition)
	async transition(@Session() session?: UserSession) {
		return implement(v1.bookings.transition).handler(async ({ input }) => {
			return this.bookingsService.transition(input, requireUserId(session))
		})
	}

	// Passengers hold only booking:read/create; ownership is enforced in the service.
	@RequirePermissions("booking:read")
	@Implement(v1.bookings.cancel)
	async cancel(@Session() session?: UserSession) {
		return implement(v1.bookings.cancel).handler(async ({ input }) => {
			return this.bookingsService.cancel(input, await this.actor(session))
		})
	}

	@RequirePermissions("booking:read")
	@Implement(v1.bookings.reportNoShow)
	async reportNoShow(@Session() session?: UserSession) {
		return implement(v1.bookings.reportNoShow).handler(async ({ input }) => {
			return this.bookingsService.reportNoShow(input, await this.actor(session))
		})
	}

	private async actor(session?: UserSession): Promise<BookingActor> {
		const userId = requireUserId(session)
		return { userId, isAdmin: await this.rbacService.hasRole(userId, ADMIN_ROLE) }
	}
}
