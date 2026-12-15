---
title: Backup and restore
summary: Why a backup helps even though the codes are already in the account, how to make one encrypted with a password of yours, export in clear and bring the codes back.
category: files
order: 30
keywords: backup, export, export in clear, restore, import backup, backup password, json file, otpauth, save the codes
---

Your codes are already in your account, on every device: losing the phone does not lose them. A backup file is for two other cases: the day the Vault is lost (and the key of the codes with it), or to move to another app. Everything is in [[menu:Settings > Backup]].

![The backup](img:savauthenticator/settings-backup "Settings › Backup, with Encrypted backup, Export in clear and Import from another app")

## The encrypted backup (advised)

A file protected by a password you choose: it opens in SavAuthenticator, even without the Vault the codes were encrypted with.

1. In [[menu:Settings > Backup > Encrypted backup]] press **Make the backup**. If the Vault is locked, SavAuthenticator asks for the PIN first.
2. Type the **Password of the backup** (at least 8 characters; a long sentence is best) and again in **The same password again**.
3. Press **Make the backup**: the file `savauthenticator-2026-12-14.json` (with today’s date) downloads and you read **24 codes in the file.**

The file holds the codes of **Codes**, with names, notes and favourites; the ones in the trash do not go in.

> [!warning]
> Without the password of the backup nobody can open the file, not even you. Keep the file and the password in two different places: for example the file on a USB stick or in your SavDrive, the password in a password manager or on paper.

Make the backup again when you add important codes: the file holds only the ones that were there when you made it.

## Bring a backup back in

1. Open the Vault and press [[new]] › [[import-app]] (or [[menu:Settings > Backup > Import from another app]]).
2. Drop the `savauthenticator-….json` file in the window.
3. **A backup of SavAuthenticator** says how many codes it has and when it was saved: type the password chosen then and press **Open**.
4. In **Codes found** the ones you already have say **already here**: press **Add the codes chosen**.

The backup also opens in another SavOffice account, or after making a new Vault: the codes are encrypted again with the Vault of today. With a wrong password you read **Wrong password, or the file is damaged.**

## Export in clear

To move to another app: the `otpauth://` links of every code, one per line, which most other apps import (Aegis, 2FAS, Ente, Proton…).

1. In [[menu:Settings > Backup > Export in clear]] press **Export**.
2. Read the warning **A file not encrypted?** and press **Export**: `savauthenticator-2026-12-14-plain.txt` downloads.
3. Import it into the other app at once.

> [!warning]
> Whoever opens the plain file can make all your codes. Import it into the other app at once, then delete it and empty the trash of the computer. Do not keep it as a backup: that is what the encrypted backup is for.

## What about “Download my data”?

[[download-data]], in [[menu:Settings > Your data]], downloads the settings and the codes as the server keeps them: encrypted with your Vault. It is no backup for the day the Vault is lost, nor for another app: that is what the two files above are for ([Privacy and security](help:savauthenticator/privacy)).
