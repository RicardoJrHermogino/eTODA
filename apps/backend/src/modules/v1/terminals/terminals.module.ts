import { Module } from "@nestjs/common"

import { RbacModule } from "@/common/rbac/rbac.module"

import { GeofenceService } from "./geofence.service"
import { TerminalsController } from "./terminals.controller"
import { TerminalsService } from "./terminals.service"

@Module({
	imports: [RbacModule],
	controllers: [TerminalsController],
	providers: [GeofenceService, TerminalsService],
	exports: [GeofenceService, TerminalsService],
})
export class TerminalsModule {}
