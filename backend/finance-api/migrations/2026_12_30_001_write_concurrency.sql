CREATE TABLE IF NOT EXISTS finance_write_leases (
  user_id TEXT PRIMARY KEY NOT NULL,
  session_id TEXT NOT NULL,
  operation_id TEXT NOT NULL,
  operation_type TEXT NOT NULL CHECK (operation_type IN ('profile_save','manual_backup','import')),
  currency TEXT NOT NULL CHECK (currency IN ('BRL','CAD','USD')),
  acquired_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS finance_write_leases_expiry_idx ON finance_write_leases(expires_at);
CREATE TABLE IF NOT EXISTS finance_write_conflicts (
  conflict_key TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  active_session_id TEXT NOT NULL,
  requesting_session_id TEXT NOT NULL,
  active_operation_id TEXT NOT NULL,
  operation_id TEXT NOT NULL,
  operation_type TEXT NOT NULL CHECK (operation_type IN ('profile_save','manual_backup','import')),
  currency TEXT NOT NULL CHECK (currency IN ('BRL','CAD','USD')),
  detected_at TEXT NOT NULL,
  reported_at TEXT,
  report_status TEXT NOT NULL DEFAULT 'pending' CHECK (report_status IN ('pending','reported','failed')),
  report_result TEXT
);
CREATE INDEX IF NOT EXISTS finance_write_conflicts_user_idx ON finance_write_conflicts(user_id,detected_at DESC);
INSERT INTO finance_schema_migrations(version,description)
VALUES ('2026_12_30_001','Enforce one active account write lease across Finance sessions and retain cross-session conflict evidence')
ON CONFLICT(version) DO NOTHING;
