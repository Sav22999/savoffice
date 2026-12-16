---
title: Add a code
summary: Scan the QR code of a site with the camera, read it from a screenshot, or type the key by hand, with the advanced options.
category: create
order: 10
keywords: add, new code, qr code, scan, camera, screenshot, picture, key, secret key, setup key, type by hand, manual entry, totp, hotp, steam guard, digits, algorithm, sha-256
---

To add a code, turn on two-step verification on the site: it will show you a QR code, and usually a key to type by hand too. Then in SavAuthenticator press [[new]] (or [[key:Alt+N]]) and choose one of the four ways. On an account that is still empty the same four ways are also in the middle of the page.

![The New menu](img:savauthenticator/new-menu "The New menu, with Scan a QR code, From a picture or PDF, Type the key and Import from another app")

First of all the Vault must be open: if it is locked, SavAuthenticator asks for the PIN ([The Vault and the PIN](help:savauthenticator/vault-pin)).

## Scan a QR code

1. Press [[new]] › [[scan-qr-code]]. The first time the browser asks to use the camera: allow it.
2. Aim at the QR code on the screen of the site: **Aim at the QR code: it is read by itself.**
3. **A new code** opens with what the QR code holds: check the names and press [[add]].

![Scan a QR code](img:savauthenticator/scan-camera "The Scan a QR code window, with the camera and the aiming frame")

If the QR code is not one of two-step verification you read **This QR code holds no code of two-step verification.** On a phone the back camera is used.

## From a picture or a PDF

When the QR code is on the screen of the device you are using, take a screenshot.

1. Press [[new]] › [[from-picture]].
2. Choose the picture (more than one too) or a PDF.
3. Check the code found and press [[add]].

If the picture has no readable QR code you read **No QR code found in the picture.**: try a sharper screenshot. How PDFs are read is explained in [Import from a PDF](help:savauthenticator/import-pdf).

> [!tip]
> Delete the screenshot once the code is added and works: whoever sees it can make your codes.

## Type the key

Sites give the key under words like “Can’t scan the code?” or “Enter it manually”.

1. Press [[new]] › [[type-key]].
2. Fill in **Site or service** (for example *Northwind Mail*) and **Account** (for example *anna.rossi@example.test*): one of the two is enough.
3. Paste or type the **Key**: letters A–Z and digits 2–7, spaces do not matter.
4. Press [[add]].

![A new code](img:savauthenticator/code-editor "The A new code window, with Advanced open")

### Advanced

Most sites use the starting choices: **Time (TOTP), the most common**, 6 digits, every 30 seconds, SHA-1. Change them only if the site says so.

| Field | Choices |
|---|---|
| **Kind** | **Time (TOTP), the most common**; **Counter (HOTP)**: the code changes only when you ask; **Steam Guard**: the five-character codes of Steam |
| **Algorithm** | SHA-1, SHA-256, SHA-512 |
| **Digits** | 6, 7 or 8 |
| **Every** | 30, 60 or 15 seconds |
| **Counter** | HOTP only: the number it starts from |

Further down there are the **Note**, for you only and encrypted with the code (for example where you keep the backup codes), and **Favourite**.

> [!note]
> Steam Guard codes usually come from another app that already knows them (Aegis, 2FAS…): imported, they already have the right kind ([Import from another app](help:savauthenticator/import)).

## The code of SavAccount or of SavOffice

> [!warning]
> If you sign in to SavOffice with SavAccount and keep the code of its two-step verification here, you can lock yourself out: SavAuthenticator opens with SavAccount, and SavAccount asks for a code that is in SavAuthenticator. A warning says so when you add it. You can keep it here, but keep another way in outside SavOffice too: the **recovery codes** of SavAccount, a passkey, or the same code in another app.
>
> The same goes for the code of the [two-step verification of SavOffice](help:savoffice/two-step), if you sign in with email and password and have neither a linked SavAccount nor a passkey.

## When something is wrong

| Message | What to do |
|---|---|
| **This key is not valid: it is made of the letters A–Z and the digits 2–7 (spaces do not matter).** | copy the key from the site again: a 0 or a 1 never appear, they are the letters O and I |
| **Write the name of the site or the account.** | fill in at least one of the two fields |
| **This code is already among yours.** | there is already a code with the same key: look for it in **Codes** with the search |
| **The camera was not allowed…** | allow it in the settings of the browser, or use [[from-picture]] |
| **No camera here…** | use [[from-picture]] or [[type-key]] |
| **You have reached the most codes one account can keep.** | an account keeps up to 1000 codes, the trash included: empty the trash |

After adding the code, the site almost always asks you to type one to confirm: copy it from its card ([Use and copy the codes](help:savauthenticator/use-codes)).
