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
| `assets/klass.js` | A class: stream, classwork, people, grades |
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

## Who sees what

All the members of a class see each other's names, the announcements, assignments, materials and public comments. Only
the teachers see the emails, the code, every student's work and every grade. A student sees only their own work, their
grade once it is returned, and their private comments with the teachers.

## One account with the suite

The apps use the users and sessions of SavSchedules. While it is in testing SavClasses is in `SUITE_COOKIE_ALSO`
(`../identity/suite.php`), so the session cookie of the suite reaches its folder too. Deleting the account takes away its
memberships, its work and its comments; its classes stay with their other teachers (one left with no teacher is deleted
by the daily sweep of the API), and its files go with its SavDrive.
