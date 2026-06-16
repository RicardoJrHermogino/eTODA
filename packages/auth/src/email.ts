/**
 * Transactional email delivery for auth flows (email verification, password
 * reset) via Resend.
 *
 * Framework-agnostic: no NestJS/Next imports so this can run anywhere the auth
 * instance is created. Uses the Resend HTTP API directly (no SDK dependency).
 *
 * Development fallback: when Resend is not configured (missing API key or
 * sender), the action URL is logged clearly instead of throwing, so local sign
 * up / password reset never crash for want of an email provider.
 */

export interface AuthEmailConfig {
	/** Resend API key. When absent, emails are logged instead of sent. */
	resendApiKey?: string | undefined
	/** Verified "from" address, e.g. "eTODA <no-reply@etoda.app>". */
	from?: string | undefined
}

export interface AuthEmailMessage {
	to: string
	subject: string
	html: string
	text: string
}

interface SendContext {
	/** Human-readable label used in dev logs, e.g. "email verification". */
	kind: string
	/** The action URL embedded in the email (logged in the dev fallback). */
	url: string
}

const RESEND_ENDPOINT = "https://api.resend.com/emails"

function logActionUrl(context: SendContext, to: string): void {
	// Intentionally explicit so developers can copy the link from the console.
	console.info(
		`\n[auth-email] (${context.kind}) Resend not configured — link for ${to}:\n  ${context.url}\n`
	)
}

/**
 * Send an auth email through Resend, falling back to logging the URL in
 * development. Never throws: a failed send must not break the auth flow.
 */
export async function sendAuthEmail(
	config: AuthEmailConfig,
	message: AuthEmailMessage,
	context: SendContext
): Promise<void> {
	if (!config.resendApiKey || !config.from) {
		logActionUrl(context, message.to)
		return
	}

	try {
		const response = await fetch(RESEND_ENDPOINT, {
			method: "POST",
			headers: {
				"Authorization": `Bearer ${config.resendApiKey}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				from: config.from,
				to: message.to,
				subject: message.subject,
				html: message.html,
				text: message.text,
			}),
		})

		if (!response.ok) {
			const detail = await response.text().catch(() => "")
			console.error(
				`[auth-email] Resend failed (${response.status}) for ${context.kind} → ${message.to}: ${detail}`
			)
			logActionUrl(context, message.to)
		}
	} catch (error) {
		console.error(`[auth-email] Error sending ${context.kind} email to ${message.to}`, error)
		logActionUrl(context, message.to)
	}
}

function layout(title: string, intro: string, buttonLabel: string, url: string): string {
	return `<!doctype html>
<html>
  <body style="font-family: Arial, Helvetica, sans-serif; background:#f6f7f9; padding:24px; color:#111827;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center">
        <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:12px; padding:32px;">
          <tr><td>
            <h1 style="font-size:20px; margin:0 0 12px;">${title}</h1>
            <p style="font-size:14px; line-height:1.6; margin:0 0 24px; color:#374151;">${intro}</p>
            <a href="${url}" style="display:inline-block; background:#111827; color:#ffffff; text-decoration:none; padding:12px 20px; border-radius:8px; font-size:14px;">${buttonLabel}</a>
            <p style="font-size:12px; line-height:1.6; margin:24px 0 0; color:#6b7280;">If the button does not work, copy and paste this URL into your browser:</p>
            <p style="font-size:12px; word-break:break-all; color:#2563eb;">${url}</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`
}

/** Build the email-verification message. */
export function buildVerificationEmail(to: string, url: string): AuthEmailMessage {
	return {
		to,
		subject: "Verify your eTODA email address",
		html: layout(
			"Confirm your email",
			"Welcome to eTODA. Please confirm your email address to activate your account and sign in.",
			"Verify email",
			url
		),
		text: `Welcome to eTODA. Confirm your email address to activate your account:\n${url}`,
	}
}

/** Build the password-reset message. */
export function buildPasswordResetEmail(to: string, url: string): AuthEmailMessage {
	return {
		to,
		subject: "Reset your eTODA password",
		html: layout(
			"Reset your password",
			"We received a request to reset your eTODA password. This link expires shortly. If you did not request this, you can safely ignore this email.",
			"Reset password",
			url
		),
		text: `Reset your eTODA password using this link:\n${url}\n\nIf you did not request this, ignore this email.`,
	}
}
