---
title: Import contacts
summary: Bring the contacts of your phone, Google or Outlook into SavContacts with a vCard or CSV file.
category: files
order: 10
keywords: import, vcard, vcf, csv, google contacts, outlook, savcon, transfer, move address book
---

## The files SavContacts reads

| File | Where it comes from |
|---|---|
| vCard (.vcf) | Android phones and iPhones, Mac, Google, Outlook, Thunderbird: versions 2.1, 3.0 and 4.0, one or many contacts in a file |
| Google Contacts CSV | the export of Google (the old and the new columns) |
| Outlook CSV | the export of Outlook, with the columns in English or Italian |
| .savcon | the format of SavContacts, with groups and photos |

The file can be at most 8 MB.

## Import a file

1. Export the contacts from the program you used before (see below).
2. In SavContacts press [[new]] and choose **Import a file**.
3. Choose the file.

![The New menu](img:savcontacts/new-menu "The New menu, with Import a file")

At the bottom you see how many contacts were **added** and how many **updated**; those without a name or any details are **left out**.

You can also:

- drag the file onto the SavContacts page;
- use [[more]] in **Contacts**, the right click on the list or [[menu:Settings > Your data > Import a file]];
- with SavContacts [installed](help:savoffice/install-app) on your computer, open a .vcf or .savcon file with SavContacts;
- open a .savcon file from SavDrive.

## What happens to the contacts

- The **categories** of the contacts become SavContacts groups (made when missing).
- A contact with the same identifier as one you already have (for example exported from SavContacts and imported again) **updates** that one instead of making a copy.
- In a Google CSV, starred contacts are in your favourites here too.
- Fields SavContacts does not show (anniversaries, social profiles, related people…) are kept and written back when you export as vCard or .savcon.

After an import it is worth a visit to [[icon:merge|Duplicates]]: see [Find and merge duplicates](help:savcontacts/duplicates).

## Export from the program you used before

- **Google Contacts**: choose **Export** and the **Google CSV** or **vCard** format.
- **Outlook**: export the contacts as a CSV file.
- **Phone**: the Contacts app usually has an option to export or share the contacts as a .vcf file.

> [!tip]
> Would you rather have your phone and SavContacts stay the same all the time, instead of copying a file once? Use syncing: [Sync contacts with your phone and computer](help:savcontacts/sync-setup).

If the file is not read, see [Problems and questions](help:savcontacts/troubleshooting).
