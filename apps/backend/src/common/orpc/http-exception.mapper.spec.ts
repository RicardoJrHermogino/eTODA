import { BadRequestException, NotFoundException } from "@nestjs/common"

import { mapHttpException } from "./http-exception.mapper"

describe("mapHttpException", () => {
	it("keeps the HTTP status and maps a standard code", () => {
		expect(mapHttpException(new NotFoundException("TODA #9 not found"))).toEqual({
			code: "NOT_FOUND",
			status: 404,
			message: "TODA #9 not found",
			data: undefined,
		})
	})

	it("preserves domain codes and details", () => {
		const error = mapHttpException(
			new BadRequestException({
				code: "OUTSIDE_GEOFENCE",
				message: "Too far",
				distanceMeters: 250,
			})
		)
		expect(error.status).toBe(400)
		expect(error.code).toBe("OUTSIDE_GEOFENCE")
		expect(error.data).toEqual({ distanceMeters: 250 })
	})
})
