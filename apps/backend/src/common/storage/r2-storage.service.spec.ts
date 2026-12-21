import { BadRequestException } from "@nestjs/common"

import { MAX_UPLOAD_BYTES, R2StorageService } from "./r2-storage.service"

describe("R2StorageService", () => {
	describe("validation", () => {
		const service = new R2StorageService({})

		it("rejects disallowed MIME types", () => {
			expect(() => service.validateUpload("application/x-msdownload", 1024)).toThrow(
				BadRequestException
			)
		})

		it("rejects files larger than MAX_UPLOAD_BYTES", () => {
			expect(() => service.validateUpload("image/png", MAX_UPLOAD_BYTES + 1)).toThrow(
				BadRequestException
			)
		})

		it("rejects zero or negative file sizes", () => {
			expect(() => service.validateUpload("application/pdf", 0)).toThrow(BadRequestException)
		})

		it("accepts allowed image and PDF uploads within size limits", () => {
			expect(() => service.validateUpload("image/jpeg", 250_000)).not.toThrow()
			expect(() => service.validateUpload("application/pdf", 1_000_000)).not.toThrow()
		})
	})

	describe("dev-stub fallback", () => {
		const service = new R2StorageService({})

		it("returns a dev-stub upload URL when R2 credentials are omitted", () => {
			const res = service.createPresignedUploadUrl({
				folder: "toda-docs",
				filename: "../Barangay Permit (2026).pdf",
				contentType: "application/pdf",
				sizeBytes: 120_000,
			})

			expect(res.mode).toBe("dev-stub")
			expect(res.method).toBe("PUT")
			expect(res.fileKey).toMatch(/^toda-docs\/\d{4}-\d{2}-\d{2}\/.+-Barangay_Permit_2026_.pdf$/)
			expect(res.uploadUrl).toContain(res.fileKey)
		})

		it("rejects path traversal on download key", () => {
			expect(() => service.createPresignedDownloadUrl("../secret.txt")).toThrow(BadRequestException)
		})
	})

	describe("Cloudflare R2 SigV4 signing", () => {
		const service = new R2StorageService({
			accountId: "acc123",
			accessKeyId: "AKIAEXAMPLE",
			secretAccessKey: "secret-key-example",
			bucketName: "etoda-pilot",
		})

		it("generates a SigV4 presigned PUT upload URL", () => {
			const res = service.createPresignedUploadUrl({
				folder: "payment-proofs",
				filename: "gcash-receipt.png",
				contentType: "image/png",
				sizeBytes: 512_000,
				expiresInSec: 600,
			})

			expect(res.mode).toBe("r2")
			const url = new URL(res.uploadUrl)
			expect(url.hostname).toBe("acc123.r2.cloudflarestorage.com")
			expect(url.pathname).toContain("/etoda-pilot/payment-proofs/")
			expect(url.searchParams.get("X-Amz-Algorithm")).toBe("AWS4-HMAC-SHA256")
			expect(url.searchParams.get("X-Amz-Expires")).toBe("600")
			expect(url.searchParams.get("X-Amz-Signature")).toMatch(/^[a-f0-9]{64}$/)
		})

		it("generates a SigV4 presigned GET download URL", () => {
			const res = service.createPresignedDownloadUrl(
				"toda-docs/2026-12-21/doc.pdf",
				180
			)

			expect(res.mode).toBe("r2")
			const url = new URL(res.downloadUrl)
			expect(url.hostname).toBe("acc123.r2.cloudflarestorage.com")
			expect(url.pathname).toBe("/etoda-pilot/toda-docs/2026-12-21/doc.pdf")
			expect(url.searchParams.get("X-Amz-Signature")).toMatch(/^[a-f0-9]{64}$/)
		})
	})
})
