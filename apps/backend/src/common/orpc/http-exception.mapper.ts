import type { HttpException } from "@nestjs/common"

const STATUS_CODES: Record<number, string> = {
	400: "BAD_REQUEST",
	401: "UNAUTHORIZED",
	403: "FORBIDDEN",
	404: "NOT_FOUND",
	409: "CONFLICT",
	422: "UNPROCESSABLE_CONTENT",
	429: "TOO_MANY_REQUESTS",
	503: "SERVICE_UNAVAILABLE",
}

export interface MappedHttpError {
	code: string
	status: number
	message: string
	data: Record<string, unknown> | undefined
}

/**
 * oRPC turns any non-ORPCError into a 500, so NestJS HttpExceptions thrown by
 * services must be translated to keep their status and domain error code.
 */
export function mapHttpException(error: HttpException): MappedHttpError {
	const status = error.getStatus()
	const response = error.getResponse()
	const body =
		typeof response === "object" && response !== null ? (response as Record<string, unknown>) : {}

	const { message, statusCode: _statusCode, error: _error, code, ...details } = body
	const text = Array.isArray(message)
		? message.join(", ")
		: typeof message === "string"
			? message
			: error.message

	return {
		code: typeof code === "string" ? code : (STATUS_CODES[status] ?? "ERROR"),
		status,
		message: text,
		data: Object.keys(details).length > 0 ? details : undefined,
	}
}
