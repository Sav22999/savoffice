---
title: Lost phone, forgotten PIN, Vault reset
summary: What to do if you lose your phone, forget the PIN of the Vault, lose the recovery password too, or if the codes were encrypted with a Vault that no longer exists.
category: problems
order: 20
keywords: lost phone, stolen phone, forgot pin, recovery password, vault reset, reset the vault, unreadable codes, another vault, recover the codes, backup codes
---

## You lost your phone

The codes were not only on the phone: they are in your account.

1. Open [SavAuthenticator](app:savauthenticator) on another device and sign in.
2. Type the PIN of the Vault: all the codes are there.

Whoever finds the phone does not see the codes without the PIN of the Vault, which locks by itself after a few minutes and when the page closes. To be safe, change the PIN of the Vault ([The Vault and the PIN](help:savauthenticator/vault-pin)) and the password of your account ([Your account](help:savoffice/account)).

## You forgot the PIN

1. In the **Open the Vault** window press **I forgot the PIN**.
2. Type the **Recovery password**, the 32 letters and digits shown when you made the Vault, and press [[unlock]].
3. Then choose a new PIN: [[menu:Settings > Security > PIN and recovery password]] › **Change the PIN** › **I forgot the PIN** ([Change the PIN or the recovery password](help:savauthenticator/change-pin#if-you-do-not-remember-the-current-pin)).

![The recovery password](img:savauthenticator/recovery-password "The Open the Vault window after I forgot the PIN: the Recovery password field in place of the PIN")

## You lost both the PIN and the recovery password

Without either of them the Vault does not open, and neither do the codes: nobody can recover them, not even the administrators. All that is left is the **reset of the Vault**, in SavDrive, which after 30 days deletes everything the Vault holds ([Forgot the PIN of the Vault](help:savdrive/vault-recovery#without-pin-and-recovery-password-reset-the-vault)).

- If during those 30 days you find the PIN or the recovery password again, opening the Vault, in SavAuthenticator too, stops the reset.
- After the reset the codes of SavAuthenticator stay unreadable: follow the part below.

## The Vault was reset

If the Vault was reset, deleted or made again in SavDrive, the codes encrypted with the old one no longer open. The page says **These codes belong to another Vault**, or the cards say **A code that cannot be read**.

1. Press **Delete them**: [[menu:Settings > Security]] opens.
2. In **Delete the codes that cannot be opened** press **Delete them**, confirm **Delete every code?** and, if your account has a password, type it. You read **The codes were deleted.**
3. Open the new Vault with its PIN.
4. If you have an [encrypted backup](help:savauthenticator/backup), import it: the codes are encrypted with the new Vault.

> [!warning]
> **Delete them** deletes every code kept in SavAuthenticator, not only the ones that do not open. Use it only when no code opens any more.

## Without a backup

For each site that had a code:

1. Sign in with one of the **backup codes** the site gave you when you turned on two-step verification, or with the account recovery of the site (often an email or a text message).
2. Turn two-step verification off and on again: the site shows a new QR code.
3. Add it to SavAuthenticator ([Add a code](help:savauthenticator/add-code)).

> [!tip]
> To never get there: keep the backup codes of each site, make an encrypted backup now and then, and keep the recovery password of the Vault away from the phone.
