---
title: Sync with a computer
summary: Step by step, add SavCalendar as a CalDAV calendar in Thunderbird (Windows, Mac, Linux) and in the Calendar app on a Mac.
category: devices
order: 40
keywords: thunderbird, mac, macos, mac calendar, computer, windows, linux, caldav, network calendar, sync, outlook
---

On a computer you can have your SavCalendar calendars inside **Thunderbird**, which runs on Windows, Mac and Linux, or
inside the **Calendar** app on a Mac. Changes travel both ways.

Before you start, in SavCalendar open [[menu:Settings > Phone and other apps]] and make a password for this computer
with **New password for a device** (see [Sync with your phone and computer](help:savcalendar/caldav-sync)). It is shown
only once: keep it open.

## Thunderbird

1. In Thunderbird open **Calendar**.
2. Press **New Calendar** and choose **On the Network**, then **Next**.
3. Fill in:
   - **Username**: the email of your account;
   - **Location**: the **Server** from the SavCalendar settings, that is `https://www.savoffice.eu/savcalendar/dav/`.
4. Press **Find Calendars**. When Thunderbird asks for the password, write the password of the device (you can let it
   remember it).
5. In the list of calendars found, tick the ones you want and press **Subscribe**.

![The network calendar in Thunderbird](img:savcalendar/thunderbird-caldav "Thunderbird: New Calendar > On the Network, with your email and the server")

The calendars appear on the left of the **Calendar** view of Thunderbird, in their colours.

## The Calendar app on a Mac

1. Open **Calendar** and, in the menu at the top, choose **Calendar** > **Add Account…**.
2. Choose **Other CalDAV Account…** and press **Continue**.
3. As the account type choose **Manual**.
4. Fill in:
   - **User Name**: the email of your account;
   - **Password**: the password of the device;
   - **Server Address**: the **Server** from the SavCalendar settings **without** `https://`, that is
     `www.savoffice.eu/savcalendar/dav/`.
5. Press **Sign In**.

The calendars appear in the left column of **Calendar**, under the new account. If you also use iCloud, choose which
calendar gets new events in **Calendar** > **Settings** > **General** > **Default Calendar**.

## Other programs

Any program that knows CalDAV works the same way: the server, your email as the user name and a device password made for
it.

Outlook and the Calendar app of Windows do not use CalDAV: there you can **see** your events with the private link of
[Show SavCalendar in other calendars](help:savcalendar/show-elsewhere), read-only.

> [!note]
> As with phones, your own calendars and the ones shared with you are synced; subscriptions and the items of the other
> SavOffice apps stay in SavCalendar.

If the program cannot connect, see [Problems and questions](help:savcalendar/troubleshooting).
