---
title: Extract a ZIP
summary: Extract a ZIP right inside SavDrive, without downloading it and uploading the files again.
category: organise
order: 25
keywords: zip, extract, unzip, decompress, archive, unpack, open zip, folder
---

A ZIP file already in SavDrive can be extracted where it is: no need to download it, unzip it and upload the files again.

Open the [[more]] menu of the ZIP (or right-click it), or open its preview, and choose:

- [[icon:file-archive|Extract here into “Holidays”]]: the files go into a **new folder** next to the ZIP, with its name
  (“Holidays.zip” becomes the folder “Holidays”), even when they are few. If the ZIP holds only a folder with that same
  name, the new folder gets its content directly, with no folder inside a folder. If the name is taken, the new folder
  becomes for example “Holidays (2)”.
- [[icon:folder-output|Extract to…]]: a window opens where you choose **where** (any folder of yours, or My drive) and
  **how**:
  - **In a folder “Holidays”**, as above (the choice at the start);
  - **Straight into the folder chosen**, without a folder more: folders with the same name are joined, and if a file
    with the same name is already there both are kept, the new one with “(2)”. No file is replaced.

## Only some files or folders

In **Extract to…**, under **What**, choose **Only the files and folders I choose**: the list of what is in the ZIP shows
up (folders open with their arrow). Tick what you need: a folder ticked takes everything inside it. Each item arrives as it
is, without the folders it is in inside the ZIP: ticking “Photos/2024/sea.jpg” gives only “sea.jpg”. It works with one
ZIP at a time.

![The Extract window](img:savdrive/extract-to "Extract to…, with Only the files and folders I choose, some items ticked, Where and How")

With more ZIP files chosen together, the bar offers **Extract here, each into a folder of its own** and **Extract to…**:
they are extracted one after the other. The ZIP always stays where it is.

If the ZIP is in a folder shared with you where you cannot add files, **Extract here** puts the files into your **My
drive**.

## The panel

A panel at the bottom right shows how much was extracted and how much is left. There you can:

- **Cancel** one ZIP or all of them: what was already extracted stays;
- at the end, press **Open** to go to the folder.

Keep the page open until it is over: if you close it, the extraction stops and what was already extracted stays.

## Space and limits

- The extracted files take space like any other: if there is not enough for the whole ZIP, it does not start.
- Only **ZIP** files are extracted. TAR, RAR and 7z can be looked at in the preview, but not extracted.
- Files **protected with a password**, compressed in unusual ways, links and damaged files are not extracted: at the end
  the panel says how many and, with **Show which**, their names.
- The files macOS adds to ZIP files by itself (`__MACOSX`, `.DS_Store`) are left out.

See also [Look at files without downloading them](help:savdrive/preview).
