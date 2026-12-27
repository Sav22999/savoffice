---
title: Privacy and security, explained
summary: What is encrypted and how, what the server sees, what stays on the device, and what happens to your data when you delete the account.
category: account
order: 10
keywords: security, privacy, encryption, end to end, server, key, AES, ECDH, metadata, what the server sees, franking, reports, delete account, download data
---

SavChats is made so that nobody, not even SavOffice, can read what you write. Here is how, without needless jargon.

## What is encrypted

- **Between you and the people you write to**: every message, reaction, edit, read receipt and “is writing” is encrypted in your browser with a key only you and that person can work out (from your two keys, with ECDH and AES-256-GCM). In a group, the message is encrypted once for every member. Before it leaves, every message is padded to a fixed size, so not even its length shows clearly.
- **Files**: each one with a random key of its own, in pieces of 2 MB. The key travels only inside the encrypted message.
- **What SavChats keeps for you**: contacts, chats, messages, settings and the private key of your ID are encrypted with keys that come from your [Vault](help:savchats/vault). The server sees neither a word nor a name.

## What the server sees

The server passes messages on without being able to open them. To deliver them it must know:

- your SavChats ID and your public key (the one others need to write to you);
- from which ID to which ID each message goes, when, and how big it is;
- how much room your chats and your files take;
- for [invitation links](help:savchats/invitation-links), only a fingerprint of the link, how many times it was used and until when it works: the link itself is kept in your Vault.

It does not know who you are in life: the ID holds neither your name, nor your phone number, nor your email, and nobody finds you through an address book. Messages wait on the server until one of your devices takes them, at most 30 days.

> [!tip]
> The server gives the key of whoever you add by their ID. To be sure it is really theirs, and that nobody stands in the middle, verify it in person: see [Verify contacts](help:savchats/verify-contacts).

## Reports and franking

Every message carries, for whoever gets it, a cryptographic proof (*message franking*): the server signs a commitment on the encrypted message without being able to read it, and only whoever gets it keeps what is needed to open it. If you report a message, SavChats can then prove to the administrators that the sender sent exactly that, without any other message being read. See [Report a person or a group](help:savchats/report).

## If somebody gets into your account

Without the PIN of the Vault they read nothing. Every change to your chats also asks for the proof that the Vault is open, so a stolen session is not enough to change or delete them. Protect the account anyway with [two-step verification](help:savoffice/two-step).

## On the device

To read the chats without a connection, the browser keeps an **encrypted** copy of what the server gave you: without the Vault open it stays unreadable. The messages in clear live only in the memory of the page, while the Vault is open, and go when it locks. Signing out deletes the copy.

## What leaves SavChats

- **Notifications with the text** show the message on the screen: they are off at the start ([Privacy and notifications](help:savchats/privacy-notifications)).
- **Save in SavContacts** and **Link a contact** put the name and the ID of a contact in your address book, which is not in the Vault. The name and picture taken from there stay in this browser and go to nobody.
- **Save in SavDrive** and **Open in …** put a file in clear in your drive or in another app: from there the security of that app applies.
- **The invitation by email** holds only your ID and the link to add you.
- **Link previews**: to make one, the address you write is read by the server of SavChats, which keeps nothing; turn it off in [[menu:Settings > Messages > Link previews]].
- **The maps of OpenStreetMap** and **Open the map**: the maps service sees the area, or the coordinates, and your IP address, not the messages ([Send your position](help:savchats/location)).
- **A report**: the messages you tick are opened in your browser and sent in plain form to the administrators, who read them. Nothing else of the chat leaves ([Report a person or a group](help:savchats/report)).

## Your data and the account

In [[menu:Settings > Your data]]:

- [[download-data]] downloads what SavChats keeps as it keeps it: encrypted, so only SavChats can open it. For an archive to bring back use the [.savcha file](help:savchats/export-savcha).
- [[delete-account]] deletes the account in every app of SavOffice. Your SavChats ID, your contacts and every chat go too; the people you wrote to keep their copy. See [Delete the account](help:savoffice/delete-account).

SavChats is open source, with no ads and no trackers. The privacy notice and the terms are at the foot of the [page of the app](app:savchats) (on a phone: the menu of your picture, **About SavChats**).
