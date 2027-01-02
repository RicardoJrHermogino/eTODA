import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common"

import { sendTransactionalEmail } from "@/common/email/transactional-email"
import { R2StorageService } from "@/common/storage/r2-storage.service"

import { assertValidTodaTransition, TodasService } from "./todas.service"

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
	DEFAULT_TODA_SETTINGS: {
		acceptWindowSec: 45,
		postTripMin: 12,
		nearbyRadiusM: 400,
		cancelRestoreSec: 120,
		offlineGraceSec: 180,
	},
	todas: { id: "toda.id", status: "toda.status", createdAt: "toda.createdAt" },
	todaDocuments: {
		id: "toda_doc.id",
		todaId: "toda_doc.todaId",
		createdAt: "toda_doc.createdAt",
	},
	notifications: { id: "notification.id" },
	users: { id: "user.id", email: "user.email" },
}))

jest.mock("@/common/email/transactional-email", () => ({
	sendTransactionalEmail: jest.fn().mockResolvedValue({ sent: false, mode: "dev-fallback" }),
}))

function makeTodaRow(overrides: Record<string, unknown> = {}) {
	const now = new Date("2026-12-23T08:00:00.000Z")
	return {
		id: 1,
		name: "Poblacion TODA",
		description: "Pilot TODA",
		contactEmail: "officer@poblacion-toda.ph",
		contactPhone: "+639171234567",
		address: "Poblacion Market",
		status: "pending" as const,
		isPoblacion: true,
		settings: {
			acceptWindowSec: 45,
			postTripMin: 12,
			nearbyRadiusM: 400,
			cancelRestoreSec: 120,
			offlineGraceSec: 180,
		},
		serviceAreaGeojson: null,
		applicantUserId: "officer-1",
		approvedById: null,
		approvedAt: null,
		rejectionReason: null,
		createdAt: now,
		updatedAt: now,
		...overrides,
	}
}

describe("TodasService", () => {
	let service: TodasService
	let r2Storage: R2StorageService

	beforeEach(() => {
		jest.clearAllMocks()
		r2Storage = new R2StorageService({ port: 3000 })
		service = new TodasService(r2Storage)
	})

	describe("assertValidTodaTransition", () => {
		it("allows valid lifecycle transitions", () => {
			expect(() => assertValidTodaTransition("pending", "under_review")).not.toThrow()
			expect(() => assertValidTodaTransition("pending", "approved")).not.toThrow()
			expect(() => assertValidTodaTransition("under_review", "rejected")).not.toThrow()
			expect(() => assertValidTodaTransition("approved", "suspended")).not.toThrow()
			expect(() => assertValidTodaTransition("suspended", "approved")).not.toThrow()
			expect(() => assertValidTodaTransition("approved", "archived")).not.toThrow()
		})

		it("rejects invalid or terminal transitions with INVALID_TODA_STATUS_TRANSITION", () => {
			try {
				assertValidTodaTransition("archived", "approved")
				fail("Expected BadRequestException")
			} catch (err) {
				expect(err).toBeInstanceOf(BadRequestException)
				expect((err as BadRequestException).getResponse()).toMatchObject({
					code: "INVALID_TODA_STATUS_TRANSITION",
					from: "archived",
					to: "approved",
				})
			}

			expect(() => assertValidTodaTransition("pending", "suspended")).toThrow(BadRequestException)
			expect(() => assertValidTodaTransition("rejected", "approved")).toThrow(BadRequestException)
		})
	})

	describe("review", () => {
		it("approves a pending TODA, logs in-app notification, and triggers Resend email", async () => {
			const pendingRow = makeTodaRow({ status: "pending" })
			const approvedRow = makeTodaRow({
				status: "approved",
				approvedById: "admin-1",
				approvedAt: new Date("2026-12-23T08:05:00.000Z"),
			})

			mockSelect.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () => Promise.resolve([pendingRow]),
					}),
				}),
			})
			mockUpdate.mockReturnValueOnce({
				set: () => ({
					where: () => ({
						returning: () => Promise.resolve([approvedRow]),
					}),
				}),
			})
			mockInsert.mockReturnValueOnce({
				values: () => Promise.resolve([]),
			})

			const result = await service.review({ id: 1, status: "approved" }, "admin-1")

			expect(result.status).toBe("approved")
			expect(result.approvedById).toBe("admin-1")
			expect(sendTransactionalEmail).toHaveBeenCalledWith(
				expect.objectContaining({
					to: "officer@poblacion-toda.ph",
					kind: "toda-approved",
				})
			)
		})

		it("throws NotFoundException when TODA does not exist", async () => {
			mockSelect.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () => Promise.resolve([]),
					}),
				}),
			})

			await expect(service.review({ id: 999, status: "approved" }, "admin-1")).rejects.toThrow(
				NotFoundException
			)
		})
	})

	describe("updateSettings", () => {
		it("forbids non-admin officers from editing another TODA's settings", async () => {
			mockSelect.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () => Promise.resolve([makeTodaRow({ applicantUserId: "officer-1" })]),
					}),
				}),
			})

			await expect(
				service.updateSettings({ id: 1, settings: { acceptWindowSec: 60 } }, "other-officer", false)
			).rejects.toThrow(ForbiddenException)
		})

		it("merges a partial settings patch without resetting the other timers", async () => {
			const existing = makeTodaRow({ applicantUserId: "officer-1", status: "approved" })
			mockSelect.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () => Promise.resolve([existing]),
					}),
				}),
			})
			const setMock = jest.fn().mockReturnValue({
				where: () => ({
					returning: () =>
						Promise.resolve([
							{
								...existing,
								settings: { ...existing.settings, acceptWindowSec: 30 },
							},
						]),
				}),
			})
			mockUpdate.mockReturnValueOnce({ set: setMock })

			const updated = await service.updateSettings(
				{ id: 1, settings: { acceptWindowSec: 30 } },
				"officer-1",
				false
			)

			expect(setMock).toHaveBeenCalledWith(
				expect.objectContaining({
					settings: {
						acceptWindowSec: 30,
						postTripMin: 12,
						nearbyRadiusM: 400,
						cancelRestoreSec: 120,
						offlineGraceSec: 180,
					},
				})
			)
			expect(updated.settings.acceptWindowSec).toBe(30)
			expect(updated.settings.postTripMin).toBe(12)
		})
	})

	describe("documents", () => {
		it("rejects attaching a fileKey outside toda-docs/", async () => {
			mockSelect.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () => Promise.resolve([makeTodaRow()]),
					}),
				}),
			})

			await expect(
				service.attachDocument(
					{
						id: 1,
						documentType: "barangay_permit",
						fileKey: "payment-proofs/2026-12-23/abc.pdf",
						fileName: "permit.pdf",
					},
					"officer-1"
				)
			).rejects.toThrow(BadRequestException)
		})

		it("attaches document under toda-docs/ and returns presigned downloadUrl", async () => {
			const now = new Date("2026-12-23T08:00:00.000Z")
			mockSelect.mockReturnValueOnce({
				from: () => ({
					where: () => ({
						limit: () => Promise.resolve([makeTodaRow()]),
					}),
				}),
			})
			mockInsert.mockReturnValueOnce({
				values: () => ({
					returning: () =>
						Promise.resolve([
							{
								id: 10,
								todaId: 1,
								documentType: "barangay_permit",
								fileKey: "toda-docs/2026-12-23/abc-permit.pdf",
								fileName: "permit.pdf",
								mimeType: "application/pdf",
								uploadedById: "officer-1",
								createdAt: now,
							},
						]),
				}),
			})

			const doc = await service.attachDocument(
				{
					id: 1,
					documentType: "barangay_permit",
					fileKey: "toda-docs/2026-12-23/abc-permit.pdf",
					fileName: "permit.pdf",
					mimeType: "application/pdf",
				},
				"officer-1"
			)

			expect(doc.id).toBe(10)
			expect(doc.downloadUrl).toContain("toda-docs/2026-12-23/abc-permit.pdf")
		})
	})
})
