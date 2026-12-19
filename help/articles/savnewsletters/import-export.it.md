---
title: Importare ed esportare
summary: Importa gli iscritti da un file CSV, scarica la lista degli iscritti, e salva o apri una newsletter come file .savnew.
category: files
order: 10
keywords: importare, esportare, csv, excel, iscritti, lista, mailchimp, backup, savnew, file, scaricare, aprire
---

In SavNewsletters viaggiano in un file due cose: **gli iscritti** di un gruppo (CSV) e **una newsletter** (.savnew).

## Importare gli iscritti da un CSV

Se hai già una lista, per esempio esportata da un altro servizio di newsletter, puoi portarla nel gruppo. Lo fanno gli
**amministratori** del gruppo.

1. Apri il gruppo e la scheda [[icon:users|Iscritti]].
2. Premi [[icon:file-up|Importa CSV]].
3. Trascina il file nella finestra, oppure scegli un file CSV. Sotto vedi quanti indirizzi ha trovato e i primi tre.
4. Se il gruppo ha più lingue, scegli **Lingua se il file non la indica**: le righe con una lingua del gruppo mantengono
   la propria.
5. Spunta **Queste persone hanno accettato di ricevere questa newsletter**.
6. Premi **Importa**.

![La finestra Importa iscritti](img:savnewsletters/import-dialog "Importa iscritti: il file, la lingua e la conferma del consenso")

Alla fine leggi quanti sono **nuovi**, **confermati** (iscrizioni in attesa che ora valgono), **già iscritti**,
**disiscritti, saltati** e **non validi**.

### Com’è fatto il file

- Un indirizzo per riga. Le colonne possono essere separate da virgola, punto e virgola o tabulazione.
- Con un’intestazione si usa la colonna **email**, e **lang** (`it`, `en`…) se c’è. Senza intestazione, da ogni riga si
  prende la cella con la chiocciola.
- Al massimo 5.000 indirizzi alla volta: per una lista più lunga dividi il file.

```
email,lang
anna@example.com,it
ben@example.com,en
```

> [!warning]
> Gli indirizzi importati **non** ricevono l’email di conferma: spuntando la casella dichiari che quelle persone hanno
> accettato. Non importare mai indirizzi comprati o raccolti senza consenso. Chi si è disiscritto non viene riaggiunto.

## Esportare gli iscritti

Nella scheda [[icon:users|Iscritti]] un amministratore preme [[icon:download|Esporta CSV]]: scarica gli iscritti attivi
in un file come `indirizzo-del-gruppo-subscribers-2026-12-12.csv`, con le colonne:

| Colonna | Cosa contiene |
|---|---|
| `email` | l’indirizzo |
| `lang` | la lingua scelta |
| `browser_lang`, `browser` | la lingua e il nome del browser al momento dell’iscrizione |
| `source` | da dove è arrivato (pagina, widget, importazione…) |
| `subscribed_at_utc`, `confirmed_at_utc` | quando si è iscritto e quando ha confermato, in ora UTC |
| `terms_rev` | la versione delle condizioni accettate |

Il file si apre in SavSpreadsheets o in un altro foglio di calcolo. Vedi [Gli iscritti](help:savnewsletters/subscribers).

## Salvare una newsletter come file

Un file `.savnew` contiene una newsletter intera, con le sue immagini: per tenerla sul dispositivo, mandarla a qualcuno o
aprirla in un altro gruppo. Non contiene niente del gruppo, dei suoi iscritti né dell’invio.

- Nell’editor: [[more]] › **Scarica (.savnew)**.
- Nell’elenco delle newsletter: [[more]] della newsletter › **Scarica (.savnew)**.

## Aprire un file .savnew

Un `.savnew` diventa una **nuova bozza**, con le sue immagini caricate nel gruppo.

1. Nella home premi [[open-file]], oppure, in un gruppo, [[more]] nella barra sopra il nome, poi [[open-file]]. Puoi anche trascinare il file dal dispositivo e rilasciarlo in qualsiasi punto della home.
2. Scegli il file.
3. Se l’hai aperto dalla home e puoi scrivere in più gruppi, scegli in quale.
4. Si apre l’editor: *File aperto: ecco la nuova bozza.*

Con l’app installata puoi aprire un `.savnew` anche dai file del dispositivo, o da SavDrive. Per aprirlo serve un gruppo
in cui puoi scrivere newsletter ([Membri e ruoli](help:savnewsletters/members-and-roles)).

> [!tip]
> Per riusare spesso la stessa struttura, invece di un file salva la newsletter come modello del gruppo:
> [I modelli](help:savnewsletters/templates).
