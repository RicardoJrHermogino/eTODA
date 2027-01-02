import { Injectable, Logger, type OnModuleDestroy } from "@nestjs/common"
import { randomUUID } from "crypto"

import { env } from "@/config/env.config"

import type { RealtimeEvent, RealtimeEventType } from "./realtime.types"

type Listener = (event: RealtimeEvent) => void

const UPSTASH_CHANNEL = "etoda:realtime"

@Injectable()
export class RealtimeBus implements OnModuleDestroy {
	private readonly logger = new Logger(RealtimeBus.name)
	private readonly listeners = new Map<string, Set<Listener>>()
	private readonly seenIds = new Set<string>()
	private poller: NodeJS.Timeout | null = null
	private lastUpstashId: string | null = null

	constructor() {
		if (this.upstashConfigured()) {
			this.poller = setInterval(() => void this.pollUpstash(), 400)
			this.poller.unref()
		}
	}

	onModuleDestroy(): void {
		if (this.poller) clearInterval(this.poller)
		this.poller = null
		this.listeners.clear()
		this.seenIds.clear()
	}

	subscribe(channel: string, listener: Listener): () => void {
		const set = this.listeners.get(channel) ?? new Set<Listener>()
		set.add(listener)
		this.listeners.set(channel, set)
		return () => {
			set.delete(listener)
			if (set.size === 0) this.listeners.delete(channel)
		}
	}

	listenerCount(channel: string): number {
		return this.listeners.get(channel)?.size ?? 0
	}

	async publish(
		channel: string,
		type: RealtimeEventType,
		payload: unknown
	): Promise<RealtimeEvent> {
		const event: RealtimeEvent = {
			id: randomUUID(),
			channel,
			type,
			payload,
			occurredAt: new Date().toISOString(),
		}
		this.deliver(event)
		if (this.upstashConfigured()) {
			void this.publishUpstash(event)
		}
		return event
	}

	deliver(event: RealtimeEvent): void {
		if (this.seenIds.has(event.id)) return
		this.seenIds.add(event.id)
		if (this.seenIds.size > 500) {
			const oldest = this.seenIds.values().next().value
			if (oldest) this.seenIds.delete(oldest)
		}
		const set = this.listeners.get(event.channel)
		if (!set) return
		for (const listener of set) listener(event)
	}

	private upstashConfigured(): boolean {
		return Boolean(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN)
	}

	private async publishUpstash(event: RealtimeEvent): Promise<void> {
		try {
			await this.upstash(["PUBLISH", UPSTASH_CHANNEL, JSON.stringify(event)])
			await this.upstash(["LPUSH", `${UPSTASH_CHANNEL}:log`, JSON.stringify(event)])
			await this.upstash(["LTRIM", `${UPSTASH_CHANNEL}:log`, "0", "199"])
		} catch (error) {
			this.logger.warn(`Upstash publish failed: ${String(error)}`)
		}
	}

	private async pollUpstash(): Promise<void> {
		try {
			const result = await this.upstash(["LRANGE", `${UPSTASH_CHANNEL}:log`, "0", "40"])
			const rows = Array.isArray(result) ? result : []
			const events: RealtimeEvent[] = []
			for (const row of rows) {
				if (typeof row !== "string") continue
				try {
					events.push(JSON.parse(row) as RealtimeEvent)
				} catch {
					// Ignore malformed fan-out payloads.
				}
			}
			events.reverse()
			const lastIndex = this.lastUpstashId
				? events.findIndex(event => event.id === this.lastUpstashId)
				: -1
			const pending = lastIndex >= 0 ? events.slice(lastIndex + 1) : events
			for (const event of pending) this.deliver(event)
			if (events.length > 0) this.lastUpstashId = events[events.length - 1]!.id
		} catch (error) {
			this.logger.warn(`Upstash poll failed: ${String(error)}`)
		}
	}

	private async upstash(command: string[]): Promise<unknown> {
		const url = env.UPSTASH_REDIS_REST_URL!.replace(/\/$/, "")
		const response = await fetch(url, {
			method: "POST",
			headers: {
				"Authorization": `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`,
				"content-type": "application/json",
			},
			body: JSON.stringify(command),
		})
		if (!response.ok) {
			throw new Error(`Upstash HTTP ${response.status}`)
		}
		const body = (await response.json()) as { result?: unknown }
		return body.result
	}
}
