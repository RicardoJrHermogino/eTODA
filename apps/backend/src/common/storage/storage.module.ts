import { Global, Module } from "@nestjs/common"

import { env } from "@/config/env.config"

import { R2StorageService } from "./r2-storage.service"

@Global()
@Module({
	providers: [
		{
			provide: R2StorageService,
			useFactory: () =>
				new R2StorageService({
					accountId: env.R2_ACCOUNT_ID,
					accessKeyId: env.R2_ACCESS_KEY_ID,
					secretAccessKey: env.R2_SECRET_ACCESS_KEY,
					bucketName: env.R2_BUCKET_NAME,
					publicUrl: env.R2_PUBLIC_URL,
					port: env.PORT,
				}),
		},
	],
	exports: [R2StorageService],
})
export class StorageModule {}
