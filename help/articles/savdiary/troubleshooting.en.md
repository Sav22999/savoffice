---
title: Problems and questions
summary: A forgotten PIN, a Vault reset and pages that no longer open, a page not saved or gone, photos, location, backups and the messages of the Vault.
category: problems
order: 10
keywords: problems, error, forgot pin, vault reset, pages do not open, another vault, not saved, conflict, photos, space, location, gps, backup, wrong password, browser, encrypt, cannot be reached, page gone
---

## I forgot the PIN

In the **Open the Vault** window press **I forgot the PIN** and type the recovery password; then choose a new PIN in [[menu:Settings > Security > PIN and recovery password]]. If you lost the recovery password too, the Vault can only be reset in SavDrive ([how](help:savdrive/vault-recovery)), and the pages written with the old Vault can no longer be opened.

## “These pages belong to another Vault”

The Vault was made again or reset: the pages were encrypted with the key of the old one, and nobody can open them any more. You have two ways:

- if you have an [encrypted backup](help:savdiary/backup), open the new Vault, go to [[menu:Settings > Security]] and press **Delete the pages that cannot be opened**, then **Bring back a backup**;
- if you have no backup, **Delete the pages that cannot be opened** lets you start again with the new Vault.

## The page says “Not saved”

Usually there is no connection, or the Vault locked. Check the network, open the Vault if needed and press [[key:Mod+S]]. If the page was changed meanwhile on another device, choose **Keep this one** or **Open the other**.

## A photo does not upload

- **This file is not a picture SavDiary can read**: try JPEG, PNG, WebP, HEIC or TIFF.
- **A page can have up to 8 photos.**
- **There is no more room for photos in your diary (1 GB)**: remove a few photos or empty the trash.

## “SavDrive is not active yet”

The Vault is kept in your SavDrive space: ask an administrator to activate it, then open SavDiary again.

## “This page is not here”

The page was deleted, or it is in the [trash](help:savdiary/favourites-trash): look there and restore it. It also happens when you open the link of a page deleted for good.

## “You have reached the most pages one account can keep”

An account keeps up to 20,000 pages, those in the trash included: empty the trash to make room.

## The location does not come

- **The location is not allowed**: allow it for SavDiary in the settings of the browser or of the device (on a phone, the location of the system must be on too).
- **The location could not be found**: try again outdoors or in a moment.
- **This browser cannot give the location**: try another browser.

## The backup does not open

- **Wrong password, or the file is damaged**: type the password chosen when you made the backup, with the same capitals.
- **This backup cannot be read**: the file is not an encrypted backup of SavDiary. The Markdown and JSON copies cannot be brought back.
- **Every page of this backup is already here**: there is nothing to add.

See [Backup and export](help:savdiary/backup).

## “This browser cannot encrypt”

SavDiary encrypts the diary in the browser, and that needs an up-to-date browser on a secure address (https). Update the browser, or open it from another one.

## “The Vault cannot be reached” or “No connection”

SavDiary cannot talk to the Vault. Check the connection and press **Try again**. If the Vault has never been opened on this device, the first time needs the network: see [Phone, installing and offline](help:savdiary/phone-offline).

For other questions see [Frequently asked questions](help:savdiary/faq).
