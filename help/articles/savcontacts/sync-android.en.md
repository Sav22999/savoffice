---
title: Sync contacts on Android (DAVx⁵)
summary: Step by step, connect an Android phone or tablet to SavContacts with the free and open-source DAVx⁵ app.
category: devices
order: 20
keywords: android, davx5, davx, carddav, sync, phone, f-droid, samsung, phone contacts
---

Android cannot speak CardDAV by itself: it needs an app to act as a bridge. We recommend **DAVx⁵**, free and open source.

## Before you start

1. Install **DAVx⁵**: it is free on [F-Droid](https://f-droid.org/packages/at.bitfire.davdroid/); it is also on Google Play.
2. In SavContacts open [[menu:Settings > Phone and other apps]] and make a password for this phone (see [Sync contacts with your phone and computer](help:savcontacts/sync-setup)). Keep the **Server**, the **User name** and the password at hand.

## Add the account in DAVx⁵

1. Open DAVx⁵ and press the **+** button to add an account.
2. Choose **Login with URL and user name**.
3. Fill in:
   - **Base URL**: the **Server** from the SavContacts settings (for example `https://www.savoffice.eu/savcontacts/dav/`);
   - **User name**: the email of your account;
   - **Password**: the password of the device.
4. Go on: DAVx⁵ checks the details and finds the address book.
5. For the account name keep your email. For the **contact group method** choose the one where **groups are per-contact categories**: this way the SavContacts groups reach the phone.
6. Create the account and, when asked, allow DAVx⁵ to access your contacts.
7. Open the new account and, on the **CardDAV** tab, switch on the **SavContacts** address book.
8. Start syncing: after a little while the contacts appear in the phone’s Contacts app.

![Signing in in DAVx⁵](img:savcontacts/davx5-login "DAVx⁵: Login with URL and user name, with the server, your email and the device password")

## Afterwards

- The SavContacts contacts are in the phone’s Contacts app, under the DAVx⁵ account (your email).
- When you create a contact on the phone, save it in that account: if you save it on the phone or in Google, it does not reach SavContacts.
- In the DAVx⁵ account settings you choose how often to sync.

> [!tip]
> If syncing stops while you are not using the phone, let DAVx⁵ work in the background: the app itself offers to leave it out of battery saving.

If DAVx⁵ says the user name or password is wrong, see [Problems and questions](help:savcontacts/troubleshooting).
