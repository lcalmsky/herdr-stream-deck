#!/bin/sh
# Builds preview.png (2560x1600) and layouts/stream-deck.png plus layouts/stream-deck-demo.png
# (640x400) from one preview window that shows invented demo data only. Refuses while the screen
# is locked or another preview window is running.
set -eu
REPO=$(cd "$(dirname "$0")/../.." && pwd)
LAYOUT_NAME=stream-deck-demo

usage() {
  sed -n '2,4p' "$0" >&2
  exit 2
}

# A notification or a dialog over the window would be in the picture, and it could name a real
# session: the picture is taken only when nothing is over the window.
clear_of_overlays() {
  if ! verdict=$("$REPO/tools/preview.sh" status | python3 -I "$REPO/tools/preview/overlay-verdict.py" --expect none); then
    echo "render.sh: cannot read what is over the preview window; nothing written" >&2
    exit 1
  fi
  [ "$verdict" = ok ] || {
    echo "render.sh: something is shown over the preview window (a notification or a dialog); nothing written, run again" >&2
    exit 1
  }
}

picture_size() {
  sips -g pixelWidth -g pixelHeight "$1" | awk '/pixelWidth:/ {w=$2} /pixelHeight:/ {h=$2} END {print w " " h}'
}

require_16_10() {
  size=$(picture_size "$1")
  w=${size% *}; h=${size#* }
  case "${w}${h}" in ""|*[!0-9]*) echo "render.sh: cannot read the size of $1" >&2; exit 1 ;; esac
  if ! python3 -c 'import sys
w, h = float(sys.argv[1]), float(sys.argv[2])
sys.exit(0 if abs(w / h - 1.6) <= 0.016 else 1)' "$w" "$h"; then
    echo "render.sh: $1 is ${w}x${h}, not 16:10; nothing written" >&2
    exit 1
  fi
}

[ $# -eq 0 ] || usage

if ! console=$(ioreg -n Root -d1 -a 2>/dev/null) || [ -z "$console" ]; then
  echo "render.sh: cannot read the screen state (ioreg failed); not rendering blind" >&2
  exit 3
fi
case "$console" in
  *CGSSessionScreenIsLocked*) echo "render.sh: the screen is locked; unlock and run again" >&2; exit 3 ;;
esac

if "$REPO/tools/preview.sh" status >/dev/null 2>&1; then
  echo "render.sh: a preview window is already running; stop it with tools/preview.sh stop" >&2
  exit 1
fi

WORK=$(mktemp -d "${TMPDIR:-/tmp}/sdeck-render.XXXXXX")
STARTED=0
cleanup() {
  if [ "$STARTED" = 1 ]; then "$REPO/tools/preview.sh" stop >/dev/null 2>&1 || true; fi
  rm -rf "$WORK"
}
trap cleanup EXIT
trap 'exit 130' INT TERM HUP

# Sizes left by earlier preview sessions (a widened deck, a moved gap) would leak into the gallery picture.
TMP_DIR=${TMPDIR:-/tmp}
rm -rf "${SD_PREVIEW_HOME:-${TMP_DIR%/}/sdeck}/layouts/.state"
STARTED=1
SD_WINDOW=1440x900 "$REPO/tools/preview.sh" start "$LAYOUT_NAME"
/bin/sleep 6
"$REPO/tools/preview.sh" do overlay.close
/bin/sleep 2
clear_of_overlays
/bin/sleep 2
"$REPO/tools/preview.sh" shot "$WORK/preview.png"
clear_of_overlays
"$REPO/tools/preview.sh" stop >/dev/null 2>&1 || true
STARTED=0
require_16_10 "$WORK/preview.png"

mkdir -p "$REPO/layouts"
sips -z 1600 2560 "$WORK/preview.png" --out "$REPO/preview.png" >/dev/null
sips -z 400 640 "$WORK/preview.png" --out "$REPO/layouts/stream-deck.png" >/dev/null
cp "$REPO/layouts/stream-deck.png" "$REPO/layouts/stream-deck-demo.png"

echo "$REPO/preview.png"
sips -g pixelWidth -g pixelHeight "$REPO/preview.png"
echo "$REPO/layouts/stream-deck.png"
sips -g pixelWidth -g pixelHeight "$REPO/layouts/stream-deck.png"
echo "$REPO/layouts/stream-deck-demo.png"
sips -g pixelWidth -g pixelHeight "$REPO/layouts/stream-deck-demo.png"
