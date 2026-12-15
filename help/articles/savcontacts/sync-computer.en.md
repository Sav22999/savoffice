---
title: Sync contacts with Thunderbird and Mac
summary: Step by step, add SavContacts as a CardDAV address book in Thunderbird (Windows, Mac, Linux) and in the Contacts app on a Mac.
category: devices
order: 40
keywords: thunderbird, mac, macos, mac contacts, computer, windows, linux, carddav, address book, sync
---

On a computer you can have your SavContacts contacts inside **Thunderbird**, which runs on Windows, Mac and Linux, or inside the **Contacts** app on a Mac. Changes travel both ways.

Before you start, in SavContacts open [[menu:Settings > Phone and other apps]] and make a password for this computer (see [Sync contacts with your phone and computer](help:savcontacts/sync-setup)).

## Thunderbird

1. In Thunderbird open the **Address Book**.
2. Press the arrow next to **New Address Book** and choose **Add CardDAV Address Book**.
3. Fill in:
   - **Username**: the email of your account;
   - **Location**: the **Server** from the SavContacts settings, for example `https://www.savoffice.eu/savcontacts/dav/`.
4. Press **Continue**. When Thunderbird asks for the password, write the password of the device (you can let it remember it).
5. In the list of address books found, tick **SavContacts** and press **Continue**.

![The CardDAV address book in Thunderbird](img:savcontacts/thunderbird-carddav "Thunderbird: Add CardDAV Address Book with your email and the server")

The **SavContacts** address book appears in the left column of the Address Book, and Thunderbird suggests those addresses as you write a message.

## The Contacts app on a Mac

1. Open **Contacts** and, in the menu at the top, choose **Contacts** > **Add Account…**.
2. Choose **Other Contacts Account…** and press **Continue**.
3. Choose **CardDAV account** and, as the account type, **Manual**.
4. Fill in:
   - **User Name**: the email of your account;
   - **Password**: the password of the device;
   - **Server Address**: the **Server** from the SavContacts settings **without** `https://`, for example `www.savoffice.eu/savcontacts/dav/`.
5. Press **Sign In**.

The contacts appear in **Contacts**, under the new account. If you also use iCloud, choose which account gets new contacts in the Contacts settings (**Default Account**).

## Other programs

Any program that knows CardDAV works the same way: the server, your email as the user name and a device password made for it.

If the program cannot connect, see [Problems and questions](help:savcontacts/troubleshooting).
