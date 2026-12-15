---
title: I browser e cosa sanno fare
summary: Perché un formato è in grigio con «non in questo browser», cosa serve a ogni tipo di conversione e quale browser usare.
category: devices
order: 20
keywords: browser, non in questo browser, in grigio, chrome, edge, firefox, safari, compatibilità, webassembly, avif, webp animato, aggiornare
---

SavConverter converte tutto nel browser, quindi ciò che può fare dipende dal browser che usi. All’apertura controlla cosa sa fare questo browser, e lo dice **prima** di partire: una conversione impossibile non parte mai.

![Non in questo browser](img:savconverter/not-in-browser "Il menu dei formati con un formato in grigio e non in questo browser")

## Come lo vedi

- Nel menu dei formati, quello che questo browser non sa fare è in grigio, con **non in questo browser**.
- Sotto il file una riga dice il motivo e cosa fare.
- Nella pagina vuota, la scheda di un tipo di file che questo browser non sa leggere ha un avviso.
- Un file che qui non si può convertire in nessun formato resta nell’elenco con **Non in questo browser**; se tutti i file aggiunti sono così, compare **Questi file non si possono convertire in questo browser**.
- Se premi [[convert]] con qualcuno di questi file, la finestra **Non in questo browser** li elenca: **Queste conversioni non funzionano in questo browser, quindi non partiranno:**. **Converti gli altri** fa partire il resto.

## Cosa serve a ogni conversione

| Per | Se manca leggi | Cosa fare |
|---|---|---|
| video e audio, GIF e TIFF | **Questo browser non può avviare il motore di video e audio…** | una versione recente di Chrome, Edge, Firefox o Safari |
| il testo di scansioni e foto (OCR) | **Questo browser non può avviare il riconoscimento del testo (OCR)…** | una versione recente di Chrome, Edge, Firefox o Safari |
| le foto HEIC | **Questo browser non può avviare il decodificatore delle foto HEIC…** | una versione recente di Chrome, Edge, Firefox o Safari |
| DOCX, XLSX, PPTX, ePub, OpenDocument e file di SavOffice | **Questo browser è troppo vecchio per aprire o creare file…** | aggiorna il browser |
| i PDF | **Questo browser è troppo vecchio per leggere i PDF qui…** | Chrome o Edge 119, Firefox 121, Safari 17.4 o successivi |
| i WebP animati | **Questo browser non sa leggere i fotogrammi di un WebP animato…** | una versione recente di Chrome o Edge |
| leggere AVIF | **Questo browser non sa leggere le immagini AVIF…** | una versione recente di Chrome, Edge, Firefox o Safari |
| scrivere AVIF o WebP | **Questo browser non sa scrivere immagini AVIF: scegli un altro formato.** (o WebP) | un altro formato, o un altro browser |

> [!note]
> I browser che non scrivono WebP da soli, come Safari, lo fanno scrivere al motore di video e audio: la prima volta si scarica (32 MB).

## Se il motore non parte

Il motore di video e audio e quello dell’OCR usano WebAssembly. Alcune estensioni o impostazioni di sicurezza del browser lo bloccano: allora compare **Il motore non si è potuto avviare in questo browser.** Prova in una finestra senza estensioni o in un altro browser.

## Quale browser usare

Una versione aggiornata di Chrome, Edge, Firefox o Safari fa quasi tutto. Per le conversioni più pesanti, come i video lunghi, un computer è più veloce di un telefono. Sul computer c’è anche [SavOffice per il computer](help:savoffice/desktop-app).
