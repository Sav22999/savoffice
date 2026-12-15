---
title: Subscribe to another calendar
summary: Show here a calendar you keep in Google, Outlook, iCloud or anywhere with an .ics link, always up to date.
category: share
order: 40
keywords: subscribe, subscription, ics, iCal, webcal, Google Calendar, Outlook, iCloud, holidays, public calendar, import from URL
---

A **subscription** shows here a calendar kept somewhere else (Google, Outlook, iCloud, a school, a sports team, public
holidays…) from its .ics link. SavCalendar reads it again every few hours, so it stays up to date. Its events are
read-only here: they are changed in the calendar they come from.

> [!note]
> Want a copy you can change instead? Import a file: [Import and download calendars](help:savcalendar/import-export).

## Subscribe

1. Press [[icon:plus|Add a calendar]] next to **My calendars**, then [[icon:rss|Subscribe by link]]. (Also from
   [[icon:refresh-cw|Sync with other calendars]], tab **Bring others here**, **Subscribe**.)
2. Paste the **Link of the calendar**: the secret or public address in iCal format. It can start with `https://`,
   `http://` or `webcal://`.
3. If you like, write a **Name** and choose the **Colour**.
4. Press **Subscribe**. SavCalendar says how many events it found (*Subscribed: 120 events*).

![Subscribe by link](img:savcalendar/subscribe-dialog "Subscribe by link: the link, a name and a colour")

The calendar appears under **Subscriptions** in the side panel, with when it was last updated.

## Where do I find the link?

The window has the same steps under **Where do I find the link?**

**Google**
1. Open calendar.google.com on a computer and go to Settings.
2. Under “Settings for my calendars” choose the calendar.
3. In “Integrate calendar” copy the “Secret address in iCal format”.

**Outlook**
1. Open Outlook on the web → Settings → Calendar → Shared calendars.
2. Under “Publish a calendar” choose the calendar and “Can view all details”, then Publish.
3. Copy the ICS link.

**Apple iCloud**
1. In the Calendar app on Mac or on icloud.com share the calendar as a “Public calendar”.
2. Copy the link (it starts with webcal://).

**Other**: look for “export”, “publish”, “iCal” or “ICS link” in its settings, and paste here the link that ends with
.ics or starts with webcal://.

## Update it, change it, remove it

Press [[more]] next to the subscription:

- [[icon:refresh-cw|Update now]]: reads it again at once (otherwise it is read again every 3 hours, when you open the
  calendar);
- [[icon:pencil|Name and colour]];
- [[icon:eye|Show only this]];
- [[icon:link|Copy the link of the source]];
- [[download]] a copy (.savcal or .ics);
- [[icon:trash|Unsubscribe]]: it disappears from here; the calendar it comes from stays as it is.

## When something goes wrong

The subscription shows the reason in red under its name:

| Message | What to do |
|---|---|
| *That is not a link to a calendar we can read…* | use an `https://`, `http://` or `webcal://` link of a public site |
| *The calendar could not be reached.* | check the link and try again later |
| *The calendar asks for a password* | use its secret or public link, not the normal address |
| *The link no longer exists* | it was probably changed: subscribe to the new one |
| *The link does not lead to an .ics calendar.* | copy the iCal/ICS link, not the address of the web page |
| *The calendar is too big (over 6 MB).* | it cannot be followed; ask for a smaller one |
| *You are already subscribed to this link.* | it is already in **Subscriptions** |
| *That is a link of SavCalendar itself* | that calendar is already here |

Subscriptions do not sync with your phone through CalDAV (see [Sync with your phone and computer](help:savcalendar/caldav-sync)).
