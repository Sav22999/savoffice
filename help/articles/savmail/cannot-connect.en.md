---
title: I cannot connect
summary: What the error messages mean when you connect a mailbox, when a mailbox does not answer and when a message does not leave.
category: problems
order: 10
keywords: error, not working, password refused, app password, server not answering, port, SSL, STARTTLS, IMAP, SMTP, cannot send, problems
---

When something is wrong, SavMail shows a red box with the problem, where it happened (**While reading the mail (IMAP)** or **While checking the sending (SMTP)**) and, often, the exact answer of the mail server in small type. That answer is useful if you ask your provider for help.

![A connection error](img:savmail/connect-error "The red box at the Access step, with the server’s answer")

## While connecting a mailbox

| Message | What to do |
|---|---|
| **The mail server refused the user name or the password.** | Check the password. Gmail, Yahoo and iCloud want a **password for apps**, not the usual one ([Passwords for apps](help:savmail/app-passwords)). Check the **User name** in the settings of the servers too. |
| **The mail server does not answer.** | Check the name and port of the server with your provider’s instructions, or try again later. |
| **The encrypted connection to the mail server failed** | The **Security** does not match the port: usually SSL/TLS goes with 993 (IMAP) and 465 (SMTP), STARTTLS with 587 (SMTP). |
| **This server cannot be used** | The name is wrong, or the server only accepts connections without encryption, which SavMail does not use. |
| **Check the settings of the servers.** | A server is missing: fill in **Incoming mail (IMAP)** and **Outgoing mail (SMTP)**. |
| **The mail server answered in a way SavMail does not understand.** | Usually the port belongs to another service: check you put the IMAP or SMTP one. |
| **This mailbox is connected already.** | The address is already in **Email addresses**. |
| **You can connect up to 10 mailboxes.** | Remove an address you do not use. |
| **Too many attempts: wait a little.** | After many attempts in a row SavMail stops for a few minutes. |

For Outlook see [Passwords for apps and Microsoft sign-in](help:savmail/app-passwords).

> [!tip]
> Some providers want IMAP access switched on in the settings of the mailbox, in their webmail. If everything looks right and the password is refused, check there.

## A mailbox that worked does not answer any more

In the menu, next to the address, [[icon:circle-alert|An address needs attention]] shows; in **Email addresses** its card says in red what is wrong. The other mailboxes keep working.

- **Password refused**: did you change the password with the provider? Open **Email addresses**, press [[edit]] and write it in **New password**. For Outlook press **Sign in with Microsoft again**.
- **The server does not answer**: often a passing problem at the provider. Try again later with [[refresh]].

See [Manage your addresses](help:savmail/manage-addresses).

## A message does not leave

| Message | What to do |
|---|---|
| **Add at least one recipient.** | Write an address in **To**, **Cc** or **Bcc**. |
| **One of the addresses does not look right.** | Check the chips of the recipients. |
| **Too many recipients (at most 100).** | Split the sending into more messages. |
| **Attachments up to 20 MB in all.** | Remove some attachments, or send a [SavDrive](app:savdrive) link. |
| **The mail server refused a recipient.** | Your provider does not accept that address: check it. |
| **The message is too big for the mail server.** | Your provider’s limit is lower: remove attachments. |
| **The mail server said no.** | Read the server’s answer under the message: often it is a sending limit of the provider. |

What you wrote stays in the window: fix it and press [[send]] again.

## Other messages

- **SavMail is locked on this device**: unlock it with the password of a mailbox ([Security and devices](help:savmail/security-and-devices)).
- **No connection.**: the device is offline ([SavMail on a phone, installed and offline](help:savmail/phone-and-offline)).
- **This message is too big to be opened here.**: read it from the provider’s webmail.
- **This mailbox has no spam folder.**: the provider has no spam folder that SavMail recognises.

If the problem stays, look at the [service status and support](help:status-and-support).
