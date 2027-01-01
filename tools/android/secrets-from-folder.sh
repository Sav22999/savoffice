#!/usr/bin/env bash
# Stores the signing keys of the Android apps as secrets of the repository (for .github/workflows/savoffice-android.yml),
# reading them from a folder with one subfolder per app, each with its .jks and a .txt like:
#     password key: <password of the keystore>
#     key-alias: <alias>
#     password key-alias: <password of the key>
#   tools/android/secrets-from-folder.sh "<keys folder>" [app…]      (no app: the 23 of the suite)
# Nothing is printed, written to disk or put in the repository: the values go to gh through stdin and are checked with
# keytool first (the passwords reach keytool through the environment, not the command line).
set -euo pipefail
KEYS=${1:?Usage: $0 "<keys folder>" [app…]}
shift
cd "$(dirname "$0")/../.."
command -v gh > /dev/null || { echo "gh is missing (brew install gh, then gh auth login)"; exit 1; }
command -v keytool > /dev/null || { echo "keytool is missing (install a JDK)"; exit 1; }
REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner)
# The secrets go to two environments of the repository, which only the jobs of main can read: each of them, and the
# repository itself, holds at most 100 secrets. The apps of the second one: the same list as in the workflow
env_of() { case "$1" in savoffice|savscores|savtrackers|savinvites|savclasses|savchats) echo savoffice-android-2 ;; *) echo savoffice-android ;; esac; }

# the name an app had before a rename, whose folder of keys may still be called so (SavNotebooks was SavNotes)
former() { case "$1" in savnotes) echo SavNotes ;; esac; }
# app folder in this repository → its subfolder in the keys folder (<Name>, or its former name when only that one is there)
folder() {
  local n o
  case "$1" in
    sav*) n=$(grep -o '<string name="app_name"[^>]*>[^<]*' "mobile/android/$1/app/src/main/res/values/strings.xml" 2>/dev/null | sed 's/.*>//')
          o=$(former "$1")
          if [ ! -d "$KEYS/$n" ] && [ -n "$o" ] && [ -d "$KEYS/$o" ]; then n=$o; fi
          echo "$n" ;;
    *) echo "" ;;
  esac
}
# value after "<label>:" in the .txt (first match, spaces around trimmed)
field() { awk -v k="$2" 'BEGIN{IGNORECASE=1} { i=index($0,":"); if (i && tolower(substr($0,1,i-1))==k) { v=substr($0,i+1); gsub(/^[ \t]+|[ \t\r]+$/,"",v); print v; exit } }' "$1"; }

[ $# -gt 0 ] || set -- $(ls -d mobile/android/sav*/app/build.gradle.kts | cut -d/ -f3)
ok=0
for app in "$@"; do
  sub=$(folder "$app")
  dir="$KEYS/$sub"
  [ -n "$sub" ] && [ -d "$dir" ] || { echo "✗ $app: no folder for it in $KEYS"; continue; }
  # the current key: the files kept by new-upload-key.sh as <name>-old-<date> are left out
  jks=$(ls "$dir"/*.jks 2>/dev/null | grep -v -- '-old-' | head -1 || true)
  txt=$(ls "$dir"/*.txt 2>/dev/null | grep -v -- '-old-' | head -1 || true)
  [ -f "$jks" ] && [ -f "$txt" ] || { echo "✗ $app: .jks or .txt missing in $dir"; continue; }
  store=$(field "$txt" "password key")
  alias=$(field "$txt" "key-alias")
  key=$(field "$txt" "password key-alias")
  [ -n "$store" ] && [ -n "$alias" ] || { echo "✗ $app: 'password key' or 'key-alias' missing in $(basename "$txt")"; continue; }
  [ -n "$key" ] || key=$store
  if ! KS_PASS=$store keytool -list -keystore "$jks" -storepass:env KS_PASS -alias "$alias" > /dev/null 2>&1; then
    echo "✗ $app: keytool refuses the password or the alias of $(basename "$jks")"; continue
  fi
  P=$(echo "$app" | tr 'a-z-' 'A-Z_')
  WHERE=(--repo "$REPO" --env "$(env_of "$app")")
  base64 -i "$jks" | gh secret set "${P}_KEYSTORE_BASE64" "${WHERE[@]}"
  printf %s "$store" | gh secret set "${P}_KEYSTORE_PASSWORD" "${WHERE[@]}"
  printf %s "$alias" | gh secret set "${P}_KEY_ALIAS" "${WHERE[@]}"
  printf %s "$key" | gh secret set "${P}_KEY_PASSWORD" "${WHERE[@]}"
  echo "✓ $app: ${P}_KEYSTORE_BASE64, _KEYSTORE_PASSWORD, _KEY_ALIAS, _KEY_PASSWORD"
  ok=$((ok + 1))
done
unset store key
echo
echo "$ok app(s) stored. Build: gh workflow run savoffice-android.yml -f apps=savnotes"
