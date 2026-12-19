---
title: Show SavCalendar in other calendars
summary: A private link that shows your calendars in Google Calendar, Outlook, Apple Calendar or any calendar that reads .ics links.
category: share
order: 30
keywords: feed, ics, iCal, webcal, subscribe, private link, Google Calendar, Outlook, Apple Calendar, export, publish
---

Every calendar of yours can have a **private link** (an .ics feed). Google Calendar, Outlook, Apple Calendar,
Thunderbird and many others subscribe to it and read it again by themselves, so they always show your events. There they
are read-only: you change your events in SavCalendar.

> [!tip]
> To change events from your phone or computer too (both ways), use CalDAV instead:
> [Sync with your phone and computer](help:savcalendar/caldav-sync).

## Make the link

1. At the bottom of the side panel press [[icon:refresh-cw|Sync with other calendars]], tab
   [[icon:rss|Show SavCalendar elsewhere]].
2. Choose:
   - **Everything together**: all your calendars, with the dates chosen and the places booked in SavSchedules;
   - **One calendar at a time**: press **Create the link** (or **Manage**) next to a calendar. You get the same window
     from the [[more]] menu of the calendar, [[icon:rss|Show in other calendars]].
3. Press **Create the link**. The link appears, like `https://www.savoffice.eu/savcalendar/feed/….ics`.

![Show SavCalendar elsewhere](img:savcalendar/sync-show-elsewhere "The private link, with the buttons to add it")

## Add it to the other calendar

Below the link:

- [[copy-link]] copies it;
- [[icon:calendar-plus|Add to this device]] opens it in the calendar app of this device (on an iPhone, an iPad or a Mac:
  Apple Calendar);
- [[icon:external-link|Google Calendar]] and [[icon:external-link|Outlook]] open those calendars ready to add it.

Or by hand (also under **How to add it** in the window):

**Google Calendar**
1. Open calendar.google.com on a computer.
2. Next to “Other calendars” press + and choose “From URL”.
3. Paste the link and press “Add calendar”.

**Outlook**
1. Open Outlook on the web (outlook.live.com or Microsoft 365).
2. Calendar → Add calendar → Subscribe from web.
3. Paste the link, give it a name and import it.

**Apple**
- iPhone: Settings → Calendar → Accounts → Add account → Other → Add subscribed calendar.
- Mac: Calendar → File → New calendar subscription, then paste the link.

**Others**: look for “subscribe”, “add from URL” or “internet calendar” and paste the link (https:// or webcal://).

Each calendar reads the link again at its own pace: Apple and Thunderbird about every hour, Outlook every few hours,
Google up to once a day. A change made in SavCalendar can therefore take a while to show there.

## Keep it private

Whoever has the link sees these events. If it got out:

- [[icon:rotate-ccw|New link]]: the old link stops working at once; the calendars that use it must get the new one;
- [[icon:x|Stop showing]]: the link stops working and the other calendars no longer show these events.

A calendar with its link on says *shown elsewhere* in the side panel.
