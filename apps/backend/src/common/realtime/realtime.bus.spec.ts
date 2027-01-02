import { RealtimeBus } from "./realtime.bus"
import { isRealtimeChannel } from "./realtime.types"

jest.mock("@/config/env.config", () => ({
	env: {},
}))

describe("RealtimeBus", () => {
	it("delivers a published event to channel listeners once per subscription", async () => {
		const bus = new RealtimeBus()
		const received: string[] = []
		const unsubscribe = bus.subscribe("terminal:1:queue", event => {
			received.push(event.type)
		})

		await bus.publish("terminal:1:queue", "queue.updated", { terminalId: 1 })
		expect(received).toEqual(["queue.updated"])
		expect(bus.listenerCount("terminal:1:queue")).toBe(1)

		unsubscribe()
		await bus.publish("terminal:1:queue", "queue.updated", { terminalId: 1 })
		expect(received).toEqual(["queue.updated"])
		expect(bus.listenerCount("terminal:1:queue")).toBe(0)
		bus.onModuleDestroy()
	})

	it("ignores a duplicate event id so reconnect fan-out does not double-deliver", async () => {
		const bus = new RealtimeBus()
		const received: string[] = []
		bus.subscribe("booking:4", event => {
			received.push(event.id)
		})

		const event = await bus.publish("booking:4", "booking.status_changed", { id: 4 })
		bus.deliver(event)
		expect(received).toEqual([event.id])
		bus.onModuleDestroy()
	})

	it("ignores a duplicate event id so reconnect fan-out does not double-deliver", async () => {
		const bus = new RealtimeBus()
		const received: string[] = []
		bus.subscribe("booking:4", event => {
			received.push(event.id)
		})

		const event = await bus.publish("booking:4", "booking.status_changed", { id: 4 })
		bus.deliver(event)
		expect(received).toEqual([event.id])
		bus.onModuleDestroy()
	})

	it("accepts only the documented channel names", () => {
		expect(isRealtimeChannel("terminal:5:queue")).toBe(true)
		expect(isRealtimeChannel("driver:10")).toBe(true)
		expect(isRealtimeChannel("booking:99")).toBe(true)
		expect(isRealtimeChannel("terminal:5")).toBe(false)
		expect(isRealtimeChannel("queue:5")).toBe(false)
	})
})
