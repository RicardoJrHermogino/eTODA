import { Module } from "@nestjs/common"

import { RbacModule } from "@/common/rbac/rbac.module"

import { MeController } from "./me.controller"
import { MeService } from "./me.service"

@Module({
	imports: [RbacModule],
	controllers: [MeController],
	providers: [MeService],
	exports: [MeService],
})
export class MeModule {}
