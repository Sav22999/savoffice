---
title: Your space
summary: One space for the whole of SavOffice: where you see how much you use, how to free some and how to check that your files are sound.
category: account
order: 10
keywords: space, quota, storage, full, almost full, free space, trash, how much, GB, MB, check the files, damaged files
---

Every person has **one space for the whole of SavOffice**: the files of SavDrive (the trash too) and what you keep in
every other app, documents, presentations, pictures… At the start it is 500 MB, unless the administrators chose another
amount.

## Where you see it

- **In the side menu**, under the places: the **Space** bar with *X of Y used* and, under it, how much each app takes,
  largest first. On phones the bar is at the top of the page.
- **In [[menu:Settings > Space]]**: the same bar, with the trash and the check of the files.
- **In the details of My drive** ([[details]]): the **Space** row.

![The space in the side menu](shot:savdrive/d1.jpg "Under the places, the space bar and how much each app takes")

SavPhotos, SavPdfs, SavConverter and SavCompresser keep their files in SavDrive, in their folder of My drive: they show indented under SavDrive and
are **already counted** there.

If your account has no limit, you only see *X used · unlimited*.

### When it is running out

The bar turns yellow when little is left (5%, or less than 50 MB) and it says *Your space is almost full.* When it is red
the space is over: *Your space is full: free some (here or in the other apps of SavOffice) to save more.* A file that does
not fit stops with **Not enough space: … left**.

## Free some space

1. Find the largest files: in [[sort]] choose **Size** ([Cards or list, and the order of files](help:savdrive/view-sort)).
2. Delete what you do not need with [[to-trash]].
3. Open the **Trash** and press [[empty-trash]]: emptying the trash gives the space back at once. While a file is in the
   trash, it still counts ([The trash](help:savdrive/trash)).
4. Look at the other apps that take a lot too (the list under the bar): what you delete there frees the same space.

> [!note]
> What you add to a folder somebody shares with you belongs to its owner and counts in **their** space, not yours. The
> **Vault** uses your space, but can keep only part of it ([The Vault: files only you can open](help:savdrive/vault)).

Need more? Ask an administrator: they can give your account more space.

## Check the files

In [[menu:Settings > Space > Check the files]] SavDrive looks at every file of your drive, the trash too, and tells you
which ones are missing or damaged on the server. Nothing is changed or deleted.

1. Press **Check**.
2. Choose **How**:
   - **Quick**: every file is there, has its size and begins as a file of its kind. Seconds or a few minutes.
   - **Thorough**: also reads every file whole and compares its fingerprint with the one of the last thorough check. The
     first time it only takes the fingerprints; with many files it takes long: keep the page open.
3. Press **Start the check**: you see how many files it checked and how long is left.
4. At the end it says **No problems found**, or lists the files with problems.

For each file with a problem you can press **Replace with a copy from this device** (the file keeps its name, folder,
links and people) or move it to the trash. Under the row of the settings it stays written when you last checked and what
was found.

## Good to know

- The hidden files that the Finder of a Mac writes on SavDrive (`.DS_Store`, `._name`) do not count in your space
  ([SavDrive in Finder, File Explorer and Linux](help:savdrive/webdav)).
- A copy ([[duplicate]]) takes as much space as the original.
