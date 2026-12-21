import { createEnv } from "@t3-oss/env-core"
import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { APIError, createAuthMiddleware } from "better-auth/api"
import { openAPI } from "better-auth/plugins"
import { eq } from "drizzle-orm"
import { z } from "zod"

import { PUBLIC_SIGNUP_ROLE_NAMES } from "@repo/contracts"
import { createDBClient, type DBClient } from "@repo/db/client"
import { accounts, roles, sessions, userRoles, users, verifications } from "@repo/db/schema"

import { recordAuthEvent } from "./audit.js"
import { buildPasswordResetEmail, buildVerificationEmail, sendAuthEmail } from "./email.js"

/**
 * Type-safe environment variable validation for Auth package
 *
 * Validates auth-related environment variables at module load time.
 * This ensures all required auth configuration is present before initialization.
 */
export const authEnv = createEnv({
	server: {
		// Authentication
		BETTER_AUTH_SECRET: z.string(),
		BETTER_AUTH_TRUSTED_ORIGINS: z.string(),
		BETTER_AUTH_COOKIE_DOMAIN: z.string().optional(),

		// OAuth Providers (Google)
		GOOGLE_CLIENT_ID: z.string().optional(),
		GOOGLE_CLIENT_SECRET: z.string().optional(),

		// Transactional email (Resend) + public app URL for email links.
		// All optional: in development, missing Resend config logs the action URL
		// instead of failing, and AUTH_APP_URL falls back to a trusted origin.
		RESEND_API_KEY: z.string().optional(),
		AUTH_EMAIL_FROM: z.string().optional(),
		AUTH_APP_URL: z.string().optional(),

		// SMS OTP delivery (Semaphore, optional in dev)
		SEMAPHORE_API_KEY: z.string().optional(),
		SEMAPHORE_SENDER_NAME: z.string().optional(),
	},
	runtimeEnv: process.env,
	skipValidation: !!process.env.CI || process.env.npm_lifecycle_event === "lint",
})

/**
 * Internal basePath used by Better Auth.
 * All versioned API requests (/api/v1/auth/*, /api/v2/auth/*, etc.) are
 * normalized to this path before being handled by Better Auth.
 */
export const AUTH_BASE_PATH = "/auth"

/**
 * Versioned auth path the backend exposes to browsers. Email links must point at
 * the publicly routable, versioned endpoint (the neutral basePath `/auth` is an
 * internal rewrite target only and is not reachable from outside).
 */
const PUBLIC_AUTH_PATH = "/api/v1/auth"

/** Roles a member of the public may self-assign at registration. */
const PUBLIC_SIGNUP_ROLES = new Set<string>(PUBLIC_SIGNUP_ROLE_NAMES)

/** Resolve the public web app URL used for email callback links. */
function resolveAppUrl(): string {
	const fromEnv = authEnv.AUTH_APP_URL?.trim()
	const fallback = authEnv.BETTER_AUTH_TRUSTED_ORIGINS?.split(",")[0]?.trim()
	return (fromEnv || fallback || "http://localhost:3001").replace(/\/$/, "")
}

/**
 * Build a browser-reachable, versioned Better Auth endpoint URL.
 *
 * Better Auth computes its action URLs from `basePath` (`/auth`), which is an
 * internal rewrite target and not reachable by browsers. We reconstruct the URL
 * against the public, versioned path using the request origin (preferred) or a
 * trusted origin fallback.
 */
function buildBackendAuthUrl(
	request: Request | undefined,
	subPath: string,
	query: Record<string, string>
): string | null {
	let origin: string | null = null
	if (request) {
		try {
			origin = new URL(request.url).origin
		} catch {
			origin = null
		}
	}
	if (!origin) {
		origin = authEnv.BETTER_AUTH_TRUSTED_ORIGINS?.split(",")[0]?.trim() ?? null
	}
	if (!origin) return null

	const params = new URLSearchParams(query)
	return `${origin}${PUBLIC_AUTH_PATH}/${subPath}?${params.toString()}`
}

/** Look up a role by name and assign it to a user (idempotent). */
async function assignSignupRole(db: DBClient, userId: string, roleName: string): Promise<void> {
	const [role] = await db
		.select({ id: roles.id })
		.from(roles)
		.where(eq(roles.name, roleName))
		.limit(1)

	if (!role) {
		console.error(`[auth] Cannot assign role "${roleName}" to ${userId}: role not found`)
		return
	}

	await db.insert(userRoles).values({ userId, roleId: role.id }).onConflictDoNothing()
}

type SignupResponse = { user?: { id?: string; email?: string } }

/**
 * Creates a Better Auth instance configured with Drizzle adapter.
 *
 * The auth instance uses database connection from @repo/db and is
 * configured to work across multiple apps (backend, web, mobile via API).
 *
 * Uses a neutral basePath ("/auth") - the backend normalizes versioned
 * paths (/api/v1/auth/*, /api/v2/auth/*) to this basePath before handling.
 *
 * @returns Better Auth instance
 */
export function createAuth(): ReturnType<typeof betterAuth> {
	const db = createDBClient()
	const appUrl = resolveAppUrl()
	const emailConfig = {
		resendApiKey: authEnv.RESEND_API_KEY,
		from: authEnv.AUTH_EMAIL_FROM,
	}

	return betterAuth({
		database: drizzleAdapter(db, {
			provider: "pg",
			schema: {
				users,
				sessions,
				accounts,
				verifications,
			},
			usePlural: true,
		}),
		basePath: AUTH_BASE_PATH,
		secret: authEnv.BETTER_AUTH_SECRET,
		session: {
			// AUTH-08: sessions expire after 30 days of inactivity
			expiresIn: 60 * 60 * 24 * 30,
			updateAge: 60 * 60 * 24,
		},
		user: {
			// Persisted on the existing users table (no schema duplication). These
			// surface on the session/user object for the web + mobile clients.
			additionalFields: {
				// Captured at sign-up; required-ness is enforced by the register
				// contract (not here) so OAuth sign-ups remain possible.
				contactNumber: { type: "string", required: false, input: true },
				// Server-managed consent timestamp — never accepted from client input.
				privacyConsentAt: { type: "date", required: false, input: false },
			},
		},
		emailAndPassword: {
			enabled: true,
			// Sprint 1 compliance: a session is only issued once the email is verified.
			requireEmailVerification: true,
			sendResetPassword: async ({ user, url, token }, request) => {
				const resetUrl =
					buildBackendAuthUrl(request, `reset-password/${token}`, {
						callbackURL: `${appUrl}/reset-password`,
					}) ?? url
				await sendAuthEmail(emailConfig, buildPasswordResetEmail(user.email, resetUrl), {
					kind: "password reset",
					url: resetUrl,
				})
				await recordAuthEvent(db, {
					event: "password_reset.requested",
					userId: user.id,
					request,
					metadata: { email: user.email },
				})
			},
			onPasswordReset: async ({ user }, request) => {
				await recordAuthEvent(db, {
					event: "password_reset.completed",
					userId: user.id,
					request,
					metadata: { email: user.email },
				})
			},
		},
		emailVerification: {
			sendOnSignUp: true,
			sendOnSignIn: true,
			autoSignInAfterVerification: false,
			sendVerificationEmail: async ({ user, url, token }, request) => {
				const verifyUrl =
					buildBackendAuthUrl(request, "verify-email", {
						token,
						callbackURL: `${appUrl}/login?verified=true`,
					}) ?? url
				await sendAuthEmail(emailConfig, buildVerificationEmail(user.email, verifyUrl), {
					kind: "email verification",
					url: verifyUrl,
				})
				await recordAuthEvent(db, {
					event: "verification_email.requested",
					userId: user.id,
					request,
					metadata: { email: user.email },
				})
			},
			afterEmailVerification: async (user, request) => {
				await recordAuthEvent(db, {
					event: "email.verified",
					userId: user.id,
					request,
					metadata: { email: user.email },
				})
			},
		},
		socialProviders: {
			google: {
				prompt: "select_account",
				clientId: authEnv.GOOGLE_CLIENT_ID as string,
				clientSecret: authEnv.GOOGLE_CLIENT_SECRET as string,
			},
		},
		trustedOrigins: authEnv.BETTER_AUTH_TRUSTED_ORIGINS?.split(",") ?? [],
		advanced: {
			...(authEnv.BETTER_AUTH_COOKIE_DOMAIN && {
				crossSubDomainCookies: {
					enabled: true,
					domain: authEnv.BETTER_AUTH_COOKIE_DOMAIN,
				},
			}),
		},
		hooks: {
			// Defense-in-depth: reject self-registration that omits consent or
			// requests a non-public role BEFORE the user row is created. The web
			// form validates the same rules; this guards the API directly.
			before: createAuthMiddleware(async ctx => {
				if (ctx.path !== "/sign-up/email") return

				const body = (ctx.body ?? {}) as Record<string, unknown>

				if (body.privacyConsentAccepted !== true) {
					throw new APIError("BAD_REQUEST", {
						message: "You must accept the Privacy Notice to register.",
					})
				}

				const role = body.role
				if (typeof role !== "string" || !PUBLIC_SIGNUP_ROLES.has(role)) {
					throw new APIError("BAD_REQUEST", {
						message: "Please choose a valid account type (Passenger, Driver, or Officer).",
					})
				}
			}),
			// Runs after the sign-up transaction has committed, so the new user row
			// is visible and foreign keys (user_roles) resolve. Assigns the chosen
			// RBAC role, records consent, and writes the audit entry.
			after: createAuthMiddleware(async ctx => {
				if (ctx.path === "/sign-up/email") {
					const returned = ctx.context.returned
					if (returned instanceof APIError) return

					const user = (returned as SignupResponse | undefined)?.user
					if (!user?.id) return

					const body = (ctx.body ?? {}) as Record<string, unknown>
					const role = typeof body.role === "string" ? body.role : undefined

					if (role && PUBLIC_SIGNUP_ROLES.has(role)) {
						await assignSignupRole(db, user.id, role)
					}

					// Record consent timestamp (validated in the before hook).
					try {
						await db
							.update(users)
							.set({ privacyConsentAt: new Date(), updatedAt: new Date() })
							.where(eq(users.id, user.id))
					} catch (error) {
						console.error("[auth] Failed to persist privacy consent timestamp", error)
					}

					await recordAuthEvent(db, {
						event: "signup.created",
						userId: user.id,
						request: ctx.request,
						headers: ctx.headers,
						metadata: { role: role ?? null, email: user.email ?? null },
					})
					return
				}

				if (ctx.path === "/sign-in/email") {
					const returned = ctx.context.returned
					const body = (ctx.body ?? {}) as Record<string, unknown>
					const email = typeof body.email === "string" ? body.email : null

					if (returned instanceof APIError) {
						await recordAuthEvent(db, {
							event: "login.failure",
							userId: null,
							request: ctx.request,
							headers: ctx.headers,
							metadata: { email, code: (returned.body as { code?: string } | undefined)?.code ?? null },
						})
						return
					}

					const user = (returned as SignupResponse | undefined)?.user
					if (user?.id) {
						await recordAuthEvent(db, {
							event: "login.success",
							userId: user.id,
							request: ctx.request,
							headers: ctx.headers,
							metadata: { email: user.email ?? email },
						})
					}
				}
			}),
		},
		plugins: [
			openAPI({
				path: "/reference",
			}),
		],
	})
}

/**
 * Default Better Auth instance.
 * This is the shared instance used across all apps.
 *
 * Lazy initialization to ensure environment variables are loaded before creating the instance.
 */
let _auth: ReturnType<typeof betterAuth> | null = null

/**
 * Clear the cached auth instance. Call this when configuration changes.
 */
export function clearAuthCache(): void {
	_auth = null
}

export function getAuth(): ReturnType<typeof betterAuth> {
	if (!_auth) {
		_auth = createAuth()
	}
	return _auth!
}

/**
 * Inferred Session type from Better Auth.
 * Export this so web app can use the correct types matching backend config.
 */
export type Session = ReturnType<typeof getAuth>["$Infer"]["Session"]
