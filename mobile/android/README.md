# SavOffice for Android

The 23 apps of SavOffice as Android apps, for phones and tablets: each one is an app of its own (`com.saverio.<app>`,
its name, its icon), with its web app (`https://www.savoffice.eu/<app>/`) in a full-screen WebView.

| Path | What |
|---|---|
| `core/` | What every app has (an Android library, Java): `SavOfficeActivity` (the WebView, links, files, printing, sharing), `SessionSync` + `SessionProvider` (one sign-in for all the apps), `Suite` (the apps, written by `generate.mjs`), `assets/savoffice-android.js` (given to every page before its own scripts) |
| `<app>/` | One app: its Gradle files, `AndroidManifest.xml` (the files it opens), `MainActivity` (only `extends SavOfficeActivity`), colours, words and icons. **Written by `generate.mjs`: do not edit by hand** |
| `generate.mjs` | Writes `<app>/` and `core/…/Suite.java` from `desktop/src/catalog.json`, the `manifest.webmanifest` and the `icons/` of each app, `versions.json` and `certificates.txt` (needs macOS: `sips`) |
| `versions.json` | `versionCode` and `versionName` of each app: raise them here, then `node generate.mjs` |
| `releases.js` | What is new, newest first: the notes of Google Play and of the GitHub releases (the same for every app) |
| `certificates.txt` | The signing certificates the apps trust (SHA-256): the upload key of each app, and Google's app signing key of each app once on Google Play |
| `build.sh` | Builds on this computer: debug APKs, or signed release APKs and AABs |
| `test/smoke.mjs` | The automatic test on an emulator or a device (debug builds) |

## What the apps do

- **Offline**: the web app's own service worker keeps its files and its data, as in the browser (the first start needs
  the internet). Without a connection and nothing kept, a page says so, with *Try again*.
- **The other apps**: a link to another app of the suite opens that app when it is installed (its page, in its own
  task), or else opens here, with the same account. The SavOffice button of every app (`assets/savoffice/savoffice.js`)
  lists the apps installed on the device, as in SavOffice for Mac: the page sees `window.SavOfficeDesktop`
  (`platform: 'android'`); *All the apps* lists them all, with Google Play for the missing ones.
- **One sign-in**: each app has its own WebView, so its own cookies. The session of the suite is the cookie
  `savoffice_auth` (`identity/suite.php`); the app that sees it change (signed in, or out) tells the other installed apps
  (`content://com.saverio.<app>.savoffice`, `call()` only), which put the same cookie in their WebView when they come to
  the front; an app installed later asks the others once. Both sides check the other: a package of the suite, signed
  with a key of `certificates.txt` (or the same key as itself). Nothing is sent to anyone else.
- **Files**: each app is offered by Android for the files its web app opens (the `file_handlers` of its manifest, plus
  `EXTRA` in `generate.mjs`): its own `.sav…` format (by name too, since Android does not know it), and Word, Excel,
  PowerPoint, OpenDocument, PDF, CSV, iCalendar, vCard, EPUB, draw.io, OPML. "Open with" and "Share" give the file to the
  page through `window.launchQueue`, as in an installed web app or SavOffice for Mac: the page reads it from
  `/__savoffice/file/<token>`, which the app answers itself from the file (never the network).
- **Saving**: a file made by the page (`<a download>` of a `blob:` or `data:`, or the `<Name>Android.saveFile` the apps
  already call) and a download of the site: Android asks where to keep it.
- **The camera**: only the apps that need it (`CAMERA` in `generate.mjs`: SavAuthenticator, for QR codes) declare
  `android.permission.CAMERA` (not required to install them). When the page calls `getUserMedia`, `SavOfficeActivity`
  asks Android the first time and gives the page the camera alone (never the microphone), only for `https://www.savoffice.eu`;
  every other app, and every other request of a page, is refused as before.
- **Printing** (`window.print()`: a printer or *Save as PDF*), **sharing** (`navigator.share`: the share sheet), full-screen
  videos, the back gesture, edge to edge with the system bars and the keyboard, light and dark.
- The user agent ends with `<Name>App/Android SavOffice/Android SavAccount` (what `assets/getapp.js` and the `files.js` of
  the apps look for).

## Build

    node mobile/android/generate.mjs                     # after a change to the apps, versions.json, certificates.txt
    mobile/android/build.sh                              # debug APKs → ~/SavOffice-Android
    SAVOFFICE_KEYS="<keys folder>" mobile/android/build.sh release    # signed APKs and AABs

Gradle builds in `$TMPDIR/savoffice-android-build`, never in the checkout: this folder reaches the web server
(`../.htaccess` refuses every request to it), and what Gradle keeps for a release build holds the passwords of the key.
Needs the Android SDK (`ANDROID_HOME`), a JDK 17+ and Gradle 8.13.

## Keys

One upload key per app, kept with the keys of the other apps (`<keys folder>/<Name>/<app>.jks`, `<app>.txt`,
`upload_certificate.pem`), made by `tools/android/savoffice-keys.sh "<keys folder>"`. With `--secrets` it stores them in
the environment **savoffice-android** of the repository (the repository holds at most 100 secrets; the secrets of an
environment are read only by the jobs it allows: main). It prints the certificates for `certificates.txt`.

On Google Play, Google signs each app with its own app signing key: add its SHA-256 (Play Console › Test and release ›
App integrity › App signing) to `certificates.txt` as `<sha> <app> play`, then `node generate.mjs` and a new version, so
that the copies from Google Play share the sign-in too.

## Publish

`.github/workflows/savoffice-android.yml`: at every push to main that touches this folder it builds the 23 apps and
publishes `savoffice-android-<app>-v<version>` on GitHub (the signed APK) for every version not published yet; by hand
it can also send the AABs to Play Console as drafts (`PLAY_SERVICE_ACCOUNT_JSON`). So: raise the version in
`versions.json`, `node generate.mjs`, add the notes to `releases.js`, push.

## Test

    mobile/android/build.sh && adb install -r ~/SavOffice-Android/<app>-<version>-debug.apk   # (every app)
    node mobile/android/test/smoke.mjs [--out <folder>] [app…]

On an emulator (phone and tablet) with the debug builds installed: every app opens; the SavOffice button and a link open
another app; a session cookie and signing out reach the other apps; "Open with" gives a file to the page, on a cold start
and with the app open; Android offers each app for its files (`test/files/` are the samples); only SavAuthenticator asks for the camera, and its
page gets it once allowed.
