---
title: Rewrite a text with local AI
summary: Improve, rephrase, expand or shorten the selected text with an open-source model that runs on your computer. Nothing leaves the device.
category: features
order: 13
keywords: ai, artificial intelligence, local ai, ollama, qwen, improve, rephrase, expand, shorten, rewrite, paraphrase, open source, privacy, OLLAMA_ORIGINS
---

Select a sentence or a few paragraphs and ask an AI model for a better version. The model is **open source** and runs **on your computer**, with the free program [Ollama](https://ollama.com): the text is not sent to SavOffice or to anybody else.

![The Rewrite with local AI window](img:savoffice/local-ai "The selected text, the suggestion and the model used")

## Use it

1. Select the text in SavDocuments, SavBooks, SavPresentations, SavNotebooks, SavMail or SavNewsletters.
2. Right click and choose **Rewrite with local AI**. In SavDocuments and SavBooks it is also in the bar that shows on the selection.
3. Choose what to do:
   - **Improve**: corrects the mistakes and makes the sentences clearer;
   - **Rephrase**: says the same in other words;
   - **Expand**: makes the text longer, developing the ideas already there;
   - **Shorten**: keeps only what matters.
4. Read the suggestion, then press **Replace** or **Insert after**. **Try again** asks for another one.

Your text does not change until you press a button, and [[undo]] takes it back. The suggestion is plain text: bold and links of the replaced part have to be put back.

> [!warning]
> An AI model can be wrong, change a nuance or add a detail that was not there, above all with **Expand**. Always read it again.

## Prepare the computer

You do this once.

1. Install Ollama from [ollama.com/download](https://ollama.com/download) (Mac, Windows, Linux) and open it.
2. Download a model. Open the Terminal and write one of these commands:

| Command | Download | For whom |
|---|---|---|
| `ollama pull qwen3.5:9b` | about 7 GB | computers with 16 GB of memory: the one we tried SavOffice with |
| `ollama pull qwen3.5:4b` | about 3.5 GB | computers with less memory: it is lighter |

3. With **SavOffice for the computer**, from version 1.10, you are done. If you use SavOffice **in the browser**, allow the site as explained below.

If you have several models, choose which one to use in the window: SavOffice remembers it on that computer.

## Allow SavOffice in the browser

Ollama answers only the sites you tell it. The address to allow is `https://www.savoffice.eu`.

- **Mac**: in the Terminal write `launchctl setenv OLLAMA_ORIGINS "https://www.savoffice.eu"`, then quit Ollama and open it again. Do it again after the Mac restarts.
- **Windows**: quit Ollama, look for **environment variables** in the Settings, add for your account the variable `OLLAMA_ORIGINS` with the value `https://www.savoffice.eu`, then open Ollama again.
- **Linux**: write `systemctl edit ollama.service`, add under `[Service]` the line `Environment="OLLAMA_ORIGINS=https://www.savoffice.eu"`, then `systemctl daemon-reload` and `systemctl restart ollama`.

The first time the browser may ask whether SavOffice can connect to programs on this device: press **Allow**.

## If it does not work

- **Ollama does not answer on this computer**: open it, then press **Try again**. Some browsers, such as Safari, may stop a site from talking to the programs of the computer: use Chrome, Edge or SavOffice for the computer.
- **Ollama is running, but does not accept this site yet**: the step above is missing, or Ollama was not started again.
- **The first answer is slow**: the model is being loaded into memory. The next ones are faster.

## You do not want it?

Open **Spelling and grammar** ([how to open it](help:savoffice/spell-check)) and switch off **Rewrite with local AI**: it disappears from every menu. It is not there on phones and tablets.
