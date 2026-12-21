---
title: Add tasks with one line
summary: The quick add understands days, times, priorities, labels, lists, repetitions and the star written in the title.
category: create
order: 30
keywords: quick add, natural language, type, tomorrow, priority, label, repeat
---

In the views **Today**, **Upcoming**, **Inbox**, **Favourites** and the labels, there is the box **Add a task…** at the top. Write the task as you would say it: SavTasks takes out of the title what it recognises and puts it in the right place.

![The quick add while typing](img:savtasks/quick-add-hints "Under the box, “Understood:” shows what was recognised")

1. Press the box (or [[key:Alt+Shift+N]]).
2. Write, for example, “Call Anna tomorrow 15:00 !high #work @Home”.
3. Check **Understood:** under the box: day, repetition, priority, labels, list and star.
4. Press [[key:Enter]] to add it, [[key:Esc]] to clear the line.

## What it understands

It works in English and Italian.

| Write | Becomes |
|---|---|
| `today`, `tomorrow`, `day after tomorrow`, `tonight` (at 20:00) | the due day |
| `monday`, `friday`… | the next day with that name |
| `next week` | next Monday |
| `in 3 days`, `in 2 weeks` | that many days from today |
| `25/12`, `25/12/2027`, `2027-12-25` | that date (day first) |
| `15:00`, `9.30`, `at 9`, `3pm` | the time (with no day: today) |
| `!`, `!!`, `!!!` or `!low`, `!medium`, `!high` | the priority |
| `#word` | a label |
| `@name` | the list with that name (its beginning is enough) |
| `*` alone | the star |
| `every day`, `every week`, `every month`, `every year` | a repetition |
| `every monday`, `weekdays` | every week on that day, or Monday to Friday |

## Where it goes

- Into the list written with `@`; otherwise into the list chosen in [[settings]] for new tasks (at first, **Inbox**).
- In **Today** it gets today as its due day, in **Favourites** the star, in the view of a label that label.
- With a due day it also gets the automatic reminder, when that is on (see [Due days, times and reminders](help:savtasks/due-dates-reminders)).

When the task goes into a list you cannot see, a message says **Added to …**.

> [!tip]
> A label at the end of the line leaves the title; one in the middle of the sentence (“buy #bread and milk”) stays there as a word and becomes a label too.

For the repetition and the reminder in the details, see [Repeating tasks](help:savtasks/repeat-tasks).
