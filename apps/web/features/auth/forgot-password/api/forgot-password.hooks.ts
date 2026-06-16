"use client"

import { useMutation } from "@tanstack/react-query"

import { getAppUrl } from "@/core/lib/utils"
import { authClient } from "@/services/better-auth/auth-client"

import type { ForgotPassword } from "./forgot-password.schema"

/**
 * Requests a password-reset email. The backend `sendResetPassword` handler
 * delivers (or, in dev, logs) a link that returns the user to `/reset-password`
 * with a one-time token.
 */
export function useForgotPasswordMutation() {
	return useMutation({
		mutationFn: async (data: ForgotPassword) => {
			const result = await authClient.requestPasswordReset({
				email: data.email,
				redirectTo: `${getAppUrl()}/reset-password`,
			})
			if (result.error) {
				throw new Error(result.error.message || "Failed to send reset email")
			}
			return result
		},
	})
}
