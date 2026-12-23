import { Module } from "@nestjs/common"

import { TodasController } from "./todas.controller"
import { TodasService } from "./todas.service"

@Module({
	controllers: [TodasController],
	providers: [TodasService],
	exports: [TodasService],
})
export class TodasModule {}
