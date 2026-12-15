---
title: Security and devices
summary: How SavMail encrypts your mailboxes, how to unlock it on a new device, the recovery code, the devices and what to do if no password opens it any more.
category: account
order: 10
keywords: security, encryption, unlock, new device, recovery code, devices, lock, start over, forgotten password
---

## How your mailboxes are kept

Servers, user names, passwords and signatures of your mailboxes are encrypted with a key that is never written anywhere in clear. Each of your devices keeps its own piece of it in a cookie that scripts cannot read. A copy of the database, of the backups or of the whole server is not enough to read them. Messages are never kept.

> [!note]
> While you use SavMail the server has to use the password to talk to your provider: this is true of every webmail. See [Privacy and data](help:savmail/privacy).

## Unlock SavMail on a new device

In a browser where you have never used SavMail (or after locking it) you see **Unlock SavMail on this device**.

![Unlock SavMail](img:savmail/unlock "The Unlock SavMail on this device page")

1. In **Password of a mailbox** write the password of any of your mailboxes, the one you use in SavMail (for Gmail, Yahoo and iCloud: the password for apps). You can also write your recovery code.
2. Leave **Remember this device** on if the device is yours; switch it off on a shared computer, so the key goes when you close the browser.
3. Press **Unlock**.

## The recovery code

The recovery code opens SavMail on a new device even when no password works: useful if you only have Outlook addresses (which have no password in SavMail) or if you change the passwords of your mailboxes.

1. Open [[menu:Settings > Security]].
2. Next to **Recovery code** press **Create a code**.
3. Write it down or keep it in a password manager ([[copy]] copies it). It is shown only now: SavMail does not keep it.
4. Press **I saved it**.

**A new code** creates another one (the old one stops working); **Remove** deletes it.

## Devices

In [[menu:Settings > Security]], under **Devices where SavMail is open**, is the list of browsers that hold the key, with the last time each was used. **This device** is the one you are using.

- **Remove** on another device locks it: next time it will ask for a password. Do it if you lost a phone or used a computer that is not yours.
- **Lock this device** (also in the menu of your picture): this browser forgets the key.

> [!tip]
> Locking a device does not sign you out of your SavOffice account: it only closes the mailboxes. To sign out use [[sign-out]].

## If no password opens SavMail any more

If no password of your mailboxes is accepted (for example you changed them all with the providers) and you have no recovery code, press **Start over** on the unlock page (or in [[menu:Settings > Security]]). SavMail forgets every connected mailbox, on every device, and you connect them again. Your messages stay with your providers.

For the SavOffice account and its password see [Your account](help:savoffice/account) and [Privacy and security](help:savoffice/privacy-security).
