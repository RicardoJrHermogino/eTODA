import { Injectable } from "@nestjs/common"
import { eq } from "drizzle-orm"

import type { MeContext } from "@repo/contracts"
import { drivers, todas } from "@repo/db/schema"

import { db } from "@/common/database/database.client"
import { RbacService } from "@/common/rbac/rbac.service"

@Injectable()
export class MeService {
	constructor(private readonly rbacService: RbacService) {}

	async getUserContext(userId: string): Promise<MeContext> {
		const [access, driverRows, officerTodaRows] = await Promise.all([
			this.rbacService.getUserAccess(userId),
			db
				.select({
					id: drivers.id,
					todaId: drivers.todaId,
					status: drivers.status,
					isOnline: drivers.isOnline,
					tricycleNumber: drivers.tricycleNumber,
				})
				.from(drivers)
				.where(eq(drivers.userId, userId))
				.limit(1),
			db
				.select({ id: todas.id })
				.from(todas)
				.where(eq(todas.applicantUserId, userId)),
		])

		const driverProfile = driverRows[0] ?? null

		return {
			...access,
			driverProfile,
			officerTodaIds: officerTodaRows.map(row => row.id),
		}
	}
}
