CREATE TABLE "terminal" (
	"id" serial PRIMARY KEY,
	"toda_id" integer NOT NULL,
	"name" text NOT NULL,
	"geofence_geojson" jsonb,
	"center_lat" numeric(10,7),
	"center_lng" numeric(10,7),
	"radius_m" integer DEFAULT 100 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN "terminal_id" integer;--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN "booking_type" text DEFAULT 'terminal' NOT NULL;--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN "cancel_by" text;--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN "assigned_at" timestamp;--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN "accepted_at" timestamp;--> statement-breakpoint
ALTER TABLE "driver" ADD COLUMN "current_lat" numeric(10,7);--> statement-breakpoint
ALTER TABLE "driver" ADD COLUMN "current_lng" numeric(10,7);--> statement-breakpoint
ALTER TABLE "driver" ADD COLUMN "location_updated_at" timestamp;--> statement-breakpoint
ALTER TABLE "driver" ADD COLUMN "post_trip_available_until" timestamp;--> statement-breakpoint
ALTER TABLE "queue_audit_log" ADD COLUMN "terminal_id" integer;--> statement-breakpoint
ALTER TABLE "queue_audit_log" ADD COLUMN "booking_id" integer;--> statement-breakpoint
ALTER TABLE "queue_audit_log" ADD COLUMN "metadata" jsonb;--> statement-breakpoint
ALTER TABLE "queue_entry" ADD COLUMN "terminal_id" integer;--> statement-breakpoint
ALTER TABLE "toda" ADD COLUMN "is_poblacion" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "toda" ADD COLUMN "settings" jsonb DEFAULT '{"acceptWindowSec":45,"postTripMin":12,"nearbyRadiusM":400,"cancelRestoreSec":120,"offlineGraceSec":180}' NOT NULL;--> statement-breakpoint
ALTER TABLE "booking" ALTER COLUMN "status" SET DEFAULT 'requested';--> statement-breakpoint
CREATE INDEX "booking_terminal_id_idx" ON "booking" ("terminal_id");--> statement-breakpoint
CREATE INDEX "booking_driver_status_idx" ON "booking" ("assigned_driver_id","status");--> statement-breakpoint
CREATE INDEX "driver_post_trip_available_idx" ON "driver" ("post_trip_available_until");--> statement-breakpoint
CREATE INDEX "queue_audit_log_terminal_id_idx" ON "queue_audit_log" ("terminal_id");--> statement-breakpoint
CREATE UNIQUE INDEX "queue_entry_terminal_driver_idx" ON "queue_entry" ("terminal_id","driver_id");--> statement-breakpoint
CREATE INDEX "queue_entry_terminal_position_idx" ON "queue_entry" ("terminal_id","position");--> statement-breakpoint
CREATE INDEX "terminal_toda_id_idx" ON "terminal" ("toda_id");--> statement-breakpoint
CREATE INDEX "terminal_is_active_idx" ON "terminal" ("is_active");--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_terminal_id_terminal_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "terminal"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "queue_audit_log" ADD CONSTRAINT "queue_audit_log_terminal_id_terminal_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "terminal"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "queue_audit_log" ADD CONSTRAINT "queue_audit_log_booking_id_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "booking"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "queue_entry" ADD CONSTRAINT "queue_entry_terminal_id_terminal_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "terminal"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "terminal" ADD CONSTRAINT "terminal_toda_id_toda_id_fkey" FOREIGN KEY ("toda_id") REFERENCES "toda"("id") ON DELETE CASCADE;