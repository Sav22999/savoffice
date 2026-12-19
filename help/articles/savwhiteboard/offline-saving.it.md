---
title: Salvataggio e lavoro offline
summary: Come si salva da sola una lavagna, cosa dice lo stato accanto al titolo e cosa succede se la connessione cade.
category: devices
order: 20
keywords: salvare, salvataggio automatico, offline, senza connessione, non salvato, connessione, sincronizzare
---

Una lavagna si salva da sola, circa un secondo dopo ogni modifica. Non c’è un pulsante per salvare; [[key:Mod+S]] salva subito, se vuoi.

## Lo stato accanto al titolo

| Stato | Cosa vuol dire |
|---|---|
| [[synced]] | Tutto è salvato nel tuo account |
| [[icon:cloud-upload|Salvataggio…]] | Le ultime modifiche stanno partendo |
| [[icon:cloud-off|Non salvato: riprovo]] | Il server non ha risposto: l’app riprova da sola |
| [[icon:cloud-off|Senza connessione: verrà salvata quando torna]] | Sei offline |

Sui telefoni compare solo l’icona.

![Una lavagna senza connessione](img:savwhiteboard/offline-state "Accanto al titolo, lo stato di una lavagna cambiata senza connessione")

## Senza connessione

Se la rete cade mentre disegni, continua pure: le modifiche restano in questo browser, anche se chiudi la pagina. Quando la connessione torna e riapri la lavagna, compare **Le modifiche fatte senza rete vengono salvate ora.**

Se intanto qualcun altro (o tu da un altro dispositivo) ha cambiato la lavagna, vengono inviate solo le cose cambiate qui: quello che hanno fatto gli altri resta.

Vedi anche [Lavorare offline](help:savoffice/offline).

## Due finestre sulla stessa lavagna

Se la lavagna cambia in un’altra finestra o su un altro dispositivo, si aggiorna da sola. A volte compare **La lavagna è stata modificata in un’altra finestra: è stata aggiornata.**

> [!warning]
> Prima di chiudere la pagina con lo stato **Senza connessione**, aspetta se puoi che torni [[synced]]. Le modifiche restano solo in questo browser finché non partono.
