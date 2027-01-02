import { forwardRef, Module } from "@nestjs/common"

import { RbacModule } from "@/common/rbac/rbac.module"
import { RealtimeModule } from "@/common/realtime/realtime.module"
import { FaresModule } from "@/modules/v1/fares/fares.module"
import { QueueModule } from "@/modules/v1/queue/queue.module"
import { TerminalsModule } from "@/modules/v1/terminals/terminals.module"

import { BookingsController } from "./bookings.controller"
import { BookingsService } from "./bookings.service"
import { DispatchService } from "./dispatch.service"

@Module({
	imports: [
		RbacModule,
		QueueModule,
		TerminalsModule,
		FaresModule,
		forwardRef(() => RealtimeModule),
	],
	controllers: [BookingsController],
	providers: [DispatchService, BookingsService],
	exports: [DispatchService, BookingsService],
})
export class BookingsModule {}
