---
title: Problems and questions
summary: What to do when a device does not sync, an event does not show or cannot be changed, or an error appears.
category: problems
order: 10
keywords: problems, error, not working, does not sync, password, caldav, event missing, read-only, padlock, time zone, subscription not updating, space full
---

## The phone or the program cannot sign in

Check the three things in [[menu:Settings > Phone and other apps]]:

1. **The password is the one of the device**, not the one of your account. If you sign in with SavAccount, your account
   has no password to use here at all: you need a device password anyway.
2. **The user name is the email** of your account, written in full.
3. **The server is written right**: `https://www.savoffice.eu/savcalendar/dav/`. On iPhone, iPad and in the Calendar app
   on a Mac write it **without** `https://`.

The password is shown only once: if you no longer have it, delete it with [[delete]] and make a new one
([Sync with your phone and computer](help:savcalendar/caldav-sync)).

![Phone and other apps in the settings](img:savcalendar/settings-devices "The server, the user name and the passwords of the devices")

### What “Try the connection” says

| Message | What it means |
|---|---|
| *It works: this server answers as CalDAV.* | the server is fine: check again what you wrote in the device |
| *The server does not receive the password…* | a problem of the server, not yours: write to the support ([Status and support](help:status-and-support)) |
| *The server refuses the methods of WebDAV…* | this too depends on the server: write to the support |

## The device syncs, but something is missing

- **A new calendar**: refresh the list of calendars on the device (in DAVx⁵: the list of the **CalDAV** tab) and tick it.
- **Subscriptions and what comes from the other apps** (SavSchedules, SavTasks, birthdays…) are not synced: to see them
  elsewhere use [Show SavCalendar in other calendars](help:savcalendar/show-elsewhere).
- **Events made on the phone** go to the default calendar of the phone: choose one of the SavCalendar ones
  ([iPhone and iPad](help:savcalendar/sync-iphone-ipad)).
- **Attachments** added on a device are not kept.
- **On Android** let DAVx⁵ skip battery optimisation, otherwise it stops syncing in the background
  ([Android](help:savcalendar/sync-android)).

## “20 devices at most”

You can have up to 20 device passwords. Delete the ones you no longer use: next to each one you see when it last synced.

## I cannot see an event

- **The calendar is hidden**: tick it under **My calendars** in the side panel.
- **The day is hidden**: in [[icon:calendar-range|Your week]] you can hide days (for example the weekend) from the week
  and month views. The day and agenda views always show them.
- **It comes from another SavOffice app**: check that it is on in [[menu:Settings > With SavOffice]].
- **It is in a calendar shared with you** still to accept: accept the invitation under **Shared with me**.
- Use **Search events**, in the bar at the top (on a computer or a tablet).

## I cannot change an event

An event with [[icon:lock]] is read-only here. Open it: SavCalendar says why and where to change it. It happens with:

- the events of a **calendar you subscribed to** (they are changed in the calendar they come from);
- a calendar **shared with you to see only**;
- the dates of **SavSchedules**, the tasks of **SavTasks**, the deadlines of **SavForms**, the birthdays of
  **SavContacts** and the newsletters of **SavNewsletters**: they are changed in their own app
  ([What the other apps put in your calendar](help:savcalendar/from-savoffice)).

Without a connection you cannot change a repeating event
([Phone, installed app and offline](help:savcalendar/phone-offline)).

## The times are a few hours off

Check the **Time zone** in [[menu:Settings > Calendar]]: times are shown in that zone. An event can also have a zone of
its own, chosen in the editor ([Create an event](help:savcalendar/create-event)).

## A calendar I subscribed to does not update

SavCalendar reads it again about every 3 hours. To read it at once use [[icon:refresh-cw|Update now]] in its [[more]]
menu. If it says it cannot reach it, the link changed or the site does not answer
([Subscribe to another calendar](help:savcalendar/subscribe-calendar)).

## Google or Outlook show my events late

With the private link, each calendar reads it again at its own pace: Apple and Thunderbird about every hour, Outlook
every few hours, Google up to once a day. SavCalendar cannot speed it up. To see changes at once, sync with CalDAV
([Sync with your phone and computer](help:savcalendar/caldav-sync)).

## Alerts do not ring

SavCalendar on the web does not ring alerts. Sync the calendar with your phone or computer: alerts set there stay with
the event and ring on the devices.

## Error messages

| Message | What to do |
|---|---|
| **No connection.** | check the network; simple events can be made and changed offline too |
| **The session expired: reload the page.** | reload the page |
| **Sign in again.** | sign in again with your account |
| **Your space of SavOffice is full…** | free some space in SavDrive: there is one for every app |
| **Too many invitations today: try again tomorrow.** | there is a daily limit of invitations; try again the next day |
| **This invitation was already accepted with another account.** | ask the person who sent it to share the calendar again |

Did not find the answer? See [Status and support](help:status-and-support).
