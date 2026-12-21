---
title: The Vault and the PIN
summary: Why the codes open with the PIN of the SavOffice Vault, how to make it, open it with the PIN or the recovery password, and when it locks by itself.
category: start
order: 20
keywords: vault, pin, recovery password, encryption, encrypted, end to end, lock, unlock, auto-lock, savdrive, key
---

Your codes are encrypted in your browser, before they reach the server, with a key that comes from the **SavOffice Vault**, the same as in SavDrive, SavPhotos and SavMail. The server keeps only blocks it cannot read: never the name of a site, a key or a code. That is why SavAuthenticator opens with the same PIN and the same recovery password as the Vault.

## The first time: make the Vault

If you do not have a Vault yet, the Codes page says **First, your SavOffice Vault** and lets you create it right there.

1. Choose a PIN of 6 or 8 digits and repeat it.
2. Tick the confirmation and press **Create the Vault**.
3. Keep the **recovery password**: you see it only once. Copy it or save it as a file, then press **Done**.

If the page says **SavDrive is not active yet**, an administrator has not activated your account in SavDrive, where the Vault is kept: SavAuthenticator opens once it is.

## Open the Vault

When you open the app, the **Open the Vault** window asks for the PIN, with the 6 or 8 digits you chose: the last digit opens it, or press [[unlock]].

![Open the Vault](img:savauthenticator/vault-unlock "The Open the Vault window, with the PIN and I forgot the PIN")

- Turn on **Remember for 30 minutes in every app** not to be asked again meanwhile, here and in the other apps that use the Vault, also after a reload. The PIN is never saved; [[lock-vault]] ends it everywhere ([how it works](help:savdrive/vault)).
- To open it without typing the PIN, with your fingerprint, your face, a passkey or Touch ID, press **Set up** in [[menu:Settings > Security > Fingerprint, face and passkeys]]. The PIN always works too. See [Open the Vault with fingerprint, face, Touch ID or a passkey](help:savauthenticator/unlock-fingerprint).
- With a wrong PIN you read **Wrong PIN.**: try again.
- If you close the window, the page says **Your codes are locked in the Vault**, with how many codes there are: press [[unlock]] whenever you want.
- If you forgot the PIN, press **I forgot the PIN** and type the **Recovery password**: the 32 letters and digits shown when you made the Vault. Then choose a new PIN in [[menu:Settings > Security > PIN and recovery password]] › **Change the PIN** › **I forgot the PIN**.

Adding a code or making a backup needs the Vault open too: if it is locked, SavAuthenticator asks for the PIN first.

## When it locks

Locked, the Vault takes the codes and their keys off the page: only encrypted blocks stay. It locks:

- when you press [[lock-vault]]: at the bottom of the side menu, next to **Vault open**, and in the menu of your picture at the top right (on a phone, only there);
- with [[key:Alt+L]], which also opens it again;
- by itself, when you do nothing in the page for a few minutes: you read **The Vault locked itself: nothing was done for a while.** You choose the minutes in [[menu:Settings > Security > Lock by itself]]: 1, 5 (at the start), 10, 30 or 60;
- when you reload or close the page, and when you sign out.

When the Vault is remembered it stays open for the 30 minutes even if you do nothing, and after a reload it opens again by itself; pressing [[lock-vault]] locks it in every app. When it is not, each app opens it on its own.

## Change the PIN or the recovery password

In [[menu:Settings > Security > PIN and recovery password]] press **Change the PIN** or **New password**. They hold for the Vault in every app, and the codes follow by themselves: next time, open SavAuthenticator with the new PIN. The steps are in [Change the PIN or the recovery password](help:savauthenticator/change-pin).

## If the Vault is deleted or reset

> [!warning]
> If you delete the Vault in SavDrive, or reset it because you lost both the PIN and the recovery password, the key of the codes goes with it: nobody can open the codes kept in SavAuthenticator any more, not even the administrators. Before that, make an [encrypted backup](help:savauthenticator/backup) and keep the backup codes of the sites.

What to do if it has already happened is in [Lost phone, forgotten PIN, Vault reset](help:savauthenticator/lost-access).
