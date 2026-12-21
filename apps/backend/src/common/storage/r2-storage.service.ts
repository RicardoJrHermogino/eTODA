import { createHash, createHmac, randomUUID } from "node:crypto"
import { BadRequestException, Injectable, Logger } from "@nestjs/common"

export const ALLOWED_UPLOAD_MIME_TYPES = [
	"image/jpeg",
	"image/png",
	"image/webp",
	"application/pdf",
] as const

export type AllowedUploadMimeType = (typeof ALLOWED_UPLOAD_MIME_TYPES)[number]

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 // 5 MB

export type StorageFolder = "toda-docs" | "payment-proofs"

export interface R2StorageConfig {
	accountId?: string
	accessKeyId?: string
	secretAccessKey?: string
	bucketName?: string
	publicUrl?: string
	port?: number
}

export interface CreatePresignedUploadInput {
	folder: StorageFolder
	filename: string
	contentType: string
	sizeBytes: number
	expiresInSec?: number
}

export interface PresignedUploadResult {
	fileKey: string
	uploadUrl: string
	method: "PUT"
	expiresInSec: number
	mode: "r2" | "dev-stub"
}

export interface PresignedDownloadResult {
	fileKey: string
	downloadUrl: string
	expiresInSec: number
	mode: "r2" | "public" | "dev-stub"
}

function sha256Hex(value: string): string {
	return createHash("sha256").update(value, "utf8").digest("hex")
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
	return createHmac("sha256", key).update(data, "utf8").digest()
}

function encodeRfc3986(segment: string): string {
	return encodeURIComponent(segment).replace(
		/[!'()*]/g,
		char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
	)
}

function sanitizeFilename(filename: string): string {
	const trimmed = filename.trim()
	const base = trimmed.split(/[/\\]/).pop() ?? "file"
	const sanitized = base.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_{2,}/g, "_")
	return sanitized.length > 0 ? sanitized.slice(0, 120) : "file"
}

@Injectable()
export class R2StorageService {
	private readonly logger = new Logger(R2StorageService.name)
	private readonly config: R2StorageConfig

	constructor(config: R2StorageConfig = {}) {
		this.config = config
	}

	isConfigured(): boolean {
		return Boolean(
			this.config.accountId &&
				this.config.accessKeyId &&
				this.config.secretAccessKey &&
				this.config.bucketName
		)
	}

	validateUpload(contentType: string, sizeBytes: number): void {
		const normalizedType = contentType.trim().toLowerCase()
		if (
			!(ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(normalizedType)
		) {
			throw new BadRequestException(
				`Unsupported file type "${contentType}". Allowed types: ${ALLOWED_UPLOAD_MIME_TYPES.join(", ")}`
			)
		}

		if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
			throw new BadRequestException("File size must be greater than 0 bytes")
		}

		if (sizeBytes > MAX_UPLOAD_BYTES) {
			throw new BadRequestException(
				`File exceeds maximum allowed size of ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB`
			)
		}
	}

	buildObjectKey(folder: StorageFolder, filename: string): string {
		const safeName = sanitizeFilename(filename)
		const datePrefix = new Date().toISOString().slice(0, 10)
		return `${folder}/${datePrefix}/${randomUUID()}-${safeName}`
	}

	createPresignedUploadUrl(
		input: CreatePresignedUploadInput
	): PresignedUploadResult {
		this.validateUpload(input.contentType, input.sizeBytes)

		const expiresInSec = Math.min(Math.max(input.expiresInSec ?? 300, 60), 3600)
		const fileKey = this.buildObjectKey(input.folder, input.filename)

		if (!this.isConfigured()) {
			this.logger.warn(
				`R2 credentials not configured; returning local dev-stub upload URL for ${fileKey}`
			)
			return {
				fileKey,
				uploadUrl: `http://localhost:${this.config.port ?? 3000}/dev-storage/upload/${fileKey}`,
				method: "PUT",
				expiresInSec,
				mode: "dev-stub",
			}
		}

		const uploadUrl = this.signR2Url("PUT", fileKey, expiresInSec)
		return {
			fileKey,
			uploadUrl,
			method: "PUT",
			expiresInSec,
			mode: "r2",
		}
	}

	createPresignedDownloadUrl(
		fileKey: string,
		expiresInSec = 300
	): PresignedDownloadResult {
		const cleanKey = fileKey.replace(/^\/+/, "")
		if (!cleanKey || cleanKey.includes("..")) {
			throw new BadRequestException("Invalid file key")
		}

		const boundedExpiry = Math.min(Math.max(expiresInSec, 60), 3600)

		if (this.config.publicUrl) {
			const base = this.config.publicUrl.replace(/\/+$/, "")
			return {
				fileKey: cleanKey,
				downloadUrl: `${base}/${cleanKey}`,
				expiresInSec: boundedExpiry,
				mode: "public",
			}
		}

		if (!this.isConfigured()) {
			return {
				fileKey: cleanKey,
				downloadUrl: `http://localhost:${this.config.port ?? 3000}/dev-storage/download/${cleanKey}`,
				expiresInSec: boundedExpiry,
				mode: "dev-stub",
			}
		}

		return {
			fileKey: cleanKey,
			downloadUrl: this.signR2Url("GET", cleanKey, boundedExpiry),
			expiresInSec: boundedExpiry,
			mode: "r2",
		}
	}

	/**
	 * Generates an AWS Signature Version 4 (SigV4) presigned URL compatible with
	 * Cloudflare R2 S3 endpoints without external SDK runtime overhead.
	 */
	private signR2Url(
		method: "GET" | "PUT",
		fileKey: string,
		expiresInSec: number,
		now: Date = new Date()
	): string {
		const accountId = this.config.accountId!
		const accessKeyId = this.config.accessKeyId!
		const secretAccessKey = this.config.secretAccessKey!
		const bucketName = this.config.bucketName!

		const host = `${accountId}.r2.cloudflarestorage.com`
		const region = "auto"
		const service = "s3"

		const amzDate = now
			.toISOString()
			.replace(/[:-]|\.\d{3}/g, "")
			.slice(0, 16)
			.concat("Z")
			.replace(/ZZ$/, "Z")
		const dateStamp = amzDate.slice(0, 8)
		const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`

		const encodedKey = fileKey.split("/").map(encodeRfc3986).join("/")
		const canonicalUri = `/${encodeRfc3986(bucketName)}/${encodedKey}`

		const queryEntries: Array<[string, string]> = [
			["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
			["X-Amz-Credential", `${accessKeyId}/${credentialScope}`],
			["X-Amz-Date", amzDate],
			["X-Amz-Expires", String(expiresInSec)],
			["X-Amz-SignedHeaders", "host"],
		]
		queryEntries.sort(([a], [b]) => a.localeCompare(b))

		const canonicalQueryString = queryEntries
			.map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
			.join("&")

		const canonicalHeaders = `host:${host}\n`
		const signedHeaders = "host"
		const payloadHash = "UNSIGNED-PAYLOAD"

		const canonicalRequest = [
			method,
			canonicalUri,
			canonicalQueryString,
			canonicalHeaders,
			signedHeaders,
			payloadHash,
		].join("\n")

		const stringToSign = [
			"AWS4-HMAC-SHA256",
			amzDate,
			credentialScope,
			sha256Hex(canonicalRequest),
		].join("\n")

		const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp)
		const kRegion = hmacSha256(kDate, region)
		const kService = hmacSha256(kRegion, service)
		const kSigning = hmacSha256(kService, "aws4_request")
		const signature = hmacSha256(kSigning, stringToSign).toString("hex")

		return `https://${host}${canonicalUri}?${canonicalQueryString}&X-Amz-Signature=${signature}`
	}
}
