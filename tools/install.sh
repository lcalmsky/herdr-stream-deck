#!/bin/sh
# Copies the stream-deck layouts, theme and mods into the Herdr home
# (~/.config/herdr-app, or $HERDR_APP_HOME), merges the layout's keys, then checks every mod there.
set -eu
REPO=$(cd "$(dirname "$0")/.." && pwd)
HOME_DIR=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
MODS="stream-deck stream-deck-path stream-deck-pane stream-deck-demo-term stream-deck-demo-toast"
SHARED=${HERDR_SHARED:-$REPO/vendor/herdr-shared}
SHARED_HOME=${HERDR_SHARED_HOME:-$HOME/.local/share/herdr-shared}
# A gallery clone has no vendor/herdr-shared; the mods already hold its copies.
if [ -x "$SHARED/tools/vendor.sh" ]; then "$REPO/tools/sync-shared.sh"; else echo "skipped herdr-shared sync: no $SHARED"; fi
ARCHIVE=$(mktemp)
trap 'rm -f "$ARCHIVE"' EXIT
for mod in $MODS; do
  mkdir -p "$HOME_DIR/mods/$mod"
  # The tar below must write real files: a link into the shared home from the last install
  # would be written through. The link step at the end puts the links back.
  find "$HOME_DIR/mods/$mod" -maxdepth 1 -type l -lname "$SHARED_HOME/*" -exec rm -f {} +
  # gpui-kit.d.ts and jsconfig.json are written by Herdr itself; copying stale ones would shadow them.
  (cd "$REPO/mods/$mod" && tar cf "$ARCHIVE" --exclude gpui-kit.d.ts --exclude jsconfig.json .)
  tar xf "$ARCHIVE" -C "$HOME_DIR/mods/$mod"
done
chmod +x "$HOME_DIR/mods/stream-deck/scan.sh" "$HOME_DIR/mods/stream-deck/cca" "$HOME_DIR/mods/stream-deck/usage-tap.sh"
mkdir -p "$HOME_DIR/themes"
cp "$REPO/themes/stream-deck.json" "$HOME_DIR/themes/"
mkdir -p "$HOME_DIR/layouts"
for layout in stream-deck stream-deck-demo; do
  cp "$REPO/layouts/$layout.json" "$HOME_DIR/layouts/"
  if [ -f "$REPO/layouts/$layout.png" ]; then cp "$REPO/layouts/$layout.png" "$HOME_DIR/layouts/"; fi
done
if [ -f "$REPO/layouts/stream-deck.keys.json" ]; then
  python3 -I "$REPO/tools/merge-keys.py" "$HOME_DIR/keys.json" "$REPO/layouts/stream-deck.keys.json" --backup-tag stream-deck
fi
if [ -f "$SHARED/tools/link-installed.sh" ] && [ -d "$SHARED_HOME" ]; then
  REPO_REAL=$(cd "$REPO" && pwd -P)
  for mod in stream-deck; do
    # A folder resolving back into this checkout stays copies; linking it would symlink repo files.
    dir=$(cd "$HOME_DIR/mods/$mod" 2>/dev/null && pwd -P) || continue
    case $dir in "$REPO_REAL"|"$REPO_REAL"/*) continue ;; esac
    "$SHARED/tools/link-installed.sh" "$HOME_DIR/mods/$mod"
  done
fi
failed=0
for mod in $MODS; do
  [ -f "$HOME_DIR/mods/$mod/main.js" ] || continue
  herdr-app check "$HOME_DIR/mods/$mod" || failed=1
done
exit $failed
