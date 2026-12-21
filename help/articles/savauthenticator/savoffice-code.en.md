---
title: The code to sign in to SavOffice or SavAccount
summary: Why keeping the two-step verification code of SavOffice or SavAccount only here can lock you out, when the warning shows and what to keep outside SavOffice.
category: account
order: 30
keywords: savaccount, savoffice, savoffice two-step verification, locked out, shut out, recovery codes, warning, careful, savoffice 2fa, sign in
---

You can keep in SavAuthenticator the code you need to sign in to SavOffice too: the one of the [two-step verification of SavOffice](help:savoffice/two-step), or the one of [SavAccount](help:savoffice/savaccount). But there is a risk: to open SavAuthenticator you first have to sign in to SavOffice, and to sign in to SavOffice you would need that very code, which is in here.

As long as you stay signed in, on your device, all is well. The trouble comes when you sign out, or sign in from a new phone: the code is locked behind the door it has to open.

## The warning

When you add one of these codes, the **A new code** window (or **Codes found**, in an import) shows **Careful: this code could lock you out**, with what is best to do. SavAuthenticator recognises it from the name of the site or the account (SavOffice, SavAccount, SavAuthenticator), and shows it only when the risk is real:

| How you sign in | When it shows |
|---|---|
| with SavAccount, linked to your account | if you add the code of SavAccount; if you also have a SavOffice password, it reminds you that you can sign in with it |
| with email and password, without SavAccount linked | if you add the code of SavOffice and your two-step verification has no passkey |

It is only a warning: you can add the code anyway.

![The warning](img:savauthenticator/loop-warning "The A new code window with the name SavOffice and the warning Careful: this code could lock you out")

## What to keep outside SavOffice

One of these ways in, kept elsewhere, is enough:

- the **recovery codes** you got when you turned on two-step verification (of SavOffice or of SavAccount), on paper or in a password manager;
- a **passkey** for the two-step verification of SavOffice ([Two-step verification](help:savoffice/two-step));
- **the same code in another authenticator app too**: add it there from the same QR code, or with [[show-qr]] ([Move to a new phone or another app](help:savauthenticator/new-phone#one-code-at-a-time));
- if your account is linked to SavAccount and also has a password, the **password of your SavOffice account**: remember it.

> [!tip]
> An [encrypted backup](help:savauthenticator/backup) is not enough on its own: to import it you already have to be inside SavAuthenticator.

If you are already locked out, see [Two-step verification](help:savoffice/two-step) and [Service status and support](help:status-and-support).
