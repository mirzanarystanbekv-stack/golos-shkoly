CREATE TABLE IF NOT EXISTS reports (
  code TEXT PRIMARY KEY NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('tech','room','food','idea','other')),
  message TEXT NOT NULL,
  room TEXT NOT NULL DEFAULT '',
  device TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','active','resolved','rejected')),
  reply TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0,
  CHECK(status <> 'rejected' OR length(reason) > 0)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS reports_device_time ON reports(device,created);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS reports_status_time ON reports(status,created DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket TEXT PRIMARY KEY NOT NULL,
  hits INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS rate_limits_by_expiry ON rate_limits(expires);
