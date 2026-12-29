---
title: Pagina di iscrizione e widget
summary: Il link della pagina di iscrizione, il widget da mettere sul tuo sito, come personalizzarli e cosa vede chi si iscrive.
category: share
order: 20
keywords: iscrizione, pagina di iscrizione, widget, modulo, sito, embed, link, codice QR, doppio opt-in, condizioni
---

Ogni gruppo ha una pagina di iscrizione pronta e un widget, cioè la stessa pagina in forma compatta, da mettere su qualsiasi sito. Funzionano quando l'[indirizzo di uscita](help:savnewsletters/outgoing-address) è configurato: fino ad allora la pagina dice che le iscrizioni non sono aperte.

## Condividere la pagina di iscrizione

1. Apri il gruppo e premi [[share]] nella barra sopra il nome.
2. Sotto **Pagina di iscrizione** premi [[copy-link]], oppure [[icon:external-link|Apri]] per vederla.
3. Condividilo ovunque: email, social, codici QR.

Se il gruppo ha più lingue, aggiungi al link `&lang=` e il codice della lingua (per esempio `&lang=en`) per aprirla in quella lingua.

In fondo alla pagina (non al widget) chi la apre trova **Segnala questo gruppo**, per un gruppo che viola le regole.

![La finestra Condividi](img:savnewsletters/links-widget "Le persone del gruppo, il link della pagina di iscrizione e quello di disiscrizione")

## Mettere il widget sul tuo sito

Gli amministratori trovano il widget in [[menu:Impostazioni > Widget per il tuo sito]], sotto la pagina di iscrizione.

1. Copia il codice con [[copy]]: un `div` e uno `script`.
2. Incollalo nella pagina del tuo sito dove deve comparire il modulo. Si adatta da solo all'altezza del contenuto.
3. Se vuoi, aggiungi al `div`:
   - `data-lang="it"` per la lingua;
   - `data-max-width="480"` per la larghezza massima in pixel;
   - `data-style="compact"` (`card`, `minimal`, `outline`, `bold`, `compact`) per un aspetto diverso da quello delle impostazioni.

Il widget ha l'aspetto dell'**Anteprima dal vivo** della pagina di iscrizione appena sopra. Il modulo vive in un riquadro separato: il tuo sito non vede gli indirizzi che vengono scritti.

## Personalizzare la pagina e il widget

Serve il ruolo di **Amministratore** o di **Proprietario**.

1. Apri [[menu:Impostazioni > Pagina di iscrizione e widget]].
2. Cambia ciò che ti serve. Un campo lasciato vuoto usa il testo predefinito, tradotto nella lingua dell'iscritto.
   - **Titolo**, **Introduzione**, **Pulsante** e **Messaggio dopo la conferma**;
   - **Colore principale**;
   - **Aspetto**: **Scheda**, **Essenziale**, **Contorno**, **Colorato** o **Compatto**;
   - **Logo**: [[icon:file-up|Carica]] un'immagine (PNG, JPEG, WebP o GIF) o eliminala;
   - **Carattere**: Inter + Poppins, Poppins, Montserrat, Open Sans, Source Sans 3, Lora, Playfair Display, System, Georgia o Monospace;
   - **Tema**: **Chiaro**, **Scuro** o **Come il dispositivo**;
   - **Pulsanti**: **Tondi**, **Morbidi** o **Squadrati**;
   - **Fai scegliere la lingua agli iscritti**;
   - **Mostra il numero di iscritti (da 10)**.
3. Guarda l'**Anteprima dal vivo** accanto: cambia mentre scrivi.
4. Premi [[save]]: fino ad allora la pagina pubblica non cambia.

![Le impostazioni della pagina di iscrizione](img:savnewsletters/page-settings "I testi, l'aspetto, il logo, il carattere e l'anteprima dal vivo")

## Le condizioni del gruppo

In [[menu:Impostazioni > Condizioni del gruppo]] scrivi chi siete, come usate gli indirizzi e come contattarvi, poi premi [[save]]. Le condizioni compaiono nella pagina di iscrizione con una propria casella, oltre a quelle di SavNewsletters. Ogni iscritto conserva la versione che ha accettato.

## Cosa vede chi si iscrive

1. Scrive il suo indirizzo email e, se il gruppo ha più lingue e la scelta è attiva, sceglie la lingua della newsletter.
2. Accetta le condizioni d'uso di SavNewsletters e quelle del gruppo, se ci sono.
3. Riceve un'email di conferma, che parte dall'indirizzo di uscita del gruppo.
4. Apre il link e preme il pulsante per confermare. Il link vale 7 giorni.

![La pagina di iscrizione](img:savnewsletters/subscribe-page "La pagina di iscrizione vista da chi si iscrive")

Solo da quel momento l'indirizzo è tra gli **Iscritti**; prima è **Da confermare**. Le iscrizioni non confermate entro 7 giorni vengono tolte. Le pagine per gli iscritti sono in italiano, inglese, francese, tedesco, spagnolo e portoghese; per le altre lingue sono in inglese.
