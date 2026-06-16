import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/core/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
	return (
		<InputPrimitive
			type={type}
			data-slot="input"
			className={cn(
				"border-input focus-visible:border-ring aria-invalid:ring-destructive/20 aria-invalid:border-destructive disabled:bg-muted file:text-foreground placeholder:text-muted-foreground bg-muted text-foreground h-10 w-full min-w-0 rounded-[12px] border px-[13px] py-2.5 text-[13px] transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium focus-visible:ring-0 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:ring-[3px]",
				className
			)}
			{...props}
		/>
	)
}

export { Input }
