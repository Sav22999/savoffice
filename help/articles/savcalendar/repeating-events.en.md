---
title: Repeating events
summary: Make an event repeat every day, week, month or year, with an end, and change one occurrence or the whole series.
category: create
order: 30
keywords: repeat, recurring, recurrence, series, every week, every month, weekdays, last Friday, until, occurrence, exception, RRULE
---

## Make an event repeat

1. Open the editor of the event ([Create an event](help:savcalendar/create-event)).
2. Open [[repeat]] and choose:
   - **Does not repeat**
   - **Every day**
   - **Every week on** the day of the start (for example *Every week on Tuesday*)
   - **Every weekday (Monday to Friday)**
   - **Every month on day** of the start (for example *on day 12*)
   - **Every month on the** first, second… or last weekday (for example *Every month on the first Monday*)
   - **Every year on** the date of the start
   - **Custom…**
3. Press **Save**.

The choices follow the start date: change the date first, then the repetition.

## Custom repetitions

With **Custom…** you choose:

1. **Every** and the **Unit**: for example every 2 *weeks*, every 3 *months*.
2. For weeks, the days: press the days to select them (for example Mon and Thu); at least one stays selected.
3. **Ends**: **Never**, **On a date** (choose the last day) or **After some times** (write how many **Times**).

![A custom repetition](img:savcalendar/repeat-custom "Custom…: every 2 weeks on Monday and Thursday, until a date")

A repeating event shows [[icon:repeat]] in the calendar, and its window says how it repeats (for example *Every 2 weeks
on Monday and Thursday, until 30 Jun 2027*). The hour stays the same across the change to and from summer time.

## Change, move or delete one of them

When you change, drag or delete an occurrence of a repeating event, SavCalendar asks which events should change:

- **Only this event**: this occurrence changes alone, the others stay as they are;
- **This and the following events**: from this one on (the earlier ones stay as they were);
- **All the events**: the whole series. Dragging one occurrence 1 hour later moves all of them 1 hour later; dragging it
  to another day of the week moves the weekly day too.

Press **OK**.

![Which events should change?](img:savcalendar/repeat-scope "The question asked for a repeating event")

An occurrence changed on its own becomes a separate event (*A changed occurrence of a repeating event*): it no longer
repeats, and changing it again asks nothing.

> [!note]
> The guests belong to the whole series: add or remove them from the series, not from a single changed occurrence.
> Without a network, a repeating event cannot be changed (single events can: see
> [Phone, installed app and offline](help:savcalendar/phone-offline)).
