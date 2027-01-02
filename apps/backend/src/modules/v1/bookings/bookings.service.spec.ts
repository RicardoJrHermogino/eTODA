import { BadRequestException, ConflictException, ForbiddenException } from "@nestjs/common"

import type { FaresService } from "@/modules/v1/fares/fares.service"
import type { QueueService } from "@/modules/v1/queue/queue.service"

import { assertTransition, canTransition, resolveCancelQueueEffect } from "./booking-lifecycle"
import { BookingsService } from "./bookings.service"
import type { DispatchService } from "./dispatch.service"

type Row = Record<string, unknown>
type Predicate = (row: Row) => boolean

const mockStore: Record<string, Row[]> = {}

jest.mock("drizzle-orm", () => {
	const col = (c: unknown) => String(c).split(".")[1]!
	return {
		eq: (c: unknown, v: unknown) => (r: Row) => r[col(c)] === v,
		isNull: (c: unknown) => (r: Row) => (r[col(c)] ?? null) === null,
		inArray: (c: unknown, vs: unknown[]) => (r: Row) => vs.includes(r[col(c)]),
		lte: (c: unknown, v: Date) => (r: Row) => (r[col(c)] as Date) <= v,
		gte: (c: unknown, v: Date) => (r: Row) => (r[col(c)] as Date) >= v,
		and:
			(...ps: Predicate[]) =>
			(r: Row) =>
				ps.every(p => p(r)),
		or:
			(...ps: Predicate[]) =>
			(r: Row) =>
				ps.some(p => p(r)),
		desc: (c: unknown) => col(c),
		asc: (c: unknown) => col(c),
		count: () => ({ agg: "count" }),
		sql: () => ({ agg: "sum" }),
	}
})

jest.mock("@repo/db/schema", () => {
	const table = (name: string) =>
		new Proxy(
			{ __table: name },
			{ get: (t, p: string) => (p === "__table" ? name : `${name}.${p}`) }
		)
	return {
		DEFAULT_TODA_SETTINGS: {
			acceptWindowSec: 45,
			postTripMin: 12,
			nearbyRadiusM: 400,
			cancelRestoreSec: 120,
			offlineGraceSec: 180,
		},
		bookings: table("bookings"),
		bookingDispatchAttempts: table("attempts"),
		drivers: table("drivers"),
		notifications: table("notifications"),
		penalties: table("penalties"),
		terminals: table("terminals"),
		todas: table("todas"),
		queueEntries: table("queueEntries"),
		queueAuditLogs: table("queueAuditLogs"),
		fareConfigs: table("fareConfigs"),
		zoneFares: table("zoneFares"),
	}
})

jest.mock("@/common/database/database.client", () => {
	const rowsOf = (t: { __table: string }) => (mockStore[t.__table] ??= [])
	const chain = (run: () => Row[]) => {
		const q: Record<string, unknown> = {}
		let filter: Predicate = () => true
		let limit = Infinity
		let offset = 0
		let order: string[] = []
		const result = () => {
			const rows = run().filter(filter)
			if (order.length) {
				rows.sort((a, b) => {
					for (const key of order) {
						const diff = Number(b[key]) - Number(a[key])
						if (diff) return diff
					}
					return 0
				})
			}
			return rows.slice(offset, offset + limit)
		}
		Object.assign(q, {
			where: (p?: Predicate) => ((filter = p ?? filter), q),
			orderBy: (...o: string[]) => ((order = o), q),
			limit: (n: number) => ((limit = n), q),
			offset: (n: number) => ((offset = n), q),
			innerJoin: () => q,
			then: (res: (v: Row[]) => unknown, rej: (e: unknown) => unknown) =>
				Promise.resolve().then(result).then(res, rej),
			result,
		})
		return q
	}

	return {
		db: {
			select: (fields?: Record<string, { agg?: string }>) => ({
				from: (t: { __table: string }) => {
					const q = chain(() => rowsOf(t).map(r => ({ ...r })))
					const agg = fields && Object.entries(fields).find(([, f]) => f?.agg)
					if (agg) {
						const [key, f] = agg
						q.then = (res: (v: Row[]) => unknown, rej: (e: unknown) => unknown) =>
							Promise.resolve()
								.then(() => {
									const rows = (q.result as () => Row[])()
									const value =
										f.agg === "count"
											? rows.length
											: rows.reduce((s, r) => s + Number(r.estimatedFare ?? 0), 0)
									return [{ [key]: value }]
								})
								.then(res, rej)
					}
					return q
				},
			}),
			insert: (t: { __table: string }) => ({
				values: (v: Row) => {
					const rows = rowsOf(t)
					const row = { id: rows.length + 1, ...v }
					rows.push(row)
					return Object.assign(Promise.resolve([row]), {
						returning: () => Promise.resolve([row]),
					})
				},
			}),
			update: (t: { __table: string }) => ({
				set: (patch: Row) => ({
					where: (p: Predicate) => {
						const hits = rowsOf(t).filter(p)
						hits.forEach(r => Object.assign(r, patch))
						const out = hits.map(r => ({ ...r }))
						return Object.assign(Promise.resolve(out), {
							returning: () => Promise.resolve(out),
						})
					},
				}),
			}),
		},
	}
})

const T0 = new Date("2026-12-28T08:00:00.000Z")
const at = (sec: number) => new Date(T0.getTime() + sec * 1000)
const passenger = { userId: "p1", isAdmin: false }

function booking(overrides: Row = {}): Row {
	return {
		id: 1,
		passengerId: "p1",
		todaId: 1,
		terminalId: 5,
		assignedDriverId: 10,
		bookingType: "terminal",
		pickupLocation: "Market",
		destinationLocation: "Hall",
		pickupLat: "14.5995",
		pickupLng: "120.9842",
		destinationLat: "14.6",
		destinationLng: "120.99",
		estimatedFare: "30.00",
		estimatedDistanceKm: "1.20",
		status: "assigned",
		cancelReason: null,
		cancelBy: null,
		assignedAt: T0,
		acceptedAt: null,
		startedAt: null,
		completedAt: null,
		createdAt: T0,
		updatedAt: T0,
		...overrides,
	}
}

describe("booking lifecycle rules", () => {
	it("allows the happy path and rejects illegal transitions with 409", () => {
		expect(canTransition("requested", "assigned")).toBe(true)
		expect(canTransition("assigned", "accepted")).toBe(true)
		expect(canTransition("accepted", "en_route")).toBe(true)
		expect(canTransition("en_route", "onboard")).toBe(true)
		expect(canTransition("onboard", "completed")).toBe(true)

		for (const [from, to] of [
			["requested", "completed"],
			["assigned", "en_route"],
			["accepted", "completed"],
			["onboard", "cancelled"],
			["completed", "cancelled"],
			["cancelled", "accepted"],
			["unserved", "assigned"],
		] as const) {
			expect(() => assertTransition(from, to)).toThrow(ConflictException)
		}
	})

	it("restores the front before cancelRestoreSec and sends to the end at or after it", () => {
		const base = {
			status: "accepted" as const,
			cancelBy: "passenger" as const,
			acceptedAt: T0,
			cancelRestoreSec: 120,
			hasDriver: true,
			heldFromQueue: true,
		}
		expect(resolveCancelQueueEffect({ ...base, now: at(119) }).effect).toBe("restored_front")
		expect(resolveCancelQueueEffect({ ...base, now: at(120) }).effect).toBe("sent_to_end")
		expect(resolveCancelQueueEffect({ ...base, now: at(300) }).effect).toBe("sent_to_end")
		expect(
			resolveCancelQueueEffect({ ...base, status: "assigned", acceptedAt: null, now: at(10) })
				.effect
		).toBe("restored_front")
	})
})

describe("BookingsService", () => {
	let service: BookingsService
	let dispatch: {
		dispatchBooking: jest.Mock
		activatePostTripWindow: jest.Mock
		findTerminalAt: jest.Mock
	}
	let queue: { restoreDriverToFront: jest.Mock; sendDriverToEnd: jest.Mock }
	let fares: { estimateFare: jest.Mock }

	beforeEach(() => {
		for (const key of Object.keys(mockStore)) delete mockStore[key]
		mockStore.todas = [
			{ id: 1, status: "approved", applicantUserId: "o1", settings: { cancelRestoreSec: 120 } },
		]
		mockStore.terminals = [{ id: 5, todaId: 1, isActive: true }]
		mockStore.drivers = [
			{ id: 10, userId: "d1", todaId: 1, status: "approved", tricycleNumber: "T-10" },
			{ id: 11, userId: "d2", todaId: 1, status: "approved", tricycleNumber: "T-11" },
		]
		mockStore.bookings = [booking()]
		mockStore.attempts = [
			{ id: 1, bookingId: 1, driverId: 10, queuePosition: 1, response: null, timeoutAt: at(45) },
		]

		dispatch = {
			dispatchBooking: jest.fn(async (id: number) => {
				const row = mockStore.bookings!.find(b => b.id === id)!
				Object.assign(row, { status: "assigned", assignedDriverId: 11 })
				return { status: "assigned", driverId: 11, timeoutAt: at(90) }
			}),
			activatePostTripWindow: jest.fn(async () => at(720)),
			findTerminalAt: jest.fn(() => mockStore.terminals![0]),
		}
		queue = { restoreDriverToFront: jest.fn(), sendDriverToEnd: jest.fn() }
		fares = {
			estimateFare: jest.fn(async () => ({ estimatedFare: 42.5, estimatedDistanceKm: 2.1 })),
		}
		service = new BookingsService(
			dispatch as unknown as DispatchService,
			queue as unknown as QueueService,
			fares as unknown as FaresService
		)
	})

	const current = () => mockStore.bookings![0]!

	it("creates a booking with the fare estimate and dispatches it", async () => {
		mockStore.bookings = []
		const created = await service.create(
			{
				todaId: 1,
				pickupLocation: "Market",
				destinationLocation: "Hall",
				pickupLat: 14.5995,
				pickupLng: 120.9842,
				destinationLat: 14.6,
				destinationLng: 120.99,
			},
			"p1"
		)
		expect(created.estimatedFare).toBe(42.5)
		expect(created.bookingType).toBe("terminal")
		expect(created.status).toBe("assigned")
		expect(dispatch.dispatchBooking).toHaveBeenCalledWith(1, { excludeDriverIds: [] })
	})

	it("walks a trip from accept to completion and opens the post-trip window once", async () => {
		await service.respond({ id: 1, action: "accept" }, "d1", at(5))
		expect(current().status).toBe("accepted")
		expect(mockStore.attempts![0]!.response).toBe("accept")

		await service.transition({ id: 1, status: "en_route" }, "d1", at(10))
		await service.transition({ id: 1, status: "onboard" }, "d1", at(20))
		await service.transition({ id: 1, status: "completed" }, "d1", at(30))
		const again = await service.transition({ id: 1, status: "completed" }, "d1", at(40))

		expect(again.status).toBe("completed")
		expect(again.completedAt).toEqual(at(30))
		expect(dispatch.activatePostTripWindow).toHaveBeenCalledTimes(1)
	})

	it("rejects illegal transitions and other drivers", async () => {
		await expect(service.transition({ id: 1, status: "completed" }, "d1")).rejects.toBeInstanceOf(
			ConflictException
		)
		await expect(service.respond({ id: 1, action: "accept" }, "d2", at(1))).rejects.toBeInstanceOf(
			ForbiddenException
		)
	})

	it("rotates a passing driver to the end and redispatches without them", async () => {
		const result = await service.respond({ id: 1, action: "pass" }, "d1", at(5))
		expect(queue.sendDriverToEnd).toHaveBeenCalledWith(
			expect.objectContaining({ terminalId: 5, driverId: 10, action: "rotated_reject" })
		)
		expect(dispatch.dispatchBooking).toHaveBeenCalledWith(1, { excludeDriverIds: [10] })
		expect(result.assignedDriverId).toBe(11)
	})

	it("times out an expired assignment and refuses a late accept", async () => {
		await expect(service.respond({ id: 1, action: "accept" }, "d1", at(46))).rejects.toBeInstanceOf(
			ConflictException
		)
		expect(queue.sendDriverToEnd).toHaveBeenCalledWith(
			expect.objectContaining({ action: "rotated_timeout" })
		)
		expect(mockStore.attempts![0]!.response).toBe("timeout")
	})

	it("restores the driver to the front when cancelled inside cancelRestoreSec", async () => {
		Object.assign(current(), { status: "accepted", acceptedAt: T0 })
		const res = await service.cancel({ id: 1, reason: "Changed plans" }, passenger, at(60))
		expect(res.driverQueueEffect).toBe("restored_front")
		expect(res.booking.cancelBy).toBe("passenger")
		expect(res.booking.cancelReason).toBe("Changed plans")
		expect(queue.restoreDriverToFront).toHaveBeenCalledWith(5, 10, 1, "Changed plans", "p1")

		const repeat = await service.cancel({ id: 1, reason: "Again" }, passenger, at(500))
		expect(repeat.driverQueueEffect).toBe("restored_front")
		expect(repeat.booking.cancelReason).toBe("Changed plans")
		expect(queue.restoreDriverToFront).toHaveBeenCalledTimes(1)
	})

	it("sends the driver to the end when cancelled at cancelRestoreSec", async () => {
		Object.assign(current(), { status: "en_route", acceptedAt: T0 })
		const res = await service.cancel({ id: 1, reason: "Too late" }, passenger, at(120))
		expect(res.driverQueueEffect).toBe("sent_to_end")
		expect(queue.sendDriverToEnd).toHaveBeenCalledWith(
			expect.objectContaining({ action: "cancel_sent_to_end" })
		)
	})

	it("refuses to cancel an onboard trip or someone else's booking", async () => {
		await expect(
			service.cancel({ id: 1, reason: "Nope" }, { userId: "x", isAdmin: false })
		).rejects.toBeInstanceOf(ForbiddenException)
		current().status = "onboard"
		await expect(service.cancel({ id: 1, reason: "Nope" }, passenger)).rejects.toBeInstanceOf(
			ConflictException
		)
	})

	it("flags a no-show after the SLA and reassigns the booking", async () => {
		Object.assign(current(), { status: "accepted", acceptedAt: T0 })
		await expect(service.reportNoShow({ id: 1 }, passenger, at(60))).rejects.toBeInstanceOf(
			BadRequestException
		)
		const res = await service.reportNoShow({ id: 1 }, passenger, at(600))
		expect(res.penalizedDriverId).toBe(10)
		expect(mockStore.penalties).toHaveLength(1)
		expect(res.booking.assignedDriverId).toBe(11)
	})

	it("paginates passenger and driver history", async () => {
		mockStore.bookings = [1, 2, 3].map(id =>
			booking({ id, status: "completed", createdAt: at(id) })
		)
		const first = await service.history({ role: "passenger", page: 1, limit: 2 }, "p1")
		expect(first.items.map(b => b.id)).toEqual([3, 2])
		expect(first.total).toBe(3)
		expect(first.hasMore).toBe(true)

		const second = await service.history({ role: "driver", page: 2, limit: 2 }, "d1")
		expect(second.items.map(b => b.id)).toEqual([1])
		expect(second.hasMore).toBe(false)
		expect(second.completedEarnings).toBe(90)
	})

	it("scopes officer trip history to owned TODAs and applies filters", async () => {
		mockStore.todas = [
			{ id: 1, status: "approved", applicantUserId: "o1", settings: { cancelRestoreSec: 120 } },
			{ id: 2, status: "approved", applicantUserId: "o2", settings: { cancelRestoreSec: 120 } },
		]
		mockStore.bookings = [
			booking({ id: 1, todaId: 1, terminalId: 5, assignedDriverId: 10, status: "completed" }),
			booking({ id: 2, todaId: 1, terminalId: 9, assignedDriverId: 11, status: "cancelled" }),
			booking({ id: 3, todaId: 2, terminalId: 5, assignedDriverId: 10, status: "completed" }),
		]

		const page = await service.tripHistory(
			{ terminalId: 5, status: "completed", page: 1, limit: 25 },
			{ userId: "o1", isAdmin: false }
		)
		expect(page.items.map(b => b.id)).toEqual([1])
		expect(page.total).toBe(1)

		await expect(
			service.tripHistory({ todaId: 2, page: 1, limit: 25 }, { userId: "o1", isAdmin: false })
		).rejects.toBeInstanceOf(ForbiddenException)
	})
})
