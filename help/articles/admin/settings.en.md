---
title: The settings
summary: The Settings section of the admin portal: the settings every app shares, the maintenance of the site and, app by app, the numbers, the content and the reports to review.
category: features
order: 15
keywords: settings, administration, admin, maintenance, maintenance key, default space, vault, uploads, new accounts, activation, reports, moderation, suspend, savdrive, savphotos, savdocuments, savspreadsheets, savbooks, savpresentations, savschedules, savnewsletters, savscores, catalogue, savforms, savcalendar, savtasks
---

The **Settings** section of the [admin portal](/admin/settings/) holds everything an administrator changes or reviews in the apps of SavOffice. The apps have no admin area of their own any more: the [[admin]] item of their menu opens their part here.

> [!note]
> Only administrators who are signed in see this section of the guide: the others find it neither in the guide nor in the search.

On the left is the list of the sections: first **Shared** and **Maintenance**, then one app at a time. On a phone the list becomes a row that scrolls under the title. A red number next to an app says how many reports are waiting; **on** next to Maintenance says that SavOffice is in maintenance.

## Who can use it

The page opens for the administrators of SavDrive (the accounts in `master_emails` of SavDrive). Each app, though, answers only to its own administrators, the addresses in `master_emails` in its `credentials.php`: if you open an app you are not an administrator of, its part says so and shows nothing.

## Shared

They apply to every app, for every account without a choice of its own:

- **Default space**, with quick choices from 500 MB to 100 GB: the space of the whole suite, the same for files, documents, photos… of every app;
- **Share of the space for the Vault (%)**: 100% means the whole space;
- **Files uploaded or downloaded at the same time**, from 1 to 10, in SavDrive and SavPhotos: more can be faster, but they ask more of the server;
- **New accounts can use SavDrive and SavPhotos at once**: off, they wait until an administrator activates them in [Users](help:admin/users).

Below are the space given in all, what is kept now and what is free on the disk. Press [[save]] to apply them.

![The shared settings](img:admin/settings-shared "Settings › Shared: default space, Vault, files at the same time and new accounts")

Further down, **Elsewhere in the admin portal** leads to [Users](help:admin/users) (the space or the Vault of one person, activation, block, delete), to [Backups](help:admin/backups) (the nightly backups and the restores) and to [Help](help:admin/guide).

## Maintenance

While SavOffice is in maintenance, its page and its apps show the [maintenance](help:savoffice/maintenance) notice instead of working; the rest of the site stays open. The admin portal keeps working, signing in included.

- **Put SavOffice in maintenance**: choose when it ends by itself (**Until**, Rome time; empty: until you leave it) and, if you like, a message for the visitors.
- **Change the end or the message** lengthens it, shortens it (also with +15 min, +30 min, +1 hour) or takes the end away; **Leave maintenance** opens everything again.

While it is on, the page checks as a visitor that the notice is really shown: if visitors still see the site, it tells you. During a [restore](help:admin/backups) the maintenance ends by itself at the end; **Open SavOffice anyway** ends it earlier, but it is not advised.

**The key of the maintenance** (`maintenance_key` in `cron/credentials.php`) lets whoever uses it see the site as usual: open a page of the site once with `?maintenance=` followed by the key, and that browser sees everything for 7 days, with a small badge at the bottom. At the bottom are the last times the maintenance was switched on, changed or off.

## The apps

Each app has at the top its name, the [[icon:external-link|Open the app]] button and its tabs. **Overview** shows its numbers. The accounts are not managed here: blocking, unblocking, deleting them or changing their space is done in [Users](help:admin/users), and it holds for every app. Next to the owner of a report, **Owner in Users** opens their account at once.

![An app in the settings](img:admin/settings-app "The Overview of SavDrive, with its tabs and its numbers")

The administrators see who owns something and how big it is, never what is inside: a reported item can be looked at while its report is open.

Every app also has the **Log**: what the administrators did in that app (looked at, suspended, restored, decided a report…), who and when. It keeps the last 7 days: older lines are deleted by themselves. Blocks and unblocks of accounts go instead to the **History** of [Users](help:admin/users), for 7 days too.

The list has every app of the suite. The ones without an administration of their own (for example SavNotebooks, SavPdfs, SavMail) only have the **Overview**, with how many accounts used them and how many things they keep, never what, and the **Log**.

### The apps where people share

SavCalendar, SavChats, SavClasses, SavDiagrams, SavForms, SavInvites, SavNewsletters, SavScores, SavSplits, SavTasks, SavTrackers and SavWhiteboard have the **Reports** tab too: choose **To decide**, **Decided** or **All**, look at what was reported and press **Decide**.

- **Remove** suspends it: its owner keeps it and reads why, nobody else can open it. In SavChats it stops the account from writing to who reported it.
- **Dismiss** closes the report and the content stays.

A decided report can be **Restore**d (the suspension goes) or **Reopen**ed.

### SavDrive

- **Overview**: accounts, files, folders, space kept, space free on the disk and open reports. When accounts are waiting, a notice leads to Users, already filtered.
- **Reports**: the reported public links and temporary links. Choose **To decide**, **Decided** or **All**. [[icon:eye|Look at it]] opens the reported file; for a folder, **Open the link** opens its page. **Decide** asks for the decision:
  - **Remove**: turns the link off and, if you want, moves the file to the owner’s trash or blocks the owner in every app;
  - **Dismiss**: the content stays.

  Write why: with email set up, the owner gets the decision and its reason.

### SavPhotos

- **Overview**: the numbers of SavPhotos and **Who can use SavPhotos** for the accounts without a choice of their own: nobody until an administrator turns it on, or every account that can use SavDrive. Press [[save]].
- **Accounts**: search, filter (**All**, **With SavPhotos**, **Without SavPhotos**) and press **Turn on** or **Turn off**; **Back to the default** takes away the choice made for that account. With more accounts off, **Turn on for all** turns them on together. Whoever gets SavPhotos is told by email.

### SavDocuments, SavSpreadsheets and SavBooks

- **Overview**: accounts, blocked ones, documents (or workbooks, or books), the ones changed in 30 days, the pictures and the open reports.
- **Documents**, **Workbooks** or **Books**: search and press **Suspend** (nobody can open it any more) or **Restore**.
- **Reports**: as in SavDrive, choose **To decide**, **Decided** or **All**. **Review** opens the reported item; **Decide** asks for the decision: **Remove** suspends the document (or the workbook, or the book) and, if you want, blocks the owner in every app; **Dismiss** closes the report and the content stays. A decided report can be **Restore**d (the suspension goes) or **Reopen**ed.

### SavPresentations

- **Overview**: the numbers and the chart of the last 30 days.
- **Presentations**: search, filter (**All**, **With a link**, **Reported**, **Suspended**), **Look at it** (only the ones with a link or reported), **Suspend** with a note for the owner, **Restore**.
- **Reports**: as in SavDrive, choose **To decide**, **Decided** or **All**. [[icon:eye|Look at it]] opens the reported item; **Decide** asks for the decision: **Remove** suspends the presentation (with a note) and, if you want, blocks the owner in every app; **Dismiss** closes the report and the content stays. A decided report can be **Restore**d (the suspension goes) or **Reopen**ed.
- **Log**: who did what, in the last 7 days. Every look at a presentation is written here too.

### SavSchedules

- **Overview**: accounts, schedules, polls, answers, guests and open reports.
- **Schedules**: search, **Look at it**, **Suspend** or **Restore**.
- **Reports**: as in SavDrive, choose **To decide**, **Decided** or **All**. [[icon:eye|Look at it]] opens the reported item; **Decide** asks for the decision: **Remove** suspends the schedule and, if you want, blocks the owner in every app; **Dismiss** closes the report and the content stays. A decided report can be **Restore**d (the suspension goes) or **Reopen**ed.

### SavScores

- **Overview**: the numbers of the scores and of the Catalogue.
- **Catalogue**: the published scores, with search and filter (**All**, **Reported**, **Suspended**). **Look at it** opens one; **Suspend**, with a note for its owner, takes it out of the Catalogue; **Restore** puts it back. **The SavScores library** publishes or updates the scores in the public domain written out for the Catalogue.
- **Reports**: as in the other apps where people share.

### SavNewsletters

Every group of the platform, with who owns it, the address it sends from, the members, the subscribers and the newsletters. A click on a group opens its details, the members, why people left, the newsletters (a click opens the preview) and the subscribers. **Suspend the group** stops it: until you reactivate it nothing can be changed or sent and no subscribers are collected. The outgoing settings of the group (SMTP) are never shown here.
