import { forwardRef, Module } from "@nestjs/common"

import { RbacModule } from "@/common/rbac/rbac.module"
import { BookingsModule } from "@/modules/v1/bookings/bookings.module"
import { QueueModule } from "@/modules/v1/queue/queue.module"

import { OfflineGraceService } from "./offline-grace.service"
import { RealtimeBus } from "./realtime.bus"
import { RealtimeController } from "./realtime.controller"
import { RealtimeService } from "./realtime.service"
import { REALTIME_PUBLISHER } from "./realtime.types"

@Module({
	imports: [RbacModule, forwardRef(() => QueueModule), forwardRef(() => BookingsModule)],
	controllers: [RealtimeController],
	providers: [
		RealtimeBus,
		RealtimeService,
		OfflineGraceService,
		{ provide: REALTIME_PUBLISHER, useExisting: RealtimeService },
	],
	exports: [RealtimeService, REALTIME_PUBLISHER],
})
export class RealtimeModule {}
