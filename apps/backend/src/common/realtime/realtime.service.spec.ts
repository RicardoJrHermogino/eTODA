import { ForbiddenException, UnauthorizedException } from "@nestjs/common"

import { RealtimeBus } from "./realtime.bus"
import { RealtimeService } from "./realtime.service"

const mockSelect = jest.fn()

jest.mock("@repo/contracts", () => ({
	ADMIN_ROLE: "Admin",
}))

jest.mock("@/config/env.config", () => ({
	env: {},
}))

jest.mock("@/common/rbac/rbac.service", () => ({
	RbacService: class RbacService {},
}))

jest.mock("@repo/db/schema", () => ({
	bookings: { id: "bookings.id" },
	drivers: { id: "drivers.id", userId: "drivers.userId", todaId: "drivers.todaId" },
	queueEntries: { terminalId: "queueEntries.terminalId", isActive: "queueEntries.isActive" },
	terminals: { id: "terminals.id", todaId: "terminals.todaId" },
	todas: { id: "todas.id", applicantUserId: "todas.applicantUserId" },
}))

jest.mock("@/common/database/database.client", () => ({
	db: {
		select: (...args: unknown[]) => mockSelect(...args),
	},
}))

function limitResult(rows: unknown[]) {
	return {
		from: () => ({
			where: () => ({
				limit: () => Promise.resolve(rows),
			}),
		}),
	}
}

describe("RealtimeService", () => {
	let bus: RealtimeBus
	let rbac: { hasRole: jest.Mock }
	let service: RealtimeService

	beforeEach(() => {
		jest.clearAllMocks()
		bus = new RealtimeBus()
		rbac = { hasRole: jest.fn().mockResolvedValue(false) }
		service = new RealtimeService(bus, rbac as never)
	})

	afterEach(() => {
		bus.onModuleDestroy()
	})

	it("rejects unauthenticated stream actors", async () => {
		await expect(service.resolveActor(undefined)).rejects.toBeInstanceOf(UnauthorizedException)
	})

	it("parses unique documented channels and rejects empty subscriptions", () => {
		expect(service.parseChannels("terminal:1:queue, driver:2, terminal:1:queue")).toEqual([
			"terminal:1:queue",
			"driver:2",
		])
		expect(() => service.parseChannels("")).toThrow(ForbiddenException)
		expect(() => service.parseChannels("queue:1")).toThrow(ForbiddenException)
	})

	it("lets a driver subscribe to their own channel and blocks other drivers", async () => {
		mockSelect.mockReturnValueOnce(limitResult([{ id: 7, userId: "driver-user", todaId: 1 }]))
		await expect(
			service.assertCanSubscribe({ userId: "driver-user", isAdmin: false }, "driver:7")
		).resolves.toBeUndefined()

		mockSelect
			.mockReturnValueOnce(limitResult([{ id: 7, userId: "driver-user", todaId: 1 }]))
			.mockReturnValueOnce(limitResult([{ applicantUserId: "officer" }]))
		await expect(
			service.assertCanSubscribe({ userId: "other-user", isAdmin: false }, "driver:7")
		).rejects.toBeInstanceOf(ForbiddenException)
	})

	it("publishes booking.assigned with an ISO expiresAt deadline", async () => {
		const received: Array<{ type: string; payload: { expiresAt: string } }> = []
		bus.subscribe("driver:3", event => {
			received.push(event as { type: string; payload: { expiresAt: string } })
		})
		bus.subscribe("booking:9", event => {
			received.push(event as { type: string; payload: { expiresAt: string } })
		})

		const expiresAt = new Date("2026-12-28T08:00:45.000Z")
		await service.publishBookingAssigned({
			bookingId: 9,
			driverId: 3,
			expiresAt,
			booking: { id: 9, status: "assigned" },
		})

		expect(received).toHaveLength(2)
		expect(received.every(event => event.type === "booking.assigned")).toBe(true)
		expect(received[0]?.payload.expiresAt).toBe(expiresAt.toISOString())
	})
})
