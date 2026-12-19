---
title: Your data in SavTasks
summary: What SavTasks keeps, how to download everything in one file, make a backup, open a list again and delete the account.
category: account
order: 10
keywords: data, download my data, backup, export everything, json, privacy, delete account, remove
---

Your lists and tasks are saved in your account, on the SavOffice server: you find them the same on every device you sign
in on. Everything about your data is in [[menu:Settings > Your data]].

![Your data in the settings](img:savtasks/settings-data "Settings › Your data")

## What SavTasks keeps

- **Lists**: name, colour, icon, type (list, board, table, matrix, Gantt, habits), columns, order, the archived ones too.
- **Tasks**: title, notes, subtasks, labels, dates, repetition, reminder, priority, column, the done ones too, and the
  days marked on habits.
- **Time tracked**: the time entries, with their list and task.
- **Your settings**: time zone, view when it opens, reminders, look…

The SavCalendar events and SavSchedules polls made from tasks stay in their own apps.

## Download everything

1. Open [[menu:Settings > Your data]].
2. Press [[download-data]].
3. The file `savtasks-data.json` arrives: your account (name, email, date it was made), the settings, every list with all
   its tasks, and the time tracked.

It is a JSON file, readable by a program or by someone who can program. Calendars and polls are downloaded from their own
apps ([Download your data](help:savoffice/download-data)).

## A backup you can open again

The JSON file is for keeping your data; for a copy SavTasks can **open again**, download the lists one by one as
`.savtas`: [[more]] of the list › **Download (.savtas)**. With [[open-file]] (also from
[[menu:Settings > Your data > Open a file]]) a `.savtas` comes back as a new list, exactly as it was. See
[Import and export lists](help:savtasks/import-export).

> [!warning]
> A list moved to the trash stays there 30 days with its tasks, then it is gone for good; **Delete forever** there removes
> it at once. If you think you will need it again, **archive** it instead, or download it first ([Organise your lists](help:savtasks/manage-lists)).

## On the device

To work without a connection, SavTasks keeps in the browser the last lists you opened and the changes waiting to leave.
It is all wiped when you press [[sign-out]] ([Use SavTasks on a phone and offline](help:savtasks/phone-and-offline)).

## Delete the account

[[delete-account]], at the end of the section, deletes your SavOffice account in **every** app, for good, with
everything in it, also for the people you shared things with. If you have a password, it asks for it to confirm. Download
what you want to keep first. See [Delete the account](help:savoffice/delete-account).

For how SavOffice protects your data see [Privacy and security](help:savoffice/privacy-security).
