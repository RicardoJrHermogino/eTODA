"use client"

import Link from "next/link"
import { useForm } from "@tanstack/react-form"

import { Button, buttonVariants } from "@/core/components/ui/button"
import { Card, CardContent } from "@/core/components/ui/card"
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/core/components/ui/field"
import { Input } from "@/core/components/ui/input"
import { cn } from "@/core/lib/utils"

import { useForgotPasswordMutation } from "../api/forgot-password.hooks"
import { ForgotPasswordSchema } from "../api/forgot-password.schema"

export function ForgotPasswordForm({ className, ...props }: React.ComponentProps<"div">) {
	const {
		mutateAsync: requestReset,
		isPending,
		isError,
		isSuccess,
		error,
	} = useForgotPasswordMutation()

	const form = useForm({
		defaultValues: { email: "" },
		validators: { onSubmit: ForgotPasswordSchema },
		onSubmit: async ({ value }) => {
			await requestReset(value)
		},
	})

	return (
		<div className={cn("mx-auto flex w-full max-w-md flex-col gap-6", className)} {...props}>
			<Card>
				<CardContent className="p-6 md:p-8">
					<form
						onSubmit={e => {
							e.preventDefault()
							form.handleSubmit()
						}}
					>
						<FieldGroup>
							<div className="flex flex-col items-center gap-2 text-center">
								<h1 className="text-2xl font-bold">Forgot your password?</h1>
								<p className="text-muted-foreground text-balance">
									Enter your email and we&apos;ll send you a reset link
								</p>
							</div>

							{isSuccess ? (
								<div
									role="status"
									className="rounded-lg bg-emerald-500/10 p-3 text-center text-sm text-emerald-700 dark:text-emerald-400"
								>
									If an account exists for that email, a password reset link has been sent. Please
									check your inbox.
								</div>
							) : (
								<>
									{isError && (
										<div
											role="alert"
											className="bg-destructive/10 text-destructive dark:bg-destructive/20 rounded-lg p-3 text-sm"
										>
											{error instanceof Error ? error.message : "An unexpected error occurred"}
										</div>
									)}

									<form.Field
										name="email"
										children={field => {
											const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid
											return (
												<Field data-invalid={isInvalid}>
													<FieldLabel htmlFor={field.name}>Email</FieldLabel>
													<Input
														id={field.name}
														name={field.name}
														type="email"
														value={field.state.value}
														onBlur={field.handleBlur}
														onChange={e => field.handleChange(e.target.value)}
														aria-invalid={isInvalid}
														placeholder="m@example.com"
														autoComplete="email"
														disabled={isPending}
													/>
													{isInvalid && <FieldError errors={field.state.meta.errors} />}
												</Field>
											)
										}}
									/>

									<Field>
										<Button
											type="submit"
											disabled={isPending}
											className="w-full hover:cursor-pointer"
										>
											{isPending ? "Sending..." : "Send reset link"}
										</Button>
									</Field>
								</>
							)}

							<FieldDescription className="text-center">
								Remembered it?{" "}
								<Link
									className={cn(buttonVariants({ variant: "link" }), "h-auto px-0")}
									href="/login"
								>
									Back to sign in
								</Link>
							</FieldDescription>
						</FieldGroup>
					</form>
				</CardContent>
			</Card>
		</div>
	)
}
