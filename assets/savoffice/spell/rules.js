/**
 * What is wrong in a text beyond its spelling: grammar (an article that does not go with its noun, «ha» without its h, a verb
 * that needs another mood) and style (a space before a comma, a word written twice). Rules, not guesses: each one looks for a
 * mistake that is nearly always a mistake, and says nothing when in doubt. One list for each language, plus the ones for all.
 *
 *   check(text, 'it') → [{ from, to, kind: 'grammar' | 'style', id, fix: ['…'], why: [English, Italian] }]
 *
 * To add one: [id, kind, /re/, (match) => fix | [fixes] | null (not this time), [why in English, in Italian]]. The part of the
 * match to mark is the group named «x», or all of it.
 */
const V = 'aeiouàèéìòùAEIOUÀÈÉÌÒÙ';
const W0 = '(?<![\\p{L}\\p{N}\'’])', W1 = '(?![\\p{L}\\p{N}\'’])';
const re = (s, f = 'giu') => new RegExp(s.replace(/<</g, W0).replace(/>>/g, W1), f);
/** The same capitals as the word replaced. */
const as = (like, s) => (like.length > 1 && like === like.toUpperCase() && like !== like.toLowerCase() ? s.toUpperCase() : like[0] !== like[0].toLowerCase() ? s[0].toUpperCase() + s.slice(1) : s);

// ---------------------------------------------------------------- every language
const ALL = [
  ['twice', 'style', re('<<(?<w>\\p{L}{2,})(?<x>[ \\u00a0]+\\k<w>)>>'), (m, lang) => { const second = m.groups.x.trim(); return second !== second.toLowerCase() || (TWICE[lang] || []).includes(second) ? null : ''; }, ['The same word twice.', 'La stessa parola scritta due volte.']],
  ['spaces', 'style', /(?<=\S)(?<x> {2,})(?=\S)/gu, () => ' ', ['More than one space.', 'Più di uno spazio.']],
  ['before', 'style', /(?<=[\p{L}\p{N})»”"])(?<x>[ \u00a0]+)(?=[,.;:!?](?:\s|$))/gu, (m, lang) => (lang === 'fr' ? null : ''), ['No space before a punctuation mark.', 'Niente spazio prima della punteggiatura.']],
  ['after', 'style', /(?<=\p{L}{2})(?<x>[,;])(?=\p{L}{2})/gu, (m) => m[0] + ' ', ['A space after the punctuation mark.', 'Serve uno spazio dopo la punteggiatura.']],
  ['inside', 'style', /\((?<x> +)(?=\S)|(?<=\S)(?<x2> +)(?=\))/gu, () => '', ['No space inside the brackets.', 'Niente spazio dentro le parentesi.']],
  ['commas', 'style', /(?<x>,{2,}|;{2,})/gu, (m) => m[0][0], ['One is enough.', 'Ne basta uno.']],
];
const TWICE = {
  it: ['piano', 'pian', 'via', 'quasi', 'man', 'mano', 'appena', 'subito', 'molto', 'poco', 'ben', 'zitto', 'zitta', 'solo', 'sola', 'passo', 'così', 'ora', 'giù', 'su', 'mai', 'no', 'sì', 'bla', 'ah', 'eh', 'oh', 'ciao', 'bello', 'bella', 'lemme', 'nel', 'uno', 'terra', 'faccia', 'corpo', 'tanto', 'poi', 'pari', 'lento', 'fitto'],
  en: ['that', 'had', 'very', 'so', 'no', 'bye', 'blah', 'ha', 'really', 'many', 'long', 'again', 'now', 'night', 'knock', 'yes', 'hey', 'there', 'her'],
  fr: ['nous', 'vous', 'très', 'non', 'si', 'petit', 'bla'], de: ['die', 'der', 'das', 'sie', 'den', 'dem', 'sehr', 'nein', 'ja'], es: ['muy', 'no', 'sí', 'bla', 'casi'],
};

// ---------------------------------------------------------------- Italian
const PART = '(?:stat[oaie]|fatt[oaie]|dett[oaie]|avut[oaie]|vist[oaie]|pres[oaie]|mess[oaie]|scritt[oaie]|lett[oaie]|chiest[oaie]|decis[oaie]|dat[oaie]|andat[oaie]|venut[oaie]|potut[oaie]|volut[oaie]|dovut[oaie]|saput[oaie]|capit[oaie]|sentit[oaie]|trovat[oaie]|portat[oaie]|mangiat[oaie]|parlat[oaie]|comprat[oaie]|ricevut[oaie]|inviat[oaie]|mandat[oaie]|chiamat[oaie]|lasciat[oaie]|iniziat[oaie]|finit[oaie]|vint[oaie]|pers[oaie]|apert[oaie]|chius[oaie]|risposto|deciso|perso|scelt[oaie]|bevut[oaie]|dormito|lavorat[oaie]|studiat[oaie]|pagat[oaie]|perdut[oaie]|cambiat[oaie]|aiutat[oaie]|pensat[oaie])';
// feminine words that begin with a vowel, common after «un»: here the apostrophe is needed
const FEM = 'altra|amica|ora|ex|idea|opera|estate|isola|erba|arma|anima|aula|auto|azienda|agenzia|area|asta|unione|unità|uscita|università|urgenza|esperienza|esigenza|età|epoca|escursione|eccezione|edizione|emozione|energia|emergenza|equipe|insalata|informazione|intervista|iniziativa|impresa|immagine|importanza|influenza|indagine|infanzia|installazione|introduzione|invenzione|istanza|istruzione|occasione|offerta|operazione|opinione|opportunità|ombra|onda|oca|orchestra|organizzazione|ospite|attività|attenzione|aggiunta|analisi|applicazione|app|arancia|arte|assemblea|assenza|associazione|attesa|attrice|autrice|autostrada|avventura|azione|alternativa|ambulanza|analista|anteprima|antenna|aquila|unghia|usanza|utente|uva|elezione|elica|entrata|enciclopedia|esperta|esercitazione|espressione|etichetta';
const FEM_BOTH = ['ex', 'ospite', 'utente', 'analista', 'arte', 'arma'];
const MASC = 'altro|amico|uomo|anno|euro|esempio|errore|elenco|elemento|esame|evento|esercizio|edificio|effetto|esperto|esperimento|accordo|aereo|aiuto|albergo|albero|album|angolo|animale|annuncio|appartamento|appuntamento|argomento|articolo|artista|aspetto|attimo|atto|attore|aumento|autobus|autore|avvocato|avviso|incontro|incidente|indirizzo|inizio|insegnante|interesse|intervento|invito|impegno|impiegato|imprevisto|incarico|indizio|ingegnere|ingresso|obiettivo|oggetto|occhio|ordine|orario|ospedale|ostacolo|odore|ufficio|unico|uso|uovo|utile|ultimo|uccello';
const LO = '(?:s[bcdfglmnpqrtv]|z|gn|ps|pn|x|y(?!\\p{L}*[aeiou]{2}))';
const LO_NOT = /^(?:scritto|sms|sbi)$/i;
const ART = { il: 'lo', del: 'dello', al: 'allo', dal: 'dallo', nel: 'nello', sul: 'sullo', un: 'uno', i: 'gli', dei: 'degli', ai: 'agli', dai: 'dagli', nei: 'negli', sui: 'sugli', quel: 'quello', quei: 'quegli', bel: 'bello' };
const IT = [
  ['quale', 'grammar', re('<<(?<x>(?<q>qual|tal)[\'’](?=è|e>>|era))'), (m) => m.groups.q + ' ', ['«qual è» has no apostrophe.', '«Qual è» si scrive senza apostrofo.']],
  ['po', 'grammar', re('(?<![\\p{L}\\p{N}\'’])(?<x>pò)(?![\\p{L}\\p{N}\'’])'), (m) => as(m[0], 'po’'), ['«po’» is short for «poco»: an apostrophe, not an accent.', '«Po’» è il troncamento di «poco»: apostrofo, non accento.']],
  ['un_f', 'grammar', re('<<(?<x>un) (?<n>' + FEM + ')>>'), (m) => (FEM_BOTH.includes(m.groups.n.toLowerCase()) ? null : { to: 1, s: m.groups.x + '’' }), ['Before a feminine word that begins with a vowel: «un’».', 'Davanti a un nome femminile che inizia per vocale: «un’», con l’apostrofo.']],
  ['un_m', 'grammar', re('<<(?<x>un[\'’])(?=(?:' + MASC + ')>>)'), (m) => m[0].slice(0, 2) + ' ', ['Before a masculine word «un» has no apostrophe.', 'Davanti a un nome maschile «un» non vuole l’apostrofo.']],
  ['lo', 'grammar', re('<<(?<x>il|del|al|dal|nel|sul|un|dei|ai|dai|nei|sui|quel|quei|i) (?=(?<n>' + LO + '\\p{L}{2,}))'), (m, l, t) => { const n = t.slice(m.index + m[0].length).match(/^[\p{L}]+/u)[0]; return LO_NOT.test(n) || (n[0] !== n[0].toLowerCase()) ? null : { len: m.groups.x.length, s: as(m.groups.x, ART[m.groups.x.toLowerCase()]) }; }, ['Before s + consonant, z, gn, ps: «lo», «gli», «uno».', 'Davanti a s + consonante, z, gn, ps: «lo», «gli», «uno».']],
  ['ha', 'grammar', re('<<(?<x>a|o|ai|anno) (?=(?:già |mai |sempre |appena |anche |ancora )?(?<p>' + PART + ')>>)'), (m, l, t) => {
    const w = m.groups.x.toLowerCase(), p = m.groups.p.toLowerCase(), before = t.slice(0, m.index).trimEnd();
    // «a» + a noun («a stati», «ai fatti», «ai dati»), «o» between two participles («fatto o detto»), «l’anno preso»
    if (!/o$/.test(p) || m.groups.p !== p || w === 'ai' && /^(?:fatto|dato|stato)$/.test(p)) return null;
    if (w === 'o' && (!/(?:^|[.!?])$|\b(?:ti|lo|ne|vi|mi|l['’]|non|che|io|gli|le|ci)$/i.test(before) || /(?:to|so)$/i.test(before))) return null;
    if (w === 'a' && /^(?:stato|fatto|dato|messo|preso|perso)$/.test(p) && !/\b(?:mi|ti|ci|vi|lo|la|si|non|lui|lei|che|chi|ne|gli|le|l['’])$/i.test(before)) return null;
    if (w === 'anno' && /\b(?:l['’]|un|ogni|questo|quell['’]|scorso|qualche|dell['’]|all['’]|nell['’]|dall['’]|primo|secondo|terzo|ultimo|stesso|\d)$/i.test(before)) return null;
    return { len: m.groups.x.length, s: as(m.groups.x, { a: 'ha', o: 'ho', ai: 'hai', anno: 'hanno' }[w]) };
  }, ['The verb «avere» needs its h: ho, hai, ha, hanno.', 'È il verbo avere: ho, hai, ha, hanno, con l’h.']],
  ['se_cond', 'grammar', re('(?:^|[.!?,;] )(?:(?:ma|e|anche|solo|come) )?<<se (?:(?:io|tu|lui|lei|noi|voi|loro|non|ci|lo|la|mi|ti|si|ne) ){0,2}(?<x>sar(?:ei|esti|ebbe|emmo|este|ebbero)|avr(?:ei|esti|ebbe|emmo|este|ebbero)|dovr(?:ei|esti|ebbe|emmo|este|ebbero)|vorr(?:ei|esti|ebbe|emmo|este|ebbero)|far(?:ei|esti|ebbe|emmo|este|ebbero))>>'), (m) => {
    const x = m.groups.x.toLowerCase(), root = [['sar', 'fo'], ['avr', 'ave'], ['dovr', 'dove'], ['vorr', 'vole'], ['far', 'face']].find((r) => x.startsWith(r[0]));
    return root[1] + { ei: 'ssi', esti: 'ssi', ebbe: 'sse', emmo: 'ssimo', este: root[0] === 'sar' ? 'ste' : 'ste', ebbero: 'ssero' }[x.slice(root[0].length)];
  }, ['After «se» of a condition: the subjunctive (se fossi, se avessi).', 'Dopo il «se» di un’ipotesi ci vuole il congiuntivo: se fossi, se avessi.']],
  ['a_me_mi', 'style', re('<<(?<x>a (?:me mi|te ti))>>'), (m) => { const mi = m[0].slice(-2).toLowerCase(); return as(m[0], mi); }, ['«a me» and «mi» say the same thing.', '«A me» e «mi» dicono la stessa cosa: basta uno dei due.']],
  ['ma_pero', 'style', re('<<(?<x>ma però)>>'), (m) => [as(m[0], 'ma'), as(m[0], 'però')], ['«ma» and «però» say the same thing.', '«Ma» e «però» dicono la stessa cosa: basta uno dei due.']],
  ['ce', 'grammar', re('<<(?<x>c[\'’]e|cè)>>'), (m) => as(m[0], 'c’è'), ['«c’è» is «ci è»: apostrophe and accent.', '«C’è» sta per «ci è»: apostrofo e accento.']],
  ['all', 'grammar', re('<<(?<x>al|dal|nel|sul|del)(?=[\'’][aeiouàèéìòùh]\\p{L}+)'), (m) => as(m[0], m[0] + 'l'), ['Before a vowel: all’, dell’, nell’ with two l.', 'Davanti a vocale: all’, dell’, nell’, con due l.']],
  ['ce_ne', 'grammar', re('<<(?<x>c[\'’](?=n[\'’]è>>))'), (m) => as(m[0], 'ce '), ['It is written «ce n’è».', 'Si scrive «ce n’è».']],
  ['ne_ne', 'grammar', re('<<(?<x>né[\'’])>>'), () => 'né', ['«né» has no apostrophe.', '«Né» non vuole l’apostrofo.']],
  ['da', 'grammar', re('<<(?:mi|ti|ci|vi|gli|si|non|me lo|te lo|ce lo|lui|lei) (?<x>da) (?=(?:un|una|uno|il|la|lo|fastidio|noia|ragione|retta|sempre|molto|tutto)>>)'), (m, l, t) => (/^(?:lui|lei|non)/i.test(m[0]) && /^(?:il|la|lo|sempre|molto|tutto|un|una|uno)\b/i.test(t.slice(m.index + m[0].length)) ? null : 'dà'), ['The verb «dare» has an accent: dà.', 'Voce del verbo dare: «dà», con l’accento.']],
  ['li', 'style', re('<<(?<x>(?<w>stò|stà|fà|fù|sà|quì|quà|sù|dò|và|nò|trè|blù|rè))>>'), (m) => as(m[0], m[0].toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')), ['This word has no accent.', 'Questa parola non vuole l’accento.']],
  ['accent_e', 'grammar', re('<<(?<x>e[\'’](?= \\p{Ll}))'), (m) => as(m[0], 'è'), ['The verb is written with the accent: è.', 'Il verbo si scrive con l’accento: è.']],
  ['cap_e', 'style', re('<<(?<x>E[\'’](?= \\p{Ll}))', 'gu'), () => 'È', ['The capital has the accent too: È.', 'Anche la maiuscola ha l’accento: È.']],
  ['daccordo', 'grammar', re('<<(?<x>d accordo|daccordo)>>'), (m) => as(m[0], 'd’accordo'), ['It is written «d’accordo».', 'Si scrive «d’accordo».']],
  ['aposto', 'grammar', re('<<(?<x>(?:tutto|è|sono|sei|metti|mettere) apposto)>>'), (m) => m[0].replace(/apposto$/i, 'a posto'), ['In order: «a posto», two words.', 'In ordine: «a posto», staccato.']],
  ['piu_migliore', 'grammar', re('<<(?<x>più (?<w>migliore|peggiore|migliori|peggiori|maggiore|minore))>>'), (m) => m.groups.w, ['Already a comparative: without «più».', 'È già un comparativo: senza «più».']],
];

// ---------------------------------------------------------------- English
const AN_NOT = /^(?:uni(?!n|m)|use|usu|usa|util|euro|eu[lp]|ewe|one|once|ubiq|uk|url|usb|ufo|us\b|ur[aeio]n)/i, AN_YES = /^(?:hour|honest|honou?r|heir)/i;
const EN = [
  ['a_an', 'grammar', re('<<(?<x>a) (?=(?<n>[aeiou]\\p{L}+|hour\\p{L}*|honest\\p{L}*|honou?r\\p{L}*|heir\\p{L}*))'), (m, l, t) => { const n = t.slice(m.index + 2).match(/^\p{L}+/u)[0]; return AN_NOT.test(n) || (n === n.toUpperCase() && n.length < 5) || (m.index > 1 && /[A-Z]/.test(m.groups.x)) ? null : { len: 1, s: as(m.groups.x, 'an') }; }, ['Before a vowel sound: «an».', 'Davanti a un suono vocalico: «an».']],
  ['an_a', 'grammar', re('<<(?<x>an) (?=[bcdfgjklmnpqrstvwxyz]\\p{Ll}+|(?!hour|honest|hono|heir|hist)h\\p{Ll}+|uni[tvqf]|use|eur)'), (m, l, t) => (/^[A-Z]{2,}|^x-|^[b-z]\W/.test(t.slice(m.index + 3)) ? null : { len: 2, s: as(m.groups.x, 'a') }), ['Before a consonant sound: «a».', 'Davanti a un suono consonantico: «a».']],
  ['could_of', 'grammar', re('<<(?:could|should|would|must|might) (?<x>of)>>(?! course)'), () => 'have', ['«could have», not «could of».', 'Si scrive «could have», non «could of».']],
  ['i', 'grammar', re('<<(?<x>i)(?=[\'’](?:m|ve|ll|d)>>| (?:am|was|have|think|will|would|can|know|do|did|had|want|need)>>)', 'gu'), () => 'I', ['The pronoun «I» is always a capital.', 'Il pronome «I» è sempre maiuscolo.']],
  ['its', 'grammar', re('<<(?<x>its) (?=(?:a|an|the|not|been|very|just|also|really|too|so|going|important|possible|clear|time to)>>)'), (m) => ({ len: 3, s: as(m.groups.x, 'it’s') }), ['Short for «it is»: «it’s».', 'Abbreviazione di «it is»: «it’s».']],
  ['your', 'grammar', re('<<(?<x>your) (?=(?:welcome|right|wrong|going to|not|the best|a|an)>>(?!-))'), (m, l, t) => (/^(?:right|wrong|a)\s+\p{L}/iu.test(t.slice(m.index + 5)) ? null : { len: 4, s: as(m.groups.x, 'you’re') }), ['Short for «you are»: «you’re».', 'Abbreviazione di «you are»: «you’re».']],
  ['then', 'grammar', re('<<(?:more|less|better|worse|bigger|smaller|larger|faster|slower|higher|lower|older|younger|rather|other|fewer|greater|easier|later|longer) (?<x>then)>>'), () => 'than', ['To compare: «than».', 'Nei confronti: «than».']],
  ['their', 'grammar', re('<<(?<x>their|they[\'’]re) (?=(?:is|are|was|were|has been|have been|will be)>>)'), (m) => ({ len: m.groups.x.length, s: as(m.groups.x, 'there') }), ['«there is», «there are».', 'Si scrive «there is», «there are».']],
  ['alot', 'grammar', re('<<(?<x>alot)>>'), (m) => as(m[0], 'a lot'), ['Two words: «a lot».', 'Due parole: «a lot».']],
  ['doesnt', 'grammar', re('<<(?:he|she|it) (?<x>don[\'’]t)>>'), () => 'doesn’t', ['With he, she, it: «doesn’t».', 'Con he, she, it: «doesn’t».']],
  ['were', 'grammar', re('<<(?:they|we|you) (?<x>was|is|has)>>'), (m, l, t) => (/^you/i.test(m[0]) && /\b(?:with|of|to|for|and|by|from|about|at|in|on|than|or|near|between)$/i.test(t.slice(0, m.index).trimEnd()) ? null : { was: 'were', is: 'are', has: 'have' }[m.groups.x.toLowerCase()]), ['The verb does not go with its subject.', 'Il verbo non concorda con il soggetto.']],
  ['he_have', 'grammar', re('(?:^|[.!?] )(?:he|she|it) (?<x>have|are|were|do)>>'), (m) => ({ have: 'has', are: 'is', were: 'was', do: 'does' }[m.groups.x.toLowerCase()]), ['The verb does not go with its subject.', 'Il verbo non concorda con il soggetto.']],
];

// ---------------------------------------------------------------- French, German, Spanish: few, sure
const FR = [
  ['elide', 'grammar', re('<<(?<x>(?<w>le|la|de|je|ne|que|se|me|te|ce) )(?=(?:[aeiouàâéèêîôû]\\p{Ll}+|h(?:omme|eure|istoire|ôtel|abitude|iver|uile))>>)'), (m, l, t) => (/^(?:onz|oui|un\b|une\b|ou\b|et\b|yaourt|haut)/i.test(t.slice(m.index + m[0].length)) || /^ce$/i.test(m.groups.w) && !/^(?:est|était)\b/i.test(t.slice(m.index + m[0].length)) || /^(?:la|le)$/i.test(m.groups.w) && /^(?:a|ai|as|est|avait|aura)\b/i.test(t.slice(m.index + m[0].length)) ? null : m.groups.w.slice(0, -1) + '’'), ['Before a vowel: with the apostrophe.', 'Davanti a vocale: con l’apostrofo.']],
  ['si_cond', 'grammar', re('(?:^|[.!?,;] )si (?:je|tu|il|elle|on|nous|vous|ils|elles|j[\'’]) ?(?<x>serais|serait|aurais|aurait|serions|aurions|seraient|auraient)>>'), (m) => ({ serais: 'étais', serait: 'était', aurais: 'avais', aurait: 'avait', serions: 'étions', aurions: 'avions', seraient: 'étaient', auraient: 'avaient' }[m.groups.x.toLowerCase()]), ['After «si»: the imperfect.', 'Dopo «si» ci vuole l’imperfetto.']],
];
const DE = [
  ['seid', 'grammar', re('<<(?<x>seid) (?=(?:gestern|heute|\\d{4}|Jahren|Wochen|Monaten|Montag|Januar|Beginn|dem|der|einem|einer|langem|kurzem)>>)'), (m) => ({ len: 4, s: as(m.groups.x, 'seit') }), ['Of time: «seit».', 'Per il tempo: «seit».']],
  ['als_wie', 'grammar', re('<<(?:besser|größer|kleiner|mehr|weniger|schneller|höher|älter|jünger) (?<x>wie)>>'), () => 'als', ['After a comparative: «als».', 'Dopo un comparativo: «als».']],
];
const ES = [
  ['haber', 'grammar', re('<<(?:voy|vas|va|vamos|van) (?<x>haber) (?=(?:que|si|qué|cómo)>>)'), () => 'a ver', ['To see: «a ver».', 'Vedere: «a ver».']],
  ['a_ver', 'grammar', re('<<(?<x>haber) (?=(?:si|qué|cómo|cuándo|quién)>>)'), (m) => ({ len: 5, s: as(m.groups.x, 'a ver') }), ['Let’s see: «a ver».', 'Vediamo: «a ver».']],
  ['si_cond', 'grammar', re('(?:^|[.!?,;] )si (?:(?:yo|tú|él|ella|no|lo|la|me|te) ){0,2}(?<x>tendría|sería|podría|habría|haría)>>'), (m) => ({ tendría: 'tuviera', sería: 'fuera', podría: 'pudiera', habría: 'hubiera', haría: 'hiciera' }[m.groups.x.toLowerCase()]), ['After «si»: the subjunctive.', 'Dopo «si» ci vuole il congiuntivo.']],
];
export const RULES = { it: IT, en: EN, fr: FR, de: DE, es: ES };

export function check(text, lang) {
  const out = [];
  for (const [id, kind, rx, fix, why] of [...(RULES[lang] || []), ...ALL]) {
    rx.lastIndex = 0;
    for (const m of text.matchAll(rx)) {
      const x = m.groups?.x ?? m.groups?.x2 ?? m[0];
      let r;
      try { r = fix(m, lang, text); } catch { r = null; }
      if (r === null || r === undefined) continue;
      let from = m.index + (m[0] === x ? 0 : id === 'twice' ? m[0].length - x.length : m[0].lastIndexOf(x)), to = from + x.length, f = r;
      if (m[0].startsWith(x) && id !== 'twice') { from = m.index; to = from + x.length; }
      if (r && typeof r === 'object' && !Array.isArray(r)) { f = r.s; to = from + (r.len || x.length) + (r.to || 0); }
      if (out.some((o) => o.from < to && o.to > from)) continue;
      out.push({ from, to, kind, id, fix: [].concat(f), why });
    }
  }
  return out.sort((a, b) => a.from - b.from);
}

// ---------------------------------------------------------------- which language is it
const COMMON = {
  it: 'il lo la gli di che è e un una per non sono con del della dei delle nel nella al alla si come anche più ma questo questa ho ha hanno perché cosa molto dal dalla ci se quando io tu lui lei noi essere fare stato era',
  en: 'the of and to in is that it for was on are with as at be this have from or by not but what all were we when your can there an which their has will if would about you i he she they been do',
  fr: 'le la les de des et est un une du que qui dans pour pas ne sur au aux avec ce cette il elle je nous vous sont par plus mais ou été se son sa ses être avoir fait comme tout',
  de: 'der die das und ist nicht ein eine zu den dem mit von auf für im des sich auch als an es werden aus er sie wir ich hat dass bei nach wie noch nur oder aber war wird sind einen einer',
  es: 'el la los las de que y en un una es por con no para su al del se lo como más pero sus le ya o este sí porque esta son entre cuando muy sin sobre también me hasta hay donde está',
  pt: 'o a os as de que e do da em um uma para com não por mais dos das como mas ao ele se na no foi à seu sua ou quando muito nos já eu também só pelo pela até isso ela são está você',
  nl: 'de het een en van ik te dat die in is niet zijn op aan met als voor er maar om dan zou of wat mijn men dit zo door over ze bij ook tot je uit der daar naar heb hij wordt',
  pl: 'i w nie na się z do to że jest o jak co po ale za od czy tak dla już tylko ma przez jego jej są być który która było by mnie ze może ich pan sobie',
  ro: 'și în de la cu a nu este că se pe un o din pentru mai ce sunt care au sau ca fost dar prin după fi lui am al ale el ea noi foarte dacă când',
};
const SETS = Object.fromEntries(Object.entries(COMMON).map(([k, v]) => [k, new Set(v.split(' '))]));
/** The language of a paragraph: the one given, unless its small words are clearly of another. */
export function guess(text, main, among = Object.keys(COMMON)) {
  const w = text.toLowerCase().match(/\p{L}+/gu) || [];
  if (w.length < 4) return main;
  const n = {};
  for (const x of w) for (const l of among) if (SETS[l]?.has(x)) n[l] = (n[l] || 0) + 1;
  const best = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
  if (!best || best === main) return main || best;
  return n[best] >= 2 && n[best] / w.length > 0.15 && n[best] >= (n[main] || 0) * 1.6 + 1 ? best : main;
}
