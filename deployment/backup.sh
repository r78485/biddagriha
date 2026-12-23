#!/bin/bash
set -e

# Biddalok Encrypted Backup Script (PostgreSQL + Media)
# Requires: docker, openssl, rclone (optional, for off-machine upload)

# Load env variables
source .env

BACKUP_DIR="/opt/biddalok/backups"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
DB_BACKUP_RAW="$BACKUP_DIR/db_$TIMESTAMP.sql"
MEDIA_BACKUP_RAW="$BACKUP_DIR/media_$TIMESTAMP.tar.gz"
ENCRYPTED_ARCHIVE="$BACKUP_DIR/biddalok_backup_$TIMESTAMP.tar.gz.enc"

mkdir -p $BACKUP_DIR

# 1. Dump database
echo "Dumping database..."
docker-compose exec -T db pg_dump -U $POSTGRES_USER $POSTGRES_DB > "$DB_BACKUP_RAW"

# 2. Archive media volume
echo "Archiving media volume..."
docker run --rm -v biddalok_backend_app_media:/app/media -v $BACKUP_DIR:/backup alpine tar czf /backup/media_$TIMESTAMP.tar.gz -C /app/media .

# 3. Encrypt the backup files
echo "Encrypting backups..."
tar czf - "$DB_BACKUP_RAW" "$MEDIA_BACKUP_RAW" | openssl enc -aes-256-cbc -salt -pbkdf2 -pass pass:"$BACKUP_ENCRYPTION_KEY" -out "$ENCRYPTED_ARCHIVE"

# 4. Clean up raw files
rm "$DB_BACKUP_RAW" "$MEDIA_BACKUP_RAW"

# 5. Offload to remote storage (e.g., Oracle Object Storage via Rclone)
# Uncomment and configure rclone:
# rclone copy "$ENCRYPTED_ARCHIVE" oracle-storage:biddalok-backups/

# 6. Retention policy: Keep only last 7 days locally
find $BACKUP_DIR -name "*.enc" -type f -mtime +7 -delete

echo "Backup completed successfully: $ENCRYPTED_ARCHIVE"
