#!/bin/sh
# Run by the monitoring-db service, each time the stack starts.
set -eu

# Checked here rather than with ${VAR:?} in the compose file, which would make them required without monitoring too.
for name in GRAFANA_ADMIN_PASSWORD GRAFANA_DB_PASSWORD; do
  eval "value=\$$name"
  if [ -z "$value" ]; then
    echo "Monitoring needs $name in .env (openssl rand -hex 32)" >&2
    exit 1
  fi
done

exec psql --no-psqlrc --quiet --set ON_ERROR_STOP=1 --single-transaction --file /monitoring/monitoring.sql
