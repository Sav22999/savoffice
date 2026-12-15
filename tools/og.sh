#!/bin/sh
# Draws the pictures of a shared link with Chrome, from tools/og.php: assets/site/og-it.png and og-en.png (og.png is the
# English one, for links without a language).
cd "$(dirname "$0")/.." || exit 1
C="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
T=$(mktemp -d)
for l in it en; do
  php tools/og.php "$l" > "$T/$l.html" || exit 1
  "$C" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --allow-file-access-from-files --user-data-dir="$T/c" \
    --window-size=1200,630 --virtual-time-budget=3000 --screenshot="$PWD/assets/site/og-$l.png" "file://$T/$l.html" 2>/dev/null
done
cp assets/site/og-en.png assets/site/og.png
rm -rf "$T"
