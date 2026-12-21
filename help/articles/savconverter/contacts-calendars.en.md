---
title: Contacts and calendars
summary: vCard, SavContacts files and the CSV files of Google and Outlook; iCalendar, SavCalendar files and CSV files of events, from one format to another.
category: create
order: 84
keywords: contacts, address book, vcard, vcf, savcon, google csv, outlook csv, export contacts, import contacts, calendar, ics, icalendar, savcal, events, events csv, google calendar
---

SavConverter reads and writes contacts and calendars in the browser, as SavContacts and SavCalendar do: a file passed through here opens in those apps, and in Google, Outlook or Apple, as if they had made it.

![Contacts and a calendar converted](img:savconverter/other-list "An SRT turned into WebVTT, a vCard and an iCalendar turned into CSV, each with its buttons")

## Contacts

| The file | Can become |
|---|---|
| vCard (`.vcf`), versions 2.1, 3.0 and 4.0, one contact or many | CSV, `.savcon` |
| SavContacts (`.savcon`) | vCard, CSV |
| A CSV of contacts, as Google or Outlook export it (in Italian too) | vCard, `.savcon` (the **Contacts** group in its menu) |

1. Add the file and choose the format in the menu next to it.
2. If needed, press [[options]]:
   - **CSV for**: **Google** or **Outlook**, the columns of the app that will open the file;
   - **vCard version**: **vCard 3.0** opens everywhere, **vCard 4.0** is newer.
3. Press [[convert]].

Names, companies, emails, phones, addresses, websites, birthdays, notes and photos are kept. Categories become groups, and groups become categories again, as when you import and export in SavContacts. What SavContacts does not show stays in the file as it was.

The **Contacts to CSV** tool puts a vCard into the list already as CSV ([Use the tools](help:savconverter/tools)).

## Calendars

| The file | Can become |
|---|---|
| iCalendar (`.ics`), from Google, Outlook, Apple, Thunderbird… | CSV, `.savcal` |
| SavCalendar (`.savcal`) | iCalendar, CSV |
| A CSV of events, as Google or Outlook export it | iCalendar, `.savcal` (the **Calendars** group in its menu) |

Title, place, description, times with their time zone, all-day events and repeats are kept. The alarms and guests of an `.ics` are not. The CSV has the columns of the export of SavCalendar; the dates of a CSV, which do not say their time zone, are in the time zone of this device.

The **Calendar to CSV** tool puts an `.ics` into the list already as CSV.

## Open the result

In the [[more]] of the result, **Open in SavContacts** or **Open in SavCalendar** opens it in its app ([SavConverter and the other apps](help:savconverter/other-apps)).

## If it does not work

| Message | What to do |
|---|---|
| **No contact found in this file.** | the file holds no contacts: check you chose the right file |
| **No event found in this file.** | the file holds no events |
| **This file is damaged or cannot be read.** | the file is not of that kind; a CSV needs the columns of Google or Outlook |
| **This file is too big to be converted here.** | contacts and calendars can be up to 20 MB |
