#!/usr/bin/env bash
# SavOffice for Android — builds the apps on this computer.
#   mobile/android/build.sh                 every app, debug APKs (signed with the debug key of this computer)
#   mobile/android/build.sh release         every app, release APKs and AABs, signed with the key of each app:
#                                                     SAVOFFICE_KEYS=<keys folder> (<Name>/<slug>.jks and <slug>.txt,
#                                                     tools/android/savoffice-keys.sh); the passwords go to Gradle in a
#                                                     temporary file outside the checkout, deleted at once
#   mobile/android/build.sh debug savnotes savdrive
# Gradle builds in $BUILD_ROOT and the files are copied to $OUT (<slug>-<version>.apk, .aab), both outside the checkout:
# it reaches the web server, and what Gradle keeps for a release build holds the passwords of the key.
# Needs the Android SDK (ANDROID_HOME, default ~/Library/Android/sdk), a JDK 17+ (JAVA_HOME) and Gradle 8.13 (gradle in
# PATH, or the copy that Android Studio keeps in ~/.gradle/wrapper/dists).
set -euo pipefail
cd "$(dirname "$0")"
HERE=$(pwd)
kind=${1:-debug}; [ $# -gt 0 ] && shift
[ "$kind" = debug ] || [ "$kind" = release ] || { echo "Usage: $0 [debug|release] [app…]"; exit 1; }
apps=("$@")
[ ${#apps[@]} -gt 0 ] || apps=($(ls -d sav*/app/build.gradle.kts | cut -d/ -f1))
export ANDROID_HOME=${ANDROID_HOME:-$HOME/Library/Android/sdk}
GRADLE=$(command -v gradle || ls -d "$HOME"/.gradle/wrapper/dists/gradle-8.13-bin/*/gradle-8.13/bin/gradle 2>/dev/null | head -1)
[ -x "$GRADLE" ] || { echo "Gradle 8.13 is missing (brew install gradle, or open one project in Android Studio once)"; exit 1; }
OUT=${OUT:-$HOME/SavOffice-Android}
BUILD_ROOT=${BUILD_ROOT:-${TMPDIR:-/tmp}/savoffice-android-build}
mkdir -p "$OUT"
task=$([ "$kind" = debug ] && echo assembleDebug || echo "assembleRelease bundleRelease")
if [ "$kind" = release ]; then
  [ -d "${SAVOFFICE_KEYS:-}" ] || { echo "SAVOFFICE_KEYS=<keys folder> is needed for release builds"; exit 1; }
  SECRET_DIR=$(mktemp -d); chmod 700 "$SECRET_DIR"
  trap 'rm -rf "$SECRET_DIR"' EXIT
fi
field() { awk -v k="$2" '{ i=index($0,":"); if (i && tolower(substr($0,1,i-1))==k) { v=substr($0,i+1); gsub(/^[ \t]+|[ \t\r]+$/,"",v); print v; exit } }' "$1"; }
# the name an app had before a rename, whose folder of keys may still be called so (SavNotebooks was SavNotes)
former() { case "$1" in savnotes) echo SavNotes ;; esac; }
signing() { # $1 app → -Pkeystore=<temporary properties>
  local name dir props old
  name=$(grep -o '<string name="app_name"[^>]*>[^<]*' "$1/app/src/main/res/values/strings.xml" | sed 's/.*>//')
  dir="$SAVOFFICE_KEYS/$name"
  old=$(former "$1")
  if [ ! -d "$dir" ] && [ -n "$old" ] && [ -d "$SAVOFFICE_KEYS/$old" ]; then dir="$SAVOFFICE_KEYS/$old"; fi
  [ -f "$dir/$1.jks" ] && [ -f "$dir/$1.txt" ] || { echo "no key for $1 in $dir" >&2; return 1; }
  props="$SECRET_DIR/$1.properties"
  ( umask 077; printf 'storeFile=%s\nstorePassword=%s\nkeyAlias=%s\nkeyPassword=%s\n' "$dir/$1.jks" "$(field "$dir/$1.txt" 'password key')" "$(field "$dir/$1.txt" 'key-alias')" "$(field "$dir/$1.txt" 'password key-alias')" > "$props" )
  echo "-Pkeystore=$props"
}
BT="$ANDROID_HOME/build-tools/$(ls "$ANDROID_HOME/build-tools" | sort -V | tail -1)"
failed=()
for app in "${apps[@]}"; do
  echo "== $app ($kind)"
  [ -f "$app/local.properties" ] || echo "sdk.dir=$ANDROID_HOME" > "$app/local.properties"
  name=$(grep -o '<string name="app_name"[^>]*>[^<]*' "$app/app/src/main/res/values/strings.xml" | sed 's/.*>//')
  outputs="$BUILD_ROOT/$name/app/outputs"
  sign=""
  if [ "$kind" = release ]; then sign=$(signing "$app") || { failed+=("$app"); continue; }; fi
  if (cd "$app" && "$GRADLE" $task $sign -PbuildRoot="$BUILD_ROOT" --console=plain -q); then
    [ -n "$sign" ] && rm -f "${sign#-Pkeystore=}"
    v=$(grep -o 'versionName = "[^"]*"' "$app/app/build.gradle.kts" | cut -d'"' -f2)
    apk=$(ls "$outputs"/apk/$kind/*.apk | head -1)
    if [ "$kind" = release ]; then
      case "$apk" in *unsigned*) echo "✗ $app: unsigned"; failed+=("$app"); continue;; esac
      "$BT/apksigner" verify "$apk" || { failed+=("$app"); continue; }
      cp "$apk" "$OUT/$app-$v.apk"
      cp "$(ls "$outputs"/bundle/release/*.aab | head -1)" "$OUT/$app-$v.aab"
    else
      cp "$apk" "$OUT/$app-$v-debug.apk"
    fi
  else
    [ -n "$sign" ] && rm -f "${sign#-Pkeystore=}"
    failed+=("$app")
  fi
done
echo
ls -1 "$OUT"
[ ${#failed[@]} -eq 0 ] || { echo "FAILED: ${failed[*]}"; exit 1; }
