# VPS Deployment (current)

## Layout

- **VPS1 (production)**: `185.175.156.196` (`kuroha.org`, `api.kuroha.org`)
  - Ubuntu 22.04, Docker + Compose
  - Role: production runtime
  - Services: Caddy (80/443) -> local compose (`web` on `127.0.0.1:8080`, `api` on `127.0.0.1:8081`)
  - Compose: `/opt/kuroha/deploy/compose/staging.compose.yml` + `docker-compose.override.yml`
  - Env/secrets: `/opt/kuroha/deploy/compose/.env` (root-only, not in git)
  - Portainer Agent: `:9001` (restricted to VPS2 IP by iptables DOCKER-USER)
  - Backups: `/opt/kuroha/backup-db.sh` (pg_dump, daily 03:15 UTC, 14-day), `/opt/kuroha/backup-base.sh` (pg_basebackup, weekly Sun 03:45 UTC, 14-day), `/opt/kuroha/backup-offsite.sh` (sync dumps/base/WAL to R2 `s3://kuroha/backups/<host>/`, daily 03:30 UTC + Sun 04:00 UTC). WAL archiving enabled on VPS1 postgres (`archive_mode=on`, `archive_timeout=300`, WAL dir `/opt/backups/kuroha/wal`). Local PITR preparation + offsite copy to R2; still not managed HA/PITR.

- **VPS2 (staging + tools)**: `82.147.89.193` (`staging.kuroha.org`, `api-staging.kuroha.org`)
  - Ubuntu 24.04, Docker + Compose
  - Role: staging runtime + Portainer Server + local registry
  - Services: Caddy (80/443) -> local compose (`web` on `127.0.0.1:8080`, `api` on `127.0.0.1:8081`)
  - Compose: `/opt/kuroha/deploy/compose/staging.compose.yml` + `docker-compose.override.yml`
  - Env/secrets: `/opt/kuroha/deploy/compose/.env` (root-only, not in git)
  - Portainer Server: `https://portainer.kuroha.org` (Caddy -> localhost:9000; 8000/9000/9443 bound to localhost only)
  - Registry: `82.147.89.193:5000` (basic auth, restricted to VPS1/VPS2 by iptables DOCKER-USER)
  - Backups: `/opt/kuroha/backup-db.sh`, cron `25 3 * * * UTC`, 7-day retention

## DNS / TLS

- Cloudflare zone `kuroha.org` (proxied).
- `kuroha.org`, `api.kuroha.org`, `www` -> VPS1.
- `staging.kuroha.org`, `api-staging.kuroha.org`, `portainer.kuroha.org` -> VPS2.
- Origin TLS: Cloudflare Origin CA cert on both VPS (`/etc/kuroha/certs/`), Caddy terminates TLS.

## Security notes

- UFW enabled on both VPS: allow 22/80/443.
- Docker published app ports bound to localhost; Docker-bypass ports restricted with iptables `DOCKER-USER` where needed.
- `fail2ban` and `unattended-upgrades` enabled.
- No secrets in git. Registry password stored on VPS2 at `/opt/registry/auth/password.txt` (root-only).

## Image flow

- VPS2 build/push: `/opt/kuroha/deploy/compose/push-images.sh [staging]`
- Promote registry tag only: `/opt/kuroha/deploy/compose/promote-prod.sh` (`staging` -> `prod`, no deploy)
- VPS1 pull: `/opt/kuroha/deploy/compose/pull-prod.sh [prod]` then manual compose recreate with `--no-build`.

## Known caveats

- VPS2 staging images use a sharp stub workaround due old CPU (x86-64-v2 prebuilt issue). VPS1 prod builds native sharp.
- `useSecureCookies` is patched on VPS deploy copies (not committed) to trust HTTPS `BETTER_AUTH_URL`.
- Production DB is fresh (no data migration). Backups are local pg_dump only; no managed PITR/restore drill.

## App integrations (configured)

- **Resend**: configured on VPS1+VPS2 web (`RESEND_API_KEY`, `RESEND_FROM_EMAIL=KUROHA <noreply@kuroha.org>`). Sender/domain verification is managed in Resend (not in repo).
- **R2 object storage (S3-compatible)**: enabled on VPS1+VPS2 API (`STORAGE_DRIVER=s3`, bucket `kuroha`, Cloudflare R2 endpoint). Credentials are in VPS `.env` only. Staging and prod API images include S3 adapter (`03d02f1`); VPS2 API image is sharp-patched for old CPU.
