"use client"

import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/core/lib/utils"

const buttonVariants = cva(
	"focus-visible:border-ring aria-invalid:ring-destructive/20 aria-invalid:border-destructive group/button focus-visible:ring-ring/20 inline-flex shrink-0 items-center justify-center rounded-[13px] border border-transparent bg-clip-padding text-[13px] font-semibold whitespace-nowrap transition-all outline-none select-none hover:cursor-pointer focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50 aria-invalid:ring-[3px] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
	{
		variants: {
			variant: {
				default:
					"bg-primary text-primary-foreground [a]:hover:bg-primary/90 shadow-[var(--shadow-etoda-button)]",
				action:
					"bg-accent text-accent-foreground [a]:hover:bg-accent/90 shadow-[var(--shadow-etoda-blue-button)]",
				outline:
					"border-input bg-card text-secondary-foreground hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground",
				secondary:
					"border-input bg-secondary text-secondary-foreground hover:bg-card aria-expanded:bg-secondary aria-expanded:text-secondary-foreground border",
				ghost:
					"text-secondary-foreground hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground",
				destructive:
					"bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20",
				link: "text-foreground h-auto rounded-none underline-offset-4 shadow-none hover:underline",
			},
			size: {
				"default":
					"h-10 gap-1.5 px-3 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
				"xs": "h-7 gap-1 rounded-[10px] px-2 text-[11px] in-data-[slot=button-group]:rounded-[10px] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
				"sm": "h-8 gap-1 rounded-[12px] px-2.5 text-xs in-data-[slot=button-group]:rounded-[12px] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
				"lg": "h-12 gap-1.5 px-4 has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4",
				"icon": "size-[34px] rounded-[11px]",
				"icon-xs":
					"size-7 rounded-[10px] in-data-[slot=button-group]:rounded-[10px] [&_svg:not([class*='size-'])]:size-3",
				"icon-sm": "size-8 rounded-[11px] in-data-[slot=button-group]:rounded-[11px]",
				"icon-lg": "size-10 rounded-[13px]",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	}
)

type ButtonVariants = VariantProps<typeof buttonVariants>

type ButtonProps = React.ComponentProps<typeof ButtonPrimitive> & ButtonVariants

function Button({ className, variant = "default", size = "default", ...props }: ButtonProps) {
	return (
		<ButtonPrimitive
			data-slot="button"
			className={cn(buttonVariants({ variant, size }), className)}
			{...props}
		/>
	)
}

export { Button, buttonVariants, type ButtonVariants, type ButtonProps }
