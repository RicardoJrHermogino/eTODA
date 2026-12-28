import { Module } from "@nestjs/common"

import { RbacModule } from "@/common/rbac/rbac.module"

import { TodasController } from "./todas.controller"
import { TodasService } from "./todas.service"

@Module({
	imports: [RbacModule],
	controllers: [TodasController],
	providers: [TodasService],
	exports: [TodasService],
})
export class TodasModule {}
