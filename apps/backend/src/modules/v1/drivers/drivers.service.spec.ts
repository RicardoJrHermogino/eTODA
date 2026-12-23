import { BadRequestException, ConflictException, ForbiddenException } from "@nestjs/common"

const mockSelect = jest.fn()
const mockInsert = jest.fn()
const mockUpdate = jest.fn()
const mockDelete = jest.fn()

jest.mock("@/common/database/database.client", () => ({
	db: {
		select: (...args: unknown[]) => mockSelect(...args),
		insert: (...args: unknown[]) => mockInsert(...args),
		update: (...args: unknown[]) => mockUpdate(...args),
		delete: (...args: unknown[]) => mockDelete(...args),
	},
}))

jest.mock("@repo/db/schema", () => ({
	drivers: {
		id: "driver.id",
		userId: "driver.userId",
		todaId: "driver.todaId",
		status: "driver.status",
		isOnline: "driver.isOnline",
		createdAt: "driver.createdAt",
	},
	todas: {
		id: "toda.id",
		applicantUserId: "toda.applicantUserId",
	},
	queueEntries: {
		id: "queue_entry.id",
		driverId: "queue_entry.driverId",
	},
	queueAuditLogs: { id: "queue_audit_log.id" },
	notifications: { id: "notification.id" },
	users: { id: "user.id", email: "user.email", name: "user.name" },
}))

jest.mock("@/common/email/transactional-email", () => ({
	sendTransactionalEmail: jest.fn().mockResolvedValue({ sent: false, mode: "dev-fallback" }),
}))

import { sendTransactionalEmail } from "@/common/email/transactional-email"
import { DriversService } from "./drivers.service"

function makeDriverRow(overrides: Record<string, unknown> = {}) {
	const now = new Date("2026-12-23T08:00:00.000Z")
	return {
		id: 10,
		userId: "driver-user-1",
		todaId: 1,
		licenseNumber: "N01-23-456789",
		tricycleNumber: "POB-001",
		membershipNumber: "MEM-001",
		vehicleInfo: "Honda TMX 125",
		status: "pending" as const,
		isOnline: false,
		currentLat: null,
		currentLng: null,
		locationUpdatedAt: null,
		postTripAvailableUntil: null,
		averageRating: null,
		reviewedById: null,
		reviewedAt: null,
		rejectionReason: null,
		createdAt: now,
		updatedAt: now,
		...overrides,
	}
}

describe("DriversService", () => {
	let service: DriversService

	beforeEach(() => {
		jest.clearAllMocks()
		service = new DriversService()
	})

	describe("register", () => {
		it("rejects applying to a non-approved TODA with 400 TODA_NOT_APPROVED", async () => {
			mockSelect.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () => Promise.resolve([{ id: 1, name: "Pending TODA", status: "pending" }]),
					}),
				}),
			})

			try {
				await service.register(
					{
						todaId: 1,
						licenseNumber: "N01-23-456789",
						tricycleNumber: "POB-001",
					},
					"driver-user-1"
				)
				fail("Expected BadRequestException")
			} catch (err) {
				expect(err).toBeInstanceOf(BadRequestException)
				expect((err as BadRequestException).getResponse()).toMatchObject({
					code: "TODA_NOT_APPROVED",
				})
			}
		})

		it("rejects duplicate driver registration with 409 ConflictException", async () => {
			mockSelect
				.mockReturnValueOnce({
					from: () => ({
						where: () => ({
							limit: () => Promise.resolve([{ id: 1, name: "Poblacion TODA", status: "approved" }]),
						}),
					}),
				})
				.mockReturnValueOnce({
					from: () => ({
						where: () => ({
							limit: () => Promise.resolve([{ id: 10 }]),
						}),
					}),
				})

			await expect(
				service.register(
					{
						todaId: 1,
						licenseNumber: "N01-23-456789",
						tricycleNumber: "POB-001",
					},
					"driver-user-1"
				)
			).rejects.toThrow(ConflictException)
		})
	})

	describe("review", () => {
		it("forbids an officer from managing a driver in another TODA", async () => {
			mockSelect
				.mockReturnValueOnce({
					from: () => ({
						where: () => ({
							limit: () => Promise.resolve([makeDriverRow({ todaId: 1 })]),
						}),
					}),
				})
				.mockReturnValueOnce({
					from: () => ({
						where: () => ({
							limit: () => Promise.resolve([{ id: 1, applicantUserId: "officer-1" }]),
						}),
					}),
				})

			await expect(
				service.review({ id: 10, status: "approved" }, "other-officer", false)
			).rejects.toThrow(ForbiddenException)
		})

		it("immediately marks a suspended driver offline and removes them from queue with audit log", async () => {
			const onlineDriver = makeDriverRow({ status: "approved", isOnline: true })
			const suspendedDriver = makeDriverRow({ status: "suspended", isOnline: false })

			mockSelect.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () => Promise.resolve([onlineDriver]),
					}),
				}),
			})
			mockUpdate.mockReturnValueOnce({
				set: () => ({
					where: () => ({
						returning: () => Promise.resolve([suspendedDriver]),
					}),
				}),
			})
			mockDelete.mockReturnValueOnce({
				where: () => ({
					returning: () => Promise.resolve([{ id: 55, terminalId: 2, position: 1 }]),
				}),
			})
			const auditValuesMock = jest.fn().mockResolvedValue([])
			mockInsert.mockReturnValueOnce({
				values: auditValuesMock,
			})

			const res = await service.review({ id: 10, status: "suspended" }, "admin-1", true)

			expect(res.status).toBe("suspended")
			expect(res.isOnline).toBe(false)
			expect(mockDelete).toHaveBeenCalledTimes(1)
			expect(auditValuesMock).toHaveBeenCalledWith(
				expect.objectContaining({
					driverId: 10,
					todaId: 1,
					terminalId: 2,
					previousPosition: 1,
					action: "removed_from_queue",
					reason: "suspended",
				})
			)
		})

		it("sends Resend email and inserts in-app notification on approval", async () => {
			const pendingDriver = makeDriverRow({ status: "pending" })
			const approvedDriver = makeDriverRow({ status: "approved", reviewedById: "admin-1" })

			mockSelect
				.mockReturnValueOnce({
					from: () => ({
						where: () => ({
							limit: () => Promise.resolve([pendingDriver]),
						}),
					}),
				})
				.mockReturnValueOnce({
					from: () => ({
						where: () => ({
							limit: () => Promise.resolve([{ email: "juan@etoda.ph", name: "Juan" }]),
						}),
					}),
				})
			mockUpdate.mockReturnValueOnce({
				set: () => ({
					where: () => ({
						returning: () => Promise.resolve([approvedDriver]),
					}),
				}),
			})
			mockInsert.mockReturnValueOnce({
				values: () => Promise.resolve([]),
			})

			const res = await service.review({ id: 10, status: "approved" }, "admin-1", true)

			expect(res.status).toBe("approved")
			expect(sendTransactionalEmail).toHaveBeenCalledWith(
				expect.objectContaining({
					to: "juan@etoda.ph",
					kind: "driver-approved",
				})
			)
		})
	})

	describe("updateLocation & toggleOnline", () => {
		it("persists GPS coordinates and locationUpdatedAt", async () => {
			const existing = makeDriverRow({ status: "approved" })
			const updated = makeDriverRow({
				status: "approved",
				currentLat: "14.5995000",
				currentLng: "120.9842000",
				locationUpdatedAt: new Date("2026-12-23T08:10:00.000Z"),
			})

			mockSelect.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () => Promise.resolve([existing]),
					}),
				}),
			})
			mockUpdate.mockReturnValueOnce({
				set: () => ({
					where: () => ({
						returning: () => Promise.resolve([updated]),
					}),
				}),
			})

			const res = await service.updateLocation("driver-user-1", { lat: 14.5995, lng: 120.9842 })

			expect(res.currentLat).toBe(14.5995)
			expect(res.currentLng).toBe(120.9842)
			expect(res.locationUpdatedAt).toBeInstanceOf(Date)
		})

		it("removes driver from queue when toggling offline", async () => {
			const existing = makeDriverRow({ status: "approved", isOnline: true })
			const offline = makeDriverRow({ status: "approved", isOnline: false })

			mockSelect.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () => Promise.resolve([existing]),
					}),
				}),
			})
			mockUpdate.mockReturnValueOnce({
				set: () => ({
					where: () => ({
						returning: () => Promise.resolve([offline]),
					}),
				}),
			})
			mockDelete.mockReturnValueOnce({
				where: () => ({
					returning: () => Promise.resolve([]),
				}),
			})

			const res = await service.toggleOnline("driver-user-1", { isOnline: false })

			expect(res.isOnline).toBe(false)
			expect(mockDelete).toHaveBeenCalledTimes(1)
		})
	})
})
