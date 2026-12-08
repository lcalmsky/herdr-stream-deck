#!/bin/sh
# Writes the herdr-shared copies named in herdr-shared.list into this repo, from the checkout in
# vendor/herdr-shared: a gallery install copies a mod folder as it stands, so the mods keep real
# files rather than links.
set -eu
REPO=$(cd "$(dirname "$0")/.." && pwd)
SHARED=${HERDR_SHARED:-$REPO/vendor/herdr-shared}
"$SHARED/tools/vendor.sh" --list "$REPO"
