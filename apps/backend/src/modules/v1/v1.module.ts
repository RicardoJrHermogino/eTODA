import { Module } from "@nestjs/common"

import { BookingsModule } from "./bookings/bookings.module"
import { DriversModule } from "./drivers/drivers.module"
import { ExamplesModule } from "./examples/examples.module"
import { FaresModule } from "./fares/fares.module"
import { HealthModule } from "./health/health.module"
import { MeModule } from "./me/me.module"
import { QueueModule } from "./queue/queue.module"
import { RbacAdminModule } from "./rbac/rbac.module"
import { TerminalsModule } from "./terminals/terminals.module"
import { TicketsModule } from "./tickets/tickets.module"
import { TodasModule } from "./todas/todas.module"

@Module({
	imports: [
		BookingsModule,
		DriversModule,
		ExamplesModule,
		FaresModule,
		HealthModule,
		MeModule,
		QueueModule,
		RbacAdminModule,
		TerminalsModule,
		TicketsModule,
		TodasModule,
	],
})
export class V1Module {}
