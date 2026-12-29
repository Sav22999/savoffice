# SavOffice for iPhone, iPad and the Mac App Store

One app with all the apps of the suite in it, as `../android/hub`: a grid, then the page of each app
(`https://www.savoffice.eu/<app>/`) in a WKWebView, with native parts. The pages are the ones of the site: nothing in them
is made for iOS. On the Mac it is the same app (Mac Catalyst), for the Mac App Store; the DMG of the site is another one,
`../../desktop/`.

| File | What it does |
|---|---|
| `SavOffice/HomeView.swift` | The grid of the apps and its search |
| `SavOffice/AppDelegate.swift` | The window, the last apps kept open (`Shell`), files and links that arrive from outside |
| `SavOffice/Session.swift` | The data of each app and the sign-in they share |
| `SavOffice/PageController.swift` | The page of an app: where links go, downloads, printing, windows, camera and microphone |
| `SavOffice/savoffice-ios.js` | Given to every page before its scripts: what connects it to the app |
| `SavOffice/Vault.swift` | The Vault opened with Face ID or Touch ID: the key in the keychain, only on this device |
| `SavOffice/Incoming.swift` | A file opened with SavOffice, read by the page a piece at a time |
| `../quicklook/` | The previews of the files of SavOffice in Files and in the Finder: `build.mjs` puts their page together |
| `generate.mjs` | Writes `Suite.swift`, the `Info.plist` of the app and of its extensions, and the pictures from the rest of the repository |
| `Extension.entitlements` | The permissions of the previews on the Mac: the sandbox and the web view, nothing else |
| `store/` | The texts of the App Store, in Italian and English: `description_mac.txt` and `images/mac-*` are for the Mac, `review_notes*.txt` for App Review |

After a change to the apps, their icons or the files they open:

    node mobile/ios/generate.mjs

Then open `SavOffice.xcodeproj` with Xcode, or:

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
- `com.saverio.savoffice://savnotes` opens an app.
