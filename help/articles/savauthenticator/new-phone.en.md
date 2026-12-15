---
title: Move to a new phone or another app
summary: On a new phone the codes are already there; how to move a code to another app with its QR code, or all the codes with the export in clear.
category: devices
order: 20
keywords: new phone, change phone, switch phone, transfer, move, qr code, another app, export, migrate, leave
---

## A new phone

With SavAuthenticator there is nothing to transfer: the codes are in your account.

1. On the new phone open [SavAuthenticator](app:savauthenticator) in the browser and sign in with your SavOffice account.
2. Type the PIN of the Vault: all the codes are there, with the order and the favourites.
3. If you want, install it as an app ([Install an app on your phone or computer](help:savoffice/install-app)).

The old phone can stay as it is or be wiped: the codes stay in the account. If you give it away, sign out first with [[sign-out]].

> [!tip]
> If the old phone had another authenticator app, bring its codes here **before** wiping it: see [Import from another app](help:savauthenticator/import).

## One code at a time

To move a single code to another app, or to a device that does not use SavAuthenticator:

1. In the [[more]] menu of the code choose [[show-qr]].
2. Read the warning: **Whoever sees this QR code or the key can make your codes**.
3. Scan the QR code with the other app. If the other app asks for the key, press the eye in the **Key** field to see it; **Copy the link** copies the `otpauth://` link.
4. Press [[close]].

![The QR code of a code](img:savauthenticator/show-qr "The QR code window: the warning, the QR code and the hidden key")

Show it only to the app you are moving the code to, and close the window right after. The same code keeps working in SavAuthenticator too: two apps with the same key give the same codes.

## All the codes into another app

[[menu:Settings > Backup > Export in clear]] downloads a text file with the `otpauth://` links of every code, which almost every app imports. Import it at once and delete it: see [Backup and restore](help:savauthenticator/backup#export-in-clear).

## Leave SavAuthenticator

1. Move the codes to the other app and try a few codes on a site.
2. Only then, delete the codes in SavAuthenticator ([Edit, move and delete a code](help:savauthenticator/edit-delete)).

> [!warning]
> Deleting the SavOffice account deletes all the codes too. Before that, turn off two-step verification on those sites or move the codes elsewhere: without them you could be shut out of your accounts ([Delete the account](help:savoffice/delete-account)).
