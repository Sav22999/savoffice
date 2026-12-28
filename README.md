# SavOffice

A free, open office of your own: 29 apps that work together, with one account, the same look and the data in the European
Union. No adverts, no third-party tracking. In Italian and English.

**[www.savoffice.eu](https://www.savoffice.eu/)** · [Help](https://www.savoffice.eu/help/) ·
[Status](https://www.savoffice.eu/status/) · [Download for macOS, Windows and Linux](https://github.com/Sav22999/savoffice/releases/latest)

## The apps

| Write and present | Organise | Keep and share | Communicate and read |
|---|---|---|---|
| [SavDocuments](savdocuments/) | [SavCalendar](savcalendar/) | [SavDrive](savdrive/) | [SavMail](savmail/) |
| [SavSpreadsheets](savspreadsheets/) | [SavTasks](savtasks/) | [SavPhotos](savphotos/) | [SavContacts](savcontacts/) |
| [SavPresentations](savpresentations/) | [SavSchedules](savschedules/) | [SavPdfs](savpdfs/) | [SavNewsletters](savnewsletters/) |
| [SavBooks](savbooks/) | [SavForms](savforms/) | [SavConverter](savconverter/) | [SavReads](savreads/) |
| [SavNotebooks](savnotes/) | [SavSplits](savsplits/) | [SavCompresser](savcompresser/) | [SavPodcasts](savpodcasts/) |
| [SavWhiteboard](savwhiteboard/) | [SavAuthenticator](savauthenticator/) | | [SavChats](savchats/) |
| [SavDiagrams](savdiagrams/) | [SavDiary](savdiary/) | | [SavInvites](savinvites/) |
| [SavScores](savscores/) | [SavTrackers](savtrackers/) | | [SavClasses](savclasses/) |

They run in the browser, as installed web apps (most of them offline too), as a [desktop app](desktop/) and as
[Android apps](mobile/android/).

## How it is made

PHP 8 and MySQL/MariaDB on the server, plain JavaScript modules in the browser, no build step and nothing loaded from other
sites. Every app lives in its own folder with its own README, and they share the account, the look and the storage.

| Path | What |
|------|------|
| `sav*/` | The apps: page, `api/`, `lib/`, `assets/`, `sw.js` (offline) |
| `index.php`, `site/`, `assets/site/` | The site: `/`, `/apps/<app>/`, `/status/`, `/logos/`, `/terms/`, `/privacy/`, sitemap and `llms.txt` |
| `help/` | The guide, one Markdown file per article and language |
| `admin/` | The admin portal: backups, maintenance, accounts, guide |
| `identity/` | The account of the suite (password, Google, SavAccount), its emails, and where the files are kept |
| `assets/savoffice/` | What the apps have in common in the browser: the SavOffice button, home, offline, sharing, editor parts |
| `assets/sav/` | [SavComponents](https://savcomponents.com/), a local copy |
| `data/projects.php` | The apps with their texts in Italian and English: the site, the desktop app and the stores read them from here |
| `data/strings.php` | The other texts of the site, with the terms of use and the privacy notice |
| `api/status/`, `data/services.php` | The public status API and what it checks |
| `cron/` | [Scheduled jobs](cron/README.md): reminders, newsletters, backups, daily clean-up |
| `desktop/` | [SavOffice for the computer](desktop/README.md) (Electron): installs the apps and keeps them offline and up to date |
| `mobile/android/` | [SavOffice for Android](mobile/android/README.md): one app each, and SavOffice with all of them in it, written by `generate.mjs` |
| `mobile/ios/` | [SavOffice for iPhone, iPad and the Mac App Store](mobile/ios/README.md): one app with all the others in it |
| `tools/` | Store pictures, shared link pictures, signing keys |

### Files of other formats stay in their format

A rule for every app: a file of a standard format that an app opens and edits (a `.docx` in SavDocuments, an `.xlsx` in
SavSpreadsheets, an `.ics` in SavCalendar…) is saved back **in that same format**, never turned into a file of the app
(`.savdoc`, `.savspr`…). Next to the name of the file the editor shows its format (`.DOCX`): pressed, it says that the
file is not one of SavOffice, what that format keeps, and offers «Convert to <app>», the only way a file of the app is made
from it. A file with parts the app does not read is not written over unless the person chooses so. How an app takes part,
and the formats each one writes back, are in the comment at the top of `assets/savoffice/savoffice.js`.

## Run it

The site alone needs only PHP:

```sh
php -S localhost:8100 index.php
```

The apps also need a database. Copy `credentials-sample.php` to `credentials.php` in `savdocuments/`, `savschedules/` (the
accounts), `savpresentations/`, `savspreadsheets/` and `savnewsletters/`, and fill it in: each app creates its own tables at
the first visit. Emails go out through `.mail-config.php` (SMTP) in the root. See the README of each app for the details.

### On a server

1. Apache with `mod_rewrite` and PHP 8 (`pdo_mysql`, `mbstring`, `openssl`, `gd`, `zip`, `curl`); upload everything except
   `desktop/`, `mobile/`, `tools/` and `.github/`.
2. Add the `credentials.php` files, `.mail-config.php` and `cron/credentials.php` (from `cron/credentials-sample.php`).
3. Schedule `cron/savoffice-checks.php` every 30 minutes and `cron/cleanup.php` once a day ([how](cron/README.md)).

## What never goes in the repository

Credentials, keys, the files people keep (`savdrive/storage/`, with those of the other apps) and the backups
(`cron/backups/`) are git-ignored and blocked from the browser. Check `git status` before you commit.

## Releases

GitHub Actions builds both: [`savoffice-desktop.yml`](.github/workflows/savoffice-desktop.yml) the desktop app and
[`savoffice-android.yml`](.github/workflows/savoffice-android.yml) the Android ones. The desktop app updates itself from the
latest release, after checking its Ed25519 signature.

## Report a problem

Open an [issue](https://github.com/Sav22999/savoffice/issues), or write from the
[contact page](https://www.saveriomorelli.com/contact-me/). Please use the contact page, not an issue, for a security
problem.

SavOffice was born inside [Illerom](https://www.illerom.eu/) and has had its own home since December 2026; the earlier history
of the code is in [that repository](https://github.com/Sav22999/illerom).

## Licence

[MIT](LICENSE) © 2026 Saverio Morelli. The typefaces (SIL Open Font License) and the libraries in the `vendor/` folders keep
their own licences, written next to them. The name and the logos have their
[rules of use](https://www.savoffice.eu/logos/).
