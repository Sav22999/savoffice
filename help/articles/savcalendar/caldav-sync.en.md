---
title: Sync with your phone and computer
summary: Keep your calendars in sync both ways with the calendar of your phone, your Mac or Thunderbird (CalDAV).
category: devices
order: 10
keywords: CalDAV, sync, synchronise, phone, Android, iPhone, iPad, Mac, Thunderbird, DAVx5, two-way, device password, app password, server address
---

Your phone, your computer and Thunderbird can keep your calendars in sync with SavCalendar both ways: an event added or
changed on one side shows on the other. This works with **CalDAV**, the standard that phones and mail programs use.

You need three things, all in [[menu:Settings > Phone and other apps]]:

| What | Where to find it |
|---|---|
| **Server** | the address to write in the app that syncs: `https://www.savoffice.eu/savcalendar/dav/` (copy it with [[copy]]) |
| **User name** | the email of your account |
| **Password** | a **password for the device**, made just for it: never the password of your account |

![Phone and other apps in the settings](img:savcalendar/settings-devices "Settings > Phone and other apps: server, user name and the passwords of the devices")

> [!tip]
> From the calendar: [[icon:refresh-cw|Sync with other calendars]], tab [[icon:smartphone|Phone and computer]],
> **Set up a device**: it opens the same page.

## Make a password for the device

1. Open [Settings > Phone and other apps](app:savcalendar#/settings/devices).
2. Press [[icon:plus|New password for a device]].
3. Give it the name of the device (for example *My iPhone*), to recognise it later, and press **Create**.
4. The password appears (four groups of letters and numbers, like `abcd-ef23-…`). **Write it in the device now: it is
   shown only this once.** [[copy]] copies it.
5. If you like, press [[icon:refresh-cw|Try the connection]]: *It works: this server answers as CalDAV.*
6. Press **Done**.

![The password of the device](img:savcalendar/device-password "The password is shown only once, with the server and the user name")

Then set up the device:

- Android: [Sync with Android (DAVx⁵)](help:savcalendar/sync-android)
- iPhone and iPad: [Sync with iPhone and iPad](help:savcalendar/sync-iphone-ipad)
- Mac and Thunderbird: [Sync with a computer](help:savcalendar/sync-computer)

## What is synced

- **Your own calendars**: both ways. Events, repetitions and their exceptions, guests.
- **Calendars shared with you**: named *Name (Owner)*. Both ways with **Write** rights; with **Read only** or **Comment** the device
  cannot change them (the [comments](help:savcalendar/comments) stay in the app).
- **Not synced**: subscriptions and what comes from the other apps of SavOffice (SavSchedules, SavTasks…). They stay
  here; the private link of [[icon:refresh-cw|Sync with other calendars]] can show them elsewhere
  ([Show SavCalendar in other calendars](help:savcalendar/show-elsewhere)).
- **New calendars** are made in SavCalendar, not on the device. A device can rename a calendar and change its colour, but
  cannot make or delete one.
- **Reminders** (alarms) set on a device are kept with the event, so your other synced devices get them too. SavCalendar
  on the web does not ring them.
- **Guests** added on a device become guests of the event and get the invitation by email, as when you add them here
  ([Invite people to an event](help:savcalendar/invite-guests)).
- Attachments added on a device are not kept.

## The passwords of the devices

Under **Passwords of the devices** each device shows when it last synced (*Last synced 5 minutes ago*) or *Not used
yet*. Lost a phone, or stopped using an app? Press [[delete]] next to it: that device stops syncing (the events already
on it stay there). You can have up to 20.

If it does not work, see [Problems and questions](help:savcalendar/troubleshooting).
