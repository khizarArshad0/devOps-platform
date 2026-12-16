#!/bin/bash

set -euo pipefail
umask 077

PROJECT="/opt/devops-platform"
BACKUP_DIR="$PROJECT/backups"

mkdir -p "$BACKUP_DIR"

DATE=$(date +%Y-%m-%d_%H-%M-%S)
BACKUP_FILE="$BACKUP_DIR/devops_db_$DATE.sql.gz"
TEMP_FILE="$BACKUP_FILE.partial"

trap 'rm -f "$TEMP_FILE"' EXIT

echo "Starting MySQL backup..."

docker compose -f "$PROJECT/compose.yaml" exec -T mysql sh -c '
    MYSQL_PWD="$(cat "$MYSQL_PASSWORD_FILE")" exec mysqldump \
      -u "$MYSQL_USER" \
      --single-transaction \
      --quick \
      --no-tablespaces \
      "$MYSQL_DATABASE"
' | gzip > "$TEMP_FILE"

gzip -t "$TEMP_FILE"

mv "$TEMP_FILE" "$BACKUP_FILE"

echo "Backup completed successfully!"
ls -lh "$BACKUP_FILE"
