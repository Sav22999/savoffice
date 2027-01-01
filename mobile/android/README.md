# SavOffice for Android

The 29 apps of SavOffice as Android apps, for phones and tablets: each one is an app of its own (`com.saverio.<app>`,
its name, its icon), with its web app (`https://www.savoffice.eu/<app>/`) in a full-screen WebView. And **SavOffice**
(`com.saverio.savoffice`), one app with all of them in it: see [below](#savoffice-all-the-apps-in-one).

| Path | What |
|---|---|
| `core/` | What every app has (an Android library, Java): `SavOfficeActivity` (the WebView, links, files, printing, sharing), `SessionSync` + `SessionProvider` (one sign-in for all the apps), `Suite` (the apps, written by `generate.mjs`), `assets/savoffice-android.js` (given to every page before its own scripts) |
| `<app>/` | One app: its Gradle files, `AndroidManifest.xml` (the files it opens), `MainActivity` (only `extends SavOfficeActivity`), colours, words and icons. **Written by `generate.mjs`: do not edit by hand** |
| `savoffice/` | SavOffice, all the apps in one: its manifest (the page and the door of each app), `Apps.java`, the icons. **Written by `generate.mjs`**, but `store/` |
| `hub/` | The screens of SavOffice (a library, Java): `HomeActivity` (the grid, with `Order` and `Account`), `SignInActivity` (signing in from the grid), `PageActivity` (an app in it), `EntryActivity` and `Doors` (links and files), `releases.js` (its notes) |
| `generate.mjs` | Writes `<app>/`, `savoffice/` and `core/…/Suite.java` from `desktop/src/catalog.json`, the `manifest.webmanifest` and the `icons/` of each app, `versions.json` and `certificates.txt` (needs macOS: `sips`) |
| `versions.json` | `versionCode` and `versionName` of each app: raise them here, then `node generate.mjs`. `"hold": true`: GitHub Actions leaves the app out, so nothing of it is published |
| `releases.js` | What is new, newest first: the notes of Google Play and of the GitHub releases (the same for every app) |
| `certificates.txt` | The signing certificates the apps trust (SHA-256): the upload key of each app, and Google's app signing key of each app once on Google Play; and those of the SavAccount app |
| `build.sh` | Builds on this computer: debug APKs, or signed release APKs and AABs |
| `test/smoke.mjs`, `test/hub.mjs` | The automatic tests on an emulator or a device (debug builds): the apps, and SavOffice |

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
  the front, or at once when they are there already; an app installed later asks the others once. The newest state wins: a
  sign-in made after the sign-out of another app stays. The cookie is written on the device as soon as it changes, not only
  when the app is left: one closed from the recent apps may not be paused before. Both sides check the other: a package of the suite, signed
  with a key of `certificates.txt` (or the same key as itself). Nothing is sent to anyone else.
- **SavAccount**: when its app is installed (`com.saverio.savaccount`, signed with a key of `certificates.txt`), *Continue
  with SavAccount* asks it (`SavAccountApp`, `startActivityForResult`), and its answer ends in the web view that asked, which
  has the cookie of the request. Without it, or after a request left without an answer, its page opens here as before. The
  protocol and its reasons are in the repository of SavAccount (`native/README.md`).
- **Files**: each app is offered by Android for the files its web app opens (the `file_handlers` of its manifest, plus
  `EXTRA` in `generate.mjs`): its own `.sav…` format (by name too, since Android does not know it), and Word, Excel,
  PowerPoint, OpenDocument, PDF, CSV, iCalendar, vCard, EPUB, draw.io, OPML. "Open with" and "Share" give the file to the
  page through `window.launchQueue`, as in an installed web app or SavOffice for Mac: the page reads it from
  `/__savoffice/file/<token>`, which the app answers itself from the file (never the network).
- **Saving**: a file made by the page (`<a download>` of a `blob:` or `data:`, or the `<Name>Android.saveFile` the apps
  already call) and a download of the site: Android asks where to keep it, one file at a time. A file of the page comes in
  pieces of 3 MB (`savoffice-android.js` reads the blob a slice at a time), written into a file of the cache, then copied
  where the person chose and deleted (also when they cancel), so files of several GB are saved with flat memory.
- **The camera and the microphone**: only the apps that need them declare `android.permission.CAMERA` (`CAMERA` in
  `generate.mjs`: SavAuthenticator and SavChats, for QR codes and video messages) and `android.permission.RECORD_AUDIO`
  (`MIC`: SavChats, for voice and video messages); neither is required to install them. When the page calls
  `getUserMedia`, `SavOfficeActivity` asks Android the first time for what is missing and gives the page only what it
  asked, the app declares and the person allowed, only for `https://www.savoffice.eu`; every other app, and every other
  request of a page, is refused.
- **The Vault with the fingerprint or the face** (`VAULT` in `generate.mjs`: SavAuthenticator, SavDiary, SavDrive, SavMail, SavPhotos;
  Android 11 or later): a WebView has no passkeys, so `savdrive/assets/vaultkeys.js` asks `Biometrics`. The master key of
  the Vault is encrypted with a key of the Android Keystore that works only after a strong biometric check, each time, and
  is destroyed when a fingerprint or a face is added. Each app has its own (SavOffice one for all); it goes when signing out.
- **Printing** (`window.print()`: a printer or *Save as PDF*), **sharing** (`navigator.share`: the share sheet), full-screen
  videos, the back gesture, edge to edge with the system bars and the keyboard, light and dark.
- The user agent ends with `<Name>App/Android SavOffice/Android SavAccount` (what `assets/getapp.js` and the `files.js` of
  the apps look for).

## SavOffice: all the apps in one

`com.saverio.savoffice` opens on a grid of the apps, all 29 of the catalog (also SavChats, SavClasses, SavInvites
and SavTrackers, which have no Android app of their own yet: their icons are made from their `icons/`); each
one is the same `SavOfficeActivity` as in its own app, in the same process:

- **Its own place**: each app has an activity of its own (`savoffice/…/Apps.java`, empty classes) with its task, name and
  icon, so it is one of the recent apps. Holding an app in the grid offers to put it on the home screen.
- **One sign-in**: one WebView store for all the pages, so one cookie. A page already open is opened again when it comes
  back to the front after signing in or out in another one. To the other apps on the device SavOffice is one app more
  (`SessionSync`): they share the session from the version after 1.2.0, the first one that knows it.
- **The account** is in the grid too: SavAccount, email and password or a new account (`SignInActivity`, the sign-in page of
  SavDrive with the look of SavOffice, which closes when the session is there), then who is signed in and signing out of
  every app (`Account`, `auth.me` and `auth.logout` of SavSchedules).
- **The order of the apps** in the grid is the one of the account, the same as on the site (`Order`, `suite.order` of
  SavSchedules): the pencil changes it.
- **An app installed on its own opens on its own**, from the grid and from the pages, with the same account; the others open
  in SavOffice. It has a mark in the grid. An app on its own opens the pages of an app that is not installed in SavOffice, when there is SavOffice.
- **Links and files from outside** go to the app installed on its own, when there is one: the door of that app in
  SavOffice (the alias `open.<app>`, with its intent filters) is turned off by `Doors`, so Android lists it once. Android
  tells SavOffice only when an app is removed, not when one is installed: the doors are looked at again each time the grid
  or a door opens. The doors lead to `EntryActivity`, which passes on what was given to it: turning off the name a task
  was started with would close the task.
- **The camera** is asked by the whole app, and given only to the pages of `CAMERA` (SavAuthenticator, SavChats); the
  microphone only to the pages of `MIC` (SavChats); the location only to the pages of `LOCATION` (SavDiary, SavChats,
  SavTrackers).
- All the pages share one renderer process: when it stops (out of memory) the pages are made again as they are seen.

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
the environments **savoffice-android** and **savoffice-android-2** of the repository (each holds at most 100 secrets, read
only by the jobs it allows: main). The apps of the second one are listed in the workflow and in
`tools/android/secrets-from-folder.sh`: keep the two lists the same. It prints the certificates for `certificates.txt`.

On Google Play, Google signs each app with its own app signing key: add its SHA-256 (Play Console › Test and release ›
App integrity › App signing) to `certificates.txt` as `<sha> <app> play`, then `node generate.mjs` and a new version, so
that the copies from Google Play share the sign-in too.

SavOffice has its key as the others (`savoffice-keys.sh "<keys folder>" savoffice`). Until its certificate is in
`certificates.txt` it is not in `.well-known/assetlinks.json`, so Android does not open the links of the site with it.

## Publish

`.github/workflows/savoffice-android.yml`: at every push to main that touches this folder it builds the 29 apps and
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

    node mobile/android/test/hub.mjs [--only 1,4] [--alone <savnotes debug apk>]

The same for SavOffice (its debug build installed, none of the apps on their own): every app in its task, one sign-in,
files and links, the camera, the renderer process that stops, and an app installed on its own too.
