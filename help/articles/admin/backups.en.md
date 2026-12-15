---
title: Backups and maintenance
summary: The Backups section of the admin portal: the encrypted nightly backups, a backup now, checking them, restoring a database or the files, and putting SavOffice in maintenance.
category: features
order: 20
keywords: backup, backups, restore, check, verify, maintenance, database, files, incremental, full copy, cron
---

The **Backups** section of the [admin portal](/admin/) shows the backups of every database and every file of SavOffice. The administrators open it (the accounts in `master_emails` of SavDrive), and it works while SavOffice is in maintenance too, so a restore can always be done.

> [!note]
> Every backup is encrypted with the key of the backups (`backup_password`). Without that key nothing can be checked or restored: keep a copy of it away from the server.

## How they are made

Every night, at the hour of the settings, a backup starts by itself:

- **the databases**: all of them, every day; the last ones are kept (usually 7);
- **the files**: a **full copy** every few days and, on the other days, an **incremental** one with only the files new or changed. The last full copies are kept with their incremental ones.

As soon as a backup is complete it is checked by itself.

At the top, four numbers say when **Databases** and **Files** were last saved, when the **Next backup** starts and how much the **Space of the backups** takes, with what is free on the disk.

## A backup now

1. Press **Back up now**.
2. Tick **with a full copy of the files** for a full copy instead of an incremental one; the text under the button says what will be saved.
3. You can close the page: the backup goes on by itself on the server.

While it works, the **Backup in progress** card shows how far it is and how long is left, with [[pause]] and **Stop**. A paused backup waits until you press **Resume**; at the hour of the next backup it is discarded and a new one starts. **Stop** deletes what it has not finished: what it saved completely stays and can be used.

## The list of the backups

The backups are grouped by date. The head of each date has when it started and ended, what it holds and how its checks went (**all checked**, **to check**, **1 damaged**…), and the label **full copy** or **incremental**.

Inside a date, each database and the files have:

- [[icon:file-search|Check]]: reads the backup to its end to see that it can be restored;
- [[icon:rotate-ccw|Restore]] (or **Restore the files**).

A backup that did not end stays in the list, labelled **stopped**, **discarded** or **given up**: the parts saved completely can be used, the others are greyed out.

## Checking

**Check** restores nothing and changes nothing: SavOffice stays open. It opens the backup with the key, checks that the file is still the one written (its SHA-256 fingerprint) and reads it to the end: for a database the SQL must reach its last line, for the files the archive must hold every file of its list. **Check them all** does the same with every backup in the list.

A big backup takes a few minutes. Closing the page pauses the check; opening it again resumes it. The result stays next to the backup.

## Restoring

> [!warning]
> A restore brings the data back to how it was on that day: what changed after then is lost. During the restore SavOffice is in maintenance, and it opens again by itself at the end.

**A database**

1. Open the date and press [[icon:rotate-ccw|Restore]] next to the database.
2. Keep **First make a backup of the database as it is now (recommended)** ticked: it is the way back.
3. Tick **I understand** and press **Restore**.

If the database holds the accounts, you may have to sign in again at the end: the restore goes on anyway.

**The files**

1. Press **Restore the files** on the date you want: its full copy and the incremental ones after it are read.
2. Choose **Only those missing or different (recommended)**, or **All of them** to write them all again.
3. Tick **I understand** and press **Restore**.

Files that are on the disk now but were not then stay where they are. Keep the page open: the work moves on while it is open. If a backup is in progress, the restore asks to stop it.

## Maintenance

From **Settings** › **Maintenance**:

- **Put SavOffice in maintenance**: the page of SavOffice and every app show the [maintenance](help:savoffice/maintenance) notice; the rest of the site stays open. You can choose when it ends (**Until**, Rome time) and a message for the visitors.
- **Change the end** lengthens, shortens or takes away the end; **Leave maintenance** opens everything again.

Once it is on, the page checks as a visitor that the notice is really shown. The administrators with the maintenance key see the site as usual, with a small badge at the bottom.

## Settings and history

**Settings** shows the hours of the backups, the speed limit, how many databases and copies of the files are kept and the folder: they are changed in `cron/credentials.php`. The copies are on the same server: download them regularly somewhere else.

**History** lists backups, checks, restores and maintenances, with who did them or whether they started by themselves.
