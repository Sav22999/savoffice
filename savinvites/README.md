# SavInvites

Free, open invitations, part of **SavOffice** — an alternative to Apple Invites, Evite and Paperless Post. Birthdays,
weddings, graduations, baptisms, aperitifs and any other party: a beautiful invitation with a link to share, answers
without an account (yes, maybe or no, who comes along, the questions of the hosts), places with a waiting list, things
to bring or a gift list, a board with news. The events show in **SavCalendar**. The same account as the other apps of
[SavOffice](../), at `/savinvites/`. Italian and English.
<https://www.savoffice.eu/savinvites/>

## Stack

- PHP 7.4+ and MySQL 5.7+ / MariaDB 10.3+ (PDO). **No credentials of its own**: it reads `../savschedules/credentials.php`
  (same database, same accounts, tables `sch_users`…). Its tables are next to them, `sch_inv_*`, created by the API at
  its first answer. An optional `credentials.php` overrides some values (see `credentials-sample.php`).
- No build step and no libraries: ES modules in `assets/`. Controls: SavComponents (Soft style, as the other apps of
  SavOffice) from `../assets/sav/`. Pictures: `../assets/savoffice/media.js` (device, camera, SavDrive, SavPhotos).
- Google and SavAccount sign-in: `../identity/`. The SavOffice button: `../assets/savoffice/savoffice.js`.

| Path | What |
|------|------|
| `index.php` | The app, and for a shared link (`?i=<invitation>`) the preview of chats and social networks (title, who invites, when and where, the picture) |
| `api/index.php` | JSON API (the actions are listed at its top) |
| `lib/invites.php` | Look, settings, questions, the state of an invitation, places and waiting list, things to bring, weather, places on the map, `.ics`, CSV |
| `lib/schema.php` | The tables `sch_inv_profiles`, `sch_inv_events`, `sch_inv_guests`, `sch_inv_items`, `sch_inv_claims`, `sch_inv_posts` |
| `lib/mail.php` | Emails of the account, a new answer to the hosts, the answer and its link to the guest, news, reminders, a freed place, a cancelled event |
| `assets/home.js` | The home, as the other SavOffice homes: its sections, each at its own address (`#/upcoming`, `#/drafts`, `#/occasions`…), the invitations as a grid or a list, and the occasions to start from (`themes.js`) |
| `assets/editor.js` | The editor, laid out as the other SavOffice editors: the parts of the invitation on the left, the invitation in the middle with its status bar, the panels (event, look, answers, things to bring) on the right with their rail; publishing and sharing |
| `assets/guests.js` | The guests of an invitation: numbers, answers, answers written by hand, reminders, CSV, things to bring, the board |
| `assets/invite.js` | The invitation (`#/i/<invitation>[/g/<secret>]`): answering, who is coming, what to bring, the board |
| `assets/themes.js`, `anim.js` | Occasions, colours, fonts, patterns; the little celebration (respects reduced motion) |
| `assets/files.js` | `.savinv` (with or without the guests) |
| `assets/account.js`, `hero.js`, `options.js`, `changelog.js`, `version.js`, `ui.js`, `time.js`, `i18n.js` | First page and accounts, settings, what's new, helpers |
| `sw.js` | Shell for installing the app: bump `CACHE` when the list of files changes |

## Invitations

- **Event**: title, who invites, start and end (kept in UTC, chosen on the clock of the zone of the invitation), place
  and address (found on OpenStreetMap by the server, so that guests get directions and the weather), a message, the
  moments of the day (ceremony, lunch, party: each with its time and place).
- **Look**: thirty occasions in four groups (family and big days, parties and friends, holidays of the year, work and
  groups), each with its colours, font, pattern, celebration and frame, and with what a new invitation starts with; sixteen
  ready styles; a picture on top (made smaller in the
  browser, checked on the server, also the picture of the preview in chats).
- **Answers**: yes, maybe (can be turned off) or no; adults and children who come along (how many at most); questions
  (short, long, one or more choices; asked to who comes or to everyone; required ones only to who says yes); a note;
  the email asked, optional or not asked; a deadline for the answers; **places** counting who comes along, with a
  **waiting list** (who waits comes in, first come first served, when places free up, and gets an email).
- **On the invitation**: who is coming (names and numbers, only numbers, or nothing), countdown, weather of the day
  (Open-Meteo, ten days before, asked by the server and kept three hours), the board, `.ics` for any calendar.
- **Things to bring**: items with how many and a link; guests take what is left; "secret" for a gift list (guests see
  only what is left, the hosts who takes what).
- **Guests**: every answer with its questions, note and what it brings; answers written by hand (by phone…); a reminder
  by email to who said maybe (once a day, with a new personal link); CSV; news on the board, also by email to who comes,
  might or waits (ten a day).
- A guest has a secret link to change the answer (only its SHA-256 is kept), remembered in the browser; signed in, the
  answer is kept with the account too and the event shows in their SavCalendar.
- An email to the hosts at every answer (50 a day per invitation at most), switched on per invitation.
- **Trash**: «Move to the trash» (with Undo) instead of deleting; in the trash (`deleted_at`) an invitation keeps its
  guests and answers, its link stops working and it leaves SavCalendar; it can be restored or deleted forever, and after
  30 days it goes for good (when its owner's list is read).
- **Trash of the guests**: an answer moved to the trash keeps its answer aside (`was_answer`; `answer` becomes `trash`,
  so every count, the waiting list, the emails and SavCalendar leave it out); what it took is free again and its link
  shows no answer; restored as it was (places not checked) or deleted forever; after 30 days it goes by itself.
- Protection: a hidden field for machines, answers and messages limited for one address, answers checked against the
  questions, CSV cells that start like a formula are made text. Maps open only when pressed; weather and places are
  asked by the server, never by the guests' browsers.

## With SavCalendar

`savcalendar/lib/cal.php` (`invite_items()`) reads `sch_inv_events` and `sch_inv_guests`: the events one sends (not the
drafts, nor the ones taken out of the calendar, nor the ones in the trash) and the ones one answered yes, maybe or from the waiting list while
signed in, in the colour of the invitation, as a layer of its own ("SavInvites") shown only to who has invitations.
Read-only there, with a link to the guests or to the invitation.

## With the other apps

- **Into SavInvites**: `#/new?kind=…&title=…&start=…&end=…&day=…&tz=…&place=…&address=…&descr=…&from=…` opens the
  New invitation window already filled in (`start`/`end` in UTC, or `day` alone: noon on the clock of `tz`; `kind` one of
  the occasions). Used by SavSchedules (the chosen date of a poll), SavCalendar (an event of one's own calendars, a
  birthday), SavContacts (the birthday of a contact) and SavClasses (a class, for its teachers).
- **Out of SavInvites**: SavSplits (`#/new?kind=event&name=…&people=…`, the event and who comes), SavMail
  (`#/compose?to=…`, one guest), SavCalendar (`#/day/…`), SavSchedules (a new poll, to find the date first).

## Files

- `.savinv`, the format of SavInvites: JSON (`application/vnd.savinvites.invite+json`), `{app: "SavInvites", version: 1,
  event: {title, hosts, descr, starts, ends, tz, place, address, lat, lng, parts, theme, settings, items, guests?}}`.
  Opening one creates a new draft, with its guests when chosen.
- `.csv` of the guests (UTF-8 with BOM, one row per answer, a column per question).

## Install

Nothing to fill in when SavSchedules is installed. No cron jobs: places, waiting lists and deadlines are checked at
every answer.
