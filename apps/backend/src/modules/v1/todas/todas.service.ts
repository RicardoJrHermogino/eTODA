import {
	BadRequestException,
	ForbiddenException,
	Injectable,
	NotFoundException,
} from "@nestjs/common"
import { desc, eq } from "drizzle-orm"

import type {
	AttachTodaDocumentInput,
	CreateTodaApplicationInput,
	RequestTodaDocUploadInput,
	ReviewTodaInput,
	Toda,
	TodaDocument,
	TodaStatus,
	UpdateTodaSettingsInput,
} from "@repo/contracts"
import {
	DEFAULT_TODA_SETTINGS,
	notifications,
	todaDocuments,
	todas,
	users,
} from "@repo/db/schema"

import { db } from "@/common/database/database.client"
import { sendTransactionalEmail } from "@/common/email/transactional-email"
import { R2StorageService } from "@/common/storage/r2-storage.service"

export const ALLOWED_TODA_TRANSITIONS: Record<TodaStatus, readonly TodaStatus[]> = {
	pending: ["under_review", "approved", "rejected"],
	under_review: ["approved", "rejected"],
	approved: ["suspended", "archived"],
	rejected: ["under_review", "archived"],
	suspended: ["approved", "archived"],
	archived: [],
}

export function assertValidTodaTransition(from: TodaStatus, to: TodaStatus): void {
	const allowed = ALLOWED_TODA_TRANSITIONS[from] ?? []
	if (!allowed.includes(to)) {
		throw new BadRequestException({
			code: "INVALID_TODA_STATUS_TRANSITION",
			message: `Cannot transition TODA status from "${from}" to "${to}"`,
			from,
			to,
			allowedTransitions: allowed,
		})
	}
}

function mapTodaRow(row: typeof todas.$inferSelect): Toda {
	return {
		id: row.id,
		name: row.name,
		description: row.description ?? null,
		contactEmail: row.contactEmail ?? null,
		contactPhone: row.contactPhone ?? null,
		address: row.address ?? null,
		status: row.status,
		isPoblacion: row.isPoblacion,
		settings: {
			...DEFAULT_TODA_SETTINGS,
			...(row.settings ?? {}),
		},
		serviceAreaGeojson:
			row.serviceAreaGeojson && typeof row.serviceAreaGeojson === "object"
				? (row.serviceAreaGeojson as Record<string, unknown>)
				: null,
		applicantUserId: row.applicantUserId ?? null,
		approvedById: row.approvedById ?? null,
		approvedAt: row.approvedAt ?? null,
		rejectionReason: row.rejectionReason ?? null,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt,
	}
}

@Injectable()
export class TodasService {
	constructor(private readonly r2Storage: R2StorageService) {}

	async list(options: { status?: TodaStatus; canReadAll?: boolean } = {}): Promise<Toda[]> {
		const effectiveStatus = options.canReadAll ? options.status : "approved"

		const rows = effectiveStatus
			? await db
					.select()
					.from(todas)
					.where(eq(todas.status, effectiveStatus))
					.orderBy(desc(todas.createdAt))
			: await db.select().from(todas).orderBy(desc(todas.createdAt))

		return rows.map(mapTodaRow)
	}

	async getById(id: number): Promise<Toda> {
		const [row] = await db.select().from(todas).where(eq(todas.id, id)).limit(1)
		if (!row) {
			throw new NotFoundException(`TODA #${id} not found`)
		}
		return mapTodaRow(row)
	}

	async apply(input: CreateTodaApplicationInput, applicantUserId: string): Promise<Toda> {
		const [created] = await db
			.insert(todas)
			.values({
				name: input.name,
				description: input.description ?? null,
				contactEmail: input.contactEmail ?? null,
				contactPhone: input.contactPhone ?? null,
				address: input.address ?? null,
				status: "pending",
				isPoblacion: input.isPoblacion ?? false,
				settings: DEFAULT_TODA_SETTINGS,
				serviceAreaGeojson: input.serviceAreaGeojson ?? null,
				applicantUserId,
			})
			.returning()

		return mapTodaRow(created!)
	}

	async review(input: ReviewTodaInput, reviewerUserId: string): Promise<Toda> {
		const [existing] = await db.select().from(todas).where(eq(todas.id, input.id)).limit(1)
		if (!existing) {
			throw new NotFoundException(`TODA #${input.id} not found`)
		}

		assertValidTodaTransition(existing.status, input.status)

		if (input.status === "rejected" && !input.rejectionReason?.trim()) {
			throw new BadRequestException("Rejection reason is required when rejecting a TODA")
		}

		const now = new Date()
		const isApproved = input.status === "approved"
		const isRejected = input.status === "rejected"

		const [updated] = await db
			.update(todas)
			.set({
				status: input.status,
				approvedById: isApproved ? reviewerUserId : existing.approvedById,
				approvedAt: isApproved ? now : existing.approvedAt,
				rejectionReason: isRejected ? (input.rejectionReason?.trim() ?? null) : null,
				updatedAt: now,
			})
			.where(eq(todas.id, input.id))
			.returning()

		const mapped = mapTodaRow(updated!)

		if (isApproved || isRejected) {
			await this.notifyReviewOutcome(mapped, isApproved ? "approved" : "rejected")
		}

		return mapped
	}

	async updateSettings(
		input: UpdateTodaSettingsInput,
		requesterUserId: string,
		isAdmin: boolean
	): Promise<Toda> {
		const [existing] = await db.select().from(todas).where(eq(todas.id, input.id)).limit(1)
		if (!existing) {
			throw new NotFoundException(`TODA #${input.id} not found`)
		}

		if (!isAdmin && existing.applicantUserId && existing.applicantUserId !== requesterUserId) {
			throw new ForbiddenException("Officers can only update settings for their own TODA")
		}

		const mergedSettings = {
			...DEFAULT_TODA_SETTINGS,
			...(existing.settings ?? {}),
			...(input.settings ?? {}),
		}

		const [updated] = await db
			.update(todas)
			.set({
				settings: mergedSettings,
				...(input.serviceAreaGeojson !== undefined
					? { serviceAreaGeojson: input.serviceAreaGeojson }
					: {}),
				updatedAt: new Date(),
			})
			.where(eq(todas.id, input.id))
			.returning()

		return mapTodaRow(updated!)
	}

	async requestDocumentUpload(input: RequestTodaDocUploadInput) {
		await this.getById(input.id)
		return this.r2Storage.createPresignedUploadUrl({
			folder: "toda-docs",
			filename: input.filename,
			contentType: input.contentType,
			sizeBytes: input.sizeBytes,
		})
	}

	async attachDocument(
		input: AttachTodaDocumentInput,
		uploadedById: string
	): Promise<TodaDocument> {
		await this.getById(input.id)

		if (!input.fileKey.startsWith("toda-docs/")) {
			throw new BadRequestException("TODA document fileKey must reside under toda-docs/")
		}

		const [doc] = await db
			.insert(todaDocuments)
			.values({
				todaId: input.id,
				documentType: input.documentType,
				fileKey: input.fileKey,
				fileName: input.fileName,
				mimeType: input.mimeType ?? null,
				uploadedById,
			})
			.returning()

		const { downloadUrl } = this.r2Storage.createPresignedDownloadUrl(doc!.fileKey)

		return {
			id: doc!.id,
			todaId: doc!.todaId,
			documentType: doc!.documentType,
			fileKey: doc!.fileKey,
			fileName: doc!.fileName,
			mimeType: doc!.mimeType ?? null,
			uploadedById: doc!.uploadedById ?? null,
			downloadUrl,
			createdAt: doc!.createdAt,
		}
	}

	async listDocuments(todaId: number): Promise<TodaDocument[]> {
		await this.getById(todaId)

		const rows = await db
			.select()
			.from(todaDocuments)
			.where(eq(todaDocuments.todaId, todaId))
			.orderBy(desc(todaDocuments.createdAt))

		return rows.map(doc => ({
			id: doc.id,
			todaId: doc.todaId,
			documentType: doc.documentType,
			fileKey: doc.fileKey,
			fileName: doc.fileName,
			mimeType: doc.mimeType ?? null,
			uploadedById: doc.uploadedById ?? null,
			downloadUrl: this.r2Storage.createPresignedDownloadUrl(doc.fileKey).downloadUrl,
			createdAt: doc.createdAt,
		}))
	}

	private async notifyReviewOutcome(
		toda: Toda,
		outcome: "approved" | "rejected"
	): Promise<void> {
		let recipientEmail = toda.contactEmail

		if (!recipientEmail && toda.applicantUserId) {
			const [applicant] = await db
				.select({ email: users.email })
				.from(users)
				.where(eq(users.id, toda.applicantUserId))
				.limit(1)
			recipientEmail = applicant?.email ?? null
		}

		const title =
			outcome === "approved"
				? `Your TODA application "${toda.name}" has been approved`
				: `Update on your TODA application "${toda.name}"`

		const body =
			outcome === "approved"
				? `Congratulations! ${toda.name} is now approved on eTODA. You can now manage terminals, drivers, and dispatch settings.`
				: `Your TODA application for ${toda.name} was rejected.${toda.rejectionReason ? ` Reason: ${toda.rejectionReason}` : ""}`

		if (toda.applicantUserId) {
			await db.insert(notifications).values({
				userId: toda.applicantUserId,
				type: "account",
				title,
				body,
				data: { todaId: toda.id, status: outcome },
			})
		}

		if (recipientEmail) {
			await sendTransactionalEmail({
				to: recipientEmail,
				subject: title,
				text: body,
				html: `<p>${body}</p>`,
				kind: `toda-${outcome}`,
			})
		}
	}
}
