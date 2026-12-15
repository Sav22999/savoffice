---
title: Passwords for apps and Microsoft sign-in
summary: Why Gmail, Yahoo and iCloud want a password for apps, how to create one, and how to connect Outlook with Microsoft’s own sign-in.
category: start
order: 30
keywords: password for apps, app password, app-specific password, two-step verification, 2FA, Gmail, Yahoo, iCloud, Outlook, Hotmail, Microsoft, OAuth
---

Some providers do not let other mail apps in with your usual password. SavMail knows it and tells you at the **Access** step, with a yellow box and the **Open the page** link, which takes you to the right page of your account.

![The box about the password for apps](img:savmail/app-password-notice "The Access step for Gmail, with the box “Gmail wants a password for apps”")

## Gmail

1. In your Google account turn on **two-step verification** (without it there is no password for apps).
2. Create a **password for apps**: it is 16 letters.
3. In SavMail paste it in the **Password for apps** field, instead of your usual password, and press **Check and continue**.

## Yahoo Mail

1. In the security of your Yahoo account, generate a password for apps.
2. Paste it in SavMail instead of your usual password.

## iCloud Mail

1. In your Apple account, under **Sign-in and security**, create an app-specific password.
2. Paste it in SavMail.

## Other providers

If SavMail recognises a provider that wants a password for apps, it shows the same box: create one in the settings of your account and paste it. If your usual password is refused, try a password for apps anyway.

> [!note]
> The password for apps also unlocks SavMail on a new device: it is the one SavMail knows. See [Security and devices](help:savmail/security-and-devices).

## Outlook, Hotmail and Live

Outlook, Hotmail and Live accept only their own sign-in:

1. Choose **Outlook** at the first step.
2. Write the address and press **Continue with Microsoft**.
3. Sign in at Microsoft and give permission: you come back to SavMail, which says **Mailbox connected with Microsoft**.

If it says **Signing in with Microsoft was cancelled** or **Signing in with Microsoft did not work: try again**, start again from step 2. If SavMail is locked on this device, unlock it first.

When Outlook stops working (for example after a password change at Microsoft), open **Email addresses**, press [[edit]] on the address, then **Sign in with Microsoft again**.

If Outlook says **Not available yet**, signing in with Microsoft is not set up on this server yet: for now that address cannot be connected.

> [!tip]
> An Outlook address has no password that SavMail knows, so it cannot unlock SavMail on a new device. If you only have Outlook addresses, create a **recovery code**: [Security and devices](help:savmail/security-and-devices).
