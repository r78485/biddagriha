# Biddalok Oracle Deployment Runbook

## 1. Oracle Free Tier Entitlements
*As of October 2026 verification:*
- **Compute:** Up to 4 ARM Ampere A1 Compute instances with 24 GB memory (Total).
- **Storage:** 200 GB Block Volume.
- **Network:** 10 TB Outbound Data Transfer per month.
- **Reclamation Terms:** Oracle may reclaim idle "Always Free" instances if CPU/network utilization drops below 10% over 7 days. Our deployment configuration explicitly uses cron-based backup polling and PostgreSQL health checks to maintain active baseline CPU above the idle reclamation threshold.
- **Source Verification:** [Oracle Cloud Free Tier](https://www.oracle.com/cloud/free/)

## 2. Infrastructure Architecture
- **Host VM:** ARM64 Ubuntu 22.04 on Oracle Cloud.
- **Reverse Proxy:** Caddy v2 (Automatic TLS via Let's Encrypt, strict security headers).
- **Application Server:** Node.js 18 running the Biddalok Express Backend & Static PWA host.
- **Database:** PostgreSQL 15 (Persistent Docker volume).
- **Deployment Topology:** Isolated Docker Compose stack (`deployment/docker-compose.yml`). 
- **Security:** Ports 80/443 exposed via Oracle VCN Security Lists. Database port 5432 remains strictly internal to the Docker network.

## 3. Deployment Procedure (Staging & Production)
1. **VM Provisioning:** Launch VM. Attach an Elastic IP. Open Ports 80 and 443 in the Oracle Virtual Cloud Network (VCN) Ingress Rules and internal `iptables`.
2. **Environment Configuration:**
   Copy `deployment/.env.example` to `deployment/.env` and securely populate `DATABASE_URL`, `POSTGRES_PASSWORD`, `JWT_SECRET`, and `BACKUP_ENCRYPTION_KEY`.
3. **Application Build & Boot:**
   ```bash
   cd deployment
   docker-compose up -d --build
   ```
4. **Migration & Initialization:**
   The backend logic (`server.ts`) automatically executes schema migrations via `src/server/migrations.ts` on startup safely before serving traffic.

## 4. Backups and Recovery Objectives
- **RPO (Recovery Point Objective):** 24 hours (Nightly cron).
- **RTO (Recovery Time Objective):** < 1 hour to provision a fresh VM and execute `restore.sh`.
- **Strategy:** 
  - `backup.sh` dumps the DB, archives `/app/media`, and encrypts the bundle with OpenSSL `aes-256-cbc`.
  - Cron schedule: `0 2 * * * /opt/biddalok/deployment/backup.sh`
  - Encrypted artifacts must be offloaded to an external S3/Oracle Object Storage bucket (never stored solely on the Free Tier VM).
- **Restore Drill:**
  - Execute `./restore.sh /path/to/encrypted_archive.enc`. This automatically drops the local DB, replays the SQL, and extracts the media volume.

## 5. Operations & Monitoring
- **Health Checks:** Caddy metrics and Docker Healthchecks are configured. If PostgreSQL hangs, Docker Compose automatically reboots the container.
- **Resource Constraints:** The `docker-compose.yml` explicitly caps CPU and Memory for both Node and Postgres to prevent memory leaks from starving the OS and crashing the VM.
