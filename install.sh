#!/bin/bash
set -e

EXT_DIR="$HOME/.local/share/gnome-shell/extensions/focus@zonca.org"
SRC_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "Collegamento estensione in $EXT_DIR"
rm -rf "$EXT_DIR"
ln -s "$SRC_DIR" "$EXT_DIR"

echo "Attivazione estensione..."
gnome-extensions enable focus@zonca.org 2>/dev/null || true

echo ""
echo "Fatto. Se l'estensione non appare subito:"
echo "  - Su X11:    premi Alt+F2, scrivi 'r', invio (riavvia GNOME Shell)"
echo "  - Su Wayland: esci e rientra nella sessione"
echo ""
echo "Oppure esegui:"
echo "  gnome-extensions enable focus@zonca.org"
