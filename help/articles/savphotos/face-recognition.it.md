---
title: Il riconoscimento dei volti
summary: Dove vengono riconosciuti i volti, cosa conserva il server, la precisione, come verificare di nuovo e come spegnerlo.
category: account
order: 20
keywords: riconoscimento facciale, volti, privacy, biometrici, dispositivo, server, precisione, impronta, GDPR
---

Il riconoscimento facciale è acceso finché non lo spegni. Lavora in due passi: **trovare** i volti in ogni foto e **decidere** di chi è ognuno.

## Dove avviene

I volti vengono sempre **trovati nel tuo browser**, con un modello aperto (face-api) che SavPhotos stesso ti manda la prima volta che serve (circa 12 MB). Ogni foto viene esaminata dal tuo dispositivo mentre SavPhotos è aperto: con molte foto ci vuole tempo, e intanto il dispositivo lavora di più.

Chi **decide** di chi è ogni volto lo scegli in [[menu:Impostazioni > Foto > Dove vengono riconosciuti i volti]]:

- **Solo dispositivo (consigliato)**: anche la decisione avviene nel browser; il server non confronta mai i volti, conserva solo il risultato. I volti di più foto vengono confrontati insieme, così la stessa persona nuova viene divisa in due più di rado. In cambio il browser scarica le persone del tuo account per confrontarle (un po’ più di dati e batteria sui telefoni, con tante persone).
- **Dispositivo e server**: il browser trova i volti, il server decide di chi sono confrontando le loro impronte, una foto alla volta. Più leggero su telefoni e connessioni lente, ma la stessa persona nuova viene divisa più spesso in più persone (puoi [unirle](help:savphotos/manage-people)).

![Le impostazioni del riconoscimento](img:savphotos/settings-recognition "Impostazioni › Foto › Duplicati e persone")

## Cosa conserva il server

Per ogni volto: **dove si trova** nella foto, **una sua piccola immagine**, la sua **impronta numerica** (128 numeri che descrivono i tratti) e **la persona** a cui appartiene. Più i nomi che dai e il collegamento a SavContacts. Nulla va a servizi esterni, e i volti non vengono mai confrontati con quelli di altri account. Nomi e volti li vedi solo tu.

> [!warning]
> I dati dei volti possono essere dati biometrici. Se usi il riconoscimento per qualcosa che non è la tua vita privata e familiare, ti serve il consenso delle persone ritratte. Vedi l’informativa sulla privacy di SavPhotos (il link **Privacy** in fondo alla pagina, o in **Informazioni su SavPhotos** nel menu della tua immagine sul telefono).

## La precisione

In **Precisione del riconoscimento** scegli quanto deve somigliare un volto per essere dato a una persona:

| Scelta | Cosa succede |
|---|---|
| **Automatica (consigliata)** | Si adatta a ogni persona: chi ha molte foto viene riconosciuto in modo più severo; un volto che somiglia quasi allo stesso modo a due persone non viene dato a nessuna (te lo chiede) |
| **Molto rigorosa** | Quasi nessun tag sbagliato, ma più volti da indicare a mano |
| **Rigorosa** | Meno tag sbagliati di Bilanciata |
| **Bilanciata** | A metà tra Rigorosa e Meno rigorosa |
| **Meno rigorosa** | Come fino alla versione 1.2.3: più volti trovati per persona, e più sbagliati |

La scelta vale per le foto guardate da ora in poi. Per applicarla anche a quelle già riconosciute, premi **Verifica di nuovo** accanto a **Verifica le persone già trovate**: i volti che SavPhotos aveva dato da solo e che non corrispondono più lasciano la persona (alcuni finiscono in **Chi è?**). I volti scelti a mano restano.

## Riguardare tutte le foto

**Verifica nuovamente tutte le foto alla ricerca di persone** riguarda ogni foto e trova i volti sfuggiti prima (per esempio due teste vicine). Con migliaia di foto può richiedere ore; puoi chiudere SavPhotos, riprende la volta dopo. I nomi e i volti scelti a mano restano; alcune persone senza nome possono cambiare.

Puoi anche mettere in pausa la ricerca (in **In pausa**, o dalla pagina Persone) ed escludere le foto di un album (vedi [Album](help:savphotos/albums)).

## Spegnerlo o ricominciare

- Spegnendo **Riconoscimento facciale**, ogni volto trovato e ogni persona, con i loro nomi, vengono **eliminati subito**. Le foto e i contatti di SavContacts restano.
- **Azzera il riconoscimento** › **Azzera** cancella ciò che scegli (persone, animali, tipologie), con le correzioni fatte a mano, e ricomincia da zero. Non si può annullare: devi spuntare *Ho capito che ciò che viene eliminato non si può recuperare*.

Tutte le altre impostazioni sono in [Le impostazioni di SavPhotos](help:savphotos/settings).
