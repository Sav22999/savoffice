# Store graphics of the Sav apps

What Google Play (and any other store) needs for SavDocuments, SavPresentations and SavSchedules, in the layout of fastlane:
`<app>/store/<en-US|it-IT>/` holds `title.txt`, `short_description.txt` and `full_description.txt`; the pictures are in
English only, in `<app>/store/en-US/images/`: `phoneScreenshots/1…n.png` (1080 × 1920, the last one says who made the app),
`featureGraphic.png` (1024 × 500) and `icon.png` (512 × 512).

1. **Phone screenshots** of the real apps: `capture.mjs` drives Chrome headless (DevTools protocol, no dependencies) on a
   phone of 412 × 915 at 2.625×. It signs in, so run it on a **local copy with sample data**, never on the real site:
   `node tools/store/capture.mjs http://localhost:8790 <raw dir> <shots.json>` (each shot: app, lang, name, path, login,
   setup — JavaScript run in the page before the picture, e.g. to open a dialog).
2. **Store pictures**: `node tools/store/compose.mjs http://localhost:8790 <raw dir>` draws `frame.html` (a generic phone
   without notch, brush stroke, icon, title) with the texts and colours of `store.json`.

`saverio.png` is the photo of the last picture. Fonts: Bebas Neue (`savpresentations/fonts`), Inter and Stack Sans
Notch (`assets/fonts`). Chrome: `/Applications/Google Chrome.app`, or the path in `$CHROME`.

## App Store (SavOffice for iPhone, iPad and Mac)

`node tools/store/apple.mjs <raw dir>` draws `apple.html` (a Mac window, a tablet, a phone, with a title in the colours of each
app) into `mobile/ios/store/en-US/images/`; the raw screens it needs and their sizes are at the top of the script. With the slug of an
app that has one of its own (`node tools/store/apple.mjs <raw dir> savscores`) it draws the ones of that app into
`mobile/ios/store/<app>/en-US/images/`. The texts are next to them (`en-US`, `it`), with the notes for the review.
