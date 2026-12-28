---
title: Riscrivere un testo con l’AI locale
summary: Migliora, riformula, espandi o riduci il testo selezionato con un modello open source che gira sul tuo computer. Niente esce dal dispositivo.
category: features
order: 13
keywords: ai, ia, intelligenza artificiale, ai locale, ollama, qwen, migliora, riformula, espandi, riduci, riscrivi, parafrasa, open source, privacy, OLLAMA_ORIGINS
---

Seleziona una frase o qualche paragrafo e chiedi una versione migliore a un modello di AI. Il modello è **open source** e gira **sul tuo computer**, con il programma gratuito [Ollama](https://ollama.com): il testo non viene inviato a SavOffice né ad altri.

![La finestra Riscrivi con l’AI locale](img:savoffice/local-ai "Il testo selezionato, la proposta e il modello usato")

## Usarla

1. Seleziona il testo in SavDocuments, SavBooks, SavPresentations, SavNotebooks, SavMail o SavNewsletters.
2. Fai clic destro e scegli **Riscrivi con l’AI locale**. In SavDocuments e SavBooks c’è anche nella barra che compare sulla selezione.
3. Scegli cosa fare:
   - **Migliora**: corregge gli errori e rende le frasi più chiare;
   - **Riformula**: dice la stessa cosa con altre parole;
   - **Espandi**: allunga il testo, sviluppando le idee che ci sono;
   - **Riduci**: lo accorcia, tenendo l’essenziale.
4. Leggi la proposta, poi premi **Sostituisci** o **Inserisci dopo**. **Riprova** ne chiede un’altra.

Finché non premi un pulsante il tuo testo non cambia, e [[undo]] torna indietro. La proposta è testo semplice: grassetti e link della parte sostituita vanno rimessi.

> [!warning]
> Un modello di AI può sbagliare, cambiare una sfumatura o aggiungere un dettaglio che non c’era, soprattutto con **Espandi**. Rileggi sempre.

## Preparare il computer

Si fa una volta sola.

1. Installa Ollama da [ollama.com/download](https://ollama.com/download) (Mac, Windows, Linux) e aprilo.
2. Scarica un modello. Apri il Terminale e scrivi uno di questi comandi:

| Comando | Da scaricare | Per chi |
|---|---|---|
| `ollama pull qwen3.5:9b` | circa 7 GB | computer con 16 GB di memoria: è quello con cui abbiamo provato SavOffice |
| `ollama pull qwen3.5:4b` | circa 3,5 GB | computer con meno memoria: è più leggero |

3. Con **SavOffice per il computer**, dalla versione 1.10, hai finito. Se usi SavOffice **nel browser**, consenti il sito come spiegato sotto.

Se hai più modelli, scegli quale usare nella finestra: SavOffice ricorda la scelta su quel computer.

## Consentire SavOffice nel browser

Ollama risponde solo ai siti che gli indichi. L’indirizzo da consentire è `https://www.savoffice.eu`.

- **Mac**: nel Terminale scrivi `launchctl setenv OLLAMA_ORIGINS "https://www.savoffice.eu"`, poi chiudi Ollama e riaprilo. Va ripetuto dopo un riavvio del Mac.
- **Windows**: chiudi Ollama, cerca **variabili di ambiente** nelle Impostazioni, aggiungi per il tuo account la variabile `OLLAMA_ORIGINS` con valore `https://www.savoffice.eu`, poi riapri Ollama.
- **Linux**: scrivi `systemctl edit ollama.service`, aggiungi sotto `[Service]` la riga `Environment="OLLAMA_ORIGINS=https://www.savoffice.eu"`, poi `systemctl daemon-reload` e `systemctl restart ollama`.

La prima volta il browser può chiederti se SavOffice può collegarsi a programmi di questo dispositivo: premi **Consenti**.

## Se non funziona

- **Ollama non risponde su questo computer**: aprilo, poi premi **Riprova**. Alcuni browser, come Safari, possono impedire a un sito di parlare con i programmi del computer: usa Chrome, Edge o l’app SavOffice per il computer.
- **Ollama è acceso, ma non accetta ancora questo sito**: manca il passo qui sopra, o Ollama non è stato riavviato.
- **La prima risposta è lenta**: il modello si sta caricando in memoria. Le successive sono più veloci.

## Non la vuoi?

Apri **Ortografia e grammatica** ([come si apre](help:savoffice/spell-check)) e spegni **Riscrivi con l’AI locale**: sparisce da tutti i menu. Su telefoni e tablet non c’è.
