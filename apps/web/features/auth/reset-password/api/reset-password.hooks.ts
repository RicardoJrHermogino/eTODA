"use client"

import { useRouter } from "next/navigation"
import { useMutation } from "@tanstack/react-query"

import { authClient } from "@/services/better-auth/auth-client"

interface ResetPasswordArgs {
	newPassword: string
	token: string
}

/**
 * Completes a password reset using the one-time token from the reset link.
 * On success the user is sent to the login page with a confirmation banner.
 */
export function useResetPasswordMutation() {
	const router = useRouter()

	return useMutation({
		mutationFn: async ({ newPassword, token }: ResetPasswordArgs) => {
			const result = await authClient.resetPassword({ newPassword, token })
			if (result.error) {
				throw new Error(result.error.message || "Failed to reset password")
			}
			return result
		},
		onSuccess: () => {
			router.push("/login?reset=true")
		},
	})
}
