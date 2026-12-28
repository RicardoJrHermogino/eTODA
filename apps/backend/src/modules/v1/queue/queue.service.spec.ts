import { BadRequestException } from "@nestjs/common"

import { GeofenceService } from "@/modules/v1/terminals/geofence.service"

import { computeReorderedQueue, QueueService } from "./queue.service"

const mockSelect = jest.fn()
const mockInsert = jest.fn()
const mockUpdate = jest.fn()
const mockDelete = jest.fn()
const mockTransaction = jest.fn()

jest.mock("@/common/database/database.client", () => ({
	db: {
		select: (...args: unknown[]) => mockSelect(...args),
		insert: (...args: unknown[]) => mockInsert(...args),
		update: (...args: unknown[]) => mockUpdate(...args),
		delete: (...args: unknown[]) => mockDelete(...args),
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
	drivers: { id: "driver.id", userId: "driver.userId", todaId: "driver.todaId" },
	terminals: { id: "terminal.id", todaId: "terminal.todaId", isActive: "terminal.isActive" },
	todas: { id: "toda.id", settings: "toda.settings", applicantUserId: "toda.applicantUserId" },
	queueEntries: {
		id: "queue_entry.id",
		terminalId: "queue_entry.terminalId",
		driverId: "queue_entry.driverId",
		position: "queue_entry.position",
		isActive: "queue_entry.isActive",
	},
	queueAuditLogs: {
		id: "queue_audit_log.id",
		todaId: "queue_audit_log.todaId",
		terminalId: "queue_audit_log.terminalId",
		driverId: "queue_audit_log.driverId",
		createdAt: "queue_audit_log.createdAt",
	},
	bookings: {
		id: "booking.id",
		assignedDriverId: "booking.assignedDriverId",
		status: "booking.status",
	},
	bookingDispatchAttempts: {
		bookingId: "bda.bookingId",
		driverId: "bda.driverId",
		response: "bda.response",
	},
}))

describe("QueueService", () => {
	let service: QueueService

	beforeEach(() => {
		jest.clearAllMocks()
		service = new QueueService(new GeofenceService())
	})

	describe("computeReorderedQueue", () => {
		it("reorders driver and keeps positions strictly contiguous 1..n", () => {
			const initial = [
				{ id: 1, driverId: 101, position: 1 },
				{ id: 2, driverId: 102, position: 2 },
				{ id: 3, driverId: 103, position: 3 },
				{ id: 4, driverId: 104, position: 4 },
			]

			const movedToFront = computeReorderedQueue(initial, 103, 1)
			expect(movedToFront.map(e => [e.driverId, e.position])).toEqual([
				[103, 1],
				[101, 2],
				[102, 3],
				[104, 4],
			])

			const movedBeyondEnd = computeReorderedQueue(initial, 101, 99)
			expect(movedBeyondEnd.map(e => [e.driverId, e.position])).toEqual([
				[102, 1],
				[103, 2],
				[104, 3],
				[101, 4],
			])
		})
	})

	describe("joinQueue", () => {
		it("rejects driver outside terminal geofence with OUTSIDE_GEOFENCE", async () => {
			mockSelect
				.mockReturnValueOnce({
					from: () => ({
						where: () => ({
							limit: () =>
								Promise.resolve([{ id: 10, userId: "u1", todaId: 1, status: "approved" }]),
						}),
					}),
				})
				.mockReturnValueOnce({
					from: () => ({
						where: () => ({
							limit: () =>
								Promise.resolve([
									{
										id: 5,
										todaId: 1,
										isActive: true,
										centerLat: "14.5995",
										centerLng: "120.9842",
										radiusM: 50,
										geofenceGeojson: null,
									},
								]),
						}),
					}),
				})
				.mockReturnValueOnce({
					from: () => ({
						where: () => ({
							limit: () => Promise.resolve([]),
						}),
					}),
				})

			try {
				await service.joinQueue("u1", { terminalId: 5, lat: 14.61, lng: 120.9842 })
				fail("Expected BadRequestException")
			} catch (err) {
				expect(err).toBeInstanceOf(BadRequestException)
				expect((err as BadRequestException).getResponse()).toMatchObject({
					code: "OUTSIDE_GEOFENCE",
				})
			}
		})

		it("rejects driver who already has an active trip", async () => {
			mockSelect
				.mockReturnValueOnce({
					from: () => ({
						where: () => ({
							limit: () =>
								Promise.resolve([{ id: 10, userId: "u1", todaId: 1, status: "approved" }]),
						}),
					}),
				})
				.mockReturnValueOnce({
					from: () => ({
						where: () => ({
							limit: () =>
								Promise.resolve([
									{
										id: 5,
										todaId: 1,
										isActive: true,
										centerLat: "14.5995",
										centerLng: "120.9842",
										radiusM: 100,
										geofenceGeojson: null,
									},
								]),
						}),
					}),
				})
				.mockReturnValueOnce({
					from: () => ({
						where: () => ({
							limit: () => Promise.resolve([{ id: 777 }]),
						}),
					}),
				})

			try {
				await service.joinQueue("u1", { terminalId: 5, lat: 14.5995, lng: 120.9842 })
				fail("Expected BadRequestException")
			} catch (err) {
				expect(err).toBeInstanceOf(BadRequestException)
				expect((err as BadRequestException).getResponse()).toMatchObject({
					code: "DRIVER_ON_ACTIVE_TRIP",
					bookingId: 777,
				})
			}
		})
	})

	describe("assignNext concurrency", () => {
		it("prevents double-assignment under parallel booking requests using transactional lock", async () => {
			const now = new Date("2026-12-23T08:00:00.000Z")
			// Shared in-memory queue state simulating PostgreSQL FOR UPDATE lock serialization
			let inMemoryQueue = [
				{
					id: 1,
					todaId: 1,
					terminalId: 5,
					driverId: 101,
					position: 1,
					isActive: true,
					joinedAt: now,
					updatedAt: now,
				},
				{
					id: 2,
					todaId: 1,
					terminalId: 5,
					driverId: 102,
					position: 2,
					isActive: true,
					joinedAt: now,
					updatedAt: now,
				},
			]
			const auditLogs: Array<Record<string, unknown>> = []
			let lockChain = Promise.resolve()

			mockTransaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) => {
				// Serialize transaction execution just like PostgreSQL SELECT ... FOR UPDATE on terminal row
				const previous = lockChain
				let release!: () => void
				lockChain = new Promise<void>(resolve => {
					release = resolve
				})
				await previous

				try {
					let selectCall = 0
					const tx = {
						select: () => ({
							from: () => ({
								where: () => {
									selectCall += 1
									if (selectCall === 1) {
										return { for: () => Promise.resolve([{ id: 5, todaId: 1 }]) }
									}
									if (selectCall === 2) {
										return {
											orderBy: () => ({
												for: () => Promise.resolve([...inMemoryQueue]),
											}),
										}
									}
									if (selectCall === 4) {
										return { for: () => Promise.resolve([{ status: "requested" }]) }
									}
									return {
										limit: () => Promise.resolve([{ settings: { acceptWindowSec: 45 } }]),
									}
								},
							}),
						}),
						delete: () => ({
							where: () => {
								// Pop head
								inMemoryQueue = inMemoryQueue.slice(1)
								return Promise.resolve([])
							},
						}),
						update: () => ({
							set: (vals: { position?: number }) => ({
								where: () => {
									if (typeof vals.position === "number" && inMemoryQueue[0]) {
										inMemoryQueue[0] = { ...inMemoryQueue[0], position: vals.position }
									}
									return Promise.resolve([])
								},
							}),
						}),
						insert: () => ({
							values: (vals: Record<string, unknown>) => {
								if (vals.action) auditLogs.push(vals)
								return Promise.resolve([])
							},
						}),
					}
					return await callback(tx)
				} finally {
					release()
				}
			})

			const [assignmentA, assignmentB, assignmentC] = await Promise.all([
				service.assignNext(5, 1001),
				service.assignNext(5, 1002),
				service.assignNext(5, 1003),
			])

			expect(assignmentA?.driverId).toBe(101)
			expect(assignmentB?.driverId).toBe(102)
			expect(assignmentC).toBeNull()
			expect(assignmentA?.driverId).not.toBe(assignmentB?.driverId)
			expect(inMemoryQueue).toHaveLength(0)
			expect(auditLogs).toHaveLength(2)
			expect(auditLogs.map(l => l.action)).toEqual(["assigned", "assigned"])
		})
	})
})
