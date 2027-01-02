import { Controller, Get, Post, Query, Req, Res, UnauthorizedException } from "@nestjs/common"
import { fromNodeHeaders } from "better-auth/node"
import type { Request, Response } from "express"

import { getAuth } from "@repo/auth"

import { RealtimeService } from "./realtime.service"

@Controller({ path: "realtime", version: "1" })
export class RealtimeController {
	constructor(private readonly realtime: RealtimeService) {}

	@Get("stream")
	async stream(
		@Req() req: Request,
		@Res() res: Response,
		@Query("channels") channelsRaw?: string | string[]
	) {
		const actor = await this.actorFromRequest(req)
		const channels = this.realtime.parseChannels(channelsRaw)
		for (const channel of channels) {
			await this.realtime.assertCanSubscribe(actor, channel)
		}

		res.status(200)
		res.setHeader("Content-Type", "text/event-stream")
		res.setHeader("Cache-Control", "no-cache, no-transform")
		res.setHeader("Connection", "keep-alive")
		res.setHeader("X-Accel-Buffering", "no")
		res.flushHeaders?.()

		const write = (event: string, data: unknown, id?: string) => {
			if (id) res.write(`id: ${id}\n`)
			res.write(`event: ${event}\n`)
			res.write(`data: ${JSON.stringify(data)}\n\n`)
		}

		const unsubscribers = channels.map(channel =>
			this.realtime.subscribe(channel, payload => {
				write(payload.type, payload, payload.id)
			})
		)

		const snapshots = await Promise.all(channels.map(channel => this.realtime.snapshot(channel)))
		channels.forEach((channel, idx) => {
			write("snapshot", {
				channel,
				type: "snapshot",
				payload: snapshots[idx],
				occurredAt: new Date().toISOString(),
			})
		})

		const heartbeat = setInterval(() => {
			write("heartbeat", { type: "heartbeat", occurredAt: new Date().toISOString() })
		}, 15_000)

		req.on("close", () => {
			clearInterval(heartbeat)
			for (const unsubscribe of unsubscribers) unsubscribe()
			res.end()
		})
	}

	@Post("heartbeat")
	async heartbeat(@Req() req: Request) {
		const actor = await this.actorFromRequest(req)
		const driverId = await this.realtime.driverIdForUser(actor.userId)
		if (!driverId) {
			throw new UnauthorizedException("Driver profile required")
		}
		this.realtime.touchDriver(driverId)
		return { driverId, seenAt: new Date().toISOString() }
	}

	private async actorFromRequest(req: Request) {
		const request = req as Request & {
			session?: { user?: { id?: string } }
			user?: { id?: string }
		}
		let userId = request.session?.user?.id ?? request.user?.id
		if (!userId) {
			const session = await getAuth().api.getSession({
				headers: fromNodeHeaders(req.headers),
			})
			userId = session?.user?.id
		}
		return this.realtime.resolveActor(userId)
	}
}
