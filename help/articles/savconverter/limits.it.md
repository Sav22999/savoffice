---
title: Limiti e cose che non fa
summary: Quanti file entrano nell’elenco, quanto possono essere grandi, quanto tiene la cronologia, le lingue dell’OCR e le conversioni che SavConverter non fa.
category: problems
order: 20
keywords: limiti, massimo, dimensione massima, troppo grande, quanti file, 300 file, 500, lingue ocr, non converte, formato non supportato, sola lettura
---

SavConverter converte nel browser, quindi alcuni limiti dipendono dal dispositivo (lo spazio libero, la memoria) e altri sono fissi. Qui trovi tutti quelli fissi.

## Quanti file

| Cosa | Limite |
|---|---|
| File nell’elenco di [[convert]] | 300 alla volta: oltre leggi **L’elenco contiene al massimo 300 file** |
| File mandati da SavDrive o da SavPhotos con [[convert-savconverter]] | 100 alla volta |
| Immagini prese da un video | 500 per video ([Prendere le immagini da un video](help:savconverter/video-frames)) |
| Immagini in uno ZIP o in un CBZ | 5000 |
| Conversioni nella [cronologia](help:savconverter/history) | le ultime 500; in **Recenti** le ultime 30 |

## Quanto grande

Video e audio non hanno un limite fisso: il risultato si scrive sul disco, e serve spazio libero quanto il video, più o meno ([Video e audio](help:savconverter/videos-audio#tempi-e-file-grandi)). Gli altri file:

| File | Fino a |
|---|---|
| Sottotitoli, contatti, calendari | 20 MB |
| JSON | 60 MB |
| Liste di SavTasks, e un TXT o un Markdown che diventa una lista | 6 MB |
| ZIP e CBZ di immagini | 1 GB |

Oltre leggi **Questo file è troppo grande per essere convertito qui.** Documenti, PDF, presentazioni e immagini si fermano dove si ferma la memoria del browser: con un file molto grande, un computer va meglio di un telefono.

> [!note]
> In un browser che non può scrivere sul disco, come una finestra privata, il risultato di un video deve stare nella memoria: se non ci sta leggi **Il risultato è troppo grande per la memoria di questo browser…** Nell’app per Android meno recente i risultati si salvano sul telefono fino a 250 MB.

## Cosa non fa

- **Un file non diventa il suo stesso formato**: un MP4 non diventa MP4, un JPG non diventa JPG. L’eccezione è il **PDF con testo ricercabile**. Per rendere un file più leggero nello stesso formato c’è [SavCompresser](help:savcompresser/getting-started).
- **Alcuni formati si leggono soltanto**: RTF, FB2, PPT, HEIC, draw.io; i video 3GP, MPEG-TS e OGV; gli audio AMR, WebM audio e CAF. Possono diventare altro, ma niente diventa loro.
- **Un documento non diventa una presentazione**: l’impaginazione andrebbe persa. Un PDF sì, una pagina per diapositiva ([Convertire un PDF](help:savconverter/convert-pdf)).
- **L’OCR legge italiano e inglese**, il testo stampato meglio della scrittura a mano ([Scansioni e foto](help:savconverter/scans-ocr)).
- **Un PDF protetto da password** non si converte: prima togli la password in SavPdfs.
- **I sottotitoli che sono immagini**, come quelli dei DVD, non diventano testo ([Convertire i sottotitoli](help:savconverter/subtitles)).
- **Non modifica i file**: non taglia un video, non ritocca una foto, non cambia il testo. Per quello ci sono le app di SavOffice, come SavPhotos, SavPdfs e SavDocuments.
- **Le conversioni vanno una alla volta**, nell’ordine dell’elenco, e solo finché la pagina è aperta.

Cosa sa fare il tuo browser è in [I browser e cosa sanno fare](help:savconverter/browsers).
