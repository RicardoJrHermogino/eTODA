import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common"
import { and, desc, eq } from "drizzle-orm"

import type {
	CreateZoneFareInput,
	FareConfig,
	FareEstimateRequest,
	FareEstimateResponse,
	UpsertFareConfigInput,
	ZoneFare,
} from "@repo/contracts"
import { fareConfigs, todas, zoneFares } from "@repo/db/schema"

import { db } from "@/common/database/database.client"
import { GeofenceService } from "@/modules/v1/terminals/geofence.service"

export function roundPhp(amount: number): number {
	return Math.round((amount + Number.EPSILON) * 100) / 100
}

export function calculateDistanceFare(
	distanceKm: number,
	config: { baseFare: number; minimumDistanceKm: number; perKmRate: number }
): number {
	const billableExtraKm = Math.max(0, distanceKm - config.minimumDistanceKm)
	return roundPhp(config.baseFare + billableExtraKm * config.perKmRate)
}

function mapFareConfig(row: typeof fareConfigs.$inferSelect): FareConfig {
	return {
		id: row.id,
		todaId: row.todaId,
		baseFare: Number(row.baseFare),
		minimumDistanceKm: Number(row.minimumDistanceKm),
		perKmRate: Number(row.perKmRate),
		isActive: row.isActive,
		updatedById: row.updatedById ?? null,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt,
	}
}

function mapZoneFare(row: typeof zoneFares.$inferSelect): ZoneFare {
	return {
		id: row.id,
		todaId: row.todaId,
		fromZone: row.fromZone,
		toZone: row.toZone,
		flatFare: Number(row.flatFare),
		isActive: row.isActive,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt,
	}
}

@Injectable()
export class FaresService {
	constructor(private readonly geofenceService: GeofenceService) {}

	async estimateFare(input: FareEstimateRequest): Promise<FareEstimateResponse> {
		this.geofenceService.validateCoordinates(input.pickupLat, input.pickupLng)
		this.geofenceService.validateCoordinates(input.destinationLat, input.destinationLng)

		const distanceMeters = this.geofenceService.haversineDistanceMeters(
			input.pickupLat,
			input.pickupLng,
			input.destinationLat,
			input.destinationLng
		)
		const estimatedDistanceKm = roundPhp(distanceMeters / 1000)

		const fromZone = input.fromZone?.trim().toLowerCase()
		const toZone = input.toZone?.trim().toLowerCase()

		if (fromZone && toZone) {
			const activeZones = await db
				.select()
				.from(zoneFares)
				.where(and(eq(zoneFares.todaId, input.todaId), eq(zoneFares.isActive, true)))

			const matchedZone = activeZones.find(
				zone =>
					zone.fromZone.trim().toLowerCase() === fromZone &&
					zone.toZone.trim().toLowerCase() === toZone
			)

			if (matchedZone) {
				return {
					estimatedFare: roundPhp(Number(matchedZone.flatFare)),
					estimatedDistanceKm,
					pricingSource: "zone_flat",
					currency: "PHP",
				}
			}
		}

		const [activeConfig] = await db
			.select()
			.from(fareConfigs)
			.where(and(eq(fareConfigs.todaId, input.todaId), eq(fareConfigs.isActive, true)))
			.orderBy(desc(fareConfigs.updatedAt))
			.limit(1)

		if (!activeConfig) {
			throw new NotFoundException({
				code: "FARE_CONFIG_NOT_FOUND",
				message: `No active fare configuration found for TODA #${input.todaId}`,
			})
		}

		const estimatedFare = calculateDistanceFare(estimatedDistanceKm, {
			baseFare: Number(activeConfig.baseFare),
			minimumDistanceKm: Number(activeConfig.minimumDistanceKm),
			perKmRate: Number(activeConfig.perKmRate),
		})

		return {
			estimatedFare,
			estimatedDistanceKm,
			pricingSource: "distance_formula",
			currency: "PHP",
		}
	}

	async upsertConfig(
		input: UpsertFareConfigInput,
		updatedById: string,
		isAdmin: boolean
	): Promise<FareConfig> {
		await this.assertTodaManageable(input.todaId, updatedById, isAdmin)

		const now = new Date()
		const [existingActive] = await db
			.select()
			.from(fareConfigs)
			.where(and(eq(fareConfigs.todaId, input.todaId), eq(fareConfigs.isActive, true)))
			.orderBy(desc(fareConfigs.updatedAt))
			.limit(1)

		if (existingActive) {
			const [updated] = await db
				.update(fareConfigs)
				.set({
					baseFare: input.baseFare.toFixed(2),
					minimumDistanceKm: input.minimumDistanceKm.toFixed(2),
					perKmRate: input.perKmRate.toFixed(2),
					isActive: input.isActive,
					updatedById,
					updatedAt: now,
				})
				.where(eq(fareConfigs.id, existingActive.id))
				.returning()

			return mapFareConfig(updated!)
		}

		const [created] = await db
			.insert(fareConfigs)
			.values({
				todaId: input.todaId,
				baseFare: input.baseFare.toFixed(2),
				minimumDistanceKm: input.minimumDistanceKm.toFixed(2),
				perKmRate: input.perKmRate.toFixed(2),
				isActive: input.isActive,
				updatedById,
			})
			.returning()

		return mapFareConfig(created!)
	}

	async listZoneFares(todaId: number): Promise<ZoneFare[]> {
		const rows = await db
			.select()
			.from(zoneFares)
			.where(eq(zoneFares.todaId, todaId))
			.orderBy(desc(zoneFares.createdAt))

		return rows.map(mapZoneFare)
	}

	async createZoneFare(
		input: CreateZoneFareInput,
		requesterUserId: string,
		isAdmin: boolean
	): Promise<ZoneFare> {
		await this.assertTodaManageable(input.todaId, requesterUserId, isAdmin)

		const [created] = await db
			.insert(zoneFares)
			.values({
				todaId: input.todaId,
				fromZone: input.fromZone,
				toZone: input.toZone,
				flatFare: input.flatFare.toFixed(2),
				isActive: input.isActive,
			})
			.returning()

		return mapZoneFare(created!)
	}

	private async assertTodaManageable(
		todaId: number,
		requesterUserId: string,
		isAdmin: boolean
	): Promise<void> {
		const [toda] = await db
			.select({ id: todas.id, applicantUserId: todas.applicantUserId })
			.from(todas)
			.where(eq(todas.id, todaId))
			.limit(1)

		if (!toda) {
			throw new NotFoundException(`TODA #${todaId} not found`)
		}

		if (!isAdmin && toda.applicantUserId !== requesterUserId) {
			throw new ForbiddenException("Officers can only manage fares for their own TODA")
		}
	}
}
