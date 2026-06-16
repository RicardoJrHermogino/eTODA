"use client"

import { useRouter } from "next/navigation"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { authClient } from "@/services/better-auth/auth-client"
import { sessionKeys } from "@/features/auth/api/session.hooks"

import type { Register } from "./register.schema"

type SignUpEmailArgs = Parameters<typeof authClient.signUp.email>[0]

/**
 * Registers a new user.
 *
 * Email verification is required, so a successful sign-up does NOT create a
 * session. Instead the user is routed to a "check your email" screen until they
 * verify. The selected role + privacy consent travel in the request body and are
 * processed by the backend sign-up hooks.
 */
export function useRegisterMutation() {
	const router = useRouter()
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: async (data: Register) => {
			const result = await authClient.signUp.email({
				name: data.name,
				email: data.email,
				password: data.password,
				contactNumber: data.contactNumber,
				role: data.role,
				privacyConsentAccepted: data.privacyConsentAccepted,
			} as SignUpEmailArgs)

			if (result.error) {
				throw new Error(result.error.message || "Failed to sign up")
			}
			return result
		},
		onSuccess: (_result, variables) => {
			queryClient.invalidateQueries({ queryKey: sessionKeys.all })
			router.push(`/verify-email?email=${encodeURIComponent(variables.email)}`)
		},
	})
}
