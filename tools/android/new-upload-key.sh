#!/usr/bin/env bash
# A new upload key for an Android app whose old one is lost (or its password is), for the reset request in Play Console
# (Test e rilascia › Integrità dell'app › Firma dell'app › Chiave di caricamento › Richiedi reimpostazione).
#   tools/android/new-upload-key.sh "<folder of the app's keys>" <file name>     e.g.
#   tools/android/new-upload-key.sh ~/…/Keys/"Connect Four" connectfour
# It asks for the new password (typed twice, never shown), then in that folder:
#   - moves the old <name>.jks and <name>.txt to <name>-old-<date>.jks/.txt (nothing is deleted)
#   - creates <name>.jks (PKCS12, RSA 4096, alias "upload", valid 30 years: Play wants it past 2033)
#   - writes <name>.txt in the usual format (password key / key-alias / password key-alias: in PKCS12 the key has the
#     keystore's password)
#   - exports upload_certificate.pem, the file to upload to Play Console
# The passwords reach keytool through the environment, never the command line.
set -euo pipefail
DIR=${1:?Usage: $0 "<folder of the app's keys>" <file name>}
NAME=${2:?Usage: $0 "<folder of the app's keys>" <file name>}
DIR="${DIR%/}"
[ -d "$DIR" ] || { echo "No folder $DIR"; exit 1; }
command -v keytool > /dev/null || { echo "keytool is missing (install a JDK)"; exit 1; }

read -r -s -p "New password of the upload key (at least 8 characters): " p1; echo
read -r -s -p "The same again: " p2; echo
[ "$p1" = "$p2" ] || { echo "The two passwords differ: nothing done"; exit 1; }
[ ${#p1} -ge 8 ] || { echo "Too short: at least 8 characters"; exit 1; }
read -r -p "Name on the certificate (e.g. Saverio Morelli): " cn
cn=${cn:-Saverio Morelli}

stamp=$(date +%Y%m%d-%H%M%S)
for ext in jks txt; do
  [ -f "$DIR/$NAME.$ext" ] && mv "$DIR/$NAME.$ext" "$DIR/$NAME-old-$stamp.$ext" && echo "· old $NAME.$ext → $NAME-old-$stamp.$ext"
done
[ -f "$DIR/upload_certificate.pem" ] && mv "$DIR/upload_certificate.pem" "$DIR/upload_certificate-old-$stamp.pem"

export KS_PASS=$p1
keytool -genkeypair -keystore "$DIR/$NAME.jks" -storetype PKCS12 -storepass:env KS_PASS -keypass:env KS_PASS \
  -alias upload -keyalg RSA -keysize 4096 -validity 10958 -dname "CN=$cn" > /dev/null 2>&1 \
  || { echo "keytool could not create the key"; exit 1; }
keytool -export -rfc -keystore "$DIR/$NAME.jks" -storepass:env KS_PASS -alias upload -file "$DIR/upload_certificate.pem" > /dev/null 2>&1 \
  || { echo "keytool could not export the certificate"; exit 1; }
umask 077
printf 'password key: %s\n\nkey-alias: upload\npassword key-alias: %s\n' "$p1" "$p1" > "$DIR/$NAME.txt"
unset p1 p2 KS_PASS

echo "✓ $NAME.jks (alias upload), $NAME.txt and upload_certificate.pem in $DIR"
keytool -printcert -file "$DIR/upload_certificate.pem" | grep -E "SHA1|SHA256" | sed 's/^/  /'
echo "Next: the reset request in Play Console with upload_certificate.pem; once Google approves it,"
echo "      tools/android/secrets-from-folder.sh \"$(dirname "$DIR")\" <app> to update the secrets."
