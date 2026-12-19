# SavClasses

Free, open classes for a school, a course or a group, part of **SavOffice** — an alternative to Google Classroom.
Teachers write announcements, give assignments (instructions, files, links, a due date, points) and share materials by
topic; students join with a code or a link, hand in files, links and a text, and see the grade and the comment once the
work is returned. A register with every grade (CSV), a list of what is to do across every class, private comments
between a student and the teachers. The same account as every app of SavOffice.
<https://www.savoffice.eu/savclasses/>

**In testing**: not in the lists of the site, not indexed, and only the master admins of the platform make classes
(`CREATE_MASTERS_ONLY` in `lib/bootstrap.php`); everybody with an account can join one with its code.

A class has as many teachers as it needs: they join with a code of their own (`tcode`, never the one of the students) or
are added by email (`cls.invite`). Its owner (who made it, or the teacher it was handed to with `cls.owner`) is the only
one who archives or deletes it and changes the other teachers; when the owner's account goes, the teacher who joined
first owns it.

## Stack

- PHP 7.4+ and MySQL 5.7+ / MariaDB 10.3+ (PDO). **No credentials of its own**: it reads `../savschedules/credentials.php`
  (same database, same accounts, tables `sch_users`…). Its tables are next to them, `sch_cls_*`, created by the API at
  its first answer. An optional `credentials.php` overrides some values (see `credentials-sample.php`).
- The files of the classes are **files of SavDrive**, as for the other apps that keep files: each one goes into the
  SavDrive of who uploads it, in My drive › SavClasses › <class> (`lib/drive.php`, through the connection of
  `../savdrive/lib/space.php`), and counts in their space. `api/?r=cls.file` serves it to the members who may see it,
  without sharing anything in SavDrive. Without SavDrive the files stay in `<storage of SavDrive>/apps/savclasses`.
- No build step and no libraries: ES modules in `assets/`, controls from SavComponents (`../assets/sav/`).

| Path | What |
|------|------|
| `api/index.php` | JSON API (the actions are listed at its top) |
| `lib/classes.php` | Who may do what, what the browser receives of a class, a post and a piece of work; the files |
| `lib/drive.php` | The files as files of SavDrive: the folder of each class, storing, reading, the trash |
| `lib/schema.php` | The tables `sch_cls_profiles`, `sch_cls_classes`, `sch_cls_members`, `sch_cls_posts`, `sch_cls_comments`, `sch_cls_submissions`, `sch_cls_files`, `sch_cls_folders` |
| `lib/mail.php` | Emails of the account, of new assignments and announcements, of work returned |
| `assets/home.js` | The classes as cards; creating and joining a class |
| `assets/space.js` | The space of a class, laid out as the editors of SavOffice: the bar, the classwork on the left, the rail of the sections and its panel |
| `assets/klass.js` | A class (in its space, with its bar: Invite, Create, .savcla, menu): stream, classwork, people, grades |
| `assets/work.js` | An assignment: handing in (a student), grading and returning (a teacher) |
| `assets/post.js` | Attachments, comments, the window that writes a post |
| `assets/todo.js` | What is to do (or to review) across every class |
| `assets/account.js`, `shell.js`, `options.js`, `changelog.js`, `version.js`, `store.js`, `ui.js`, `i18n.js`, `icons.js` | First page and accounts, the frame, settings, what's new, helpers |
| `sw.js` | Shell for installing the app: bump `CACHE` when the list of files changes |

## Emails

New assignments and announcements (when the teacher chooses), work returned, private comments, being added to a class,
a reminder sent by a teacher (`cls.remind`, at most every 6 hours) and the reminder of the day before:
[`../cron/savclasses-reminders.php`](../cron/savclasses-reminders.php), run every 30 minutes by
`../cron/savoffice-checks.php`, writes to the students who have not handed in an assignment due in the next 24 hours.
Times are written in the time zone of each person (its browser's, kept in its settings). Each person can turn off all
the emails (`mail`), the reminders (`remind`) or the private comments (`talk`) in the settings.

## Opening and closing, copies, the other apps

- Every piece of work has a kind (`cls_posts.wtype`): an assignment, a written test, an exercise, an oral test or a
  project. They all work alike; the kind gives its name and icon in the stream, To do, the register, the emails and
  SavCalendar.
- An assignment has an opening and a closing moment (both optional; `cls_posts.opens_at`, `closes_at`). Before it opens
  the students do not see it (nor in To do, nor in SavCalendar), and its email leaves when it opens
  (`cron/savclasses-reminders.php`). Once closed, the work no longer changes, and the students still see it read only or
  no longer see it (`after_close`). A teacher can open it or close it by hand, whatever the times say (`force_state`),
  and bring it back to its times (api `cls.state`).
- A file of an assignment can be given as a copy (`cls_files.copy`): the first time a student opens the assignment,
  while it is open, each gets their own copy, a file of the SavDrive of the teacher who owns the original, shared with the
  student (`copy_of`, `level`): to change while the work is not handed in and the assignment is open, then to read.
- A document of SavOffice kept in SavDrive opens in its app (`../<app>/?savdrive=<id>`, as SavDrive opens it; api
  `cls.open` shares it in SavDrive with who opens it). An empty document of SavDocuments, SavSpreadsheets,
  SavPresentations, SavWhiteboard, SavDiagrams or SavNotebooks is made right in an assignment or a piece of work (the same
  file SavDrive makes, `../savdrive/assets/office.js`). A form of SavForms (a quiz too) is attached as the link to answer
  it, chosen from the forms of the account (`../savforms/api/?r=forms.list`).

## With the other apps

- SavForms: the score of a quiz attached as a link shows in the work of each student (`form_scores` in lib/classes.php reads
  `form_forms` and `form_responses`: only the forms of a teacher of the class, the answers matched by account or email).
- SavMail: Write to the class (`../savmail/#/compose?cc=<teachers>&bcc=<students>&subject=<class>`) or to one person.
- SavContacts: the people of the class handed over as a vCard (`SavOffice.handTo`), their group named as the class.
- SavSpreadsheets: the CSV of the register is offered there (`SavOffice.csvMade`).
- SavDrive, SavCalendar, SavInvites and the editors of SavOffice: see above.

## .savcla files

A class saved whole (class menu › Save as a .savcla file; api `cls.export`): a ZIP with `mimetype`
(`application/vnd.savclasses.class+zip`), `class.json` (the class and its posts: kind, texts, links, due moments, points,
times, which files are given as a copy) and the files of the posts. Never its people, their work, grades or comments.
Opened (New › Open a .savcla file, dropped on the classes, an installed app, or from SavDrive with `?savdrive=<id>`) it
becomes a new class of who opens it (`cls.import`, then each file uploaded again and attached with `cls.attach`); no email
leaves, and the file is never written back. See `assets/files.js`.

## Who sees what

All the members of a class see each other's names, the announcements, assignments, materials and public comments. Only
the teachers see the emails, the code, every student's work and every grade. A student sees only their own work, their
grade once it is returned, and their private comments with the teachers.

## One account with the suite

The apps use the users and sessions of SavSchedules. While it is in testing SavClasses is in `SUITE_COOKIE_ALSO`
(`../identity/suite.php`), so the session cookie of the suite reaches its folder too. Deleting the account takes away its
memberships, its work and its comments; its classes stay with their other teachers (one left with no teacher is deleted
by the daily sweep of the API), and its files go with its SavDrive.
