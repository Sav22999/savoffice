# SavChats

Free, open messages encrypted end to end, without a phone number, kept in the SavOffice Vault on every device. Part
of [SavOffice](../), at `/savchats/`. Italian and English.

- **The screens of SavOffice** — the home as in the other apps (the side menu with «New», Chats, Archived, Contacts and the
  state of the Vault; the list as the page; a contact in a window, as in SavContacts) and a chat open as a document in
  SavDocuments: the bar on top with the chat, the chats as a panel on the left that can be closed (remembered in the
  browser), the messages in the middle, the panels on the right chosen on the rail: Info, Members (groups), Photos and
  files, Search, Look. On phones the places are in the bar at the bottom and the panels in the ⋮ menu of the chat.
- **An ID, not a number** — every account gets a random SavChats ID of eight characters (`ABCD 2345`, without 0, O, 1,
  I). It is given by link (`#/add/<ID>`), QR code or by email to somebody of SavContacts (with SavMail or the mail app
  of the device); nobody is found by phone number or address book.
- **Verified contacts** — three levels shown as dots: known only from a message they sent, added by their ID (the key
  comes from the server), verified in person (their QR code scanned, which carries a hash of the key, or the
  fingerprints compared). A key that changes is said in the chat and brings the contact back to the first level.
- **Chats** — one to one and groups of up to 64 people (admins add, remove and rename; anybody can leave); replies,
  reactions (👍 ❤️ 😂 😮 😢 🙏), editing, deleting for oneself or for everyone, disappearing messages (30 seconds to 30
  days), drafts, pinned, muted and archived chats, unread counts, “is writing…”; photos (made lighter, with a preview
  inside the message), videos, audio and any file up to 100 MB, pasted or dropped on the chat; albums (2–20 photos and
  videos in one message: `album` beside `file`, their previews made smaller to fit one envelope); voice messages recorded
  in the chat (MediaRecorder: Opus, or AAC on Safari; at most 15 minutes), sent as an encrypted file whose message also
  carries its length and the shape of its sound (48 levels), heard with their bars, a point to go to and 1×/1.5×/2×;
  “is recording a voice message…” travels with “is writing…”; polls in groups (`assets/polls.js`: a message `t: 'poll'`
  with 2–12 answers, votes sent as `{k: 'vote'}` to the group and counted on every device, closed by who made it); the position of now
  (`assets/location.js`: a message `t: 'loc'` {lat, lon, acc, name}, shown on a small map drawn from `../assets/savoffice/geo/`
  with the nearest large town, OpenStreetMap only when «Open the map» is pressed; `.htaccess` allows geolocation). The microphone is allowed by `.htaccess` (Permissions-Policy).
- **Names and status** — the name shared with the contacts (or not), sent encrypted when somebody is added (`hi`) and with
  the messages; the status (online, busy, offline, or not available when hidden), sent as envelopes of the moment (`pres`) to
  the contacts. Receipts and status go both ways: who hides them does not see the others'.
- **Rules of a chat** — deleting for everyone (within 10 minutes) and editing (within 30 minutes) can be turned off when the
  chat is made; later changes are proposals (`rulesq`, answered with `rulesa`) that hold once everybody accepted. The versions
  before an edit stay visible to everybody.
- **Format of the words** (`assets/format.js`) — plain-text marks: `**bold**`, `__italic__`, `++underline++`, `^^overline^^`,
  `~~strike~~`, `||spoiler||`, `` `code` ``, `^{sup}`, `_{sub}`, `> quote`, `[words](https://…)`; a bar over the box on a selection,
  the same items in the right-click menu (`ta.soMenu`), and keys.
- **Activities** — `activity(c, kind)` (sync.js) keeps telling a kind of `typ` (`act`: recording, choosing, sending…) every
  4.5 s while it lasts; same settings and rules as «is writing».
- **Listened / Watched** — a receipt `{k:'rcpt', s:'p'}` when a voice message, audio, video or video message is played to 90 %
  (`markPlayed`); kept in `m.pl`, shown as the Read badge with headphones or an eye; same rules as Read.
- **Spoilers and video messages** — `||words||` blurred until pressed (previews, notifications and quotes show `plain()`);
  pictures and videos sent with `spoiler` arrive blurred; a video message is a file with `vmsg` (and `dur`, `mute` when
  without sound), recorded from the front camera (`files.js` openCamera, recordVideo), at most a minute.
- **From a SavOffice app** (`assets/suite.js`) — a copy of a file of another app, chosen in SavDrive by its kinds of file;
  or, for SavDocuments, SavSpreadsheets, SavPresentations and SavBooks, a link to take part: one single-use link per
  person, made by that app (`invite.create`, `share.link`) and sealed only for that person (the message `inv`). Only the
  path of a link is kept, so it always opens on this site.
- **Roles of a group** — owner (makes admins, hands the group over; when they leave the group goes to an admin, else a
  moderator, else anybody: the first by ID, the same for everybody), admins (people, moderators, name), moderators (deleting
  and/or editing the others' messages, with who did shown), members. Every device checks a `grp` against the roles it knows
  before applying it. The rules of a group change once every admin accepts, or half of the group with fewer than two admins;
  groups also have «receipts for everybody» and «is writing for everybody». A declined change waits 24 hours for the same
  person to propose it again.
- **As one likes** — Settings › Messages, with a preview: the ticks of sent, delivered to the device and read each on
  or off; the time (24 or 12 hours, seconds); days between messages; the colour of one's bubbles and of the others',
  their shape (round, with a tail, square), the size of the text, the space, the background (six, drawn in CSS); names
  and pictures in groups; large emoji; links. Each chat can have its own colour and background.
- **Privacy** — delivery receipts, read receipts and “is writing…” can each be turned off (who hides the read receipts
  does not see the others' either); notifications with or without the text; blocking.
- **With the other apps** — files of SavDrive sent in a chat (`SavOffice.pickDrive`), files of a chat kept in SavDrive
  (its upload API), opened in the app of the suite that reads them (`SavOffice.handTo`: SavPdfs, SavDocuments,
  SavSpreadsheets, SavPresentations, SavContacts, SavCalendar, SavBooks, SavDiagrams, SavScores, SavInvites…),
  converted with SavConverter, made smaller with SavCompresser. Files handed over by another app (`?handoff=`) or
  opened from SavDrive (`?savdrive=`) are sent in a chat the person chooses.
- **`.savcha` files** — a chat or the whole archive (contacts, chats, messages, settings) exported in one file encrypted
  with the Vault (`application/vnd.savchats.archive+json`), downloaded or kept in SavDrive, and brought back on any
  device by merging. SavDrive knows it as a file of SavChats (`savdrive/lib/files.php`, `assets/office.js`).

## The encryption

All Web Crypto, nothing else.

- **Identity** — an ECDH P-256 key pair made in the browser the first time. The public key (SPKI) is in
  `ch_profiles.pub`; the private key (PKCS#8) only encrypted with a key of the Vault (`keybox`), so every device of the
  account has the same identity.
- **Archive** — from the master key of the Vault (`../savdrive/assets/vaultcore.js`, `vaultui.js`) through HKDF-SHA-256:
  `savchats-archive-v1` (AES-256-GCM, settings, contacts, chats, messages, each item with its own nonce, its JSON padded,
  `savchats-item-v1|kind|uid` as additional data), `savchats-keybox-v1` (the private key), `savchats-names-v1` (HMAC:
  the uid of a message is an HMAC of its id, the same on every device, so a message fetched by two devices is kept once),
  `savchats-export-v1` (the `.savcha` files) and `savchats-proof-v1` (the proof: every change carries `X-Auth-Proof`,
  whose SHA-256 the server keeps in `ch_profiles.proof`).
- **Between two people** — ECDH of the two keys, then HKDF (`savchats-pair-v1|` and the two IDs in order) to an
  AES-256-GCM key; each envelope has `savchats-env-v1|from>to` as additional data and is padded (256 bytes for
  messages). A group message is one envelope per member. The server checks nothing but the size, and gives each
  envelope with the ID and the public key of who sent it, which the browser checks against the one it knows.
- **Files** — a random AES-256-GCM key per file, pieces of 2 MB each with `savchats-file-v1|n`; the key travels only
  inside the message. A file stays while a chat holds it (`ch_file_refs`).

Envelope kinds: `msg`, `rcpt` (delivered or read, by message id), `typ` and `pres` (gone after 30 s), `edit`, `del`, `react`,
`grp` (the state of a group, from an admin), `leave`, `timer`, `hi` (added, or the name shared now), `rules` (the rules of a
new chat), `rulesq` and `rulesa` (a change of the rules and the answers). They wait in `ch_inbox` until a device takes them (`ch.ack`),
at most 30 days. The browser asks every 2.5 s while the page is in front, 6 s when visible, 20 s in the background.

While the Vault is closed nothing can be read and nothing arrives: the envelopes wait on the server. If the Vault is
made again or reset, the archive cannot be opened any more: the app says so and offers to start again (`ch.forget`),
with the same ID and a new key.

## Reports, franking, blocking, invitation links

- **Report** (`assets/reports.js`, a message's menu, the info of a chat, the contact): the shared window of
  `../assets/savoffice/report.js` with what the report carries (`extra`): the last 80 messages of the chat to tick, opened in
  this browser, sent as plain text with `report.add` (`mod_route()` of `../identity/moderation.php`, kinds `chat` and
  `group`); the previews of pictures only when chosen, never a file or its key; «Also block» in the same window. The server
  keeps it in `ch_disclosed` (the text goes 90 days after the report is closed); a master reads it on `review.php` (only
  that, the look written in the log), blocks the account in every app from Admin, or stops it from writing to who
  reported it (the «suspension» of the shared moderation: `ch_stops`, its envelopes dropped by `ch.send`).
- **Message franking** (`crypto.js` frankBody, as Messenger does it): a message carries its franking key `fk` inside the
  envelope and the commitment `cm` = HMAC(fk, body) beside it (`ch_inbox.cm`); `ch.poll` gives it back signed
  (`fr.tag` = HMAC of a secret of the server kept in `meta.ch_frank_key`, with the two accounts and the time); the browser
  that gets it checks cm and keeps `m.fr` {body, fk, cm, tag, ts} sealed. A reported message whose proof checks
  (`frank_check`) is shown as verified, with the body as it was sent; the others (older SavChats, one's own) as not verifiable.
- **Block** stays in the browser (the contact, sealed): the server never knows.
- **Invitation links** (`assets/invites.js`, My ID): `#/i/<secret>?k=<hash of the key>`, 1/7/30 days, for 1, 10 or anybody,
  taken back at any moment (`ch.invite.new`, `ch.invites`, `ch.invite.drop`, `ch.invite.use`); the server keeps the SHA-256
  of the secret (`ch_invites`), the browser that opens it checks the key against the hash.

## How it is made

Same structure as SavAuthenticator and SavDiary, whose account, Vault and offline model it follows.

| | |
|---|---|
| `index.php` | the page (CSP, SavComponents, the SavOffice button, SavAccount) |
| `api/index.php` | JSON API: the accounts of SavSchedules (`auth.*`) and `ch.init`, `ch.setup`, `ch.put`, `ch.msgs`, `ch.get`, `ch.drop`, `ch.clear`, `ch.read`, `ch.forget`, `ch.lookup`, `ch.send`, `ch.poll`, `ch.ack`, `ch.file.new`, `ch.file.part`, `ch.file`, `ch.file.unref` |
| `lib/bootstrap.php` | database, session (cookie shared with the other apps), limits |
| `lib/schema.php` | tables `sch_ch_profiles`, `sch_ch_items`, `sch_ch_inbox`, `sch_ch_files`, `sch_ch_file_parts`, `sch_ch_file_refs`, `sch_ch_disclosed`, `sch_ch_stops`, `sch_ch_invites` (and `sch_ch_reports`, `sch_ch_suspended` of the shared moderation), created by the API the first time |
| `review.php` | what a report shows, for the masters (SavOffice Admin → SavChats → Reports) |
| `assets/vault.js` | the keys of the Vault, sealing and opening the archive, the identity |
| `assets/crypto.js` | the keys between two people, envelopes, files, fingerprints |
| `assets/data.js` | the archive in memory: settings, contacts, chats, messages, writing in batches |
| `assets/sync.js` | sending, receiving (poll), receipts, typing, groups, disappearing messages, notifications |
| `assets/chats.js`, `contacts.js`, `options.js` | the pages of the app |
| `assets/files.js` | files: encrypted in pieces, previews, SavDrive and the other apps |
| `assets/backup.js` | the `.savcha` files |

Limits: 200 000 items an account, 600 envelopes a minute, 64 people a group, files of 100 MB, 2 GB of files an
account, 120 IDs looked up an hour. No database of its own: it uses the one of SavSchedules
(`../savschedules/credentials.php`, or the path in `SAVOFFICE_CREDENTIALS`). The icons come from `icons/favicon.svg`
(`tools/make_icons.sh`). QR codes use the libraries of SavAuthenticator (`../savauthenticator/vendor/`).

## Next steps

- Push notifications while the page is closed (Web Push carries only a wake-up, the message stays encrypted).
- Voice messages and calls.
