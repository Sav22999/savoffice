---
title: The Vault and the PIN
summary: Why the codes open with the PIN of the SavDrive Vault, how to make it, open it with the PIN or the recovery password, and when it locks by itself.
category: start
order: 20
keywords: vault, pin, recovery password, encryption, encrypted, end to end, lock, unlock, auto-lock, savdrive, key
---

Your codes are encrypted in your browser, before they reach the server, with a key that comes from the **SavDrive Vault**. The server keeps only blocks it cannot read: never the name of a site, a key or a code. That is why SavAuthenticator opens with the same PIN and the same recovery password as the Vault.

## The first time: make the Vault

If you do not have a Vault yet, the Codes page says **First, your Vault**.

1. Press **Make the Vault in SavDrive**: the SavDrive Vault opens.
2. Choose a PIN of 6 or 8 digits and keep the recovery password, as [The Vault](help:savdrive/vault) explains.
3. Go back to SavAuthenticator and press [[icon:refresh-cw|Try again]].

If the page says **SavDrive is not active yet**, an administrator has not activated your account in SavDrive yet: SavAuthenticator opens once it is.

## Open the Vault

When you open the app, the **Open the Vault** window asks for the PIN, with the 6 or 8 digits you chose: the last digit opens it, or press [[unlock]].

![Open the Vault](img:savauthenticator/vault-unlock "The Open the Vault window, with the PIN and I forgot the PIN")

- With a wrong PIN you read **Wrong PIN.**: try again.
- If you close the window, the page says **Your codes are locked in the Vault**, with how many codes there are: press [[unlock]] whenever you want.
- If you forgot the PIN, press **I forgot the PIN** and type the **Recovery password**: the 32 letters and digits shown when you made the Vault. A new PIN is chosen in the SavDrive Vault ([Forgot the PIN of the Vault](help:savdrive/vault-recovery)).

Adding a code or making a backup needs the Vault open too: if it is locked, SavAuthenticator asks for the PIN first.

## When it locks

Locked, the Vault takes the codes and their keys off the page: only encrypted blocks stay. It locks:

- when you press [[lock-vault]]: at the bottom of the side menu, next to **Vault open**, and at the top right of the page; on a phone it is next to [[new]];
- with [[key:Alt+L]], which also opens it again;
- by itself, when you do nothing in the page for a few minutes: you read **The Vault locked itself: nothing was done for a while.** You choose the minutes in [[menu:Settings > Security > Lock by itself]]: 1, 5 (at the start), 10, 30 or 60;
- when you reload or close the page, and when you sign out.

Each app opens the Vault on its own: unlocking or locking it in SavAuthenticator changes nothing in SavDrive or SavPhotos.

## Change the PIN or the recovery password

They are changed in the SavDrive Vault: [[menu:Settings > Security > PIN and recovery password]] › **Open the Vault** opens it in a new tab. The codes follow by themselves: next time, open SavAuthenticator with the new PIN.

## If the Vault is deleted or reset

> [!warning]
> If you delete the Vault in SavDrive, or reset it because you lost both the PIN and the recovery password, the key of the codes goes with it: nobody can open the codes kept in SavAuthenticator any more, not even the administrators. Before that, make an [encrypted backup](help:savauthenticator/backup) and keep the backup codes of the sites.

What to do if it has already happened is in [Lost phone, forgotten PIN, Vault reset](help:savauthenticator/lost-access).
