---
title: Troubleshooting and questions
summary: What to do when a site refuses the code, the camera does not start, a QR code or a file cannot be read, the Vault does not open or the codes cannot be changed.
category: problems
order: 10
keywords: problems, error, wrong code, invalid code, refused, clock, time, camera, qr code, cannot be read, vault, pin, offline, cannot change, questions
---

## A site refuses the code

1. **Copy the code just after it changes**: if the ring is red, wait for the new code. With [[menu:Settings > Codes > Show the next code]] you also see the one that follows.
2. **Check the clock**: in [[menu:Settings > Security > Clock]] SavAuthenticator says whether the clock of the device is right. A difference of seconds or minutes is corrected by itself when you are online; a difference of more than a day is not. Set the date, time and time zone to automatic in the settings of the device, then open SavAuthenticator again with the connection.
3. **Check the options of the code**: in [[more]] › [[edit]] › **Advanced** the kind, digits, period and algorithm must be the ones the site says. If you added it by hand, check the key too.
4. **Counter codes (HOTP)**: if you pressed [[next-code]] several times without using the code, or the site is ahead, press [[next-code]] a few more times ([Time, counter and Steam codes](help:savauthenticator/code-types#counter-hotp)).
5. **Steam codes**: the kind must be **Steam Guard** (five characters).

If nothing works, sign in to the site with a backup code, turn two-step verification off and on again and add the new code ([Add a code](help:savauthenticator/add-code)).

## The camera

| Message | What to do |
|---|---|
| **The camera was not allowed: allow it in the settings of the browser, or use «From a picture or PDF».** | allow the camera for SavAuthenticator in the site settings (the padlock next to the address) or in the phone settings, then try again; or take a screenshot and use [[from-picture]] |
| **No camera here: use «From a picture or PDF» or «Type the key».** | the device has no camera, or another app is using it |
| **The reader of QR codes could not be loaded.** | check the connection and reload the page |

If the camera starts but the QR code is not read, move closer, hold the phone still and cut the glare; with a very small QR code, zoom into the page of the site.

## A picture or a file cannot be read

| Message | What to do |
|---|---|
| **No QR code found in the picture.** | try a sharper screenshot, with the whole QR code in it |
| **This picture cannot be read.** | save it again as PNG or JPG |
| **This QR code holds no code of two-step verification.** | it is another kind of QR code (a link, a Wi-Fi network…): look for the one of two-step verification |
| **This backup is encrypted** | export again from the other app without a password ([Import from another app](help:savauthenticator/import)) |
| **This backup cannot be read.** / **Wrong password, or the file is damaged.** | check the password of the backup, letter by letter ([Backup and restore](help:savauthenticator/backup)) |

For PDFs see [Import from a PDF](help:savauthenticator/import-pdf).

## The Vault

| Message | What to do |
|---|---|
| **First, your Vault** | make the Vault in SavDrive, then press [[icon:refresh-cw|Try again]] ([The Vault and the PIN](help:savauthenticator/vault-pin)) |
| **SavDrive is not active yet** | an administrator must activate your account in SavDrive |
| **Wrong PIN.** | try again, or use **I forgot the PIN** with the recovery password |
| **The Vault has never been opened on this device…** | the first time on a device needs the connection |
| **The Vault cannot be reached** | SavDrive does not answer now: press [[icon:refresh-cw|Try again]] in a moment ([Service status and support](help:status-and-support)) |
| **This browser cannot encrypt** | open SavAuthenticator in an up-to-date browser, on a secure address (https) |
| **Open the Vault again: these changes need its key.** | the Vault locked meanwhile: open it and make the change again |
| **These codes belong to another Vault** | see [Lost phone, forgotten PIN, Vault reset](help:savauthenticator/lost-access#the-vault-was-reset) |

## Changes cannot be made

| Message | What to do |
|---|---|
| **No connection: the codes work, but they cannot be changed until it comes back.** | add, edit or delete when the connection is back ([SavAuthenticator on a phone, installed and offline](help:savauthenticator/phone-offline)) |
| **This code was changed on another device meanwhile: it has been read again, try once more.** | make the change again on the code as it is now |
| **You have reached the most codes one account can keep.** | an account keeps up to 1000 codes, the trash included: empty the trash |
| **This code is already among yours.** | there is already a code with the same key |

## Questions

**Can the server read my codes?** No: they are encrypted in your browser with your Vault, and the server keeps only blocks it cannot read ([Privacy and security](help:savauthenticator/privacy)).

**What happens if I lose my phone?** Nothing to the codes: they are in your account. Sign in from another device ([Lost phone, forgotten PIN, Vault reset](help:savauthenticator/lost-access)).

**Can I use the same code in two apps?** Yes: with the same key two apps give the same codes ([Move to a new phone or another app](help:savauthenticator/new-phone)).

**Why can’t I use it without an account?** The codes live in the account, encrypted with the SavDrive Vault, which needs an account.

**A code I deleted?** It stays in the **Trash** for 30 days ([The trash](help:savauthenticator/trash)).

**I added a code on the phone, but it is not on the computer.** Reload the page on the computer: the codes are read again also when you come back to the page ([The same codes on every device](help:savauthenticator/sync-devices)).

**Can I open the codes without typing the PIN?** Yes, with the fingerprint, the face, a passkey or Touch ID ([Open the Vault with fingerprint, face, Touch ID or a passkey](help:savauthenticator/unlock-fingerprint)).

**Can I keep here the code to sign in to SavOffice?** Yes, but keep another way in outside SavOffice too ([The code to sign in to SavOffice or SavAccount](help:savauthenticator/savoffice-code)).

Didn’t find the answer? See [Service status and support](help:status-and-support).
