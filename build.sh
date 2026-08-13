#!/usr/bin/env bash
# Build script for the Sq1 Notation Chrome extension.
# Produces dist/ with minified source and a ready-to-upload .zip.
set -euo pipefail

cd "$(dirname "$0")"

SRC="."            # source directory (repo root)
BUILD="dist/build" # staging area with the packaged extension
ZIP="dist/sq1-notation-chrome-extension.zip"

# --- tools ---------------------------------------------------------------
JS_MINIFIER=""
for c in terser "npx --yes terser"; do
  if command -v ${c%% *} >/dev/null 2>&1 || [[ "$c" == npx* ]]; then
    JS_MINIFIER="$c"
    break
  fi
done
[[ -n "$JS_MINIFIER" ]] || { echo "ERROR: terser not found"; exit 1; }

CSS_MINIFIER=""
for c in csso "csso-cli" "npx --yes csso-cli"; do
  if command -v ${c%% *} >/dev/null 2>&1 || [[ "$c" == npx* ]]; then
    CSS_MINIFIER="$c"
    break
  fi
done

# --- stage ----------------------------------------------------------------
rm -rf dist
mkdir -p "$BUILD"

# Minify JS
for f in content.js popup.js; do
  echo "minifying $f"
  $JS_MINIFIER "$f" -o "$BUILD/$f" --comments false
done

# Minify CSS (fallback: basic minifier if csso unavailable/offline)
for f in content.css popup.css; do
  if [[ -n "$CSS_MINIFIER" ]]; then
    echo "minifying $f (csso)"
    if [[ "$CSS_MINIFIER" == *csso-cli* ]]; then
      $CSS_MINIFIER "$f" -o "$BUILD/$f" 2>/dev/null || \
        node - "$f" "$BUILD/$f" <<'EOF'
const [src, dst] = process.argv.slice(2);
const fs = require("fs");
const css = fs.readFileSync(src, "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\s+/g, " ")
  .trim();
fs.writeFileSync(dst, css);
EOF
    else
      $CSS_MINIFIER "$f" --output "$BUILD/$f"
    fi
  else
    echo "minifying $f (basic)"
    node - "$f" "$BUILD/$f" <<'EOF'
const [src, dst] = process.argv.slice(2);
const fs = require("fs");
const css = fs.readFileSync(src, "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\s+/g, " ")
  .trim();
fs.writeFileSync(dst, css);
EOF
  fi
done

# Copy non-minified assets unchanged
cp manifest.json "$BUILD/"
cp popup.html "$BUILD/"
cp README.md "$BUILD/"
for i in icon16.png icon48.png icon128.png; do cp "$i" "$BUILD/"; done
cp kompact-font.ttf "$BUILD/"

# --- package ---------------------------------------------------------------
mkdir -p dist
(cd "$BUILD" && zip -rq "../sq1-notation-chrome-extension.zip" .)

echo
echo "Build complete:"
du -h "$ZIP" | cut -f1
echo "  $ZIP"
echo
echo "Verify in Chrome: chrome://extensions -> Load unpacked -> select:"
echo "  $BUILD"
