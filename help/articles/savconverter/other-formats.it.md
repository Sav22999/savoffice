---
title: Sottotitoli, contatti, calendari, disegni e attività
summary: SRT, WebVTT, ASS e SBV; vCard, iCalendar e i CSV di Google e Outlook; le lavagne, i diagrammi, i quaderni e le liste di SavOffice in immagini, PDF e testo.
category: create
order: 80
keywords: sottotitoli, srt, vtt, webvtt, ass, ssa, sbv, youtube, vcard, vcf, contatti, csv google, outlook, ics, icalendar, calendario, lavagna, diagramma, draw.io, quaderno, attività, checklist
---

Oltre a documenti, immagini e video, SavConverter converte i file più piccoli che passano da un’app all’altra.

![Sottotitoli, contatti e un calendario](img:savconverter/other-list "Un SRT diventato WebVTT, una vCard e un iCalendar diventati CSV, ognuno con i suoi pulsanti")

## Sottotitoli

SRT (SubRip), WebVTT, ASS/SSA (Advanced SubStation) e SBV (YouTube) diventano l’uno l’altro, con i loro tempi. In TXT restano **Solo le parole, riga dopo riga**, per esempio per leggere i dialoghi.

I sottotitoli dentro un video si prendono convertendo il video: vedi [Video e audio](help:savconverter/videos-audio#i-sottotitoli-di-un-video).

## Contatti

vCard (`.vcf`) e i file di SavContacts (`.savcon`) diventano vCard, CSV o `.savcon`, letti e scritti come fa SavContacts.

- In CSV, **CSV per** sceglie le colonne di **Google** o di **Outlook**, l’app che aprirà il file.
- Da `.savcon` a vCard, **Versione vCard** sceglie **vCard 3.0** (si apre ovunque) o **vCard 4.0**.
- Un CSV esportato da Google o da Outlook diventa vCard o `.savcon`: nel suo menu c’è il gruppo **Contatti**, accanto ai fogli di calcolo.

Un file senza contatti dice **In questo file non c’è nessun contatto.**

## Calendari

iCalendar (`.ics`) e i file di SavCalendar (`.savcal`) diventano iCalendar, CSV o `.savcal`, come fa SavCalendar. Un CSV di eventi, come lo esportano Google o Outlook, diventa iCalendar o `.savcal` (gruppo **Calendari** nel suo menu). Un file senza eventi dice **In questo file non c’è nessun evento.**

## Disegni e appunti

| Il file | Diventa |
|---|---|
| Una lavagna di SavWhiteboard (`.savwhi`) | PNG, JPG, WebP o SVG (**Ciò che è disegnato, come immagine**); PDF (**Una pagina grande quanto il disegno**); un diagramma `.savdia` (**Forme e frecce diventano un diagramma**) |
| Un diagramma di SavDiagrams (`.savdia`) | PNG, JPG, WebP, SVG o PDF |
| Un file draw.io (`.drawio`) | un diagramma `.savdia`, oppure PNG, JPG, WebP, SVG o PDF |
| Un quaderno di SavNotebooks (`.savnot`) | PDF (**Ogni foglio una pagina, così com’è disegnato**); PNG, JPG o WebP (**Ogni foglio come immagine**) |

Una lavagna vuota dice **In questo file non c’è niente di disegnato.**; una lavagna senza forme, testi o frecce non diventa un diagramma.

## Attività

- Una lista di SavTasks (`.savtas`) diventa CSV, oppure Markdown o TXT: **Una checklist con le date e le sottoattività**.
- Un TXT o un Markdown diventa una lista `.savtas`: **Ogni riga un’attività (anche una checklist Markdown)**.

Un file senza attività dice **In questo file non c’è nessuna attività.**

## Aprire il risultato

**Apri in…** apre il risultato nella sua app: SavContacts, SavCalendar, SavWhiteboard, SavDiagrams, SavNotebooks o SavTasks ([SavConverter e le altre app](help:savconverter/other-apps)).
