import { oc } from "@orpc/contract"

import { bookingsContract } from "./bookings/bookings.contract.js"
import { driversContract } from "./drivers/drivers.contract.js"
import { v1Example } from "./examples/v1.example.js"
import { faresContract } from "./fares/fares.contract.js"
import { healthContract } from "./health/health.contract.js"
import { meContract } from "./me/me.contract.js"
import { queueContract } from "./queue/queue.contract.js"
import { rbacContract } from "./rbac/rbac.contract.js"
import { terminalsContract } from "./terminals/terminals.contract.js"
import { ticketContract } from "./tickets/tickets.contract.js"
import { todasContract } from "./todas/todas.contract.js"

/**
 * V1 contract router (versioned paths: /v1/todos, /v1/health, /v1/tickets, /v1/todas, ...)
 * Assembles all v1 feature contracts and applies the /v1 prefix
 */
export const v1Contract = oc.prefix("/v1").router(
	oc.router({
		health: healthContract,
		example: v1Example,
		me: meContract,
		rbac: rbacContract,
		ticket: ticketContract,
		todas: todasContract,
		terminals: terminalsContract,
		drivers: driversContract,
		fares: faresContract,
		queue: queueContract,
		bookings: bookingsContract,
	})
)

export type V1Contract = typeof v1Contract
