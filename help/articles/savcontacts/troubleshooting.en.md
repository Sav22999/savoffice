---
title: Problems and questions
summary: What to do when a device does not sync, a file is not imported, a contact disappears or an error appears.
category: problems
order: 10
keywords: problems, error, does not sync, carddav, password, import, vcf, csv, contact missing, duplicates, birthday, photo, limit
---

## The phone or the program cannot sign in

Check the three things in [[menu:Settings > Phone and other apps]]:

1. **The password is the one of the device**, not the one of your account. If you sign in with SavAccount, your account
   has no password to use here: you need a device password anyway.
2. **The user name is the email** of your account, written in full.
3. **The server is written right**: `https://www.savoffice.eu/savcontacts/dav/`. On iPhone, iPad and in the Contacts app
   on a Mac write it **without** `https://`.

The password is four groups of letters and numbers separated by hyphens: capitals and spaces do not matter, the hyphens
do. It is shown only once: if you no longer have it, delete it with [[delete]] and make a new one
([Sync contacts with your phone and computer](help:savcontacts/sync-setup)).

![Phone and other apps in the settings](img:savcontacts/settings-devices "The server, the user name and the passwords of the devices")

### What “Try the connection” says

| Message | What it means |
|---|---|
| *It works: this server answers as CardDAV.* | the server is fine: check again what you wrote in the device |
| *The server does not receive the password…* | a problem of the server, not yours: write to the support ([Status and support](help:status-and-support)) |
| *The server refuses the methods of WebDAV…* | this too depends on the server: write to the support |

## The device syncs, but something is off

- **Contacts made on the phone do not arrive**: on the phone choose the SavContacts account as the default account for
  new contacts ([iPhone and iPad](help:savcontacts/sync-iphone)). A contact saved in iCloud or Google does not arrive.
- **The phone does not show the groups**: groups travel as *categories*, which not every phone shows. In SavContacts the
  contact stays in its groups, and among the favourites.
- **On Android** let DAVx⁵ skip battery optimisation, otherwise it stops syncing in the background
  ([Android](help:savcontacts/sync-android)).
- **Changes arrive late**: the phone syncs at its own pace. SavContacts open in the browser shows the changes from the
  other devices within half a minute.

**20 devices at most**: delete the passwords you no longer use; next to each one you see when it last synced.

## A file is not imported

| Message | What to do |
|---|---|
| **No contacts in this file…** | SavContacts reads vCard (.vcf), CSV of Google or Outlook and .savcon: export again in one of these formats |
| **The file is too big (over 8 MB).** | split it, or export without photos from the program you used before |

At the end of the import you see how many contacts were **added**, **updated** and **left out**: those with no name and
no details are left out. See [Import contacts](help:savcontacts/import-contacts).

## After an import I have duplicates

Open [[icon:merge|Duplicates]]: SavContacts shows the contacts that look alike and merges them into one
([Find and merge duplicates](help:savcontacts/duplicates)). From 2 to 20 contacts are merged at a time.

## A contact disappeared

- Look in the **Trash**: deleted contacts, from a synced phone too, stay there 30 days
  ([Delete and restore contacts](help:savcontacts/trash)).
- Check that no group is chosen in the side menu, and that no search is still written
  ([Search and sort contacts](help:savcontacts/search-sort)).

## I do not see the birthdays

- The contact needs its **birthday** filled in.
- Check **Birthday today** and **Birthdays coming** in [[menu:Settings > Contacts]]
  ([SavContacts settings](help:savcontacts/settings)).
- They also show in SavCalendar, as a calendar of their own
  ([Birthdays](help:savcontacts/birthdays), [SavContacts and the other SavOffice apps](help:savcontacts/other-apps)).

## Other messages

| Message | What to do |
|---|---|
| **That is not a photo (JPEG, PNG, WebP or GIF).** | choose a photo in one of these formats |
| **You reached the most contacts (20,000).** | delete the contacts you do not need and empty the trash |
| **200 groups at most.** / **There is already a group with this name.** | use a group you already have, or another name |
| **Your space of SavOffice is full…** | free some space in SavDrive: there is one for every app |
| **No connection.** | check the network |
| **The session expired: reload the page.** | reload the page |

Did not find the answer? See [Status and support](help:status-and-support).
