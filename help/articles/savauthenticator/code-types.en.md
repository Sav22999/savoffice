---
title: Time, counter and Steam codes
summary: The differences between TOTP, HOTP and Steam Guard codes, how to use Next code, and when to change digits, period or algorithm.
category: features
order: 20
keywords: totp, hotp, counter, time-based, steam, steam guard, next code, digits, 8 digits, period, 60 seconds, algorithm, sha-1, sha-256, sha-512, md5, kind of code
---

SavAuthenticator knows three kinds of codes. Almost every site uses the first one; the right kind comes with the QR code, or with the file you import. You see it, and change it, in [[more]] › [[edit]] › **Advanced** ([Add a code](help:savauthenticator/add-code#advanced)).

![Three kinds of codes](shot:savauthenticator/d1.jpg "The Codes page: time codes with their ring (one of 8 digits), a Steam code of five characters and, at the bottom right, a counter code with Next code")

## Time (TOTP)

**Time (TOTP), the most common**: the code changes by itself at fixed intervals, usually every 30 seconds. The ring on the card shows the seconds left ([Use and copy the codes](help:savauthenticator/use-codes)).

- **Digits**: 6 on most sites; some use 7 or 8. A code of 8 digits reads in two groups, for example **1351 2890**.
- **Every**: usually 30 seconds; also 60 or 15. A different period that came with an import (for example 45 seconds) stays as it is and shows in the same choice.
- **Algorithm**: SHA-1 almost always; SHA-256 or SHA-512 only if the site says so.

If a site refuses the codes and you added them by hand, check these three choices against what the site says.

## Counter (HOTP)

**Counter (HOTP)**: the code does not change with time, only when you ask. Some security keys, VPNs and company services use it.

- Instead of the ring the card has [[next-code]]; it is also in its [[more]] menu.
- Each code works once. After using it, next time press [[next-code]] before copying it: you read **Here is the next code.**
- The counter is saved in your account: on every device you find the same code. That is why [[next-code]] needs a connection and the Vault open.

If the site refuses the code, its counter is usually ahead: press [[next-code]] a few more times. If the site tells you the number to start again from, write it in [[edit]] › **Advanced** › **Counter**.

## Steam Guard

**Steam Guard**: Steam codes are five characters, letters and digits (for example **2MK8Y**), and change every 30 seconds. Digits and algorithm are not chosen: they are always the same.

Steam does not show a QR code for authenticator apps as other sites do. The code usually comes from an app that already knows it:

- import the file of Aegis, 2FAS or andOTP ([Import from another app](help:savauthenticator/import)): the kind **Steam Guard** is already right;
- a `steam://…` link or an `otpauth://` link with `encoder=steam` is recognised as Steam by itself;
- if you only have the key, use [[type-key]] and in **Advanced** choose **Kind** › **Steam Guard**.

## What cannot be used

Some codes do not work in SavAuthenticator: those with the MD5 algorithm, those with fewer than 6 or more than 8 digits, and kinds that are not one of these three. In an import you read **The codes found cannot be used here (an unknown kind, or MD5).**, or the count of those that **could not be read** in **Codes found**.
