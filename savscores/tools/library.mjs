#!/usr/bin/env node
/*
 * SavScores — the library of SavScores: scores of works in the public domain, written out here by hand (our own
 * transcriptions, released under CC0 like everything in the Catalogue), and published in the Catalogue by an
 * administrator from SavOffice Admin (SavScores › Catalogue › Library: master.library, lib/library.php).
 *
 *   node savscores/tools/library.mjs        writes every piece to savscores/lib/library/<key>.json (checks every measure
 *                                            first), their index (keys and hashes) to savscores/lib/library.json, and a .savsco
 *                                            of each piece in savscores/library/ (written again only when its score changed)
 *
 * A piece: {key, title, composer, era, genre, level, desc (the explanation of the piece: its story, what it means, how to
 * play it; paragraphs apart by a blank line), about (what this transcription holds), parts: [{ins, staves: [clef…], name}], key, ts, bpm, unit,
 * tempo, pickup (ticks), music: {'<part>.<staff>': 'measure | measure | …'}, bars: {measure index: {rs, re, volta, bl}}}.
 * A measure: its events, a voice after another one with //. An event: C4q, F#5e., Bb3h~ (tied), C4+E4+G4w (a chord),
 * rq (a rest), R (a rest as long as the measure); !p a dynamic, ^ferm an articulation for the next event; (3 … ) a triplet.
 * Every voice of every measure must be as long as the measure (the upbeat: pickup): the script stops otherwise.
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS, cleanItems, cleanSettings, INSTRUMENT, measureTicks, ticksOf, walk } from '../assets/model.js';
import { zip, unzip, text } from '../assets/zip.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '../lib/library.json');
const PIECE_DIR = path.join(HERE, '../lib/library');
const FILES = path.join(HERE, '../library');
const SAVSCO = 'application/vnd.savscores.score+zip';
const L = { w: 1, h: 2, q: 4, e: 8, s: 16, t: 32 };

// ------------------------------------------------------------------ the pieces

/** Bach, Prelude in C: the five notes of each measure (bars 1-32), the same figure twice in each. */
const PRELUDE = [
  'C4 E4 G4 C5 E5', 'C4 D4 A4 D5 F5', 'B3 D4 G4 D5 F5', 'C4 E4 G4 C5 E5', 'C4 E4 A4 E5 A5', 'C4 D4 F#4 A4 D5', 'B3 D4 G4 D5 G5',
  'B3 C4 E4 G4 C5', 'A3 C4 E4 G4 C5', 'D3 A3 D4 F#4 C5', 'G3 B3 D4 G4 B4', 'G3 Bb3 E4 G4 C#5', 'F3 A3 D4 A4 D5', 'F3 Ab3 D4 F4 B4',
  'E3 G3 C4 G4 C5', 'E3 F3 A3 C4 F4', 'D3 F3 A3 C4 F4', 'G2 D3 G3 B3 F4', 'C3 E3 G3 C4 E4', 'C3 G3 Bb3 C4 E4', 'F2 F3 A3 C4 E4',
  'F#2 C3 A3 C4 Eb4', 'Ab2 F3 B3 C4 D4', 'G2 F3 G3 B3 D4', 'G2 E3 G3 C4 E4', 'G2 D3 G3 C4 F4', 'G2 D3 G3 B3 F4', 'G2 Eb3 A3 C4 F#4',
  'G2 E3 G3 C4 G4', 'G2 D3 G3 C4 F4', 'G2 D3 G3 B3 F4', 'C2 C3 G3 Bb3 E4',
].map((x) => x.split(' '));
const prelude = {
  rh: [...PRELUDE.map(([, , a, b, c]) => { const h = `r8 ${a}s ${b}s ${c}s ${a}s ${b}s ${c}s`; return `${h} ${h}`; }),
    'R', `r8 G4s B4s D5s F5s D5s B4s D5s B4s G4s B4s D4s F4s E4s D4s`, '^ferm E4+G4+C5w'],
  lh: [...PRELUDE.map(([n1, n2]) => `${n1}h ${n1}h // r16 ${n2}e.~ ${n2}q r16 ${n2}e.~ ${n2}q`),
    'C2w // r16 C3s F3s A3s C4s F4s C4s A3s C4s A3s F3s A3s F3s D3s F3s D3s', 'C2w // r16 B2s r8 rq rh', '^ferm C2+C3w'],
};

export const PIECES = [
  {
    key: 'bach-prelude-c', desc: "Il Preludio in Do maggiore apre il primo libro del Clavicembalo ben temperato, che Johann Sebastian Bach completò nel 1722 a Köthen: ventiquattro coppie di preludi e fughe, una per ogni tonalità maggiore e minore. La raccolta voleva mostrare che, con un'accordatura «ben temperata», sulla tastiera si può suonare in tutte le tonalità; Bach la pensò anche come materiale di studio per i giovani musicisti.\n\nIl preludio è fatto di una sola idea: ogni battuta è un accordo spezzato, sempre con lo stesso disegno, ripetuto due volte. La musica sta tutta nel cammino delle armonie, che si allontanano dal Do maggiore e vi ritornano, con una lunga attesa sul pedale di sol verso la fine. Più di un secolo dopo Charles Gounod gli sovrappose una melodia, che divenne la sua celebre «Ave Maria».\n\nPer suonarlo: un suono uguale e legato, le note lunghe della mano sinistra tenute per tutta la loro durata, nessuna fretta. Le dinamiche le suggeriscono le armonie: più tensione negli accordi lontani, più calma quando si torna a casa.", title: 'Preludio in Do maggiore, BWV 846', composer: 'Johann Sebastian Bach', era: '1722', genre: 'classical', level: 2,
    about: 'Il primo preludio del Clavicembalo ben temperato, libro I: un accordo spezzato per battuta, sempre con la stessa figura. Completo, 35 battute.',
    parts: [{ ins: 'piano' }], keySig: 0, ts: [4, 4], bpm: 66, tempo: 'Moderato',
    music: { '0.0': prelude.rh.join(' | '), '0.1': prelude.lh.join(' | ') },
  },
  {
    key: 'beethoven-ode-to-joy', desc: "È il tema del finale della Sinfonia n. 9 in re minore, op. 125, che Beethoven, ormai completamente sordo, presentò a Vienna il 7 maggio 1824. Per la prima volta in una sinfonia entrano le voci: solisti e coro cantano l'ode «An die Freude» di Friedrich Schiller (1785), un inno alla fratellanza fra tutti gli uomini.\n\nLa melodia è di una semplicità voluta: quasi solo note vicine, come una canzone che chiunque può cantare. Nella sinfonia nasce piano, nei violoncelli e nei contrabbassi, e cresce di variazione in variazione fino al coro. Dal 1972 è l'inno del Consiglio d'Europa e dal 1985 quello dell'Unione europea, senza parole.\n\nPer suonarla: un suono pieno e cantabile, le note ben legate, il respiro alla fine di ogni frase di quattro battute.", title: 'Inno alla gioia (tema)', composer: 'Ludwig van Beethoven', era: '1824', genre: 'classical', level: 1,
    about: 'Il tema del finale della Sinfonia n. 9 in re minore, op. 125, sui versi di Schiller «An die Freude». La melodia, nella sua forma più semplice.',
    parts: [{ ins: 'flute' }], keySig: 2, ts: [4, 4], bpm: 120, tempo: 'Allegro assai',
    music: {
      '0.0': '!mf F#5q F#5q G5q A5q | A5q G5q F#5q E5q | D5q D5q E5q F#5q | F#5q. E5e E5h | F#5q F#5q G5q A5q | A5q G5q F#5q E5q | D5q D5q E5q F#5q | E5q. D5e D5h | '
        + 'E5q E5q F#5q D5q | E5q F#5e G5e F#5q D5q | E5q F#5e G5e F#5q E5q | D5q E5q A4h | F#5q F#5q G5q A5q | A5q G5q F#5q E5q | D5q D5q E5q F#5q | E5q. D5e D5h',
    },
  },
  {
    key: 'petzold-minuet-g', desc: "Questo minuetto si trova nel Quaderno di Anna Magdalena Bach del 1725, la raccolta di brani che la moglie di Johann Sebastian usava in famiglia per suonare e per insegnare. Per due secoli fu creduto di Bach; negli anni Settanta del Novecento si scoprì che è di Christian Petzold, organista a Dresda, tratto da una sua suite per clavicembalo. Va in coppia con il Minuetto in sol minore che lo segue nel quaderno.\n\nIl minuetto era una danza di corte elegante, in tre tempi, a passi piccoli. La forma è quella tipica: due parti, ciascuna ripetuta; la prima va dal sol maggiore al re maggiore, la seconda torna a casa. Nel 1965 la sua melodia è diventata una canzone pop, «A Lover's Concerto».\n\nPer suonarlo: leggero e danzante, con il primo tempo di ogni battuta appena più marcato e le crome uguali e staccate con delicatezza.", title: 'Minuetto in Sol maggiore, BWV Anh. 114', composer: 'Christian Petzold', era: '1725', genre: 'classical', level: 1,
    about: 'Dal Quaderno di Anna Magdalena Bach, a lungo attribuito a Johann Sebastian Bach. La melodia completa, con le due parti e i loro ritornelli.',
    parts: [{ ins: 'violin' }], keySig: 1, ts: [3, 4], bpm: 112, tempo: 'Allegretto',
    music: {
      '0.0': '!mf D5q G4e A4e B4e C5e | D5q G4q G4q | E5q C5e D5e E5e F#5e | G5q G4q G4q | C5q D5e C5e B4e A4e | B4q C5e B4e A4e G4e | F#4q G4e A4e B4e G4e | A4h. | '
        + 'D5q G4e A4e B4e C5e | D5q G4q G4q | E5q C5e D5e E5e F#5e | G5q G4q G4q | C5q D5e C5e B4e A4e | B4q C5e B4e A4e G4e | A4q B4e A4e G4e F#4e | G4h. | '
        + 'B5q G5e A5e B5e G5e | A5q D5e E5e F#5e D5e | G5q E5e F#5e G5e D5e | C#5q B4e C#5e A4q | A4e B4e C#5e D5e E5e F#5e | G5q F#5q E5q | F#5q A4q C#5q | D5h. | '
        + 'D5q G4e F#4e G4q | E5q G4e F#4e G4q | D5q C5q B4q | A4e G4e F#4e G4e A4q | D4e E4e F#4e G4e A4e B4e | C5q B4q A4q | B4e D5e G4q F#4q | G4h.',
    },
    bars: { 0: { rs: 1 }, 15: { re: 2 }, 16: { rs: 1 }, 31: { re: 2 } },
  },
  {
    key: 'mozart-ah-vous-dirai-je', desc: "Mozart scrisse le dodici variazioni K. 265 a Vienna, probabilmente nel 1781 o 1782, su «Ah, vous dirai-je, maman», una canzone francese allora di moda (le sue parole sono del 1761). È la stessa melodia di «Twinkle, Twinkle, Little Star», nata in inglese da una poesia del 1806, e di «Brilla, brilla, stellina».\n\nIl tema è semplicissimo, quasi una scala che sale e scende: proprio per questo Mozart lo usa per mostrare quante cose si possono farne, con dodici variazioni sempre più fantasiose (note veloci, il tema nel basso, il minore, un adagio, un finale brillante).\n\nPer suonarlo: tranquillo e cantabile, ogni nota alla stessa altezza di suono, le frasi di quattro battute come domande e risposte.", title: 'Ah, vous dirai-je, maman (tema), K. 265', composer: 'Wolfgang Amadeus Mozart', era: '1781', genre: 'classical', level: 1,
    about: 'Il tema delle dodici variazioni per pianoforte K. 265: una canzone popolare francese, la stessa melodia di «Brilla, brilla, stellina». La melodia, con i ritornelli.',
    parts: [{ ins: 'piano', staves: ['G'] }], keySig: 0, ts: [2, 4], bpm: 100, tempo: 'Allegretto',
    music: {
      '0.0': '!p C5q C5q | G5q G5q | A5q A5q | G5h | F5q F5q | E5q E5q | D5q D5q | C5h | G5q G5q | F5q F5q | E5q E5q | D5h | G5q G5q | F5q F5q | E5q E5q | D5h | '
        + 'C5q C5q | G5q G5q | A5q A5q | G5h | F5q F5q | E5q E5q | D5q D5q | C5h',
    },
    bars: { 0: { rs: 1 }, 7: { re: 2 }, 8: { rs: 1 }, 23: { re: 2 } },
  },
  {
    key: 'greensleeves', desc: "«Greensleeves» («Maniche verdi») è una canzone popolare inglese del Cinquecento: compare per la prima volta nel 1580, quando fu registrata a Londra come «una nuova canzone del nord della signora Green Sleeves». Una leggenda la attribuisce a re Enrico VIII, ma non c'è nessuna prova; anzi, il suo stile è di qualche decennio dopo. Shakespeare la cita nelle «Allegre comari di Windsor».\n\nLe parole sono il lamento di un innamorato respinto: ha dato tutto alla sua dama dalle maniche verdi e lei lo ha lasciato. La melodia è costruita su un giro di accordi allora molto usato in Italia e in Inghilterra; nell'Ottocento ebbe nuove parole e divenne anche un canto di Natale, «What Child Is This?».\n\nPer suonarla: lenta e cantabile, in sei ottavi ma pensata in due grandi tempi per battuta; il ritmo puntato va morbido, senza scatti.", title: 'Greensleeves', composer: 'Anonimo', era: 'XVI secolo', genre: 'folk', level: 1,
    about: 'La melodia completa nella versione più diffusa, in la minore: la strofa e il ritornello.',
    parts: [{ ins: 'flute' }], keySig: 0, ts: [6, 8], bpm: 56, unit: [4, 1], tempo: 'Andante', pickup: 240,
    music: {
      '0.0': '!mp A4e | C5q D5e E5e. F5s E5e | D5q B4e G4e. A4s B4e | C5q A4e A4e. G#4s A4e | B4q G#4e E4q A4e | C5q D5e E5e. F5s E5e | D5q B4e G4e. A4s B4e | C5e. B4s A4e G#4e. F#4s G#4e | A4h. | '
        + 'G5q. G5e. F#5s E5e | D5q B4e G4e. A4s B4e | C5q A4e A4e. G#4s A4e | B4q G#4e E4q. | G5q. G5e. F#5s E5e | D5q B4e G4e. A4s B4e | C5e. B4s A4e G#4e. F#4s G#4e | A4h.',
    },
  },
];

/**
 * Whole pieces in the public domain read from MusicXML (the import of the app), then checked here measure by measure: their
 * score is in tools/library-src/<key>.json ({settings, items}); the parts get their names and instruments here.
 */
export const IMPORTED = [
  {"key": "schubert-erlkonig", "title": "Erlkönig (Il re degli elfi), D. 328", "composer": "Franz Schubert", "era": "1815", "level": 3, "parts": [{"ins": "voice", "name": "Voce"}, {"ins": "piano", "name": "Pianoforte"}], "about": "Lo spartito completo, per voce e pianoforte, con il testo originale tedesco.", "desc": "Schubert aveva diciotto anni quando, nel 1815, mise in musica la ballata «Erlkönig» di Goethe (1782); la pubblicò nel 1821 come suo opus 1, e fu il suo primo grande successo. Un padre cavalca nella notte con il figlio malato tra le braccia; il bambino sente il re degli elfi che lo chiama e lo vuole portare con sé, il padre cerca di calmarlo. Quando arrivano a casa, il bambino è morto.\n\nUna sola voce dà vita a quattro personaggi: il narratore, il padre (grave e rassicurante), il figlio (sempre più acuto e disperato) e il re degli elfi, dolce e seducente, in maggiore. Il pianoforte non si ferma mai: le ottave ribattute sono il galoppo del cavallo, il motivo che sale al basso è il vento e la paura. Alla fine il galoppo si interrompe e l'ultima frase, «war tot», è quasi parlata.\n\nPer suonarlo: le ottave ribattute della mano destra sono faticose e vanno tenute leggere dal polso; chi canta deve cambiare colore di voce per ogni personaggio."},
  {"key": "schubert-forelle", "title": "Die Forelle (La trota), D. 550", "composer": "Franz Schubert", "era": "1817", "level": 2, "parts": [{"ins": "voice", "name": "Voce"}, {"ins": "piano", "name": "Pianoforte"}], "about": "Lo spartito completo, per voce e pianoforte, con il testo originale tedesco.", "desc": "Schubert scrisse «La trota» nel 1817 su una poesia di Christian Friedrich Daniel Schubart e la rielaborò più volte negli anni seguenti. Chi canta osserva da riva una trota che guizza allegra nel ruscello limpido; arriva un pescatore, che aspetta, intorbida l'acqua e la cattura. Nella poesia c'è una morale, un avvertimento alle ragazze, che Schubert lascia cadere.\n\nLe prime due strofe hanno la stessa musica, serena; nella terza, quando il pescatore intorbida l'acqua, la musica si fa agitata e cambia, poi torna la melodia iniziale. Il pianoforte, con il suo disegno che salta all'insù, è la trota che guizza. Nel 1819 Schubert usò questa melodia per le variazioni del suo Quintetto in la maggiore, detto appunto «della trota».\n\nPer suonarlo: leggero e allegro, il disegno del pianoforte agile e brillante; nella terza strofa più drammatico, poi di nuovo sereno."},
  {"key": "schubert-heidenroslein", "title": "Heidenröslein (Rosellina della landa), D. 257", "composer": "Franz Schubert", "era": "1815", "level": 1, "parts": [{"ins": "voice", "name": "Voce"}, {"ins": "piano", "name": "Pianoforte"}], "about": "Lo spartito completo, per voce e pianoforte, con il testo originale tedesco.", "desc": "Schubert compose «Heidenröslein» nel 1815, in uno dei suoi anni più fecondi, su una poesia giovanile di Goethe (1771) che imita il tono delle canzoni popolari. Un ragazzo vede una rosellina nella brughiera e vuole coglierla; la rosa lo avverte che lo pungerà, ma lui la coglie lo stesso, e lei, pungendolo, non può difendersi. Dietro la favola c'è la storia di un amore e di una violenza.\n\nÈ un Lied strofico: tre strofe con la stessa musica, una melodia semplice e luminosa, come una canzone popolare, e un ritornello, «Röslein, Röslein, Röslein rot». La semplicità è voluta: la musica resta leggera, e il senso amaro viene dalle parole.\n\nPer suonarlo: con grazia e con naturalezza, senza appesantire; la breve sospensione prima del ritornello va appena accennata."},
  {"key": "schubert-an-die-musik", "title": "An die Musik (Alla musica), D. 547", "composer": "Franz Schubert", "era": "1817", "level": 2, "parts": [{"ins": "voice", "name": "Voce"}, {"ins": "piano", "name": "Pianoforte"}], "about": "Lo spartito completo, per voce e pianoforte, con il testo originale tedesco.", "desc": "Schubert scrisse «An die Musik» nel 1817 su una poesia del suo amico Franz von Schober. È un ringraziamento alla musica, «arte gentile», che tante volte, nelle ore grigie, ha consolato chi canta e lo ha portato in un mondo migliore.\n\nDue strofe con la stessa musica: una melodia ampia e calma, sostenuta da accordi ribattuti del pianoforte, e un basso che le risponde come una seconda voce. È uno dei Lieder più amati di Schubert, e molti cantanti lo scelgono per salutare il pubblico alla fine di un concerto.\n\nPer suonarlo: tranquillo e raccolto, la melodia ben legata; il basso del pianoforte va fatto cantare, perché dialoga con la voce."},
  {"key": "schubert-gretchen", "title": "Gretchen am Spinnrade (Margherita all’arcolaio), D. 118", "composer": "Franz Schubert", "era": "1814", "level": 3, "parts": [{"ins": "voice", "name": "Voce"}, {"ins": "piano", "name": "Pianoforte"}], "about": "Lo spartito completo, per voce e pianoforte, con il testo originale tedesco.", "desc": "Schubert compose questo Lied il 19 ottobre 1814, a diciassette anni, su una scena del «Faust» di Goethe: Margherita fila all'arcolaio e pensa a Faust, di cui si è innamorata. «La mia pace è perduta, il mio cuore è pesante»: il pensiero di lui non la lascia.\n\nIl pianoforte è l'arcolaio: le semicrome della mano destra girano senza sosta, il pedale ritmico della sinistra è il piede che spinge la ruota. La tensione cresce di strofa in strofa, e quando Margherita ricorda il bacio di Faust («und ach, sein Kuss!») la ruota si ferma; poi, a fatica, riparte. Molti lo considerano l'inizio del Lied romantico.\n\nPer suonarlo: le semicrome uguali e legate, sempre in movimento ma senza coprire la voce; il grande crescendo verso il bacio va preparato con pazienza."},
  {"key": "schubert-standchen", "title": "Ständchen (Serenata) «Horch, horch, die Lerch’», D. 889", "composer": "Franz Schubert", "era": "1826", "level": 2, "parts": [{"ins": "voice", "name": "Voce"}, {"ins": "piano", "name": "Pianoforte"}], "about": "Lo spartito completo, per voce e pianoforte, con il testo originale tedesco.", "desc": "Schubert scrisse questa serenata nel luglio del 1826 su «Hark, hark! the lark», una canzone dal «Cymbeline» di Shakespeare, nella traduzione tedesca di August Wilhelm Schlegel. All'alba l'allodola canta alle porte del cielo: è ora che la bella si svegli.\n\nIl pianoforte imita il chitarrista di una serenata, con accordi leggeri e saltellanti; la voce canta una melodia fresca e mattutina. Secondo un racconto non sicuro, Schubert l'avrebbe scritta di getto in una locanda, sul retro di un menu.\n\nPer suonarlo: allegro e leggero, gli accordi del pianoforte staccati e precisi, la voce luminosa."},
  {"key": "schubert-ave-maria", "title": "Ave Maria (Ellens dritter Gesang), D. 839", "composer": "Franz Schubert", "era": "1825", "level": 2, "parts": [{"ins": "voice", "name": "Voce"}, {"ins": "piano", "name": "Pianoforte"}], "about": "Lo spartito completo, per voce e pianoforte, con il testo originale tedesco.", "desc": "Quella che tutti chiamano l'«Ave Maria» di Schubert è il terzo canto di Ellen, dal poema «La donna del lago» di Walter Scott, nella traduzione tedesca di Adam Storck; Schubert lo compose nel 1825. Ellen, nascosta con il padre in una grotta, prega la Vergine di proteggerla; la preghiera comincia con le parole «Ave Maria».\n\nLa melodia ampia e serena galleggia sugli arpeggi del pianoforte, che imitano un'arpa. La sua bellezza la rese presto indipendente dal poema: oggi la si canta quasi sempre con il testo latino dell'Ave Maria, ai matrimoni, ai funerali, nelle chiese. Questa è la versione originale, con il testo tedesco.\n\nPer suonarlo: molto lento e cantabile, gli arpeggi del pianoforte morbidi e regolari, come un'arpa; la voce sostenuta e senza fretta."},
  {"key": "schubert-lindenbaum", "title": "Der Lindenbaum (Il tiglio), D. 911 n. 5", "composer": "Franz Schubert", "era": "1827", "level": 2, "parts": [{"ins": "voice", "name": "Voce"}, {"ins": "piano", "name": "Pianoforte"}], "about": "Lo spartito completo, per voce e pianoforte, con il testo originale tedesco.", "desc": "«Il tiglio» è il quinto dei ventiquattro Lieder della «Winterreise» (Viaggio d'inverno), che Schubert compose nel 1827, un anno prima di morire, su poesie di Wilhelm Müller. Un giovane, lasciato dall'amata, parte d'inverno senza meta; passa accanto al tiglio vicino alla fontana, davanti alla porta della città, dove tante volte aveva sognato. I rami sembrano chiamarlo a riposare lì, per sempre; lui va avanti.\n\nLa musica alterna la serenità del ricordo, una melodia semplice come una canzone popolare, e il vento gelido del presente, nelle terzine del pianoforte. La melodia divenne davvero una canzone popolare in Germania, in una versione semplificata per coro.\n\nPer suonarlo: il fruscio delle foglie, all'inizio, leggero; la melodia calma e piena; le parti di vento più agitate, senza perdere il passo del viandante."},
  {"key": "schubert-auf-dem-wasser", "title": "Auf dem Wasser zu singen (Da cantare sull’acqua), D. 774", "composer": "Franz Schubert", "era": "1823", "level": 3, "parts": [{"ins": "voice", "name": "Voce"}, {"ins": "piano", "name": "Pianoforte"}], "about": "Lo spartito completo, per voce e pianoforte, con il testo originale tedesco.", "desc": "Schubert compose questo Lied nel 1823 su una poesia di Friedrich Leopold zu Stolberg. Una barca scivola sull'acqua al tramonto, tra i riflessi del sole sulle onde; e il tempo, come la barca, scivola via. Chi canta pensa che domani se ne andrà anche lui, come ieri e come oggi.\n\nÈ una barcarola in sei ottavi: le figure veloci del pianoforte sono lo scintillio della luce sulle onde. La musica comincia in minore e si apre al maggiore a ogni strofa, come il sole che si riflette sull'acqua.\n\nPer suonarlo: le semicrome del pianoforte leggere e uguali, come un'increspatura; la voce morbida e continua, sopra."},
  {"key": "brahms-wiegenlied", "title": "Wiegenlied (Ninna nanna), op. 49 n. 4", "composer": "Johannes Brahms", "era": "1868", "level": 1, "parts": [{"ins": "voice", "name": "Voce"}, {"ins": "piano", "name": "Pianoforte"}], "about": "Lo spartito completo, per voce e pianoforte, con il testo originale tedesco.", "desc": "Brahms scrisse la sua «Ninna nanna» nel 1868 per la nascita del secondo figlio di Bertha Faber, una cantante che aveva conosciuto anni prima ad Amburgo. La prima strofa viene dalla raccolta di canti popolari «Des Knaben Wunderhorn», la seconda è di Georg Scherer: «Buona sera, buona notte… domattina, se Dio vuole, ti sveglierai di nuovo».\n\nL'accompagnamento del pianoforte cita, quasi nascosto, una canzone austriaca che Bertha cantava a Brahms quando si erano conosciuti: un piccolo omaggio dentro la ninna nanna. È diventata la ninna nanna più conosciuta al mondo.\n\nPer suonarlo: piano e dolce, un dondolio regolare; la voce semplice, senza effetti."},
  {"key": "beethoven-ehre-gottes", "title": "Die Ehre Gottes aus der Natur (La gloria di Dio nella natura), op. 48 n. 4", "composer": "Ludwig van Beethoven", "era": "1803", "level": 2, "parts": [{"ins": "voice", "name": "Voce"}, {"ins": "piano", "name": "Pianoforte"}], "about": "Lo spartito completo, per voce e pianoforte, con il testo originale tedesco.", "desc": "È il quarto dei sei Lieder su poesie religiose di Christian Fürchtegott Gellert che Beethoven pubblicò nel 1803. «I cieli celebrano la gloria dell'Eterno»: le stelle, il sole, il giorno e la notte raccontano la potenza del Creatore.\n\nLa musica è un inno solenne, ad accordi pieni, in do maggiore. La sua grandezza semplice ha fatto sì che lo si canti spesso anche in coro e lo si suoni nelle chiese e nelle cerimonie.\n\nPer suonarlo: maestoso, senza fretta, gli accordi del pianoforte pieni e ben appoggiati; la voce sicura e luminosa."},
  {"key": "faure-apres-un-reve", "title": "Après un rêve (Dopo un sogno), op. 7 n. 1", "composer": "Gabriel Fauré", "era": "1877 circa", "level": 2, "parts": [{"ins": "voice", "name": "Voce"}, {"ins": "piano", "name": "Pianoforte"}], "about": "Lo spartito completo, per voce e pianoforte, con il testo originale francese.", "desc": "Gabriel Fauré scrisse «Après un rêve» intorno al 1877, su una poesia di Romain Bussine ispirata a un canto popolare toscano. Chi canta ha sognato la persona amata: insieme fuggivano verso la luce. Al risveglio il sogno svanisce, e la notte è di nuovo vuota: «torna, torna, notte misteriosa».\n\nSopra gli accordi ribattuti e regolari del pianoforte, la voce canta una melodia lunga, sospesa, piena di nostalgia. È diventata una delle melodie francesi più amate, e la si suona spesso anche senza parole, soprattutto al violoncello.\n\nPer suonarlo: lento, la melodia legatissima, gli accordi del pianoforte morbidi e uguali; la frase finale va tenuta fino alla fine."},
  {"key": "haydn-quartet-emperor", "title": "Quartetto per archi in do maggiore «L’Imperatore», op. 76 n. 3", "composer": "Joseph Haydn", "era": "1797", "level": 3, "parts": [{"ins": "violin", "name": "Violino I"}, {"ins": "violin", "name": "Violino II"}, {"ins": "viola", "name": "Viola"}, {"ins": "cello", "name": "Violoncello"}], "about": "La partitura completa dei quattro movimenti, per due violini, viola e violoncello.", "desc": "Haydn scrisse i sei quartetti op. 76 nel 1797, già celebre e anziano. Il terzo prende il nome dal secondo movimento: quattro variazioni sull'inno «Gott erhalte Franz den Kaiser» (Dio salvi l'imperatore Francesco), che Haydn aveva composto quello stesso anno per l'imperatore d'Austria. La melodia è oggi quella dell'inno nazionale tedesco.\n\nNelle variazioni la melodia dell'inno passa, intatta, da uno strumento all'altro: al secondo violino, al violoncello, alla viola, mentre gli altri le intrecciano intorno nuove voci. Intorno ci sono un primo movimento brillante, un minuetto e un finale sorprendentemente drammatico, in do minore.\n\nPer suonarlo: nel movimento lento l'inno va sempre in evidenza, chiunque lo suoni, e le altre voci devono accompagnarlo senza coprirlo."},
  {"key": "mozart-quartet-dissonance", "title": "Quartetto per archi n. 19 in do maggiore «Delle dissonanze», K. 465", "composer": "Wolfgang Amadeus Mozart", "era": "1785", "level": 3, "parts": [{"ins": "violin", "name": "Violino I"}, {"ins": "violin", "name": "Violino II"}, {"ins": "viola", "name": "Viola"}, {"ins": "cello", "name": "Violoncello"}], "about": "La partitura completa dei quattro movimenti, per due violini, viola e violoncello.", "desc": "È l'ultimo dei sei quartetti che Mozart dedicò a Joseph Haydn, completato a Vienna nel gennaio del 1785. Haydn li ascoltò in casa di Mozart, e fu allora che disse al padre Leopold che suo figlio era «il più grande compositore» che conoscesse.\n\nIl nome viene dalla lenta introduzione: le voci entrano una dopo l'altra con armonie così aspre e ambigue che i contemporanei pensarono a errori di stampa. Poi l'Allegro si apre in un do maggiore luminoso, e la tensione dell'inizio si scioglie. Seguono un Andante cantabile, un minuetto e un finale vivace.\n\nPer suonarlo: nell'introduzione ogni dissonanza va ascoltata e tenuta, senza fretta di risolverla; è proprio quello il suo effetto."},
  {"key": "schubert-quartet-death-maiden", "title": "Quartetto per archi n. 14 in re minore «La morte e la fanciulla», D. 810", "composer": "Franz Schubert", "era": "1824", "level": 3, "parts": [{"ins": "violin", "name": "Violino I"}, {"ins": "violin", "name": "Violino II"}, {"ins": "viola", "name": "Viola"}, {"ins": "cello", "name": "Violoncello"}], "about": "La partitura completa dei quattro movimenti, per due violini, viola e violoncello.", "desc": "Schubert scrisse questo quartetto nel 1824, malato e consapevole che la sua salute non sarebbe migliorata; fu eseguito in privato nel 1826 e pubblicato solo nel 1831, dopo la sua morte. Il nome viene dal secondo movimento: variazioni sul tema del suo Lied «Der Tod und das Mädchen» (1817, su una poesia di Matthias Claudius), in cui la morte, a una fanciulla spaventata, si presenta come un'amica che porta il riposo.\n\nTutto il quartetto è in tono minore e ha un'intensità rara: un primo movimento drammatico, le variazioni sul tema lento e solenne della morte, uno scherzo energico e un finale che corre come una tarantella inquieta, una danza di morte.\n\nPer suonarlo: il tema delle variazioni va suonato con suono pieno ma trattenuto, come un corale; nei movimenti veloci serve molta energia e un insieme preciso."},
  {"key": "beethoven-fur-elise", "title": "Per Elisa (Für Elise), WoO 59", "composer": "Ludwig van Beethoven", "era": "1810 circa", "level": 2, "parts": [{"ins": "piano", "name": "Pianoforte"}], "about": "Lo spartito completo per pianoforte, secondo l'edizione Breitkopf & Härtel del 1888.", "desc": "«Per Elisa» è la Bagatella in la minore WoO 59, che Beethoven scrisse intorno al 1810 e non pubblicò mai: la fece conoscere nel 1867 lo studioso Ludwig Nohl, che la copiò da un manoscritto oggi perduto. Chi fosse Elisa non si sa: forse Therese Malfatti, una giovane allieva che Beethoven voleva sposare (il nome sarebbe stato letto male), forse la cantante Elisabeth Röckel.\n\nÈ un piccolo rondò: il tema famoso, con il dondolio tra mi e re diesis, torna tre volte, e tra un ritorno e l'altro ci sono due episodi diversi. Il primo è sereno, in fa maggiore; il secondo è inquieto, con un la ribattuto senza sosta al basso, e sfocia in arpeggi e in una scala cromatica che riporta al tema.\n\nPer suonarlo: il tema leggero e legato, senza fretta; il pedale cambia con l'armonia; nel secondo episodio la mano sinistra ribatte le note in modo uniforme, sotto una mano destra più forte."},
  {"key": "satie-gymnopedie-1", "title": "Gymnopédie n. 1", "composer": "Erik Satie", "era": "1888", "level": 2, "parts": [{"ins": "piano", "name": "Pianoforte"}], "about": "Lo spartito completo per pianoforte.", "desc": "Erik Satie aveva ventidue anni quando, nel 1888, scrisse le sue tre Gymnopédies. Il nome viene dalle gimnopedie, le feste dell'antica Sparta in cui i giovani danzavano nudi in onore degli dei: Satie immaginava una danza lenta, solenne, quasi immobile. Debussy, suo amico, orchestrò la prima e la terza nel 1897.\n\nLa musica è fatta di pochissimo: al basso una nota sul primo tempo e un accordo sul secondo, sempre uguali, mentre due accordi si alternano come un respiro; sopra, una melodia semplice e malinconica. Niente sviluppo, niente climax: un'atmosfera sospesa, che molti considerano l'antenata della musica minimalista e ambient. L'indicazione è «Lent et douloureux», lento e doloroso.\n\nPer suonarlo: molto lento e regolare, senza accelerare; il pedale cambia a ogni battuta; la melodia canta piano sopra l'accompagnamento, che resta morbido e uguale."},
  {"key": "grieg-mountain-king", "title": "Nell’antro del re della montagna (Peer Gynt), op. 46 n. 4", "composer": "Edvard Grieg", "era": "1875", "level": 3, "parts": [{"ins": "piano", "name": "Pianoforte"}], "about": "La versione per pianoforte dello stesso Grieg, completa, secondo l'edizione della University Society (1918).", "desc": "Grieg scrisse questo brano nel 1875 per «Peer Gynt», il dramma di Henrik Ibsen, rappresentato per la prima volta a Oslo nel 1876; più tardi lo mise nella prima Suite dal Peer Gynt, op. 46 (1888), e ne fece anche questa versione per pianoforte. Nel dramma Peer, un giovane bugiardo e sognatore, entra nella sala del re dei troll, il Vecchio di Dovre: i troll lo circondano, lo minacciano e vogliono ucciderlo, finché le campane di una chiesa lontano li fanno sparire.\n\nTutto il brano è un solo tema, ripetuto di continuo: comincia pianissimo, nel registro grave, come passi furtivi nel buio, e a ogni ripetizione sale, si fa più forte e più veloce, fino a una corsa frenetica e a un finale fragoroso. È uno dei primi e più famosi esempi di un crescendo costruito su un'unica idea.\n\nPer suonarlo: all'inizio staccato, leggero e molto regolare; l'accelerando e il crescendo vanno distribuiti su tutto il brano, senza arrivare al massimo troppo presto."},
  {"key": "mozart-kleine-nachtmusik", "title": "Eine kleine Nachtmusik (Serenata n. 13 in sol maggiore), K. 525", "composer": "Wolfgang Amadeus Mozart", "era": "1787", "level": 3, "parts": [{"ins": "violin", "name": "Violino I"}, {"ins": "violin", "name": "Violino II"}, {"ins": "viola", "name": "Viola"}, {"ins": "cello", "name": "Violoncello"}], "about": "La partitura completa dei quattro movimenti, secondo l'edizione Breitkopf & Härtel del 1883, per due violini, viola e violoncello; il contrabbasso, quando c'è, suona la parte del violoncello un'ottava sotto. Le note ribattute che l'originale scrive come tremolo qui sono scritte per esteso.", "desc": "Mozart terminò questa serenata a Vienna il 10 agosto 1787, mentre lavorava al «Don Giovanni», e la annotò nel catalogo delle sue opere come «eine kleine Nacht-Musik», cioè una piccola serenata. Non si sa per quale occasione la scrisse, e lui non la sentì mai pubblicata: uscì solo nel 1827, dopo la sua morte. In origine i movimenti erano cinque: un secondo minuetto è andato perduto.\n\nI quattro movimenti: un Allegro brillante, che si apre con il celebre motivo che sale a scatti; una Romanza, cantabile e tenera, con un episodio centrale più agitato in do minore; un Minuetto con il suo Trio; un Rondò finale vivace e pieno di slancio. È musica chiara e perfettamente equilibrata, ed è diventata il simbolo stesso di Mozart.\n\nPer suonarlo: suono leggero e articolato, staccati precisi negli Allegri; nella Romanza un legato morbido; l'insieme deve restare trasparente, senza che una voce copra le altre."},
  {"key": "beethoven-fifth-1", "title": "Sinfonia n. 5 in do minore, op. 67: I. Allegro con brio (per pianoforte)", "composer": "Ludwig van Beethoven", "era": "1808", "level": 3, "parts": [{"ins": "piano", "name": "Pianoforte"}], "about": "Il primo movimento completo, nella riduzione per pianoforte dell'edizione Augener; gli altri tre movimenti della sinfonia non sono compresi.", "desc": "Beethoven lavorò alla Quinta sinfonia dal 1804 al 1808; fu eseguita per la prima volta a Vienna il 22 dicembre 1808, in un concerto lunghissimo e in una sala gelida, insieme alla Sesta. Il suo segretario Anton Schindler raccontò che Beethoven avrebbe detto delle prime note: «così il destino bussa alla porta». La frase è probabilmente inventata, ma il nome di «sinfonia del destino» le è rimasto.\n\nIl primo movimento è costruito quasi tutto sul motivo di quattro note, tre brevi e una lunga, che si sente subito, due volte, con le corone. Il motivo passa da una voce all'altra, si accumula, si trasforma, anche nel secondo tema, più dolce, dove resta come un'ombra nel basso. Poco prima della fine c'è un momento di sospensione inatteso: in orchestra un breve assolo dell'oboe, qui una battuta «Adagio». Poi tutto riprende con più forza fino alla fine.\n\nPer suonarlo: il motivo deve essere sempre netto e deciso, con le corone tenute a lungo; i contrasti tra fortissimo e piano sono improvvisi; serve energia ritmica dall'inizio alla fine."},
];

// ------------------------------------------------------------------ from the letters to a score

function hashId(s) {
  let h = 2166136261;
  for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(36);
}

function parseVoice(src, where, ids) {
  const out = [];
  let dyn = '', art = [], tp = null;
  for (const tok of src.trim().split(/\s+/).filter(Boolean)) {
    if (tok === 'R') { out.push({ id: ids(), d: 0, r: 1 }); continue; }
    if (tok[0] === '!') { dyn = tok.slice(1); continue; }
    if (tok[0] === '^') { art.push(tok.slice(1)); continue; }
    if (tok === '(3') { tp = [3, 2, ids()]; continue; }
    if (tok === ')') { tp = null; continue; }
    const m = /^(r|(?:[A-G](?:##|#|bb|b)?\d\+?)+)(w|h|q|e|s|t|\d+)(\.*)(~?)$/.exec(tok);
    if (!m) throw new Error(`${where}: what is «${tok}»?`);
    const d = L[m[2]] || +m[2], dt = m[3].length, e = { id: ids(), d };
    if (dt) e.dt = dt;
    if (m[1] === 'r') e.r = 1;
    else e.n = m[1].split('+').filter(Boolean).map((p) => {
      const x = /^([A-G])(##|#|bb|b)?(\d)$/.exec(p);
      if (!x) throw new Error(`${where}: what note is «${p}»?`);
      const a = { '#': 1, '##': 2, b: -1, bb: -2 }[x[2]] || 0;
      return { s: +x[3] * 7 + STEPS.indexOf(x[1]), ...(a ? { a } : {}), ...(m[4] ? { ti: 1 } : {}) };
    });
    if (tp) e.tp = [...tp];
    if (dyn && !e.r) { e.dyn = dyn; dyn = ''; }
    if (art.length && !e.r) { e.art = art; art = []; }
    out.push(e);
  }
  return out;
}

function build(p) {
  let n = 0;
  const ids = () => hashId(p.key).slice(0, 4) + (n++).toString(36);
  const parts = p.parts.map((x, i) => {
    const ins = INSTRUMENT[x.ins];
    if (!ins) throw new Error(`${p.key}: no instrument ${x.ins}`);
    return { id: 'p' + (i + 1), name: x.name ?? ins[2], abbr: ins[4], ins: ins[0], staves: (x.staves || ins[5]).map((c) => ({ clef: c })), tr: ins[7], vol: .8 };
  });
  const text = [p.desc, p.about ? 'Questa trascrizione. ' + p.about : ''].filter(Boolean).join('\n\n');
  if (text.length > 4000) throw new Error(`${p.key}: the description is ${text.length} letters, more than 4000`);
  const settings = cleanSettings({ composer: p.composer, desc: text, parts, page: { size: 'a4', sp: 1.75 } });
  const staves = Object.entries(p.music).map(([k, src]) => [parts[+k.split('.')[0]].id + '.' + k.split('.')[1], src.split('|')]);
  const count = staves[0][1].length;
  for (const [k, list] of staves) if (list.length !== count) throw new Error(`${p.key}: ${k} has ${list.length} measures, not ${count}`);
  const all = parts.flatMap((x) => x.staves.map((_, i) => x.id + '.' + i));
  for (const k of all) if (!staves.some(([s]) => s === k)) staves.push([k, Array(count).fill('R')]);
  const full = measureTicks(p.ts), items = [];
  for (let i = 0; i < count; i++) {
    const len = i === 0 && p.pickup ? p.pickup : full;
    const m = { id: ids(), t: 'm', s: {} };
    if (i === 0) {
      m.ts = [...p.ts]; m.key = p.keySig;
      m.tempo = { bpm: p.bpm, bu: p.unit ? p.unit[0] : 4, ...(p.unit?.[1] ? { dot: 1 } : {}), ...(p.tempo ? { text: p.tempo } : {}) };
      if (p.pickup) m.pu = p.pickup;
    }
    Object.assign(m, p.bars?.[i] || {});
    if (i === count - 1) m.bl = 'final';
    for (const [k, list] of staves) {
      const voices = list[i].split('//').map((v, j) => parseVoice(v, `${p.key} ${k} m${i + 1} v${j + 1}`, ids));
      for (const [j, v] of voices.entries()) {
        const sum = v.reduce((a, e) => a + (e.d ? ticksOf(e) : len), 0);
        if (sum !== len) throw new Error(`${p.key} ${k} measure ${i + 1} voice ${j + 1}: ${sum} ticks, not ${len}`);
      }
      m.s[k] = voices;
    }
    items.push(m);
  }
  const clean = cleanItems(items);
  if (clean.length !== items.length) throw new Error(`${p.key}: measures lost in cleaning`);
  return { key: p.key, title: p.title, composer: p.composer, era: p.era, genre: p.genre, level: p.level, about: text, settings, items: clean };
}

/** An imported piece: its score from library-src, the parts named, every voice of every measure as long as the measure. */
function buildImported(p) {
  const src = JSON.parse(fs.readFileSync(path.join(HERE, 'library-src', p.key + '.json'), 'utf8'));
  const text = [p.desc, p.about ? 'Questa trascrizione. ' + p.about : ''].filter(Boolean).join('\n\n');
  if (text.length > 4000) throw new Error(`${p.key}: the description is ${text.length} letters, more than 4000`);
  if (src.settings.parts.length !== p.parts.length) throw new Error(`${p.key}: ${src.settings.parts.length} parts, not ${p.parts.length}`);
  const parts = src.settings.parts.map((x, i) => ({ ...x, ins: p.parts[i].ins, name: p.parts[i].name, abbr: INSTRUMENT[p.parts[i].ins][4] }));
  const settings = cleanSettings({ ...src.settings, composer: p.composer, copy: '', desc: text, parts });
  const items = cleanItems(src.items);
  if (items.length !== src.items.length) throw new Error(`${p.key}: items lost in cleaning`);
  for (const x of walk(items, settings)) for (const [k, vs] of Object.entries(x.m.s || {})) vs.forEach((v, j) => {
    const sum = v.reduce((a, e) => a + (e.d ? ticksOf(e) : x.len), 0);
    if (v.length && sum !== x.len) throw new Error(`${p.key} ${k} measure ${x.num} voice ${j + 1}: ${sum} ticks, not ${x.len}`);
  });
  return { key: p.key, title: p.title, composer: p.composer, era: p.era, genre: 'classical', level: p.level, about: text, settings, items };
}

// the picture of each piece in the Catalogue and in its link previews (og.php): the top of its first page, as the app makes
// it (thumbnail() of assets/files.js, run in a browser on lib/library/<key>.json), kept in tools/library-src/thumbs/<key>.txt
const THUMBS = path.join(path.dirname(new URL(import.meta.url).pathname), 'library-src', 'thumbs');
const thumbOf = (key) => { const f = path.join(THUMBS, key + '.txt'); const u = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : ''; return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(u) ? u : undefined; };
const out = [...PIECES.map(build), ...IMPORTED.map(buildImported)].map((x) => ({ ...x, thumb: thumbOf(x.key) }));
// one file a piece (the server reads one at a time: a quartet is megabytes), and an index of their keys and hashes, for
// the server to know which pieces there are, and which changed, without reading them (lib/library.php)
fs.mkdirSync(PIECE_DIR, { recursive: true });
const index = [];
for (const x of out) {
  const json = JSON.stringify(x) + '\n';
  fs.writeFileSync(path.join(PIECE_DIR, x.key + '.json'), json);
  index.push({ key: x.key, hash: crypto.createHash('sha256').update(json).digest('hex').slice(0, 16) });
}
fs.writeFileSync(OUT, JSON.stringify({ pieces: index }, null, 1) + '\n');
// the files of a piece no longer in the library go too
for (const [dir, ext] of [[FILES, '.savsco'], [PIECE_DIR, '.json']]) for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (f.endsWith(ext) && !out.some((x) => x.key + ext === f)) fs.rmSync(path.join(dir, f));
console.log(`${out.length} pieces, ${out.reduce((a, x) => a + x.items.length, 0)} measures → ${path.relative(process.cwd(), OUT)}`);
// the .savsco of each piece (files.js, makeSavsco): the same file the app downloads, opened again exactly as it is
fs.mkdirSync(FILES, { recursive: true });
for (const x of out) {
  const json = JSON.stringify({ format: 'savsco', version: 1, app: 'SavScores', exported: '2026-12-21T00:00:00.000Z', title: x.title, settings: x.settings, items: x.items });
  const file = path.join(FILES, x.key + '.savsco');
  let same = false;
  if (fs.existsSync(file)) try { same = text(await (await unzip(fs.readFileSync(file))).get('score.json')()) === json; } catch { /* written again */ }
  if (!same) fs.writeFileSync(file, Buffer.from(await (await zip([['mimetype', SAVSCO, { store: true }], ['score.json', json]], SAVSCO)).arrayBuffer()));
  console.log(`  ${x.key.padEnd(28)} ${String(x.items.length).padStart(3)} measures  library/${x.key}.savsco${same ? '' : ' (written)'}`);
}
