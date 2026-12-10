-- D1 schema for thomassodon.com. Safe to run more than once.
-- Create the database once:  npx wrangler@4 d1 create thomassodon-site
-- Apply this file:           npx wrangler@4 d1 execute thomassodon-site --remote --file schema.sql

-- Page loads per day and path, counted by the Worker. No cookies, IP addresses
-- or user agents are stored: only the day, the path and a count.
CREATE TABLE IF NOT EXISTS page_views (
  day TEXT NOT NULL,
  path TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, path)
);

-- "Email me when it ships" sign-ups. One row per address per list.
CREATE TABLE IF NOT EXISTS signups (
  list TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (list, email)
);
