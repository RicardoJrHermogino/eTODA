"use client"

import * as React from "react"
import { ViewIcon, ViewOffIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

import { Button } from "@/core/components/ui/button"
import { Input } from "@/core/components/ui/input"
import { cn } from "@/core/lib/utils"

interface PasswordInputProps extends React.ComponentProps<typeof Input> {}

export function PasswordInput({ className, ...props }: PasswordInputProps) {
	const [showPassword, setShowPassword] = React.useState(false)

	return (
		<div className={cn("relative", className)}>
			<Input {...props} type={showPassword ? "text" : "password"} className="pr-9" />
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				onClick={() => setShowPassword(!showPassword)}
				aria-label={showPassword ? "Hide password" : "Show password"}
				className="text-secondary-foreground absolute top-1/2 right-1 -translate-y-1/2 shadow-none hover:bg-transparent!"
				tabIndex={-1}
			>
				<HugeiconsIcon icon={showPassword ? ViewOffIcon : ViewIcon} strokeWidth={2} />
			</Button>
		</div>
	)
}
