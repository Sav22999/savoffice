---
title: Verify contacts
summary: The three levels of a contact, how to verify it in person with the QR code or the fingerprint of the key, and what to do when its key changes.
category: account
order: 20
keywords: verify, verification, verified, fingerprint, fingerprint of the key, safety number, QR code, key changed, levels, dots, security, man in the middle
---

Every SavChats ID has a **key**: messages for that person are encrypted with their key, and only they can open them. Verifying a contact means checking that the key you know is really theirs, and that nobody stands in the middle.

## The three levels

Next to every contact, on the **Contacts** page and under the name of a chat, three dots tell how sure you are:

| Dots | Level | What it means |
|---|---|---|
| one | **Not verified: known from a message** | they wrote to you, and you have not added them yet |
| two | **Added by its ID** | you added them by their ID or their link: the key comes from the server |
| three | **Verified in person** | you compared the keys: it is surely theirs |

Contacts verified in person also have [[icon:badge-check|Verified in person]] next to their name in the list of chats.

## Verify in person

Do it when you are together, or on the phone for the fingerprint.

1. Open the contact (or the chat, **Details** panel) and press **Verify**.
2. Choose a way:
   - press **Scan their QR code** and frame the code of their **My ID** window: if the key matches, the contact goes at once to **Verified in person**. With **Show mine** you open your own code, so they can verify you too;
   - or read the two fingerprints aloud: the one with their name (**Fingerprint of** …) must be the same as what they see as their own, and **Your fingerprint** the same as what they see for you. If they are the same, press **They are the same**.

![Verify a contact](img:savchats/verify-contact "The Verify window: the two fingerprints, Scan their QR code, Show mine and They are the same")

If the QR code belongs to another person you read **That QR code belongs to somebody else.**; if the key does not match, **The key does not match the QR code: do not trust this contact until you understand why.**

> [!tip]
> Adding somebody by framing their QR code, in [[new]] › **Add a contact** › [[scan-qr-code]], adds and verifies them in one go.

## Your fingerprint

You find it in the **My ID** window and in [[menu:Settings > Security > Fingerprint of the key]]: compare it with what your contacts see. If it is the same, nobody stands in the middle.

## When a key changes

A key changes when the other person started SavChats again (for example after resetting their Vault), or when somebody tries to take their place. Then:

- the line **The key of … changed** shows in the chat;
- at the top of the chat you read **The key of … changed: a new device, or somebody else. Verify it before saying anything private.**;
- the contact goes back to the first level.

![The key of a contact changed](img:savchats/key-changed "The warning at the top of a chat: the key changed, with Verify and It is fine")

Ask the person, some other way, whether they really started again. Then press **Verify** and compare the keys once more; **It is fine** takes the warning away without verifying.
