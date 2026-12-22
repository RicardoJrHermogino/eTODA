import { SetMetadata } from "@nestjs/common"

export const REQUIRE_APPROVED_DRIVER_KEY = "requireApprovedDriver"

/**
 * Route/controller decorator requiring the authenticated user to hold an
 * `approved` driver profile before accessing queue or trip mutations.
 */
export const RequireApprovedDriver = () => SetMetadata(REQUIRE_APPROVED_DRIVER_KEY, true)
