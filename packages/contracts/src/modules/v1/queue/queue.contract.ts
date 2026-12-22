import { oc } from "@orpc/contract"
import { z } from "zod"

import {
	GetTerminalQueueSchema,
	JoinQueueSchema,
	LeaveQueueSchema,
	ListQueueAuditLogsSchema,
	OverrideQueueSchema,
	QueueAuditLogSchema,
	QueueEntrySchema,
} from "./queue.schema.js"

export const queueContract = {
	list: oc
		.route({
			method: "GET",
			path: "/queue/terminals/{terminalId}",
			summary: "Get live terminal queue",
			description: "Retrieve ordered FIFO queue entries for a terminal",
			tags: ["Queue"],
		})
		.input(GetTerminalQueueSchema)
		.output(z.array(QueueEntrySchema)),

	join: oc
		.route({
			method: "POST",
			path: "/queue/join",
			summary: "Join terminal queue",
			description: "Join a terminal FIFO queue after geofence and driver approval checks",
			tags: ["Queue"],
		})
		.input(JoinQueueSchema)
		.output(QueueEntrySchema),

	leave: oc
		.route({
			method: "POST",
			path: "/queue/leave",
			summary: "Leave terminal queue",
			description: "Voluntarily leave a terminal FIFO queue",
			tags: ["Queue"],
		})
		.input(LeaveQueueSchema)
		.output(z.object({ success: z.boolean() })),

	override: oc
		.route({
			method: "POST",
			path: "/queue/override",
			summary: "Officer queue override",
			description: "Reorder or force-remove a driver from queue with written audit reason",
			tags: ["Queue"],
		})
		.input(OverrideQueueSchema)
		.output(z.array(QueueEntrySchema)),

	auditLogs: oc
		.route({
			method: "GET",
			path: "/queue/audit-logs",
			summary: "Query queue audit logs",
			description: "Retrieve queue mutation audit history for compliance review",
			tags: ["Queue"],
		})
		.input(ListQueueAuditLogsSchema)
		.output(z.array(QueueAuditLogSchema)),
}
