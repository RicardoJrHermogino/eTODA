import { BadRequestException } from "@nestjs/common"

import { GeofenceService } from "./geofence.service"

describe("GeofenceService", () => {
	let service: GeofenceService

	beforeEach(() => {
		service = new GeofenceService()
	})

	describe("circle radius geofence", () => {
		const terminal = {
			id: 1,
			name: "Poblacion Market Pilahan",
			centerLat: "14.5995000",
			centerLng: "120.9842000",
			radiusM: 100,
			geofenceGeojson: null,
		}

		it("returns inside=true when coordinate is at the terminal center", () => {
			const res = service.isInsideGeofence(terminal, 14.5995, 120.9842)
			expect(res).toEqual({ inside: true, distanceMeters: 0, mode: "radius" })
		})

		it("returns inside=true when coordinate is within radiusM", () => {
			// ~55m north of center
			const res = service.isInsideGeofence(terminal, 14.6, 120.9842)
			expect(res.mode).toBe("radius")
			expect(res.inside).toBe(true)
			expect(res.distanceMeters).toBeGreaterThan(50)
			expect(res.distanceMeters).toBeLessThan(65)
		})

		it("returns inside=false when coordinate is outside radiusM", () => {
			// ~222m north of center
			const res = service.isInsideGeofence(terminal, 14.6015, 120.9842)
			expect(res.mode).toBe("radius")
			expect(res.inside).toBe(false)
			expect(res.distanceMeters).toBeGreaterThan(200)
		})

		it("throws GEOFENCE_NOT_CONFIGURED when neither polygon nor center is set", () => {
			expect(() =>
				service.isInsideGeofence({ geofenceGeojson: null, centerLat: null, centerLng: null }, 14.6, 121)
			).toThrow(BadRequestException)
		})
	})

	describe("GeoJSON polygon geofence", () => {
		// Square around (14.600, 121.000)
		const convexPolygon = {
			type: "Polygon",
			coordinates: [
				[
					[120.999, 14.599],
					[121.001, 14.599],
					[121.001, 14.601],
					[120.999, 14.601],
					[120.999, 14.599],
				],
			],
		}

		// Concave L-shaped polygon:
		// Bottom bar: lng 0..2, lat 0..1; Left stem: lng 0..1, lat 1..2
		// Notch (outside): lng 1..2, lat 1..2
		const concaveLPolygon = {
			type: "Polygon",
			coordinates: [
				[
					[0, 0],
					[2, 0],
					[2, 1],
					[1, 1],
					[1, 2],
					[0, 2],
					[0, 0],
				],
			],
		}

		it("handles convex GeoJSON Polygon inside, edge boundary, vertex, and outside", () => {
			const terminal = {
				centerLat: 14.6,
				centerLng: 121.0,
				radiusM: 50,
				geofenceGeojson: convexPolygon,
			}

			expect(service.isInsideGeofence(terminal, 14.6, 121.0).inside).toBe(true)
			expect(service.isInsideGeofence(terminal, 14.6, 121.0).mode).toBe("polygon")
			// Directly on southern edge
			expect(service.isInsideGeofence(terminal, 14.599, 121.0).inside).toBe(true)
			// Directly on southwest vertex
			expect(service.isInsideGeofence(terminal, 14.599, 120.999).inside).toBe(true)
			// Outside polygon
			expect(service.isInsideGeofence(terminal, 14.602, 121.0).inside).toBe(false)
		})

		it("handles concave L-shaped polygon accurately", () => {
			const terminal = { geofenceGeojson: concaveLPolygon }

			// Inside bottom arm
			expect(service.isInsideGeofence(terminal, 0.5, 1.5).inside).toBe(true)
			// Inside upper-left arm
			expect(service.isInsideGeofence(terminal, 1.5, 0.5).inside).toBe(true)
			// Inside concave notch -> outside!
			expect(service.isInsideGeofence(terminal, 1.5, 1.5).inside).toBe(false)
		})

		it("excludes points inside a polygon hole", () => {
			const donutPolygon = {
				type: "Polygon",
				coordinates: [
					// Outer 0..4
					[
						[0, 0],
						[4, 0],
						[4, 4],
						[0, 4],
						[0, 0],
					],
					// Hole 1..3
					[
						[1, 1],
						[3, 1],
						[3, 3],
						[1, 3],
						[1, 1],
					],
				],
			}
			const terminal = { geofenceGeojson: donutPolygon }

			expect(service.isInsideGeofence(terminal, 0.5, 0.5).inside).toBe(true)
			expect(service.isInsideGeofence(terminal, 2, 2).inside).toBe(false)
		})

		it("supports Feature-wrapped Polygon and MultiPolygon", () => {
			const featureTerminal = {
				geofenceGeojson: {
					type: "Feature",
					properties: { name: "Bay A" },
					geometry: convexPolygon,
				},
			}
			expect(service.isInsideGeofence(featureTerminal, 14.6, 121.0).inside).toBe(true)

			const multiTerminal = {
				geofenceGeojson: {
					type: "MultiPolygon",
					coordinates: [convexPolygon.coordinates, concaveLPolygon.coordinates],
				},
			}
			expect(service.isInsideGeofence(multiTerminal, 14.6, 121.0).inside).toBe(true)
			expect(service.isInsideGeofence(multiTerminal, 0.5, 1.5).inside).toBe(true)
			expect(service.isInsideGeofence(multiTerminal, 1.5, 1.5).inside).toBe(false)
		})
	})

	describe("coordinate validation & location freshness", () => {
		it("rejects out-of-range coordinates with INVALID_COORDINATES", () => {
			try {
				service.validateCoordinates(95, 120)
				fail("Expected BadRequestException")
			} catch (err) {
				expect(err).toBeInstanceOf(BadRequestException)
				expect((err as BadRequestException).getResponse()).toMatchObject({
					code: "INVALID_COORDINATES",
				})
			}
		})

		it("accepts fresh timestamps and rejects stale or missing timestamps", () => {
			const now = new Date("2026-12-23T08:00:00.000Z")
			const fresh = new Date("2026-12-23T07:59:10.000Z") // 50s ago
			const exactBoundary = new Date("2026-12-23T07:59:00.000Z") // 60s ago
			const stale = new Date("2026-12-23T07:58:59.000Z") // 61s ago

			expect(() => service.assertLocationFresh(fresh, 60, now)).not.toThrow()
			expect(() => service.assertLocationFresh(exactBoundary, 60, now)).not.toThrow()

			expect(() => service.assertLocationFresh(null, 60, now)).toThrow(BadRequestException)

			try {
				service.assertLocationFresh(stale, 60, now)
				fail("Expected BadRequestException")
			} catch (err) {
				expect(err).toBeInstanceOf(BadRequestException)
				expect((err as BadRequestException).getResponse()).toMatchObject({
					code: "STALE_LOCATION",
					ageSeconds: 61,
					maxAgeSec: 60,
				})
			}
		})
	})

	describe("assertInsideGeofence & grace-period exit", () => {
		it("throws typed OUTSIDE_GEOFENCE error with distanceMeters when outside", () => {
			const now = new Date("2026-12-23T08:00:00.000Z")
			const terminal = {
				centerLat: 14.5995,
				centerLng: 120.9842,
				radiusM: 50,
			}

			try {
				service.assertInsideGeofence(terminal, 14.602, 120.9842, {
					locationUpdatedAt: new Date("2026-12-23T07:59:50.000Z"),
					now,
				})
				fail("Expected BadRequestException")
			} catch (err) {
				expect(err).toBeInstanceOf(BadRequestException)
				const payload = (err as BadRequestException).getResponse() as Record<string, unknown>
				expect(payload.code).toBe("OUTSIDE_GEOFENCE")
				expect(typeof payload.distanceMeters).toBe("number")
				expect(payload.distanceMeters as number).toBeGreaterThan(200)
			}
		})

		it("evaluates grace-period exit threshold correctly", () => {
			const now = new Date("2026-12-23T08:05:00.000Z")
			expect(service.shouldRemoveForGeofenceExit(null, 180, now)).toBe(false)
			expect(
				service.shouldRemoveForGeofenceExit(new Date("2026-12-23T08:03:00.000Z"), 180, now)
			).toBe(false)
			expect(
				service.shouldRemoveForGeofenceExit(new Date("2026-12-23T08:02:00.000Z"), 180, now)
			).toBe(true)
		})
	})
})
