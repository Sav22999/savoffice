---
title: Slide da un testo
summary: Scrivi una scaletta con titoli, elenchi e citazioni: le slide si impaginano da sole, con le note del relatore.
category: create
order: 70
keywords: scaletta, testo, markdown, outline, slide automatiche, da un testo, importa testo, bozza
---

Hai già in mente cosa dire? Scrivilo come una scaletta: SavPresentations ne fa delle slide, con i layout e il tema della presentazione.

![La finestra Slide da un testo](img:savpresentations/text-dialog "A sinistra il tuo testo, a destra l’anteprima delle slide")

## Da dove si apre

- **Nella home**: [[icon:sparkles|Da un testo]], sopra l’elenco. Nasce una nuova presentazione; il suo titolo è il primo titolo del testo.
- **In una presentazione aperta**: [[menu:⋮ > Slide da un testo]]. Le nuove slide vanno dopo quella su cui sei.

## Come si scrive

1. Scrivi nel riquadro **Il tuo testo**. A destra vedi subito le slide che ne verranno.
2. Premi **Crea**.

| Scrivi | Diventa |
|---|---|
| `# Titolo` (all’inizio) | la copertina; le righe sotto sono il sottotitolo |
| `# Titolo` (più avanti, da solo) | una slide di sezione |
| `## Titolo` e delle righe sotto | una slide **Titolo e testo** |
| `## Titolo` da solo | una slide **Affermazione** |
| `- voce` (o `*`, `1.`) | una voce di elenco |
| `> frase — Autore` | una slide **Citazione**, con l’autore |
| `---` | inizia una nuova slide |
| `Note: …` | le [note del relatore](help:savpresentations/speaker-notes) di quella slide |

Una riga breve, da sola e senza titolo, diventa una frase grande (**Affermazione**). Delle righe che iniziano e finiscono con una barra verticale, come nelle tabelle di Markdown, diventano una slide **Tabella**: ogni barra separa una cella.

> [!tip]
> Il promemoria della sintassi è sotto il riquadro: `# copertina o sezione, ## slide, - elenco, > citazione, --- nuova slide, Note: cosa dire`.

## Un esempio

```
# Il nostro anno
Risultati e prossimi passi

## Cosa abbiamo fatto
- Tre nuovi prodotti
- Il doppio dei clienti
Note: ringraziare il team

> Meno, ma meglio. — Dieter Rams
```

Ne escono tre slide: una copertina, un titolo con elenco (con la nota del relatore) e una citazione.

## Dopo

Le slide sono slide normali: cambia il layout, il testo o il tema come vuoi. Vedi [I layout](help:savpresentations/layouts) e [Temi e sfondi](help:savpresentations/themes-backgrounds). Non è quello che volevi? [[undo]].
