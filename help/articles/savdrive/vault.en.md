---
title: The Vault: files only you can open
summary: Create the Vault, open it with its PIN, put files in it, lock it, and change its settings.
category: features
order: 40
keywords: vault, passkey, fingerprint, touch id, face id, windows hello, biometrics, encrypted, encryption, private, PIN, safe, secure, end to end, lock, unlock, password, savauthenticator, two-step codes
---

The Vault is a place of SavDrive where files **and their names** are encrypted in your browser before they leave it (AES-256): the server keeps only data it cannot read, and neither the server nor its administrators can open it. It opens with a PIN of 6 or 8 digits that only you know.

> [!warning]
> Without the PIN and the recovery password nothing in the Vault can be recovered, not even by the administrators. Keep the recovery password somewhere safe. See [Forgot the PIN of the Vault](help:savdrive/vault-recovery).

## Create the Vault

1. Press [[icon:lock|Vault]] in the side menu.
2. Choose the **Length of the PIN**: **6 digits** or **8 digits** (8 are much harder to guess).
3. Type the PIN in **PIN of the Vault** and again in **The PIN again**. Avoid dates and sequences such as 123456.
4. Tick **I understand that without PIN and recovery password the content of the Vault cannot be recovered**.
5. Press **Create the Vault**.
6. The window **Your recovery password** shows it, only this once: press [[copy]] or **Save as a file**, keep it away from this device, tick **I have kept the recovery password somewhere safe** and press [[done]].

![Creating the Vault](img:savdrive/vault-setup "Creating the Vault: the PIN and the warning")

## Open it

The PIN is asked every time you come into the Vault, unless it is remembered.

1. Press [[icon:lock|Vault]].
2. Type the PIN: the last digit opens it (or press **Unlock**).
3. Turn on **Remember for 30 minutes in every app** to come back in without the PIN for a while, also after reloading the page: the head of the Vault then says **Open until …**. It also holds in SavPhotos, SavAuthenticator and SavMail, in the same browser.

> [!note]
> The PIN is never saved. The key of the Vault is kept encrypted, and what opens it is split between your browser and the server, which deletes its half after 30 minutes. **Lock now** ends it at once in every app and tab, and so does signing out. Leave it off on a computer that is not yours.

The Vault closes when you press [[icon:lock|Lock now]], sign out, reload or close the page, and after some minutes without activity.

## Open it with a fingerprint, a face or a passkey

In the place of the PIN you can use the fingerprint or the face of your device (Touch ID, Face ID, Windows Hello), your password manager or a security key. The PIN always works too, everywhere.

1. In the **Settings of the Vault** choose **Fingerprint, face and passkeys** (or, where you type the PIN, **Open without typing the PIN…**).
2. Type the PIN and press **Continue**.
3. Press **Add a passkey** and follow the window of your device.

From then on, when the Vault has to be opened the passkey is asked at once. If you cancel it you can type the PIN, or try again with **Use fingerprint, face or passkey**. The passkey holds in SavDrive, SavPhotos, SavMail and SavAuthenticator, and on every device your password manager brings it to. To take it away, press **Remove** in the same window: it opens the Vault nowhere any more.

**In the apps for Android** you turn it on in the same way with **Open with the fingerprint or the face**, once in each app: it holds only there. If you add a fingerprint or a face to the phone, or sign out, it turns off and the PIN is needed again.

**In SavOffice for Mac** (on a Mac with Touch ID) you turn it on with **Open with Touch ID**: it holds for all the apps of SavOffice on that Mac. The key of the Vault stays on the Mac, encrypted with its keychain, and SavOffice uses it only after Touch ID. Every 30 days the PIN is asked again, once; if you change the PIN, Touch ID turns off and must be turned on again.

> [!note]
> It needs a recent browser that supports it: if, once made, you read that the passkey cannot open the Vault, try another browser or another place to keep it. In SavOffice for Windows and Linux, and on a Mac without Touch ID, use the PIN.

## Put files in it and use them

- [[new]] in the Vault offers [[new-folder]], [[upload]] and [[upload-folder]]; you can also drop files on the page. They are encrypted before they leave the device.
- Pictures, videos, music, texts, PDFs and documents (of SavOffice, Word, Excel, PowerPoint…) open in the preview, decrypted in your browser (**Decrypted in this browser**).
- The [[more]] menu of an item has: **Open** or [[preview]], [[rename]], [[move]], [[download]] (a folder: **Download (ZIP)**, made in the browser, up to 1.5 GB), for a file [[icon:file-clock|Versions]] (see [Versions of a file](help:savdrive/versions)) and [[delete-forever]].

> [!note]
> The Vault has no trash: what you delete there is gone at once.

## What the Vault does not do

The files of the Vault are not in My drive, Recent, the search or SavPhotos, have no small pictures made by the server, and cannot be shared with people or with links. They count in your space (an encrypted file takes a little more: 16 bytes every 4 MB). The Vault needs a secure page (https): a browser without its encryption shows **This browser cannot open the Vault**.

## Settings of the Vault

The [[settings]] button in the head of the open Vault, **Settings of the Vault**, has:

- **Change the PIN**: asks the current PIN, then the new one twice. The files stay as they are and the recovery password keeps working.
- **New recovery password**: makes a new one, shown once; the old one stops working.
- **Fingerprint, face and passkeys**: what opens the Vault in the place of the PIN, to add or remove.
- **When not remembered, lock after**: 5, 10, 30 or 60 minutes without activity (10 at the start).
- **How the Vault works**: what is encrypted and what the server can see.
- **Delete the Vault**: deletes it at once with everything in it, after the PIN, the password of your account and a confirmation. Then you can make a new one. The codes of SavAuthenticator, encrypted with it, can no longer be opened by anyone: see below.

## The Vault in the other apps

The same Vault, with the same PIN and recovery password, also keeps the [Vault albums of SavPhotos](help:savphotos/vault) the codes of two-step verification of [SavAuthenticator](help:savauthenticator/vault-pin) the diary of [SavDiary](help:savdiary/vault-pin) and the chats of [SavChats](help:savchats/vault), encrypted with a key that comes from the Vault. When you change the PIN or make a new recovery password here, they follow by themselves. The same PIN also opens the mailboxes of [SavMail](help:savmail/security-and-devices). The Vault can be made, and its PIN and recovery password changed, from each of these apps.

> [!warning]
> If you delete the Vault, or reset it, the key of the SavAuthenticator codes goes with it: nobody can open those codes any more, not even the administrators, and you could be shut out of the sites they protect. First make an encrypted backup in SavAuthenticator ([Backup and restore](help:savauthenticator/backup)) and keep the backup codes of the sites. The same holds for the diary of SavDiary: make an [encrypted backup](help:savdiary/backup) of it first.
>
> SavMail can no longer be unlocked either: first check that it is open on at least one device, where you can connect the new Vault. Your messages stay with your providers in any case.

## What the server can see

How many files and folders there are, their encrypted sizes, the folders they are in and when they changed: never their names or contents. A PIN is short: whoever held the database of the server could try every PIN offline, and 8 digits take a hundred times longer than 6.
