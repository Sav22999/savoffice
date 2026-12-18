# SavDiary

A free, open personal diary, encrypted end to end with the SavOffice Vault. Part of [SavOffice](../), at `/savdiary/`.
Italian and English.

- **Pages** — one or more a day, with day, time (optional), title (optional) and text. Saved by themselves while you
  write (⌘/Ctrl+S saves at once); a page changed meanwhile on another device asks which one to keep.
- **How it went** — mood in five faces; some thirty emotions in six families (joy, calm, sadness, fear, anger,
  surprise) plus words of your own; the body, a figure to press where something was felt (or a list of seventeen parts:
  shoulders, arms, hands, legs and feet right and left one by one; a hand, a foot or the head opens its detail, with the
  fingers, the palm and the wrist, the toes, the heel and more, or the parts of the face, joined to the figure by a dashed line);
  the colour of the day (twelve, or any other); energy (1–5); hours and quality of sleep; weather (ten kinds); places,
  people and tags, suggesting the ones already used; the GPS location, taken only when asked. Up to 8 photos a page (HEIC too), made smaller in the browser.
  The fields not used are hidden in the settings, keeping what was written.
- **Diary** — the pages by month, a card for today ("How are you today?": a face starts today's page), search in
  title, text, emotions, people, places and tags, filters (mood, emotions, colour, body, people, places, tags, dates,
  only with photos), favourites and a trash kept 30 days.
- **Calendar** — the month, each day in the colour chosen for its pages (never the mood's); with several coloured
  pages, their colours side by side (halves, thirds…); a day with several pages opens a list; a summary of the month. Monday or Sunday first.
- **Statistics** — over 30 days, 3 months, a year or everything: pages, days written, days in a row, average mood,
  words; mood over time; the emotions that came back, with the mood of those days; the body as a heat map; sleep and
  energy next to the mood; people, places, tags and weather with their mood; the year in little squares.
- **Backups** — a file encrypted with a password of one's own (PBKDF2-SHA-256, 600 000 rounds, AES-256-GCM), photos
  included, that opens without the Vault; Markdown and JSON, not encrypted, without photos.
- **Offline** — the pages already loaded can be read (the copy kept is the encrypted one); writing needs the network.

## The encryption

Everything a page holds — day included — and every photo is encrypted in the browser with AES-256-GCM. The keys come
from the master key of the SavOffice Vault (`../savdrive/assets/vaultcore.js`, `vaultui.js`), through HKDF:
`savdiary-pages-v1` for the pages, `savdiary-photos-v1` for the photos, `savdiary-proof-v1` for the proof. The JSON of
a page is padded to a multiple of 256 bytes before it is encrypted; the additional data binds each block to its uid
(`savdiary-page-v1|uid`, `savdiary-photo-v1|uid|full|thumb`). Every change carries `X-Auth-Proof`, whose SHA-256 the
server keeps in `dy_profiles.proof`: a stolen session alone cannot change or delete the pages. The server sees only how
many pages and photos there are, their size and when they were saved.

If the Vault is made again or reset, the pages cannot be opened any more: the app says so and offers to delete them and
bring a backup back.

## How it is made

Same structure as SavAuthenticator, whose account, Vault and offline model it follows.

| | |
|---|---|
| `index.php` | the page (CSP, SavComponents, the SavOffice button, SavAccount) |
| `api/index.php` | JSON API: the accounts of SavSchedules (`auth.*`) and `dy.init`, `dy.prefs`, `dy.setup`, `dy.put`, `dy.import`, `dy.trash`, `dy.delete`, `dy.empty`, `dy.forget`, `dy.photo.put`, `dy.photo`, `dy.photo.drop` |
| `lib/bootstrap.php` | database, session (cookie shared with the other apps), limits |
| `lib/schema.php` | tables `sch_dy_profiles`, `sch_dy_items`, `sch_dy_photos`, created by the API the first time |
| `assets/vault.js` | the keys, sealing and opening pages and photos, the calls that change them |
| `assets/model.js` | moods, emotions, body, weather, colours, the shape of a page, days |
| `assets/art.js` | the faces of the moods and the figure of the body |
| `assets/diary.js`, `editor.js`, `calendar.js`, `stats.js` | the pages of the app |
| `assets/photos.js` | photos: resized, encrypted, thumbnails, the viewer |
| `assets/backup.js` | the encrypted backup, Markdown and JSON |

A page is `{date, time, title, text, mood, emotions, color, body, energy, sleep, sleepQ, weather, places, people, tags,
photos, fav}`. Limits: 20 000 pages, 8 photos a page, 1 GB of photos an account. The trash is emptied after 30 days
when the diary opens. No database of its own: it uses the one of SavSchedules (`../savschedules/credentials.php`, or
the path in `SAVOFFICE_CREDENTIALS`). The icons come from `icons/favicon.svg` (`tools/make_icons.sh`).

## Next steps

- An Android app, as SavAuthenticator has: not made yet.
- Reminders to write (a time of the day), and prompts to start a page.
- Export to PDF, with the photos.
