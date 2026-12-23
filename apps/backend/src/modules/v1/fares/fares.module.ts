import { Module } from "@nestjs/common"

import { TerminalsModule } from "@/modules/v1/terminals/terminals.module"

import { FaresController } from "./fares.controller"
import { FaresService } from "./fares.service"

@Module({
	imports: [TerminalsModule],
	controllers: [FaresController],
	providers: [FaresService],
	exports: [FaresService],
})
export class FaresModule {}
