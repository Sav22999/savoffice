---
title: Edit, move and delete a code
summary: Change the name, the note or the options of a code, show its QR code, delete it, and the trash that keeps it for 30 days.
category: organise
order: 20
keywords: edit, rename, name, note, key, qr code, show, move, delete, remove, trash, restore, undo, delete forever, empty
---

Each card has its own [[more]] menu (with the right click too; on a phone it opens from the bottom).

![The menu of a code](img:savauthenticator/card-menu "The menu of a card, with Copy the code, Edit, Add to favourites, Show the QR code and Delete")

## Edit a code

1. In the [[more]] menu choose [[edit]]: the **The code** window opens.
2. Change **Site or service**, **Account**, the **Note** or **Favourite**. In **Advanced** there are the kind, algorithm, digits, period and counter ([Add a code](help:savauthenticator/add-code#advanced)).
3. Press [[save]]: you read **«Northwind Mail» saved**.

The **Key** stays hidden behind dots: renaming a code does not need it. If you want to see it, press the eye in the field. Change it only if the site gave you a new one.

If the same code was changed on another device meanwhile you read **This code was changed on another device meanwhile: it has been read again, try once more.**: make the change again on the code as it is now.

## The note

The **Note** is for you only, encrypted together with the code: for example where you keep the backup codes of the site, or which phone number you gave. The search reads it too.

## Show the QR code

[[show-qr]] shows the QR code of that code, to move it to another app or device, with the key hidden until you press the eye, and **Copy the link** (the `otpauth://` link). See [Move to a new phone or another app](help:savauthenticator/new-phone#one-code-at-a-time).

## Delete a code

> [!warning]
> Before deleting a code, turn off two-step verification on that site, or make sure you have another way in: without the code you could be shut out.

1. In the [[more]] menu choose [[delete]].
2. The code goes to the trash: **Moved to the trash: it stays there 30 days.** Press [[undo]] in the message to bring it back at once.

## The trash

**Trash** keeps the deleted codes for 30 days, then deletes them for good by itself. Each card says since when it has been there (**In the trash since 3 Dec**), and the codes are not shown.

- [[more]] › [[restore]]: the code goes back to **Codes** (**Restored.**).
- [[more]] › [[delete-forever]]: after a confirmation (**Delete for good?**) the code is gone. It cannot be undone.
- [[empty-trash]], at the top: deletes every code in the trash for good, after a confirmation.

An account keeps up to 1000 codes, the trash included.

## A code that cannot be read

A card **A code that cannot be read** (“It was made with another key of the Vault”) does not open with your Vault of today. Its menu has only [[icon:trash-2|Delete]]. If they all are like that, see [Lost phone, forgotten PIN, Vault reset](help:savauthenticator/lost-access#the-vault-was-reset).
