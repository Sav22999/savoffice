---
title: Use and copy the codes
summary: The card of a code, copying it with a press, the ring of the seconds, the next code, hidden codes, counter codes and Steam codes.
category: features
order: 10
keywords: copy, code, use, card, ring, seconds, expires, next code, hide, dots, hotp, counter, steam, clipboard, paste
---

Each code is a card: on the left the letter of the site on a colour of its own, then the name of the site and the account, the code of the moment and the ring that says how many seconds it has left.

![A card](img:savauthenticator/code-card "The card of a code just pressed in its last seconds: the red ring and Copied in place of the code")

## Copy a code

1. Press the card (with the keyboard: [[key:Enter]] or [[key:Space]]).
2. The code goes to the clipboard: for a moment **Copied** shows in place of the code, the card lights up along its edges and a message says **Code of Northwind Mail copied**.
3. Paste it on the site.

It is also in the [[more]] menu of the card › [[copy-code]]. If the browser does not allow copying, the code shows in a message: type it by hand.

## The ring of the seconds

A time code usually lasts 30 seconds. The ring empties and shows the seconds left; in the last 10 it turns orange, in the last 5 red. When it reaches zero the new code shows.

With [[menu:Settings > Codes > Show the next code]] (on at the start), in the last seconds the code that follows shows under the code, for example **next 482 913**: so you do not type a code that is about to change.

## Hide the codes

With [[menu:Settings > Codes > Hide the codes]] the cards show dots instead of the digits. Pressing a card copies the code and keeps it visible for 15 seconds: nobody reads it over your shoulder.

## Counter codes (HOTP)

Some sites and security keys use a counter instead of the time: the code changes only when you ask. Instead of the ring the card has [[next-code]]: press it to get the next code (**Here is the next code.**). The counter is saved in the account, the same on every device. How to use it, and what to do if the site refuses the code: [Time, counter and Steam codes](help:savauthenticator/code-types#counter-hotp).

## Steam codes

Steam Guard codes are five characters, letters and digits, and change every 30 seconds like the others. How to bring them here: [Time, counter and Steam codes](help:savauthenticator/code-types#steam-guard).

## The clock

Time codes depend on the time. SavAuthenticator compares the clock of the device with the one of the server and corrects the difference by itself: if it is a few seconds or more, above the cards you read for example **The clock of this device is 42 s ahead: the codes are right anyway.** The state of the clock is also in [[menu:Settings > Security > Clock]].

If a site refuses the codes, see [Troubleshooting and questions](help:savauthenticator/troubleshooting#a-site-refuses-the-code).

## The menu of a card

The [[more]] menu (or the right click on the card, which opens it where you click; on a phone a long press, and it opens from the bottom) has [[copy-code]], for a counter code [[next-code]], then [[edit]], [[favourite]], [[show-qr]] and [[to-trash]]. See [Edit, move and delete a code](help:savauthenticator/edit-delete).
