import { ForbiddenException, NotFoundException } from "@nestjs/common"

import { GeofenceService } from "@/modules/v1/terminals/geofence.service"

const mockSelect = jest.fn()
const mockInsert = jest.fn()
const mockUpdate = jest.fn()

jest.mock("@/common/database/database.client", () => ({
	db: {
		select: (...args: unknown[]) => mockSelect(...args),
		insert: (...args: unknown[]) => mockInsert(...args),
		update: (...args: unknown[]) => mockUpdate(...args),
	},
}))

jest.mock("@repo/db/schema", () => ({
	fareConfigs: {
		id: "fare_config.id",
		todaId: "fare_config.todaId",
		isActive: "fare_config.isActive",
		updatedAt: "fare_config.updatedAt",
	},
	zoneFares: {
		id: "zone_fare.id",
		todaId: "zone_fare.todaId",
		isActive: "zone_fare.isActive",
		createdAt: "zone_fare.createdAt",
	},
	todas: {
		id: "toda.id",
		applicantUserId: "toda.applicantUserId",
	},
}))

import { calculateDistanceFare, FaresService, roundPhp } from "./fares.service"

describe("FaresService", () => {
	let service: FaresService

	beforeEach(() => {
		jest.clearAllMocks()
		service = new FaresService(new GeofenceService())
	})

	describe("calculateDistanceFare & PHP rounding", () => {
		it("charges baseFare when distance is within minimumDistanceKm", () => {
			expect(
				calculateDistanceFare(0.8, {
					baseFare: 15,
					minimumDistanceKm: 1.5,
					perKmRate: 5,
				})
			).toBe(15)

			expect(
				calculateDistanceFare(1.5, {
					baseFare: 15,
					minimumDistanceKm: 1.5,
					perKmRate: 5,
				})
			).toBe(15)
		})

		it("computes baseFare + (distance - minKm) * perKmRate rounded to 2 decimal PHP places", () => {
			expect(
				calculateDistanceFare(3.33, {
					baseFare: 15,
					minimumDistanceKm: 1.0,
					perKmRate: 5.5,
				})
			).toBe(27.82)

			expect(roundPhp(19.995)).toBe(20)
			expect(roundPhp(22.124)).toBe(22.12)
		})
	})

	describe("estimateFare", () => {
		it("prefers active matching zone_fare flat rate (case-insensitive) over distance formula", async () => {
			mockSelect.mockReturnValueOnce({
				from: () => ({
					where: () =>
						Promise.resolve([
							{
								id: 1,
								todaId: 1,
								fromZone: "Poblacion Market",
								toZone: "Municipal Hall",
								flatFare: "25.50",
								isActive: true,
							},
						]),
				}),
			})

			const res = await service.estimateFare({
				todaId: 1,
				pickupLat: 14.5995,
				pickupLng: 120.9842,
				destinationLat: 14.61,
				destinationLng: 120.99,
				fromZone: "  poblacion market ",
				toZone: "MUNICIPAL HALL",
			})

			expect(res.pricingSource).toBe("zone_flat")
			expect(res.estimatedFare).toBe(25.5)
			expect(res.currency).toBe("PHP")
			expect(res.estimatedDistanceKm).toBeGreaterThan(0)
			expect(mockSelect).toHaveBeenCalledTimes(1)
		})

		it("falls back to active fare_config when no active zone_fare matches", async () => {
			mockSelect
				.mockReturnValueOnce({
					from: () => ({
						where: () => Promise.resolve([]),
					}),
				})
				.mockReturnValueOnce({
					from: () => ({
						where: () => ({
							orderBy: () => ({
								limit: () =>
									Promise.resolve([
										{
											id: 2,
											todaId: 1,
											baseFare: "15.00",
											minimumDistanceKm: "1.00",
											perKmRate: "6.00",
											isActive: true,
										},
									]),
							}),
						}),
					}),
				})

			// ~2.22 km north
			const res = await service.estimateFare({
				todaId: 1,
				pickupLat: 14.6,
				pickupLng: 121.0,
				destinationLat: 14.62,
				destinationLng: 121.0,
				fromZone: "Zone A",
				toZone: "Zone Z",
			})

			expect(res.pricingSource).toBe("distance_formula")
			expect(res.currency).toBe("PHP")
			expect(res.estimatedDistanceKm).toBeCloseTo(2.22, 1)
			expect(res.estimatedFare).toBeCloseTo(15 + (res.estimatedDistanceKm - 1) * 6, 2)
		})

		it("throws NotFoundException when no active fare_config exists for TODA", async () => {
			mockSelect.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						orderBy: () => ({
							limit: () => Promise.resolve([]),
						}),
					}),
				}),
			})

			await expect(
				service.estimateFare({
					todaId: 99,
					pickupLat: 14.6,
					pickupLng: 121.0,
					destinationLat: 14.61,
					destinationLng: 121.0,
				})
			).rejects.toThrow(NotFoundException)
		})
	})

	describe("upsertConfig", () => {
		it("forbids non-admin officer from updating another TODA's fare config", async () => {
			mockSelect.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () => Promise.resolve([{ id: 1, applicantUserId: "officer-1" }]),
					}),
				}),
			})

			await expect(
				service.upsertConfig(
					{ todaId: 1, baseFare: 20, minimumDistanceKm: 1, perKmRate: 5, isActive: true },
					"other-officer",
					false
				)
			).rejects.toThrow(ForbiddenException)
		})
	})
})
