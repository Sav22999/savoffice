---
title: Backup and export
summary: A backup encrypted with a password of your own, photos included, to bring back even without the Vault; export the diary as Markdown or JSON.
category: files
order: 10
keywords: backup, copy, restore, bring back, export, markdown, json, download, password, photos, file
---

The diary is already in your account, on every device. A file is for the day the Vault is lost, to take the diary to another account, or to read it elsewhere. Everything is in [[menu:Settings > Backup]]; if the Vault is locked, you are asked for the PIN first.

The files hold the pages of the diary, not those in the [trash](help:savdiary/favourites-trash).

![The backup](img:savdiary/settings-backup "Settings › Backup, with Encrypted backup, Markdown, JSON and Bring back a backup")

## Encrypted backup

1. Press **Make the backup** next to **Encrypted backup**.
2. Choose a password for the file, at least 8 characters (a long sentence is best), and repeat it.
3. Leave **Photos too (a bigger file)** on if you want the photos in the file.
4. Press **Make the backup**. With photos, SavDiary opens them one by one (**Opening 12 photos for the backup…**): wait until it finishes.
5. The file `savdiary-<date>-backup.json` is downloaded, and you read how many pages it holds.

The file is encrypted with your password, not with the Vault: it opens even if the Vault is deleted or reset. Without the password, though, nobody can open it, not even you. Keep the file and the password in two different places.

## Bring back a backup

1. Press **Bring back a backup** and choose the `…-backup.json` file.
2. The **A backup of SavDiary** window says how many pages it holds and when it was made: type the password chosen then and press **Open**.
3. The pages of the file that are not here yet are encrypted with your Vault and added, with their photos (**Bringing back 40 pages…**). The pages already here stay as they are: bringing back a backup never overwrites anything.

You can bring a backup back in another account too, with another Vault: that is how to take the diary there. Photos brought back count towards the 1 GB limit.

## Markdown and JSON

Press **Export** next to the format you want, then confirm in the **A file not encrypted?** window.

- **Markdown, to read** (`savdiary-<date>.md`): every page as text, the oldest first, with the day, the time, the title, mood, emotions and the other fields; it opens in any text editor and can be printed.
- **JSON, for other programs** (`savdiary-<date>-plain.json`): every page as data.

These files cannot be brought back into SavDiary: for that you need the encrypted backup.

> [!warning]
> The Markdown and JSON files are not encrypted and hold no photos: whoever opens them reads your whole diary. Keep them somewhere safe and delete them when you no longer need them.
