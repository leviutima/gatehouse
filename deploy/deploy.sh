#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
export TAG="${1:?usage: ./deploy.sh <image tag>}"
BACKUPS_TO_KEEP=10

exec 9>.deploy.lock
flock -n 9 || { echo "Another deploy is running"; exit 75; }

is_running() {
  docker compose ps --status running --services | grep -qx "backend-$1"
}

is_healthy() {
  [ "$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q "$1")")" = healthy ]
}

old=$(cat .active 2>/dev/null || true)
if [ -z "$old" ] || ! is_running "$old"; then
  old=""
  for slot in blue green; do
    if is_running "$slot"; then old=$slot; fi
  done
fi
if [ "$old" = blue ]; then new=green; else new=blue; fi
echo "Active: ${old:-none}. Deploying $TAG to $new."

if [ "${SKIP_PULL:-}" != 1 ]; then
  docker compose pull --quiet "backend-$new" "console-$new" migrate
fi
docker compose up -d --no-recreate --wait postgres

if [ -n "$old" ]; then
  mkdir -p backups
  chmod 700 backups
  backup="backups/$(date -u +%Y%m%dT%H%M%SZ).dump"
  docker compose exec -T postgres pg_dump -U gatehouse -Fc gatehouse > "$backup.part"
  mv "$backup.part" "$backup"
  ls -1 backups/*.dump | sort -r | tail -n "+$((BACKUPS_TO_KEEP + 1))" | xargs -r rm --
  echo "Backup: $backup"
fi

docker compose run --rm -T migrate

for service in "backend-$new" "console-$new"; do
  if ! docker compose up -d --no-deps --wait --wait-timeout 90 "$service" || ! is_healthy "$service"; then
    docker compose logs --no-color --tail 40 "$service" || true
    docker compose stop "backend-$new" "console-$new"
    echo "$TAG did not become healthy. ${old:-Nothing} is still serving."
    exit 1
  fi
done

sleep 3
echo "$new" > .active
echo "$TAG" > .tag
if [ -n "$old" ]; then
  docker compose stop "backend-$old" "console-$old"
fi
echo "$TAG is live on $new."
