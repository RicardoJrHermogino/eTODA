"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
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
import { cn } from "@/core/lib/utils"
import { PasswordInput } from "@/features/auth/components/password-input"

import { useResetPasswordMutation } from "../api/reset-password.hooks"
import { ResetPasswordSchema } from "../api/reset-password.schema"

export function ResetPasswordForm({ className, ...props }: React.ComponentProps<"div">) {
	const searchParams = useSearchParams()
	const token = searchParams.get("token") ?? ""
	const tokenError = searchParams.get("error")

	const { mutateAsync: resetPassword, isPending, isError, error } = useResetPasswordMutation()

	const form = useForm({
		defaultValues: { password: "", confirmPassword: "" },
		validators: { onSubmit: ResetPasswordSchema },
		onSubmit: async ({ value }) => {
			await resetPassword({ newPassword: value.password, token })
		},
	})

	const isLinkInvalid = !token || Boolean(tokenError)

	return (
		<div className={cn("mx-auto flex w-full max-w-md flex-col gap-6", className)} {...props}>
			<Card>
				<CardContent className="p-6 md:p-8">
					{isLinkInvalid ? (
						<FieldGroup>
							<div className="flex flex-col items-center gap-2 text-center">
								<h1 className="text-2xl font-bold">Reset link invalid</h1>
								<p className="text-muted-foreground text-balance">
									This password reset link is invalid or has expired. Please request a new one.
								</p>
							</div>
							<Link
								href="/forgot-password"
								className={cn(buttonVariants({ variant: "default" }), "w-full")}
							>
								Request a new link
							</Link>
						</FieldGroup>
					) : (
						<form
							onSubmit={e => {
								e.preventDefault()
								form.handleSubmit()
							}}
						>
							<FieldGroup>
								<div className="flex flex-col items-center gap-2 text-center">
									<h1 className="text-2xl font-bold">Set a new password</h1>
									<p className="text-muted-foreground text-balance">
										Choose a new password for your account
									</p>
								</div>

								{isError && (
									<div
										role="alert"
										className="bg-destructive/10 text-destructive dark:bg-destructive/20 rounded-lg p-3 text-sm"
									>
										{error instanceof Error ? error.message : "An unexpected error occurred"}
									</div>
								)}

								<form.Field
									name="password"
									children={field => {
										const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid
										return (
											<Field data-invalid={isInvalid}>
												<FieldLabel htmlFor={field.name}>New password</FieldLabel>
												<PasswordInput
													id={field.name}
													name={field.name}
													value={field.state.value}
													onBlur={field.handleBlur}
													onChange={e => field.handleChange(e.target.value)}
													aria-invalid={isInvalid}
													autoComplete="new-password"
													disabled={isPending}
												/>
												{isInvalid && <FieldError errors={field.state.meta.errors} />}
											</Field>
										)
									}}
								/>

								<form.Field
									name="confirmPassword"
									children={field => {
										const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid
										return (
											<Field data-invalid={isInvalid}>
												<FieldLabel htmlFor={field.name}>Confirm new password</FieldLabel>
												<PasswordInput
													id={field.name}
													name={field.name}
													value={field.state.value}
													onBlur={field.handleBlur}
													onChange={e => field.handleChange(e.target.value)}
													aria-invalid={isInvalid}
													autoComplete="new-password"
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
										{isPending ? "Updating..." : "Update password"}
									</Button>
								</Field>

								<FieldDescription className="text-center">
									Back to{" "}
									<Link
										className={cn(buttonVariants({ variant: "link" }), "h-auto px-0")}
										href="/login"
									>
										sign in
									</Link>
								</FieldDescription>
							</FieldGroup>
						</form>
					)}
				</CardContent>
			</Card>
		</div>
	)
}
