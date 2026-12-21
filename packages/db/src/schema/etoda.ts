import { index, uniqueIndex } from "drizzle-orm/pg-core"

import { createTable } from "../utils/table.js"
import { users } from "./users.js"

// ============================================================================
// ENUMS (stored as text with TypeScript narrowing)
// ============================================================================

export type TodaStatus =
	| "pending"
	| "under_review"
	| "approved"
	| "rejected"
	| "suspended"
	| "archived"

export type DriverStatus = "pending" | "approved" | "rejected" | "suspended" | "inactive"

export type BookingStatus =
	| "requested"
	| "pending"
	| "assigned"
	| "accepted"
	| "en_route"
	| "onboard"
	| "in_progress"
	| "completed"
	| "cancelled"
	| "unserved"

export type BookingType = "terminal" | "street"

export type BookingCancelBy = "passenger" | "driver" | "system"

export interface TodaSettings {
	acceptWindowSec: number
	postTripMin: number
	nearbyRadiusM: number
	cancelRestoreSec: number
	offlineGraceSec: number
}

export const DEFAULT_TODA_SETTINGS: TodaSettings = {
	acceptWindowSec: 45,
	postTripMin: 12,
	nearbyRadiusM: 400,
	cancelRestoreSec: 120,
	offlineGraceSec: 180,
}

export type DispatchResponse = "accept" | "pass" | "timeout"

export type PaymentStatus = "pending" | "approved" | "rejected"

export type PaymentMethod = "cash" | "gcash" | "bank_transfer" | "other"

export type AttendanceSource = "self" | "manual" | "qr"

export type NotificationType =
	| "booking"
	| "queue"
	| "dues"
	| "announcement"
	| "account"
	| "system"

// ============================================================================
// TODA MANAGEMENT
// ============================================================================

export const todas = createTable(
	"toda",
	t => ({
		id: t.serial("id").primaryKey(),
		name: t.text("name").notNull(),
		description: t.text("description"),
		contactEmail: t.text("contact_email"),
		contactPhone: t.text("contact_phone"),
		address: t.text("address"),
		status: t
			.text("status")
			.notNull()
			.default("pending")
			.$type<TodaStatus>(),
		isPoblacion: t.boolean("is_poblacion").notNull().default(false),
		settings: t.jsonb("settings").$type<TodaSettings>().notNull().default(DEFAULT_TODA_SETTINGS),
		serviceAreaGeojson: t.jsonb("service_area_geojson"),
		applicantUserId: t
			.text("applicant_user_id")
			.references(() => users.id, { onDelete: "set null" }),
		approvedById: t.text("approved_by_id").references(() => users.id, { onDelete: "set null" }),
		approvedAt: t.timestamp("approved_at"),
		rejectionReason: t.text("rejection_reason"),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
		updatedAt: t.timestamp("updated_at").notNull().defaultNow(),
	}),
	t => [
		index("toda_status_idx").on(t.status),
		index("toda_applicant_user_id_idx").on(t.applicantUserId),
	]
)

export const todaDocuments = createTable(
	"toda_document",
	t => ({
		id: t.serial("id").primaryKey(),
		todaId: t
			.integer("toda_id")
			.notNull()
			.references(() => todas.id, { onDelete: "cascade" }),
		documentType: t.text("document_type").notNull(),
		fileKey: t.text("file_key").notNull(),
		fileName: t.text("file_name").notNull(),
		mimeType: t.text("mime_type"),
		uploadedById: t.text("uploaded_by_id").references(() => users.id, { onDelete: "set null" }),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
	}),
	t => [index("toda_document_toda_id_idx").on(t.todaId)]
)

// ============================================================================
// TERMINALS (PILAHAN GEOFENCES)
// ============================================================================

export const terminals = createTable(
	"terminal",
	t => ({
		id: t.serial("id").primaryKey(),
		todaId: t
			.integer("toda_id")
			.notNull()
			.references(() => todas.id, { onDelete: "cascade" }),
		name: t.text("name").notNull(),
		geofenceGeojson: t.jsonb("geofence_geojson"),
		centerLat: t.numeric("center_lat", { precision: 10, scale: 7 }),
		centerLng: t.numeric("center_lng", { precision: 10, scale: 7 }),
		radiusM: t.integer("radius_m").notNull().default(100),
		isActive: t.boolean("is_active").notNull().default(true),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
		updatedAt: t.timestamp("updated_at").notNull().defaultNow(),
	}),
	t => [
		index("terminal_toda_id_idx").on(t.todaId),
		index("terminal_is_active_idx").on(t.isActive),
	]
)

// ============================================================================
// FARE CONFIGURATION
// ============================================================================

export const fareConfigs = createTable(
	"fare_config",
	t => ({
		id: t.serial("id").primaryKey(),
		todaId: t
			.integer("toda_id")
			.notNull()
			.references(() => todas.id, { onDelete: "cascade" }),
		baseFare: t.numeric("base_fare", { precision: 10, scale: 2 }).notNull(),
		minimumDistanceKm: t.numeric("minimum_distance_km", { precision: 6, scale: 2 }).notNull().default("0"),
		perKmRate: t.numeric("per_km_rate", { precision: 10, scale: 2 }).notNull(),
		isActive: t.boolean("is_active").notNull().default(true),
		updatedById: t.text("updated_by_id").references(() => users.id, { onDelete: "set null" }),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
		updatedAt: t.timestamp("updated_at").notNull().defaultNow(),
	}),
	t => [index("fare_config_toda_id_idx").on(t.todaId)]
)

export const zoneFares = createTable(
	"zone_fare",
	t => ({
		id: t.serial("id").primaryKey(),
		todaId: t
			.integer("toda_id")
			.notNull()
			.references(() => todas.id, { onDelete: "cascade" }),
		fromZone: t.text("from_zone").notNull(),
		toZone: t.text("to_zone").notNull(),
		flatFare: t.numeric("flat_fare", { precision: 10, scale: 2 }).notNull(),
		isActive: t.boolean("is_active").notNull().default(true),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
		updatedAt: t.timestamp("updated_at").notNull().defaultNow(),
	}),
	t => [index("zone_fare_toda_id_idx").on(t.todaId)]
)

// ============================================================================
// DRIVER MANAGEMENT
// ============================================================================

export const drivers = createTable(
	"driver",
	t => ({
		id: t.serial("id").primaryKey(),
		userId: t
			.text("user_id")
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		todaId: t
			.integer("toda_id")
			.notNull()
			.references(() => todas.id, { onDelete: "cascade" }),
		licenseNumber: t.text("license_number").notNull(),
		tricycleNumber: t.text("tricycle_number").notNull(),
		membershipNumber: t.text("membership_number"),
		vehicleInfo: t.text("vehicle_info"),
		status: t
			.text("status")
			.notNull()
			.default("pending")
			.$type<DriverStatus>(),
		isOnline: t.boolean("is_online").notNull().default(false),
		currentLat: t.numeric("current_lat", { precision: 10, scale: 7 }),
		currentLng: t.numeric("current_lng", { precision: 10, scale: 7 }),
		locationUpdatedAt: t.timestamp("location_updated_at"),
		postTripAvailableUntil: t.timestamp("post_trip_available_until"),
		averageRating: t.numeric("average_rating", { precision: 3, scale: 2 }),
		reviewedById: t.text("reviewed_by_id").references(() => users.id, { onDelete: "set null" }),
		reviewedAt: t.timestamp("reviewed_at"),
		rejectionReason: t.text("rejection_reason"),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
		updatedAt: t.timestamp("updated_at").notNull().defaultNow(),
	}),
	t => [
		uniqueIndex("driver_user_id_idx").on(t.userId),
		index("driver_toda_id_idx").on(t.todaId),
		index("driver_status_idx").on(t.status),
		index("driver_is_online_idx").on(t.isOnline),
		index("driver_post_trip_available_idx").on(t.postTripAvailableUntil),
	]
)

// ============================================================================
// QUEUE MANAGEMENT
// ============================================================================

export const queueEntries = createTable(
	"queue_entry",
	t => ({
		id: t.serial("id").primaryKey(),
		todaId: t
			.integer("toda_id")
			.notNull()
			.references(() => todas.id, { onDelete: "cascade" }),
		terminalId: t.integer("terminal_id").references(() => terminals.id, { onDelete: "cascade" }),
		driverId: t
			.integer("driver_id")
			.notNull()
			.references(() => drivers.id, { onDelete: "cascade" }),
		position: t.integer("position").notNull(),
		isActive: t.boolean("is_active").notNull().default(true),
		joinedAt: t.timestamp("joined_at").notNull().defaultNow(),
		updatedAt: t.timestamp("updated_at").notNull().defaultNow(),
	}),
	t => [
		uniqueIndex("queue_entry_toda_driver_idx").on(t.todaId, t.driverId),
		uniqueIndex("queue_entry_terminal_driver_idx").on(t.terminalId, t.driverId),
		index("queue_entry_toda_position_idx").on(t.todaId, t.position),
		index("queue_entry_terminal_position_idx").on(t.terminalId, t.position),
	]
)

export const queueAuditLogs = createTable(
	"queue_audit_log",
	t => ({
		id: t.serial("id").primaryKey(),
		todaId: t
			.integer("toda_id")
			.notNull()
			.references(() => todas.id, { onDelete: "cascade" }),
		terminalId: t.integer("terminal_id").references(() => terminals.id, { onDelete: "set null" }),
		driverId: t
			.integer("driver_id")
			.notNull()
			.references(() => drivers.id, { onDelete: "cascade" }),
		bookingId: t.integer("booking_id").references(() => bookings.id, { onDelete: "set null" }),
		action: t.text("action").notNull(),
		previousPosition: t.integer("previous_position"),
		newPosition: t.integer("new_position"),
		reason: t.text("reason"),
		metadata: t.jsonb("metadata"),
		performedById: t.text("performed_by_id").references(() => users.id, { onDelete: "set null" }),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
	}),
	t => [
		index("queue_audit_log_toda_id_idx").on(t.todaId),
		index("queue_audit_log_terminal_id_idx").on(t.terminalId),
		index("queue_audit_log_driver_id_idx").on(t.driverId),
	]
)

// ============================================================================
// BOOKINGS & DISPATCH
// ============================================================================

export const bookings = createTable(
	"booking",
	t => ({
		id: t.serial("id").primaryKey(),
		passengerId: t
			.text("passenger_id")
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		todaId: t
			.integer("toda_id")
			.notNull()
			.references(() => todas.id, { onDelete: "cascade" }),
		terminalId: t.integer("terminal_id").references(() => terminals.id, { onDelete: "set null" }),
		assignedDriverId: t.integer("assigned_driver_id").references(() => drivers.id, {
			onDelete: "set null",
		}),
		bookingType: t
			.text("booking_type")
			.notNull()
			.default("terminal")
			.$type<BookingType>(),
		pickupLocation: t.text("pickup_location").notNull(),
		destinationLocation: t.text("destination_location").notNull(),
		pickupLat: t.numeric("pickup_lat", { precision: 10, scale: 7 }),
		pickupLng: t.numeric("pickup_lng", { precision: 10, scale: 7 }),
		destinationLat: t.numeric("destination_lat", { precision: 10, scale: 7 }),
		destinationLng: t.numeric("destination_lng", { precision: 10, scale: 7 }),
		estimatedFare: t.numeric("estimated_fare", { precision: 10, scale: 2 }),
		estimatedDistanceKm: t.numeric("estimated_distance_km", { precision: 8, scale: 2 }),
		status: t
			.text("status")
			.notNull()
			.default("requested")
			.$type<BookingStatus>(),
		cancelReason: t.text("cancel_reason"),
		cancelBy: t.text("cancel_by").$type<BookingCancelBy>(),
		assignedAt: t.timestamp("assigned_at"),
		acceptedAt: t.timestamp("accepted_at"),
		startedAt: t.timestamp("started_at"),
		completedAt: t.timestamp("completed_at"),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
		updatedAt: t.timestamp("updated_at").notNull().defaultNow(),
	}),
	t => [
		index("booking_passenger_id_idx").on(t.passengerId),
		index("booking_toda_id_idx").on(t.todaId),
		index("booking_terminal_id_idx").on(t.terminalId),
		index("booking_status_idx").on(t.status),
		index("booking_assigned_driver_id_idx").on(t.assignedDriverId),
		index("booking_driver_status_idx").on(t.assignedDriverId, t.status),
	]
)

export const bookingDispatchAttempts = createTable(
	"booking_dispatch_attempt",
	t => ({
		id: t.serial("id").primaryKey(),
		bookingId: t
			.integer("booking_id")
			.notNull()
			.references(() => bookings.id, { onDelete: "cascade" }),
		driverId: t
			.integer("driver_id")
			.notNull()
			.references(() => drivers.id, { onDelete: "cascade" }),
		queuePosition: t.integer("queue_position").notNull(),
		response: t.text("response").$type<DispatchResponse>(),
		sentAt: t.timestamp("sent_at").notNull().defaultNow(),
		respondedAt: t.timestamp("responded_at"),
		timeoutAt: t.timestamp("timeout_at").notNull(),
	}),
	t => [
		index("booking_dispatch_attempt_booking_id_idx").on(t.bookingId),
		index("booking_dispatch_attempt_driver_id_idx").on(t.driverId),
	]
)

// ============================================================================
// ATTENDANCE
// ============================================================================

export const attendanceRecords = createTable(
	"attendance_record",
	t => ({
		id: t.serial("id").primaryKey(),
		driverId: t
			.integer("driver_id")
			.notNull()
			.references(() => drivers.id, { onDelete: "cascade" }),
		todaId: t
			.integer("toda_id")
			.notNull()
			.references(() => todas.id, { onDelete: "cascade" }),
		attendanceDate: t.date("attendance_date").notNull(),
		checkInAt: t.timestamp("check_in_at"),
		checkOutAt: t.timestamp("check_out_at"),
		source: t
			.text("source")
			.notNull()
			.default("self")
			.$type<AttendanceSource>(),
		editedById: t.text("edited_by_id").references(() => users.id, { onDelete: "set null" }),
		editReason: t.text("edit_reason"),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
		updatedAt: t.timestamp("updated_at").notNull().defaultNow(),
	}),
	t => [
		uniqueIndex("attendance_record_driver_date_idx").on(t.driverId, t.attendanceDate),
		index("attendance_record_toda_id_idx").on(t.todaId),
	]
)

// ============================================================================
// DUES MANAGEMENT
// ============================================================================

export const duesTypes = createTable(
	"dues_type",
	t => ({
		id: t.serial("id").primaryKey(),
		todaId: t
			.integer("toda_id")
			.notNull()
			.references(() => todas.id, { onDelete: "cascade" }),
		name: t.text("name").notNull(),
		amount: t.numeric("amount", { precision: 10, scale: 2 }).notNull(),
		dueDayOfMonth: t.integer("due_day_of_month").notNull().default(1),
		gracePeriodDays: t.integer("grace_period_days").notNull().default(0),
		penaltyAmount: t.numeric("penalty_amount", { precision: 10, scale: 2 }),
		isActive: t.boolean("is_active").notNull().default(true),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
		updatedAt: t.timestamp("updated_at").notNull().defaultNow(),
	}),
	t => [index("dues_type_toda_id_idx").on(t.todaId)]
)

export const duesEntries = createTable(
	"dues_entry",
	t => ({
		id: t.serial("id").primaryKey(),
		driverId: t
			.integer("driver_id")
			.notNull()
			.references(() => drivers.id, { onDelete: "cascade" }),
		duesTypeId: t
			.integer("dues_type_id")
			.notNull()
			.references(() => duesTypes.id, { onDelete: "cascade" }),
		todaId: t
			.integer("toda_id")
			.notNull()
			.references(() => todas.id, { onDelete: "cascade" }),
		periodYear: t.integer("period_year").notNull(),
		periodMonth: t.integer("period_month").notNull(),
		amountDue: t.numeric("amount_due", { precision: 10, scale: 2 }).notNull(),
		penaltyAmount: t.numeric("penalty_amount", { precision: 10, scale: 2 }).notNull().default("0"),
		dueDate: t.date("due_date").notNull(),
		isPaid: t.boolean("is_paid").notNull().default(false),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
		updatedAt: t.timestamp("updated_at").notNull().defaultNow(),
	}),
	t => [
		index("dues_entry_driver_id_idx").on(t.driverId),
		index("dues_entry_toda_id_idx").on(t.todaId),
		uniqueIndex("dues_entry_driver_type_period_idx").on(
			t.driverId,
			t.duesTypeId,
			t.periodYear,
			t.periodMonth
		),
	]
)

export const duesPayments = createTable(
	"dues_payment",
	t => ({
		id: t.serial("id").primaryKey(),
		driverId: t
			.integer("driver_id")
			.notNull()
			.references(() => drivers.id, { onDelete: "cascade" }),
		duesEntryId: t
			.integer("dues_entry_id")
			.notNull()
			.references(() => duesEntries.id, { onDelete: "cascade" }),
		amount: t.numeric("amount", { precision: 10, scale: 2 }).notNull(),
		paymentDate: t.date("payment_date").notNull(),
		method: t
			.text("method")
			.notNull()
			.default("cash")
			.$type<PaymentMethod>(),
		proofFileKey: t.text("proof_file_key"),
		status: t
			.text("status")
			.notNull()
			.default("pending")
			.$type<PaymentStatus>(),
		reviewNotes: t.text("review_notes"),
		reviewedById: t.text("reviewed_by_id").references(() => users.id, { onDelete: "set null" }),
		reviewedAt: t.timestamp("reviewed_at"),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
		updatedAt: t.timestamp("updated_at").notNull().defaultNow(),
	}),
	t => [
		index("dues_payment_driver_id_idx").on(t.driverId),
		index("dues_payment_status_idx").on(t.status),
	]
)

export const penalties = createTable(
	"penalty",
	t => ({
		id: t.serial("id").primaryKey(),
		driverId: t
			.integer("driver_id")
			.notNull()
			.references(() => drivers.id, { onDelete: "cascade" }),
		todaId: t
			.integer("toda_id")
			.notNull()
			.references(() => todas.id, { onDelete: "cascade" }),
		amount: t.numeric("amount", { precision: 10, scale: 2 }).notNull(),
		reason: t.text("reason").notNull(),
		isWaived: t.boolean("is_waived").notNull().default(false),
		waivedReason: t.text("waived_reason"),
		issuedById: t.text("issued_by_id").references(() => users.id, { onDelete: "set null" }),
		waivedById: t.text("waived_by_id").references(() => users.id, { onDelete: "set null" }),
		waivedAt: t.timestamp("waived_at"),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
	}),
	t => [
		index("penalty_driver_id_idx").on(t.driverId),
		index("penalty_toda_id_idx").on(t.todaId),
	]
)

// ============================================================================
// ANNOUNCEMENTS & NOTIFICATIONS
// ============================================================================

export const announcements = createTable(
	"announcement",
	t => ({
		id: t.serial("id").primaryKey(),
		todaId: t
			.integer("toda_id")
			.notNull()
			.references(() => todas.id, { onDelete: "cascade" }),
		authorId: t
			.text("author_id")
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		title: t.text("title").notNull(),
		body: t.text("body").notNull(),
		isPinned: t.boolean("is_pinned").notNull().default(false),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
		updatedAt: t.timestamp("updated_at").notNull().defaultNow(),
	}),
	t => [index("announcement_toda_id_idx").on(t.todaId)]
)

export const notifications = createTable(
	"notification",
	t => ({
		id: t.serial("id").primaryKey(),
		userId: t
			.text("user_id")
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		type: t.text("type").notNull().$type<NotificationType>(),
		title: t.text("title").notNull(),
		body: t.text("body").notNull(),
		data: t.jsonb("data"),
		isRead: t.boolean("is_read").notNull().default(false),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
	}),
	t => [
		index("notification_user_id_idx").on(t.userId),
		index("notification_is_read_idx").on(t.isRead),
	]
)

// ============================================================================
// RATINGS
// ============================================================================

export const ratings = createTable(
	"rating",
	t => ({
		id: t.serial("id").primaryKey(),
		bookingId: t
			.integer("booking_id")
			.notNull()
			.references(() => bookings.id, { onDelete: "cascade" }),
		passengerId: t
			.text("passenger_id")
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		driverId: t
			.integer("driver_id")
			.notNull()
			.references(() => drivers.id, { onDelete: "cascade" }),
		score: t.integer("score").notNull(),
		feedback: t.text("feedback"),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
	}),
	t => [
		uniqueIndex("rating_booking_id_idx").on(t.bookingId),
		index("rating_driver_id_idx").on(t.driverId),
	]
)

// ============================================================================
// AUTH AUDIT (AUTH-07)
// ============================================================================

export const authAuditLogs = createTable(
	"auth_audit_log",
	t => ({
		id: t.serial("id").primaryKey(),
		userId: t.text("user_id").references(() => users.id, { onDelete: "set null" }),
		event: t.text("event").notNull(),
		ipAddress: t.text("ip_address"),
		userAgent: t.text("user_agent"),
		metadata: t.jsonb("metadata"),
		createdAt: t.timestamp("created_at").notNull().defaultNow(),
	}),
	t => [
		index("auth_audit_log_user_id_idx").on(t.userId),
		index("auth_audit_log_event_idx").on(t.event),
	]
)
