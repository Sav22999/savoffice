#!/usr/bin/env bash
# The upload keys of the Android apps of SavOffice (mobile/android), one per app, made where the keys of the
# other apps are kept and in the same format (see new-upload-key.sh):
#   tools/android/savoffice-keys.sh "<keys folder>" [app…]       (no app: the 24 apps of the suite, and SavOffice)
# For each app without a key, in "<keys folder>/<Name>" (SavNotebooks, SavDrive…):
#   - <slug>.jks  PKCS12, RSA 4096, alias "upload", valid 30 years (Play wants it past 2033)
#   - <slug>.txt  "password key / key-alias / password key-alias", the password made at random here, never shown
#   - upload_certificate.pem, for Play Console
# An app that already has a key is left alone. Then, with --secrets, the four secrets of each app go to the repository
# (secrets-from-folder.sh: <SLUG>_KEYSTORE_BASE64, _KEYSTORE_PASSWORD, _KEY_ALIAS, _KEY_PASSWORD), in the environment
# savoffice-android of the repository (readable only by jobs on main; .github/workflows/savoffice-android.yml).
# Last, it prints the SHA-256 of every certificate: mobile/android/certificates.txt keeps them, so that the
# apps trust each other (they share the sign-in only with apps signed by these keys: core/SessionProvider).
set -euo pipefail
KEYS=${1:?Usage: $0 "<keys folder>" [--secrets] [app…]}
shift
cd "$(dirname "$0")/../.."
secrets=0
apps=()
for a in "$@"; do [ "$a" = --secrets ] && secrets=1 || apps+=("$a"); done
[ ${#apps[@]} -gt 0 ] || apps=($(ls -d mobile/android/sav*/app/build.gradle.kts | cut -d/ -f3))
command -v keytool > /dev/null || { echo "keytool is missing (install a JDK)"; exit 1; }
command -v openssl > /dev/null || { echo "openssl is missing"; exit 1; }

name_of() { grep -o '<string name="app_name"[^>]*>[^<]*' "mobile/android/$1/app/src/main/res/values/strings.xml" | sed 's/.*>//'; }
# the name an app had before a rename, whose folder of keys may still be called so (SavNotebooks was SavNotes)
former() { case "$1" in savnotes) echo SavNotes ;; esac; }
# the folder of the key of an app: <Name>, or its former name when only that one is there
key_dir() { local n o; n=$(name_of "$1"); o=$(former "$1"); if [ ! -d "$KEYS/$n" ] && [ -n "$o" ] && [ -d "$KEYS/$o" ]; then n=$o; fi; echo "$KEYS/$n"; }

for app in "${apps[@]}"; do
  name=$(name_of "$app")
  [ -n "$name" ] || { echo "✗ $app: not an app of mobile/android"; continue; }
  dir=$(key_dir "$app")
  if [ -f "$dir/$app.jks" ]; then echo "· $name: a key is already there, left alone"; continue; fi
  mkdir -p "$dir"
  umask 077
  KS_PASS=$(openssl rand -base64 33 | tr -d '/+=\n' | cut -c1-32)
  export KS_PASS
  keytool -genkeypair -keystore "$dir/$app.jks" -storetype PKCS12 -storepass:env KS_PASS -keypass:env KS_PASS \
    -alias upload -keyalg RSA -keysize 4096 -validity 10958 -dname "CN=Saverio Morelli, O=SavOffice, C=IT" > /dev/null 2>&1 \
    || { echo "✗ $name: keytool could not create the key"; unset KS_PASS; continue; }
  keytool -export -rfc -keystore "$dir/$app.jks" -storepass:env KS_PASS -alias upload -file "$dir/upload_certificate.pem" > /dev/null 2>&1
  printf 'password key: %s\n\nkey-alias: upload\npassword key-alias: %s\n' "$KS_PASS" "$KS_PASS" > "$dir/$app.txt"
  unset KS_PASS
  echo "✓ $name: $app.jks, $app.txt, upload_certificate.pem"
done

if [ $secrets = 1 ]; then SECRETS_ENV=savoffice-android tools/android/secrets-from-folder.sh "$KEYS" "${apps[@]}"; fi

echo
echo "SHA-256 of the certificates (mobile/android/certificates.txt):"
for app in "${apps[@]}"; do
  dir=$(key_dir "$app")
  [ -f "$dir/upload_certificate.pem" ] || continue
  sha=$(keytool -printcert -file "$dir/upload_certificate.pem" | awk '/SHA256:/{print $2}')
  echo "$sha $app upload"
done
