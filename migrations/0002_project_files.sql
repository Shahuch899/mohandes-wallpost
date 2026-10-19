-- Run once against the production D1 database before enabling cloud drawing uploads.
-- Cloudflare R2 bucket binding required separately: FILES
CREATE TABLE IF NOT EXISTS project_files (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  object_key TEXT NOT NULL UNIQUE,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 15728640),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_project_files_owner_project
  ON project_files (owner_id, project_id, created_at);
CREATE INDEX IF NOT EXISTS idx_project_files_owner_id
  ON project_files (owner_id, id);
