---
title: The same codes on every device
summary: How the codes, the order and the settings follow you on phone, computer and tablet, what stays in one browser and when a change shows on the others.
category: devices
order: 30
keywords: sync, synchronise, several devices, phone and computer, tablet, update, not showing, missing code, conflict, changed on another device
---

The codes of SavAuthenticator live in your SavOffice account, not on a device. Wherever you sign in with the same account and open the Vault, you find the same codes: on the phone, the computer, the tablet, in the browser or in the installed apps.

## On another device

1. Open [SavAuthenticator](app:savauthenticator) and sign in with the same SavOffice account.
2. Open the Vault with its PIN (or with [fingerprint, face or a passkey](help:savauthenticator/unlock-fingerprint)).

On each device the Vault opens on its own. **Remember for 30 minutes in every app** works only in the browser where you turn it on.

## What follows your account

- the codes, with their name, account, note and star;
- the counter of HOTP codes: **Next code** on one device holds on the others too ([Time, counter and Steam codes](help:savauthenticator/code-types));
- the trash;
- the order chosen and the order **By hand**;
- the settings: **Hide the codes**, **Show the next code**, **Lock by itself** and the theme.

## What stays in this browser

- the count of the codes copied most, for the order **Used most**: each device has its own, and it is never sent;
- the difference between the clock of the device and the one of the server ([Use and copy the codes](help:savauthenticator/use-codes#the-clock));
- the copy of the codes for working offline, encrypted as on the server;
- Touch ID and the fingerprint in the app for Android: they are turned on on each device.

## When a change shows on the others

On the device where you make it, at once. On the others, when you go back to them: SavAuthenticator reads the codes again when you come back to its page (from another tab or another app), if at least 20 seconds have passed since the last time, and every time you open or reload it. If a code added on the phone does not show on the computer, reload the page.

Without a connection changes cannot be made, and those of the other devices arrive when it comes back ([SavAuthenticator on a phone, installed and offline](help:savauthenticator/phone-offline#without-a-connection)).

## The same code changed on two devices

If you change a code on one device while the other still shows the old version, the second save does not overwrite the first. You read **This code was changed on another device meanwhile: it has been read again, try once more.**: the card shows the code as it is now, and you can make your change again.

## A device you no longer use

On a device you give away or that is not yours, sign out with [[sign-out]] (menu of your picture): the codes stay in your account. See also [Move to a new phone or another app](help:savauthenticator/new-phone).
