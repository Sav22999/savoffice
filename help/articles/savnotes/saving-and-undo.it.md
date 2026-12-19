---
title: Salvataggio e annullare
summary: Come SavNotebooks salva da solo, cosa dice lo stato accanto al titolo, cosa succede senza rete e come annullare.
category: features
order: 20
keywords: salvare, salvataggio automatico, annullare, ripetire, cronologia, senza connessione, offline, errore
---

## Si salva da solo

Non c’è un pulsante per salvare: circa un secondo dopo l’ultima modifica, SavNotebooks manda al tuo account solo ciò che è cambiato. Accanto al titolo leggi lo stato:

| Stato | Cosa vuol dire |
|---|---|
| [[icon:cloud-check]] **Salvato** | Tutto è nel tuo account |
| [[icon:cloud-upload]] **Salvataggio…** | Le modifiche stanno partendo |
| [[icon:cloud-off]] **Senza connessione: verrà salvato quando torna** | Manca la rete: le modifiche aspettano |
| [[icon:cloud-off]] **Non salvato: riprovo** | Il server non ha risposto: SavNotebooks riprova da solo |

[[key:Mod+S]] manda subito le modifiche, senza aspettare.

![Lo stato e Annulla](img:savnotes/save-status "La barra del titolo: Salvato accanto al titolo, Annulla e Ripeti a destra")

## Senza rete

Se la rete manca mentre scrivi, le modifiche restano **in questo browser**, anche se chiudi la pagina. Quando riapri il quaderno con la rete, compare **Le modifiche fatte senza rete vengono salvate ora** e partono da sole. Vedi anche [Usare SavOffice offline](help:savoffice/offline).

## Lo stesso quaderno in due finestre

Se il quaderno è stato cambiato in un’altra finestra o su un altro dispositivo, SavNotebooks lo rilegge e ti avvisa: **Il quaderno è stato modificato in un’altra finestra: è stato aggiornato.**

## Annullare e ripetere

- [[undo]] ([[key:Mod+Z]]) e [[redo]] ([[key:Mod+Shift+Z]] o [[key:Mod+Y]]) sono in alto nella barra del titolo.
- **A mano** puoi annullare fino a **300 passi**: ogni tratto, forma, spostamento o cambio di colore; una passata della gomma conta come un passo solo.
- **A tastiera** l’annullamento è quello del browser e riguarda il testo.

Nella home, le azioni sui quaderni (cestino, rinomina, copia, preferiti, tag) si annullano con **Annulla** nel messaggio, con [[key:Mod+Z]] o con [[icon:history|Azioni recenti]]: vedi [Annullare le azioni recenti](help:savoffice/undo-recent).

> [!note]
> Come ospite niente viene salvato: vedi [Usare SavNotebooks senza account](help:savnotes/guest-mode).
