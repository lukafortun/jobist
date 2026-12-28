-- What Grafana may read: a user limited to the views of the "monitoring" schema. They only hold totals: no email, no
-- identifier, no row about a single account. The tables themselves stay out of its reach.
--
-- Applied again at each start, in one transaction: edit it freely. A migration that drops or changes a column used here
-- must first run `DROP SCHEMA IF EXISTS monitoring CASCADE`: this file creates it again afterwards.

SET client_min_messages = warning;

\getenv password GRAFANA_DB_PASSWORD
SELECT 'CREATE ROLE grafana_reader' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'grafana_reader') \gexec
ALTER ROLE grafana_reader WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS
  CONNECTION LIMIT 10 PASSWORD :'password';
ALTER ROLE grafana_reader SET default_transaction_read_only = on;
ALTER ROLE grafana_reader SET statement_timeout = '10s';

DROP SCHEMA IF EXISTS monitoring CASCADE;
CREATE SCHEMA monitoring;

CREATE VIEW monitoring.totals AS
SELECT
  (SELECT count(*) FROM public.users) AS users,
  (SELECT count(*) FROM public.applications) AS applications,
  (SELECT count(DISTINCT user_id) FROM public.applications) AS users_with_applications;

-- Accounts seen lately: on the site (sessions), with the extension (device tokens), or by the applications they saved,
-- since logging out deletes the session.
CREATE VIEW monitoring.active_users AS
SELECT
  count(*) FILTER (WHERE seen_at > now() - interval '1 day') AS last_day,
  count(*) FILTER (WHERE seen_at > now() - interval '7 days') AS last_7_days,
  count(*) FILTER (WHERE seen_at > now() - interval '30 days') AS last_30_days
FROM (
  SELECT user_id, max(seen_at) AS seen_at
  FROM (
    SELECT user_id, last_seen_at AS seen_at FROM public.sessions
    UNION ALL
    SELECT user_id, last_used_at FROM public.device_tokens
    UNION ALL
    SELECT user_id, updated_at FROM public.applications
  ) AS activity
  GROUP BY user_id
) AS last_activity;

-- One row per day (UTC) since the first account, days without anything included. Deleted accounts and applications are
-- gone from the database, so from the past days too.
CREATE VIEW monitoring.daily AS
SELECT
  days.day AT TIME ZONE 'UTC' AS day,
  coalesce(u.count, 0) AS new_users,
  coalesce(a.count, 0) AS new_applications,
  sum(coalesce(u.count, 0)) OVER (ORDER BY days.day)::bigint AS total_users,
  sum(coalesce(a.count, 0)) OVER (ORDER BY days.day)::bigint AS total_applications
FROM generate_series(
  (SELECT date_trunc('day', min(created_at) AT TIME ZONE 'UTC') FROM public.users),
  date_trunc('day', now() AT TIME ZONE 'UTC'),
  interval '1 day'
) AS days (day)
LEFT JOIN (
  SELECT date_trunc('day', created_at AT TIME ZONE 'UTC') AS day, count(*) FROM public.users GROUP BY 1
) AS u USING (day)
LEFT JOIN (
  SELECT date_trunc('day', created_at AT TIME ZONE 'UTC') AS day, count(*) FROM public.applications GROUP BY 1
) AS a USING (day);

GRANT USAGE ON SCHEMA monitoring TO grafana_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA monitoring TO grafana_reader;
