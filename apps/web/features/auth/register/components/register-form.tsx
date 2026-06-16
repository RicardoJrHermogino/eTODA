"use client"

import Image from "next/image"
import Link from "next/link"
import { useForm } from "@tanstack/react-form"

import { Button, buttonVariants } from "@/core/components/ui/button"
import { Card, CardContent } from "@/core/components/ui/card"
import { Checkbox } from "@/core/components/ui/checkbox"
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldSeparator,
} from "@/core/components/ui/field"
import { Input } from "@/core/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/core/components/ui/radio-group"
import { cn } from "@/core/lib/utils"
import { PasswordInput } from "@/features/auth/components/password-input"
import { SocialLoginButtons } from "@/features/auth/components/social-login-buttons"

import { useRegisterMutation } from "../api/register.hooks"
import { RegisterSchema, SIGNUP_ROLE_DESCRIPTIONS, SIGNUP_ROLES } from "../api/register.schema"

export function RegisterForm({ className, ...props }: React.ComponentProps<"div">) {
	const { mutateAsync: register, isPending, isError, error } = useRegisterMutation()

	const form = useForm({
		defaultValues: {
			name: "",
			email: "",
			password: "",
			contactNumber: "",
			role: "" as (typeof SIGNUP_ROLES)[number] | "",
			privacyConsentAccepted: false,
		},
		validators: {
			onSubmit: RegisterSchema,
		},
		onSubmit: async ({ value }) => {
			await register(value as Parameters<typeof register>[0])
		},
	})

	return (
		<div className={cn("flex flex-col gap-6", className)} {...props}>
			<Card className="overflow-hidden p-0">
				<CardContent className="grid p-0 md:grid-cols-2">
					<form
						className="p-6 md:p-8"
						onSubmit={e => {
							e.preventDefault()
							form.handleSubmit()
						}}
					>
						<FieldGroup>
							<div className="flex flex-col items-center gap-2 text-center">
								<h1 className="text-2xl font-bold">Create your eTODA account</h1>
								<p className="text-muted-foreground text-balance">
									Register as a passenger, driver, or TODA officer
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
								name="name"
								children={field => {
									const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid
									return (
										<Field data-invalid={isInvalid}>
											<FieldLabel htmlFor={field.name}>Full name</FieldLabel>
											<Input
												id={field.name}
												name={field.name}
												type="text"
												value={field.state.value || ""}
												onBlur={field.handleBlur}
												onChange={e => field.handleChange(e.target.value)}
												aria-invalid={isInvalid}
												placeholder="Juan Dela Cruz"
												autoComplete="name"
												disabled={isPending}
											/>
											{isInvalid && <FieldError errors={field.state.meta.errors} />}
										</Field>
									)
								}}
							/>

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

							<form.Field
								name="contactNumber"
								children={field => {
									const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid
									return (
										<Field data-invalid={isInvalid}>
											<FieldLabel htmlFor={field.name}>Contact number</FieldLabel>
											<Input
												id={field.name}
												name={field.name}
												type="tel"
												value={field.state.value}
												onBlur={field.handleBlur}
												onChange={e => field.handleChange(e.target.value)}
												aria-invalid={isInvalid}
												placeholder="+63 917 123 4567"
												autoComplete="tel"
												disabled={isPending}
											/>
											{isInvalid && <FieldError errors={field.state.meta.errors} />}
										</Field>
									)
								}}
							/>

							<form.Field
								name="password"
								children={field => {
									const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid
									return (
										<Field data-invalid={isInvalid}>
											<FieldLabel htmlFor={field.name}>Password</FieldLabel>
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
								name="role"
								children={field => {
									const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid
									return (
										<Field data-invalid={isInvalid}>
											<FieldLabel htmlFor={field.name}>I am registering as</FieldLabel>
											<RadioGroup
												name={field.name}
												value={field.state.value}
												onValueChange={value =>
													field.handleChange(value as (typeof SIGNUP_ROLES)[number])
												}
												aria-invalid={isInvalid}
												disabled={isPending}
											>
												{SIGNUP_ROLES.map(role => (
													<FieldLabel
														key={role}
														htmlFor={`role-${role}`}
														className="hover:bg-accent/50 has-data-checked:border-primary flex items-start gap-3 rounded-lg border p-3 font-normal"
													>
														<RadioGroupItem id={`role-${role}`} value={role} className="mt-0.5" />
														<span className="grid gap-0.5">
															<span className="text-sm font-medium">{role}</span>
															<span className="text-muted-foreground text-xs">
																{SIGNUP_ROLE_DESCRIPTIONS[role]}
															</span>
														</span>
													</FieldLabel>
												))}
											</RadioGroup>
											{isInvalid && <FieldError errors={field.state.meta.errors} />}
										</Field>
									)
								}}
							/>

							<form.Field
								name="privacyConsentAccepted"
								children={field => {
									const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid
									return (
										<Field data-invalid={isInvalid} orientation="horizontal">
											<Checkbox
												id={field.name}
												name={field.name}
												checked={field.state.value}
												onCheckedChange={checked => field.handleChange(checked === true)}
												onBlur={field.handleBlur}
												aria-invalid={isInvalid}
												disabled={isPending}
											/>
											<div className="grid gap-1">
												<FieldLabel htmlFor={field.name} className="font-normal">
													I have read and accept the{" "}
													<Link
														href="#"
														className={cn(
															buttonVariants({ variant: "link" }),
															"h-auto px-0 align-baseline"
														)}
													>
														Privacy Notice
													</Link>{" "}
													(RA 10173).
												</FieldLabel>
												{isInvalid && <FieldError errors={field.state.meta.errors} />}
											</div>
										</Field>
									)
								}}
							/>

							<Field>
								<Button type="submit" disabled={isPending} className="w-full hover:cursor-pointer">
									{isPending ? "Creating account..." : "Create account"}
								</Button>
							</Field>

							<FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
								Or continue with
							</FieldSeparator>

							<SocialLoginButtons action="signup" />

							<FieldDescription className="text-center">
								Already have an account?{" "}
								<Link
									className={cn(
										buttonVariants({ variant: "link" }),
										"text-muted-foreground h-auto px-0"
									)}
									href="/login"
								>
									Sign in
								</Link>
							</FieldDescription>
						</FieldGroup>
					</form>
					<div className="bg-muted relative hidden md:block">
						<Image
							src="/placeholder.svg"
							alt="Image"
							fill
							className="absolute inset-0 h-full w-full object-cover dark:brightness-[0.2] dark:grayscale"
						/>
					</div>
				</CardContent>
			</Card>
		</div>
	)
}
