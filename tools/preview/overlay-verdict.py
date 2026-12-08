#!/usr/bin/env python3
# What `tools/preview.sh status` reports over the preview window, as one word: ok when nothing is
# over it, other when something is. Exits non-zero when the status cannot be read.
#   overlay-verdict.py [--expect none] < status.json
import json
import sys


def main(argv):
    if argv and (len(argv) != 2 or argv[0] != "--expect" or argv[1] != "none"):
        sys.stderr.write("overlay-verdict.py: usage: overlay-verdict.py [--expect none]\n")
        return 2
    try:
        overlays = json.load(sys.stdin)["overlays"]
        if not isinstance(overlays, list):
            return 2
    except (KeyError, TypeError, ValueError):
        return 2
    names = []
    for entry in overlays:
        if isinstance(entry, str):
            names.append(entry)
        elif isinstance(entry, dict):
            names.append(entry.get("mod") or entry.get("name") or "?")
        else:
            names.append("?")
    print("other" if names else "ok")
    return 0


sys.exit(main(sys.argv[1:]))
