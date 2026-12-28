import type { QueueService } from "@/modules/v1/queue/queue.service"
import { GeofenceService } from "@/modules/v1/terminals/geofence.service"

import { DispatchService } from "./dispatch.service"

const mockSelect = jest.fn()
const mockInsert = jest.fn()
const mockUpdate = jest.fn()
const mockTransaction = jest.fn()

jest.mock("@/common/database/database.client", () => ({
	db: {
		select: (...args: unknown[]) => mockSelect(...args),
		insert: (...args: unknown[]) => mockInsert(...args),
		update: (...args: unknown[]) => mockUpdate(...args),
		transaction: (...args: unknown[]) => mockTransaction(...args),
	},
}))

jest.mock("@repo/db/schema", () => ({
	DEFAULT_TODA_SETTINGS: {
		acceptWindowSec: 45,
		postTripMin: 12,
		nearbyRadiusM: 400,
		cancelRestoreSec: 120,
		offlineGraceSec: 180,
	},
	bookings: {
		id: "booking.id",
		todaId: "booking.todaId",
		assignedDriverId: "booking.assignedDriverId",
		status: "booking.status",
	},
	bookingDispatchAttempts: { id: "bda.id" },
	drivers: {
		id: "driver.id",
		todaId: "driver.todaId",
		status: "driver.status",
		isOnline: "driver.isOnline",
		postTripAvailableUntil: "driver.postTripAvailableUntil",
		currentLat: "driver.currentLat",
		currentLng: "driver.currentLng",
	},
	terminals: {
		id: "terminal.id",
		todaId: "terminal.todaId",
		isActive: "terminal.isActive",
	},
	todas: { id: "toda.id", settings: "toda.settings" },
	notifications: { id: "notification.id" },
}))

const BASE_TERMINAL = {
	id: 5,
	todaId: 1,
	name: "Poblacion Market Pilahan",
	geofenceGeojson: null,
	centerLat: "14.5995000",
	centerLng: "120.9842000",
	radiusM: 100,
	isActive: true,
}

describe("DispatchService (Hybrid Dispatch Engine)", () => {
	let service: DispatchService
	let mockAssignNext: jest.Mock

	beforeEach(() => {
		jest.clearAllMocks()
		mockAssignNext = jest.fn()
		const queueServiceStub = {
			assignNext: mockAssignNext,
		} as unknown as QueueService

		service = new DispatchService(queueServiceStub, new GeofenceService())
	})

	it("dispatches terminal bookings strictly via QueueService.assignNext (#1 FIFO)", async () => {
		const now = new Date("2026-12-23T08:00:00.000Z")
		const timeoutAt = new Date("2026-12-23T08:00:45.000Z")

		mockSelect
			.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () =>
							Promise.resolve([
								{
									id: 100,
									passengerId: "p-1",
									todaId: 1,
									terminalId: 5,
									bookingType: "terminal",
									pickupLat: "14.5995000",
									pickupLng: "120.9842000",
								},
							]),
					}),
				}),
			})
			.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () =>
							Promise.resolve([{ id: 1, settings: { nearbyRadiusM: 400, acceptWindowSec: 45 } }]),
					}),
				}),
			})
			.mockReturnValueOnce({
				from: () => ({
					where: () => Promise.resolve([BASE_TERMINAL]),
				}),
			})

		mockAssignNext.mockResolvedValueOnce({
			driverId: 101,
			bookingId: 100,
			terminalId: 5,
			queuePosition: 1,
			acceptWindowSec: 45,
			timeoutAt,
		})

		const result = await service.dispatchBooking(100, { now })

		expect(result.path).toBe("terminal_fifo")
		expect(result.status).toBe("assigned")
		expect(result.driverId).toBe(101)
		expect(mockAssignNext).toHaveBeenCalledWith(5, 100, { excludeDriverIds: [] })
	})

	it("assigns nearest nearby post-trip driver for street bookings without touching terminal #1", async () => {
		const now = new Date("2026-12-23T08:00:00.000Z")
		const postTripUntil = new Date("2026-12-23T08:12:00.000Z")

		mockSelect
			// booking
			.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () =>
							Promise.resolve([
								{
									id: 200,
									passengerId: "p-2",
									todaId: 1,
									terminalId: null,
									bookingType: "street",
									pickupLat: "14.6100000",
									pickupLng: "120.9900000",
								},
							]),
					}),
				}),
			})
			// toda settings
			.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () =>
							Promise.resolve([{ id: 1, settings: { nearbyRadiusM: 400, acceptWindowSec: 45 } }]),
					}),
				}),
			})
			// active terminals
			.mockReturnValueOnce({
				from: () => ({
					where: () => Promise.resolve([BASE_TERMINAL]),
				}),
			})
			// post-trip candidate drivers
			.mockReturnValueOnce({
				from: () => ({
					where: () =>
						Promise.resolve([
							// ~333m away
							{
								id: 201,
								currentLat: "14.6130000",
								currentLng: "120.9900000",
								postTripAvailableUntil: postTripUntil,
							},
							// ~111m away (nearest!)
							{
								id: 202,
								currentLat: "14.6110000",
								currentLng: "120.9900000",
								postTripAvailableUntil: postTripUntil,
							},
							// ~1.1km away (outside 400m radius)
							{
								id: 203,
								currentLat: "14.6200000",
								currentLng: "120.9900000",
								postTripAvailableUntil: postTripUntil,
							},
						]),
				}),
			})
			// busy bookings
			.mockReturnValueOnce({
				from: () => ({
					where: () => Promise.resolve([]),
				}),
			})

		const attemptValuesMock = jest.fn().mockResolvedValue([])
		mockTransaction.mockImplementationOnce(async (callback: (tx: unknown) => Promise<unknown>) =>
			callback({
				select: () => ({
					from: () => ({ where: () => ({ for: () => Promise.resolve([{ id: 1 }]) }) }),
				}),
				update: () => ({ set: () => ({ where: () => Promise.resolve([]) }) }),
				insert: () => ({ values: attemptValuesMock }),
			})
		)

		const result = await service.dispatchBooking(200, { now })

		expect(result.path).toBe("post_trip_nearby")
		expect(result.status).toBe("assigned")
		expect(result.driverId).toBe(202)
		expect(result.candidatesEvaluated.map(c => c.driverId)).toEqual([202, 201])
		expect(mockAssignNext).not.toHaveBeenCalled()
		expect(attemptValuesMock).toHaveBeenCalledWith(
			expect.objectContaining({
				bookingId: 200,
				driverId: 202,
				queuePosition: 0,
			})
		)
	})

	it("falls back to terminal #1 FIFO when no eligible post-trip driver is within nearbyRadiusM", async () => {
		const now = new Date("2026-12-23T08:00:00.000Z")
		const timeoutAt = new Date("2026-12-23T08:00:45.000Z")

		mockSelect
			.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () =>
							Promise.resolve([
								{
									id: 300,
									passengerId: "p-3",
									todaId: 1,
									terminalId: null,
									bookingType: "street",
									pickupLat: "14.6100000",
									pickupLng: "120.9900000",
								},
							]),
					}),
				}),
			})
			.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () =>
							Promise.resolve([{ id: 1, settings: { nearbyRadiusM: 400, acceptWindowSec: 45 } }]),
					}),
				}),
			})
			.mockReturnValueOnce({
				from: () => ({
					where: () => Promise.resolve([BASE_TERMINAL]),
				}),
			})
			.mockReturnValueOnce({
				from: () => ({
					where: () => Promise.resolve([]),
				}),
			})
			.mockReturnValueOnce({
				from: () => ({
					where: () => Promise.resolve([]),
				}),
			})

		mockAssignNext.mockResolvedValueOnce({
			driverId: 301,
			bookingId: 300,
			terminalId: 5,
			queuePosition: 1,
			acceptWindowSec: 45,
			timeoutAt,
		})

		const result = await service.dispatchBooking(300, { now })

		expect(result.path).toBe("street_fallback_terminal_fifo")
		expect(result.status).toBe("assigned")
		expect(result.driverId).toBe(301)
		expect(mockAssignNext).toHaveBeenCalledWith(5, 300, { excludeDriverIds: [] })
	})

	it("marks booking unserved and notifies passenger when neither post-trip nor terminal drivers exist", async () => {
		const now = new Date("2026-12-23T08:00:00.000Z")

		mockSelect
			.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () =>
							Promise.resolve([
								{
									id: 400,
									passengerId: "p-4",
									todaId: 1,
									terminalId: null,
									bookingType: "street",
									pickupLat: "14.6100000",
									pickupLng: "120.9900000",
								},
							]),
					}),
				}),
			})
			.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () => Promise.resolve([{ id: 1, settings: { nearbyRadiusM: 400 } }]),
					}),
				}),
			})
			.mockReturnValueOnce({
				from: () => ({
					where: () => Promise.resolve([BASE_TERMINAL]),
				}),
			})
			.mockReturnValueOnce({
				from: () => ({
					where: () => Promise.resolve([]),
				}),
			})
			.mockReturnValueOnce({
				from: () => ({
					where: () => Promise.resolve([]),
				}),
			})

		mockAssignNext.mockResolvedValueOnce(null)
		mockUpdate.mockReturnValueOnce({
			set: () => ({
				where: () => ({ returning: () => Promise.resolve([{ id: 400 }]) }),
			}),
		})
		const notifyValuesMock = jest.fn().mockResolvedValue([])
		mockInsert.mockReturnValueOnce({ values: notifyValuesMock })

		const result = await service.dispatchBooking(400, { now })

		expect(result.path).toBe("unserved")
		expect(result.status).toBe("unserved")
		expect(result.driverId).toBeNull()
		expect(notifyValuesMock).toHaveBeenCalledWith(
			expect.objectContaining({
				userId: "p-4",
				type: "booking",
				data: { bookingId: 400, status: "unserved" },
			})
		)
	})

	it("opens post-trip availability window for postTripMin minutes on trip completion", async () => {
		const now = new Date("2026-12-23T08:00:00.000Z")
		mockSelect.mockReturnValueOnce({
			from: () => ({
				where: () => ({
					limit: () => Promise.resolve([{ settings: { postTripMin: 15 } }]),
				}),
			}),
		})
		mockUpdate.mockReturnValueOnce({
			set: () => ({
				where: () => Promise.resolve([]),
			}),
		})

		const until = await service.activatePostTripWindow(202, 1, now)
		expect(until.toISOString()).toBe("2026-12-23T08:15:00.000Z")
	})
})
