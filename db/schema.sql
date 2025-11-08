-- Cloud SQL Postgres schema for render jobs

CREATE TABLE IF NOT EXISTS render_jobs (
  id UUID PRIMARY KEY,
  status VARCHAR(32) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  output_url TEXT,
  callback_url TEXT,
  payload JSONB NOT NULL,
  error_message TEXT
);

CREATE INDEX IF NOT EXISTS idx_render_jobs_status_created_at
  ON render_jobs (status, created_at);
