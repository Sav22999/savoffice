#!/usr/bin/env node
/*
 * SavScores — the library of SavScores: scores of works in the public domain, written out here by hand (our own
 * transcriptions, released under CC0 like everything in the Catalogue), and published in the Catalogue by an
 * administrator from SavOffice Admin (SavScores › Catalogue › Library: master.library, lib/library.php).
 *
 *   node savscores/tools/library.mjs        writes savscores/lib/library.json (checks every measure first) and a .savsco of
 *                                            each piece in savscores/library/ (written again only when its score changed)
 *
 * A piece: {key, title, composer, era, genre, level, desc (the explanation of the piece: its story, what it means, how to
 * play it; paragraphs apart by a blank line), about (what this transcription holds), parts: [{ins, staves: [clef…], name}], key, ts, bpm, unit,
 * tempo, pickup (ticks), music: {'<part>.<staff>': 'measure | measure | …'}, bars: {measure index: {rs, re, volta, bl}}}.
 * A measure: its events, a voice after another one with //. An event: C4q, F#5e., Bb3h~ (tied), C4+E4+G4w (a chord),
 * rq (a rest), R (a rest as long as the measure); !p a dynamic, ^ferm an articulation for the next event; (3 … ) a triplet.
 * Every voice of every measure must be as long as the measure (the upbeat: pickup): the script stops otherwise.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS, cleanItems, cleanSettings, INSTRUMENT, measureTicks, ticksOf } from '../assets/model.js';
import { zip, unzip, text } from '../assets/zip.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '../lib/library.json');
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
    key: 'beethoven-fur-elise', desc: "«Per Elisa» è la Bagatella in la minore WoO 59, che Ludwig van Beethoven scrisse nel 1810. Non fu pubblicata in vita: la fece conoscere Ludwig Nohl nel 1867, da un manoscritto che poi è andato perduto. Chi fosse «Elisa» non si sa con certezza: forse Therese Malfatti, che Beethoven voleva sposare (il nome sarebbe stato letto male), forse la cantante Elisabeth Röckel.\n\nIl brano è un piccolo rondò: il tema che tutti conoscono, il dondolio tra mi e re diesis, torna tre volte, separato da due episodi di carattere diverso, uno più sereno in fa maggiore e uno più agitato su una nota ribattuta al basso.\n\nPer suonarlo: il tema va leggero e cantabile, «poco moto», senza correre; gli arpeggi passano da una mano all'altra senza buchi. Il pedale si cambia a ogni armonia, perché il la minore e il mi maggiore non si mescolino.", title: 'Per Elisa (Für Elise), prima parte', composer: 'Ludwig van Beethoven', era: '1810', genre: 'classical', level: 2,
    about: 'Il tema della Bagatella in la minore WoO 59, con il suo ritornello e le due volte: la parte che tutti conoscono. Le due sezioni centrali non sono incluse.',
    parts: [{ ins: 'piano' }], keySig: 0, ts: [3, 8], bpm: 56, unit: [4, 1], tempo: 'Poco moto', pickup: 240,
    music: {
      '0.0': '!pp E5s D#5s | E5s D#5s E5s B4s D5s C5s | A4e r16 C4s E4s A4s | B4e r16 E4s G#4s B4s | C5e r16 E4s E5s D#5s | E5s D#5s E5s B4s D5s C5s | A4e r16 C4s E4s A4s | B4e r16 E4s C5s B4s | A4e r8 E5s D#5s | ^ferm A4q.',
      '0.1': 'r8 | R | A2s E3s A3s r16 r8 | E2s E3s G#3s r16 r8 | A2s E3s A3s r16 r8 | R | A2s E3s A3s r16 r8 | E2s E3s G#3s r16 r8 | A2s E3s A3s r16 r8 | ^ferm A2+A3q.',
    },
    bars: { 1: { rs: 1 }, 8: { volta: '1.', re: 2 }, 9: { volta: '2.' } },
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
    key: 'pachelbel-canon-d', desc: "Il Canone in re maggiore fa parte del «Canone e giga» per tre violini e basso continuo di Johann Pachelbel, organista tedesco che fu maestro del fratello maggiore di Bach. La data è incerta (tra il 1680 e il 1706). Dimenticato per secoli, fu pubblicato di nuovo nel 1919 e diventò famosissimo dopo un'incisione del 1968; oggi si suona spesso ai matrimoni.\n\nIl brano è costruito su un basso ostinato: otto note che si ripetono identiche per tutto il pezzo, ventotto volte. Sopra, i tre violini suonano la stessa melodia in canone, ciascuno entrando due battute dopo l'altro, con figure sempre più fitte: minime, semiminime, crome, semicrome.\n\nPer suonarlo: il basso tranquillo e regolare, senza accenti; i violini cantabili, attenti ad ascoltarsi, perché la bellezza sta nell'intreccio delle voci.", title: 'Canone in Re maggiore (inizio)', composer: 'Johann Pachelbel', era: '1680 circa', genre: 'classical', level: 2,
    about: 'Il basso ostinato di due battute e la prima voce dei violini nelle prime tre variazioni (minime, semiminime, crome), con un accordo finale. Nell’originale tre violini entrano in canone, a due battute l’uno dall’altro.',
    parts: [{ ins: 'violin' }, { ins: 'cello' }], keySig: 2, ts: [4, 4], bpm: 60, tempo: 'Adagio',
    music: {
      '0.0': 'R | R | !p F#5h E5h | D5h C#5h | B4h A4h | B4h C#5h | D5q C#5q B4q A4q | G4q F#4q G4q E4q | D4e F#4e A4e G4e F#4e D4e F#4e E4e | D4e B3e D4e A4e G4e B4e A4e G4e | ^ferm F#4w',
      '1.0': '!p D3q A2q B2q F#2q | G2q D2q G2q A2q | D3q A2q B2q F#2q | G2q D2q G2q A2q | D3q A2q B2q F#2q | G2q D2q G2q A2q | D3q A2q B2q F#2q | G2q D2q G2q A2q | D3q A2q B2q F#2q | G2q D2q G2q A2q | ^ferm D3w',
    },
  },
  {
    key: 'grieg-mountain-king', desc: "Edvard Grieg scrisse le musiche di scena per il «Peer Gynt» di Henrik Ibsen, rappresentato a Christiania (l'odierna Oslo) nel 1876. In questa scena il giovane Peer è entrato nella sala del re dei troll, sotto la montagna, e i troll lo circondano minacciosi. Grieg ne raccolse poi le pagine migliori nella Suite n. 1, op. 46 (1888).\n\nIl brano è tutto in un tema di quattro battute, ripetuto molte volte: comincia pianissimo nei registri gravi, poi passa a tutta l'orchestra, sempre più forte e sempre più veloce, fino a un finale furioso in cui i troll si scagliano su Peer. Grieg stesso non lo amava: scrisse che «puzzava» di folklore norvegese, eppure è diventato una delle sue musiche più note.\n\nPer suonarlo: le note staccate e misteriose all'inizio, poi a ogni ripetizione un po' più forte e un po' più svelto, come una corsa.", title: 'Nell’antro del re della montagna (tema)', composer: 'Edvard Grieg', era: '1875', genre: 'classical', level: 2,
    about: 'Dalle musiche di scena per il Peer Gynt di Ibsen, op. 23 (poi nella Suite n. 1, op. 46): il tema che all’inizio suonano i fagotti, piano e marcato, da ripetere sempre più forte e più veloce.',
    parts: [{ ins: 'bassoon' }], keySig: 2, ts: [4, 4], bpm: 104, tempo: 'Alla marcia e molto marcato',
    music: {
      '0.0': '!pp B2e C#3e D3e E3e F#3e D3e F#3q | F3e C#3e F3q E3e C3e E3q | B2e C#3e D3e E3e F#3e D3e F#3e B3e | A3e F#3e D3e F#3e A3h',
    },
    bars: { 0: { rs: 1 }, 3: { re: 2 } },
  },
  {
    key: 'beethoven-fifth-opening', desc: "Beethoven lavorò alla Sinfonia n. 5 in do minore, op. 67, tra il 1804 e il 1808 e la presentò a Vienna il 22 dicembre 1808, in un concerto lunghissimo dove fu eseguita per la prima volta anche la Sesta. È forse la sinfonia più famosa di sempre: un viaggio dal do minore cupo dell'inizio al do maggiore trionfale del finale.\n\nTutto nasce da quattro note, tre brevi e una lunga, ripetute subito un tono sotto. Il suo primo biografo raccontò che Beethoven le avrebbe descritte come «il destino che bussa alla porta», ma la storia è probabilmente inventata. Durante la Seconda guerra mondiale il ritmo breve-breve-breve-lunga, che in codice Morse è la lettera V, divenne il segnale della vittoria nelle trasmissioni della BBC.\n\nPer suonarlo: fortissimo, deciso, tutti insieme; le corone (i segni sopra le note lunghe) chiedono di tenere il suono finché non lo si decide: è il direttore, o chi suona, a scegliere quanto.", title: 'Sinfonia n. 5 in do minore, op. 67 (inizio)', composer: 'Ludwig van Beethoven', era: '1808', genre: 'classical', level: 1,
    about: 'Le prime cinque battute: il motivo di quattro note e la sua ripetizione un tono sotto, con le due corone. Per pianoforte, la mano sinistra un’ottava sotto, come gli archi gravi.',
    parts: [{ ins: 'piano' }], keySig: -3, ts: [2, 4], bpm: 108, unit: [2], tempo: 'Allegro con brio',
    music: {
      '0.0': '!ff r8 G4e G4e G4e | ^ferm Eb4h | r8 F4e F4e F4e | D4h~ | ^ferm D4h',
      '0.1': '!ff r8 G3e G3e G3e | ^ferm Eb3h | r8 F3e F3e F3e | D3h~ | ^ferm D3h',
    },
  },
  {
    key: 'mozart-kleine-nachtmusik', desc: "Mozart completò la Serenata n. 13 in sol maggiore, K. 525, a Vienna il 10 agosto 1787, mentre scriveva il Don Giovanni. Nel catalogo delle sue opere la chiamò lui stesso «Eine kleine Nachtmusik», cioè «una piccola serenata». Non sappiamo per chi o per quale occasione la scrisse; fu pubblicata solo nel 1827, dopo la sua morte. È per archi, e oggi ha quattro movimenti: un quinto, un minuetto, è andato perduto.\n\nL'inizio è un segnale che tutti riconoscono: gli archi all'unisono salgono sulle note dell'accordo di sol maggiore e poi rispondono con quelle dell'accordo di re, come una domanda e una risposta. Subito dopo la musica si fa più cantabile, ma il tono resta quello di una festa all'aperto, elegante e allegra.\n\nPer suonarlo: brillante e preciso, le note brevi ben staccate, le pause rispettate: sono parte del ritmo quanto le note.", title: 'Eine kleine Nachtmusik, K. 525 (inizio)', composer: 'Wolfgang Amadeus Mozart', era: '1787', genre: 'classical', level: 1,
    about: 'Le prime quattro battute del primo movimento (Allegro), che gli archi suonano all’unisono: qui per violino.',
    parts: [{ ins: 'violin' }], keySig: 1, ts: [4, 4], bpm: 132, tempo: 'Allegro',
    music: {
      '0.0': '!f G4q r8 D4e G4q r8 D4e | G4e D4e G4e B4e D5h | C5q r8 A4e C5q r8 A4e | C5e A4e F#4e A4e D4h',
    },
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
  {
    key: 'satie-gymnopedie-1', desc: "Erik Satie pubblicò le tre Gymnopédies per pianoforte nel 1888, a ventidue anni, mentre suonava in un cabaret di Montmartre. Il titolo viene dalle «gimnopedie», feste dell'antica Sparta in cui i giovani danzavano nudi; Satie lo scelse forse per il suo suono antico e misterioso. Nel 1897 Claude Debussy, suo amico, ne orchestrò due.\n\nLa musica va contro gli eccessi del pianismo romantico: un accompagnamento che dondola sempre uguale, un basso e un accordo, e sopra una melodia semplice e malinconica, senza sviluppi né colpi di scena. L'indicazione è «Lent et douloureux», lento e doloroso.\n\nPer suonarla: molto lento e calmo, la melodia appena più in rilievo dell'accompagnamento, il pedale che lega il basso all'accordo; nessun rubato marcato.", title: 'Gymnopédie n. 1 (inizio)', composer: 'Erik Satie', era: '1888', genre: 'classical', level: 1,
    about: 'Le prime dodici battute: le quattro di introduzione, con il basso e l’accordo che si alternano, e la prima frase della melodia.',
    parts: [{ ins: 'piano' }], keySig: 2, ts: [3, 4], bpm: 66, tempo: 'Lent et douloureux',
    music: {
      '0.0': 'R | R | R | R | rq !p F#5q A5q | G5q F#5q C#5q | B4q C#5q D5q | A4h. | F#4h.~ | F#4h.~ | F#4h.~ | F#4h.',
      '0.1': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (i % 2 ? '!pp rq A3+C#4+F#4h // D2h.' : '!pp rq B3+D4+F#4h // G2h.').replace(i ? '!pp ' : '', '')).join(' | '),
    },
  },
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

const out = PIECES.map(build);
fs.writeFileSync(OUT, JSON.stringify(out) + '\n');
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
