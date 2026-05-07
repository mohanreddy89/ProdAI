-- Migration: 001_workflow_tables
-- Run this in the Supabase SQL editor (Dashboard → SQL Editor → New query)
-- All tables follow the same snake_case convention as existing tables.

-- ── 1. workflow_sessions ──────────────────────────────────────────────────────
-- One row per workflow run. Tracks mode, current progress, and overall status.
CREATE TABLE IF NOT EXISTS workflow_sessions (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode         TEXT        NOT NULL CHECK (mode IN ('strategic', 'quick')),
  current_stage TEXT       NOT NULL,
  status       TEXT        NOT NULL DEFAULT 'active'
                            CHECK (status IN ('active', 'completed', 'failed')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workflow_sessions_user_id ON workflow_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_workflow_sessions_status  ON workflow_sessions(status);

-- ── 2. workflow_context ───────────────────────────────────────────────────────
-- One row per completed stage within a session.
-- input_data / output_data are JSONB so they can store arbitrary stage payloads.
CREATE TABLE IF NOT EXISTS workflow_context (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id   UUID        NOT NULL REFERENCES workflow_sessions(id) ON DELETE CASCADE,
  stage_name   TEXT        NOT NULL,
  input_data   JSONB,
  output_data  JSONB,
  ai_summary   TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workflow_context_session_id   ON workflow_context(session_id);
CREATE INDEX IF NOT EXISTS idx_workflow_context_stage_name   ON workflow_context(stage_name);

-- ── 3. roadmap_items ─────────────────────────────────────────────────────────
-- Each recommended feature promoted to the roadmap within a session.
CREATE TABLE IF NOT EXISTS roadmap_items (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id        UUID        NOT NULL REFERENCES workflow_sessions(id) ON DELETE CASCADE,
  recommendation_id TEXT,
  title             TEXT        NOT NULL,
  priority          TEXT        NOT NULL,
  rice_score        NUMERIC,
  status            TEXT        NOT NULL DEFAULT 'pending'
                                 CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_roadmap_items_session_id ON roadmap_items(session_id);

-- ── 4. specs ─────────────────────────────────────────────────────────────────
-- Product specification generated for a roadmap item.
CREATE TABLE IF NOT EXISTS specs (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id       UUID        NOT NULL REFERENCES workflow_sessions(id) ON DELETE CASCADE,
  roadmap_item_id  UUID        REFERENCES roadmap_items(id) ON DELETE SET NULL,
  content          TEXT        NOT NULL,
  status           TEXT        NOT NULL DEFAULT 'draft'
                                CHECK (status IN ('draft', 'approved', 'archived')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_specs_session_id ON specs(session_id);

-- ── 5. prds ───────────────────────────────────────────────────────────────────
-- PRD generated from a spec (strategic) or directly from requirements (standalone).
-- spec_id is NULLABLE — a NULL spec_id means this PRD was created in standalone/quick mode.
CREATE TABLE IF NOT EXISTS prds (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  UUID        REFERENCES workflow_sessions(id) ON DELETE CASCADE,
  spec_id     UUID        REFERENCES specs(id) ON DELETE SET NULL,  -- nullable: standalone PRDs have no spec
  content     TEXT        NOT NULL,
  source      TEXT        NOT NULL CHECK (source IN ('strategic', 'standalone')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_prds_session_id ON prds(session_id);
CREATE INDEX IF NOT EXISTS idx_prds_source     ON prds(source);

-- ── 6. jira_tickets ───────────────────────────────────────────────────────────
-- Jira ticket payloads generated from a PRD within a workflow session.
-- ticket_data holds the full Jira issue JSON (title, description, priority, etc.)
-- synced_at is NULL until the ticket is actually pushed to Jira.
CREATE TABLE IF NOT EXISTS jira_tickets (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  UUID        NOT NULL REFERENCES workflow_sessions(id) ON DELETE CASCADE,
  prd_id      UUID        REFERENCES prds(id) ON DELETE SET NULL,
  ticket_data JSONB       NOT NULL,
  synced_at   TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jira_tickets_session_id ON jira_tickets(session_id);
CREATE INDEX IF NOT EXISTS idx_jira_tickets_synced_at  ON jira_tickets(synced_at);

-- ── updated_at trigger for workflow_sessions ──────────────────────────────────
-- Keeps updated_at in sync automatically on every UPDATE.
CREATE OR REPLACE FUNCTION update_workflow_sessions_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_workflow_sessions_updated_at ON workflow_sessions;
CREATE TRIGGER trg_workflow_sessions_updated_at
  BEFORE UPDATE ON workflow_sessions
  FOR EACH ROW EXECUTE FUNCTION update_workflow_sessions_updated_at();
