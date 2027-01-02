import { Module } from "@nestjs/common"

import { RbacModule } from "@/common/rbac/rbac.module"
import { TerminalsModule } from "@/modules/v1/terminals/terminals.module"

import { FaresController } from "./fares.controller"
import { FaresService } from "./fares.service"

@Module({
	imports: [RbacModule, TerminalsModule],
	controllers: [FaresController],
	providers: [FaresService],
	exports: [FaresService],
})
export class FaresModule {}
