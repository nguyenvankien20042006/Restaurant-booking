#!/usr/bin/env bash
set -euo pipefail

# Daily MySQL logical backup for SRS NFR-R04.1.
deploy_path=${1:-/opt/restaurant-booking}
backup_dir=${2:-"$deploy_path/backups"}
retention_days=${RETENTION_DAYS:-14}
current="$deploy_path/current"

if [[ ! -f "$deploy_path/.env" ]]; then
  echo "Missing $deploy_path/.env" >&2
  exit 1
fi
if [[ ! -L "$current" || ! -f "$current/images.env" ]]; then
  echo "Missing active release at $current" >&2
  exit 1
fi

mkdir -p "$backup_dir"
timestamp=$(date +%Y%m%d_%H%M%S)
out_file="$backup_dir/restaurant_booking_${timestamp}.sql.gz"

docker compose --env-file "$deploy_path/.env" --env-file "$current/images.env" \
  -f "$current/compose.prod.yml" exec -T mysql \
  sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump --single-transaction --routines --triggers -u root "$MYSQL_DATABASE"' \
  | gzip -9 > "$out_file"

find "$backup_dir" -type f -name 'restaurant_booking_*.sql.gz' -mtime +"$retention_days" -delete
echo "Backup saved: $out_file"
