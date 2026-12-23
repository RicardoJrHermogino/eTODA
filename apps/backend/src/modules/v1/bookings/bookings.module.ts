import { Module } from "@nestjs/common"

import { QueueModule } from "@/modules/v1/queue/queue.module"
import { TerminalsModule } from "@/modules/v1/terminals/terminals.module"

import { DispatchService } from "./dispatch.service"

@Module({
	imports: [QueueModule, TerminalsModule],
	providers: [DispatchService],
	exports: [DispatchService],
})
export class BookingsModule {}
