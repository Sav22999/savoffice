/**
 * Ready workbooks to start from, in 5 groups. Each one is built in the language of the app (texts and the way numbers
 * are shown); the formulas are the standard English ones.
 */
import { t } from './i18n.js';
import { currencyFormat, dateFormat, toSerial } from './format.js';
import { colName, newId } from './model.js';

export const TPL_CATS = ['personal', 'work', 'school', 'plan', 'money'];
export const catName = (c) => t('tc_' + c);
export const tplName = (id) => t('tp_' + id);

const G = '#4d7c0f', GL = '#eef6e0', GM = '#d9ecc0', INK = '#1f2a17';
const H = { b: 1, bg: G, c: '#ffffff', va: 'm' }, HL = { b: 1, bg: GL, bb: 'thin ' + G }, TITLE = { b: 1, fz: 18, c: INK }, SUB = { c: '#66725c', i: 1 }, TOT = { b: 1, bt: 'medium ' + G, bg: GL };

/** A sheet from rows: each value is a number, a text, "=formula", true/false, or [value, style]. */
function sheet(name, rows, o = {}) {
  const cells = {};
  rows.forEach((row, i) => (row || []).forEach((x, j) => {
    if (x === undefined || x === null || x === '') return;
    const [v, s] = Array.isArray(x) ? x : [x, null], k = colName(j + 1 + (o.c0 || 0)) + (i + 1 + (o.r0 || 0)), c = {};
    if (typeof v === 'string' && v[0] === '=' && v.length > 1) c.f = v; else if (v !== '') c.v = v;
    if (s && Object.keys(s).length) c.s = s;
    cells[k] = c;
  }));
  const cols = {};
  (o.w || []).forEach((w, i) => { if (w) cols[colName(i + 1)] = { w }; });
  const rws = {};
  for (const [r, hh] of Object.entries(o.h || {})) rws[r] = { h: hh };
  return { id: newId(), name, cells, cols, rows: rws, merges: o.merges || [], freeze: o.freeze || { r: 0, c: 0 }, grid: o.grid !== false, cf: o.cf || [], dv: o.dv || [], charts: (o.charts || []).map((c) => ({ id: newId(), legend: true, head: true, rows: false, title: '', ...c })), filter: o.filter || null, hidden: false, color: o.color || '' };
}

/**
 * Planning an event with guests, in separate sheets that read each other: the guests (one row per invitation: a family
 * counts as its people), the summary (who comes, who has not answered, beds, parking, allergies, by group), the menus
 * (how many chose each), the proposals of venues and caterers, the beds, the tables, the schedule, the things to do,
 * the budget. kind: 'event' | 'wedding' | 'graduation' | 'dinner' — the same workbook with the sheets and the columns
 * that kind needs.
 */
function planner(kind) {
  return (L, lang, cur) => {
    const M = { nf: currencyFormat(cur, lang) }, D = { nf: dateFormat(lang) }, N = { ha: 'r' }, HR = { ...H, ha: 'r' }, HC = { ...H, ha: 'c' }, BIG = { b: 1, fz: 14, c: G, ha: 'r' };
    const wed = kind === 'wedding', din = kind === 'dinner', grad = kind === 'graduation', R1 = 5, R2 = 204; // rows of the lists
    const nm = { sum: L('Summary', 'Riepilogo'), g: L('Guests', 'Invitati'), menu: L('Menu', 'Menu'), prop: L('Proposals', 'Proposte'), beds: L('Beds', 'Alloggi'), tables: L('Tables', 'Tavoli'), plan: L('Schedule', 'Programma'), todo: L('Tasks', 'Compiti'), bud: L('Budget', 'Budget'), shop: L('Shopping', 'Spesa') };
    const yes = L('Confirmed', 'Confermato'), wait = L('Waiting', 'In attesa'), no = L('Not coming', 'Non viene');
    const groups = wed ? [L('Bride', 'Sposa'), L('Groom', 'Sposo'), L('Friends', 'Amici'), L('Colleagues', 'Colleghi')] : grad ? [L('Family', 'Famiglia'), L('Relatives', 'Parenti'), L('University', 'Università'), L('Friends', 'Amici')] : din ? [L('Family', 'Famiglia'), L('Friends', 'Amici')] : [L('Family', 'Famiglia'), L('Friends', 'Amici'), L('Colleagues', 'Colleghi'), L('Other', 'Altri')];
    const menus = din ? [L('For everyone', 'Per tutti'), L('Vegetarian', 'Vegetariano'), L('Gluten free', 'Senza glutine')] : [L('Meat', 'Carne'), L('Fish', 'Pesce'), L('Vegetarian', 'Vegetariano'), L('Gluten free', 'Senza glutine'), ...(wed ? [L('Children', 'Bambini')] : [])];
    const rooms = din ? [] : [L('Aunt’s house', 'Casa della zia'), 'Hotel Centrale', 'B&B La Corte'];
    const title = { event: L('Event planning', 'Organizzazione evento'), wedding: L('Wedding planning', 'Organizzazione matrimonio'), graduation: L('Graduation party', 'Festa di laurea'), dinner: L('Dinner planning', 'Organizzazione cena') }[kind];
    const when = { event: toSerial(2027, 5, 22), wedding: toSerial(2027, 6, 19), graduation: toSerial(2027, 3, 20), dinner: toSerial(2027, 1, 30) }[kind];

    // ---- the guests: the columns this kind of event needs, each with its letter
    const cols = [['name', L('Invitation', 'Invito'), 200, H], ['group', L('Group', 'Gruppo'), 120, H], ['n', L('People', 'Persone'), 98, HR], ...(wed ? [['kids', L('Children', 'Bambini'), 98, HR]] : []),
      ['ans', L('Answer', 'Risposta'), 124, H], ['come', L('Coming', 'Vengono'), 102, HR], ...(din ? [] : [['bed', L('Beds', 'Posti letto'), 116, HR], ['room', L('Sleeps at', 'Alloggio'), 130, H], ['car', L('Parking', 'Posti auto'), 112, HR]]),
      ['diet', L('Allergies, intolerances', 'Allergie, intolleranze'), 190, H], ['menu', L('Menu', 'Menu'), 120, H], ...(wed ? [['table', L('Table', 'Tavolo'), 96, HR]] : []), ...(din ? [['brings', L('Brings', 'Porta'), 150, H]] : []),
      ['contact', L('Contact', 'Contatto'), 150, H], ['notes', L('Notes', 'Note'), 220, H]];
    const C = Object.fromEntries(cols.map((c, i) => [c[0], colName(i + 1)])), last = colName(cols.length);
    const rng = (k, sheetName) => `${sheetName ? sheetName + '!' : ''}$${C[k]}$${R1}:$${C[k]}$${R2}`, GR = (k) => rng(k, nm.g);
    const sample = [
      { name: L('Aunt’s family', 'Famiglia zia'), group: groups[0], n: 5, kids: 2, ans: yes, bed: 5, room: rooms[0], car: 2, diet: L('1 coeliac', '1 celiaco'), menu: menus[0], table: 1, notes: L('They arrive the evening before', 'Arrivano la sera prima') },
      { name: L('Cousin + girlfriend', 'Cugino + fidanzata'), group: groups[0], n: 2, ans: yes, bed: 2, room: rooms[1], car: 1, menu: menus[1], table: 1, brings: L('Dessert', 'Il dolce') },
      { name: L('Grandparents', 'Nonni'), group: groups[0], n: 2, ans: yes, bed: 2, room: rooms[0], menu: menus[0], table: 2, diet: L('No salt', 'Senza sale') },
      { name: 'Marta Bianchi', group: groups.at(-1), n: 1, ans: wait, car: 1, menu: menus[2], table: 3, contact: 'marta@example.com' },
      { name: L('Luca and Sara', 'Luca e Sara'), group: groups.at(-1), n: 2, ans: yes, car: 1, diet: L('Lactose', 'Lattosio'), menu: menus[1], table: 3, brings: L('Wine', 'Il vino') },
      { name: L('Rossi family', 'Famiglia Rossi'), group: groups[Math.min(2, groups.length - 1)], n: 4, kids: 2, ans: no, notes: L('Abroad that week', 'All’estero quella settimana') },
      { name: L('Prof. Verdi', 'Prof. Verdi'), group: groups[Math.min(2, groups.length - 1)], n: 1, ans: wait, menu: menus[0], table: 4 },
      { name: L('Giulia + 1', 'Giulia + 1'), group: groups.at(-1), n: 2, ans: yes, bed: 2, room: rooms[2], car: 1, menu: menus[2], table: 4 },
    ];
    const gRows = [[[nm.g, TITLE]], ['', [L('One row per invitation: a family counts as its people. «Coming» fills in by itself when the answer is «' + yes + '» (type over it if only some come).', 'Una riga per invito: una famiglia conta per le sue persone. «Vengono» si compila da solo quando la risposta è «' + yes + '» (scrivici sopra se viene solo qualcuno).'), SUB]], [], cols.map((c) => [c[1], c[3]])];
    for (let i = 0; i < 100; i++) {
      const r = R1 + i, x = sample[i] || {};
      gRows.push(cols.map(([k]) => (k === 'come' ? [`=IF($${C.name}${r}="","",IF($${C.ans}${r}="${yes}",$${C.n}${r},0))`, N] : x[k] === undefined || x[k] === null ? '' : typeof x[k] === 'number' ? [x[k], N] : x[k])));
    }
    const whole = `A${R1}:${last}${R2}`;
    const guests = sheet(nm.g, gRows, { w: cols.map((c) => c[2]), h: { 1: 36 }, freeze: { r: 4, c: 1 }, filter: { r: `A4:${last}${R1 + sample.length - 1}`, h: {} }, color: G,
      dv: [{ r: `${C.group}${R1}:${C.group}${R2}`, k: 'list', list: groups, a: '', b: '', strict: false }, { r: `${C.ans}${R1}:${C.ans}${R2}`, k: 'list', list: [yes, wait, no], a: '', b: '', strict: true },
        { r: `${C.menu}${R1}:${C.menu}${R2}`, k: 'list', list: menus, a: '', b: '', strict: false }, ...(din ? [] : [{ r: `${C.room}${R1}:${C.room}${R2}`, k: 'list', list: rooms, a: '', b: '', strict: false }])],
      cf: [{ r: whole, k: 'formula', a: `$${C.ans}${R1}="${no}"`, b: '', s: { c: '#9aa29d' } }, { r: `${C.ans}${R1}:${C.ans}${R2}`, k: 'eq', a: yes, b: '', s: { bg: '#d3f3d8', b: 1 } }, { r: `${C.ans}${R1}:${C.ans}${R2}`, k: 'eq', a: wait, b: '', s: { bg: '#fff3a3' } },
        { r: `${C.diet}${R1}:${C.diet}${R2}`, k: 'formula', a: `$${C.diet}${R1}<>""`, b: '', s: { c: '#b3261e', b: 1 } }] });

    // ---- the menus: what is served, what it costs, how many of who comes chose each
    const dishes = din
      ? [[menus[0], L('Bruschette', 'Bruschette'), L('Lasagne', 'Lasagne'), L('Roast with potatoes', 'Arrosto con patate'), L('Tiramisù', 'Tiramisù'), 14], [menus[1], L('Bruschette', 'Bruschette'), L('Vegetable lasagne', 'Lasagne di verdure'), L('Aubergine parmigiana', 'Parmigiana di melanzane'), L('Tiramisù', 'Tiramisù'), 12], [menus[2], L('Grilled vegetables', 'Verdure grigliate'), L('Risotto', 'Risotto'), L('Roast with potatoes', 'Arrosto con patate'), L('Fruit salad', 'Macedonia'), 14]]
      : [[menus[0], L('Cold cuts and cheese', 'Salumi e formaggi'), L('Tagliatelle with ragù', 'Tagliatelle al ragù'), L('Roast veal', 'Arrosto di vitello'), L('Cake', 'Torta'), 45], [menus[1], L('Seafood salad', 'Insalata di mare'), L('Seafood risotto', 'Risotto ai frutti di mare'), L('Sea bass', 'Branzino al forno'), L('Cake', 'Torta'), 55],
        [menus[2], L('Vegetable flan', 'Sformato di verdure'), L('Ravioli with butter and sage', 'Ravioli burro e salvia'), L('Aubergine parmigiana', 'Parmigiana di melanzane'), L('Cake', 'Torta'), 40], [menus[3], L('Cold cuts', 'Salumi'), L('Gluten-free pasta', 'Pasta senza glutine'), L('Roast veal', 'Arrosto di vitello'), L('Gluten-free cake', 'Torta senza glutine'), 48], ...(wed ? [[menus[4], L('Ham', 'Prosciutto'), L('Pasta with tomato', 'Pasta al pomodoro'), L('Cutlet and chips', 'Cotoletta e patatine'), L('Ice cream', 'Gelato'), 20]] : [])];
    const mEnd = R1 + dishes.length - 1;
    const mRows = [[[nm.menu, TITLE]], [[L('«People» counts who is coming and chose that menu in the sheet «' + nm.g + '».', '«Persone» conta chi viene e ha scelto quel menu nella scheda «' + nm.g + '».'), SUB]], [],
      [[L('Menu', 'Menu'), H], [L('Starter', 'Antipasto'), H], [L('First course', 'Primo'), H], [L('Main course', 'Secondo'), H], [L('Dessert', 'Dolce'), H], [L('Price per person', 'Prezzo a persona'), HR], [L('People', 'Persone'), HR], [L('Total', 'Totale'), HR]],
      ...dishes.map((d, i) => [[d[0], { b: 1 }], d[1], d[2], d[3], d[4], [d[5], M], [`=SUMIF(${GR('menu')},A${R1 + i},${GR('come')})`, N], [`=F${R1 + i}*G${R1 + i}`, M]]),
      [[L('Total', 'Totale'), TOT], ['', TOT], ['', TOT], ['', TOT], ['', TOT], ['', TOT], [`=SUM(G${R1}:G${mEnd})`, { ...TOT, ha: 'r' }], [`=SUM(H${R1}:H${mEnd})`, { ...TOT, ...M }]], [],
      [[L('Coming without a menu yet', 'Vengono ma senza menu scelto'), SUB], '', '', '', '', '', [`=SUM(${GR('come')})-G${mEnd + 1}`, { b: 1, ha: 'r' }]]];
    const menu = sheet(nm.menu, mRows, { w: [140, 180, 200, 200, 160, 130, 90, 120], h: { 1: 36 }, freeze: { r: 4, c: 1 }, color: '#b7791f', cf: [{ r: `G${mEnd + 3}`, k: 'gt', a: '0', b: '', s: { c: '#b3261e' } }] });

    // ---- the proposals: venues, caterers, what each asks, which one is taken
    const props = din ? [[L('At home', 'A casa'), L('We cook', 'Cuciniamo noi'), 14, L('Everything', 'Tutto'), 5], [L('Trattoria Da Gino', 'Trattoria Da Gino'), L('Fixed menu', 'Menu fisso'), 32, L('Drinks included', 'Bevande incluse'), 4], [L('Take-away pizza', 'Pizza da asporto'), L('Pizza and dessert', 'Pizza e dolce'), 15, L('Delivery', 'Consegna'), 3]]
      : [[L('Villa dei Tigli', 'Villa dei Tigli'), L('Garden, buffet and served', 'Giardino, buffet e servito'), 68, L('Room, staff, cake', 'Sala, personale, torta'), 5], [L('Ristorante Il Castello', 'Ristorante Il Castello'), L('Served menu', 'Menu servito'), 55, L('Drinks included', 'Bevande incluse'), 4], [L('Agriturismo La Quercia', 'Agriturismo La Quercia'), L('Local menu', 'Menu tipico'), 42, L('Parking, garden', 'Parcheggio, giardino'), 4], [L('Catering Buongusto', 'Catering Buongusto'), L('Buffet at home', 'Buffet a domicilio'), 30, L('Set-up, no drinks', 'Allestimento, senza bevande'), 3]];
    const pEnd = R1 + props.length - 1;
    const pRows = [[[nm.prop, TITLE]], [[L('Compare who offers what: «For who comes» multiplies the price by the people confirmed so far. Tick the one you take.', 'Confronta chi offre cosa: «Per chi viene» moltiplica il prezzo per le persone confermate finora. Spunta quella che scegli.'), SUB]], [],
      [[L('Taken', 'Scelta'), HC], [L('Who', 'Chi'), H], [L('Proposal', 'Proposta'), H], [L('Price per person', 'Prezzo a persona'), HR], [L('For who comes', 'Per chi viene'), HR], [L('Includes', 'Comprende'), H], [L('Rating (1–5)', 'Voto (1–5)'), HR], [L('Notes', 'Note'), H]],
      ...props.map((x, i) => [i === 0, [x[0], { b: 1 }], x[1], [x[2], M], [`=D${R1 + i}*SUM(${GR('come')})`, M], x[3], [x[4], N], ''])];
    const prop = sheet(nm.prop, pRows, { w: [76, 190, 210, 130, 130, 220, 100, 240], h: { 1: 36 }, freeze: { r: 4, c: 2 }, color: '#0f5f8f', dv: [{ r: `A${R1}:A60`, k: 'check', list: [], a: '', b: '', strict: false }, { r: `G${R1}:G60`, k: 'int', list: [], a: '1', b: '5', strict: false }],
      cf: [{ r: `A${R1}:H60`, k: 'formula', a: `$A${R1}=TRUE`, b: '', s: { bg: GL, b: 1 } }] });

    // ---- where people sleep, and the tables
    const beds = din ? null : sheet(nm.beds, [[[nm.beds, TITLE]], [[L('«Given» adds up the beds of the guests whose «Sleeps at» is this place.', '«Assegnati» somma i posti letto degli invitati che hanno questo alloggio.'), SUB]], [],
      [[L('Place', 'Alloggio'), H], [L('Address', 'Indirizzo'), H], [L('Beds', 'Posti letto'), HR], [L('Given', 'Assegnati'), HR], [L('Free', 'Liberi'), HR], [L('Per night', 'A notte'), HR], [L('Nights', 'Notti'), HR], [L('Total', 'Totale'), HR], [L('Notes', 'Note'), H]],
      ...rooms.map((x, i) => [[x, { b: 1 }], '', [[8, 6, 4][i], N], [`=SUMIF(${GR('room')},A${R1 + i},${GR('bed')})`, N], [`=C${R1 + i}-D${R1 + i}`, N], [[0, 90, 70][i], M], [1, N], [`=F${R1 + i}*G${R1 + i}`, M], '']),
      [[L('Total', 'Totale'), TOT], ['', TOT], [`=SUM(C${R1}:C${R1 + rooms.length - 1})`, { ...TOT, ha: 'r' }], [`=SUM(D${R1}:D${R1 + rooms.length - 1})`, { ...TOT, ha: 'r' }], [`=SUM(E${R1}:E${R1 + rooms.length - 1})`, { ...TOT, ha: 'r' }], ['', TOT], ['', TOT], [`=SUM(H${R1}:H${R1 + rooms.length - 1})`, { ...TOT, ...M }]], [],
      [[L('Beds asked with no place yet', 'Posti letto chiesti e non ancora assegnati'), SUB], '', '', [`=SUM(${GR('bed')})-D${R1 + rooms.length}`, { b: 1, ha: 'r' }]]],
      { w: [180, 220, 100, 100, 90, 100, 80, 110, 240], h: { 1: 36 }, freeze: { r: 4, c: 1 }, color: '#5b4cf0', cf: [{ r: `E${R1}:E60`, k: 'lt', a: '0', b: '', s: { c: '#b3261e', b: 1, bg: '#fdecea' } }, { r: `D${R1 + rooms.length + 2}`, k: 'gt', a: '0', b: '', s: { c: '#b3261e' } }] });
    const tables = wed ? sheet(nm.tables, [[[nm.tables, TITLE]], [[L('«Seated» adds up who comes at that table (the column «Table» of the guests).', '«Seduti» somma chi viene a quel tavolo (colonna «Tavolo» degli invitati).'), SUB]], [],
      [[L('Table', 'Tavolo'), HR], [L('Name', 'Nome'), H], [L('Seats', 'Posti'), HR], [L('Seated', 'Seduti'), HR], [L('Free', 'Liberi'), HR], [L('Notes', 'Note'), H]],
      ...[L('Bride’s family', 'Famiglia sposa'), L('Groom’s family', 'Famiglia sposo'), L('Friends', 'Amici'), L('Colleagues', 'Colleghi'), '', ''].map((x, i) => [[i + 1, N], x, [8, N], [`=SUMIF(${GR('table')},A${R1 + i},${GR('come')})`, N], [`=C${R1 + i}-D${R1 + i}`, N], ''])],
      { w: [80, 200, 80, 80, 80, 260], h: { 1: 36 }, freeze: { r: 4, c: 0 }, color: '#a1328c', cf: [{ r: `E${R1}:E60`, k: 'lt', a: '0', b: '', s: { c: '#b3261e', b: 1, bg: '#fdecea' } }] }) : null;

    // ---- the day, hour by hour; the things to do; the money
    const steps = wed ? [['10:30', L('Hair and make-up', 'Trucco e parrucco')], ['15:30', L('Guests arrive', 'Arrivo degli invitati')], ['16:00', L('Ceremony', 'Cerimonia')], ['17:30', L('Photos and aperitif', 'Foto e aperitivo')], ['19:30', L('Dinner', 'Cena')], ['22:30', L('Cake, then dancing', 'Torta, poi si balla')]]
      : grad ? [['09:30', L('Thesis defence', 'Discussione della tesi')], ['11:30', L('Proclamation and photos', 'Proclamazione e foto')], ['13:00', L('Lunch', 'Pranzo')], ['16:00', L('Cake and toast', 'Torta e brindisi')], ['21:00', L('Party with friends', 'Festa con gli amici')]]
        : din ? [['17:00', L('Start cooking', 'Si comincia a cucinare')], ['19:30', L('Set the table', 'Apparecchiare')], ['20:00', L('Guests arrive, aperitif', 'Arrivo degli invitati, aperitivo')], ['20:45', L('Dinner', 'Cena')], ['22:30', L('Dessert and coffee', 'Dolce e caffè')]]
          : [['09:00', L('Set-up', 'Allestimento')], ['10:30', L('Guests arrive', 'Arrivo degli invitati')], ['11:00', L('Opening', 'Apertura')], ['13:00', L('Lunch', 'Pranzo')], ['15:00', L('Main moment', 'Momento principale')], ['18:00', L('Goodbyes', 'Saluti')]];
    const plan = sheet(nm.plan, [[[nm.plan, TITLE]], [], [], [[L('Time', 'Ora'), H], [L('What', 'Cosa'), H], [L('Where', 'Dove'), H], [L('Who takes care', 'Chi se ne occupa'), H], [L('Notes', 'Note'), H]], ...steps.map((x) => [[x[0], { b: 1 }], x[1], '', '', ''])], { w: [80, 260, 180, 180, 260], h: { 1: 36 }, freeze: { r: 4, c: 0 }, color: '#d85a30' });
    const jobs = wed ? [L('Book the venue', 'Prenotare la location'), L('Send the invitations', 'Mandare le partecipazioni'), L('Choose the menu', 'Scegliere il menu'), L('Flowers and photographer', 'Fiori e fotografo'), L('Wedding rings', 'Fedi'), L('Seating plan', 'Disposizione dei tavoli'), L('Favours', 'Bomboniere')]
      : grad ? [L('Book the restaurant', 'Prenotare il ristorante'), L('Invite relatives and friends', 'Invitare parenti e amici'), L('Find beds for who comes from far', 'Trovare i posti letto per chi viene da lontano'), L('Order the cake', 'Ordinare la torta'), L('Laurel wreath and favours', 'Corona d’alloro e confetti'), L('Print the thesis', 'Stampare la tesi')]
        : din ? [L('Invite everyone', 'Invitare tutti'), L('Ask about allergies', 'Chiedere allergie e intolleranze'), L('Decide the menu', 'Decidere il menu'), L('Do the shopping', 'Fare la spesa'), L('Wine and drinks', 'Vino e bevande')]
          : [L('Book the place', 'Prenotare il posto'), L('Send the invitations', 'Mandare gli inviti'), L('Choose the menu', 'Scegliere il menu'), L('Beds and parking', 'Posti letto e parcheggi'), L('Music and photos', 'Musica e foto'), L('Confirm the numbers to the caterer', 'Confermare i numeri al catering')];
    const todo = sheet(nm.todo, [[[nm.todo, TITLE]], [[L('Done', 'Fatte'), SUB], [`=COUNTIF(A${R1}:A104,TRUE)&" / "&COUNTA(B${R1}:B104)`, { b: 1, c: G }]], [],
      [[L('Done', 'Fatto'), HC], [L('What', 'Cosa'), H], [L('By', 'Entro il'), H], [L('Days left', 'Giorni'), HR], [L('Who', 'Chi'), H], [L('Notes', 'Note'), H]],
      ...jobs.map((x, i) => [i === 0, x, [when - 90 + i * 12, D], [`=IF(OR(A${R1 + i}=TRUE,C${R1 + i}=""),"",C${R1 + i}-TODAY())`, N], '', ''])],
      { w: [70, 300, 110, 80, 150, 260], h: { 1: 36 }, freeze: { r: 4, c: 0 }, color: '#1d4e89', dv: [{ r: `A${R1}:A104`, k: 'check', list: [], a: '', b: '', strict: false }], cf: [{ r: `B${R1}:F104`, k: 'formula', a: `$A${R1}=TRUE`, b: '', s: { c: '#9aa29d', k: 1 } }, { r: `D${R1}:D104`, k: 'lt', a: '0', b: '', s: { bg: '#ffc9c9' } }] });
    const costs = wed ? [[L('Venue and catering', 'Location e catering'), 6800], [L('Dress and suit', 'Abiti'), 2500], [L('Photographer', 'Fotografo'), 1500], [L('Flowers', 'Fiori'), 700], [L('Music', 'Musica'), 800], [L('Rings', 'Fedi'), 900], [L('Invitations and favours', 'Partecipazioni e bomboniere'), 600]]
      : grad ? [[L('Restaurant', 'Ristorante'), 900], [L('Beds for the guests', 'Alloggi per gli invitati'), 300], [L('Cake', 'Torta'), 80], [L('Wreath, favours', 'Corona, confetti'), 90], [L('Party with friends', 'Festa con gli amici'), 250]]
        : din ? [[L('Shopping', 'Spesa'), 120], [L('Wine and drinks', 'Vino e bevande'), 45], [L('Dessert', 'Dolce'), 25]]
          : [[L('Venue', 'Location'), 1500], [L('Catering', 'Catering'), 2200], [L('Music', 'Musica'), 600], [L('Beds for the guests', 'Alloggi per gli invitati'), 400], [L('Invitations', 'Inviti'), 150]];
    const bEnd = R1 + costs.length - 1, bTot = bEnd + 1;
    const bud = sheet(nm.bud, [[[nm.bud, TITLE]], [], [], [[L('Item', 'Voce'), H], [L('Planned', 'Previsto'), HR], [L('Actual', 'Effettivo'), HR], [L('Difference', 'Differenza'), HR], [L('Paid', 'Pagato'), HC], [L('Notes', 'Note'), H]],
      ...costs.map((x, i) => [x[0], [x[1], M], ['', M], [`=IF(C${R1 + i}="","",B${R1 + i}-C${R1 + i})`, M], false, '']),
      [[L('Total', 'Totale'), TOT], [`=SUM(B${R1}:B${bEnd})`, { ...TOT, ...M }], [`=SUM(C${R1}:C${bEnd})`, { ...TOT, ...M }], [`=B${bTot}-C${bTot}`, { ...TOT, ...M }], ['', TOT], ['', TOT]], [],
      [L('Per person coming (planned)', 'A persona che viene (previsto)'), [`=IFERROR(B${bTot}/SUM(${GR('come')}),"")`, M]]],
      { w: [240, 120, 120, 120, 80, 260], h: { 1: 36 }, freeze: { r: 4, c: 0 }, color: '#0f6e56', dv: [{ r: `E${R1}:E${bEnd}`, k: 'check', list: [], a: '', b: '', strict: false }], cf: [{ r: `D${R1}:D${bTot}`, k: 'lt', a: '0', b: '', s: { c: '#b3261e', b: 1 } }] });
    const shop = din ? sheet(nm.shop, [[[nm.shop, TITLE]], [], [], [[L('Got', 'Preso'), HC], [L('What', 'Cosa'), H], [L('How much', 'Quanto'), H], [L('For', 'Per'), H], [L('Who brings it', 'Chi lo porta'), H]],
      ...[[L('Lasagne sheets', 'Sfoglia per lasagne'), '500 g', dishes[0][2]], [L('Minced meat', 'Macinato'), '600 g', dishes[0][2]], [L('Veal for roasting', 'Arrosto di vitello'), '1,2 kg', dishes[0][3]], [L('Potatoes', 'Patate'), '1,5 kg', dishes[0][3]], [L('Mascarpone', 'Mascarpone'), '500 g', dishes[0][4]], [L('Bread', 'Pane'), '1 kg', dishes[0][1]], [L('Wine', 'Vino'), L('3 bottles', '3 bottiglie'), '']].map((x) => [false, x[0], x[1], x[2], ''])],
      { w: [70, 240, 120, 200, 180], h: { 1: 36 }, freeze: { r: 4, c: 0 }, color: '#4d7c0f', dv: [{ r: `A${R1}:A104`, k: 'check', list: [], a: '', b: '', strict: false }], cf: [{ r: `B${R1}:E104`, k: 'formula', a: `$A${R1}=TRUE`, b: '', s: { c: '#9aa29d', k: 1 } }] }) : null;

    // ---- the summary: everything that is counted, read from the other sheets
    const line = (label, f, st) => [label, [f, st || { b: 1, ha: 'r' }]];
    const sRows = [[[title, TITLE]], [[L('The numbers come from the other sheets: write there, read here.', 'I numeri arrivano dalle altre schede: si scrive là, si legge qui.'), SUB]], [],
      [[L('When', 'Quando'), HL], [when, { ...D, b: 1, ha: 'r' }], '', [L('Days to go', 'Mancano (giorni)'), HL], ['=B4-TODAY()', BIG]],
      [[L('Where', 'Dove'), HL], [`=IFERROR(INDEX(${nm.prop}!B${R1}:B60,MATCH(TRUE,${nm.prop}!A${R1}:A60,0)),"")`, { b: 1, ha: 'r' }]], [],
      [[L('Guests', 'Invitati'), H], [L('People', 'Persone'), HR]],
      line(L('Invitations', 'Inviti'), `=COUNTA(${GR('name')})`), line(L('People invited', 'Persone invitate'), `=SUM(${GR('n')})`),
      line(yes, `=SUM(${GR('come')})`, { b: 1, ha: 'r', bg: '#d3f3d8' }), line(wait, `=SUMIF(${GR('ans')},"${wait}",${GR('n')})`, { b: 1, ha: 'r', bg: '#fff3a3' }), line(no, `=SUMIF(${GR('ans')},"${no}",${GR('n')})`, { b: 1, ha: 'r', c: '#9aa29d' }),
      line(L('No answer written yet', 'Senza risposta scritta'), `=B9-SUMIF(${GR('ans')},"${yes}",${GR('n')})-B11-B12`), [],
      [[L('To prepare', 'Da preparare'), H], [L('How many', 'Quanti'), HR]],
      ...(wed ? [line(L('Children invited', 'Bambini invitati'), `=SUM(${GR('kids')})`)] : []),
      ...(din ? [] : [line(L('Beds asked', 'Posti letto chiesti'), `=SUM(${GR('bed')})`), line(L('Beds still to find', 'Posti letto ancora da trovare'), `=SUM(${GR('bed')})-SUMIF(${GR('room')},"<>",${GR('bed')})`), line(L('Parking places', 'Posti auto'), `=SUM(${GR('car')})`)]),
      line(L('Invitations with allergies or intolerances', 'Inviti con allergie o intolleranze'), `=COUNTA(${GR('diet')})`), line(L('Coming without a menu yet', 'Vengono ma senza menu scelto'), `=SUM(${GR('come')})-SUM(${nm.menu}!G${R1}:G${mEnd})`),
      line(L('Things to do, done', 'Cose da fare, fatte'), `=COUNTIF(${nm.todo}!A${R1}:A104,TRUE)&" / "&COUNTA(${nm.todo}!B${R1}:B104)`), [],
      [[L('Money', 'Soldi'), H], ['', H]],
      line(L('Budget planned', 'Budget previsto'), `=${nm.bud}!B${bTot}`, { b: 1, ...M }), line(L('Spent so far', 'Speso finora'), `=${nm.bud}!C${bTot}`, { b: 1, ...M }), line(L('Menus of who comes', 'Menu di chi viene'), `=${nm.menu}!H${mEnd + 1}`, { b: 1, ...M })];
    // by group, next to the first table
    const side = [[[L('By group', 'Per gruppo'), H], [L('Invited', 'Invitati'), HR], [L('Coming', 'Vengono'), HR]], ...groups.map((g, i) => [g, [`=SUMIF(${GR('group')},D${8 + i},${GR('n')})`, N], [`=SUMIF(${GR('group')},D${8 + i},${GR('come')})`, N]])];
    const sum = sheet(nm.sum, sRows, { w: [270, 130, 30, 170, 100, 100], h: { 1: 36 }, color: INK,
      charts: [{ k: 'donut', r: 'A10:B12', head: false, title: L('Answers (people)', 'Risposte (persone)'), x: 830, y: 60, w: 340, h: 270 }, { k: 'column', r: `D7:F${7 + groups.length}`, title: L('By group', 'Per gruppo'), x: 830, y: 350, w: 340, h: 260 }],
      cf: [{ r: 'E4', k: 'lt', a: '0', b: '', s: { c: '#9aa29d' } }] });
    side.forEach((row, i) => row.forEach((x, j) => { const [v, st] = Array.isArray(x) ? x : [x, null], c = {}; if (typeof v === 'string' && v[0] === '=') c.f = v; else c.v = v; if (st) c.s = st; sum.cells[colName(4 + j) + (7 + i)] = c; }));
    return { sheets: [sum, guests, menu, prop, beds, tables, plan, todo, bud, shop].filter(Boolean) };
  };
}

export const TEMPLATES = {
  blank: { cat: 'personal', build: (L, lang) => ({ sheets: [sheet(L('Sheet1', 'Foglio1'), [])] }) },
  budget: { cat: 'personal', build: (L, lang, cur) => {
    const M = { nf: currencyFormat(cur, lang) }, rows = [[[L('Monthly budget', 'Budget mensile'), TITLE]], [[L('Plan what comes in and what goes out', 'Pianifica entrate e uscite'), SUB]], [],
      [[L('Income', 'Entrate'), H], [L('Planned', 'Previsto'), { ...H, ha: 'r' }], [L('Actual', 'Effettivo'), { ...H, ha: 'r' }], [L('Difference', 'Differenza'), { ...H, ha: 'r' }]],
      [L('Salary', 'Stipendio'), [2400, M], [2400, M], ['=C5-B5', M]], [L('Other income', 'Altre entrate'), [300, M], [180, M], ['=C6-B6', M]],
      [[L('Total income', 'Totale entrate'), TOT], ['=SUM(B5:B6)', { ...TOT, ...M }], ['=SUM(C5:C6)', { ...TOT, ...M }], ['=C7-B7', { ...TOT, ...M }]], [],
      [[L('Expenses', 'Uscite'), H], [L('Planned', 'Previsto'), { ...H, ha: 'r' }], [L('Actual', 'Effettivo'), { ...H, ha: 'r' }], [L('Difference', 'Differenza'), { ...H, ha: 'r' }]]];
    const ex = [[L('Rent', 'Affitto'), 800, 800], [L('Bills', 'Bollette'), 150, 172], [L('Groceries', 'Spesa'), 400, 436], [L('Transport', 'Trasporti'), 120, 95], [L('Free time', 'Tempo libero'), 200, 240], [L('Savings', 'Risparmi'), 300, 300]];
    ex.forEach(([n, a, b], i) => rows.push([n, [a, M], [b, M], [`=B${10 + i}-C${10 + i}`, M]]));
    rows.push([[L('Total expenses', 'Totale uscite'), TOT], ['=SUM(B10:B15)', { ...TOT, ...M }], ['=SUM(C10:C15)', { ...TOT, ...M }], ['=B16-C16', { ...TOT, ...M }]], [], [[L('Left this month', 'Rimane questo mese'), { b: 1, fz: 13 }], ['=B7-B16', { b: 1, fz: 13, ...M }], ['=C7-C16', { b: 1, fz: 13, ...M }]]);
    return { sheets: [sheet(L('Budget', 'Budget'), rows, { w: [190, 120, 120, 120], h: { 1: 36 }, freeze: { r: 0, c: 0 }, cf: [{ r: 'D5:D7', k: 'lt', a: '0', b: '', s: { c: '#b3261e' } }, { r: 'D10:D16', k: 'lt', a: '0', b: '', s: { c: '#b3261e', bg: '#fdecea' } }, { r: 'C18', k: 'lt', a: '0', b: '', s: { c: '#b3261e' } }], charts: [{ k: 'donut', r: 'A10:B15', head: false, title: L('Where the money goes (planned)', 'Dove vanno i soldi (previsto)'), x: 560, y: 70, w: 380, h: 300 }] })] };
  } },
  expenses: { cat: 'personal', build: (L, lang, cur) => {
    const M = { nf: currencyFormat(cur, lang) }, D = { nf: dateFormat(lang) }, cats = [L('Food', 'Cibo'), L('Home', 'Casa'), L('Transport', 'Trasporti'), L('Health', 'Salute'), L('Fun', 'Svago')];
    const data = [[toSerial(2026, 1, 3), L('Supermarket', 'Supermercato'), cats[0], 64.2], [toSerial(2026, 1, 5), L('Train tickets', 'Biglietti treno'), cats[2], 38], [toSerial(2026, 1, 9), L('Pharmacy', 'Farmacia'), cats[3], 17.5], [toSerial(2026, 1, 12), L('Electricity', 'Luce'), cats[1], 81.3], [toSerial(2026, 1, 15), L('Cinema', 'Cinema'), cats[4], 22], [toSerial(2026, 1, 18), L('Bakery', 'Panetteria'), cats[0], 9.8], [toSerial(2026, 1, 21), L('Fuel', 'Carburante'), cats[2], 55]];
    const rows = [[[L('Expense tracker', 'Registro spese'), TITLE]], [], [[L('Date', 'Data'), H], [L('Description', 'Descrizione'), H], [L('Category', 'Categoria'), H], [L('Amount', 'Importo'), { ...H, ha: 'r' }]]];
    data.forEach((r) => rows.push([[r[0], D], r[1], r[2], [r[3], M]]));
    const sum = [[], [[L('By category', 'Per categoria'), H], [L('Total', 'Totale'), { ...H, ha: 'r' }]]];
    cats.forEach((c, i) => sum.push([c, [`=SUMIF($C$4:$C$200,F${3 + i},$D$4:$D$200)`, M]]));
    sum.push([[L('Total', 'Totale'), TOT], ['=SUM(G3:G7)', { ...TOT, ...M }]]);
    const s = sheet(L('Expenses', 'Spese'), rows, { w: [110, 220, 130, 110, 30, 140, 110], freeze: { r: 3, c: 0 }, dv: [{ r: 'C4:C60', k: 'list', list: cats, a: '', b: '', strict: false }], filter: { r: 'A3:D10', h: {} }, charts: [{ k: 'pie', r: 'F2:G7', title: L('Spending by category', 'Spese per categoria'), x: 680, y: 220, w: 360, h: 280 }] });
    sum.forEach((row, i) => row.forEach((x, j) => { if (!x || (Array.isArray(x) && x.length === 0)) return; const [v, st] = Array.isArray(x) ? x : [x, null], k = colName(6 + j) + (1 + i), c = {}; if (typeof v === 'string' && v[0] === '=') c.f = v; else c.v = v; if (st) c.s = st; s.cells[k] = c; }));
    return { sheets: [s] };
  } },
  shopping: { cat: 'personal', build: (L, lang, cur) => {
    const M = { nf: currencyFormat(cur, lang) }, items = [[L('Bread', 'Pane'), 1, 2.1], [L('Milk', 'Latte'), 2, 1.35], [L('Apples', 'Mele'), 6, 0.45], [L('Pasta', 'Pasta'), 3, 1.2], [L('Coffee', 'Caffè'), 1, 4.9], [L('Tomatoes', 'Pomodori'), 4, 0.6]];
    const rows = [[[L('Shopping list', 'Lista della spesa'), TITLE]], [], [[L('Done', 'Preso'), { ...H, ha: 'c' }], [L('Item', 'Articolo'), H], [L('Qty', 'Q.tà'), { ...H, ha: 'r' }], [L('Price', 'Prezzo'), { ...H, ha: 'r' }], [L('Total', 'Totale'), { ...H, ha: 'r' }]]];
    items.forEach((x, i) => rows.push([i < 2, x[0], x[1], [x[2], M], [`=C${4 + i}*D${4 + i}`, M]]));
    rows.push([], [null, [L('Total', 'Totale'), TOT], ['', TOT], ['', TOT], ['=SUM(E4:E9)', { ...TOT, ...M }]], [null, L('Still to buy', 'Ancora da prendere'), null, null, ['=SUMIF(A4:A9,FALSE,E4:E9)', M]]);
    return { sheets: [sheet(L('List', 'Lista'), rows, { w: [70, 200, 70, 100, 100], dv: [{ r: 'A4:A20', k: 'check', list: [], a: '', b: '', strict: false }], cf: [{ r: 'B4:E9', k: 'formula', a: '$A4=TRUE', b: '', s: { c: '#9aa29d' } }] })] };
  } },
  travel: { cat: 'personal', build: (L, lang, cur) => {
    const M = { nf: currencyFormat(cur, lang) }, D = { nf: lang === 'it' ? 'ddd d mmm' : 'ddd d mmm' };
    const rows = [[[L('Trip planner', 'Pianificatore di viaggio'), TITLE]], [[L('Lisbon, 4 days', 'Lisbona, 4 giorni'), SUB]], [], [[L('Day', 'Giorno'), H], [L('Where', 'Dove'), H], [L('What', 'Cosa'), H], [L('Cost', 'Costo'), { ...H, ha: 'r' }], [L('Booked', 'Prenotato'), { ...H, ha: 'c' }]],
      [[toSerial(2026, 5, 14), D], 'Alfama', L('Castle and old town', 'Castello e quartiere antico'), [15, M], true], [['=A5+1', D], 'Belém', L('Tower and monastery', 'Torre e monastero'), [22, M], false], [['=A6+1', D], 'Sintra', L('Palaces, by train', 'Palazzi, in treno'), [38, M], false], [['=A7+1', D], 'Cascais', L('Beach', 'Spiaggia'), [10, M], false], [],
      [[L('Flights', 'Voli'), HL], ['', HL], ['', HL], [180, { ...HL, ...M }]], [[L('Hotel', 'Albergo'), HL], ['', HL], ['', HL], [360, { ...HL, ...M }]], [], [[L('Total', 'Totale'), TOT], ['', TOT], ['', TOT], ['=SUM(D5:D11)', { ...TOT, ...M }]]];
    return { sheets: [sheet(L('Trip', 'Viaggio'), rows, { w: [120, 120, 240, 100, 90], dv: [{ r: 'E5:E8', k: 'check', list: [], a: '', b: '', strict: false }] })] };
  } },
  invoice: { cat: 'work', build: (L, lang, cur) => {
    const M = { nf: currencyFormat(cur, lang) }, D = { nf: dateFormat(lang) };
    const rows = [[[L('INVOICE', 'FATTURA'), { b: 1, fz: 24, c: G }], null, null, [L('No.', 'N.'), { ha: 'r', c: '#66725c' }], ['2026-014', { b: 1 }]], [L('Your company Ltd', 'La tua azienda S.r.l.'), null, null, [L('Date', 'Data'), { ha: 'r', c: '#66725c' }], [toSerial(2026, 3, 2), { ...D, b: 1 }]], [L('Street 1, City', 'Via Roma 1, Città'), null, null, [L('Due', 'Scadenza'), { ha: 'r', c: '#66725c' }], ['=E2+30', { ...D, b: 1 }]], [],
      [[L('Bill to', 'Destinatario'), { b: 1, c: G }]], [L('Client name', 'Nome cliente')], [L('Client address', 'Indirizzo cliente')], [],
      [[L('Description', 'Descrizione'), H], [L('Qty', 'Q.tà'), { ...H, ha: 'r' }], [L('Unit price', 'Prezzo unitario'), { ...H, ha: 'r' }], [L('VAT %', 'IVA %'), { ...H, ha: 'r' }], [L('Amount', 'Importo'), { ...H, ha: 'r' }]]];
    const it = [[L('Design work', 'Progettazione'), 12, 45, 0.22], [L('Development', 'Sviluppo'), 20, 50, 0.22], [L('Hosting (year)', 'Hosting (anno)'), 1, 120, 0.22]];
    it.forEach((x, i) => rows.push([x[0], x[1], [x[2], M], [x[3], { nf: '0%' }], [`=B${10 + i}*C${10 + i}`, M]]));
    rows.push([], [null, null, null, [L('Subtotal', 'Imponibile'), { ha: 'r' }], ['=SUM(E10:E12)', M]], [null, null, null, [L('VAT', 'IVA'), { ha: 'r' }], ['=SUMPRODUCT(E10:E12,D10:D12)', M]], [null, null, null, [L('Total', 'Totale'), { ...TOT, ha: 'r' }], ['=E14+E15', { ...TOT, ...M, fz: 13 }]], [], [[L('Payment by bank transfer within 30 days. Thank you!', 'Pagamento con bonifico entro 30 giorni. Grazie!'), SUB]]);
    return { sheets: [sheet(L('Invoice', 'Fattura'), rows, { w: [260, 70, 120, 80, 130], h: { 1: 40 }, grid: false })] };
  } },
  timesheet: { cat: 'work', build: (L, lang) => {
    const T = { nf: 'hh:mm' }, days = [L('Monday', 'Lunedì'), L('Tuesday', 'Martedì'), L('Wednesday', 'Mercoledì'), L('Thursday', 'Giovedì'), L('Friday', 'Venerdì')];
    const rows = [[[L('Weekly timesheet', 'Foglio ore settimanale'), TITLE]], [L('Name', 'Nome'), [L('Your name', 'Il tuo nome'), { b: 1 }]], [L('Hourly rate', 'Tariffa oraria'), [25, { nf: currencyFormat('EUR', lang) }]], [],
      [[L('Day', 'Giorno'), H], [L('Start', 'Inizio'), { ...H, ha: 'r' }], [L('End', 'Fine'), { ...H, ha: 'r' }], [L('Break (min)', 'Pausa (min)'), { ...H, ha: 'r' }], [L('Hours', 'Ore'), { ...H, ha: 'r' }]]];
    days.forEach((d, i) => rows.push([d, [9 / 24, T], [(i === 4 ? 16 : 18) / 24, T], 60, [`=(C${6 + i}-B${6 + i})*24-D${6 + i}/60`, { nf: '0.00' }]]));
    rows.push([], [[L('Total hours', 'Ore totali'), TOT], ['', TOT], ['', TOT], ['', TOT], ['=SUM(E6:E10)', { ...TOT, nf: '0.00' }]], [L('To pay', 'Da pagare'), null, null, null, ['=E12*B3', { b: 1, nf: currencyFormat('EUR', lang) }]]);
    return { sheets: [sheet(L('Hours', 'Ore'), rows, { w: [140, 90, 90, 110, 90], cf: [{ r: 'E6:E10', k: 'gt', a: '8', b: '', s: { c: '#b45309', b: 1 } }] })] };
  } },
  projects: { cat: 'work', build: (L, lang) => {
    const D = { nf: dateFormat(lang) }, st = [L('To do', 'Da fare'), L('In progress', 'In corso'), L('Done', 'Fatto'), L('Blocked', 'Bloccato')];
    const tasks = [[L('Research', 'Ricerca'), 'Anna', st[2], toSerial(2026, 3, 2), toSerial(2026, 3, 9), 1], [L('Wireframes', 'Bozzetti'), 'Luca', st[2], toSerial(2026, 3, 9), toSerial(2026, 3, 16), 1], [L('Design', 'Grafica'), 'Anna', st[1], toSerial(2026, 3, 16), toSerial(2026, 3, 30), 0.6], [L('Development', 'Sviluppo'), 'Marco', st[1], toSerial(2026, 3, 23), toSerial(2026, 4, 20), 0.35], [L('Testing', 'Prove'), 'Sara', st[0], toSerial(2026, 4, 20), toSerial(2026, 4, 27), 0], [L('Launch', 'Lancio'), 'Luca', st[0], toSerial(2026, 4, 28), toSerial(2026, 4, 28), 0]];
    const rows = [[[L('Project tracker', 'Avanzamento progetto'), TITLE]], [[L('Done', 'Completato'), SUB], ['=AVERAGE(G4:G9)', { nf: '0%', b: 1, c: G }]], [[L('Task', 'Attività'), H], [L('Owner', 'Responsabile'), H], [L('Status', 'Stato'), H], [L('Start', 'Inizio'), H], [L('Due', 'Scadenza'), H], [L('Days', 'Giorni'), { ...H, ha: 'r' }], [L('Progress', 'Avanzamento'), { ...H, ha: 'r' }]]];
    tasks.forEach((x, i) => rows.push([x[0], x[1], x[2], [x[3], D], [x[4], D], [`=NETWORKDAYS(D${4 + i},E${4 + i})`, null], [x[5], { nf: '0%' }]]));
    return { sheets: [sheet(L('Tasks', 'Attività'), rows, { w: [180, 110, 130, 110, 110, 80, 130], freeze: { r: 3, c: 1 }, dv: [{ r: 'C4:C30', k: 'list', list: st, a: '', b: '', strict: true }], filter: { r: 'A3:G9', h: {} },
      cf: [{ r: 'G4:G30', k: 'bars', a: '', b: '', s: {}, c1: '#9ccc4a' }, { r: 'C4:C30', k: 'eq', a: st[2], b: '', s: { bg: '#d3f3d8', c: '#14532d' } }, { r: 'C4:C30', k: 'eq', a: st[3], b: '', s: { bg: '#ffc9c9', c: '#9f1239' } }, { r: 'E4:E30', k: 'formula', a: 'AND(E4<TODAY(),G4<1)', b: '', s: { c: '#b3261e', b: 1 } }] })] };
  } },
  sales: { cat: 'work', build: (L, lang, cur) => {
    const M = { nf: currencyFormat(cur, lang, 0) }, months = lang === 'it' ? ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu'] : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    const prods = [[L('Coffee', 'Caffè'), [4200, 4500, 4800, 5100, 5600, 6100]], [L('Tea', 'Tè'), [1800, 1700, 1900, 2100, 2000, 2300]], [L('Pastries', 'Dolci'), [2600, 2800, 3100, 2900, 3300, 3600]]];
    const rows = [[[L('Sales report', 'Rapporto vendite'), TITLE]], [[L('First half of the year', 'Primo semestre'), SUB]], [], [[L('Product', 'Prodotto'), H], ...months.map((m) => [m, { ...H, ha: 'r' }]), [L('Total', 'Totale'), { ...H, ha: 'r' }], [L('Share', 'Quota'), { ...H, ha: 'r' }]]];
    prods.forEach(([n, v], i) => rows.push([n, ...v.map((x) => [x, M]), [`=SUM(B${5 + i}:G${5 + i})`, { ...M, b: 1 }], [`=H${5 + i}/$H$8`, { nf: '0.0%' }]]));
    rows.push([[L('Total', 'Totale'), TOT], ...months.map((_, j) => [`=SUM(${colName(2 + j)}5:${colName(2 + j)}7)`, { ...TOT, ...M }]), ['=SUM(H5:H7)', { ...TOT, ...M }], ['=SUM(I5:I7)', { ...TOT, nf: '0%' }]], [], [[L('Growth Jan → Jun', 'Crescita gen → giu'), { b: 1 }], ['=G8/B8-1', { nf: '+0.0%;-0.0%', b: 1, c: G }]]);
    return { sheets: [sheet(L('Sales', 'Vendite'), rows, { w: [200, 80, 80, 80, 80, 80, 80, 100, 80], freeze: { r: 4, c: 1 }, cf: [{ r: 'B5:G7', k: 'scale', a: '', b: '', s: {}, c1: '#ffffff', c2: '#9ccc4a' }], charts: [{ k: 'column', r: 'A4:G7', rows: true, title: L('Monthly sales', 'Vendite mensili'), x: 214, y: 290, w: 480, h: 300 }, { k: 'line', r: 'A4:G7', rows: true, title: L('Trend', 'Andamento'), x: 710, y: 290, w: 420, h: 300 }] })] };
  } },
  inventory: { cat: 'work', build: (L, lang, cur) => {
    const M = { nf: currencyFormat(cur, lang) }, items = [['A-100', L('Notebook', 'Quaderno'), 140, 50, 2.4], ['A-101', L('Pen, blue', 'Penna blu'), 35, 100, 0.8], ['A-102', L('Stapler', 'Pinzatrice'), 12, 10, 7.5], ['B-200', L('Paper A4 (500)', 'Carta A4 (500)'), 8, 20, 4.9], ['B-201', L('Envelopes', 'Buste'), 300, 100, 0.12], ['C-300', L('Highlighter', 'Evidenziatore'), 44, 30, 1.1]];
    const rows = [[[L('Inventory', 'Magazzino'), TITLE]], [], [[L('Code', 'Codice'), H], [L('Item', 'Articolo'), H], [L('In stock', 'Giacenza'), { ...H, ha: 'r' }], [L('Minimum', 'Minimo'), { ...H, ha: 'r' }], [L('Unit cost', 'Costo unitario'), { ...H, ha: 'r' }], [L('Value', 'Valore'), { ...H, ha: 'r' }], [L('Reorder', 'Riordino'), { ...H, ha: 'c' }]]];
    items.forEach((x, i) => { const r = 4 + i; rows.push([x[0], x[1], x[2], x[3], [x[4], M], [`=C${r}*E${r}`, M], [`=IF(C${r}<D${r},"${L('Yes', 'Sì')}","")`, { ha: 'c', b: 1 }]]); });
    rows.push([], [[L('Total value', 'Valore totale'), TOT], ['', TOT], ['=SUM(C4:C9)', TOT], ['', TOT], ['', TOT], ['=SUM(F4:F9)', { ...TOT, ...M }], [`=COUNTIF(G4:G9,"${L('Yes', 'Sì')}")`, { ...TOT, ha: 'c' }]]);
    return { sheets: [sheet(L('Stock', 'Giacenze'), rows, { w: [80, 190, 90, 90, 110, 110, 90], freeze: { r: 3, c: 0 }, filter: { r: 'A3:G9', h: {} }, cf: [{ r: 'A4:G9', k: 'formula', a: '$C4<$D4', b: '', s: { bg: '#fdecea' } }, { r: 'G4:G9', k: 'filled', a: '', b: '', s: { c: '#b3261e' } }] })] };
  } },
  grades: { cat: 'school', build: (L) => {
    const st = [['Alice', 8, 7.5, 9], ['Bruno', 6, 6.5, 5.5], ['Carla', 9.5, 9, 10], ['Davide', 5, 6, 6.5], ['Elena', 7, 8, 7.5], ['Fabio', 4.5, 5, 6]];
    const rows = [[[L('Grade book', 'Registro voti'), TITLE]], [[L('Class 3B · Maths', 'Classe 3B · Matematica'), SUB]], [], [[L('Student', 'Studente'), H], [L('Test 1', 'Verifica 1'), { ...H, ha: 'r' }], [L('Test 2', 'Verifica 2'), { ...H, ha: 'r' }], [L('Test 3', 'Verifica 3'), { ...H, ha: 'r' }], [L('Average', 'Media'), { ...H, ha: 'r' }], [L('Result', 'Esito'), { ...H, ha: 'c' }]]];
    st.forEach((x, i) => { const r = 5 + i; rows.push([x[0], x[1], x[2], x[3], [`=AVERAGE(B${r}:D${r})`, { nf: '0.0', b: 1 }], [`=IFS(E${r}>=8,"${L('Excellent', 'Ottimo')}",E${r}>=6,"${L('Pass', 'Sufficiente')}",TRUE,"${L('Not yet', 'Insufficiente')}")`, { ha: 'c' }]]); });
    rows.push([], [[L('Class average', 'Media della classe'), TOT], ['=AVERAGE(B5:B10)', { ...TOT, nf: '0.0' }], ['=AVERAGE(C5:C10)', { ...TOT, nf: '0.0' }], ['=AVERAGE(D5:D10)', { ...TOT, nf: '0.0' }], ['=AVERAGE(E5:E10)', { ...TOT, nf: '0.0' }], ['', TOT]]);
    return { sheets: [sheet(L('Grades', 'Voti'), rows, { w: [140, 90, 90, 90, 90, 120], freeze: { r: 4, c: 1 }, dv: [{ r: 'B5:D100', k: 'number', list: [], a: '0', b: '10', strict: true }], cf: [{ r: 'B5:E10', k: 'lt', a: '6', b: '', s: { c: '#b3261e', b: 1 } }, { r: 'E5:E10', k: 'scale', a: '', b: '', s: {}, c1: '#ffc9c9', c3: '#fff3a3', c2: '#c8e6a0' }], charts: [{ k: 'column', r: 'A4:E10', title: L('Grades', 'Voti'), x: 660, y: 130, w: 420, h: 280 }] })] };
  } },
  attendance: { cat: 'school', build: (L, lang) => {
    const names = ['Alice', 'Bruno', 'Carla', 'Davide', 'Elena', 'Fabio'], days = 10;
    const head = [[L('Student', 'Studente'), H], ...Array.from({ length: days }, (_, i) => [toSerial(2026, 9, 14) + i + Math.floor(i / 5) * 2, { ...H, nf: 'd/m', ha: 'c' }]), [L('Present', 'Presenze'), { ...H, ha: 'r' }], ['%', { ...H, ha: 'r' }]];
    const rows = [[[L('Attendance', 'Presenze'), TITLE]], [], head];
    names.forEach((n, i) => { const r = 4 + i; rows.push([n, ...Array.from({ length: days }, (_, j) => (i * 7 + j * 3) % 11 !== 0), [`=COUNTIF(B${r}:K${r},TRUE)`, { b: 1 }], [`=L${r}/${days}`, { nf: '0%' }]]); });
    return { sheets: [sheet(L('Register', 'Registro'), rows, { w: [140, ...Array(days).fill(56), 80, 70], freeze: { r: 3, c: 1 }, dv: [{ r: 'B4:K100', k: 'check', list: [], a: '', b: '', strict: false }], cf: [{ r: 'M4:M100', k: 'lt', a: '0.8', b: '', s: { c: '#b3261e', b: 1 } }] })] };
  } },
  weekly: { cat: 'plan', build: (L, lang) => {
    const days = lang === 'it' ? ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'] : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const rows = [[[L('Weekly schedule', 'Programma settimanale'), TITLE]], [], [['', H], ...days.map((d) => [d, { ...H, ha: 'c' }])]];
    for (let hh = 8; hh <= 20; hh++) rows.push([[hh / 24, { nf: 'hh:mm', c: '#66725c', va: 't' }], ...days.map(() => '')]);
    rows[4][1] = [L('Gym', 'Palestra'), { bg: '#cdeaf7' }]; rows[5][2] = [L('Team meeting', 'Riunione'), { bg: '#fff3a3' }]; rows[9][3] = [L('Lunch with Sara', 'Pranzo con Sara'), { bg: '#f9d5ec' }]; rows[13][5] = [L('Football', 'Calcetto'), { bg: '#d3f3d8' }]; rows[6][6] = [L('Market', 'Mercato'), { bg: '#ffd9b8' }];
    return { sheets: [sheet(L('Week', 'Settimana'), rows, { w: [70, ...Array(7).fill(130)], freeze: { r: 3, c: 1 }, h: Object.fromEntries(Array.from({ length: 13 }, (_, i) => [4 + i, 36])) })] };
  } },
  todo: { cat: 'plan', build: (L, lang) => {
    const D = { nf: dateFormat(lang) }, pr = [L('High', 'Alta'), L('Medium', 'Media'), L('Low', 'Bassa')];
    const items = [[true, L('Book the dentist', 'Prenotare il dentista'), pr[1], toSerial(2026, 2, 3)], [false, L('Send the report', 'Mandare il rapporto'), pr[0], toSerial(2026, 2, 6)], [false, L('Renew passport', 'Rinnovare il passaporto'), pr[0], toSerial(2026, 2, 20)], [false, L('Buy a present for Marta', 'Comprare un regalo per Marta'), pr[2], toSerial(2026, 3, 1)], [false, L('Plan the holidays', 'Organizzare le vacanze'), pr[2], toSerial(2026, 3, 15)]];
    const rows = [[[L('To-do list', 'Cose da fare'), TITLE]], [[L('Done', 'Fatte'), SUB], ['=COUNTIF(A5:A100,TRUE)&" / "&COUNTA(B5:B100)', { b: 1, c: G }]], [], [[L('Done', 'Fatto'), { ...H, ha: 'c' }], [L('Task', 'Cosa'), H], [L('Priority', 'Priorità'), H], [L('Due', 'Entro'), H], [L('Days left', 'Giorni'), { ...H, ha: 'r' }]]];
    items.forEach((x, i) => rows.push([x[0], x[1], x[2], [x[3], D], [`=IF(A${5 + i},"",D${5 + i}-TODAY())`, null]]));
    return { sheets: [sheet(L('To do', 'Da fare'), rows, { w: [70, 260, 100, 110, 90], freeze: { r: 4, c: 0 }, dv: [{ r: 'A5:A100', k: 'check', list: [], a: '', b: '', strict: false }, { r: 'C5:C100', k: 'list', list: pr, a: '', b: '', strict: false }],
      cf: [{ r: 'B5:E100', k: 'formula', a: '$A5=TRUE', b: '', s: { c: '#9aa29d', k: 1 } }, { r: 'C5:C100', k: 'eq', a: pr[0], b: '', s: { c: '#b3261e', b: 1 } }, { r: 'E5:E100', k: 'lt', a: '0', b: '', s: { bg: '#ffc9c9' } }] })] };
  } },
  planning: { cat: 'plan', build: planner('event') },
  wedding: { cat: 'plan', build: planner('wedding') },
  graduation: { cat: 'plan', build: planner('graduation') },
  dinner: { cat: 'plan', build: planner('dinner') },
  event: { cat: 'plan', build: (L, lang, cur) => {
    const M = { nf: currencyFormat(cur, lang) }, it = [[L('Venue', 'Location'), 1500, 1500], [L('Catering', 'Catering'), 2200, 2480], [L('Music', 'Musica'), 600, 550], [L('Flowers', 'Fiori'), 300, 340], [L('Photographer', 'Fotografo'), 800, 800], [L('Invitations', 'Inviti'), 150, 120]];
    const rows = [[[L('Event budget', 'Budget evento'), TITLE]], [[L('Guests', 'Invitati'), SUB], [80, { b: 1 }]], [], [[L('Item', 'Voce'), H], [L('Planned', 'Previsto'), { ...H, ha: 'r' }], [L('Actual', 'Effettivo'), { ...H, ha: 'r' }], [L('Difference', 'Differenza'), { ...H, ha: 'r' }]]];
    it.forEach((x, i) => rows.push([x[0], [x[1], M], [x[2], M], [`=B${5 + i}-C${5 + i}`, M]]));
    rows.push([[L('Total', 'Totale'), TOT], ['=SUM(B5:B10)', { ...TOT, ...M }], ['=SUM(C5:C10)', { ...TOT, ...M }], ['=B11-C11', { ...TOT, ...M }]], [], [L('Per guest', 'Per invitato'), ['=B11/$B$2', M], ['=C11/$B$2', M]]);
    return { sheets: [sheet(L('Budget', 'Budget'), rows, { w: [170, 120, 120, 120], cf: [{ r: 'D5:D11', k: 'lt', a: '0', b: '', s: { c: '#b3261e', b: 1 } }], charts: [{ k: 'bar', r: 'A4:C10', title: L('Planned and actual', 'Previsto ed effettivo'), x: 600, y: 60, w: 440, h: 300 }] })] };
  } },
  loan: { cat: 'money', build: (L, lang, cur) => {
    const M = { nf: currencyFormat(cur, lang) };
    const rows = [[[L('Loan calculator', 'Calcolo del mutuo'), TITLE]], [], [[L('Amount', 'Importo'), HL], [150000, { ...M, b: 1 }]], [[L('Yearly rate', 'Tasso annuo'), HL], [0.034, { nf: '0.00%', b: 1 }]], [[L('Years', 'Anni'), HL], [25, { b: 1 }]], [],
      [[L('Monthly payment', 'Rata mensile'), { b: 1, fz: 13 }], ['=-PMT(B4/12,B5*12,B3)', { ...M, b: 1, fz: 13, c: G }]], [L('Total paid', 'Totale pagato'), ['=B7*B5*12', M]], [L('Total interest', 'Interessi totali'), ['=B8-B3', M]], [],
      [[L('Payment', 'Rata'), H], [L('Interest', 'Interessi'), { ...H, ha: 'r' }], [L('Capital', 'Capitale'), { ...H, ha: 'r' }], [L('Left to pay', 'Debito residuo'), { ...H, ha: 'r' }]]];
    for (let i = 1; i <= 24; i++) { const r = 11 + i; rows.push([i, [`=-IPMT($B$4/12,A${r},$B$5*12,$B$3)`, M], [`=-PPMT($B$4/12,A${r},$B$5*12,$B$3)`, M], [i === 1 ? `=B3-C${r}` : `=D${r - 1}-C${r}`, M]]); }
    return { sheets: [sheet(L('Loan', 'Mutuo'), rows, { w: [170, 140, 140, 150], freeze: { r: 11, c: 0 }, charts: [{ k: 'stacked', r: 'A11:C35', title: L('Interest and capital', 'Interessi e capitale'), x: 640, y: 40, w: 460, h: 300 }] })] };
  } },
  savings: { cat: 'money', build: (L, lang, cur) => {
    const M = { nf: currencyFormat(cur, lang, 0) };
    const rows = [[[L('Savings goal', 'Obiettivo di risparmio'), TITLE]], [], [[L('Goal', 'Obiettivo'), HL], [10000, { ...M, b: 1 }]], [[L('Saved so far', 'Già messo da parte'), HL], [1500, { ...M, b: 1 }]], [[L('Each month', 'Ogni mese'), HL], [250, { ...M, b: 1 }]], [[L('Yearly return', 'Rendimento annuo'), HL], [0.02, { nf: '0.0%', b: 1 }]], [],
      [[L('Months to the goal', 'Mesi per arrivarci'), { b: 1 }], ['=ROUNDUP(NPER(B6/12,-B5,-B4,B3),0)', { b: 1, c: G, fz: 13 }]], [L('Reached on', 'Raggiunto il'), ['=EDATE(TODAY(),B8)', { nf: 'mmmm yyyy', b: 1 }]], [],
      [[L('Year', 'Anno'), H], [L('Balance', 'Saldo'), { ...H, ha: 'r' }]]];
    for (let y = 0; y <= 5; y++) rows.push([y, [`=FV($B$6/12,A${12 + y}*12,-$B$5,-$B$4)`, M]]);
    return { sheets: [sheet(L('Savings', 'Risparmi'), rows, { w: [190, 140], cf: [{ r: 'B12:B17', k: 'formula', a: 'B12>=$B$3', b: '', s: { bg: '#d3f3d8', b: 1 } }], charts: [{ k: 'area', r: 'A11:B17', title: L('Balance over time', 'Saldo nel tempo'), x: 400, y: 40, w: 460, h: 280 }] })] };
  } },  subscriptions: { cat: 'money', build: (L, lang, cur) => {
    const M = { nf: currencyFormat(cur, lang) }, D = { nf: dateFormat(lang) }, mo = L('Month', 'Mese'), yr = L('Year', 'Anno');
    // the days to come, from the day the sheet is made
    const now = new Date(), day = (n) => toSerial(now.getFullYear(), now.getMonth() + 1, now.getDate()) + n;
    const subs = [[L('Music', 'Musica'), 10.99, mo, day(5)], [L('Video', 'Video'), 12.99, mo, day(17)], [L('Cloud storage', 'Spazio cloud'), 29.99, yr, day(64)], [L('News', 'Giornale'), 7.99, mo, day(10)], [L('Gym', 'Palestra'), 420, yr, day(267)], [L('Phone', 'Telefono'), 9.99, mo, day(23)]];
    const rows = [[[L('Subscriptions', 'Abbonamenti'), TITLE]], [[L('What you pay every month, and when each one renews', 'Quanto paghi ogni mese, e quando si rinnova ciascuno'), SUB]],
      [[L('Service', 'Servizio'), H], [L('Price', 'Prezzo'), { ...H, ha: 'r' }], [L('Every', 'Ogni'), H], [L('Per month', 'Al mese'), { ...H, ha: 'r' }], [L('Renews on', 'Si rinnova il'), H], [L('Days left', 'Giorni'), { ...H, ha: 'r' }]]];
    subs.forEach((x, i) => { const r = 4 + i; rows.push([x[0], [x[1], M], x[2], [`=IF(C${r}="${yr}",B${r}/12,B${r})`, M], [x[3], D], `=IF(E${r}>=TODAY(),E${r},EDATE(E${r},IF(C${r}="${yr}",12,1)*(INT(DATEDIF(E${r},TODAY()-1,"m")/IF(C${r}="${yr}",12,1))+1)))-TODAY()`]); });
    rows.push([], [[L('Per month', 'Al mese'), TOT], ['', TOT], ['', TOT], ['=SUM(D4:D9)', { ...TOT, ...M }]], [[L('Per year', "All'anno"), { b: 1 }], null, null, ['=D11*12', { ...M, b: 1 }]]);
    return { sheets: [sheet(L('Subscriptions', 'Abbonamenti'), rows, { w: [170, 100, 90, 110, 120, 80], freeze: { r: 3, c: 0 }, dv: [{ r: 'C4:C40', k: 'list', list: [mo, yr], a: '', b: '', strict: true }],
      cf: [{ r: 'F4:F40', k: 'lt', a: '8', b: '', s: { bg: '#fff3a3', b: 1 } }] })] };
  } },
  habits: { cat: 'plan', build: (L) => {
    const habits = [L('Read 20 minutes', 'Leggere 20 minuti'), L('Walk 8000 steps', 'Camminare 8000 passi'), L('Drink 2 litres of water', 'Bere 2 litri d’acqua'), L('No phone after 22:00', 'Niente telefono dopo le 22'), L('Stretch', 'Stretching')];
    const days = 14, rows = [[[L('Habit tracker', 'Monitoraggio abitudini'), TITLE]], [[L('Tick every day you keep it: the last column says how it goes', 'Spunta ogni giorno in cui la mantieni: l’ultima colonna dice come va'), SUB]],
      [[L('Habit', 'Abitudine'), H], ...Array.from({ length: days }, (_, i) => [i + 1, { ...H, ha: 'c' }]), [L('Done', 'Fatto'), { ...H, ha: 'r' }]]];
    const last = colName(1 + days), pc = colName(2 + days);
    habits.forEach((x, i) => { const r = 4 + i; rows.push([x, ...Array.from({ length: days }, (_, d) => d < 7 + 2 * i && (d * (i + 1)) % 5 !== 4), [`=COUNTIF(B${r}:${last}${r},TRUE)/${days}`, { nf: '0%', b: 1 }]]); });
    return { sheets: [sheet(L('Habits', 'Abitudini'), rows, { w: [200, ...Array(days).fill(40), 80], freeze: { r: 3, c: 1 }, dv: [{ r: `B4:${last}20`, k: 'check', list: [], a: '', b: '', strict: false }],
      cf: [{ r: `${pc}4:${pc}20`, k: 'scale', a: '', b: '', s: {}, c1: '#ffc9c9', c3: '#fff3a3', c2: '#c8e6a0' }] })] };
  } },
  meals: { cat: 'personal', build: (L) => {
    const days = [L('Monday', 'Lunedì'), L('Tuesday', 'Martedì'), L('Wednesday', 'Mercoledì'), L('Thursday', 'Giovedì'), L('Friday', 'Venerdì'), L('Saturday', 'Sabato'), L('Sunday', 'Domenica')];
    const food = [[L('Yogurt and fruit', 'Yogurt e frutta'), L('Pasta with tomato', 'Pasta al pomodoro'), L('Grilled fish, salad', 'Pesce alla griglia, insalata')], [L('Toast and eggs', 'Toast e uova'), L('Rice salad', 'Insalata di riso'), L('Vegetable soup', 'Minestrone')],
      [L('Porridge', 'Porridge'), L('Chicken wrap', 'Piadina con pollo'), L('Pizza', 'Pizza')], [L('Yogurt and fruit', 'Yogurt e frutta'), L('Lentil soup', 'Zuppa di lenticchie'), L('Omelette, vegetables', 'Frittata, verdure')],
      [L('Toast and jam', 'Fette biscottate e marmellata'), L('Poke bowl', 'Poke'), L('Burgers', 'Hamburger')], [L('Pancakes', 'Pancake'), L('Out with friends', 'Fuori con gli amici'), L('Risotto', 'Risotto')], [L('Croissant', 'Cornetto'), L('Family lunch', 'Pranzo in famiglia'), L('Light: soup', 'Leggero: zuppa')]];
    const rows = [[[L('Meal plan', 'Menu della settimana'), TITLE]], [], [['', H], [L('Breakfast', 'Colazione'), H], [L('Lunch', 'Pranzo'), H], [L('Dinner', 'Cena'), H], [L('To buy', 'Da comprare'), H]]];
    days.forEach((d, i) => rows.push([[d, { b: 1, bg: GL }], [food[i][0], { w: 1 }], [food[i][1], { w: 1 }], [food[i][2], { w: 1 }], ['', { w: 1, c: '#66725c' }]]));
    return { sheets: [sheet(L('Week', 'Settimana'), rows, { w: [110, 190, 190, 190, 200], freeze: { r: 3, c: 1 }, h: Object.fromEntries(days.map((_, i) => [4 + i, 40])) })] };
  } },
  pipeline: { cat: 'work', build: (L, lang, cur) => {
    const M = { nf: currencyFormat(cur, lang, 0) }, D = { nf: dateFormat(lang) };
    const st = [L('New', 'Nuovo'), L('Contacted', 'Contattato'), L('Proposal', 'Proposta'), L('Won', 'Vinto'), L('Lost', 'Perso')];
    const leads = [['Rossi Srl', 'Anna Rossi', 12000, st[2], toSerial(2026, 12, 4)], ['Blu Design', 'Marco Blu', 4500, st[1], toSerial(2026, 12, 2)], ['Verde Bio', 'Sara Verdi', 8000, st[3], null], ['Nord Logistica', 'Luca Neri', 20000, st[0], toSerial(2026, 12, 9)], ['Studio Sole', 'Elena Sole', 3000, st[4], null], ['Alfa Tech', 'Paolo Gallo', 15000, st[2], toSerial(2026, 12, 11)]];
    const rows = [[[L('Sales pipeline', 'Pipeline di vendita'), TITLE]], [],
      [[L('Company', 'Azienda'), H], [L('Contact', 'Referente'), H], [L('Value', 'Valore'), { ...H, ha: 'r' }], [L('Stage', 'Fase'), H], [L('Next step', 'Prossimo passo'), H], [L('Notes', 'Note'), H]]];
    leads.forEach((x) => rows.push([x[0], x[1], [x[2], M], x[3], x[4] ? [x[4], D] : '', '']));
    const sum = [[], [[L('By stage', 'Per fase'), H], [L('Value', 'Valore'), { ...H, ha: 'r' }], [L('Leads', 'Contatti'), { ...H, ha: 'r' }]]];
    st.forEach((x, i) => sum.push([x, [`=SUMIF($D$4:$D$100,H${3 + i},$C$4:$C$100)`, M], `=COUNTIF($D$4:$D$100,H${3 + i})`]));
    const s0 = sheet(L('Pipeline', 'Pipeline'), rows, { w: [160, 140, 110, 120, 120, 200, 30, 140, 110, 80], freeze: { r: 3, c: 1 }, dv: [{ r: 'D4:D100', k: 'list', list: st, a: '', b: '', strict: true }],
      cf: [{ r: 'A4:F100', k: 'formula', a: `$D4="${st[3]}"`, b: '', s: { bg: '#d3f3d8' } }, { r: 'A4:F100', k: 'formula', a: `$D4="${st[4]}"`, b: '', s: { c: '#9aa29d' } }, { r: 'E4:E100', k: 'formula', a: 'AND(E4<>"",E4<TODAY())', b: '', s: { c: '#b3261e', b: 1 } }],
      charts: [{ k: 'column', r: 'H2:I7', title: L('Value by stage', 'Valore per fase'), x: 720, y: 280, w: 420, h: 280 }] });
    sum.forEach((row, i) => row.forEach((x, j) => { if (!x || (Array.isArray(x) && !x.length)) return; const [v, stl] = Array.isArray(x) ? x : [x, null], k = colName(8 + j) + (1 + i), c = {}; if (typeof v === 'string' && v[0] === '=') c.f = v; else c.v = v; if (stl) c.s = stl; s0.cells[k] = c; }));
    return { sheets: [s0] };
  } },
};

/** A workbook from a template, in the language of the app. */
export function fromTemplate(id, o = {}) {
  const lang = o.lang || 'en', L = (en, it) => (lang === 'it' ? it : en), cur = o.currency || 'EUR';
  const b = (TEMPLATES[id] || TEMPLATES.blank).build(L, lang, cur);
  return { settings: { lang: o.bookLang || (lang === 'it' ? 'it' : 'en'), currency: cur, font: 'sans', fontSize: 10, ...(b.settings || {}) }, sheets: b.sheets };
}
