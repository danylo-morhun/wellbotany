# VPS deploy (cyber_Folks, Ubuntu 24.04)

What runs on the production server, kept here so it can be rebuilt.

- `wb-deploy` → `/usr/local/bin/wb-deploy` (run as `deploy`). Releases live in
  `/srv/wellbotany/releases/<sha>` (git worktrees of `/srv/wellbotany/repo`),
  `current` / `previous` are symlinks, env is `/srv/wellbotany/shared/.env.production.local`,
  hashed assets accumulate in `/srv/wellbotany/shared/static` (served by nginx).
- `wb-nightly-deploy` → `/usr/local/bin/`, with `wb-nightly-deploy.service` + `.timer` →
  `/etc/systemd/system/` (03:00 Warsaw): deploys `origin/main` when it differs from the live
  release, CI passed on it (GitHub API) and no new `prisma/migrations`; smoke test, rollback on
  failure. Log: `journalctl -u wb-nightly-deploy`.
- `wb-deploy-ssh` → `/usr/local/bin/wb-deploy-ssh`, forced command of the GitHub
  Actions key in `~deploy/.ssh/authorized_keys` (`command="…",restrict`).
- systemd: `wellbotany.service` (`next start` from `current` on 127.0.0.1:3000),
  `wb-pg-backup.timer` (nightly pg_dump), `wb-merchant-sync.timer` (daily Merchant resync),
  `wb-warm-cache.service` (renders every sitemap URL after each deploy; started by `wb-deploy`).
  `wb-payment-reminders.timer` (10:00 Warsaw → `/api/cron/payment-reminders`: reminder after 3 working
  days unpaid, shop summary when the extra 7 days end).
  `wb-review-requests.timer` (11:00 Warsaw → `/api/cron/review-requests`: one review request e-mail
  7 days after shipping, unless already asked; shipments older than 30 days are skipped).
  `wb-shipment-tracking.timer` (every 30 min 07–22 Warsaw → `/api/cron/shipment-tracking`: epaka
  parcel state → SHIPPED / DELIVERED, problem or not-handed-over alert e-mailed to the shop once).
  `wb-stock-alerts.timer` (every 30 min 08–21 Warsaw → `/api/cron/stock-alerts`: one "back in
  stock" e-mail per confirmed alert, then the alert is deleted; unconfirmed alerts go after 7 days).
  `wb-catalog-rank.timer` (04:30 Warsaw → `/api/cron/catalog-rank`: recomputes `Product.rankScore`,
  the default "Polecane" listing order; weights in `src/features/catalog/lib/rank.ts`).
- `wb-pg-backup` → `/usr/local/bin/wb-pg-backup`: dump → `/var/backups/wellbotany` (14 days)
  → B2 via rclone crypt; touches `.backup-ok` / `.offsite-ok`, which `/api/health` checks
  (`BACKUP_DIR` in the env file, Uptime alerts after 27 h).
- `wb-warm-cache` + `wb-warm-cache.service` → `/usr/local/bin/`, `/etc/systemd/system/`.
- Redis 7 (`redis-server`): localhost only, password, 128 MB, `volatile-lru`; settings in
  `/etc/redis/conf.d-wellbotany.conf` (included from `redis.conf`), URL = `REDIS_URL`.
- Kernel updates: unattended-upgrades reboots at 04:30 when needed (`52wellbotany-reboot`).
- nginx: TLS + proxy, `/_next/static/` from disk, gzip + Brotli (`libnginx-mod-http-brotli-filter`, `conf.d/11-brotli.conf`), `admin.wellbotany.pl` vhost.
- Media store (2026-12-17, off Cloudinary): image originals in `/srv/wellbotany/shared/media`
  (owner `deploy`), served by nginx at `/media/` (immutable; a file not there yet falls back to
  Cloudinary, header `X-Media-Source`). Admin uploads land in `media/uploads/<folder>/`
  (`/api/admin/media`, `MEDIA_DIR` from the drop-in `wellbotany-media.conf` →
  `/etc/systemd/system/wellbotany.service.d/media.conf`). `/media-v/<variant>/<path>` = JPEG
  renditions for feeds (Node, cached by nginx). `wb-media-pull` copied the Cloudinary originals.
- nginx: `/_next/image` (Next's optimizer resizes product photos) and the old `/img/<cloud>/image/upload/` URLs (now rewritten to `/media/`) are cached on disk (`/var/cache/nginx/wb-img`), surviving deploys. Files: `nginx/30-wellbotany-img.conf` → `conf.d/`, `nginx/wellbotany-img.conf` → `snippets/`, included in both shop server blocks. Check: `curl -sI -H "Accept: image/avif" "https://wellbotany.pl/_next/image?url=...&w=640&q=75"` shows `X-Cache: HIT` on the second call.

Deploys: nightly `wb-nightly-deploy.timer`; by hand `.github/workflows/deploy.yml` (also the
only path for migrations) or `scripts/deploy-prod.sh`.
Rollback: `ssh wb-vps wb-deploy rollback`.
