import { Module } from "@nestjs/common"

import { RbacModule } from "@/common/rbac/rbac.module"

import { DriversController } from "./drivers.controller"
import { DriversService } from "./drivers.service"

@Module({
	imports: [RbacModule],
	controllers: [DriversController],
	providers: [DriversService],
	exports: [DriversService],
})
export class DriversModule {}
