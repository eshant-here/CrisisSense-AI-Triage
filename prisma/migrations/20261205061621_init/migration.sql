-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "role" VARCHAR(20) NOT NULL DEFAULT 'OPERATOR',
    "preferred_locale" VARCHAR(5) NOT NULL DEFAULT 'en',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "replaced_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "raw_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "incident_id" UUID,
    "ingested_by_id" UUID,
    "source_channel" VARCHAR(30) NOT NULL DEFAULT 'MANUAL',
    "batch_id" UUID,
    "raw_text_encrypted" TEXT,
    "masked_text" TEXT NOT NULL,
    "content_hash" VARCHAR(64) NOT NULL,
    "detected_language" VARCHAR(40),
    "pii_detected" BOOLEAN NOT NULL DEFAULT false,
    "injection_flagged" BOOLEAN NOT NULL DEFAULT false,
    "ingestion_status" VARCHAR(20) NOT NULL DEFAULT 'PROCESSED',
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "raw_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incidents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "short_code" VARCHAR(16) NOT NULL,
    "urgency" VARCHAR(16) NOT NULL,
    "urgency_rank" SMALLINT NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    "verification_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING_REVIEW',
    "needs_human_verification" BOOLEAN NOT NULL DEFAULT true,
    "detected_language" VARCHAR(40) NOT NULL DEFAULT 'unknown',
    "location_raw" VARCHAR(255),
    "location_verified" VARCHAR(255),
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "is_location_verified" BOOLEAN NOT NULL DEFAULT false,
    "people_count" INTEGER,
    "injuries_summary" TEXT,
    "resources_needed" JSONB NOT NULL DEFAULT '[]',
    "confidence" REAL NOT NULL,
    "reason" TEXT NOT NULL,
    "duplicate_count" INTEGER NOT NULL DEFAULT 1,
    "is_fallback_generated" BOOLEAN NOT NULL DEFAULT false,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "triage_extractions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "raw_message_id" UUID NOT NULL,
    "incident_id" UUID,
    "pipeline_version" VARCHAR(32) NOT NULL,
    "model_used" VARCHAR(64) NOT NULL,
    "is_fallback" BOOLEAN NOT NULL DEFAULT false,
    "language" VARCHAR(40) NOT NULL,
    "location" VARCHAR(255),
    "people_count" INTEGER,
    "injuries" TEXT,
    "resources_needed" JSONB NOT NULL DEFAULT '[]',
    "urgency" VARCHAR(16) NOT NULL,
    "confidence" REAL NOT NULL,
    "reason" TEXT NOT NULL,
    "raw_schema_json" JSONB NOT NULL,
    "latency_ms" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "triage_extractions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_traces" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "extraction_id" UUID NOT NULL,
    "agent_name" VARCHAR(24) NOT NULL,
    "stage_order" SMALLINT NOT NULL,
    "prompt_version" VARCHAR(32) NOT NULL,
    "status" VARCHAR(16) NOT NULL,
    "input_summary" JSONB NOT NULL DEFAULT '{}',
    "output_payload" JSONB NOT NULL DEFAULT '{}',
    "latency_ms" INTEGER NOT NULL DEFAULT 0,
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "agent_traces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resource_suggestions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "incident_id" UUID NOT NULL,
    "priority_rank" SMALLINT NOT NULL,
    "team_type" VARCHAR(64) NOT NULL,
    "resource_items" JSONB NOT NULL DEFAULT '[]',
    "rationale" TEXT NOT NULL,
    "advisory_only" BOOLEAN NOT NULL DEFAULT true,
    "is_acknowledged" BOOLEAN NOT NULL DEFAULT false,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "resource_suggestions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_actions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "incident_id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "action_type" VARCHAR(16) NOT NULL,
    "previous_state" JSONB NOT NULL,
    "new_state" JSONB NOT NULL,
    "operator_note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "verification_actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "benchmark_cases" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "case_code" VARCHAR(32) NOT NULL,
    "input_message" TEXT NOT NULL,
    "expected_language" VARCHAR(40) NOT NULL,
    "expected_location" VARCHAR(255),
    "expected_urgency" VARCHAR(16) NOT NULL,
    "expected_people_count" INTEGER,
    "is_prank" BOOLEAN NOT NULL DEFAULT false,
    "is_injection_test" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "benchmark_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evaluation_runs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "triggered_by_id" UUID,
    "pipeline_version" VARCHAR(32) NOT NULL,
    "total_cases" INTEGER NOT NULL,
    "schema_validity_rate" REAL NOT NULL,
    "urgency_accuracy" REAL NOT NULL,
    "hallucination_rate" REAL NOT NULL,
    "fallback_rate" REAL NOT NULL,
    "per_case_results" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "evaluation_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "replay_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "started_by_id" UUID,
    "scenario_name" VARCHAR(80) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'RUNNING',
    "speed_multiplier" REAL NOT NULL DEFAULT 1,
    "total_messages" INTEGER NOT NULL,
    "processed_count" INTEGER NOT NULL DEFAULT 0,
    "cursor_state" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "replay_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "idx_raw_messages_hash" ON "raw_messages"("content_hash");

-- CreateIndex
CREATE UNIQUE INDEX "incidents_short_code_key" ON "incidents"("short_code");

-- CreateIndex
CREATE INDEX "idx_incidents_queue" ON "incidents"("urgency_rank", "needs_human_verification", "created_at");

-- CreateIndex
CREATE INDEX "idx_agent_traces_extraction" ON "agent_traces"("extraction_id", "stage_order");

-- CreateIndex
CREATE INDEX "idx_verification_actions_incident_time" ON "verification_actions"("incident_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "benchmark_cases_case_code_key" ON "benchmark_cases"("case_code");

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raw_messages" ADD CONSTRAINT "raw_messages_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raw_messages" ADD CONSTRAINT "raw_messages_ingested_by_id_fkey" FOREIGN KEY ("ingested_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "triage_extractions" ADD CONSTRAINT "triage_extractions_raw_message_id_fkey" FOREIGN KEY ("raw_message_id") REFERENCES "raw_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "triage_extractions" ADD CONSTRAINT "triage_extractions_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_traces" ADD CONSTRAINT "agent_traces_extraction_id_fkey" FOREIGN KEY ("extraction_id") REFERENCES "triage_extractions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_suggestions" ADD CONSTRAINT "resource_suggestions_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_actions" ADD CONSTRAINT "verification_actions_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_actions" ADD CONSTRAINT "verification_actions_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_runs" ADD CONSTRAINT "evaluation_runs_triggered_by_id_fkey" FOREIGN KEY ("triggered_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replay_sessions" ADD CONSTRAINT "replay_sessions_started_by_id_fkey" FOREIGN KEY ("started_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
