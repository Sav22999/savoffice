---
title: Backup and export
summary: A backup encrypted with a password of your own, photos included, to bring back even without the Vault; export the diary as Markdown or JSON.
category: files
order: 10
keywords: backup, copy, restore, bring back, export, markdown, json, download, password, photos, file
---

The diary is already in your account, on every device. A file is for the day the Vault is lost, or to read it elsewhere. Everything is in [[menu:Settings > Backup]].

![The backup](img:savdiary/settings-backup "Settings › Backup, with Encrypted backup, Markdown, JSON and Bring back a backup")

## Encrypted backup

1. Press **Make the backup** next to **Encrypted backup**.
2. Choose a password for the file, at least 8 characters (a long sentence is best), and repeat it.
3. Leave **Photos too (a bigger file)** on if you want the photos in the file.
4. The file `savdiary-<date>-backup.json` is downloaded.

The file is encrypted with your password, not with the Vault: it opens even if the Vault is deleted or reset. Without the password, though, nobody can open it, not even you. Keep the file and the password in two different places.

## Bring back a backup

1. Open the Vault, then press **Bring back a backup** and choose the file.
2. Type the password chosen when it was made.
3. The pages of the file that are not here yet are encrypted with your Vault and added, with their photos. The pages already here stay as they are.

## Markdown and JSON

- **Markdown, to read**: every page as text, the oldest first, with mood, emotions and the other fields; it opens in any text editor and can be printed.
- **JSON, for other programs**: every page as data.

> [!warning]
> The Markdown and JSON files are not encrypted and hold no photos: whoever opens them reads your whole diary. Keep them somewhere safe and delete them when you no longer need them.
