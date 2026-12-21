---
title: Sync contacts with your phone and computer
summary: Connect a phone, tablet, Mac or Thunderbird to SavContacts with CardDAV, with one password for each device.
category: devices
order: 10
keywords: sync, synchronise, carddav, phone, android, iphone, thunderbird, mac, device password
---

Your phone, your computer and Thunderbird can keep their contacts in sync with SavContacts: a change on one side shows on the other. SavContacts uses **CardDAV**, the open standard that iPhone, iPad, Mac, Android (with DAVx⁵) and Thunderbird already know.

## What you need

It is all in [[menu:Settings > Phone and other apps]] ([open it](app:savcontacts#/settings/devices)):

- **Server**: the address to write in the app that syncs. On savoffice.eu it is `https://www.savoffice.eu/savcontacts/dav/`. Press [[copy]] to copy it.
- **User name**: the email of your account.
- **Passwords of the devices**: one for each device, made here. **Never the password of your account**: if you sign in with SavAccount you do not even have one.

![The Phone and other apps settings](img:savcontacts/settings-devices "Server, user name and the passwords of the devices")

## Make a password for a device

1. Open [[menu:Settings > Phone and other apps]].
2. Press [[icon:plus|New password for a device]].
3. Under **Device** write a name to recognise it later (for example *My iPhone*) and press [[create]].
4. **The password of the device** appears: write it in the device now, or press [[copy]]. **It is shown only this once.**
5. If you like, press [[icon:refresh-cw|Try the connection]]: it should say **It works: this server answers as CardDAV.**
6. Press **Done**.

![The password of the device](img:savcontacts/device-password "The password, shown only once, with the server, the user name and Try the connection")

The password is made of four groups of letters and numbers separated by hyphens. Capitals and spaces do not matter, the hyphens do.

## Then, on the device

- [Android (with DAVx⁵)](help:savcontacts/sync-android)
- [iPhone and iPad](help:savcontacts/sync-iphone)
- [Thunderbird and Mac](help:savcontacts/sync-computer)

## What is synced

- Names, nickname, company and role, emails, phones, addresses, websites, birthday, notes and photo, both ways.
- Groups travel as the **categories** of the contact. If a phone does not know them and drops them, the contact in SavContacts keeps its groups; the same goes for the favourites.
- Extra fields that a phone saves and SavContacts does not show are kept and sent back.
- A contact deleted on the device goes to the SavContacts [Trash](help:savcontacts/trash) (30 days); one in the Trash disappears from the devices.
- SavContacts open in the browser shows the changes from the other devices by itself, within half a minute.

On the device you get **one address book**, called **SavContacts**, with all your contacts.

## Disconnect a device

In [[menu:Settings > Phone and other apps]] each password shows **Last synced** (or **Not used yet**). Press [[delete]] next to the device’s password and confirm: that device stops syncing; the contacts already on it stay there.

Do it straight away if you lose a phone: your other devices carry on working.

> [!note]
> You can have at most 20 device passwords. If syncing does not start, see [Problems and questions](help:savcontacts/troubleshooting).
