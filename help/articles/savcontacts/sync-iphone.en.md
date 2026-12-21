---
title: Sync contacts on iPhone and iPad
summary: Step by step, add SavContacts as a CardDAV account in the Settings of your iPhone and iPad.
category: devices
order: 30
keywords: iphone, ipad, ios, apple, carddav, sync, account, iphone contacts
---

iPhone and iPad can sync contacts with CardDAV by themselves: there is nothing to install.

## Before you start

In SavContacts open [[menu:Settings > Phone and other apps]] and make a password for this device (see [Sync contacts with your phone and computer](help:savcontacts/sync-setup)). Keep it at hand: it is shown only once.

## Add the account

1. On the iPhone open **Settings** > **Contacts** > **Accounts**. On recent versions of iOS, **Contacts** is inside **Settings** > **Apps**.
2. Press **Add Account** > **Other** > **Add CardDAV Account**.
3. Fill in:
   - **Server**: the **Server** from the SavContacts settings **without** `https://`, for example `www.savoffice.eu/savcontacts/dav/`;
   - **User Name**: the email of your account;
   - **Password**: the password of the device;
   - **Description**: for example *SavContacts*.
4. Press **Next**: the iPhone checks the account.
5. Press **Save**.

![The CardDAV account on an iPhone](img:savcontacts/ios-carddav "iPhone Settings: Add CardDAV Account with the server, your email and the device password")

Open the **Contacts** app: after a little while you find the SavContacts contacts, also in the list of accounts.

## New contacts

For the contacts you create on the iPhone to end up in SavContacts, in **Settings** > **Contacts** choose the account you just added as the **Default Account**. A contact saved in iCloud or in another account does not reach SavContacts.

> [!note]
> The iPhone Contacts app does not show SavContacts groups, but it does not wipe them either: a contact changed on the iPhone stays in its groups, and stays in your favourites if it was.

If the iPhone says it cannot verify the account, see [Problems and questions](help:savcontacts/troubleshooting).
