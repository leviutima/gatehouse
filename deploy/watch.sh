#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
[ -f alerts.env ] || exit 0
. ./alerts.env
[ -n "${NTFY_TOPIC:-}" ] || exit 0

FAILURES_TO_ALERT=3
DISK_LIMIT=90
HEARTBEAT_EVERY=600
SILENCE_MINUTES=25
now=$(date +%s)
mkdir -p .watch

value() { grep -E "^$1=" .env | tail -n 1 | cut -d= -f2-; }

report() {
  local name=$1 healthy=$2 problem=$3 recovered=$4 failures
  if [ "$healthy" = yes ]; then
    if [ -f ".watch/$name.alerted" ]; then
      ./notify.sh "Tudo certo de novo" "$recovered" 3 && rm -f ".watch/$name.alerted"
    fi
    rm -f ".watch/$name.failures"
    return 0
  fi
  failures=$(($(cat ".watch/$name.failures" 2>/dev/null || echo 0) + 1))
  echo "$failures" > ".watch/$name.failures"
  echo "$name failed $failures time(s)"
  if [ "$failures" -ge "$FAILURES_TO_ALERT" ] && [ ! -f ".watch/$name.alerted" ]; then
    ./notify.sh "Problema no Gatehouse" "$problem" 5 && touch ".watch/$name.alerted"
  fi
}

answers() { curl -fsS -m 10 -o /dev/null "$1" 2>/dev/null && echo yes || echo no; }

report login "$(answers "$(value GATEHOUSE_ISSUER)/health/ready")" \
  "O login não está respondendo há $FAILURES_TO_ALERT minutos." "O login voltou a responder."
report console "$(answers "$(value GATEHOUSE_ADMIN_CONSOLE_URL)/config.js")" \
  "O console não está respondendo há $FAILURES_TO_ALERT minutos." "O console voltou a responder."

used=$(df --output=pcent / | tail -n 1 | tr -dc 0-9)
if [ "$used" -lt "$DISK_LIMIT" ]; then disk=yes; else disk=no; fi
report disk "$disk" "O disco do servidor está $used% cheio." "O disco do servidor voltou a ter espaço."

last=$(cat .watch/heartbeat 2>/dev/null || echo "$now")
if [ ! -f .watch/heartbeat ] || [ $((now - last)) -ge "$HEARTBEAT_EVERY" ]; then
  curl -fsS -m 15 -o /dev/null -H "Delay: ${SILENCE_MINUTES}m" -H "Priority: 5" -H "Title: Servidor sem sinal" \
    -d "O servidor não dá sinal há $SILENCE_MINUTES minutos. Ele pode estar desligado ou sem internet." \
    "${NTFY_URL:-https://ntfy.sh}/$NTFY_TOPIC/heartbeat"
  echo "$now" > .watch/heartbeat
  if [ $((now - last)) -gt $((SILENCE_MINUTES * 60)) ]; then
    ./notify.sh "Servidor de volta" "O servidor voltou a dar sinal." 3
  fi
fi
