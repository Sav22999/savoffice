# SavOffice for iPhone, iPad and the Mac App Store

One app with all the apps of the suite in it, as `../android/hub`: a grid, then the page of each app
(`https://www.savoffice.eu/<app>/`) in a WKWebView, with native parts. The pages are the ones of the site: nothing in them
is made for iOS. On the Mac it is the same app (Mac Catalyst), for the Mac App Store; the DMG of the site is another one,
`../../desktop/`.

The project makes seven apps: SavOffice, and six of the apps that also have one of their own (SavScores, SavDrive, SavReads,
SavPhotos, SavPodcasts and SavAuthenticator), which open at once on their page. The code is one for all; whoever has
SavOffice does not need the others, but when one of them is on the device SavOffice opens that app instead of its own page
(not for a file opened with SavOffice, nor for an address the other app would not follow: `Place.own`). Each has its widgets.

| File | What it does |
|---|---|
| `SavOffice/HomeView.swift` | The grid of the apps, its search, and the pencil to put them in another order |
| `SavOffice/Order.swift` | The order of the apps: the same of the account in the grid of the site (`suite.order` of SavSchedules) |
| `SavOffice/Account.swift` | Who is signed in, for the grid: asked to the API of the accounts with the session of the pages; signing out of every app |
| `SavOffice/SignIn.swift` | Signing in from the grid (SavAccount, email and password, a new account), and the window of the account |
| `SavOffice/SavAccount.swift` | *Continue with SavAccount* through the SavAccount app, when it is installed: the request, and its answer to the page that asked |
| `SavOffice/AppDelegate.swift` | The window, the last apps kept open (`Shell`), files and links that arrive from outside |
| `SavOffice/Session.swift` | The data of each app and the sign-in they share, given to the widgets too |
| `SavOffice/PageController.swift` | The page of an app: where links go, downloads, printing, windows, camera and microphone |
| `SavOffice/savoffice-ios.js` | Given to every page before its scripts: what connects it to the app |
| `SavOffice/Vault.swift` | The Vault opened with Face ID or Touch ID: the key in the keychain, only on this device |
| `SavOffice/Incoming.swift` | A file opened with SavOffice, read by the page a piece at a time |
| `Shared/` | What apps and widgets have in common: the list of the apps, their icons, the links and the session (`Keep.swift`) |
| `Widgets/` | The widgets: `Site.swift` asks the site, `Look.swift` is the look they share, then one file for each app; `Today.swift` and `Apps.swift` are the ones of SavOffice |
| `Agenda/` | The day of SavCalendar and SavTasks, worked out with the code of the site, for the widget Today |
| `Apps/<app>/`, `Config/` | The icon and texts of each app; `Info.plist` and permissions of every app and extension |
| `../quicklook/` | The previews of the files of SavOffice in Files and in the Finder: `build.mjs` puts their page together |
| `generate.mjs` | Writes the Xcode project, `Suite.swift`, `Config/`, `Agenda/calendar.js`, the texts of `Apps/` and the pictures from the rest of the repository; versions and the list of the single apps are at the top |
| `tools/testflight.sh` | Archives one of the apps and uploads it for TestFlight |
| `store/` | The texts and pictures of the App Store, in Italian and English: SavOffice at the top, the others in `store/<app>/`; `description_mac.txt` and `images/mac-*` are for the Mac, `review_notes*.txt` for App Review |

After a change to the apps, their icons, the files they open or a version (the project is written by it: a change made in
Xcode to targets or settings goes away):

    node mobile/ios/generate.mjs

Then open `SavOffice.xcodeproj` with Xcode, or (`-scheme SavScores` and so on for the others):

    xcodebuild -project mobile/ios/SavOffice.xcodeproj -scheme SavOffice -destination 'platform=iOS Simulator,name=iPhone 17' build

- **One sign-in** for all the apps (`Session.swift`): each app has a store of its own, and the cookies of the suite are
  copied from the one where they change to the others. Signing out also takes away the key of the Vault and, in every store,
  what was kept for when there is no network.
- **Offline**: `WKAppBoundDomains` in `Info.plist` lets the pages use their service workers. The web view goes only to
  those domains; every other link opens in the browser of the system. WebKit gives three service workers at most to each
  store: with one store for all, only the first three apps opened would work offline.
- **Camera and microphone** (SavChats; the camera also SavAuthenticator): on iPhone and iPad only. WebKit has them switched off
  for Mac Catalyst (`ENABLE_MEDIA_STREAM` in `PlatformEnableCocoa.h`, bug 225531): there SavChats hides its buttons, and
  SavOffice of the DMG has them.
- **Previews** (`../quicklook/`, targets `Preview` and `Thumbnail`): the files of the formats of SavOffice (`.savdoc`,
  `.savspr`…) show their first page as an icon and open with Quick Look, also without a network. Both extensions draw with
  the previews of the site (`assets/savoffice/preview.js`) in a web view; the build copies that page and the modules it
  needs into the app (about 15 MB), so building needs Node.js. Word, Excel, PDF…
  keep the previews of the system.
- **Encryption**: only the one of the system. The pages use Web Crypto; the oldest PDF protections (RC4), which Web Crypto
  does not have, are asked to CommonCrypto (`rc4` in `PageController.swift`, `savpdfs/assets/crypt.js`), and the previews
  carry a pdf.js without its ciphers (`../quicklook/build.mjs`). The ffmpeg of SavConverter carries AES code of its
  own, for encrypted videos, which nothing in the app calls. A cipher written or bundled here changes the answers on
  export compliance in App Store Connect.
- **Donations**: the invitations of the pages are hidden here (`savoffice-ios.js`), for the rules of the App Store.
- `com.saverio.savoffice://savnotes` opens an app, `com.saverio.savoffice://savdrive/recent` one of its pages: this is how
  the widgets open what is touched.
- **Widgets**: they ask the site with the session of the app, about every half hour, and keep the last answer for when there
  is no network. The session is in a keychain group of the app and its widgets only, and goes away at sign-out.
  The one of SavAuthenticator is a shortcut and never shows a code. To see them with a test server, start the app from a
  debug build with `SAVOFFICE_TEST="http://localhost:8080 <session>"`.
