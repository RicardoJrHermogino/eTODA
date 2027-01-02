import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common"
import { and, asc, eq } from "drizzle-orm"

import {
	bookings,
	DEFAULT_TODA_SETTINGS,
	drivers,
	queueEntries,
	terminals,
	todas,
} from "@repo/db/schema"

import { db } from "@/common/database/database.client"
import { BookingsService } from "@/modules/v1/bookings/bookings.service"
import { QueueService } from "@/modules/v1/queue/queue.service"

import { RealtimeService } from "./realtime.service"

const SWEEP_MS = 5_000

@Injectable()
export class OfflineGraceService implements OnModuleInit, OnModuleDestroy {
	private readonly logger = new Logger(OfflineGraceService.name)
	private timer: NodeJS.Timeout | null = null
	private sweeping = false

	constructor(
		private readonly realtime: RealtimeService,
		private readonly queueService: QueueService,
		private readonly bookingsService: BookingsService
	) {}

	onModuleInit(): void {
		this.timer = setInterval(() => void this.sweep(), SWEEP_MS)
		this.timer.unref()
	}

	onModuleDestroy(): void {
		if (this.timer) clearInterval(this.timer)
		this.timer = null
	}

	async sweep(now = new Date()): Promise<void> {
		if (this.sweeping) return
		this.sweeping = true
		try {
			const heads = await db
				.select({
					terminalId: queueEntries.terminalId,
					driverId: queueEntries.driverId,
					todaId: queueEntries.todaId,
					locationUpdatedAt: drivers.locationUpdatedAt,
					isOnline: drivers.isOnline,
				})
				.from(queueEntries)
				.innerJoin(drivers, eq(queueEntries.driverId, drivers.id))
				.innerJoin(terminals, eq(queueEntries.terminalId, terminals.id))
				.where(and(eq(queueEntries.position, 1), eq(queueEntries.isActive, true)))
				.orderBy(asc(queueEntries.terminalId))

			for (const head of heads) {
				if (!head.terminalId) continue
				const [toda] = await db
					.select({ settings: todas.settings })
					.from(todas)
					.where(eq(todas.id, head.todaId))
					.limit(1)
				const graceSec = toda?.settings?.offlineGraceSec ?? DEFAULT_TODA_SETTINGS.offlineGraceSec
				const seen =
					this.realtime.lastSeenAt(head.driverId) ?? head.locationUpdatedAt?.getTime() ?? 0
				if (head.isOnline && now.getTime() - seen < graceSec * 1000) continue

				const [assigned] = await db
					.select({ id: bookings.id })
					.from(bookings)
					.where(and(eq(bookings.assignedDriverId, head.driverId), eq(bookings.status, "assigned")))
					.limit(1)
				if (assigned) {
					await this.bookingsService.expireAssignment(assigned.id, now, true)
				}

				if (head.isOnline) {
					await db
						.update(drivers)
						.set({ isOnline: false, updatedAt: now })
						.where(eq(drivers.id, head.driverId))
				}

				await this.queueService.removeDriver(head.driverId, "offline_grace", null)
				await this.realtime.publishQueueUpdated(head.terminalId)
			}
		} catch (error) {
			this.logger.error(`Offline grace sweep failed: ${String(error)}`)
		} finally {
			this.sweeping = false
		}
	}
}
