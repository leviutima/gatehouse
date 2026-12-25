#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
[ -f alerts.env ] || exit 0
. ./alerts.env
[ -n "${NTFY_TOPIC:-}" ] || exit 0

jq -n --arg topic "$NTFY_TOPIC" --arg title "$1" --arg message "$2" --argjson priority "${3:-3}" \
  '{topic: $topic, title: $title, message: $message, priority: $priority}' |
  curl -fsS -m 15 --retry 2 -o /dev/null -d @- "${NTFY_URL:-https://ntfy.sh}/"
