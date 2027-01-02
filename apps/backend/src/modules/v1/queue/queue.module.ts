import { forwardRef, Module } from "@nestjs/common"

import { RbacModule } from "@/common/rbac/rbac.module"
import { RealtimeModule } from "@/common/realtime/realtime.module"
import { TerminalsModule } from "@/modules/v1/terminals/terminals.module"

import { QueueController } from "./queue.controller"
import { QueueService } from "./queue.service"

@Module({
	imports: [RbacModule, TerminalsModule, forwardRef(() => RealtimeModule)],
	controllers: [QueueController],
	providers: [QueueService],
	exports: [QueueService],
})
export class QueueModule {}
