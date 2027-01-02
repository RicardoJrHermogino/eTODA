import {
	BadRequestException,
	ConflictException,
	ForbiddenException,
	Injectable,
	NotFoundException,
} from "@nestjs/common"
import { and, asc, eq, inArray, or, type SQL } from "drizzle-orm"

import type {
	CreateTerminalInput,
	GeoPolygon,
	ListTerminalsQuery,
	Terminal,
	UpdateTerminalInput,
} from "@repo/contracts"
import { bookings, queueAuditLogs, queueEntries, terminals, todas } from "@repo/db/schema"

import { db } from "@/common/database/database.client"

type TerminalRow = typeof terminals.$inferSelect

export interface TerminalActor {
	userId: string
	isAdmin: boolean
	canManage: boolean
}

const ACTIVE_TRIP_STATUSES = ["assigned", "accepted", "en_route", "onboard", "in_progress"] as const

function mapTerminal(row: TerminalRow): Terminal {
	return {
		id: row.id,
		todaId: row.todaId,
		name: row.name,
		geofenceGeojson: (row.geofenceGeojson as GeoPolygon | null) ?? null,
		centerLat: row.centerLat === null ? null : Number(row.centerLat),
		centerLng: row.centerLng === null ? null : Number(row.centerLng),
		radiusM: row.radiusM,
		isActive: row.isActive,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt,
	}
}

/** Closes open rings and returns the average vertex of the outer ring. */
export function normalizePolygon(polygon: GeoPolygon): {
	polygon: GeoPolygon
	center: { lat: number; lng: number }
} {
	const coordinates = polygon.coordinates.map(ring => {
		const first = ring[0]!
		const last = ring[ring.length - 1]!
		return first[0] === last[0] && first[1] === last[1] ? ring : [...ring, first]
	})
	const outer = coordinates[0]!.slice(0, -1)
	const lng = outer.reduce((sum, [x]) => sum + x, 0) / outer.length
	const lat = outer.reduce((sum, [, y]) => sum + y, 0) / outer.length
	return { polygon: { type: "Polygon", coordinates }, center: { lat, lng } }
}

@Injectable()
export class TerminalsService {
	async list(query: ListTerminalsQuery, actor: TerminalActor): Promise<Terminal[]> {
		const conditions: SQL[] = []
		if (query.todaId !== undefined) conditions.push(eq(terminals.todaId, query.todaId))
		if (query.activeOnly) conditions.push(eq(terminals.isActive, true))

		if (!actor.isAdmin) {
			const publicTerminals = and(eq(terminals.isActive, true), eq(todas.status, "approved"))!
			conditions.push(
				actor.canManage
					? or(publicTerminals, eq(todas.applicantUserId, actor.userId))!
					: publicTerminals
			)
		}

		const rows = await db
			.select({ terminal: terminals })
			.from(terminals)
			.innerJoin(todas, eq(terminals.todaId, todas.id))
			.where(conditions.length > 0 ? and(...conditions) : undefined)
			.orderBy(asc(terminals.todaId), asc(terminals.name))

		return rows.map(row => mapTerminal(row.terminal))
	}

	async get(id: number, actor: TerminalActor): Promise<Terminal> {
		const terminal = await this.findTerminal(id)
		if (!actor.isAdmin) {
			const toda = await this.findToda(terminal.todaId)
			const owns = actor.canManage && toda.applicantUserId === actor.userId
			if (!owns && (!terminal.isActive || toda.status !== "approved")) {
				throw new NotFoundException(`Terminal #${id} not found`)
			}
		}
		return mapTerminal(terminal)
	}

	async create(input: CreateTerminalInput, actor: TerminalActor): Promise<Terminal> {
		await this.assertManageable(input.todaId, actor)

		const normalized = input.geofenceGeojson ? normalizePolygon(input.geofenceGeojson) : null
		const centerLat = input.centerLat ?? normalized?.center.lat
		const centerLng = input.centerLng ?? normalized?.center.lng
		if (centerLat === undefined || centerLng === undefined) {
			throw new BadRequestException(
				"Provide either geofenceGeojson or both centerLat and centerLng"
			)
		}

		const now = new Date()
		const [created] = await db
			.insert(terminals)
			.values({
				todaId: input.todaId,
				name: input.name,
				geofenceGeojson: normalized?.polygon ?? null,
				centerLat: centerLat.toFixed(7),
				centerLng: centerLng.toFixed(7),
				radiusM: input.radiusM ?? 100,
				isActive: input.isActive ?? true,
				createdAt: now,
				updatedAt: now,
			})
			.returning()

		return mapTerminal(created!)
	}

	async update(input: UpdateTerminalInput, actor: TerminalActor): Promise<Terminal> {
		const existing = await this.findTerminal(input.id)
		await this.assertManageable(existing.todaId, actor)

		const current = mapTerminal(existing)
		let geofence = current.geofenceGeojson
		let centerLat = input.centerLat !== undefined ? input.centerLat : current.centerLat
		let centerLng = input.centerLng !== undefined ? input.centerLng : current.centerLng

		if (input.geofenceGeojson === null) {
			geofence = null
		} else if (input.geofenceGeojson !== undefined) {
			const normalized = normalizePolygon(input.geofenceGeojson)
			geofence = normalized.polygon
			if (input.centerLat === undefined && input.centerLng === undefined) {
				centerLat = normalized.center.lat
				centerLng = normalized.center.lng
			}
		}

		if ((centerLat === null) !== (centerLng === null)) {
			throw new BadRequestException("centerLat and centerLng must be provided together")
		}
		if (centerLat === null || centerLng === null) {
			if (!geofence) {
				throw new BadRequestException(
					"A terminal needs either a geofence polygon or a center point"
				)
			}
			const { center } = normalizePolygon(geofence)
			centerLat = center.lat
			centerLng = center.lng
		}

		const now = new Date()
		const isActive = input.isActive ?? existing.isActive

		const updated = await db.transaction(async tx => {
			const [row] = await tx
				.update(terminals)
				.set({
					name: input.name ?? existing.name,
					geofenceGeojson: geofence,
					centerLat: centerLat.toFixed(7),
					centerLng: centerLng.toFixed(7),
					radiusM: input.radiusM ?? existing.radiusM,
					isActive,
					updatedAt: now,
				})
				.where(eq(terminals.id, existing.id))
				.returning()

			if (existing.isActive && !isActive) {
				const removed = await tx
					.delete(queueEntries)
					.where(eq(queueEntries.terminalId, existing.id))
					.returning()
				if (removed.length > 0) {
					await tx.insert(queueAuditLogs).values(
						removed.map(entry => ({
							todaId: entry.todaId,
							terminalId: existing.id,
							driverId: entry.driverId,
							action: "removed_from_queue",
							previousPosition: entry.position,
							newPosition: null,
							reason: "terminal_deactivated",
							performedById: actor.userId,
						}))
					)
				}
			}

			return row!
		})

		return mapTerminal(updated)
	}

	async delete(id: number, actor: TerminalActor): Promise<{ success: boolean }> {
		const existing = await this.findTerminal(id)
		await this.assertManageable(existing.todaId, actor)

		return db.transaction(async tx => {
			await tx
				.select({ id: terminals.id })
				.from(terminals)
				.where(eq(terminals.id, id))
				.for("update")

			const [queued] = await tx
				.select({ id: queueEntries.id })
				.from(queueEntries)
				.where(eq(queueEntries.terminalId, id))
				.limit(1)
			const [trip] = await tx
				.select({ id: bookings.id })
				.from(bookings)
				.where(
					and(eq(bookings.terminalId, id), inArray(bookings.status, [...ACTIVE_TRIP_STATUSES]))
				)
				.limit(1)

			if (queued || trip) {
				throw new ConflictException({
					code: "TERMINAL_IN_USE",
					message:
						"Deactivate this terminal or clear its queue and active trips before deleting it",
				})
			}

			await tx.delete(terminals).where(eq(terminals.id, id))
			return { success: true }
		})
	}

	private async findTerminal(id: number): Promise<TerminalRow> {
		const [terminal] = await db.select().from(terminals).where(eq(terminals.id, id)).limit(1)
		if (!terminal) throw new NotFoundException(`Terminal #${id} not found`)
		return terminal
	}

	private async findToda(id: number) {
		const [toda] = await db
			.select({ id: todas.id, status: todas.status, applicantUserId: todas.applicantUserId })
			.from(todas)
			.where(eq(todas.id, id))
			.limit(1)
		if (!toda) throw new NotFoundException(`TODA #${id} not found`)
		return toda
	}

	private async assertManageable(todaId: number, actor: TerminalActor): Promise<void> {
		const toda = await this.findToda(todaId)
		if (!actor.isAdmin && toda.applicantUserId !== actor.userId) {
			throw new ForbiddenException("Officers can only manage terminals for their own TODA")
		}
	}
}
