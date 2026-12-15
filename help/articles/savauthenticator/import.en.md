---
title: Import from another app
summary: Bring the codes of Google Authenticator, Aegis, 2FAS, Bitwarden, andOTP, Ente, Proton or a list of otpauth:// links into SavAuthenticator, all at once.
category: files
order: 10
keywords: import, transfer, migrate, switch app, google authenticator, transfer accounts, aegis, 2fas, bitwarden, andotp, ente, proton, otpauth, export, json, file
---

You can bring all the codes of the app you use now here in one go. The file or text of the other app is read in your browser, and every code is encrypted with your Vault before it leaves.

Press [[new]] › [[import-app]] (it is also in [[menu:Settings > Backup]]). In the window you can:

- **drop** the exported file in the space **Drop the file here (also a PDF), or a picture of the QR code**, or press it to choose the file;
- **paste** `otpauth://` links in **Or paste links otpauth://** and press **Read**;
- **paste a picture** (for example a screenshot of a QR code) with [[key:Mod+V]] while the window is open.

**From which apps**, at the bottom of the window, reminds you where each app keeps its export. You can also drop the file or the picture straight onto the page of the codes, without opening the window.

![Import from another app](img:savauthenticator/import-dialog "The Import from another app window, with the space for the file, the links to paste and From which apps open")

## Google Authenticator

Google Authenticator exports the codes as one or more QR codes.

1. In Google Authenticator: **Menu › Transfer accounts › Export**, and choose the accounts.
2. In SavAuthenticator, on another device (the computer, for example): [[new]] › [[scan-qr-code]].
3. Aim at the QR codes one after the other: the window says **2 of 3 read: show the next QR code.** When it has read them all, the list of the codes found shows.

If the phone lets you take screenshots of the QR codes, you can also choose them all together with [[from-picture]].

## Aegis

In Aegis: **Settings › Import & Export › Export**, without encryption (JSON). Then drop the file in the window. The favourites and notes of Aegis come with the codes.

## 2FAS

In 2FAS: **Settings › 2FAS Backup › Export to file**, without a password. Then drop the `.2fas` file in the window.

## Bitwarden

In Bitwarden: **Tools › Export vault**, as `.json` (not encrypted). SavAuthenticator takes only the logins that have a verification code, with their name and username.

## andOTP, Ente, Proton and the others

A JSON or text file with `otpauth://` links, one per line. Almost every authenticator app can export that way. If the app gives you only the text, paste it in the window.

## A SavAuthenticator backup

An [encrypted backup](help:savauthenticator/backup) (`savauthenticator-….json`) is imported the same way: SavAuthenticator asks for the password chosen when you made it.

## The codes found

When there is more than one code, **Codes found** opens:

![Codes found](img:savauthenticator/import-review "Codes found: the list with the boxes, a code already there and, for a PDF, the warning at the top")

- each code has its box, already ticked;
- the ones you already have (with the same key) say **already here** and are not ticked: they are not added twice;
- above the list you read how many you chose, for example **12 of 14 chosen · 1 could not be read**.

Untick the ones you do not want and press **Add the codes chosen**: you read **12 codes added.** If only one new code is found, **A new code** opens straight away to check its name.

## If a file does not go in

| Message | What to do |
|---|---|
| **This backup is encrypted** | only the app that made it can open it: export your codes again from there without a password (as a plain file), import that file here, then delete it |
| **No code found.** | the file holds no codes SavAuthenticator recognises: export them as a list of `otpauth://` links |
| **The codes found cannot be used here (an unknown kind, or MD5).** | those codes use a kind or an algorithm SavAuthenticator does not know |
| **This file is too big for a list of codes.** | a list of codes is under 5 MB (a PDF under 30 MB): check that you chose the right file |

## After the import

1. Try a few codes on a site: they must be accepted.
2. Delete the plain export file from the device, and empty the trash of the computer: whoever opens it can make all your codes.
3. Only then, if you want, remove the codes from the old app.

See also [Import from a PDF](help:savauthenticator/import-pdf) and [Move to a new phone or another app](help:savauthenticator/new-phone).
