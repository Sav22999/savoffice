---
title: Import and export your podcasts (OPML)
summary: Bring your podcasts from another app with an OPML file, or take them with you.
category: files
order: 10
keywords: opml, import, export, move, subscriptions, apple podcasts, pocket casts, antennapod, spotify
---

**OPML** is the file every podcast app can read and write: it holds the list of the podcasts you follow, with the addresses of their feeds. With it you move from one app to another without starting again.

## Import from another app

1. In your old podcast app, export your subscriptions as an OPML file (often called “Export OPML” or “Export subscriptions”).
2. In SavPodcasts press [[icon:file-up|Import OPML]]: you find it in the [[more]] menu of the **Library** and in [[menu:Settings > Your data]].
3. Choose the file (`.opml` or `.xml`). You can also drag the file from your device and drop it anywhere on the page.

A message says how many podcasts were added (“… podcasts added: their episodes are arriving”). The podcasts appear at once under **Following**; their episodes reach the home over a few moments, while SavPodcasts reads the feeds.

![After the import](img:savpodcasts/opml-imported "The Library after an OPML file: the podcasts added and the message")

If you already follow every podcast of the file, the message is “You already follow every podcast of the file”.

## Export

1. Press [[icon:download|Export OPML]] in the [[more]] menu of the **Library** or in [[menu:Settings > Your data]].
2. The file `savpodcasts.opml` downloads, with every podcast you follow.

Open it in any other podcast app to follow the same podcasts.

> [!note]
> The OPML holds only the podcasts you follow. To also get where you stopped, the favourite episodes, the queue and the history, use **Download my data**: see [Your data in SavPodcasts](help:savpodcasts/your-data).

## If the import fails

If you see “This file has no podcasts in it (an OPML file is needed)”, the file you chose is not an OPML or holds no feeds: export it again from the old app.
