#!/usr/bin/env bash
set -euo pipefail

panel="$(dirname "$(readlink -f "$0")")/panel"
if [ -n "${TMUX:-}" ]; then exec python3 "$panel"; fi
exec tmux new-session -A -s painel "python3 '$panel'" \; set-option status off
