---
title: Sending and numbers
summary: How a scheduled newsletter leaves, the limit of emails per hour, delivered and failed messages, and the numbers of the group and of the subscribers.
category: features
order: 30
keywords: sending, statistics, delivered, numbers, hourly limit, subscribers, chart, languages, results
---

## How a newsletter leaves

1. At the scheduled time the newsletter becomes **Sending**. From then on the recipients are fixed: the active subscribers of the group (or only those of the language chosen in **Who receives it**).
2. The sending goes on by itself every 30 minutes, at most with the **Emails per hour** set in the [outgoing address](help:savnewsletters/outgoing-address). A big list is spread over the following hours.
3. Every subscriber gets the email with the footer in their language and their own unsubscribe link.
4. When nobody is left, the newsletter becomes **Sent** and the author gets an email, with the number of failed deliveries if there are any.

While it is **Sending**, its page says so: "Being sent: at most … emails per hour, then it goes on by itself every 30 minutes".

## Delivered and failed

On the page of a newsletter being sent or already sent you find:

- **Delivered**: how many emails left out of how many, and how many failed;
- a bar showing the progress.

![The numbers of a sent newsletter](shot:savnewsletters/t1.jpg "Delivered: 60 of 60, with the progress bar")

- If the mail server says "try later" or the connection drops, the email stays in the queue and is tried again in the next rounds.
- If the server refuses an address for good, that delivery counts as failed; the others go on.
- People who unsubscribe while the sending is under way are taken out of the queue.
- If the outgoing address is removed during the sending, the emails still queued do not leave. A suspended group waits.
- If not a single email left, the newsletter becomes **Failed**.

In the list of the group, next to the newsletters being sent or sent, there is the number of deliveries out of the number of recipients.

## The numbers of the group

At the top of the **Newsletters** tab:

- **Subscribers**: the active subscribers;
- **Awaiting confirmation**: people who subscribed but have not confirmed by email yet;
- **Scheduled**: the newsletters scheduled or being sent;
- **Sent**.

At the top of the **Subscribers** tab (publishers and up): **Subscribers**, **Awaiting confirmation**, **Unsubscribed** and, if the group has several languages, a chart with the subscribers of each language. See [Subscribers](help:savnewsletters/subscribers).

## What is not measured

SavNewsletters does not track who opens the emails or who clicks the links: no pixels, no rewritten links. The numbers are only about deliveries and subscriptions.
