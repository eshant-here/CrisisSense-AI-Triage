-- Aligns PostgreSQL constraints and partial indexes with DATABASE.md.
-- Note: RLS policies from DATABASE.md Section 5 require setting app.current_user_id /
-- app.current_user_role per transaction before enabling FORCE ROW LEVEL SECURITY.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_role') THEN
    ALTER TABLE "users"
      ADD CONSTRAINT "chk_users_role"
      CHECK ("role" IN ('OPERATOR', 'SUPERVISOR', 'AUDITOR', 'ADMIN'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_preferred_locale') THEN
    ALTER TABLE "users"
      ADD CONSTRAINT "chk_users_preferred_locale"
      CHECK ("preferred_locale" IN ('en', 'hi', 'bn'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_raw_messages_source_channel') THEN
    ALTER TABLE "raw_messages"
      ADD CONSTRAINT "chk_raw_messages_source_channel"
      CHECK ("source_channel" IN ('MANUAL', 'BULK', 'VOICE', 'REPLAY'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_raw_messages_ingestion_status') THEN
    ALTER TABLE "raw_messages"
      ADD CONSTRAINT "chk_raw_messages_ingestion_status"
      CHECK ("ingestion_status" IN ('PENDING', 'PROCESSED', 'FAILED'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_incidents_urgency') THEN
    ALTER TABLE "incidents"
      ADD CONSTRAINT "chk_incidents_urgency"
      CHECK ("urgency" IN ('Critical', 'High', 'Medium', 'Low'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_incidents_status') THEN
    ALTER TABLE "incidents"
      ADD CONSTRAINT "chk_incidents_status"
      CHECK ("status" IN ('OPEN', 'IN_REVIEW', 'RESOLVED', 'REJECTED'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_incidents_verification_status') THEN
    ALTER TABLE "incidents"
      ADD CONSTRAINT "chk_incidents_verification_status"
      CHECK ("verification_status" IN ('PENDING_REVIEW', 'CONFIRMED', 'EDITED', 'REJECTED'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_incidents_coordinates') THEN
    ALTER TABLE "incidents"
      ADD CONSTRAINT "chk_incidents_coordinates"
      CHECK (
        ("latitude" IS NULL AND "longitude" IS NULL)
        OR ("latitude" BETWEEN -90 AND 90 AND "longitude" BETWEEN -180 AND 180)
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_incidents_people_count') THEN
    ALTER TABLE "incidents"
      ADD CONSTRAINT "chk_incidents_people_count"
      CHECK ("people_count" IS NULL OR "people_count" >= 0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_incidents_confidence') THEN
    ALTER TABLE "incidents"
      ADD CONSTRAINT "chk_incidents_confidence"
      CHECK ("confidence" >= 0.0 AND "confidence" <= 1.0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_incidents_duplicate_count') THEN
    ALTER TABLE "incidents"
      ADD CONSTRAINT "chk_incidents_duplicate_count"
      CHECK ("duplicate_count" >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_agent_traces_agent_name') THEN
    ALTER TABLE "agent_traces"
      ADD CONSTRAINT "chk_agent_traces_agent_name"
      CHECK ("agent_name" IN ('EXTRACTOR', 'PRIORITIZER', 'DEDUPER', 'PLANNER', 'AUDITOR'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_agent_traces_status') THEN
    ALTER TABLE "agent_traces"
      ADD CONSTRAINT "chk_agent_traces_status"
      CHECK ("status" IN ('SUCCESS', 'FALLBACK', 'SKIPPED', 'FAILED'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_resource_suggestions_advisory_only') THEN
    ALTER TABLE "resource_suggestions"
      ADD CONSTRAINT "chk_resource_suggestions_advisory_only"
      CHECK ("advisory_only" = true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_verification_actions_action_type') THEN
    ALTER TABLE "verification_actions"
      ADD CONSTRAINT "chk_verification_actions_action_type"
      CHECK ("action_type" IN ('CONFIRM', 'EDIT', 'REJECT'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "idx_incidents_queue_active"
  ON "incidents" ("urgency_rank" ASC, "needs_human_verification" DESC, "created_at" DESC)
  WHERE "deleted_at" IS NULL;

CREATE INDEX IF NOT EXISTS "idx_incidents_dedup_location"
  ON "incidents" (LOWER("location_raw"), "status")
  WHERE "deleted_at" IS NULL AND "location_raw" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_incidents_verified_map"
  ON "incidents" ("urgency_rank" ASC)
  WHERE "deleted_at" IS NULL AND "is_location_verified" = true AND "latitude" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_raw_messages_hash_active"
  ON "raw_messages" ("content_hash")
  WHERE "deleted_at" IS NULL;
