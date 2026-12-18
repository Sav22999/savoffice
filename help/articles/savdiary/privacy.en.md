---
title: Privacy and security
summary: What the server of SavDiary sees, how pages and photos are encrypted, what happens if someone gets into your account and what is left when you delete the account.
category: account
order: 10
keywords: privacy, security, encryption, end to end, server, health data, who can read, delete account, aes
---

A diary is the most personal thing one can write. That is why SavDiary encrypts it **end to end**: only you, with the PIN of your Vault, can read it.

## What is encrypted

In your browser, before it leaves, everything is encrypted with AES-256-GCM and a key that comes from the [SavOffice Vault](help:savdiary/vault-pin):

- the day, the time, the title and the text of every page;
- mood, emotions, body, colour, energy, sleep, weather, places, people and tags;
- the photos and their thumbnails.

The encrypted pages all have a rounded length, so not even the length of a text shows clearly.

## What the server sees

Only encrypted blocks, how many pages and photos you have, how much room they take and when they were saved. It does not see which day a page is about, what is written, how you felt or who was there. Not even the administrators of SavOffice can read it.

## If someone gets into your account

Without the PIN of the Vault they read nothing. And every change asks for the proof that the Vault is open: a stolen session is not enough to change or delete your pages. Protect the account anyway with [two-step verification](help:savoffice/two-step).

## On the device

To read the diary offline, the browser keeps a copy of the **encrypted** pages: without the Vault open they stay unreadable. The decrypted pages stay only in the memory of the page, while the Vault is open.

## When you delete the account

The diary goes with the account, every page and every photo. If you want to keep it, make an [encrypted backup](help:savdiary/backup) first.

> [!note]
> What you write may be about your health or your feelings. SavDiary is not a medical service or psychological support: if you are not well, talk to someone you trust or to a professional. The privacy notice of SavDiary is on the [page of the app](app:savdiary).
