#!/usr/bin/env bash
# =============================================================================
# ZikriyonAI — EC2 idle auto-stop
# -----------------------------------------------------------------------------
# Agar pichle IDLE_MINUTES (default 30) minutes me koi API/chat request nahi aaya
# to machine ko cleanly shutdown kar deta hai (EC2 → Stop → $0/hr compute).
# Boot ke baad GRACE_MINUTES (default 5) ka grace period hota hai, taaki server
# start hote hi band na ho jaye.
#
# Install (EC2 par):
#   sudo cp deploy/auto-stop-idle.sh /opt/atomicarc/auto-stop-idle.sh
#   sudo chmod +x /opt/atomicarc/auto-stop-idle.sh
#   ( sudo crontab -l 2>/dev/null; echo "*/5 * * * * /opt/atomicarc/auto-stop-idle.sh >> /var/log/auto-stop-idle.log 2>&1" ) | sudo crontab -
#
# Env overrides:
#   IDLE_MINUTES=30  GRACE_MINUTES=5  APP_DIR=/opt/atomicarc
#   DB_PATH=/data/gateway.db  LOG_FILE=/opt/atomicarc/logs/atomicarc-gateway.log
#   DRY_RUN=1   (shutdown ke bina sirf print kare — testing ke liye)
# =============================================================================
set -euo pipefail

IDLE_MINUTES="${IDLE_MINUTES:-30}"
GRACE_MINUTES="${GRACE_MINUTES:-5}"
APP_DIR="${APP_DIR:-/opt/atomicarc}"
DB_PATH="${DB_PATH:-/data/gateway.db}"
LOG_FILE="${LOG_FILE:-$APP_DIR/logs/atomicarc-gateway.log}"
DRY_RUN="${DRY_RUN:-0}"

log() { printf '%s [auto-stop] %s\n' "$(date -Is)" "$*"; }

now="$(date +%s)"
uptime_s="$(awk '{print int($1)}' /proc/uptime 2>/dev/null || echo 0)"

# 1) startup grace period
if [ "$uptime_s" -lt $((GRACE_MINUTES * 60)) ]; then
  log "boot ke ${uptime_s}s baad — grace period (${GRACE_MINUTES}m), kuch nahi karte"
  exit 0
fi

# 2) last API/chat request kab aaya?
last=""

# 2a) gateway ka SQLite usage_logs table (primary source)
if command -v sqlite3 >/dev/null 2>&1 && [ -r "$DB_PATH" ]; then
  raw="$(sqlite3 -readonly "$DB_PATH" \
    "SELECT COALESCE(MAX(created_at), 0) FROM usage_logs;" 2>/dev/null || true)"
  if [ -n "$raw" ] && [ "$raw" != "0" ]; then
    case "$raw" in
      ''|*[!0-9]*) # ISO string ya datetime
        last="$(date -d "$raw" +%s 2>/dev/null || true)" ;;
      *)
        if [ "$raw" -gt 9999999999 ]; then last=$((raw / 1000)); else last="$raw"; fi ;;
    esac
  fi
fi

# 2b) fallback: gateway log file ka last modification time
if [ -z "${last:-}" ] && [ -r "$LOG_FILE" ]; then
  last="$(stat -c %Y "$LOG_FILE" 2>/dev/null || true)"
fi

# 2c) kuch bhi na mile to boot time ko "last activity" maano
if [ -z "${last:-}" ]; then
  last=$((now - uptime_s))
fi

idle_for=$((now - last))
idle_limit=$((IDLE_MINUTES * 60))

log "last activity: $(date -Is -d "@$last") · idle ${idle_for}s / limit ${idle_limit}s"

if [ "$idle_for" -lt "$idle_limit" ]; then
  exit 0
fi

log "idle limit cross — EC2 stop kar rahe hain"
if [ "$DRY_RUN" = "1" ]; then
  log "DRY_RUN=1 — shutdown skip"
  exit 0
fi

# sudoers me NOPASSWD ho ya script root se chale (cron root me hota hai)
if [ "$(id -u)" -eq 0 ]; then
  shutdown -h now
else
  sudo -n shutdown -h now
fi
