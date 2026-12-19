---
title: Verificare i contatti
summary: I tre livelli di un contatto, come verificarlo di persona con il codice QR o l’impronta della chiave, e cosa fare quando la sua chiave cambia.
category: account
order: 20
keywords: verificare, verifica, verificato, impronta, impronta della chiave, fingerprint, codice QR, chiave cambiata, livelli, puntini, sicurezza, uomo nel mezzo
---

Ogni ID SavChats ha una **chiave**: i messaggi per quella persona vengono cifrati con la sua chiave, e solo lei può aprirli. Verificare un contatto vuol dire controllare che la chiave che conosci sia davvero la sua, e che nessuno stia in mezzo.

## I tre livelli

Accanto a ogni contatto, nella pagina **Contatti** e sotto il nome di una chat, tre puntini dicono quanto sei sicuro:

| Puntini | Livello | Cosa vuol dire |
|---|---|---|
| uno | **Non verificato: conosciuto da un messaggio** | ti ha scritto lui, e non l’hai ancora aggiunto |
| due | **Aggiunto dal suo ID** | l’hai aggiunto dal suo ID o dal suo link: la chiave arriva dal server |
| tre | **Verificato di persona** | avete confrontato le chiavi: è sicuramente la sua |

I contatti verificati di persona hanno anche [[icon:badge-check|Verificato di persona]] accanto al nome nell’elenco delle chat.

## Verificare di persona

Fatelo quando siete insieme, o al telefono per l’impronta.

1. Apri il contatto (o la chat, pannello **Dettagli**) e premi **Verifica**.
2. Scegli un modo:
   - premi **Inquadra il suo codice QR** e inquadra il codice della sua finestra **Il mio ID**: se la chiave corrisponde, il contatto passa subito a **Verificato di persona**. Con **Mostra il mio** apri il tuo codice, così può verificare anche te;
   - oppure leggete ad alta voce le due impronte: quella con il suo nome (**Impronta di** …) deve essere uguale a quella che vede come sua, e **La tua impronta** a quella che vede per te. Se sono uguali, premi **Sono uguali**.

![Verifica un contatto](img:savchats/verify-contact "La finestra Verifica: le due impronte, Inquadra il suo codice QR, Mostra il mio e Sono uguali")

Se il codice QR è di un’altra persona leggi **Questo codice QR è di qualcun altro.**; se la chiave non corrisponde, **La chiave non corrisponde al codice QR: non fidarti di questo contatto finché non capisci perché.**

> [!tip]
> Aggiungere qualcuno inquadrando il suo codice QR, in [[new]] › **Aggiungi un contatto** › [[scan-qr-code]], lo aggiunge e lo verifica in un colpo solo.

## La tua impronta

La trovi nella finestra **Il mio ID** e in [[menu:Impostazioni > Sicurezza > Impronta della chiave]]: confrontala con quella che vedono i tuoi contatti. Se è uguale, nessuno sta in mezzo.

## Quando una chiave cambia

Una chiave cambia quando l’altra persona ha ricominciato SavChats da capo (per esempio dopo aver reimpostato il Vault), oppure quando qualcuno prova a mettersi al suo posto. Allora:

- nella chat compare la riga **La chiave di … è cambiata**;
- in cima alla chat leggi **La chiave di … è cambiata: un nuovo dispositivo, o qualcun altro. Verificala prima di dire qualcosa di privato.**;
- il contatto torna al primo livello.

![La chiave di un contatto è cambiata](img:savchats/key-changed "L’avviso in cima a una chat: la chiave è cambiata, con Verifica e Va bene")

Chiedi alla persona, con un altro mezzo, se ha davvero ricominciato. Poi premi **Verifica** e confrontate di nuovo le chiavi; **Va bene** toglie l’avviso senza verificare.
