import { Suspense } from "react"

import { ResetPasswordForm } from "@/features/auth/reset-password/components/reset-password-form"

export default function ResetPasswordPage() {
	return (
		<section className="flex flex-1 flex-col items-center justify-center">
			<Suspense fallback={null}>
				<ResetPasswordForm className="w-full" />
			</Suspense>
		</section>
	)
}
