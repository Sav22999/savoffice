---
title: Cercare immagini e video in tutto il web
summary: Con una chiave tua, Inserisci media cerca anche su Brave Search e YouTube, in tutte le app. Come avere la chiave, passo per passo.
category: features
order: 11
keywords: google, bing, brave, youtube, cercare immagini, cercare video, chiave api, api key, ricerca sul web, immagini dal web, inserisci media
---

Alcune app cercano già **immagini libere** (Openverse, Wikimedia Commons), senza impostare nulla. Se vuoi anche **tutto il web**, aggiungi una chiave tua: lo fai una volta sola e la ricerca compare in [Inserisci media](help:savoffice/insert-media) in ogni app.

## Google, Bing e cosa c’è al loro posto

I motori di ricerca aprono la loro ricerca ad altri programmi solo con una chiave personale, e due di loro non la danno più:

- **Bing** ha chiuso il servizio l’11 agosto 2025 ([avviso di Microsoft](https://learn.microsoft.com/en-us/lifecycle/announcements/bing-search-api-retirement));
- **Google** non dà nuove chiavi per cercare immagini, e quelle vecchie smettono di funzionare il 1º gennaio 2027 ([pagina di Google](https://developers.google.com/custom-search/v1/overview)).

Per questo SavOffice usa i due servizi che le chiavi le danno ancora:

| Servizio | Cosa trova | Quanto costa |
|---|---|---|
| **Brave Search** | immagini di tutto il web, video di YouTube e Vimeo | 5 dollari ogni 1.000 ricerche; ogni mese i primi 5 dollari sono gratis. Chiede una carta |
| **YouTube** (Google) | video di YouTube | gratis, senza carta, fino a 100 ricerche al giorno |

Puoi aggiungerne uno o entrambi. I prezzi sono quelli di dicembre 2026: controlla sempre i [prezzi di Brave](https://api-dashboard.search.brave.com/documentation/pricing) e i [limiti di YouTube](https://developers.google.com/youtube/v3/determine_quota_cost).

## Aprire la finestra delle chiavi

1. Apri [[settings]] in una qualsiasi app e vai su [[account]].
2. Accanto a **Ricerca di immagini e video** premi **Configura**.

![Ricerca di immagini e video](img:savoffice/web-search-key "La finestra Ricerca di immagini e video, con Brave Search e YouTube")

## La chiave di Brave Search

1. Crea un account su [Brave Search API](https://api-dashboard.search.brave.com/register) e conferma l’indirizzo email. Il sito è in inglese.
2. Apri la [pagina dei piani](https://api-dashboard.search.brave.com/app/subscriptions/subscribe), scegli il piano **Search** e aggiungi la carta.
3. Apri [API Keys](https://api-dashboard.search.brave.com/app/keys), premi **Add API Key**, dalle un nome (per esempio «SavOffice») e copia la chiave.
4. In SavOffice, accanto a **Brave Search**, premi **Aggiungi**, incolla la chiave e premi **Prova e salva**.

> [!warning]
> Oltre i 5 dollari gratis Brave addebita sulla tua carta. Tieni d’occhio l’uso nel tuo account Brave. Ogni ricerca in SavOffice vale una; anche premere **Prova e salva** ne usa una.

## La chiave di YouTube

1. Accedi a [Google Cloud](https://console.cloud.google.com/projectcreate) con il tuo account Google e crea un progetto, con un nome qualsiasi.
2. Apri [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com), controlla che in alto sia scelto il tuo progetto e premi **Abilita**.
3. Apri [Credenziali](https://console.cloud.google.com/apis/credentials), scegli **Crea credenziali**, poi **Chiave API**, e copiala.
4. Se ti chiede di limitarla, scegli solo la **YouTube Data API v3**. Non limitarla a un sito o a un’app: SavOffice la usa dal suo server.
5. In SavOffice, accanto a **YouTube**, premi **Aggiungi**, incolla la chiave e premi **Prova e salva**.

Lo spiega anche Google, nei [primi passi della YouTube Data API](https://developers.google.com/youtube/v3/getting-started?hl=it).

## Cercare

1. Apri **Inserisci media** in un’app e resta su **Immagine**, o passa a **Video**.
2. Scegli **Brave Search** o **YouTube**. Se l’app non ha una ricerca sua, la casella è già lì.
3. Scrivi le parole e premi **Cerca**. Mentre scrivi non parte nulla, così non consumi ricerche.
4. Premi un risultato per inserirlo.

![I risultati](img:savoffice/web-search-results "I risultati di Brave Search in Inserisci media")

I video ci sono solo in [SavPresentations](help:savpresentations/pictures-videos), l’app che può mostrarli: si riproducono da YouTube o Vimeo e non vengono copiati. Le immagini entrano come se venissero dal tuo dispositivo. Se un sito non dà l’immagine intera entra quella piccola, e un avviso te lo dice.

> [!warning]
> Quello che trovi sul web può essere **protetto dal diritto d’autore**. Prima di pubblicarlo o condividerlo controlla sul suo sito di poterlo usare. Le immagini libere, invece, dicono sempre la loro licenza.

## Chi vede cosa

- La chiave è salvata cifrata nel tuo account e non viene più mostrata per intero: ne vedi solo gli ultimi quattro caratteri.
- Le parole che cerchi vanno dal nostro server a Brave o a Google con la tua chiave, senza il tuo nome né il tuo indirizzo IP. SavOffice non conserva né le ricerche né i risultati.
- I risultati per adulti sono esclusi.
- Valgono anche i [Termini di YouTube](https://www.youtube.com/t/terms) e le [Norme sulla privacy di Google](https://policies.google.com/privacy), oppure l’[informativa sulla privacy di Brave](https://api-dashboard.search.brave.com/documentation/resources/privacy-notice).

## Cambiare o togliere una chiave

Nella stessa finestra premi **Cambia** o **Rimuovi**. Togliendola la ricerca si spegne in tutte le app; per annullare la chiave del tutto eliminala anche sul sito del servizio.

## Se non funziona

| Messaggio | Cosa fare |
|---|---|
| **Questa chiave non è valida** | copiala di nuovo, intera e senza spazi |
| **La YouTube Data API v3 non è abilitata** | premi **Abilita** sulla sua pagina, poi aspetta qualche minuto |
| **Il suo piano non comprende la ricerca** | attiva il piano **Search** di Brave |
| **Le ricerche del tuo piano sono finite** | aspetta (per YouTube, il giorno dopo) o controlla il piano |
| **Questa chiave è limitata** | togli il limite a un sito o a un’app, o permetti la YouTube Data API v3 |
