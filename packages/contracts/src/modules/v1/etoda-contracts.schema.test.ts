import { describe, expect, it } from "vitest"

import { CancelBookingSchema, CreateBookingSchema } from "./bookings/bookings.schema.js"
import { RegisterDriverSchema, ReviewDriverSchema } from "./drivers/drivers.schema.js"
import { FareEstimateRequestSchema } from "./fares/fares.schema.js"
import { JoinQueueSchema, OverrideQueueSchema } from "./queue/queue.schema.js"
import { CreateTerminalSchema, ListTerminalsQuerySchema } from "./terminals/terminals.schema.js"
import {
	ReviewTodaSchema,
	TodaSettingsPatchSchema,
	TodaSettingsSchema,
	UpdateTodaSettingsSchema,
} from "./todas/todas.schema.js"

describe("eTODA core v1 contract schemas", () => {
	describe("TODAs", () => {
		it("applies default TOR dispatch settings", () => {
			const parsed = TodaSettingsSchema.parse({})
			expect(parsed).toEqual({
				acceptWindowSec: 45,
				postTripMin: 12,
				nearbyRadiusM: 400,
				cancelRestoreSec: 120,
				offlineGraceSec: 180,
			})
		})

		it("keeps omitted dispatch settings unset on partial updates", () => {
			expect(TodaSettingsPatchSchema.parse({ acceptWindowSec: 30 })).toEqual({
				acceptWindowSec: 30,
			})
			expect(
				UpdateTodaSettingsSchema.parse({ id: 1, settings: { nearbyRadiusM: 500 } }).settings
			).toEqual({ nearbyRadiusM: 500 })
		})

		it("requires rejectionReason when rejecting a TODA", () => {
			const invalid = ReviewTodaSchema.safeParse({ id: 1, status: "rejected" })
			expect(invalid.success).toBe(false)

			const valid = ReviewTodaSchema.safeParse({
				id: 1,
				status: "rejected",
				rejectionReason: "Missing barangay endorsement",
			})
			expect(valid.success).toBe(true)
		})
	})

	describe("Terminals", () => {
		it("requires either a polygon or center coordinates", () => {
			const missingGeo = CreateTerminalSchema.safeParse({
				todaId: 1,
				name: "Poblacion Market Pilahan",
			})
			expect(missingGeo.success).toBe(false)

			const withCenter = CreateTerminalSchema.safeParse({
				todaId: 1,
				name: "Poblacion Market Pilahan",
				centerLat: 14.5995,
				centerLng: 120.9842,
				radiusM: 120,
			})
			expect(withCenter.success).toBe(true)
		})

		it("rejects out-of-range coordinates", () => {
			const invalidLat = CreateTerminalSchema.safeParse({
				todaId: 1,
				name: "Invalid Terminal",
				centerLat: 95,
				centerLng: 120.9842,
			})
			expect(invalidLat.success).toBe(false)
		})
	})

	describe("Drivers", () => {
		it("validates driver registration and rejection reason", () => {
			const reg = RegisterDriverSchema.safeParse({
				todaId: 1,
				licenseNumber: "N01-23-456789",
				tricycleNumber: "TRI-042",
			})
			expect(reg.success).toBe(true)

			const rejectWithoutReason = ReviewDriverSchema.safeParse({
				id: 5,
				status: "rejected",
			})
			expect(rejectWithoutReason.success).toBe(false)
		})
	})

	describe("Fares & Queue & Bookings", () => {
		it("parses query-string booleans without treating false as true", () => {
			expect(ListTerminalsQuerySchema.parse({ activeOnly: "false" }).activeOnly).toBe(false)
			expect(ListTerminalsQuerySchema.parse({ activeOnly: "true" }).activeOnly).toBe(true)
		})

		it("validates fare estimate request coordinates", () => {
			const res = FareEstimateRequestSchema.safeParse({
				todaId: 1,
				pickupLat: 14.5995,
				pickupLng: 120.9842,
				destinationLat: 14.61,
				destinationLng: 120.99,
			})
			expect(res.success).toBe(true)
		})

		it("requires written reason for officer queue override", () => {
			const invalid = OverrideQueueSchema.safeParse({
				terminalId: 1,
				driverId: 2,
				action: "force_remove",
				reason: "x",
			})
			expect(invalid.success).toBe(false)

			const validJoin = JoinQueueSchema.safeParse({
				terminalId: 1,
				lat: 14.5995,
				lng: 120.9842,
			})
			expect(validJoin.success).toBe(true)
		})

		it("validates booking creation and cancellation", () => {
			const booking = CreateBookingSchema.safeParse({
				todaId: 1,
				pickupLocation: "Poblacion Public Market",
				destinationLocation: "Municipal Hall",
				pickupLat: 14.5995,
				pickupLng: 120.9842,
				destinationLat: 14.602,
				destinationLng: 120.986,
			})
			expect(booking.success).toBe(true)

			const cancel = CancelBookingSchema.safeParse({
				id: 10,
				reason: "Passenger changed pickup time",
			})
			expect(cancel.success).toBe(true)
		})
	})
})
