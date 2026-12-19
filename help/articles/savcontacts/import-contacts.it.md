---
title: Importare i contatti
summary: Portare in SavContacts i contatti del telefono, di Google o di Outlook con un file vCard o CSV.
category: files
order: 10
keywords: importare, vcard, vcf, csv, google contatti, outlook, savcon, trasferire, spostare la rubrica
---

## I file che SavContacts legge

| File | Da dove arriva |
|---|---|
| vCard (.vcf) | telefoni Android e iPhone, Mac, Google, Outlook, Thunderbird: versioni 2.1, 3.0 e 4.0, uno o molti contatti in un file |
| CSV di Google Contatti | l’esportazione di Google (le colonne vecchie e nuove) |
| CSV di Outlook | l’esportazione di Outlook, con le colonne in inglese o in italiano |
| .savcon | il formato di SavContacts, con gruppi e foto |

Il file può essere grande al massimo 8 MB.

## Importare un file

1. Esporta i contatti dal programma di prima (vedi sotto).
2. In SavContacts premi [[new]] e scegli **Importa un file**.
3. Scegli il file.

![Il menu Nuovo](img:savcontacts/new-menu "Il menu Nuovo, con Importa un file")

In basso compare quanti contatti sono stati **aggiunti** e quanti **aggiornati**; quelli senza nome né recapiti vengono **lasciati fuori**.

Puoi anche:

- trascinare il file sulla pagina di SavContacts;
- usare [[more]] in **Contatti**, il clic destro sull’elenco o [[menu:Impostazioni > I tuoi dati > Importa un file]];
- con SavContacts [installato](help:savoffice/install-app) sul computer, aprire un file .vcf o .savcon con SavContacts;
- aprire un file .savcon da SavDrive.

## Cosa succede ai contatti

- Le **categorie** dei contatti diventano gruppi di SavContacts (creati se mancano).
- Un contatto con lo stesso identificativo di uno che hai già (per esempio esportato da SavContacts e importato di nuovo) **aggiorna** quello, senza creare una copia.
- Nel CSV di Google, i contatti con la stella diventano preferiti.
- I campi che SavContacts non mostra (anniversari, profili social, persone collegate…) vengono tenuti e riscritti quando esporti in vCard o .savcon.

Dopo un’importazione conviene passare da [[icon:merge|Duplicati]]: vedi [Trovare e unire i doppioni](help:savcontacts/duplicates).

## Esportare dal programma di prima

- **Google Contatti**: scegli **Esporta** e il formato **CSV di Google** o **vCard**.
- **Outlook**: esporta i contatti come file CSV.
- **Telefono**: l’app Contatti di solito ha una voce per esportare o condividere i contatti come file .vcf.

> [!tip]
> Vuoi che il telefono e SavContacts restino sempre uguali, invece di copiare un file una volta? Usa la sincronizzazione: [Sincronizzare i contatti con telefono e computer](help:savcontacts/sync-setup).

Se il file non viene letto, vedi [Problemi e domande](help:savcontacts/troubleshooting).
