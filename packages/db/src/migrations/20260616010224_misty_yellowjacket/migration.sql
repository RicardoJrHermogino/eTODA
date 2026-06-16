CREATE TABLE "announcement" (
	"id" serial PRIMARY KEY,
	"toda_id" integer NOT NULL,
	"author_id" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"is_pinned" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance_record" (
	"id" serial PRIMARY KEY,
	"driver_id" integer NOT NULL,
	"toda_id" integer NOT NULL,
	"attendance_date" date NOT NULL,
	"check_in_at" timestamp,
	"check_out_at" timestamp,
	"source" text DEFAULT 'self' NOT NULL,
	"edited_by_id" text,
	"edit_reason" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth_audit_log" (
	"id" serial PRIMARY KEY,
	"user_id" text,
	"event" text NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "booking_dispatch_attempt" (
	"id" serial PRIMARY KEY,
	"booking_id" integer NOT NULL,
	"driver_id" integer NOT NULL,
	"queue_position" integer NOT NULL,
	"response" text,
	"sent_at" timestamp DEFAULT now() NOT NULL,
	"responded_at" timestamp,
	"timeout_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "booking" (
	"id" serial PRIMARY KEY,
	"passenger_id" text NOT NULL,
	"toda_id" integer NOT NULL,
	"assigned_driver_id" integer,
	"pickup_location" text NOT NULL,
	"destination_location" text NOT NULL,
	"pickup_lat" numeric(10,7),
	"pickup_lng" numeric(10,7),
	"destination_lat" numeric(10,7),
	"destination_lng" numeric(10,7),
	"estimated_fare" numeric(10,2),
	"estimated_distance_km" numeric(8,2),
	"status" text DEFAULT 'pending' NOT NULL,
	"cancel_reason" text,
	"started_at" timestamp,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "driver" (
	"id" serial PRIMARY KEY,
	"user_id" text NOT NULL,
	"toda_id" integer NOT NULL,
	"license_number" text NOT NULL,
	"tricycle_number" text NOT NULL,
	"membership_number" text,
	"vehicle_info" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"is_online" boolean DEFAULT false NOT NULL,
	"average_rating" numeric(3,2),
	"reviewed_by_id" text,
	"reviewed_at" timestamp,
	"rejection_reason" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dues_entry" (
	"id" serial PRIMARY KEY,
	"driver_id" integer NOT NULL,
	"dues_type_id" integer NOT NULL,
	"toda_id" integer NOT NULL,
	"period_year" integer NOT NULL,
	"period_month" integer NOT NULL,
	"amount_due" numeric(10,2) NOT NULL,
	"penalty_amount" numeric(10,2) DEFAULT '0' NOT NULL,
	"due_date" date NOT NULL,
	"is_paid" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dues_payment" (
	"id" serial PRIMARY KEY,
	"driver_id" integer NOT NULL,
	"dues_entry_id" integer NOT NULL,
	"amount" numeric(10,2) NOT NULL,
	"payment_date" date NOT NULL,
	"method" text DEFAULT 'cash' NOT NULL,
	"proof_file_key" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"review_notes" text,
	"reviewed_by_id" text,
	"reviewed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dues_type" (
	"id" serial PRIMARY KEY,
	"toda_id" integer NOT NULL,
	"name" text NOT NULL,
	"amount" numeric(10,2) NOT NULL,
	"due_day_of_month" integer DEFAULT 1 NOT NULL,
	"grace_period_days" integer DEFAULT 0 NOT NULL,
	"penalty_amount" numeric(10,2),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fare_config" (
	"id" serial PRIMARY KEY,
	"toda_id" integer NOT NULL,
	"base_fare" numeric(10,2) NOT NULL,
	"minimum_distance_km" numeric(6,2) DEFAULT '0' NOT NULL,
	"per_km_rate" numeric(10,2) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"updated_by_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notification" (
	"id" serial PRIMARY KEY,
	"user_id" text NOT NULL,
	"type" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"data" jsonb,
	"is_read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "penalty" (
	"id" serial PRIMARY KEY,
	"driver_id" integer NOT NULL,
	"toda_id" integer NOT NULL,
	"amount" numeric(10,2) NOT NULL,
	"reason" text NOT NULL,
	"is_waived" boolean DEFAULT false NOT NULL,
	"waived_reason" text,
	"issued_by_id" text,
	"waived_by_id" text,
	"waived_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "queue_audit_log" (
	"id" serial PRIMARY KEY,
	"toda_id" integer NOT NULL,
	"driver_id" integer NOT NULL,
	"action" text NOT NULL,
	"previous_position" integer,
	"new_position" integer,
	"reason" text,
	"performed_by_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "queue_entry" (
	"id" serial PRIMARY KEY,
	"toda_id" integer NOT NULL,
	"driver_id" integer NOT NULL,
	"position" integer NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"joined_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rating" (
	"id" serial PRIMARY KEY,
	"booking_id" integer NOT NULL,
	"passenger_id" text NOT NULL,
	"driver_id" integer NOT NULL,
	"score" integer NOT NULL,
	"feedback" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "toda_document" (
	"id" serial PRIMARY KEY,
	"toda_id" integer NOT NULL,
	"document_type" text NOT NULL,
	"file_key" text NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text,
	"uploaded_by_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "toda" (
	"id" serial PRIMARY KEY,
	"name" text NOT NULL,
	"description" text,
	"contact_email" text,
	"contact_phone" text,
	"address" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"service_area_geojson" jsonb,
	"applicant_user_id" text,
	"approved_by_id" text,
	"approved_at" timestamp,
	"rejection_reason" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "zone_fare" (
	"id" serial PRIMARY KEY,
	"toda_id" integer NOT NULL,
	"from_zone" text NOT NULL,
	"to_zone" text NOT NULL,
	"flat_fare" numeric(10,2) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "contact_number" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "privacy_consent_at" timestamp;--> statement-breakpoint
CREATE INDEX "announcement_toda_id_idx" ON "announcement" ("toda_id");--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_record_driver_date_idx" ON "attendance_record" ("driver_id","attendance_date");--> statement-breakpoint
CREATE INDEX "attendance_record_toda_id_idx" ON "attendance_record" ("toda_id");--> statement-breakpoint
CREATE INDEX "auth_audit_log_user_id_idx" ON "auth_audit_log" ("user_id");--> statement-breakpoint
CREATE INDEX "auth_audit_log_event_idx" ON "auth_audit_log" ("event");--> statement-breakpoint
CREATE INDEX "booking_dispatch_attempt_booking_id_idx" ON "booking_dispatch_attempt" ("booking_id");--> statement-breakpoint
CREATE INDEX "booking_dispatch_attempt_driver_id_idx" ON "booking_dispatch_attempt" ("driver_id");--> statement-breakpoint
CREATE INDEX "booking_passenger_id_idx" ON "booking" ("passenger_id");--> statement-breakpoint
CREATE INDEX "booking_toda_id_idx" ON "booking" ("toda_id");--> statement-breakpoint
CREATE INDEX "booking_status_idx" ON "booking" ("status");--> statement-breakpoint
CREATE INDEX "booking_assigned_driver_id_idx" ON "booking" ("assigned_driver_id");--> statement-breakpoint
CREATE UNIQUE INDEX "driver_user_id_idx" ON "driver" ("user_id");--> statement-breakpoint
CREATE INDEX "driver_toda_id_idx" ON "driver" ("toda_id");--> statement-breakpoint
CREATE INDEX "driver_status_idx" ON "driver" ("status");--> statement-breakpoint
CREATE INDEX "driver_is_online_idx" ON "driver" ("is_online");--> statement-breakpoint
CREATE INDEX "dues_entry_driver_id_idx" ON "dues_entry" ("driver_id");--> statement-breakpoint
CREATE INDEX "dues_entry_toda_id_idx" ON "dues_entry" ("toda_id");--> statement-breakpoint
CREATE UNIQUE INDEX "dues_entry_driver_type_period_idx" ON "dues_entry" ("driver_id","dues_type_id","period_year","period_month");--> statement-breakpoint
CREATE INDEX "dues_payment_driver_id_idx" ON "dues_payment" ("driver_id");--> statement-breakpoint
CREATE INDEX "dues_payment_status_idx" ON "dues_payment" ("status");--> statement-breakpoint
CREATE INDEX "dues_type_toda_id_idx" ON "dues_type" ("toda_id");--> statement-breakpoint
CREATE INDEX "fare_config_toda_id_idx" ON "fare_config" ("toda_id");--> statement-breakpoint
CREATE INDEX "notification_user_id_idx" ON "notification" ("user_id");--> statement-breakpoint
CREATE INDEX "notification_is_read_idx" ON "notification" ("is_read");--> statement-breakpoint
CREATE INDEX "penalty_driver_id_idx" ON "penalty" ("driver_id");--> statement-breakpoint
CREATE INDEX "penalty_toda_id_idx" ON "penalty" ("toda_id");--> statement-breakpoint
CREATE INDEX "queue_audit_log_toda_id_idx" ON "queue_audit_log" ("toda_id");--> statement-breakpoint
CREATE INDEX "queue_audit_log_driver_id_idx" ON "queue_audit_log" ("driver_id");--> statement-breakpoint
CREATE UNIQUE INDEX "queue_entry_toda_driver_idx" ON "queue_entry" ("toda_id","driver_id");--> statement-breakpoint
CREATE INDEX "queue_entry_toda_position_idx" ON "queue_entry" ("toda_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "rating_booking_id_idx" ON "rating" ("booking_id");--> statement-breakpoint
CREATE INDEX "rating_driver_id_idx" ON "rating" ("driver_id");--> statement-breakpoint
CREATE INDEX "toda_document_toda_id_idx" ON "toda_document" ("toda_id");--> statement-breakpoint
CREATE INDEX "toda_status_idx" ON "toda" ("status");--> statement-breakpoint
CREATE INDEX "toda_applicant_user_id_idx" ON "toda" ("applicant_user_id");--> statement-breakpoint
CREATE INDEX "zone_fare_toda_id_idx" ON "zone_fare" ("toda_id");--> statement-breakpoint
ALTER TABLE "announcement" ADD CONSTRAINT "announcement_toda_id_toda_id_fkey" FOREIGN KEY ("toda_id") REFERENCES "toda"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "announcement" ADD CONSTRAINT "announcement_author_id_users_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "attendance_record" ADD CONSTRAINT "attendance_record_driver_id_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "driver"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "attendance_record" ADD CONSTRAINT "attendance_record_toda_id_toda_id_fkey" FOREIGN KEY ("toda_id") REFERENCES "toda"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "attendance_record" ADD CONSTRAINT "attendance_record_edited_by_id_users_id_fkey" FOREIGN KEY ("edited_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "auth_audit_log" ADD CONSTRAINT "auth_audit_log_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "booking_dispatch_attempt" ADD CONSTRAINT "booking_dispatch_attempt_booking_id_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "booking_dispatch_attempt" ADD CONSTRAINT "booking_dispatch_attempt_driver_id_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "driver"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_passenger_id_users_id_fkey" FOREIGN KEY ("passenger_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_toda_id_toda_id_fkey" FOREIGN KEY ("toda_id") REFERENCES "toda"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_assigned_driver_id_driver_id_fkey" FOREIGN KEY ("assigned_driver_id") REFERENCES "driver"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "driver" ADD CONSTRAINT "driver_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "driver" ADD CONSTRAINT "driver_toda_id_toda_id_fkey" FOREIGN KEY ("toda_id") REFERENCES "toda"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "driver" ADD CONSTRAINT "driver_reviewed_by_id_users_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "dues_entry" ADD CONSTRAINT "dues_entry_driver_id_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "driver"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "dues_entry" ADD CONSTRAINT "dues_entry_dues_type_id_dues_type_id_fkey" FOREIGN KEY ("dues_type_id") REFERENCES "dues_type"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "dues_entry" ADD CONSTRAINT "dues_entry_toda_id_toda_id_fkey" FOREIGN KEY ("toda_id") REFERENCES "toda"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "dues_payment" ADD CONSTRAINT "dues_payment_driver_id_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "driver"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "dues_payment" ADD CONSTRAINT "dues_payment_dues_entry_id_dues_entry_id_fkey" FOREIGN KEY ("dues_entry_id") REFERENCES "dues_entry"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "dues_payment" ADD CONSTRAINT "dues_payment_reviewed_by_id_users_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "dues_type" ADD CONSTRAINT "dues_type_toda_id_toda_id_fkey" FOREIGN KEY ("toda_id") REFERENCES "toda"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "fare_config" ADD CONSTRAINT "fare_config_toda_id_toda_id_fkey" FOREIGN KEY ("toda_id") REFERENCES "toda"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "fare_config" ADD CONSTRAINT "fare_config_updated_by_id_users_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "penalty" ADD CONSTRAINT "penalty_driver_id_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "driver"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "penalty" ADD CONSTRAINT "penalty_toda_id_toda_id_fkey" FOREIGN KEY ("toda_id") REFERENCES "toda"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "penalty" ADD CONSTRAINT "penalty_issued_by_id_users_id_fkey" FOREIGN KEY ("issued_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "penalty" ADD CONSTRAINT "penalty_waived_by_id_users_id_fkey" FOREIGN KEY ("waived_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "queue_audit_log" ADD CONSTRAINT "queue_audit_log_toda_id_toda_id_fkey" FOREIGN KEY ("toda_id") REFERENCES "toda"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "queue_audit_log" ADD CONSTRAINT "queue_audit_log_driver_id_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "driver"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "queue_audit_log" ADD CONSTRAINT "queue_audit_log_performed_by_id_users_id_fkey" FOREIGN KEY ("performed_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "queue_entry" ADD CONSTRAINT "queue_entry_toda_id_toda_id_fkey" FOREIGN KEY ("toda_id") REFERENCES "toda"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "queue_entry" ADD CONSTRAINT "queue_entry_driver_id_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "driver"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "rating" ADD CONSTRAINT "rating_booking_id_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "rating" ADD CONSTRAINT "rating_passenger_id_users_id_fkey" FOREIGN KEY ("passenger_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "rating" ADD CONSTRAINT "rating_driver_id_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "driver"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "toda_document" ADD CONSTRAINT "toda_document_toda_id_toda_id_fkey" FOREIGN KEY ("toda_id") REFERENCES "toda"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "toda_document" ADD CONSTRAINT "toda_document_uploaded_by_id_users_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "toda" ADD CONSTRAINT "toda_applicant_user_id_users_id_fkey" FOREIGN KEY ("applicant_user_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "toda" ADD CONSTRAINT "toda_approved_by_id_users_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "zone_fare" ADD CONSTRAINT "zone_fare_toda_id_toda_id_fkey" FOREIGN KEY ("toda_id") REFERENCES "toda"("id") ON DELETE CASCADE;