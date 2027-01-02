import { Module } from "@nestjs/common"

import { RbacModule } from "@/common/rbac/rbac.module"
import { QueueModule } from "@/modules/v1/queue/queue.module"

import { DriversController } from "./drivers.controller"
import { DriversService } from "./drivers.service"

@Module({
	imports: [RbacModule, QueueModule],
	controllers: [DriversController],
	providers: [DriversService],
	exports: [DriversService],
})
export class DriversModule {}
