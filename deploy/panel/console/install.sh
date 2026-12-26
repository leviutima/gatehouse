#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
FONT=/usr/share/consolefonts/Uni2-Terminus16.psf.gz
SHARE=/usr/local/share/consolefonts
CONFIG=/etc/default/console-setup

mkdir -p "$SHARE"
python3 font.py "$FONT" "$SHARE/gatehouse-panel.psf.gz"
install -m 644 colors.vtrgb "$SHARE/gatehouse-panel.vtrgb"

[ -e "$CONFIG.before-panel" ] || cp -p "$CONFIG" "$CONFIG.before-panel"
sed -i '/^FONT=/d' "$CONFIG"
echo 'FONT="gatehouse-panel.psf.gz"' >> "$CONFIG"
setupcon --save-only

update-alternatives --install /etc/vtrgb vtrgb "$SHARE/gatehouse-panel.vtrgb" 100
update-alternatives --set vtrgb "$SHARE/gatehouse-panel.vtrgb"

for terminal in /dev/tty[1-6]; do
  setfont -C "$terminal" "$SHARE/gatehouse-panel.psf.gz" || true
done
setvtrgb /etc/vtrgb
