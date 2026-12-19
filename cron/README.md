# Scheduled jobs

Two jobs keep SavOffice going: [`savoffice-checks.php`](#savoffice-checks) every 30 minutes (reminders, newsletters, shares
on a schedule, backups) and `cleanup.php` once a day.

## Daily clean-up

`cleanup.php`:

- **Every app:** deletes expired sessions and the sign-in attempts older than 2 hours (IP addresses are only used for rate
  limiting over the past 60 minutes). It never alters what people keep in the apps.
- **SavNewsletters only:** also deletes subscriptions never confirmed within 7 days (as its terms promise) and expired
  account-confirmation links.
- **SavDrive:** also deletes the files left in the trash for 30 days (from the disk too, in the `$storage_dir` of its
  `credentials.php`), uploads left half-way for 24 hours, accounts never confirmed within 7 days and expired links.
  Temporary links that are over (expired, out of downloads, revoked) end with the files uploaded only for them, deleted
  from the disk; the files of the drive they pointed to stay. SavDrive also does this by itself whenever such a link, or
  the list or space of its owner, is reached; scheduling `cleanup.php` hourly makes the deletion of unreached links tighter.
- **Files of SavOffice:** SavPresentations, SavWhiteboard and SavSplits keep their files in the storage folder of
  SavDrive (`apps/<app>/`, see `identity/storage.php`); what is still in their old `storage/` folders is moved there
  (`storage_moved` in the answer). SavPresentations also deletes its pictures left without an account.
- **SavDocuments and SavBooks:** also delete documents (books) left in the trash for 30 days, accounts never confirmed
  within 7 days and expired links. SavBooks without its own `credentials.php` uses the database of SavDocuments with its
  `sb_` tables.

## Installation

1. Upload the entire `cron/` directory to the server, including `credentials.php` (excluded from git). If missing, copy
   `credentials-sample.php` to `credentials.php` and set a long random key.
2. Schedule the cleanup job every day at 00:00 using either:
    - **URL:** `https://www.savoffice.eu/cron/cleanup.php?key=YOUR_KEY`
    - **Command line:** `php /path/to/site/cron/cleanup.php` (no key required)
3. Schedule the checks of SavOffice every 30 minutes (`0,30 * * * *`), see [SavOffice Checks](#savoffice-checks); they
   also make the [backups](#backups), once `backup_password` is set:
    - **URL:** `https://www.savoffice.eu/cron/savoffice-checks.php?key=YOUR_KEY`
    - **Command line:** `php /path/to/site/cron/savoffice-checks.php` (no key required)

## Responses

- `200` with cleanup summary, for example:
  `{"ok": true, "deleted_expired": {"savdocuments": {…}, "savbooks": {…}}, "storage_moved": {…}}`
- `403` Invalid or missing key
- `503` Missing `credentials.php` or key is too short
- `500` The clean-up of at least one app failed (code in the response, details in the PHP error log)

## SavOffice Checks

`savoffice-checks.php` runs, every 30 minutes, everything the apps of SavOffice need to check: schedule only this one
instead of each script below. It runs them one after the other, each in a process (command line) or a request (URL, with
the same key) of its own, because every app loads its own libraries and every script ends on its own; a script that
fails or is missing does not stop the others. A run still going makes the next one skip its turn (lock file).

| Script | What |
|--------|------|
| `savnewsletters-schedule.php` | SavNewsletters: newsletters whose slot has come, the sending queue |
| `savnewsletters-reminders.php` | SavNewsletters: proposals waiting for approval near their slot |
| `savtasks-reminders.php` | SavTasks: the reminders of the tasks by email |
| `savclasses-reminders.php` | SavClasses: the day before an assignment is due, an email to the students who have not handed it in |
| `savoffice-shares.php?app=…` | [Sharing on a schedule](#sharing-on-a-schedule): who gets access now (with the email) and whose access ends, once for each app that shares with people |
| `backup.php` | The [backups](#backups): once a day, a little at each run until complete |
| `indexnow.php` | [IndexNow](#indexnow): the pages of the site new or changed since the last run, told to Bing and the other engines of IndexNow |

A new app with something to check every 30 minutes: one more line in `JOBS` at the top of the script. A line can carry a
query (`savoffice-shares.php?app=savdrive`): added to the address by URL, given as `--app=savdrive` from the command line. Each script still
works alone (same URL and key, or command line). Do not schedule them on their own as well as `savoffice-checks.php`.

- **URL:** `https://www.savoffice.eu/cron/savoffice-checks.php?key=YOUR_KEY` (same key; each script may take up to 5
  minutes, the sending of newsletters about 4)
- **Command line:** `php /path/to/site/cron/savoffice-checks.php` (no key required)
- **Response:** `200` when every script answered well, `500` when at least one failed (the PHP error log names it), with
  the answer of each one:
  `{"ok": true, "utc": "2026-11-26 18:30", "jobs": {"savnewsletters-schedule": {"ok": true, "seconds": 2.1, "result": {…}}, "savnewsletters-reminders": {…}, "savtasks-reminders": {…}}}`

## SavNewsletters

Both scripts read `savnewsletters/credentials.php`. They run **every 30 minutes** through `savoffice-checks.php` (or each
on its own, e.g. `0,30 * * * *`):
newsletters leave on 30-minute slots chosen in each group's timezone.

### savnewsletters-schedule.php

1. Proposals whose slot has passed without a publisher's approval become `expired` and go back to their author (email).
2. Approved newsletters whose slot has come start sending: recipients are fixed at that moment (active subscribers, of
   the newsletter's language if it has one).
3. The queue is sent from each group's own SMTP, at most 400 messages / 4 minutes per run and never more than the
   group's **emails per hour** (Settings → Outgoing address, default 200): larger lists continue at the next runs.
   Messages leave 0.15 s apart. A temporary refusal (4xx, e.g. "too many messages", or a connection problem) stops that
   newsletter for this run and the address is retried later, at the end of the queue; only permanent refusals (5xx)
   count as failed. After 3 days whatever is still queued is given up. When a newsletter is finished its author gets an
   email with the numbers. A lock file prevents two runs at once.

- **URL:** `https://www.savoffice.eu/cron/savnewsletters-schedule.php?key=YOUR_KEY` (same key)
- **Command line:** `php /path/to/site/cron/savnewsletters-schedule.php` (no key required)
- **Response:**
  `{"ok": true, "expired": 0, "started": 1, "messages": {"sent": 120, "failed": 0, "deferred": 0, "finished": 1}, "utc": "2026-11-16 18:30"}`

### savnewsletters-reminders.php

When a newsletter waiting for approval is less than 24 hours from its proposed slot, its group's publishers, admins
and owner get one reminder email (at most one per proposal).

- **URL:** `https://www.savoffice.eu/cron/savnewsletters-reminders.php?key=YOUR_KEY` (same key)
- **Command line:** `php /path/to/site/cron/savnewsletters-reminders.php` (no key required)
- **Response:** `{"ok": true, "reminded": 1}`

## SavTasks Reminders

`savtasks-reminders.php` sends the reminders of the tasks of SavTasks by email. It reads `savschedules/credentials.php`
(SavTasks uses the database, the accounts and the SMTP of SavSchedules). It runs **every 30 minutes** through
`savoffice-checks.php` (on its own, more often is fine too: every 5 or 15 minutes makes reminders arrive closer to
their time).

Every task not done whose reminder time has come gets one email at the first run after that time (with a run every 30
minutes, at most half an hour late); the reminders of one account that fall in the same run go together in one email.
A reminder more than 2 days old is not sent (the job did not run): it is only marked as gone. Nothing goes to accounts
that switched the emails off (SavTasks → Settings → Reminders), not confirmed or blocked. While SavTasks is open the
browser shows the reminder at its exact time anyway.

- **URL:** `https://www.savoffice.eu/cron/savtasks-reminders.php?key=YOUR_KEY` (same key)
- **Command line:** `php /path/to/site/cron/savtasks-reminders.php` (no key required)
- **Response:** `{"ok": true, "accounts": 2, "sent": 2, "skipped": 0}`

## Sharing on a schedule

In the apps that share with people (SavDocuments, SavBooks, SavSpreadsheets, SavPresentations, SavDrive, SavCalendar,
SavWhiteboard) the owner can choose whether the person gets an email, and give the access from a time and/or until a
time, on the half hour. The shared code is `identity/share-plans.php`: the people still waiting for their start are in a
table of plans of each app (`share_plans`, `sch_cal_share_plans`, `sch_wb_share_plans`), not among the people, so nothing
lets them in early; the people of each app have `ends_at`.

Each app moves the plans whose start has come into its people (with the email, if chosen) and takes off the people whose
end has come **at the start of every request of its API** (also CalDAV and the calendar feeds), so the access opens and
closes on time whenever someone uses the app. `savoffice-shares.php` does the same every 30 minutes through
`savoffice-checks.php`, one app per run, for the emails of the times nobody opens the app: since the times are on the half
hour, they leave on time.

- **URL:** `https://www.savoffice.eu/cron/savoffice-shares.php?key=YOUR_KEY&app=savdocuments` (same key)
- **Command line:** `php /path/to/site/cron/savoffice-shares.php --app=savdocuments` (no key required)
- **Response:** `{"ok": true, "app": "savdocuments", "started": 1, "ended": 0, "utc": "2026-12-13 18:30"}`

## Backups

`backup.php` backs up SavOffice, encrypted: the databases and the files of its apps (`SUITE_APPS` in
`identity/suite.php`). It is one of the [SavOffice Checks](#savoffice-checks): nothing else
to schedule. The code is in `backup-lib.php` (the backups) and `backup-restore.php` (checking and restoring, for the
[admin portal](#the-admin-portal)).

- **Databases:** every database named in the `credentials.php` of the apps of SavOffice, once each (the same database
  used by several apps is dumped once): `db-<database>-<date>.sql.gz.enc`, SQL compressed with gzip. Every day; the last
  `backup_keep` (7) are kept.
- **Files:** the storage folder of SavDrive, which holds the files of every app of SavOffice (`apps/` inside it), plus
  whatever is still in the old `storage/` folders of the apps, as a tar:
  - a **full copy** (`files-<date>.tar.enc`) every `backup_full_days` (7);
  - on the other days an **incremental** one (`files-<date>.inc.tar.enc`): only the files new or changed since the
    backup before it (size or time), so a night with few changes is short and small.
  - A full copy and its incrementals are a **chain**: restoring a day needs the full copy and every incremental up to
    that day. The last `backup_full_keep` (2) chains are kept; an older chain goes only once a newer full copy is
    complete.
  - Each tar starts with `.backup/manifest.tsv`, the list of every file of the storage at that moment (name, size,
    time, and whether this tar holds it): it is what a restore uses to know what a day looked like, deleted files
    included. A file deleted while the backup ran is listed in `.backup/gone.tsv` at the end.
- **When:** from `backup_hour` (03:00, Rome time) to `backup_until` (02:00 the next day, an hour before the next one). Each call works for `backup_seconds` at most
  (200), then asks for the next call at once (it calls `backup.php` itself, `&chain=N`), which goes on where it
  stopped; the cron every 30 minutes takes it up again if a call is lost. What is not done by `backup_until` waits for the next night (`null`:
  no end). Until complete a backup is a `.part` file.
- **Speed:** at most `backup_mbps` MB/s read and written (20; `0`: no limit), with short pauses, so the site stays fast
  while it runs.
- **Space:** before a files backup it checks the free space and, if needed, deletes the oldest chain first; with no room
  it skips the files and says so (`"error"`, HTTP 500).
- **Fingerprints:** the SHA-256 of every backup is noted while it is written (`.work/sums.json`); a check reads the
  backup again and compares, so a damaged copy is found before it is needed.
- **Checked by itself:** as soon as a backup is complete (the nightly one or one made by hand, at any hour), what it
  made is checked at once, call after call as the backup itself (`.work/checknow.json`, the newest first, as **Check**
  in the portal does; a big one goes on at the next call, `.work/autocheck.json`), until every backup is checked. The
  older backups not checked yet are checked too, in the hours of the backups. Each backup is checked once; the portal
  shows the check in progress and the result, marked *checked by itself*.
- **Now:** `…/cron/backup.php?key=YOUR_KEY&force=1` (or `php backup.php --force`) starts one at once, also outside the
  hours, for example before maintenance work (`&full=1` / `--full`: a full copy of the files); as every backup in progress, it calls
  `backup.php` again by itself (`&chain=N`, with the address of the site of the last call through the web, in
  `.work/site.json`) until it is complete, so it needs no one to call it again; the cron goes on with it if a call
  does not get through. The admin portal does the same with one button, and the page can be closed meanwhile.

In `cron/credentials.php` (see `credentials-sample.php`):

| Key | |
|-----|-|
| `backup_password` | **Required**, at least 16 characters: it encrypts every backup. Keep a copy in a password manager: without it nobody can open the backups |
| `backup_dir` | Where they go. Default `cron/backups/` (blocked from the browser); better a folder outside the site, if the hosting has one |
| `backup_keep` | Database backups kept (7) |
| `backup_files` | `false`: only the databases |
| `backup_full_days`, `backup_full_keep` | A full copy of the files every so many days (7); chains kept (2) |
| `backup_hour`, `backup_until` | From (3) and to (2) which hour, Rome time; `backup_until => null`: no end |
| `backup_seconds`, `backup_mbps` | How long each run works (200), the top speed in MB/s (20, `0` = no limit) |
| `backup_db_files` | Optional: the `credentials.php` files to read the databases from (paths from the site root), instead of those of the apps of SavOffice |

For a local test copy of the site: the environment variable `CRON_CREDENTIALS` names another file in place of
`cron/credentials.php`, and `MAINTENANCE_FILE` another place for the flag in place of `/.maintenance` (the gate reads
both). Never let a test write `/.maintenance` or `/.user.ini` into a folder that is copied to the server: a
`.user.ini` with the path of another computer breaks every PHP page of the site.

### The admin portal

`/admin/` (only for the `master_emails` of SavDrive, signed in to SavOffice; it asks
`savdrive/api/backups.php`) shows the backups and what the nightly job is doing, and:

- **Back up now**, optionally with a full copy of the files; what it made is checked right after, by itself. The page
  may be closed meanwhile: the backup and then its check go on on the server by itself.
- **Pause** the backup in progress (the nightly one too) and **Resume** it from where it was (`.work/paused.json`:
  while it is there nobody works on it). At `backup_hour` a paused backup is discarded and the new one starts in its
  place; one in progress (not paused) goes on instead, and no new one starts next to it.
- **Stop** the backup in progress, after a confirmation (`.work/stop.json` asks the call at work to stop at its next
  step): what it did not finish is deleted, what it saved completely stays. While one runs, **Back up now** is off.
- A backup that did not end (stopped, discarded when paused, given up after a week without moving) stays in the list,
  marked so (`.work/ended.json`, the last 10 of 30 days): the databases it did not save and its incomplete files are
  shown greyed out, with why, and cannot be checked or restored.
- **Check** one backup or all of them: each is decrypted and read to the end (the SQL to its last line, the tar to its
  last file) and its fingerprint compared. The result stays next to the backup until the file changes.
- **Restore** a database (optionally after a backup of it as it is now, to go back) or the files of a day:
  *repair* writes only the files missing or different from that day, *all* writes every file again. Files created
  after that day are left where they are. While a restore runs **the site is in maintenance**, by itself: it opens
  again when the restore ends well. If it stops or fails, the site stays in maintenance (the page says so) until it is
  switched off there, after checking the data.
- **Maintenance of SavOffice:** the whole site waits. On and off, with an optional end time (it opens again by itself at that time) and a message; while it runs its
  end can be moved (longer, shorter, none) or its message changed, and the pages of maintenance already open show the
  new time by themselves (the gate sends `X-Maintenance-Rev`, which changes with the file). The page asks a
  page and an API as a visitor would (no cookie) and says whether visitors really see the maintenance; it checks
  again by itself, and says when the maintenance is over.

The steps run from the open page, a little at a time (the hosting stops long requests): closing the page pauses a
check or a restore, opening it again resumes it.

**Opening a backup by hand** (any computer with OpenSSL, macOS and Linux included; the password is asked):

```bash
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 -in db-NAME-DATE.sql.gz.enc | gunzip > db.sql
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 -in files-DATE.tar.enc | tar -x
```

**Restoring by hand:** `mysql -u USER -p DATABASE < db.sql` (or Import in phpMyAdmin) recreates every table of that
database. For the files, extract the full copy and then each incremental of its chain in order, up to the day wanted;
then put `storage/` back as the storage folder of SavDrive (and `old-storage/<app>/` back into `<app>/storage/`, if
present). Files deleted before that day are still there: `.backup/manifest.tsv` of the last tar lists the ones that
belong.

**Off the server:** these copies protect from mistakes and bugs, not from the loss of the server: download them
regularly (by FTP, from `backup_dir`) to another place. They are encrypted, so any place will do.

## Maintenance

While the file `/.maintenance` exists, every page, API and app of the site answers "maintenance in progress" (HTTP
503: a page for browsers, `{"error": "maintenance"}` for apps), except for whoever has the key.

1. **Once:** set `maintenance_key` (16+ characters) in `cron/credentials.php`, then open
   `…/cron/maintenance.php?key=YOUR_KEY&action=install`. It writes `/.user.ini` with the path of
   `include/maintenance-gate.php` on this server, so the gate runs before every PHP script (within 5 minutes). Open
   `…/cron/maintenance.php?key=YOUR_KEY` after a few minutes: `"gate_running": true` means it works. If it stays
   `false`, PHP runs as an Apache module: add the `htaccess_line` it gives to `/.htaccess`.
2. **On:** `…/cron/maintenance.php?key=YOUR_KEY&action=on` (optional `&until=2026-12-13 10:00`, `&note_it=…`,
   `&note_en=…`), or by FTP: copy `cron/maintenance-sample.json` to the root of the site as `.maintenance`, then edit
   or remove `until` (time of Rome) and `note`. An empty `.maintenance` works too (no time, no note). Or from the
   [admin portal](#the-admin-portal). At `until` the maintenance is over by itself.
3. **See the site anyway:** open any page with `?maintenance=YOUR_MAINTENANCE_KEY` once: a cookie (7 days) lets that
   browser in, with a badge at the bottom; tap the badge (or `?maintenance=off`) to leave.
4. **Off:** `…/cron/maintenance.php?key=YOUR_KEY&action=off`, or delete `/.maintenance`.

**Only a part:** with `"paths": ["savbooks", "savdrive", …]` in `/.maintenance` only those top folders wait. Otherwise the
whole site does; the admin portal adds `"scope": "savoffice"`, to tell its own maintenance from one made elsewhere.

**No setup needed:** every page and API of SavOffice (`/` and each app's `index.php`, `api/`, `dav/`…) loads the gate on
its first line, so the maintenance works at once, on any server, with no `/.user.ini`. A new entry point gets the same
first line. Step 1 only covers the PHP files that do not load it.

A whole-site `/.maintenance` stops everything at once: the site and every app. The apps opened from
their cache (installed apps, SavOffice for Mac) get a 503 with `X-Maintenance: on` from their API, and
`assets/savoffice/savoffice.js` covers them with the same notice (until when, the note), which tries again every minute
and reopens the app when the site is back.

`maintenance.php`, `backup.php` and the admin portal of the backups always work, also during maintenance; the other cron jobs called by URL wait (from
the command line they still run). From the command
line: `php maintenance.php status|on|off|install [--until="…"]`. `/.maintenance` and `/.user.ini` belong to the server
only and are never in git.

## IndexNow

`indexnow.php` (every 30 minutes through `savoffice-checks.php`) reads `/sitemap.xml` and sends to IndexNow
(`api.indexnow.org`: Bing, Yandex, Seznam, Naver, Yep) only the pages new or changed since the last run, by their
`<lastmod>`. What was sent is kept in `<storage of SavDrive>/apps/indexnow/sent.json`; a refusal is sent again next time.
Google does not take part in IndexNow: it reads the sitemap, submitted in Search Console.

The key is public by design: the file `/<key>.txt` at the root of the site (keep it, with the same key as `KEY` in the
script). Every page again: `php indexnow.php --all` or `…/cron/indexnow.php?key=YOUR_KEY&all=1`.
