---
title: Sync with iPhone and iPad
summary: Step by step, add SavCalendar as a CalDAV account in the Settings of your iPhone and iPad.
category: devices
order: 30
keywords: iphone, ipad, ios, apple, caldav, sync, account, iphone calendar, caldav account
---

iPhone and iPad can sync calendars with CalDAV by themselves: there is nothing to install. Your SavCalendar calendars
show in the **Calendar** app, both ways.

## Before you start

In SavCalendar open [[menu:Settings > Phone and other apps]], press **New password for a device**, name it for example
*My iPhone* and press **Create**. Keep the window open: the password is shown only once. See
[Sync with your phone and computer](help:savcalendar/caldav-sync).

![The password of the device](img:savcalendar/device-password "Keep this window open while you set up the iPhone")

## Add the account

1. On the iPhone open **Settings** > **Calendar** > **Accounts**. On recent versions of iOS, **Calendar** is inside
   **Settings** > **Apps**.
2. Press **Add Account** > **Other** > **Add CalDAV Account**.
3. Fill in:
   - **Server**: the **Server** from the SavCalendar settings **without** `https://`, that is
     `www.savoffice.eu/savcalendar/dav/`;
   - **User Name**: the email of your account;
   - **Password**: the password of the device;
   - **Description**: for example *SavCalendar*.
4. Press **Next**: the iPhone checks the account.
5. Leave **Calendars** on and press **Save**.

![The CalDAV account on an iPhone](img:savcalendar/ios-caldav "iPhone Settings: Add CalDAV Account with the server, your email and the device password")

Open the **Calendar** app and press **Calendars** at the bottom: after a little while you find the SavCalendar ones, in
their colours. Tick the ones you want to see.

## New events

For the events you make on the iPhone to end up in SavCalendar, choose a SavCalendar calendar in **Settings** >
**Calendar** > **Default Calendar**. An event saved in iCloud or in another account does not reach SavCalendar.

## Good to know

- The iPhone asks the server for news every now and then. To see them sooner, open **Calendar**, press **Calendars** and
  pull the list down to refresh it. How often it checks is chosen in **Settings** > **Calendar** > **Accounts** >
  **Fetch New Data**.
- Alerts set on the iPhone stay with the event and reach your other synced devices too.
- Calendars shared with you as **Read-only** cannot be changed from the iPhone.
- Subscriptions and what comes from the other SavOffice apps are not synced: to see them on the iPhone use the private
  link of [Show SavCalendar in other calendars](help:savcalendar/show-elsewhere).
- On a **Mac** the account is added the same way: see [Sync with a computer](help:savcalendar/sync-computer).

If the iPhone says it cannot verify the account, see [Problems and questions](help:savcalendar/troubleshooting).
