---
title: Security and devices
summary: How SavMail encrypts your mailboxes, the SavOffice Vault that opens it, the devices and what to do if the Vault is deleted or no longer opens.
category: account
order: 10
keywords: vault, PIN, security, encryption, unlock, new device, recovery password, devices, lock, start over, forgotten password
---

## How your mailboxes are kept

Servers, user names, passwords and signatures of your mailboxes are encrypted with a key that is never written anywhere in clear. Only your SavOffice Vault opens it; each device where SavMail stays open keeps its own piece of it in a cookie that scripts cannot read. A copy of the database, of the backups or of the whole server is not enough to read them. Messages are never kept.

> [!note]
> While you use SavMail the server has to use the password to talk to your provider: this is true of every webmail. See [Privacy and data](help:savmail/privacy).

## The SavOffice Vault

SavMail opens only with the **SavOffice Vault**: without it no address can be added. It is one Vault for all of SavOffice, with the same PIN and the same recovery password: the one of the files in [SavDrive](help:savdrive/vault), of the [Vault albums of SavPhotos](help:savphotos/vault) and of the codes of [SavAuthenticator](help:savauthenticator/vault-pin).

The first time, SavMail asks for it before the first address:

- **You do not have a Vault yet**: you create it right there, without leaving SavMail. Choose a PIN of 6 or 8 digits, repeat it, confirm and press **Create the Vault**. Then you see, only once, the **recovery password**: copy it or save it as a file, and keep it away from the device.
- **You already have a Vault**: type its PIN and press **Connect the Vault** (if it is remembered, pressing is enough).

The PIN never leaves your browser.

> [!note]
> A PIN is short: whoever had the whole database of the server could try them all. 8 digits are much safer than 6.

### If you used SavMail before the Vault

SavMail asks you to connect the Vault as soon as you open it: your mailboxes all stay. If it is locked, type the password of a mailbox or the old recovery code one last time. After that, the password of a mailbox and the recovery code no longer open SavMail.

## Change the PIN or the recovery password

In [[menu:Settings > Security > PIN and recovery password]] press **Change the PIN** or **New password**. They hold for the Vault in every app.

## Unlock SavMail on a new device

In a browser where you have never used SavMail (or after locking it) you see **Open the Vault**, the same window as in the other apps.

1. Type the **PIN of the Vault**. If you forgot it, **I forgot the PIN** asks the recovery password of the Vault.
2. Press **Unlock**.

From then on SavMail stays open on that device.

**Remember for 30 minutes in every app** spares the PIN meanwhile, in SavDrive, SavPhotos and SavAuthenticator too: pressing **Unlock** is enough. **Lock this device** ends it everywhere ([how it works](help:savdrive/vault)).

To open it without typing the PIN, with your fingerprint, your face or a passkey, press **Set up** in [[menu:Settings > Security > Fingerprint, face and passkeys]] ([how it works](help:savdrive/vault)). In SavOffice for Mac it is **Open with Touch ID**, which asks for the PIN again every 30 days. The PIN always works too.

## Devices

In [[menu:Settings > Security]], under **Devices where SavMail is open**, is the list of browsers that hold the key, with the last time each was used. **This device** is the one you are using.

- **Remove** on another device locks it: next time it will ask for the PIN of the Vault. Do it if you lost a phone or used a computer that is not yours.
- **Keep SavMail open on this device**: turn it off on a shared computer, so the key goes away when you close the browser.
- **Lock this device** (also in the menu of your picture): this browser forgets the key.

> [!tip]
> Locking a device does not sign you out of your SavOffice account: it only closes the mailboxes. To sign out use [[sign-out]].

## If you deleted the Vault or made it again

The new Vault does not open the mailboxes locked with the old one.

- **SavMail is still open on a device**: open it there. It notices by itself and lets you connect the Vault of now: nothing is lost.
- **SavMail is locked everywhere**: nobody can open it any more. Press **Start over** and connect your mailboxes again.

> [!warning]
> Before you delete or reset the Vault, check that SavMail is open on at least one device.

## If nothing opens SavMail any more

If you have neither the PIN nor the recovery password of the Vault, press **Start over** on the unlock page (or in [[menu:Settings > Security]]). SavMail forgets all the connected mailboxes, on every device, and you connect them again. Your messages stay with your providers.

For the SavOffice account and its password see [Your account](help:savoffice/account) and [Privacy and security](help:savoffice/privacy-security).
