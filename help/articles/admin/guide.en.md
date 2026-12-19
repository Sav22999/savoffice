---
title: Manage the guide
summary: The Help section of the admin portal: change the articles, write new ones, add the pictures and read the ratings and comments of the readers.
category: features
order: 30
keywords: guide, help, articles, edit article, new article, markdown, pictures, screenshots, comments, ratings, stars, draft, hidden
---

The **Help** section of the [admin portal](/admin/help/) is where this guide is looked after. The administrators of the guide open it, that is the accounts in `master_emails` of SavSchedules.

The articles start as files of the site (`help/articles/`). What you change here is kept in the database and wins over the file, until you restore the original. How to write them is in the file `help/README.md`.

> [!tip]
> While you read an article of the guide as an administrator, [[edit]] appears next to **Share**: it opens that article here at once.

## Articles

At the top, four numbers: how many **Articles** there are, how many are **Changed or written here**, the **Average rating** and the **New comments**.

Below, search titles and addresses, pick an app and a filter: changed here, written here, drafts and hidden, in one language only, rated below 3.5, with new comments.

The articles are grouped by app. Next to each are its rating and two labels, **IT** and **EN**: they say whether that language comes **From the file**, is **Changed** or **Written here**. When a language is missing, the label says **Missing: write it**.

## Change an article

1. Open the article from the list (or with [[edit]] from the guide).
2. Change the fields: **Title**, **Summary** (one sentence for the lists and the search), **Topic**, **Position** inside the topic (10, 20, 30…), **Other words to find it** and **State** (**Published**, **Draft** or **Hidden**).
3. Write in **Text (Markdown)**: the **Preview** next to it follows as you type.
4. Press [[save]]: the guide shows it now.

The bar above the text inserts headings, bold, lists, steps, links to other articles, boxes (**Tip**, **Note**, **Warning**), keys, menu paths, the icon of a function, pictures and tables. Under the preview, warnings say whether there are unknown icons or pictures still to add.

![The editor of an article](img:admin/guide-editor "The editor: the fields, the Markdown text with the preview beside it, the readers’ ratings")

- **History** keeps the earlier versions: **Put it in the editor** takes one back, then you save.
- **Restore the original** drops the change and goes back to the file of the site (the change stays in the history).
- [[delete]] is there only for an article written here, without a file.
- **See it in the guide** opens the article as the readers see it.

When a language is missing, the other one is shown next to it to translate; **Start from the other language** copies it into the text.

## A new article

1. Press **New article** (or [[icon:plus|New article]] next to an app).
2. Choose the **App**, the **Language** and the **Address**: lowercase words with hyphens, the same in both languages. It cannot change later.
3. Fill in the fields as above and press [[save]]. Then write it in the other language too.

## Comments

Under every article the readers rate it from 1 to 5 stars and can leave a comment that only the administrators read. **Comments** lists them: **To read**, **Every comment** or **Every rating**, also for one app only. Tick **Done** when a comment is dealt with; its title leads to the article.

## Pictures

- **Asked by the articles, still missing**: the pictures an article asks for (`img:`) that are not there yet, with what to show. Until they are there, the readers do not see them. **Upload** adds the right one.
- **Pictures**: the ones there are, where they are used, **Copy the Markdown** to put them in an article, and [[delete]].

Pictures can be PNG, JPEG, WebP or GIF, up to 8 MB. Each one is taken twice, with the app in Italian and in English.
