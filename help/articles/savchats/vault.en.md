---
title: The Vault and the key of your ID
summary: Why SavChats opens with the PIN of the SavOffice Vault, how to open and lock it, and what happens if the Vault is reset.
category: start
order: 20
keywords: vault, pin, recovery password, lock, unlock, lock by itself, key, private key, encryption, fingerprint, passkey, start again, savdrive
---

Everything SavChats keeps for you, that is contacts, chats, messages, settings and the **private key of your ID**, is encrypted in your browser with keys that come from the **SavOffice Vault**, the same as in SavDrive, SavPhotos and SavMail. That is why SavChats opens with the PIN of the Vault, and on every device where you sign in you find the same chats.

## The first time: create the Vault

If you do not have a Vault yet, instead of the chats you read **First, your SavOffice Vault**: create it there, choosing a PIN and keeping the **recovery password**, which you see only once. How the Vault works is explained in [The Vault of SavDrive](help:savdrive/vault).

## Open the Vault

The first time you open a page of chats or contacts, the **Open the Vault** window asks for the PIN. You can also:

- turn on **Remember for 30 minutes in every app**, so you do not type it again meanwhile, here and in the other apps that use the Vault;
- open it with your fingerprint, your face or a passkey: press **Set up** in [[menu:Settings > Security > Fingerprint, face and passkeys]];
- press **I forgot the PIN** and type the **Recovery password**; then choose a new PIN in [[menu:Settings > Security > PIN and recovery password]].

![The chats locked in the Vault](img:savchats/vault-locked "The chats locked in the Vault, with Unlock")

If you close the window, the page says **Your chats are locked in the Vault**: press [[unlock]] whenever you like.

> [!note]
> While the Vault is locked nothing can be read and nothing arrives: new messages wait on the server, encrypted, and show as soon as you open it. Notifications come only with the Vault open.

## Lock it

The Vault locks:

- when you press [[lock-vault]] next to **Vault open**, at the bottom of the side menu, or in [[menu:Settings > Security]];
- with [[key:Alt+L]], which locks or opens it;
- by itself, when nothing is done in the page for a while: choose how long in [[menu:Settings > Security > Lock by itself]] (5, 10, 15 or 30 minutes, 1 or 4 hours). Then you read **The Vault locked itself: nothing was done for a while.**

## PIN and recovery password

They are those of the SavOffice Vault: if you change them in [[menu:Settings > Security > PIN and recovery password]] (**Change the PIN**, **New password**), they change in every app, and your chats follow without losing anything.

## If the Vault was made again or reset

> [!warning]
> If you delete the Vault in SavDrive, or reset it because you lost both the PIN and the recovery password, the key your chats were encrypted with goes with it: nobody can open them any more, not even the administrators. The .savcha files you exported stay closed too, because they are encrypted with the same Vault.

In that case SavChats says **Your chats were made with another Vault**. Press **Delete and start again** (or, from the settings, [[menu:Settings > Security > Start SavChats again]]): every contact, chat and message is deleted for good. Your **ID stays the same**, with a new key: your contacts will be told it changed, and they will need to verify you again ([Verify contacts](help:savchats/verify-contacts)).
