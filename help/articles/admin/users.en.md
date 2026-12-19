---
title: Manage the users
summary: The Users section of the admin portal: find an account, see its space and activity, change its space and Vault, confirm it, block it or delete it.
category: features
order: 10
keywords: users, accounts, administrator, admin, space, quota, vault, block, unblock, delete, confirm email, sign out, sessions, activate all, waiting
---

The **Users** section of the [admin portal](/admin/users/) gathers every account of SavOffice: one per person, valid in every app. Only the administrators open it, that is the accounts listed in `master_emails` of SavDrive, and it works while SavOffice is in maintenance too.

> [!note]
> Only the administrators who are signed in see this section of the guide: the others find it neither in the guide nor in the search.

## The page

At the top, four numbers: **Accounts** (with how many have their address confirmed), **New in 30 days**, **Active in 30 days** (with how many are online now) and **Blocked** (with how many are waiting for SavDrive).

Below are the search and the list:

- [[icon:search|Search name or email]] finds an account as you type;
- **Show** filters: every account, new in 30 days, address not confirmed, blocked, waiting for SavDrive, administrators;
- **Order**: newest first, last activity, name or space used.

Each row shows the name, the address, the labels (**You**, **Administrator**, **Not confirmed**, **Blocked**, **Waiting for SavDrive**), the space used with its bar and the last activity. A click on the row opens the account; [[icon:ellipsis|Actions]] at the end of the row has the quickest actions.

![The list of users](img:admin/users-list "The Users section, sorted by space used, with the labels and the bars of the space")

With **Show** on **Waiting for SavDrive**, when more than one account waits, **Activate all** shows above the list: it activates them all at once and each one gets an email.

At the bottom of the page is the **History**: who did what to the accounts, and when, in every app. It keeps the last 7 days, then it is deleted by itself. The settings for every account (default space, Vault, new accounts) are in [Settings](help:admin/settings).

## The window of an account

It shows when it was made, the last sign-in, the last activity, the open sessions, how it signs in (password, SavAccount, Google) and its language. Then:

### Space

The space is one for the whole suite: the bar shows it, and below is what each app keeps. In **Space of the account** choose:

- **The default one**: the space of everybody, from the settings;
- **Its own**: a number with its unit (MB, GB, TB);
- **Unlimited**.

To give more space:

1. Open the account.
2. Press a button such as **+5 GB**: it adds to the space in the field and chooses **Its own** by itself. You can press more than one.
3. Press [[save]].

![The window of an account](img:admin/user-dialog "The window of an account: its details and its space, with buttons like “+5 GB”")

### Vault

The Vault is encrypted in the browser: the bar shows what it keeps and how much it can keep. In **Most the Vault can keep** choose **The share of everybody** (the percentage of the settings), **A limit of its own** (with the buttons from **+500 MB** to **+50 GB**) or **As much as the whole space**, then [[save]]. The Vault counts in the space too, and never goes beyond the space of the account.

### SavDrive and SavPhotos

**It can use SavDrive and SavPhotos** opens or closes them for that account. When you switch it on, the person gets an email; when you switch it off, they are signed out everywhere. An administrator can always use them.

### Actions

- [[icon:log-out|Sign out everywhere]]: ends every session, in every app and on every device.
- [[icon:send|Send the confirmation email again]]: a new link to confirm the address, valid for 48 hours; the old one stops working. At most one every 2 minutes.
- **Mark the address as confirmed**: when you know the address is right but the link does not arrive.
- [[icon:lock-open|Turn off two-step verification]]: there when the person has it on. Use it only for who lost the phone, the passkeys and the recovery codes, and only once you are sure of who is asking: from then on email and password are enough. It does not work on administrators.
- [[icon:ban|Block]]: choose why and, if you want, a note for the other administrators. The account is signed out and can no longer use any app; what it has stays where it is. [[icon:lock-open|Unblock]] opens it again.
- [[icon:trash|Delete the account]]: deletes the account and everything it has in the apps, for ever. To confirm, type its address.

> [!warning]
> Deleting cannot be undone. To only stop an account, block it.

An administrator, and your own account, cannot be blocked or deleted here: take it out of `master_emails` first.

At the bottom of the window, **What the administrators did** lists the actions taken on that account.
