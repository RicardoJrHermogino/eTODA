import { HttpException, Logger, Module } from "@nestjs/common"
import { ORPCModule } from "@orpc/nest"
import { onError, ORPCError } from "@orpc/server"
import { type Request, type Response } from "express"

import { mapHttpException } from "./http-exception.mapper"

declare module "@orpc/nest" {
	interface ORPCGlobalContext {
		request: Request
		response: Response
	}
}

const logger = new Logger("ORPC")

@Module({
	imports: [
		ORPCModule.forRootAsync({
			useFactory: () => ({
				interceptors: [
					onError(error => {
						if (error instanceof HttpException) {
							const { code, ...options } = mapHttpException(error)
							throw new ORPCError(code, { ...options, cause: error })
						}
						if (!(error instanceof ORPCError)) {
							logger.error(error instanceof Error ? (error.stack ?? error.message) : String(error))
						}
					}),
				],
				context: (clientContext: object) => {
					const ctx = clientContext as { req: Request; res: Response }
					return {
						request: ctx.req,
						response: ctx.res,
					}
				},
			}),
		}),
	],
})
export class ORPCCommonModule {}
