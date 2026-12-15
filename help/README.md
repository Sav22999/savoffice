# SavOffice help: how the guides are written

The manual of SavOffice lives at `/help/`: one section per app, every article in Italian and English, a search
across all of them, a rating at the foot of each article, and an admin area (the Help section of the admin portal, `/admin/help/`) where the
administrators of the suite edit articles, add new ones, upload screenshots and read the comments.

The articles in this folder are the base. What an administrator changes is kept in the database (the tables `help_*` of
the accounts database) and wins over the file with the same app, slug and language; "Restore the original" in the admin
area drops the change and the file shows again. A new version of a file reaches the site at once unless it was changed
by an administrator.

## Where

    help/articles/<app>/<slug>.it.md
    help/articles/<app>/<slug>.en.md
    help/articles/<app>/_shots.md     the screenshots the articles of the app ask for (see Pictures)
    help/img/<app>/<name>.(png|jpg)    screenshots taken for the guides

`<app>` is the folder of the app (`savdocuments`, `savdrive`…) or `savoffice` for what every app shares (the account,
the apps grid, installing, SavOffice for the computer, settings in common…). `<slug>`: lowercase words with hyphens, the
same in both languages, never changed once published (it is the address).

## The head of an article

    ---
    title: Formattare il testo
    summary: Grassetto, corsivo, colori, dimensioni e stili dei paragrafi.
    category: create
    order: 20
    keywords: grassetto, corsivo, sottolineato, font, colore
    ---

- `title`: short, says the task ("Formattare il testo", "Share a document").
- `summary`: one sentence, shown in lists and in search results.
- `category`, in this order on the page of the app:
  `start` Primi passi · `interface` L'interfaccia · `create` Creare e modificare · `features` Altre funzioni ·
  `organise` Organizzare · `share` Condividere e collaborare · `files` Importare, esportare e stampare ·
  `customise` Personalizzazione · `devices` Offline, telefono e computer · `account` Account, dati e privacy ·
  `problems` Problemi e domande
- `order`: position inside the category (10, 20, 30…).
- `keywords`: other words people may search with (synonyms, the names other programs use: "Word", "foglio Excel").

## The body

Markdown, with a few additions:

| Write | Shows |
|---|---|
| `## Heading`, `### Sub-heading` | headings (the `##` ones make the "On this page" list) |
| `**bold**`, `*italic*`, `` `code` `` | as usual; use **bold** for the words of the app that are not in the icon set |
| `- item`, `1. step` | lists; a numbered list is drawn as steps |
| `[words](https://…)` | a link |
| `[words](help:savdocuments/format-text)` | another article (`help:<app>/<slug>`) |
| `[words](app:savdocuments)` or `(app:savdocuments#/settings)` | opens the app (at that place) |
| `> [!tip]` / `> [!note]` / `> [!warning]` on the first line of a quote | a box: tip, note, warning |
| `\| a \| b \|` tables | a table (shortcuts, comparisons); a `\|` inside `[[…]]` or `` `code` `` stays in its cell, and `\\\|` writes a `\|` in the text |
| `[[bold]]` | the icon and name of a function, as a button of the app: see `registry.php` |
| `[[icon:pencil]]` | only the icon (any name of `icons.json`) |
| `[[icon:pencil\|Rename the page]]` | icon with other words, for what the icon set does not have |
| `[[key:Mod+B]]` | keys; `Mod` is Ctrl on Windows and Linux and ⌘ on the Mac (both are shown); also `Shift`, `Alt`, `Enter`, `Esc`, `Tab`, `Space`, `Up`, `Down`, `Left`, `Right`, `Delete`, `Backspace` |
| `[[menu:Settings > Look > Theme]]` | a path through menus or tabs |
| `[[bar:undo,redo,\|,bold,*italic,underline]]` | a small drawing of a toolbar with those buttons; `*` marks the one to press, `\|` a separator; `icon:name` for others |
| `![What it shows](shot:savdocuments/d1.jpg "Caption")` | a screenshot from the page of the app (`assets/projects/<app>/`: `1.jpg` `2.jpg` phone, `t1.jpg` `t2.jpg` tablet, `d1.jpg` `d2.jpg` computer) |
| `![What it shows](img:savdocuments/share-dialog "Caption")` | a screenshot taken for the guides (`img/<app>/<name>.it.webp` and `<name>.en.webp`, one per language; or `<name>.png`/`.jpg`/`.webp` for both, or uploaded in the admin area with that name) |

## The icon set

`registry.php` is the one list of functions → icon and name, the same as in the apps (Delete is always `trash`, Delete
forever `trash-2`, Make a copy `copy-plus`, Undo `undo-2`, Rename `pencil`, Move `folder-input`…). Write `[[delete]]`,
never an icon chosen by hand, for a function that is in the list. `icons.json` holds the drawings of every app; after
an app gets new icons, run `php help/tools/icons.php`.

## Pictures

Real screenshots make a guide easier to follow. Use the screenshots of the app's page (`shot:`) where they show what the
article explains. For a screen they do not show, write `![…](img:<app>/<name> "…")` and add the name to
`articles/<app>/_shots.md`, one line each: `- name: what to show, and how to reach it in the app`. Until a picture with
that name exists, the public page leaves it out and the admin area lists it as missing, ready to upload.

Each picture is taken twice, with the app in Italian and in English: `img/<app>/<name>.it.webp` and
`img/<app>/<name>.en.webp`. The page of each language uses its own (`help_image_url` tries `<name>.<lang>` first, then
`<name>` alone), so a picture made once for both languages still works. The demo data in them is made up (example.test
addresses, invented names, pictures drawn on purpose): never a real account, person or file.

## Writing

- Say what to do and where, in the words the app uses (its `assets/i18n.js`): never a feature the app does not have.
- Italian with *tu*, short sentences; English plain, British spelling (colour, customise), as in the apps.
- One task per article; link the others instead of repeating them.
- Phones: say what changes there (the bar at the bottom, a long press instead of the right click, the sheets).

Check the articles with `php help/tools/check.php [app]`: it lists missing fields, unknown icons, broken links
and articles missing in one language.
