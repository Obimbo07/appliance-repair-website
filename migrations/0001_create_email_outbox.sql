CREATE TABLE IF NOT EXISTS email_outbox (
  idempotency_key TEXT PRIMARY KEY NOT NULL,
  payload_hash TEXT NOT NULL,
  payload TEXT,
  status TEXT NOT NULL CHECK (
    status IN ('pending', 'sending', 'sent', 'uncertain')
  ),
  attempts INTEGER NOT NULL DEFAULT 0,
  lease_expires_at TEXT,
  last_error_code TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  sent_at TEXT
);

CREATE INDEX IF NOT EXISTS email_outbox_status_updated_at
  ON email_outbox (status, updated_at);
