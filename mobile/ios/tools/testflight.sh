#!/bin/bash
# testflight.sh <app> <build>: archives an app of SavOffice for iPhone and iPad (savoffice, savdrive…) and uploads it to App
# Store Connect, for TestFlight. Nothing is sent to App Review. KEEP=<folder> uploads nothing and leaves the signed file there.
# It needs APPLE_API_KEY_ID, APPLE_API_ISSUER_ID and APPLE_API_KEY (the path of the .p8).
set -euo pipefail
slug=$1 number=$2 team=JS634X6NCZ
here=$(cd "$(dirname "$0")/.." && pwd); project="$here/SavOffice.xcodeproj"
scheme=$(xcodebuild -list -json -project "$project" 2>/dev/null | jq -r --arg s "$slug" '.project.schemes[] | select(ascii_downcase == $s)')
[ -n "$scheme" ] || { echo "no app $slug" >&2; exit 1; }
key=(-allowProvisioningUpdates -authenticationKeyID "$APPLE_API_KEY_ID" -authenticationKeyIssuerID "$APPLE_API_ISSUER_ID" -authenticationKeyPath "$APPLE_API_KEY")
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
cat > "$work/export.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>method</key><string>app-store-connect</string><key>destination</key><string>$([ -n "${KEEP:-}" ] && echo export || echo upload)</string><key>teamID</key><string>$team</string><key>signingStyle</key><string>automatic</string><key>manageAppVersionAndBuildNumber</key><false/></dict></plist>
PLIST

# Not signed by Xcode here, which would want a registered device: the signature of the App Store comes with the export, and takes
# the entitlements from the one put by hand. Without a signature Xcode does not know AppIdentifierPrefix, which is also in Info.plist.
xcodebuild -quiet -project "$project" -scheme "$scheme" -configuration Release -destination 'generic/platform=iOS' -derivedDataPath "${DERIVED:-$work/dd}" \
  -archivePath "$work/app.xcarchive" CURRENT_PROJECT_VERSION="$number" CODE_SIGNING_ALLOWED=NO AppIdentifierPrefix="$team." archive
app=$(echo "$work/app.xcarchive/Products/Applications"/*.app)
sign() { # <what> <entitlements or nothing>
  if [ -z "$2" ]; then codesign --force --sign - "$1"; return; fi
  sed "s/\$(AppIdentifierPrefix)/$team./g" "$2" > "$work/e.plist"
  # the group of the keychain that app and widgets share (Shared/Keep.swift): with another name in Info.plist they find nothing in it
  group=$(plutil -extract SavOfficeGroup raw "$1/Info.plist")
  grep -qF "<string>$group</string>" "$work/e.plist" || { echo "$(basename "$1"): SavOfficeGroup is $group, not in its entitlements" >&2; exit 1; }
  codesign --force --sign - --entitlements "$work/e.plist" "$1"
}
for x in "$app"/PlugIns/*.appex "$app"/Extensions/*.appex; do
  [ -e "$x" ] || continue
  case $(basename "$x" .appex) in *Widgets) sign "$x" "$here/Config/$slug-Widgets.entitlements" ;; *) sign "$x" "" ;; esac
done
sign "$app" "$here/Config/$slug.entitlements"
xcodebuild -quiet -exportArchive -archivePath "$work/app.xcarchive" -exportOptionsPlist "$work/export.plist" -exportPath "${KEEP:-$work/out}" "${key[@]}"
echo "$slug: build $number $([ -n "${KEEP:-}" ] && echo kept || echo uploaded)"
