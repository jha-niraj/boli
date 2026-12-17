-- Jawaf voice calls and bookings (plan/main/jawaf/jawaf-voice.md task 2): voice and booking settings on jawaf_bot, the
-- call record, services, resources (staff / rooms), hours, closures, bookings and follow-ups, plus the rule that two
-- live bookings of one resource never overlap. Mirrors packages/db/src/schema/jawaf.ts. Additive and idempotent - safe
-- to run twice. Run it on a FRESH database too, after db:push: push cannot create the overlap rule.
--   pnpm --filter @repo/db sql scripts/jawaf-voice.sql            (preview)
--   pnpm --filter @repo/db sql scripts/jawaf-voice.sql --apply    (run; then run it again)
--
-- The conversation channel 'call' needs nothing here: jawaf_conversation.channel is plain text.

-- jawaf_bot: voice and booking settings ------------------------------------------------------------------------------

ALTER TABLE "jawaf_bot" ADD COLUMN IF NOT EXISTS "voice_enabled" boolean NOT NULL DEFAULT false;
ALTER TABLE "jawaf_bot" ADD COLUMN IF NOT EXISTS "voice_language" text NOT NULL DEFAULT 'ne-hi-voice';
ALTER TABLE "jawaf_bot" ADD COLUMN IF NOT EXISTS "voice_speaker" text;
ALTER TABLE "jawaf_bot" ADD COLUMN IF NOT EXISTS "voice_greeting" text;
ALTER TABLE "jawaf_bot" ADD COLUMN IF NOT EXISTS "bookings_enabled" boolean NOT NULL DEFAULT false;
ALTER TABLE "jawaf_bot" ADD COLUMN IF NOT EXISTS "booking_mode" text NOT NULL DEFAULT 'hold';

-- jawaf_call ---------------------------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS "jawaf_call" (
    "id" text PRIMARY KEY,
    "workspace_id" text NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
    "bot_id" text NOT NULL REFERENCES "jawaf_bot"("id") ON DELETE CASCADE,
    "conversation_id" text REFERENCES "jawaf_conversation"("id") ON DELETE SET NULL,
    "contact_id" text REFERENCES "jawaf_contact"("id") ON DELETE SET NULL,
    "interaction_id" text,
    "reference_id" text,
    "source" text NOT NULL,
    "status" text NOT NULL DEFAULT 'in_progress',
    "user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
    "visitor_id" text,
    "caller_phone" text,
    "started_at" timestamp NOT NULL DEFAULT now(),
    "ended_at" timestamp,
    "seconds" integer,
    "recording_key" text,
    "fact_sheet_bytes" integer,
    "sarvam_billed_seconds" integer,
    "sarvam_cost_micro" bigint NOT NULL DEFAULT 0,
    "review_input_tokens" integer NOT NULL DEFAULT 0,
    "review_output_tokens" integer NOT NULL DEFAULT 0,
    "review_cost_micro" bigint NOT NULL DEFAULT 0,
    "credits_micro" bigint NOT NULL DEFAULT 0,
    "charged" boolean NOT NULL DEFAULT false,
    "review_status" text NOT NULL DEFAULT 'pending',
    "review_summary" text,
    "review_error" text,
    "reviewed_at" timestamp,
    "raw" jsonb,
    "created_at" timestamp NOT NULL DEFAULT now(),
    "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "jawaf_call_interaction_uq" ON "jawaf_call" ("interaction_id");
CREATE INDEX IF NOT EXISTS "jawaf_call_bot_started_idx" ON "jawaf_call" ("bot_id", "started_at");
CREATE INDEX IF NOT EXISTS "jawaf_call_ws_started_idx" ON "jawaf_call" ("workspace_id", "started_at");
CREATE INDEX IF NOT EXISTS "jawaf_call_reference_idx" ON "jawaf_call" ("reference_id");
CREATE INDEX IF NOT EXISTS "jawaf_call_conversation_idx" ON "jawaf_call" ("conversation_id");
CREATE INDEX IF NOT EXISTS "jawaf_call_contact_idx" ON "jawaf_call" ("contact_id");

-- Services, resources, which resource does which service -------------------------------------------------------------

CREATE TABLE IF NOT EXISTS "jawaf_service" (
    "id" text PRIMARY KEY,
    "workspace_id" text NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
    "bot_id" text NOT NULL REFERENCES "jawaf_bot"("id") ON DELETE CASCADE,
    "name" text NOT NULL,
    "minutes" integer NOT NULL DEFAULT 30,
    "at_once" integer NOT NULL DEFAULT 1,
    "price_minor" bigint,
    "active" boolean NOT NULL DEFAULT true,
    "sort" integer NOT NULL DEFAULT 0,
    "created_at" timestamp NOT NULL DEFAULT now(),
    "updated_at" timestamp NOT NULL DEFAULT now(),
    CONSTRAINT "jawaf_service_minutes_ck" CHECK ("minutes" > 0),
    CONSTRAINT "jawaf_service_at_once_ck" CHECK ("at_once" BETWEEN 1 AND 500)
);
CREATE UNIQUE INDEX IF NOT EXISTS "jawaf_service_bot_name_uq" ON "jawaf_service" ("bot_id", lower("name"));
CREATE INDEX IF NOT EXISTS "jawaf_service_bot_idx" ON "jawaf_service" ("bot_id", "active", "sort");

CREATE TABLE IF NOT EXISTS "jawaf_resource" (
    "id" text PRIMARY KEY,
    "workspace_id" text NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
    "bot_id" text NOT NULL REFERENCES "jawaf_bot"("id") ON DELETE CASCADE,
    "name" text NOT NULL,
    "kind" text NOT NULL DEFAULT 'staff',
    "active" boolean NOT NULL DEFAULT true,
    "sort" integer NOT NULL DEFAULT 0,
    "created_at" timestamp NOT NULL DEFAULT now(),
    "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "jawaf_resource_bot_name_uq" ON "jawaf_resource" ("bot_id", lower("name"));
CREATE INDEX IF NOT EXISTS "jawaf_resource_bot_idx" ON "jawaf_resource" ("bot_id", "active", "sort");

CREATE TABLE IF NOT EXISTS "jawaf_resource_service" (
    "workspace_id" text NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
    "bot_id" text NOT NULL REFERENCES "jawaf_bot"("id") ON DELETE CASCADE,
    "resource_id" text NOT NULL REFERENCES "jawaf_resource"("id") ON DELETE CASCADE,
    "service_id" text NOT NULL REFERENCES "jawaf_service"("id") ON DELETE CASCADE,
    "created_at" timestamp NOT NULL DEFAULT now(),
    CONSTRAINT "jawaf_resource_service_pk" PRIMARY KEY ("resource_id", "service_id")
);
CREATE INDEX IF NOT EXISTS "jawaf_resource_service_service_idx" ON "jawaf_resource_service" ("service_id");
CREATE INDEX IF NOT EXISTS "jawaf_resource_service_bot_idx" ON "jawaf_resource_service" ("bot_id");

-- Hours and closures -------------------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS "jawaf_hours" (
    "id" text PRIMARY KEY,
    "workspace_id" text NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
    "bot_id" text NOT NULL REFERENCES "jawaf_bot"("id") ON DELETE CASCADE,
    "resource_id" text REFERENCES "jawaf_resource"("id") ON DELETE CASCADE,
    "weekday" smallint NOT NULL,
    "open_minute" integer NOT NULL,
    "close_minute" integer NOT NULL,
    "created_at" timestamp NOT NULL DEFAULT now(),
    CONSTRAINT "jawaf_hours_weekday_ck" CHECK ("weekday" BETWEEN 0 AND 6),
    CONSTRAINT "jawaf_hours_span_ck" CHECK ("open_minute" >= 0 AND "close_minute" <= 1440 AND "open_minute" < "close_minute")
);
CREATE INDEX IF NOT EXISTS "jawaf_hours_bot_idx" ON "jawaf_hours" ("bot_id", "resource_id", "weekday");

CREATE TABLE IF NOT EXISTS "jawaf_closure" (
    "id" text PRIMARY KEY,
    "workspace_id" text NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
    "bot_id" text NOT NULL REFERENCES "jawaf_bot"("id") ON DELETE CASCADE,
    "resource_id" text REFERENCES "jawaf_resource"("id") ON DELETE CASCADE,
    "starts_on" date NOT NULL,
    "ends_on" date NOT NULL,
    "reason" text NOT NULL DEFAULT '',
    "created_by_id" text REFERENCES "user"("id") ON DELETE SET NULL,
    "created_at" timestamp NOT NULL DEFAULT now(),
    CONSTRAINT "jawaf_closure_range_ck" CHECK ("starts_on" <= "ends_on")
);
CREATE INDEX IF NOT EXISTS "jawaf_closure_bot_idx" ON "jawaf_closure" ("bot_id", "starts_on");

-- Bookings -----------------------------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS "jawaf_booking" (
    "id" text PRIMARY KEY,
    "workspace_id" text NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
    "bot_id" text NOT NULL REFERENCES "jawaf_bot"("id") ON DELETE CASCADE,
    "service_id" text NOT NULL REFERENCES "jawaf_service"("id"),
    "resource_id" text REFERENCES "jawaf_resource"("id"),
    "contact_id" text REFERENCES "jawaf_contact"("id") ON DELETE SET NULL,
    "call_id" text REFERENCES "jawaf_call"("id") ON DELETE SET NULL,
    "interaction_id" text,
    "starts_at" timestamp NOT NULL,
    "ends_at" timestamp NOT NULL,
    "status" text NOT NULL DEFAULT 'held',
    "name" text NOT NULL DEFAULT '',
    "phone" text,
    "note" text NOT NULL DEFAULT '',
    "created_by" text NOT NULL,
    "created_by_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
    "created_at" timestamp NOT NULL DEFAULT now(),
    "updated_at" timestamp NOT NULL DEFAULT now(),
    CONSTRAINT "jawaf_booking_span_ck" CHECK ("starts_at" < "ends_at")
);
CREATE UNIQUE INDEX IF NOT EXISTS "jawaf_booking_live_start_uq" ON "jawaf_booking" ("bot_id", "resource_id", "starts_at")
    WHERE "status" IN ('held', 'confirmed') AND "resource_id" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "jawaf_booking_bot_starts_idx" ON "jawaf_booking" ("bot_id", "starts_at");
CREATE INDEX IF NOT EXISTS "jawaf_booking_bot_status_idx" ON "jawaf_booking" ("bot_id", "status", "starts_at");
CREATE INDEX IF NOT EXISTS "jawaf_booking_contact_idx" ON "jawaf_booking" ("contact_id");
CREATE INDEX IF NOT EXISTS "jawaf_booking_call_idx" ON "jawaf_booking" ("call_id");
CREATE INDEX IF NOT EXISTS "jawaf_booking_interaction_idx" ON "jawaf_booking" ("interaction_id");

-- Two live bookings of one resource never overlap, whatever their lengths (Relay's appointment_doctor_no_overlap, made
-- general). A booking with no resource (a walk-in style service) may overlap up to its service's "at_once" limit, set
-- by the business; that limit is checked by the guarded insert in the booking code (owner, 2026-12-17). For a resource
-- the rule is settled here, not by a check before the insert. The status list is
-- JAWAF_LIVE_BOOKING_STATUSES in @repo/boli/jawaf.
CREATE EXTENSION IF NOT EXISTS btree_gist;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'jawaf_booking_no_overlap') THEN
        ALTER TABLE "jawaf_booking" ADD CONSTRAINT "jawaf_booking_no_overlap"
            EXCLUDE USING gist ("bot_id" WITH =, "resource_id" WITH =, tsrange("starts_at", "ends_at") WITH &&)
            WHERE ("status" IN ('held', 'confirmed') AND "resource_id" IS NOT NULL);
    END IF;
END $$;

-- Follow-ups ---------------------------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS "jawaf_follow_up" (
    "id" text PRIMARY KEY,
    "workspace_id" text NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
    "bot_id" text NOT NULL REFERENCES "jawaf_bot"("id") ON DELETE CASCADE,
    "call_id" text REFERENCES "jawaf_call"("id") ON DELETE CASCADE,
    "conversation_id" text REFERENCES "jawaf_conversation"("id") ON DELETE CASCADE,
    "text" text NOT NULL,
    "status" text NOT NULL DEFAULT 'open',
    "due_at" timestamp,
    "done_at" timestamp,
    "done_by_id" text REFERENCES "user"("id") ON DELETE SET NULL,
    "created_at" timestamp NOT NULL DEFAULT now(),
    "updated_at" timestamp NOT NULL DEFAULT now(),
    CONSTRAINT "jawaf_follow_up_origin_ck" CHECK ("call_id" IS NOT NULL OR "conversation_id" IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS "jawaf_follow_up_bot_status_idx" ON "jawaf_follow_up" ("bot_id", "status", "created_at");
CREATE INDEX IF NOT EXISTS "jawaf_follow_up_call_idx" ON "jawaf_follow_up" ("call_id");
CREATE INDEX IF NOT EXISTS "jawaf_follow_up_conversation_idx" ON "jawaf_follow_up" ("conversation_id");
