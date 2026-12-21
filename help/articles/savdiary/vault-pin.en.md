---
title: The Vault and the PIN
summary: Why the diary opens with the PIN of the SavOffice Vault, how to make it, open it with the PIN or the recovery password, and when it locks by itself.
category: start
order: 20
keywords: vault, pin, recovery password, encryption, encrypted, end to end, lock, unlock, auto-lock, savdrive, key
---

Your pages are encrypted in your browser, before they reach the server, with a key that comes from the **SavOffice Vault**, the same as in SavDrive, SavPhotos, SavAuthenticator and SavMail. The server keeps only blocks it cannot read: not the text, not the mood, not the photos. That is why SavDiary opens with the same PIN and the same recovery password as the Vault.

## The first time: make the Vault

If you do not have a Vault yet, the diary says **First, your SavOffice Vault** and lets you create it right there.

1. Choose a PIN of 6 or 8 digits and repeat it.
2. Tick the confirmation and press **Create the Vault**.
3. Keep the **recovery password**: you see it only once. Copy it or save it as a file, then press **Done**.

![Create the Vault](img:savdiary/vault-create "The page First, your SavOffice Vault: the length of the PIN, the PIN repeated, the confirmation and Create the Vault")

If the page says **SavDrive is not active yet**, an administrator has not activated your account in SavDrive, where the Vault is kept: SavDiary opens once it is.

## Open the Vault

When you open the app, the **Open the Vault** window asks for the PIN: the last digit opens it, or press [[unlock]].

![Open the Vault](img:savdiary/vault-unlock "The Open the Vault window, with the PIN, Remember for 30 minutes, Open without typing the PIN… and I forgot the PIN")

- Turn on **Remember for 30 minutes in every app** not to be asked again meanwhile, here and in the other apps that use the Vault, also after a reload. The PIN is never saved ([how it works](help:savdrive/vault)).
- To open it without typing the PIN (with a passkey, with the fingerprint or the face in the app for Android, with Touch ID in SavOffice for Mac) press **Open without typing the PIN…**, or **Set up** in [[menu:Settings > Security > Fingerprint, face and passkeys]]. See [Open the diary with fingerprint, face or Touch ID](help:savdiary/unlock-without-pin).
- If you forgot the PIN, press **I forgot the PIN** and type the **Recovery password**. Then choose a new PIN in [[menu:Settings > Security > PIN and recovery password]] ([how](help:savdiary/change-pin)).
- If you close the window, the page says **Your diary is locked in the Vault**: press [[unlock]] whenever you want.

## When it locks

Locked, the Vault takes the pages and photos off the page: only encrypted blocks stay. It locks:

- when you press [[lock-vault]]: next to the title of Diary, Calendar, Statistics, Favourites and Trash, in the side menu next to **Vault open**, or with [[key:Alt+L]];
- by itself, when you do nothing in the page for a few minutes: choose how many in [[menu:Settings > Security > Lock by itself]] (5, 10, 15, 30 or 60; 15 at the start). You read **The Vault locked itself: nothing was done for a while.**
- when you reload or close the page, and when you sign out.

A page you were writing is saved before the Vault locks.

## If the Vault is deleted or reset

> [!warning]
> If you delete the Vault in SavDrive, or reset it because you lost both the PIN and the recovery password, the key of the diary goes with it: nobody can open the pages any more, not even the administrators. Before that, make an [encrypted backup](help:savdiary/backup), which opens with a password of your own even without the Vault.

If it has already happened, see [Problems and questions](help:savdiary/troubleshooting).
