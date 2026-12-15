---
title: Set up the outgoing address
summary: The SMTP server that sends the group's newsletters and the confirmation emails of its subscribers, the hourly limit and the test.
category: start
order: 30
keywords: SMTP, sender, mail server, port, SSL, STARTTLS, sending, emails per hour, limit
---

Each group sends from its own email address, through an SMTP server: the one of your email provider or of your club's website. Until the outgoing address is set up, nothing can be sent and the subscription page says subscriptions are not open.

You need the **Administrator** or **Owner** role.

## Set it up

1. Open the group and the [[settings]] tab (or press **Open settings** in the warning at the top of the group).
2. In the **Outgoing address** box fill in:
   - **Sender address** and **Sender name**: who subscribers see as the sender;
   - **Replies go to** (optional): where replies arrive, if not the sender;
   - **SMTP server**, **Security** and **Port**: you find them in your provider's instructions. **SSL/TLS (465)** and **STARTTLS (587)** fill in the port by themselves; **None (not recommended)** only if there is no other way;
   - **User name** and **Password** of the email account.
3. Set **Emails per hour** (see below).
4. Press [[save]].

![The Outgoing address box](img:savnewsletters/outgoing-address "Sender, SMTP server, security, port, credentials and emails per hour")

When everything is in place, the top of the box says "Newsletters leave from …" with the date of the last test.

## Verify it works

1. Press **Verify it works**.
2. In **Send the test to** keep your address or write another one.
3. Press **Send the test**.

If the server accepts it, the window says so; if it does not arrive within a few minutes, look in the spam folder. If the test does not leave, the window shows **The test did not leave** with the server's message: check the details and try again.

## Emails per hour

Most providers block accounts that send too much at once. In **Emails per hour** set the limit of yours (from 10 to 5,000; if you do not know it, 200 is a good start). Big lists are spread over the following hours: see [Sending and numbers](help:savnewsletters/sending-and-statistics).

## Privacy of the password

- The password is stored encrypted and never shown again: to change it, write a new one; leaving the field empty keeps the saved one.
- Only the administrators of the group can change these settings. The platform administrators see only the sender address.

## Remove the outgoing address

Press **Remove** and confirm. Nothing can be sent and the subscription page closes until you set up a new address.

> [!note]
> The SMTP server must have a public name: addresses of internal networks cannot be used.
