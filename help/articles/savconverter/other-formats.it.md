---
title: Lavagne, diagrammi, quaderni e attività
summary: Le lavagne di SavWhiteboard, i diagrammi di SavDiagrams e draw.io e i quaderni di SavNotebooks in immagini, SVG e PDF; le liste di SavTasks in CSV e testo, e righe di testo in una lista.
category: create
order: 80
keywords: lavagna, savwhiteboard, diagramma, savdiagrams, draw.io, drawio, quaderno, savnotebooks, appunti, attività, savtasks, checklist, lista, svg, png da lavagna, diagramma in pdf
---

Oltre a documenti, immagini e video, SavConverter converte i file delle app di SavOffice che disegnano e organizzano. Li legge e li disegna con i moduli di quelle app, così il risultato è come lo farebbero loro.

## Lavagne, diagrammi e quaderni

| Il file | Diventa |
|---|---|
| Una lavagna di SavWhiteboard (`.savwhi`) | PNG, JPG, WebP o SVG (**Ciò che è disegnato, come immagine**); PDF (**Una pagina grande quanto il disegno**); un diagramma `.savdia` (**Forme e frecce diventano un diagramma**) |
| Un diagramma di SavDiagrams (`.savdia`) | PNG, JPG, WebP, SVG o PDF |
| Un file draw.io (`.drawio`) | un diagramma `.savdia`, oppure PNG, JPG, WebP, SVG o PDF |
| Un quaderno di SavNotebooks (`.savnot`) | PDF (**Ogni foglio una pagina, così com’è disegnato**); PNG, JPG o WebP (**Ogni foglio come immagine**), più fogli in uno ZIP |

All’inizio una lavagna e un diagramma diventano PNG, un file draw.io diventa `.savdia`, un quaderno PDF.

Nelle [[options]]:

- lavagne e diagrammi in PNG, JPG o WebP: **Qualità dell’immagine** (per JPG e WebP) e **Lato più lungo dell’immagine**;
- quaderni in immagini: **Dimensione delle immagini**, il lato più lungo di ogni foglio, e **Qualità dell’immagine**.

SVG resta un disegno vettoriale: si ingrandisce senza perdere nitidezza. Una lavagna vuota dice **In questo file non c’è niente di disegnato.**; una lavagna senza forme, testi o frecce non diventa un diagramma: **Su questa lavagna non ci sono forme, testi o frecce da trasformare in diagramma.**

Il contrario, un PDF in un quaderno o in una lavagna, è in [Convertire un PDF](help:savconverter/convert-pdf).

## Attività

- Una lista di SavTasks (`.savtas`) diventa CSV (all’inizio), oppure Markdown o TXT: **Una checklist con le date e le sottoattività**.
- Un TXT o un Markdown diventa una lista `.savtas` (gruppo **Altre app di SavOffice**): **Ogni riga un’attività (anche una checklist Markdown)**. Una riga con `[x]` è già fatta; una riga rientrata sotto un’altra diventa una sua sottoattività; un titolo `#` in cima dà il nome alla lista.

Un file senza attività dice **In questo file non c’è nessuna attività.** Una lista può arrivare a 6 MB.

## Aprire il risultato

**Apri in…** apre il risultato nella sua app: SavWhiteboard, SavDiagrams, SavNotebooks o SavTasks ([SavConverter e le altre app](help:savconverter/other-apps)).

## Gli altri file piccoli

- [Convertire i sottotitoli](help:savconverter/subtitles): SRT, WebVTT, ASS e SBV.
- [Contatti e calendari](help:savconverter/contacts-calendars): vCard, iCalendar, i CSV di Google e Outlook, SavContacts e SavCalendar.
- [Spartiti: SavScores e MusicXML](help:savconverter/scores): in PDF, MIDI e immagini.
