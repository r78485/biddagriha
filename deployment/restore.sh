#!/bin/bash
set -e

# Biddalok Restore Script
# Requires: docker, openssl

if [ -z "$1" ]; then
  echo "Usage: ./restore.sh <path_to_encrypted_archive>"
  exit 1
fi

ENCRYPTED_ARCHIVE=$1
TEMP_DIR="/tmp/biddalok_restore"

# Load env variables
source .env

mkdir -p $TEMP_DIR

echo "Decrypting archive..."
openssl enc -d -aes-256-cbc -pbkdf2 -pass pass:"$BACKUP_ENCRYPTION_KEY" -in "$ENCRYPTED_ARCHIVE" | tar xzf - -C $TEMP_DIR

DB_FILE=$(find $TEMP_DIR -name "*.sql" | head -n 1)
MEDIA_FILE=$(find $TEMP_DIR -name "*.tar.gz" | head -n 1)

if [ -z "$DB_FILE" ] || [ -z "$MEDIA_FILE" ]; then
  echo "Error: Could not find database SQL or media archive in the decrypted payload."
  exit 1
fi

echo "Stopping app container..."
docker-compose stop app

echo "Restoring database..."
# Drop and recreate schema to ensure clean slate
docker-compose exec -T db psql -U $POSTGRES_USER -d postgres -c "DROP DATABASE IF EXISTS $POSTGRES_DB;"
docker-compose exec -T db psql -U $POSTGRES_USER -d postgres -c "CREATE DATABASE $POSTGRES_DB;"
docker-compose exec -T db psql -U $POSTGRES_USER -d $POSTGRES_DB < "$DB_FILE"

echo "Restoring media volume..."
docker run --rm -v biddalok_backend_app_media:/app/media -v $TEMP_DIR:/backup alpine sh -c "rm -rf /app/media/* && tar xzf /backup/$(basename $MEDIA_FILE) -C /app/media"

echo "Cleaning up..."
rm -rf $TEMP_DIR

echo "Starting app container..."
docker-compose start app

echo "Restore completed successfully."
