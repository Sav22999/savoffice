---
title: Get started with SavAuthenticator
summary: What SavAuthenticator is for, what you need to start and how to add your first code of two-step verification.
category: start
order: 10
keywords: authenticator, 2fa, two-step verification, two-factor authentication, mfa, six-digit code, otp, totp, verification code, google authenticator, start, first code
---

SavAuthenticator keeps the codes of **two-step verification** (2FA) of any site: the six-digit codes that change every 30 seconds and that a site asks for after the password. It does the same job as Google Authenticator or Aegis, but the codes are in your SavOffice account: you find the same ones on your phone, computer and tablet, and a new phone does not lose them.

![The first code](img:savauthenticator/first-code "The Codes page of a new account, with the four ways to add a code")

## What you need

- **A SavOffice account**: SavAuthenticator cannot be used as a guest, because the codes live in the account ([Sign in to SavOffice](help:savoffice/sign-in)).
- **The SavOffice Vault**: every code is encrypted in your browser with a key that comes from the Vault, and it opens with the Vault’s PIN. If you do not have a Vault yet, you create it once, right here. See [The Vault and the PIN](help:savauthenticator/vault-pin).


## Add your first code

1. On the site you want to protect, open the security settings and turn on two-step verification with an authenticator app. The site shows a QR code.
2. Open [SavAuthenticator](app:savauthenticator) and type the PIN of the Vault.
3. Press [[new]] › [[scan-qr-code]] and aim the camera at the QR code: it is read by itself.
4. In the **A new code** window check **Site or service** and **Account**, then press [[add]].
5. The site asks for a code to confirm: press the card of the code to copy it and paste it on the site.

If the QR code is on the screen of the phone itself, take a screenshot and use [[from-picture]]. If the site gives you a key of letters and digits, use [[type-key]]. See [Add a code](help:savauthenticator/add-code).

> [!tip]
> When you turn on two-step verification, many sites also give you **backup codes**. Keep them outside SavAuthenticator: they are your way out if one day a code no longer opens.

## Already using another app?

The codes of Google Authenticator, Aegis, 2FAS, Bitwarden, andOTP and other apps come in all at once: see [Import from another app](help:savauthenticator/import). A PDF report, like the one of Step Two, can be read too: see [Import from a PDF](help:savauthenticator/import-pdf).

## The parts of the app

- **Codes**: all your codes, each on its own card. See [Use and copy the codes](help:savauthenticator/use-codes).
- **Favourites**: the ones you use most. See [Order and favourite codes](help:savauthenticator/order-favourites).
- **Trash**: the deleted codes, for 30 days. See [The trash](help:savauthenticator/trash).
- **Settings**: how the codes are shown, the lock of the Vault, the backup. See [SavAuthenticator settings](help:savauthenticator/settings).

## Read next

- [Backup and restore](help:savauthenticator/backup)
- [Move to a new phone or another app](help:savauthenticator/new-phone)
- [Open the Vault with fingerprint, face, Touch ID or a passkey](help:savauthenticator/unlock-fingerprint)
- [The same codes on every device](help:savauthenticator/sync-devices)
- [Privacy and security](help:savauthenticator/privacy)
