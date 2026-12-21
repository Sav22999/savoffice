---
title: Privacy and security
summary: The codes are encrypted end to end with your Vault and the server cannot read them; what SavAuthenticator keeps, what stays in the browser and how to protect yourself better.
category: account
order: 20
keywords: privacy, security, encryption, end to end, encrypted, server, data, gdpr, vault, pin, camera, what the server sees, privacy notice
---

SavAuthenticator is made so that nobody but you can read your codes: not the server, not the SavOffice administrators.

## Encrypted end to end

- Every code (the name of the site, the account, the key, the note) is encrypted **in your browser**, before it leaves, with a key that comes from your [SavDrive Vault](help:savauthenticator/vault-pin) and opens only with the PIN or the recovery password of the Vault.
- The server keeps only encrypted blocks it cannot read, and how many there are. The PIN and the key never reach the server.
- Every change (adding, changing, deleting a code) must carry a proof that only the open Vault can make: whoever has not opened the Vault cannot change your codes, not even with your session.
- The six-digit codes are made on your device.
- When the Vault locks, the codes and the keys leave the memory of the page.

## What stays away from the server

- The pictures, PDFs and files you use to import (a QR code, the export of another app) are read in your browser and never sent.
- The camera is used only while you aim at a QR code, and only if you allow it.
- Only how many times you copied each code (for the order **Used most**) and how far your clock is from the server stay in the browser: they are never sent.
- To work offline the browser keeps a copy of the codes, encrypted as on the server.

## What SavAuthenticator keeps

With your account it keeps only the encrypted codes (with when they were made, changed or put in the trash), the fingerprint of the proof of the Vault and the settings: the order, whether the codes are hidden, when the Vault locks, the look. Codes in the trash are deleted after 30 days.

The administrators of SavOffice see only numbers, such as how many accounts use SavAuthenticator and how much it keeps in all: never the names, the keys or the codes.

No ads, no profiling, no third-party analytics.

## Protect yourself better

- Choose an **8-digit** PIN for the Vault, and keep the recovery password away from the phone ([The Vault](help:savdrive/vault)).
- Choose a short **auto-lock** in [[menu:Settings > Security > Lock by itself]], and press [[lock-vault]] ([[key:Alt+L]]) when you step away.
- Turn on **Hide the codes** if you use SavAuthenticator in public ([Use and copy the codes](help:savauthenticator/use-codes#hide-the-codes)).
- Keep the **backup codes** of each site and an [encrypted backup](help:savauthenticator/backup) outside SavAuthenticator.
- Delete plain exports, screenshots of QR codes and PDFs after importing them.
- On a shared computer, sign out with [[sign-out]] when you are done.

## Your data

- [[download-data]] in [[menu:Settings > Your data]]: the settings and the codes as the server keeps them, encrypted.
- [[delete-account]] deletes the account in every SavOffice app, the codes included ([Delete the account](help:savoffice/delete-account)).

All the details are in the [SavAuthenticator privacy notice](https://www.savoffice.eu/savauthenticator/privacy.html). See also [Privacy and security in SavOffice](help:savoffice/privacy-security).
