import {
	ForbiddenException,
	Inject,
	Injectable,
	Optional,
	UnauthorizedException,
	type CanActivate,
	type ExecutionContext,
} from "@nestjs/common"
import { Reflector } from "@nestjs/core"
import { eq } from "drizzle-orm"

import { drivers } from "@repo/db/schema"

import { db } from "@/common/database/database.client"
import { REQUIRE_APPROVED_DRIVER_KEY } from "@/shared/decorators/require-approved-driver.decorator"

export interface ApprovedDriverRecord {
	id: number
	todaId: number
	status: string
	isOnline: boolean
}

export type DriverLookupFn = (userId: string) => Promise<ApprovedDriverRecord | null>

export const DRIVER_LOOKUP = Symbol("DRIVER_LOOKUP")

async function defaultDriverLookup(userId: string): Promise<ApprovedDriverRecord | null> {
	const [driver] = await db
		.select({
			id: drivers.id,
			todaId: drivers.todaId,
			status: drivers.status,
			isOnline: drivers.isOnline,
		})
		.from(drivers)
		.where(eq(drivers.userId, userId))
		.limit(1)

	return driver ?? null
}

/**
 * Blocks pending, rejected, suspended, or missing driver profiles from
 * invoking driver-only queue/dispatch mutations (`403 DRIVER_NOT_APPROVED`).
 */
@Injectable()
export class DriverApprovedGuard implements CanActivate {
	private readonly lookupDriver: DriverLookupFn

	constructor(
		private readonly reflector: Reflector,
		@Optional() @Inject(DRIVER_LOOKUP) lookupDriver?: DriverLookupFn
	) {
		this.lookupDriver = lookupDriver ?? defaultDriverLookup
	}

	async canActivate(context: ExecutionContext): Promise<boolean> {
		const required = this.reflector.getAllAndOverride<boolean>(REQUIRE_APPROVED_DRIVER_KEY, [
			context.getHandler(),
			context.getClass(),
		])

		if (!required) {
			return true
		}

		const request = context.switchToHttp().getRequest<{
			session?: { user?: { id?: string } }
			user?: { id?: string }
			driver?: ApprovedDriverRecord
		}>()

		const userId = request.session?.user?.id ?? request.user?.id
		if (!userId) {
			throw new UnauthorizedException("Authentication required")
		}

		const driver = await this.lookupDriver(userId)
		if (!driver) {
			throw new ForbiddenException({
				code: "DRIVER_NOT_APPROVED",
				status: "missing",
				message: "Driver profile is required to perform this action.",
			})
		}

		if (driver.status !== "approved") {
			throw new ForbiddenException({
				code: "DRIVER_NOT_APPROVED",
				status: driver.status,
				message: `Driver account is currently ${driver.status} and cannot access queue or dispatch actions.`,
			})
		}

		request.driver = driver
		return true
	}
}
