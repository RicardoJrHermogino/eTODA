import { BadRequestException, Injectable } from "@nestjs/common"

export const DEFAULT_LOCATION_MAX_AGE_SEC = 60

const EARTH_RADIUS_METERS = 6_371_000
const EDGE_EPSILON = 1e-10

export interface TerminalGeofenceTarget {
	id?: number
	name?: string
	geofenceGeojson?: unknown | null
	centerLat?: number | string | null
	centerLng?: number | string | null
	radiusM?: number | null
}

export interface GeofenceCheckResult {
	inside: boolean
	distanceMeters: number
	mode: "polygon" | "radius"
}

export interface AssertGeofenceOptions {
	locationUpdatedAt?: Date | string | null
	maxAgeSec?: number
	now?: Date
}

type Position = [number, number] // GeoJSON order: [lng, lat]
type LinearRing = Position[]
type PolygonCoords = LinearRing[]

function toFiniteNumber(value: number | string | null | undefined): number | null {
	if (value === null || value === undefined || value === "") return null
	const parsed = typeof value === "number" ? value : Number(value)
	return Number.isFinite(parsed) ? parsed : null
}

function isPosition(value: unknown): value is Position {
	return (
		Array.isArray(value) &&
		value.length >= 2 &&
		typeof value[0] === "number" &&
		typeof value[1] === "number" &&
		Number.isFinite(value[0]) &&
		Number.isFinite(value[1])
	)
}

function isLinearRing(value: unknown): value is LinearRing {
	return Array.isArray(value) && value.length >= 3 && value.every(isPosition)
}

function isPolygonCoords(value: unknown): value is PolygonCoords {
	return Array.isArray(value) && value.length >= 1 && value.every(isLinearRing)
}

/**
 * Extract one or more polygon coordinate arrays from a GeoJSON Polygon,
 * MultiPolygon, or Feature wrapping either.
 */
function extractPolygons(geojson: unknown): PolygonCoords[] | null {
	if (!geojson || typeof geojson !== "object") return null

	const obj = geojson as Record<string, unknown>

	if (obj.type === "Feature" && obj.geometry) {
		return extractPolygons(obj.geometry)
	}

	if (obj.type === "Polygon" && isPolygonCoords(obj.coordinates)) {
		return [obj.coordinates]
	}

	if (
		obj.type === "MultiPolygon" &&
		Array.isArray(obj.coordinates) &&
		obj.coordinates.length > 0 &&
		obj.coordinates.every(isPolygonCoords)
	) {
		return obj.coordinates as PolygonCoords[]
	}

	return null
}

function isPointOnSegment(
	px: number,
	py: number,
	x1: number,
	y1: number,
	x2: number,
	y2: number
): boolean {
	const cross = (py - y1) * (x2 - x1) - (px - x1) * (y2 - y1)
	if (Math.abs(cross) > EDGE_EPSILON) return false

	const minX = Math.min(x1, x2) - EDGE_EPSILON
	const maxX = Math.max(x1, x2) + EDGE_EPSILON
	const minY = Math.min(y1, y2) - EDGE_EPSILON
	const maxY = Math.max(y1, y2) + EDGE_EPSILON

	return px >= minX && px <= maxX && py >= minY && py <= maxY
}

/**
 * Ray-casting point-in-ring check with explicit boundary/vertex inclusion.
 * Coordinates are in GeoJSON `[lng, lat]` order.
 */
function isPointInRing(lng: number, lat: number, ring: LinearRing): boolean {
	let inside = false
	const count = ring.length

	for (let i = 0, j = count - 1; i < count; j = i++) {
		const [xi, yi] = ring[i]!
		const [xj, yj] = ring[j]!

		if (isPointOnSegment(lng, lat, xi, yi, xj, yj)) {
			return true
		}

		const intersects =
			yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi
		if (intersects) {
			inside = !inside
		}
	}

	return inside
}

function isPointInPolygonCoords(lng: number, lat: number, polygon: PolygonCoords): boolean {
	const [outerRing, ...holes] = polygon
	if (!outerRing || !isPointInRing(lng, lat, outerRing)) {
		return false
	}

	for (const hole of holes) {
		if (isPointInRing(lng, lat, hole)) {
			return false
		}
	}

	return true
}

function computePolygonCentroid(polygons: PolygonCoords[]): { lat: number; lng: number } | null {
	const outerRing = polygons[0]?.[0]
	if (!outerRing || outerRing.length === 0) return null

	// Exclude closing duplicate vertex if present
	const first = outerRing[0]!
	const last = outerRing[outerRing.length - 1]!
	const uniqueVertices =
		outerRing.length > 1 && first[0] === last[0] && first[1] === last[1]
			? outerRing.slice(0, -1)
			: outerRing

	if (uniqueVertices.length === 0) return null

	let sumLng = 0
	let sumLat = 0
	for (const [lng, lat] of uniqueVertices) {
		sumLng += lng
		sumLat += lat
	}

	return {
		lat: sumLat / uniqueVertices.length,
		lng: sumLng / uniqueVertices.length,
	}
}

@Injectable()
export class GeofenceService {
	validateCoordinates(lat: number, lng: number): void {
		if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
			throw new BadRequestException({
				code: "INVALID_COORDINATES",
				message: "Latitude must be between -90 and 90 and longitude between -180 and 180",
			})
		}
	}

	haversineDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
		const toRad = (deg: number) => (deg * Math.PI) / 180
		const dLat = toRad(lat2 - lat1)
		const dLng = toRad(lng2 - lng1)
		const a =
			Math.sin(dLat / 2) ** 2 +
			Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
		const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
		return Math.round(EARTH_RADIUS_METERS * c * 100) / 100
	}

	isInsideGeofence(
		terminal: TerminalGeofenceTarget,
		lat: number,
		lng: number
	): GeofenceCheckResult {
		this.validateCoordinates(lat, lng)

		const centerLat = toFiniteNumber(terminal.centerLat)
		const centerLng = toFiniteNumber(terminal.centerLng)
		const polygons = extractPolygons(terminal.geofenceGeojson)

		if (polygons) {
			const inside = polygons.some(poly => isPointInPolygonCoords(lng, lat, poly))
			let distanceMeters = 0

			if (centerLat !== null && centerLng !== null) {
				distanceMeters = this.haversineDistanceMeters(lat, lng, centerLat, centerLng)
			} else {
				const centroid = computePolygonCentroid(polygons)
				if (centroid) {
					distanceMeters = this.haversineDistanceMeters(
						lat,
						lng,
						centroid.lat,
						centroid.lng
					)
				}
			}

			return {
				inside,
				distanceMeters,
				mode: "polygon",
			}
		}

		if (centerLat === null || centerLng === null) {
			throw new BadRequestException({
				code: "GEOFENCE_NOT_CONFIGURED",
				message: "Terminal geofence coordinates are not configured",
			})
		}

		const radiusM = terminal.radiusM ?? 100
		const distanceMeters = this.haversineDistanceMeters(lat, lng, centerLat, centerLng)

		return {
			inside: distanceMeters <= radiusM,
			distanceMeters,
			mode: "radius",
		}
	}

	assertLocationFresh(
		locationUpdatedAt: Date | string | null | undefined,
		maxAgeSec: number = DEFAULT_LOCATION_MAX_AGE_SEC,
		now: Date = new Date()
	): void {
		if (!locationUpdatedAt) {
			throw new BadRequestException({
				code: "STALE_LOCATION",
				message: "Driver GPS location has not been reported yet",
				maxAgeSec,
			})
		}

		const updatedDate =
			locationUpdatedAt instanceof Date ? locationUpdatedAt : new Date(locationUpdatedAt)
		if (Number.isNaN(updatedDate.getTime())) {
			throw new BadRequestException({
				code: "STALE_LOCATION",
				message: "Driver GPS location timestamp is invalid",
				maxAgeSec,
			})
		}

		const ageSeconds = Math.max(0, Math.floor((now.getTime() - updatedDate.getTime()) / 1000))
		if (ageSeconds > maxAgeSec) {
			throw new BadRequestException({
				code: "STALE_LOCATION",
				message: `Driver GPS location is stale (${ageSeconds}s old; max ${maxAgeSec}s)`,
				ageSeconds,
				maxAgeSec,
			})
		}
	}

	assertInsideGeofence(
		terminal: TerminalGeofenceTarget,
		lat: number,
		lng: number,
		options?: AssertGeofenceOptions
	): GeofenceCheckResult {
		if (options && "locationUpdatedAt" in options) {
			this.assertLocationFresh(
				options.locationUpdatedAt,
				options.maxAgeSec ?? DEFAULT_LOCATION_MAX_AGE_SEC,
				options.now ?? new Date()
			)
		}

		const result = this.isInsideGeofence(terminal, lat, lng)
		if (!result.inside) {
			throw new BadRequestException({
				code: "OUTSIDE_GEOFENCE",
				message: `Driver is outside the terminal geofence (${result.distanceMeters}m away)`,
				distanceMeters: result.distanceMeters,
			})
		}

		return result
	}

	shouldRemoveForGeofenceExit(
		leftGeofenceAt: Date | null | undefined,
		graceSec: number,
		now: Date = new Date()
	): boolean {
		if (!leftGeofenceAt) return false
		const elapsedSec = (now.getTime() - leftGeofenceAt.getTime()) / 1000
		return elapsedSec >= graceSec
	}
}
