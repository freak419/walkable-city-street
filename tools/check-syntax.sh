#!/bin/bash
# Syntax check of every module (as ES modules: plain `node --check file.js` does not parse them as modules here).
cd "$(dirname "$0")/.."; T=$(mktemp -d); bad=0
for f in projects.js js/*.js tools/*.mjs; do cp "$f" "$T/x.mjs"; node --check "$T/x.mjs" 2>&1 | grep -q . && { echo "SYNTAX: $f"; node --check "$T/x.mjs" 2>&1 | head -4; bad=1; }; done
rm -rf "$T"; [ $bad = 0 ] && echo "syntax ok"; exit $bad
