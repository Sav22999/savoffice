---
title: Eventi che si ripetono
summary: Fai ripetere un evento ogni giorno, settimana, mese o anno, con una fine, e cambia un’occorrenza o tutta la serie.
category: create
order: 30
keywords: ripetere, ricorrente, ricorrenza, serie, ogni settimana, ogni mese, giorni feriali, ultimo venerdì, fino al, occorrenza, eccezione, RRULE
---

## Far ripetere un evento

1. Apri l’editor dell’evento ([Creare un evento](help:savcalendar/create-event)).
2. Apri [[repeat]] e scegli:
   - **Non si ripete**
   - **Ogni giorno**
   - **Ogni settimana di** il giorno dell’inizio (per esempio *Ogni settimana di martedì*)
   - **Ogni giorno feriale (lunedì–venerdì)**
   - **Ogni mese il giorno** dell’inizio (per esempio *il giorno 12*)
   - **Ogni mese il** primo, secondo… o ultimo giorno della settimana (per esempio *Ogni mese il primo lunedì*)
   - **Ogni anno il** giorno dell’inizio
   - **Personalizza…**
3. Premi **Salva**.

Le scelte seguono la data d’inizio: cambia prima la data, poi la ripetizione.

## Ripetizioni personalizzate

Con **Personalizza…** scegli:

1. **Ogni** e l’**Unità**: per esempio ogni 2 *settimane*, ogni 3 *mesi*.
2. Per le settimane, i giorni: premi i giorni per selezionarli (per esempio Lun e Gio); almeno uno resta selezionato.
3. **Termina**: **Mai**, **In una data** (scegli l’ultimo giorno) o **Dopo alcune volte** (scrivi quante **Volte**).

![Una ripetizione personalizzata](img:savcalendar/repeat-custom "Personalizza…: ogni 2 settimane di lunedì e giovedì, fino a una data")

Un evento che si ripete mostra [[icon:repeat]] nel calendario, e la sua finestra dice come si ripete (per esempio *Ogni 2
settimane di lunedì e giovedì, fino al 30 giu 2027*). L’ora resta la stessa anche col cambio dell’ora legale.

## Cambiare, spostare o eliminare uno degli eventi

Quando cambi, trascini o elimini un’occorrenza di un evento che si ripete, SavCalendar ti chiede quali eventi cambiare:

- **Solo questo evento**: cambia solo questa occorrenza, le altre restano come sono;
- **Questo e i successivi**: da questa in poi (quelle prima restano com’erano);
- **Tutti gli eventi**: l’intera serie. Trascinare un’occorrenza 1 ora più tardi le sposta tutte di 1 ora; trascinarla
  in un altro giorno della settimana sposta anche il giorno della ripetizione.

Premi **OK**.

![Quali eventi vuoi cambiare?](img:savcalendar/repeat-scope "La domanda per un evento che si ripete")

Un’occorrenza cambiata da sola diventa un evento a parte (*Un’occorrenza modificata di un evento che si ripete*): non si
ripete più, e modificarla di nuovo non chiede nulla.

> [!note]
> Gli invitati appartengono a tutta la serie: aggiungili o toglili dalla serie, non da una singola occorrenza modificata.
> Senza rete un evento che si ripete non si può cambiare (gli eventi singoli sì: vedi
> [Telefono, app installata e offline](help:savcalendar/phone-offline)).
