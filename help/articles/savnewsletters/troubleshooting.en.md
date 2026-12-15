---
title: Problems and questions
summary: What to do when a newsletter does not leave, cannot be changed, subscribers do not arrive, an import fails or an error appears.
category: problems
order: 10
keywords: problems, error, newsletter not sent, smtp, outgoing address, spam, cannot edit, subscribers, confirmation, csv import, role, suspended group
---

## The newsletter does not leave

- **Set up the outgoing address of the group first.** Without an outgoing address nothing is sent: an administrator sets
  it in the [[settings]] tab ([Set up the outgoing address](help:savnewsletters/outgoing-address)).
- **The SMTP server refused the message: check the settings.** Check server, port, security, user and password again,
  then try **Verify it works**.
- **It waits for approval**: no newsletter leaves before a publisher has approved it. If the time passes without an
  approval, it goes back to the author as **Slot missed**
  ([Propose, approve and schedule](help:savnewsletters/approval-and-scheduling)).
- **It leaves a little at a time**: the emails go out within the group’s limit of emails per hour; with many subscribers
  sending takes time ([Sending and numbers](help:savnewsletters/sending-and-statistics)).

## The emails end up in spam or do not arrive

- Send a test email to yourself first and look in the spam folder too
  ([Preview and test email](help:savnewsletters/preview-and-test)).
- Use a sender of your own domain, with the SMTP server of that domain: emails are more likely to be accepted.
- In the numbers of the newsletter you see how many emails left and how many failed: an address refused for good counts
  as failed, the others go on.

## I cannot propose or change a newsletter

| Message | What to do |
|---|---|
| **Write the subject first.** / **The newsletter is empty.** | to propose it you need a subject and at least one block |
| **It cannot be changed in its current state.** | while it waits for approval or is scheduled it cannot change: press **Withdraw the proposal** or **Back to draft** |
| **Someone else saved meanwhile: reload.** | another member changed it: reload the page and make your change again |
| **The newsletter is too long.** | take away some blocks, or split it into two newsletters |
| **Choose a date and a time on the half hour.** / **That time has already passed…** | times go half an hour at a time, in the future |
| **Your role does not allow this.** | ask an administrator for a higher role ([Members and roles](help:savnewsletters/members-and-roles)) |

## Pictures do not upload

**This file is not a usable image (JPEG, PNG, GIF or WebP).** or **The image is too big (max 1.5 MB).**: use a picture
in one of these formats, lighter ([The blocks of a newsletter](help:savnewsletters/blocks)).

## Subscribers do not arrive

- Whoever subscribes must **confirm** with the email they get: until then they are **Awaiting confirmation**.
  Subscriptions not confirmed within 7 days are removed by themselves ([Subscribers](help:savnewsletters/subscribers)).
- *Subscriptions to this newsletter are not open yet*: the subscription page says this until the group has an outgoing
  address.
- Check the link of the page or the code of the widget: if you changed the **Address of the pages**, the old links no
  longer work ([Subscription page and widget](help:savnewsletters/subscription-page-and-widget)).

## The CSV import fails

| Message | What to do |
|---|---|
| **Choose a CSV file with at least one address.** | the file is empty, or has no cells with an @ |
| **The file is too big: import at most 5,000 addresses at a time.** | split the file |
| **Confirm that these people agreed to receive the newsletter.** | tick the consent box |

People who had unsubscribed are not added back, and addresses that are not valid are skipped. See
[Import and export](help:savnewsletters/import-export).

## A .savnew file does not open

**This is not a .savnew file, or it is damaged.**: download it again from SavNewsletters. To open it you need a group
where you can write newsletters.

## The group

| Message | What it means |
|---|---|
| **This group is suspended.** | the platform administrators suspended it: nothing can be changed or sent ([Create and manage a group](help:savnewsletters/create-group)) |
| **This address is already used by another group.** | choose another address of the pages |
| **The owner cannot leave: hand the group over first.** | hand the group over to another member, then leave |
| **The group already has 100 templates.** | delete the templates you do not use ([Templates](help:savnewsletters/templates)) |

## Other messages

| Message | What to do |
|---|---|
| **No connection. Check your network and try again.** | check the network |
| **Your session changed: reload the page.** | reload the page |
| **Please sign in again.** | sign in again with your account |
| **Your space of SavOffice is full…** | free some space in SavDrive: there is one for every app |

Did not find the answer? See [Status and support](help:status-and-support).
