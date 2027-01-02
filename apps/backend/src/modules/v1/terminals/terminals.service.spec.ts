import { ForbiddenException } from "@nestjs/common"

import { normalizePolygon, TerminalsService } from "./terminals.service"

const mockSelect = jest.fn()
const mockInsert = jest.fn()
const mockTransaction = jest.fn()

jest.mock("@/common/database/database.client", () => ({
	db: {
		select: (...args: unknown[]) => mockSelect(...args),
		insert: (...args: unknown[]) => mockInsert(...args),
		transaction: (...args: unknown[]) => mockTransaction(...args),
	},
}))

jest.mock("@repo/db/schema", () => ({
	terminals: { id: "terminal.id", todaId: "terminal.todaId", isActive: "terminal.isActive" },
	todas: { id: "toda.id", status: "toda.status", applicantUserId: "toda.applicantUserId" },
	queueEntries: { id: "queue.id", terminalId: "queue.terminalId" },
	queueAuditLogs: { id: "audit.id" },
	bookings: { id: "booking.id", terminalId: "booking.terminalId", status: "booking.status" },
}))

const officer = { userId: "o1", isAdmin: false, canManage: true }

describe("TerminalsService", () => {
	let service: TerminalsService

	beforeEach(() => {
		jest.clearAllMocks()
		service = new TerminalsService()
	})

	it("closes an open polygon ring and derives its center", () => {
		const { polygon, center } = normalizePolygon({
			type: "Polygon",
			coordinates: [
				[
					[120.98, 14.59],
					[120.99, 14.59],
					[120.99, 14.6],
					[120.98, 14.6],
				],
			],
		})
		expect(polygon.coordinates[0]).toHaveLength(5)
		expect(center.lng).toBeCloseTo(120.985)
		expect(center.lat).toBeCloseTo(14.595)
	})

	it("forbids an officer from creating a terminal for another TODA", async () => {
		mockSelect.mockReturnValueOnce({
			from: () => ({
				where: () => ({
					limit: () => Promise.resolve([{ id: 2, status: "approved", applicantUserId: "o2" }]),
				}),
			}),
		})

		await expect(
			service.create(
				{
					todaId: 2,
					name: "Other Pilahan",
					centerLat: 14.6,
					centerLng: 120.98,
					radiusM: 100,
					isActive: true,
				},
				officer
			)
		).rejects.toBeInstanceOf(ForbiddenException)
	})

	it("clears the terminal queue and logs audit entries when deactivated", async () => {
		mockSelect
			.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () =>
							Promise.resolve([
								{
									id: 5,
									todaId: 1,
									name: "Market",
									geofenceGeojson: null,
									centerLat: "14.5995000",
									centerLng: "120.9842000",
									radiusM: 120,
									isActive: true,
								},
							]),
					}),
				}),
			})
			.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () => Promise.resolve([{ id: 1, status: "approved", applicantUserId: "o1" }]),
					}),
				}),
			})

		const auditValues = jest.fn().mockResolvedValue([])
		mockTransaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) =>
			callback({
				update: () => ({
					set: () => ({
						where: () => ({
							returning: () =>
								Promise.resolve([
									{
										id: 5,
										todaId: 1,
										name: "Market",
										geofenceGeojson: null,
										centerLat: "14.5995000",
										centerLng: "120.9842000",
										radiusM: 120,
										isActive: false,
										createdAt: new Date(),
										updatedAt: new Date(),
									},
								]),
						}),
					}),
				}),
				delete: () => ({
					where: () => ({
						returning: () => Promise.resolve([{ id: 9, todaId: 1, driverId: 10, position: 1 }]),
					}),
				}),
				insert: () => ({ values: auditValues }),
			})
		)

		const updated = await service.update({ id: 5, isActive: false }, officer)
		expect(updated.isActive).toBe(false)
		expect(auditValues).toHaveBeenCalledWith([
			expect.objectContaining({
				driverId: 10,
				action: "removed_from_queue",
				reason: "terminal_deactivated",
			}),
		])
	})
})
