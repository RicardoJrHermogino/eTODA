/**
 * Phone number normalization, OTP rate limiting, and SMS delivery for PH numbers
 * via Semaphore API (with development console fallback).
 *
 * Matches the framework-agnostic pattern of `email.ts`.
 */

export interface SmsOtpConfig {
	semaphoreApiKey?: string | undefined
	senderName?: string | undefined
}

const SEMAPHORE_ENDPOINT = "https://api.semaphore.co/api/v4/otp"

/**
 * Normalize Philippine mobile numbers to E.164 (`+639XXXXXXXXX`).
 * Accepts `09XXXXXXXXX`, `9XXXXXXXXX`, `639XXXXXXXXX`, or `+639XXXXXXXXX`.
 */
export function normalizePhPhoneNumber(raw: string): string {
	const cleaned = raw.replace(/[\s\-()]/g, "")
	if (/^\+639\d{9}$/.test(cleaned)) return cleaned
	if (/^639\d{9}$/.test(cleaned)) return `+${cleaned}`
	if (/^09\d{9}$/.test(cleaned)) return `+63${cleaned.slice(1)}`
	if (/^9\d{9}$/.test(cleaned)) return `+63${cleaned}`
	throw new Error("Invalid Philippine mobile number format. Expected 09XXXXXXXXX or +639XXXXXXXXX.")
}

/**
 * Sliding-window in-memory rate limiter for OTP send attempts.
 */
export class OtpRateLimiter {
	private readonly attempts = new Map<string, number[]>()

	constructor(
		private readonly maxAttempts = 5,
		private readonly windowMs = 10 * 60 * 1000
	) {}

	consume(phoneNumber: string, nowMs = Date.now()): { allowed: boolean; retryAfterSec: number } {
		const cutoff = nowMs - this.windowMs
		const recent = (this.attempts.get(phoneNumber) ?? []).filter(ts => ts > cutoff)

		if (recent.length >= this.maxAttempts) {
			const oldest = recent[0] ?? nowMs
			const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000))
			this.attempts.set(phoneNumber, recent)
			return { allowed: false, retryAfterSec }
		}

		recent.push(nowMs)
		this.attempts.set(phoneNumber, recent)
		return { allowed: true, retryAfterSec: 0 }
	}
}

/**
 * Send an OTP SMS via Semaphore, falling back to console logging in local dev
 * when `SEMAPHORE_API_KEY` is unconfigured.
 */
export async function sendOtpSms(
	config: SmsOtpConfig,
	phoneNumber: string,
	code: string
): Promise<{ delivered: boolean; mode: "semaphore" | "dev-log" }> {
	const normalized = normalizePhPhoneNumber(phoneNumber)

	if (!config.semaphoreApiKey) {
		console.info(
			`\n[auth-otp] Semaphore not configured — OTP for ${normalized}: ${code}\n`
		)
		return { delivered: true, mode: "dev-log" }
	}

	try {
		const response = await fetch(SEMAPHORE_ENDPOINT, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				apikey: config.semaphoreApiKey,
				number: normalized,
				message: `Your eTODA verification code is ${code}. Do not share this code.`,
				...(config.senderName ? { sendername: config.senderName } : {}),
			}),
		})

		if (!response.ok) {
			const detail = await response.text().catch(() => "")
			console.error(`[auth-otp] Semaphore failed (${response.status}) for ${normalized}: ${detail}`)
			return { delivered: false, mode: "semaphore" }
		}

		return { delivered: true, mode: "semaphore" }
	} catch (error) {
		console.error(`[auth-otp] Error sending OTP SMS to ${normalized}`, error)
		return { delivered: false, mode: "semaphore" }
	}
}
