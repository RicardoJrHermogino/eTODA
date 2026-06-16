"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"

import { Button, buttonVariants } from "@/core/components/ui/button"
import { Card, CardContent } from "@/core/components/ui/card"
import { FieldDescription } from "@/core/components/ui/field"
import { cn } from "@/core/lib/utils"

import { useResendVerificationMutation } from "../api/verify-email.hooks"

export function VerifyEmailPending({ className, ...props }: React.ComponentProps<"div">) {
	const searchParams = useSearchParams()
	const email = searchParams.get("email") ?? ""

	const { mutate: resend, isPending, isSuccess, isError, error } = useResendVerificationMutation()

	return (
		<div className={cn("mx-auto flex w-full max-w-md flex-col gap-6", className)} {...props}>
			<Card>
				<CardContent className="flex flex-col gap-6 p-6 md:p-8">
					<div className="flex flex-col items-center gap-2 text-center">
						<h1 className="text-2xl font-bold">Check your email</h1>
						<p className="text-muted-foreground text-balance">
							We sent a verification link{email ? " to " : ""}
							{email && <span className="text-foreground font-medium">{email}</span>}. Click the
							link to activate your account, then sign in.
						</p>
					</div>

					<FieldDescription className="text-center">
						You must verify your email before you can access your dashboard. The link expires after a
						short time.
					</FieldDescription>

					{isSuccess && (
						<div
							role="status"
							className="rounded-lg bg-emerald-500/10 p-3 text-center text-sm text-emerald-700 dark:text-emerald-400"
						>
							A new verification email is on its way.
						</div>
					)}

					{isError && (
						<div
							role="alert"
							className="bg-destructive/10 text-destructive dark:bg-destructive/20 rounded-lg p-3 text-center text-sm"
						>
							{error instanceof Error ? error.message : "Failed to resend verification email"}
						</div>
					)}

					<Button
						type="button"
						onClick={() => email && resend(email)}
						disabled={isPending || !email}
						className="w-full hover:cursor-pointer"
					>
						{isPending ? "Sending..." : "Resend verification email"}
					</Button>

					<FieldDescription className="text-center">
						Already verified?{" "}
						<Link
							className={cn(buttonVariants({ variant: "link" }), "h-auto px-0")}
							href="/login"
						>
							Sign in
						</Link>
					</FieldDescription>
				</CardContent>
			</Card>
		</div>
	)
}
