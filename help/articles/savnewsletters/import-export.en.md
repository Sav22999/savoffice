---
title: Import and export
summary: Import subscribers from a CSV file, download the list of subscribers, and save or open a newsletter as a .savnew file.
category: files
order: 10
keywords: import, export, csv, excel, subscribers, list, mailchimp, backup, savnew, file, download, open
---

In SavNewsletters two things travel in a file: **the subscribers** of a group (CSV) and **a newsletter** (.savnew).

## Import subscribers from a CSV

If you already have a list, for example exported from another newsletter service, you can bring it into the group. The
**administrators** of the group do it.

1. Open the group and the [[icon:users|Subscribers]] tab.
2. Press [[icon:file-up|Import CSV]].
3. Drag the file into the window, or choose a CSV file. Below you see how many addresses it found and the first three.
4. If the group has several languages, choose **Language when the file has none**: rows with a language of the group
   keep their own.
5. Tick **These people agreed to receive this newsletter**.
6. Press **Import**.

![The Import subscribers window](img:savnewsletters/import-dialog "Import subscribers: the file, the language and the confirmation of consent")

At the end you read how many are **new**, **confirmed** (subscriptions that were waiting and now count), **already
subscribed**, **unsubscribed, skipped** and **not valid**.

### What the file looks like

- One address per row. Columns can be separated by commas, semicolons or tabs.
- With a header, the **email** column is used, and **lang** (`it`, `en`…) if there is one. Without a header, the cell
  with the @ is taken from each row.
- At most 5,000 addresses at a time: for a longer list split the file.

```
email,lang
anna@example.com,it
ben@example.com,en
```

> [!warning]
> Imported addresses do **not** get the confirmation email: by ticking the box you declare that those people agreed.
> Never import addresses bought or collected without consent. People who unsubscribed are not added back.

## Export the subscribers

In the [[icon:users|Subscribers]] tab an administrator presses [[icon:download|Export CSV]]: it downloads the active
subscribers in a file like `group-address-subscribers-2026-12-12.csv`, with the columns:

| Column | What it holds |
|---|---|
| `email` | the address |
| `lang` | the language chosen |
| `browser_lang`, `browser` | the language and the name of the browser when they subscribed |
| `source` | where they came from (page, widget, import…) |
| `subscribed_at_utc`, `confirmed_at_utc` | when they subscribed and when they confirmed, in UTC |
| `terms_rev` | the version of the terms accepted |

The file opens in SavSpreadsheets or another spreadsheet. See [Subscribers](help:savnewsletters/subscribers).

## Save a newsletter as a file

A `.savnew` file holds a whole newsletter, with its pictures: to keep it on your device, send it to someone or open it in
another group. Nothing about the group, its subscribers or the sending travels in it.

- In the editor: [[more]] › **Download (.savnew)**.
- In the list of newsletters: [[more]] of the newsletter › **Download (.savnew)**.

## Open a .savnew file

A `.savnew` becomes a **new draft**, with its pictures uploaded to the group.

1. On the home press [[open-file]], or, in a group, [[more]] in the bar above its name, then [[open-file]]. You can also drag the file from your device and drop it anywhere on the home.
2. Choose the file.
3. If you opened it from the home and you can write in several groups, choose which one.
4. The editor opens: *File opened: here is the new draft.*

With the app installed you can also open a `.savnew` from the files of your device, or from SavDrive. To open one you need
a group where you can write newsletters ([Members and roles](help:savnewsletters/members-and-roles)).

> [!tip]
> To reuse the same structure often, instead of a file save the newsletter as a template of the group:
> [Templates](help:savnewsletters/templates).
