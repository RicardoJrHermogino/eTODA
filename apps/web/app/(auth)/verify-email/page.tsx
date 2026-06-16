import { Suspense } from "react"

import { VerifyEmailPending } from "@/features/auth/verify-email/components/verify-email-pending"

export default function VerifyEmailPage() {
	return (
		<section className="flex flex-1 flex-col items-center justify-center">
			<Suspense fallback={null}>
				<VerifyEmailPending className="w-full" />
			</Suspense>
		</section>
	)
}
