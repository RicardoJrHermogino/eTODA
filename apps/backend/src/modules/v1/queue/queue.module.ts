import { Module } from "@nestjs/common"

import { TerminalsModule } from "@/modules/v1/terminals/terminals.module"

import { QueueController } from "./queue.controller"
import { QueueService } from "./queue.service"

@Module({
	imports: [TerminalsModule],
	controllers: [QueueController],
	providers: [QueueService],
	exports: [QueueService],
})
export class QueueModule {}
