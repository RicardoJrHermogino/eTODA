import { Module } from "@nestjs/common"

import { ExamplesModule } from "./examples/examples.module"
import { HealthModule } from "./health/health.module"
import { MeModule } from "./me/me.module"
import { RbacAdminModule } from "./rbac/rbac.module"
import { TerminalsModule } from "./terminals/terminals.module"
import { TicketsModule } from "./tickets/tickets.module"
import { TodasModule } from "./todas/todas.module"

@Module({
	imports: [
		ExamplesModule,
		HealthModule,
		MeModule,
		RbacAdminModule,
		TerminalsModule,
		TicketsModule,
		TodasModule,
	],
})
export class V1Module {}
