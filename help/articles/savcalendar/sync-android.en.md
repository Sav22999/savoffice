---
title: Sync with Android (DAVx⁵)
summary: Step by step, how to see and change your SavCalendar calendars in the calendar of an Android phone with DAVx⁵.
category: devices
order: 20
keywords: Android, DAVx5, DAVx⁵, CalDAV, F-Droid, Google Play, phone, sync, Samsung, Google Calendar app, Etar, Fossify
---

Android has no CalDAV of its own: a small free app, **DAVx⁵**, brings your calendars of SavCalendar into the calendar of
the phone, both ways. DAVx⁵ is free and open source. On **F-Droid** it is free; it is on **Google Play** too (there it
may cost a little).

## Before you start

In SavCalendar make a password for this phone:
[[menu:Settings > Phone and other apps > New password for a device]], name it (for example *My Android*), press
**Create** and keep the window open: the password is shown only once. See
[Sync with your phone and computer](help:savcalendar/caldav-sync).

![The password of the device](img:savcalendar/device-password "Keep this window open while you set up the phone")

## Set up DAVx⁵

1. Install DAVx⁵ from F-Droid or Google Play and open it. Allow it to read and change the calendars when it asks.
2. Press **+** to add an account and choose **Login with URL and user name**.
3. Fill in:
   - **Base URL**: `https://www.savoffice.eu/savcalendar/dav/` (the **Server** of the settings);
   - **User name**: the email of your account;
   - **Password**: the password of the device.
4. Press **Login**. As the name of the account keep your email address, then create the account.
5. In the new account, open the **CalDAV** tab and tick the calendars you want on the phone.
6. Wait for the first sync, or start it from the account.

![DAVx⁵: login with URL and user name](img:savcalendar/davx5-login "DAVx⁵ with the server, the email and the password of the device")

Now open the calendar app of the phone (the one that came with it, or a free one such as Fossify Calendar or Etar): the
calendars of SavCalendar are there, in their colours. If you do not see them, turn them on in the list of calendars of
that app.

## Good to know

- An event you add or change on the phone reaches SavCalendar at the next sync of DAVx⁵, and the other way round. How
  often it syncs is chosen in the settings of the account in DAVx⁵.
- If DAVx⁵ asks to be left out of battery optimisation, allow it: otherwise Android may stop it syncing in the background.
- A calendar you make later in SavCalendar appears in the **CalDAV** tab of DAVx⁵ after a refresh of the list: tick it.
- Reminders set on the phone are kept with the event and reach your other synced devices.
- Calendars shared with you to see only cannot be changed from the phone.
- Subscriptions and the items of the other SavOffice apps are not synced.

If DAVx⁵ cannot log in, see [Problems and questions](help:savcalendar/troubleshooting).
