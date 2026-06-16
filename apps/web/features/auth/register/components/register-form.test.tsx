import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { RegisterForm } from "./register-form"

const mutateAsync = vi.fn()

vi.mock("../api/register.hooks", () => ({
	useRegisterMutation: () => ({
		mutateAsync,
		isPending: false,
		isError: false,
		error: null,
	}),
}))

// Social login buttons reach for the auth client / env; stub them out so the
// form renders in isolation.
vi.mock("@/features/auth/components/social-login-buttons", () => ({
	SocialLoginButtons: () => null,
}))

describe("RegisterForm", () => {
	it("renders the contact number, role options, and privacy consent fields", () => {
		render(<RegisterForm />)

		expect(screen.getByLabelText(/full name/i)).toBeInTheDocument()
		expect(screen.getByLabelText(/contact number/i)).toBeInTheDocument()

		// Role options (public self-registration roles only).
		expect(screen.getByText("Passenger")).toBeInTheDocument()
		expect(screen.getByText("Driver")).toBeInTheDocument()
		expect(screen.getByText("Officer")).toBeInTheDocument()
		expect(screen.queryByText("Admin")).not.toBeInTheDocument()

		// Privacy consent checkbox.
		expect(screen.getByText(/Privacy Notice/i)).toBeInTheDocument()
	})

	it("blocks submission and surfaces the privacy consent error when unchecked", async () => {
		const user = userEvent.setup()
		render(<RegisterForm />)

		await user.click(screen.getByRole("button", { name: /create account/i }))

		expect(
			await screen.findByText(/You must accept the Privacy Notice to continue/i)
		).toBeInTheDocument()
		expect(mutateAsync).not.toHaveBeenCalled()
	})
})
