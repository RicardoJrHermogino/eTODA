"use client"

import { useMutation } from "@tanstack/react-query"

import { getAppUrl } from "@/core/lib/utils"
import { authClient } from "@/services/better-auth/auth-client"

/**
 * Re-sends the email-verification message for a given address.
 *
 * Used by the "check your email" pending screen so a user can request a fresh
 * link if the first one expired or never arrived.
 */
export function useResendVerificationMutation() {
	return useMutation({
		mutationFn: async (email: string) => {
			const result = await authClient.sendVerificationEmail({
				email,
				callbackURL: `${getAppUrl()}/login?verified=true`,
			})
			if (result.error) {
				throw new Error(result.error.message || "Failed to resend verification email")
			}
			return result
		},
	})
}
