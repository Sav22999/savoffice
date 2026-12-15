---
title: Connect an email address
summary: The three steps to add a mailbox to SavMail: the provider, access with the check, and how it looks in SavMail.
category: start
order: 20
keywords: add account, connect mailbox, IMAP, SMTP, mail server, port, SSL, STARTTLS, setup, new address
---

You can connect up to 10 email addresses, from any provider. The first time the form shows by itself; to add more, open **Email addresses** in the menu on the left and press [[icon:plus|Add an address]].

The steps are shown at the top: **Provider**, **Access**, **In SavMail**. You can go back to a step already done by pressing its name.

![The first step](img:savmail/add-address-provider "“Where is your mailbox?”: the providers and Another provider")

## 1. Provider

Under **Where is your mailbox?** choose your provider. Under each name it says what you will be asked for:

| Provider | What it needs |
|---|---|
| Gmail, Yahoo Mail, iCloud Mail | **With a password for apps** |
| Outlook (Hotmail and Live too) | **Sign in with Microsoft** (or **Not available yet**, if the server has not set it up yet) |
| Aruba, Libero Mail | **With the password of the mailbox** |
| **Another provider** | **You write the details of the servers** |

## 2. Access

1. Write the **Email address** and the **Password of the mailbox** (for Gmail, Yahoo and iCloud the field is called **Password for apps**).
2. Press **Check and continue**. SavMail signs in to the mailbox (IMAP) and tries sending (SMTP), without saving anything.
3. If something is wrong, a red box says what and where: while reading the mail or while checking the sending. See [I cannot connect](help:savmail/cannot-connect).

Outlook needs no password: press **Continue with Microsoft**, sign in at Microsoft and you come back here. See [Passwords for apps and Microsoft sign-in](help:savmail/app-passwords).

To pick another provider, press **Change**, next to its name.

### Another provider

With **Another provider**, as soon as you write the address SavMail looks for the servers by itself:

- if the address belongs to a provider it knows, it says **This address is on…** and fills in the servers;
- if it finds them in the public lists of providers, it says **Settings of … found**;
- if it does not find them, it says **Settings guessed**: check them with the instructions of your provider.

Under **Mail servers** there are two groups, **Incoming mail (IMAP)** and **Outgoing mail (SMTP)**, each with **Server**, **Port**, **Security** (SSL/TLS or STARTTLS) and **User name** (usually the address itself).

For the providers in the list the servers are ready, folded under **Settings of the servers**: change them only if your provider says so.

> [!note]
> SavMail uses only encrypted connections (SSL/TLS or STARTTLS) and the mail ports. A server without encryption cannot be connected.

## 3. In SavMail

When the check works it says **… works**. Now choose how the address looks:

- **Your name for this address**: what people see when you write to them;
- **Colour**: the dot that tells the address apart in the menu and in the mail of every address;
- **Signature** (optional): added at the end of your messages ([Signatures](help:savmail/signatures));
- **Keep a copy of sent messages in Sent**: off for Gmail and Outlook, which keep it themselves;
- **Remember this device** (only for the first address): this browser stays unlocked.

Press **Add to SavMail**: the address is connected and its folders show in the menu on the left.

> [!tip]
> The password is checked with your provider, then encrypted: the server cannot read it without your browser. See [Security and devices](help:savmail/security-and-devices).

## Proton Mail

Proton Mail cannot be connected: it reaches other mail apps only through Proton Bridge, a program on the computer that a web app cannot use.
