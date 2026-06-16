/**
 * Auth audit logging (AUTH-07).
 *
 * Writes append-only rows to `auth_audit_logs` for security-relevant auth
 * events. Best-effort: a logging failure must never break the auth flow, so all
 * errors are swallowed (and reported to the console).
 *
 * Only safe metadata is stored — never passwords, tokens, or session secrets.
 */

import { authAuditLogs } from "@repo/db/schema"
import type { DBClient } from "@repo/db/client"

export type AuthAuditEvent =
	| "signup.created"
	| "verification_email.requested"
	| "email.verified"
	| "login.success"
	| "login.failure"
	| "password_reset.requested"
	| "password_reset.completed"

interface RecordAuthEventParams {
	event: AuthAuditEvent
	userId?: string | null
	/** Original request, used to derive IP / user-agent when available. */
	request?: Request | undefined
	/** Headers, used as a fallback when no `request` is available. */
	headers?: Headers | undefined
	/** Safe, non-sensitive metadata (e.g. role, email, error code). */
	metadata?: Record<string, unknown> | undefined
}

function resolveHeaders(params: RecordAuthEventParams): Headers | undefined {
	if (params.request?.headers) return params.request.headers
	return params.headers
}

function extractIpAddress(headers?: Headers): string | null {
	if (!headers) return null
	const forwarded = headers.get("x-forwarded-for")
	if (forwarded) {
		const first = forwarded.split(",")[0]?.trim()
		if (first) return first
	}
	return headers.get("x-real-ip") ?? headers.get("cf-connecting-ip") ?? null
}

/**
 * Persist an auth audit event. Never throws.
 */
export async function recordAuthEvent(
	db: DBClient,
	params: RecordAuthEventParams
): Promise<void> {
	try {
		const headers = resolveHeaders(params)
		await db.insert(authAuditLogs).values({
			userId: params.userId ?? null,
			event: params.event,
			ipAddress: extractIpAddress(headers),
			userAgent: headers?.get("user-agent") ?? null,
			metadata: params.metadata ?? null,
		})
	} catch (error) {
		console.error(`[auth-audit] Failed to record event "${params.event}"`, error)
	}
}
