import { z } from "zod"

import { LatitudeSchema, LongitudeSchema } from "../terminals/terminals.schema.js"

const dateLike = z
	.union([z.date(), z.string()])
	.transform(val => (typeof val === "string" ? new Date(val) : val))

export const QueueEntrySchema = z.object({
	id: z.number().int().positive(),
	todaId: z.number().int().positive(),
	terminalId: z.number().int().positive().nullable(),
	driverId: z.number().int().positive(),
	position: z.number().int().positive(),
	isActive: z.boolean(),
	joinedAt: dateLike,
	updatedAt: dateLike,
})

export type QueueEntry = z.infer<typeof QueueEntrySchema>

export const QueueAuditLogSchema = z.object({
	id: z.number().int().positive(),
	todaId: z.number().int().positive(),
	terminalId: z.number().int().positive().nullable(),
	driverId: z.number().int().positive(),
	bookingId: z.number().int().positive().nullable(),
	action: z.string(),
	previousPosition: z.number().int().nullable(),
	newPosition: z.number().int().nullable(),
	reason: z.string().nullable(),
	metadata: z.record(z.string(), z.unknown()).nullable(),
	performedById: z.string().nullable(),
	createdAt: dateLike,
})

export type QueueAuditLog = z.infer<typeof QueueAuditLogSchema>

export const JoinQueueSchema = z.object({
	terminalId: z.number().int().positive(),
	lat: LatitudeSchema,
	lng: LongitudeSchema,
})

export type JoinQueueInput = z.infer<typeof JoinQueueSchema>

export const LeaveQueueSchema = z.object({
	terminalId: z.number().int().positive(),
})

export type LeaveQueueInput = z.infer<typeof LeaveQueueSchema>

export const OverrideQueueSchema = z.object({
	terminalId: z.number().int().positive(),
	driverId: z.number().int().positive(),
	action: z.enum(["reorder", "force_remove"]),
	newPosition: z.number().int().positive().optional(),
	reason: z.string().trim().min(3, "Written audit reason is required").max(500),
})

export type OverrideQueueInput = z.infer<typeof OverrideQueueSchema>

export const GetTerminalQueueSchema = z.object({
	terminalId: z.coerce.number().int().positive(),
})

export const ListQueueAuditLogsSchema = z.object({
	todaId: z.coerce.number().int().positive().optional(),
	terminalId: z.coerce.number().int().positive().optional(),
	driverId: z.coerce.number().int().positive().optional(),
	action: z.string().trim().min(1).max(64).optional(),
	from: z.coerce.date().optional(),
	to: z.coerce.date().optional(),
	limit: z.coerce.number().int().min(1).max(200).default(50),
	offset: z.coerce.number().int().min(0).default(0),
})

export type ListQueueAuditLogsQuery = z.infer<typeof ListQueueAuditLogsSchema>

export const QueueSnapshotEntrySchema = QueueEntrySchema.extend({
	driverName: z.string(),
	tricycleNumber: z.string(),
	isOnline: z.boolean(),
})

export const QueueSnapshotSchema = z.object({
	terminalId: z.number().int().positive(),
	todaId: z.number().int().positive(),
	terminalName: z.string(),
	isActive: z.boolean(),
	entries: z.array(QueueSnapshotEntrySchema),
	generatedAt: dateLike,
})

export type QueueSnapshot = z.infer<typeof QueueSnapshotSchema>
