#!/bin/sh
# The backgrounds of the pictures of shared links (include/og-card.php), drawn with Chrome from tools/og-card-base.php as
# tools/og.sh draws the picture of each app: assets/site/og/cards/<app>-<lang>.png (with room for the preview) and
# <app>-<lang>-icon.png (with the icon of the app instead), for the apps whose links have a picture of their own.
cd "$(dirname "$0")/.." || exit 1
C="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
T=$(mktemp -d)
mkdir -p assets/site/og/cards
for a in ${APPS:-savdocuments savspreadsheets savbooks savpresentations savdiagrams savwhiteboard savforms savschedules savcalendar savdrive savphotos savtrackers}; do
  for l in it en; do
    for v in '' icon; do
      php tools/og-card-base.php "$l" "$a" $v > "$T/$a-$l$v.html" || exit 1
      "$C" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --allow-file-access-from-files --user-data-dir="$T/c" \
        --window-size=1200,630 --virtual-time-budget=3000 --screenshot="$PWD/assets/site/og/cards/$a-$l${v:+-$v}.png" "file://$T/$a-$l$v.html" 2>/dev/null
    done
  done
done
rm -rf "$T"
