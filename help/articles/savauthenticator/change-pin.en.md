---
title: Change the PIN or the recovery password
summary: Choose a new PIN for the Vault, even if you forgot the current one, or make a new recovery password, without leaving SavAuthenticator.
category: account
order: 10
keywords: change pin, new pin, vault pin, 6 digits, 8 digits, recovery password, new recovery password, forgot pin, security, vault
---

The PIN and the recovery password are those of the SavOffice Vault: changed here, they change in SavDrive, SavPhotos, SavMail, SavDiary and the other apps that use the Vault too. Your codes follow by themselves: nothing has to be encrypted again, and an encrypted backup made before opens as always, with its own password.

Everything is in [[menu:Settings > Security > PIN and recovery password]]. It needs a connection.

## Change the PIN

1. Press **Change the PIN**: **Change the PIN of the Vault** opens.
2. In **The PIN now** type the current PIN.
3. In **Length of the PIN** choose **6 digits** or **8 digits**: 8 are much harder to guess.
4. Type the **New PIN** and again in **The PIN again**. Avoid dates and sequences such as 123456.
5. Press [[save]]: you read **The PIN of the Vault has changed**.

The recovery password keeps working. Touch ID in SavOffice for Mac turns off: turn it on again with the new PIN ([Open the Vault with fingerprint, face, Touch ID or a passkey](help:savauthenticator/unlock-fingerprint)).

## If you do not remember the current PIN

1. In **Change the PIN of the Vault** press **I forgot the PIN**.
2. In **Recovery password** write the 32 letters and digits shown when you made the Vault.
3. Choose the length, type the **New PIN** twice and press [[save]].

If the Vault is locked and you cannot open it, start from the **Open the Vault** window: see [Lost phone, forgotten PIN, Vault reset](help:savauthenticator/lost-access#you-forgot-the-pin).

## A new recovery password

Make a new one if you lost it, or if you fear somebody saw it.

1. Press **New password**: **New recovery password** opens.
2. Type **The PIN now** and press **New recovery password**.
3. **Your recovery password** shows it only once: press **Copy** or **Save as a file**.
4. Tick **I have kept the recovery password somewhere safe** and press [[done]].

The old one stops working at once. Keep it away from your phone: for example in a password manager or on paper.

> [!warning]
> Anyone with the recovery password and access to your account can open your Vault, and so your codes.

## If something goes wrong

| Message | What to do |
|---|---|
| **Wrong PIN.** | try again, or use **I forgot the PIN** |
| **Wrong recovery password.** | copy it again with care: capitals, spaces and dashes do not matter |
| **The two PINs are not the same.** | type the new PIN again in both fields |
| **The PIN needs 6 digits.** (or 8) | complete the PIN, or change the **Length of the PIN** |
| **Keep the recovery password first, then tick the box.** | copy it or save it, then tick the box |
