import { Logger } from "@nestjs/common"

const RESEND_ENDPOINT = "https://api.resend.com/emails"
const logger = new Logger("TransactionalEmail")

export interface TransactionalEmailPayload {
	to: string
	subject: string
	html: string
	text: string
	kind: string
}

export interface EmailSendResult {
	sent: boolean
	mode: "resend" | "dev-fallback"
}

/**
 * Sends a transactional email via Resend HTTP API, falling back to structured
 * console logging when `RESEND_API_KEY` or `RESEND_FROM_EMAIL` is not set.
 * Never throws so notification delivery cannot break primary domain mutations.
 */
export async function sendTransactionalEmail(
	payload: TransactionalEmailPayload,
	config: {
		apiKey?: string | undefined
		from?: string | undefined
	} = {
		apiKey: process.env.RESEND_API_KEY,
		from: process.env.RESEND_FROM_EMAIL,
	}
): Promise<EmailSendResult> {
	if (!config.apiKey || !config.from) {
		logger.log(
			`[${payload.kind}] Resend not configured — dev fallback email to ${payload.to}: "${payload.subject}"`
		)
		return { sent: false, mode: "dev-fallback" }
	}

	try {
		const response = await fetch(RESEND_ENDPOINT, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${config.apiKey}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				from: config.from,
				to: payload.to,
				subject: payload.subject,
				html: payload.html,
				text: payload.text,
			}),
		})

		if (!response.ok) {
			const detail = await response.text().catch(() => "")
			logger.error(
				`[${payload.kind}] Resend failed (${response.status}) for ${payload.to}: ${detail}`
			)
			return { sent: false, mode: "dev-fallback" }
		}

		return { sent: true, mode: "resend" }
	} catch (error) {
		logger.error(`[${payload.kind}] Error sending email to ${payload.to}`, error)
		return { sent: false, mode: "dev-fallback" }
	}
}
