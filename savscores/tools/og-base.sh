#!/bin/sh
# The backgrounds of the pictures of a link to the Catalogue (og.php): og/base-it.png and og/base-en.png, drawn with Chrome
# from tools/og-base.php, as tools/og.sh of SavOffice draws the picture of each app. Run from the root of SavOffice.
cd "$(dirname "$0")/../.." || exit 1
C="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
T=$(mktemp -d)
for l in it en; do
  for v in '' icon; do
    php savscores/tools/og-base.php "$l" $v > "$T/$l$v.html" || exit 1
    "$C" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --allow-file-access-from-files --user-data-dir="$T/c" \
      --window-size=1200,630 --virtual-time-budget=3000 --screenshot="$PWD/savscores/og/base-$l${v:+-$v}.png" "file://$T/$l$v.html" 2>/dev/null
  done
done
rm -rf "$T"
