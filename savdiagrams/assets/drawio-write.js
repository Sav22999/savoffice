/**
 * diagrams.net / draw.io files written by SavDiagrams: the inverse of drawio.js. One page, uncompressed XML, the same bytes
 * for the same diagram (ids come from the ids of the items, no dates), so that a hash tells whether the file changed.
 *
 * Every kind of SavDiagrams becomes the draw.io shape (basic shape, UML, BPMN, Cisco / AWS / electrical / floor plan /
 * mockup stencil) that drawio.js reads back as that kind; a kind that draw.io does not have becomes the closest shape, and
 * the style keeps `savKind=<kind>` (draw.io keeps unknown style keys as they are), so a reader that knows the key gets it
 * back exactly. Containers hold what lies inside them (swimlanes, lifelines, frames, boxes…), groups are draw.io groups.
 *
 * drawioUnread(xml) tells whether a .drawio file has parts that drawio.js does not read (more pages, images, tables, layers,
 * shapes it turns into others…): writing over such a file would lose them. drawioUnreadParts(xml) lists them.
 */
import { UNDER, COMPART, CONTAINERS, parts } from './model.js';
import { route, lifeHead, frameTag, cardAvatar } from './shapes.js';

/**
 * What SavDiagrams has that does not come back the same from a .drawio (read back by drawio.js as it is now), for the
 * interface: { key: [en, it] }. With the patch of drawio.js (drawio-read.patch) only blank_lines is left, and look when the
 * grid is shown without snapping or the other way round (draw.io has one switch for both).
 */
export const DRAWIO_LOST = {
  shapes: ['Shapes that draw.io does not have (they become similar shapes)', 'Forme che draw.io non ha (diventano forme simili)'],
  photos: ['Photos of the org chart cards', 'Foto delle schede dell’organigramma'],
  dotted: ['Dotted lines (they become dashed)', 'Linee punteggiate (diventano tratteggiate)'],
  hand: ['Handwritten font', 'Carattere scritto a mano'],
  locks: ['Locked items', 'Elementi bloccati'],
  look: ['Background colour and grid of the diagram', 'Colore di sfondo e griglia del diagramma'],
  grouped_lines: ['Connectors inside groups (they leave the group)', 'Connettori nei gruppi (escono dal gruppo)'],
  blank_lines: ['Empty lines and spaces at the start or end of a text', 'Righe vuote e spazi all’inizio o alla fine di un testo'],
};

// ------------------------------------------------------------------ helpers

const r2 = (v) => { const n = Math.round((+v || 0) * 100) / 100; return Object.is(n, -0) ? 0 : n; };
const r3 = (v) => { const n = Math.round((+v || 0) * 1000) / 1000; return Object.is(n, -0) ? 0 : n; };
const num = (v) => String(r2(v));
/** XML attribute value. */
const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  .replace(/\n/g, '&#xa;').replace(/\r/g, '&#xd;').replace(/\t/g, '&#x9;');
/** A text as the HTML of a draw.io label (html=1): lines with <br>, runs of spaces kept with non-breaking spaces. */
const html = (s) => String(s || '').split('\n').map((l) => l.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/ {2,}/g, (m) => ' ' + '&nbsp;'.repeat(m.length - 1)).replace(/^ /, '&nbsp;').replace(/ $/, '&nbsp;')).join('<br>');
/** A style string from its parts: "name" (a bare token) or [key, value]; empty values left out. */
const style = (list) => list.filter((p) => p !== null && p !== undefined && p !== '' && !(Array.isArray(p) && (p[1] === undefined || p[1] === null || p[1] === '')))
  .map((p) => (Array.isArray(p) ? `${p[0]}=${p[1]}` : p)).join(';') + ';';
const tokens = (s) => s.split(';').filter(Boolean).map((t) => { const k = t.indexOf('='); return k < 0 ? t : [t.slice(0, k), t.slice(k + 1)]; });

// ------------------------------------------------------------------ kinds

const LABEL_UNDER = 'verticalLabelPosition=bottom;verticalAlign=top;labelPosition=center;align=center';
const AWS = (icon) => `shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.${icon}`;
const EL = (s) => `shape=mxgraph.electrical.${s};pointerEvents=1`;
/**
 * k -> [style (a function of the node when it depends on its size), forced align, forced vertical align]. The style is what
 * drawio.js reads back as that kind (kindOf), or, for a kind draw.io does not have, the closest shape (DRAWIO_BECOMES).
 */
const KIND = {
  rect: ['rounded=0'], round: ['rounded=1'], diamond: ['rhombus'], ellipse: ['ellipse'],
  para: ['shape=parallelogram;perimeter=parallelogramPerimeter;fixedSize=1'], cyl: ['shape=cylinder3;boundedLbl=1;backgroundOutline=1;size=15'],
  doc: ['shape=document;boundedLbl=1'], note: ['shape=note;backgroundOutline=1;size=15'], person: ['shape=umlActor;outlineConnect=0'],
  cloud: ['ellipse;shape=cloud'], text: ['text'],
  router: ['shape=mxgraph.cisco.routers.router;outlineConnect=0'], switch: ['shape=mxgraph.cisco.switches.workgroup_switch;outlineConnect=0'],
  server: ['shape=mxgraph.cisco.servers.fileserver;outlineConnect=0'], firewall: ['shape=mxgraph.cisco.security.firewall;outlineConnect=0'],
  pc: ['shape=mxgraph.cisco.computers_and_peripherals.pc;outlineConnect=0'], laptop: ['shape=mxgraph.cisco.computers_and_peripherals.laptop;outlineConnect=0'],
  phone: ['shape=mxgraph.cisco.modems_and_phones.cell_phone;outlineConnect=0'], printer: ['shape=mxgraph.cisco.computers_and_peripherals.printer;outlineConnect=0'],
  ap: ['shape=mxgraph.cisco.misc.access_point;outlineConnect=0'],
  // class and entity: written by compartments() as a draw.io class (a swimlane with a stack of rows)
  package: [(n) => `shape=folder;tabWidth=${num(Math.min(n.w * .4, 80))};tabHeight=${num(Math.min(22, n.h * .2))};tabPosition=left;spacingTop=${num(Math.min(22, n.h * .2))};container=1;collapsible=0`, 'left', 'top'],
  comp: ['shape=component;jettyWidth=8;jettyHeight=4'],
  cube: [(n) => `shape=cube;boundedLbl=1;backgroundOutline=1;size=${num(Math.min(n.w, n.h) * .15)};container=1;collapsible=0`],
  lifeline: [(n) => `shape=umlLifeline;perimeter=lifelinePerimeter;container=1;dropTarget=0;collapsible=0;recursiveResize=0;outlineConnect=0;portConstraint=eastwest;size=${num(lifeHead(n))}`],
  frame: [(n) => { const [tw, th] = frameTag(n); return `shape=umlFrame;pointerEvents=0;container=1;collapsible=0;width=${num(tw)};height=${num(th)}`; }],
  box: ['rounded=0;container=1;collapsible=0', null, 'top'],
  start: ['ellipse;shape=startState'], end: ['ellipse;shape=endState'],
  card: [(n) => { const a = cardAvatar(n); return `rounded=1;arcSize=${num(Math.min(12, n.h * .2) / Math.max(1, Math.min(n.w, n.h)) * 100)};spacingLeft=${num(a.r * 2 + 14)}`; }],
  track: [(n) => `swimlane;horizontal=0;startSize=${num(Math.min(130, n.w * .25))};collapsible=0;container=1`],
  axis: ['shape=partialRectangle;top=0;left=0;right=0;bottom=1;spacingBottom=6', null, 'bottom'], // its labels side by side: see label()
  mile: ['rhombus'],
  subproc: ['shape=mxgraph.bpmn.task2;rectStyle=rounded;size=10;taskMarker=abstract;bpmnShapeType=subprocess;isLoopSub=1'],
  bstart: ['shape=mxgraph.bpmn.event;perimeter=ellipsePerimeter;outlineConnect=0;aspect=fixed;outline=standard;symbol=general'],
  binter: ['shape=mxgraph.bpmn.event;perimeter=ellipsePerimeter;outlineConnect=0;aspect=fixed;outline=catching;symbol=general'],
  bend: ['shape=mxgraph.bpmn.event;perimeter=ellipsePerimeter;outlineConnect=0;aspect=fixed;outline=end;symbol=general'],
  gwx: ['shape=mxgraph.bpmn.gateway2;perimeter=rhombusPerimeter;outlineConnect=0;outline=none;symbol=none;gwType=exclusive'],
  gwp: ['shape=mxgraph.bpmn.gateway2;perimeter=rhombusPerimeter;outlineConnect=0;outline=none;symbol=none;gwType=parallel'],
  gwo: ['shape=mxgraph.bpmn.gateway2;perimeter=rhombusPerimeter;outlineConnect=0;outline=end;symbol=general;gwType=inclusive'],
  lane: [(n) => `swimlane;horizontal=0;startSize=${num(Math.min(36, n.w * .3))};collapsible=0;container=1`],
  vlane: [(n) => `swimlane;startSize=${num(Math.min(36, n.h * .3))};collapsible=0;container=1`],
  panel: ['rounded=1;arcSize=5', null, 'top'],
  chevron: [(n) => `shape=step;perimeter=stepPerimeter;fixedSize=1;size=${num(Math.min(n.h * .35, n.w * .3))}`],
  smile: ['ellipse'], meh: ['ellipse'], frown: ['ellipse'],
  divider: ['line', 'left', 'top'],
  // the address in the bar of the window (its own texts are blanked: mainText)
  browser: ['shape=mxgraph.mockup.containers.browserWindow;rSize=0;strokeColor2=#008cff;strokeColor3=#c4c4c4;mainText= , ;recursiveResize=0;container=1;collapsible=0;spacingLeft=110;spacingTop=44', 'left', 'top'],
  mobile: ['shape=mxgraph.android.phone2;container=1;collapsible=0', null, 'top'],
  imgph: ['shape=mxgraph.mockup.graphics.simpleIcon'],
  check: [(n) => `shape=mxgraph.mockup.forms.checkbox;spacingLeft=${num(Math.min(n.h, 20) + 4)}`, 'left'],
  toggle: ['shape=mxgraph.mockup.buttons.onOffButton;buttonState=on;mainText= , ', 'left'],
  lorem: ['text'],
  select: ['shape=mxgraph.mockup.forms.comboBox;mainText= ;fillColor2=none', 'left'],
  store: ['shape=mxgraph.dfd.dataStoreID'],
  c4person: ['shape=mxgraph.c4.person2'],
  func: [AWS('lambda')], queue: [AWS('sqs')], bucket: [AWS('s3')], cdn: [AWS('cloudfront')], lb: [AWS('elastic_load_balancing')], apigw: [AWS('api_gateway')],
  res: [EL('resistors.resistor_1')], cap: [EL('capacitors.capacitor_1')], ind: [EL('inductors.inductor')], bat: [EL('miscellaneous.monocell_battery')],
  eswitch: [EL('electro-mechanical.singleSwitch;elSwitchState=off')], lamp: [EL('opto_electronics.lamp')], diode: [EL('diodes.diode')],
  led: [EL('opto_electronics.led_2')], gnd: [EL('signal_sources.signal_ground')],
  door: ['shape=mxgraph.floorplan.doorLeft'], window: ['shape=mxgraph.floorplan.window'], bed: ['shape=mxgraph.floorplan.bed_double'],
  sofa: ['shape=mxgraph.floorplan.sofa'], dtable: ['shape=mxgraph.floorplan.table'], stairs: ['shape=mxgraph.floorplan.stairs'],
};
/** The kind drawio.js (as it is now) reads back for a style written here, when it is not the same kind. */
export const DRAWIO_BECOMES = { comp: 'rect', cube: 'rect', package: 'rect', box: 'rect', card: 'round', track: 'lane', axis: 'rect', mile: 'diamond',
  entity: 'class', subproc: 'round', panel: 'round', chevron: 'rect', smile: 'ellipse', meh: 'ellipse', frown: 'ellipse', divider: 'rect', mobile: 'phone',
  imgph: 'rect', toggle: 'rect', lorem: 'text' };

const HEAD = { none: ['none', 0], arrow: ['classic', 1], open: ['open', 0], tri: ['block', 0], diamond: ['diamond', 1], odiamond: ['diamond', 0],
  circle: ['oval', 1], ocircle: ['oval', 0], bar: ['dash', 0], er1: ['ERmandOne', 0], er01: ['ERzeroToOne', 0], ern: ['ERoneToMany', 0], er0n: ['ERzeroToMany', 0] };
const FONT = { sans: '', serif: 'Georgia', mono: 'Courier New', hand: 'Caveat' };

/** The parts of the look that every node and connector writes the same way. */
function look(i, node) {
  const l = [];
  if (node) {
    l.push(['fillColor', i.f || 'none']);
    l.push(['strokeColor', i.c && i.s > 0 ? i.c : 'none']);
  } else l.push(['strokeColor', i.c]);
  if (i.s > 0) l.push(['strokeWidth', num(i.s)]);
  if (i.d) l.push(['dashed', '1']);
  if (i.d === 'dot') l.push(['dashPattern', '1 4']);
  l.push(['fontColor', i.tc], ['fontSize', String(r3(i.fs / 1.15))]); // drawio.js reads fontSize × 1.15
  return l;
}
function textLook(n) {
  const l = [];
  if (FONT[n.ff]) l.push(['fontFamily', FONT[n.ff]]);
  const fst = (n.b ? 1 : 0) | (n.i ? 2 : 0);
  if (fst) l.push(['fontStyle', String(fst)]);
  return l;
}

// ------------------------------------------------------------------ the writer

/** The XML of a .drawio file of a diagram {title, settings, items} (a string, the same for the same diagram). */
export function drawioXML(d) {
  const items = d.items || [], settings = d.settings || {}, bg = /^#[0-9a-f]{6}$/i.test(settings.bg || '') ? settings.bg : '#ffffff';
  const nodes = items.filter((i) => i.t === 'node'), byId = new Map(nodes.map((n) => [n.id, n])), get = (id) => byId.get(id);
  const index = new Map(items.map((i, k) => [i.id, k]));
  const cid = (id) => (id === '0' || id === '1' ? 'i-' + id : id);
  const gid = (g) => 'g:' + g;

  // groups: their box (the nodes and the free ends of their connectors), placed before their first item
  const groups = new Map();
  for (const i of items) {
    if (!i.g) continue;
    const box = groups.get(i.g) || { first: index.get(i.id), x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
    const add = (x, y, w = 0, h = 0) => { box.x1 = Math.min(box.x1, x); box.y1 = Math.min(box.y1, y); box.x2 = Math.max(box.x2, x + w); box.y2 = Math.max(box.y2, y + h); };
    if (i.t === 'node') add(i.x, i.y, i.w, i.h);
    else for (const e of [i.a, i.b]) if (!e?.n) add(e?.x || 0, e?.y || 0);
    groups.set(i.g, box);
  }
  for (const b of groups.values()) if (!Number.isFinite(b.x1)) Object.assign(b, { x1: 0, y1: 0, x2: 1, y2: 1 });
  // containers: a node (or a group) not in a group goes inside the smallest container drawn before it that holds it whole
  const inside = (c, x, y, w, h) => x >= c.x - .5 && y >= c.y - .5 && x + w <= c.x + c.w + .5 && y + h <= c.y + c.h + .5;
  const holder = (k, x, y, w, h, notGroup) => {
    let best = null;
    for (let j = 0; j < k; j++) {
      const c = items[j];
      if (c.t !== 'node' || !CONTAINERS.has(c.k) || (notGroup && c.g === notGroup)) continue;
      if (inside(c, x, y, w, h) && !(c.x === x && c.y === y && c.w === w && c.h === h) && (!best || c.w * c.h < best.w * best.h)) best = c;
    }
    return best;
  };
  const parent = new Map(); // item id or 'g:'+group -> {id, x, y} (the cell it is inside and its place on the page)
  for (const [g, b] of groups) { const c = holder(b.first, b.x1, b.y1, b.x2 - b.x1, b.y2 - b.y1, g); if (c) parent.set(gid(g), { id: cid(c.id), x: c.x, y: c.y }); }
  items.forEach((i, k) => {
    if (i.g) { const b = groups.get(i.g); parent.set(i.id, { id: gid(i.g), x: b.x1, y: b.y1 }); return; }
    if (i.t !== 'node') return;
    const c = holder(k, i.x, i.y, i.w, i.h);
    if (c) parent.set(i.id, { id: cid(c.id), x: c.x, y: c.y });
  });

  const out = [];
  const cell = (id, value, st, kind, par, geo, extra = '') => out.push(`<mxCell id="${attr(id)}" value="${attr(value)}" style="${attr(st)}" ${kind}="1"${extra} parent="${attr(par)}">${geo}</mxCell>`);
  const rect = (x, y, w, h) => `<mxGeometry x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" as="geometry"/>`;
  const done = new Set();

  items.forEach((i) => {
    if (i.g && !done.has(i.g)) {
      done.add(i.g);
      const b = groups.get(i.g), p = parent.get(gid(i.g)) || { id: '1', x: 0, y: 0 };
      cell(gid(i.g), '', 'group;', 'vertex', p.id, rect(b.x1 - p.x, b.y1 - p.y, b.x2 - b.x1, b.y2 - b.y1), ' connectable="0"');
    }
    const p = parent.get(i.id) || { id: '1', x: 0, y: 0 };
    if (i.t === 'node') writeNode(i, p);
    else if (i.t === 'edge') writeEdge(i, p);
  });

  function writeNode(n, p) {
    if (COMPART.has(n.k)) return compartments(n, p);
    const [base, fal, fva] = KIND[n.k] || KIND.rect, under = UNDER.has(n.k);
    const al = under ? 'center' : fal || n.al, va = under ? 'top' : fva || n.va;
    const list = [...tokens(typeof base === 'function' ? base(n) : base), 'html=1', 'whiteSpace=wrap', ...look(n.k === 'start' && n.c ? { ...n, f: n.c } : n, true), ...textLook(n)]; // a start is a dot of its stroke colour
    if (under) list.push(...tokens(LABEL_UNDER)); else list.push(['align', al], ['verticalAlign', va]);
    if (n.k === 'card' && n.img) { const m = /^data:(image\/[a-z]+);base64,(.*)$/.exec(n.img), a = cardAvatar(n); if (m) list.push(['image', `data:${m[1]},${m[2]}`], ['imageWidth', num(a.r * 2)], ['imageHeight', num(a.r * 2)], ['imageAlign', 'left'], ['imageVerticalAlign', 'middle']); }
    if (al !== n.al) list.push(['savAl', n.al]);
    if (va !== n.va) list.push(['savVa', n.va]);
    if (n.lk) list.push(['locked', '1']);
    list.push(['savKind', n.k]);
    cell(cid(n.id), label(n), style(list), 'vertex', p.id, rect(n.x - p.x, n.y - p.y, n.w, n.h));
  }
  /** The label of a node: its text as HTML; the labels of a timeline axis side by side (each a block: drawio.js reads lines). */
  function label(n) {
    if (n.k !== 'axis' || !n.text) return html(n.text);
    const lines = String(n.text).split('\n'), w = r2((n.w - 4) / Math.max(1, lines.filter((l) => l.trim()).length));
    return lines.map((l) => `<div style="display:inline-block;width:${l.trim() ? w : 0}px;text-align:center">${html(l)}</div>`).join('');
  }

  /** A UML class or a table of a database: a draw.io class, its name on top, a row for every part and a line between them. */
  function compartments(n, p) {
    const lh = n.fs * 1.25, ps = parts(n.text, n.k), head = Math.max(1, ps[0].length) * lh + 14;
    const list = ['swimlane', 'childLayout=stackLayout', 'horizontal=1', ['startSize', num(head)], 'horizontalStack=0', 'resizeParent=1', 'resizeParentMax=0', 'resizeLast=0',
      'collapsible=0', 'marginBottom=0', 'html=1', 'whiteSpace=wrap', ...look(n, true), ['swimlaneFillColor', n.f || 'none'], ...textLook(n), ['align', 'center'], ['verticalAlign', 'top']];
    if (n.al !== 'center') list.push(['savAl', n.al]);
    if (n.va !== 'top') list.push(['savVa', n.va]);
    if (n.lk) list.push(['locked', '1']);
    list.push(['savKind', n.k]);
    const id = cid(n.id);
    cell(id, html(ps[0].join('\n')), style(list), 'vertex', p.id, rect(n.x - p.x, n.y - p.y, n.w, n.h));
    // drawio.js puts a line "--" before the first row of text when no line row comes before it: an empty first part is a line
    const rowSt = style(['text', ['strokeColor', 'none'], ['fillColor', 'none'], ['align', 'left'], ['verticalAlign', 'middle'], ['spacingLeft', '4'], ['spacingRight', '4'], 'overflow=hidden',
      'rotatable=0', 'points=[[0,0.5],[1,0.5]]', 'portConstraint=eastwest', 'html=1', 'whiteSpace=wrap', ['fontColor', n.tc], ['fontSize', String(r3(n.fs / 1.15))], ...(FONT[n.ff] ? [['fontFamily', FONT[n.ff]]] : [])]);
    const lineSt = 'line;strokeWidth=1;fillColor=none;align=left;verticalAlign=middle;spacingTop=-1;spacingLeft=3;spacingRight=3;rotatable=0;labelPosition=right;points=[];portConstraint=eastwest;strokeColor=inherit;';
    // the heights of the parts as SavDiagrams draws them (compRows): a line row takes its 8 from the part it opens
    let y = head, r = 0;
    const rows = [];
    ps.slice(1).forEach((lines, k) => {
      const hh = lines.length ? lines.length * lh + 10 : 12;
      if (!lines.length) rows.push(['line', '', hh]);
      else if (k === 0) rows.push(['text', lines.join('\n'), hh]);
      else rows.push(['line', '', 8], ['text', lines.join('\n'), Math.max(lh, hh - 8)]);
    });
    rows.forEach(([kind, txt, hh], k) => {
      if (k === rows.length - 1 && kind === 'text') hh = Math.max(hh, n.h - y);
      cell(`${id}:r${r++}`, kind === 'text' ? html(txt) : '', kind === 'text' ? rowSt : lineSt, 'vertex', id, rect(0, y, n.w, hh));
      y += hh;
    });
  }

  function writeEdge(e, p) {
    const list = [];
    if (e.r === 'elbow') list.push('edgeStyle=orthogonalEdgeStyle', 'rounded=0', 'orthogonalLoop=1', 'jettySize=auto');
    else if (e.r === 'curve') list.push('curved=1');
    list.push('html=1', ...look(e, false));
    const [sa, sf] = HEAD[e.sa] || HEAD.none, [ea, ef] = HEAD[e.ea] || HEAD.arrow;
    list.push(['startArrow', sa], ['startFill', String(sf)], ['endArrow', ea], ['endFill', String(ef)]);
    // the side an end leaves from, and where along it
    const at = (end, pre) => {
      const n = end?.n && get(end.n);
      if (!n || !end.p) return;
      let x, y;
      const o = end.o ?? null;
      if (end.p === 't' || end.p === 'b') { x = o ?? .5; y = end.p === 't' ? 0 : 1; }
      else { x = end.p === 'l' ? 0 : 1; y = o ?? (n.k === 'lifeline' ? lifeHead(n) / 2 / n.h : .5); }
      list.push([pre + 'X', String(r3(x))], [pre + 'Y', String(r3(y))], [pre + 'Dx', '0'], [pre + 'Dy', '0']);
    };
    at(e.a, 'exit'); at(e.b, 'entry');
    if (e.text) list.push(['labelBackgroundColor', bg]);
    if (e.lk) list.push(['locked', '1']);
    const src = e.a?.n && get(e.a.n), dst = e.b?.n && get(e.b.n);
    let g = '';
    if (!src) g += `<mxPoint x="${num((e.a?.x || 0) - p.x)}" y="${num((e.a?.y || 0) - p.y)}" as="sourcePoint"/>`;
    if (!dst) g += `<mxPoint x="${num((e.b?.x || 0) - p.x)}" y="${num((e.b?.y || 0) - p.y)}" as="targetPoint"/>`;
    // a curve: draw.io draws it through its two handles (drawio.js does not read them back: SavDiagrams draws its own)
    if (e.r === 'curve') {
      const rt = route(e, get);
      if (rt?.curve) g += `<Array as="points">${rt.pts.slice(1, 3).map(([x, y]) => `<mxPoint x="${num(x - p.x)}" y="${num(y - p.y)}"/>`).join('')}</Array>`;
    }
    const ends = (src ? ` source="${attr(cid(src.id))}"` : '') + (dst ? ` target="${attr(cid(dst.id))}"` : '');
    cell(cid(e.id), html(e.text), style(list), 'edge', p.id, `<mxGeometry relative="1" as="geometry">${g}</mxGeometry>`, ends);
  }

  const name = String(d.title || '').trim() || 'Page-1';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<mxfile host="SavDiagrams" type="device">\n<diagram id="savdiagrams" name="${attr(name)}">\n`
    + `<mxGraphModel grid="${settings.grid === false ? 0 : 1}" gridSize="${num(settings.gs || 20)}" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="850" pageHeight="1100" background="${bg}" math="0" shadow="0">\n`
    + `<root>\n<mxCell id="0"/>\n<mxCell id="1" parent="0"/>\n${out.join('\n')}${out.length ? '\n' : ''}</root>\n</mxGraphModel>\n</diagram>\n</mxfile>\n`;
}

/** The .drawio file of a diagram (a Blob), for downloading it or saving it into SavDrive. */
export function toDrawio(d) {
  return new Blob([drawioXML(d)], { type: 'application/vnd.jgraph.mxfile' });
}

/** The keys of DRAWIO_LOST that a diagram uses (what will not come back the same from its .drawio file); patched: drawio.js reads savKind & co. */
export function drawioLostIn(d, { patched = false } = {}) {
  const items = d.items || [], out = new Set(), s = d.settings || {};
  for (const i of items) {
    if (i.t === 'node' && (DRAWIO_BECOMES[i.k] || i.k === 'entity')) out.add('shapes');
    if (i.t === 'node' && i.k === 'card' && i.img) out.add('photos');
    if (i.d === 'dot') out.add('dotted');
    if (i.t === 'node' && i.ff === 'hand') out.add('hand');
    if (i.lk) out.add('locks');
    if (i.t === 'edge' && i.g) out.add('grouped_lines');
    if (i.text && (/^\s|\s$|\n\s*\n\s*\n/.test(i.text))) out.add('blank_lines');
  }
  if ((s.bg && s.bg !== '#ffffff') || s.grid === false || s.snap === false || (s.gs && s.gs !== 20)) out.add('look');
  if (patched) for (const k of ['shapes', 'photos', 'dotted', 'hand', 'locks', 'grouped_lines', 'look']) if (k !== 'look' || (s.grid !== false) === (s.snap !== false)) out.delete(k);
  return Object.keys(DRAWIO_LOST).filter((k) => out.has(k));
}

// ------------------------------------------------------------------ what drawio.js does not read

/** What a .drawio file can hold that drawio.js does not read (writing over the file loses it): { key: [en, it] }. */
export const DRAWIO_UNREAD = {
  pages: ['Other pages (only the first one is read)', 'Altre pagine (si legge solo la prima)'],
  images: ['Pictures', 'Immagini'],
  tables: ['Tables', 'Tabelle'],
  shapes: ['Shapes that SavDiagrams draws in another way', 'Forme che SavDiagrams disegna in un altro modo'],
  layers: ['Layers and hidden items', 'Livelli ed elementi nascosti'],
  rich_text: ['Formatted text (bold words, colours, links in a text)', 'Testo formattato (parole in grassetto, colori, link in un testo)'],
  data: ['Links, tooltips and data of the shapes', 'Link, descrizioni e dati delle forme'],
  math: ['Formulas', 'Formule'],
  rotation: ['Rotated shapes', 'Forme ruotate'],
  collapsed: ['Collapsed containers', 'Contenitori chiusi'],
  connections: ['Connectors attached to connectors, rows or groups', 'Connettori attaccati a connettori, righe o gruppi'],
  // minor: the look changes, nothing disappears
  routes: ['The routes drawn by hand of the connectors', 'I percorsi tracciati a mano dei connettori'],
  styles: ['Gradients, shadows, transparency, sketch style, other fonts and heads', 'Sfumature, ombre, trasparenza, stile a mano libera, altri caratteri e punte'],
  label_places: ['Labels moved away from their shape or connector', 'Etichette spostate dalla loro forma o dal loro connettore'],
  nested_groups: ['Groups inside groups', 'Gruppi dentro gruppi'],
};
const MINOR = new Set(['routes', 'styles', 'label_places', 'nested_groups']);

// the shape of a kind as written here: "shape=x", "resIcon=y" (cloud icons) or a bare token (a named style of draw.io)
const shapeTokens = (k) => {
  const [base] = KIND[k], s = typeof base === 'function' ? base({ x: 0, y: 0, w: 100, h: 100, fs: 16, text: '' }) : base, out = [];
  for (const t of tokens(s)) if (Array.isArray(t) ? t[0] === 'shape' || t[0] === 'resIcon' : true) out.push(Array.isArray(t) ? t[1] : t);
  return out.filter((t) => !/^(rounded|html)$/.test(t));
};
// the shapes drawio.js gives back the same: those this module writes for a kind that drawio.js reads back as that kind (with
// the patch of drawio.js that reads savKind, every one of them; as drawio.js is now, not those of DRAWIO_BECOMES that change)
const SAME = { now: new Set(['', 'group', 'edgeLabel', 'swimlane', 'text', 'ellipse', 'rhombus']), patched: new Set(['', 'group', 'edgeLabel', 'swimlane', 'text', 'ellipse', 'rhombus']) };
for (const k of Object.keys(KIND)) {
  const own = shapeTokens(k), becomes = DRAWIO_BECOMES[k];
  for (const t of own) { SAME.patched.add(t); if (!becomes || shapeTokens(becomes).includes(t)) SAME.now.add(t); }
}
const styleOf = (s) => { const o = {}; for (const part of String(s || '').split(';')) { if (!part) continue; const k = part.indexOf('='); if (k < 0) o['_' + part] = true; else o[part.slice(0, k)] = part.slice(k + 1); } return o; };
const BARE = ['ellipse', 'rhombus', 'triangle', 'hexagon', 'image', 'label', 'icon', 'cloud', 'cylinder', 'doubleEllipse', 'actor', 'swimlane', 'text', 'line', 'group', 'edgeLabel'];
const HEADS = new Set(['none', '', 'classic', 'classicThin', 'block', 'blockThin', 'open', 'openThin', 'openAsync', 'async', 'diamond', 'diamondThin', 'ERmandOne', 'ERone', 'ERzeroToOne', 'ERoneToMany', 'ERmany', 'ERzeroToMany', 'dash', 'oval', 'circle']);
const SAV_KINDS = new Set([...Object.keys(KIND), 'class', 'entity']);

async function inflate(b64) {
  const bytes = Uint8Array.from(atob(b64.replace(/\s+/g, '')), (c) => c.charCodeAt(0));
  const out = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  return decodeURIComponent(out);
}

/**
 * The parts of a .drawio file (its XML text) that drawio.js does not read, as keys of DRAWIO_UNREAD; minor: also those that
 * only change the look; patched: drawio.js reads savKind, savAl, savVa, locked, the photos of cards, dotted lines, the
 * handwritten font, the background and grid (drawio-read.patch). A file that cannot be read gives ['pages'] (it is not to
 * be written over). Async: a compressed page is inflated first.
 */
export async function drawioUnreadParts(xml, { minor = true, patched = false } = {}) {
  const found = new Set(), same = patched ? SAME.patched : SAME.now;
  const doc = new DOMParser().parseFromString(String(xml || ''), 'application/xml');
  if (doc.querySelector('parsererror')) return ['pages'];
  const pages = [...doc.getElementsByTagName('diagram')];
  if (pages.length > 1) found.add('pages');
  let model = doc.getElementsByTagName('mxGraphModel')[0];
  if (pages.length && !pages[0].getElementsByTagName('mxGraphModel')[0]) {
    try { model = new DOMParser().parseFromString(await inflate(pages[0].textContent.trim()), 'application/xml').getElementsByTagName('mxGraphModel')[0]; } catch { return ['pages']; }
  } else if (pages.length) model = pages[0].getElementsByTagName('mxGraphModel')[0];
  if (!model) return ['pages'];
  if (model.getAttribute('math') === '1') found.add('math');
  const bgc = (model.getAttribute('background') || '').toLowerCase();
  if (!patched && bgc && !/^(none|#fff|#ffffff|default)$/.test(bgc)) found.add('styles'); // drawio.js as it is now does not read the background
  const cells = [...model.getElementsByTagName('mxCell')].map((el) => {
    const w = el.parentElement && /^(UserObject|object)$/.test(el.parentElement.localName) ? el.parentElement : null;
    return { el, w, id: w?.getAttribute('id') || el.getAttribute('id'), parent: el.getAttribute('parent'), st: styleOf(el.getAttribute('style')), value: w ? w.getAttribute('label') || '' : el.getAttribute('value') || '' };
  });
  const byId = new Map(cells.map((c) => [c.id, c])), kids = new Map();
  for (const c of cells) { if (!kids.has(c.parent)) kids.set(c.parent, []); kids.get(c.parent).push(c); }
  const root = cells.find((c) => !c.parent);
  if (root && (kids.get(root.id) || []).length > 1) found.add('layers');
  const isVertex = (c) => c?.el.getAttribute('vertex') === '1', isEdge = (c) => c?.el.getAttribute('edge') === '1';
  const isGroup = (c) => isVertex(c) && (c.st._group || ((kids.get(c.id) || []).some(isVertex) && !c.value && (!c.st.fillColor || c.st.fillColor === 'none') && !c.st.strokeColor));
  const isRow = (c) => { const p = byId.get(c.parent); return !!p && isVertex(p) && (p.st._swimlane || p.st.shape === 'swimlane') && p.st.childLayout === 'stackLayout'; };
  for (const c of cells) {
    const st = c.st;
    if (c.el.getAttribute('visible') === '0') found.add('layers');
    if (c.el.getAttribute('collapsed') === '1') found.add('collapsed');
    if (c.w) { for (const a of c.w.attributes) if (!['id', 'label', 'placeholders'].includes(a.name)) { found.add('data'); break; } }
    if (st.link || st.tooltip) found.add('data');
    if (/<(img)\b/i.test(c.value)) found.add('images');
    if (/<(table)\b/i.test(c.value)) found.add('tables');
    const v = c.value.replace(/background-color:\s*(initial|transparent|inherit)\s*;?/gi, '');
    if (/<(a|font|b|i|u|strong|em|sub|sup|ul|ol|li|h[1-6]|pre|code|hr|strike|s)\b|style\s*=\s*["'][^"']*(color|font-weight|font-style|font-size|text-decoration|background)/i.test(v)) found.add('rich_text');
    if (/\$\$|`/.test(c.value) && model.getAttribute('math') === '1') found.add('math');
    if (+st.rotation) found.add('rotation');
    if (st.gradientColor && st.gradientColor !== 'none' || st.shadow === '1' || (st.opacity && st.opacity !== '100') || (st.fillOpacity && st.fillOpacity !== '100') || st.sketch === '1' || st.glass === '1' || (st.textOpacity && st.textOpacity !== '100')) found.add('styles');
    if (isVertex(c)) {
      const photo = patched && st.savKind === 'card' && /^data:image\/(png|jpeg|webp),/.test(st.image || '');
      if (st.shape === 'image' || st._image || (st.image && !photo)) found.add('images');
      if (/^(table|tableRow)$/.test(st.shape || '') || st.childLayout === 'tableLayout') found.add('tables');
      if (/^stencil\(/.test(st.shape || '')) found.add('shapes');
      if (st._edgeLabel || st.edgeLabel !== undefined) { const g = c.el.getElementsByTagName('mxGeometry')[0]; if (g && (+g.getAttribute('x') || +g.getAttribute('y') || [...g.getElementsByTagName('mxPoint')].some((p) => +p.getAttribute('x') || +p.getAttribute('y')))) found.add('label_places'); continue; }
      if (isRow(c)) continue;
      // the shape: a shape= or a bare token (a named style), and the icon of a cloud stencil
      const bare = BARE.find((b) => st['_' + b]) || '';
      const shape = st.shape || bare, known = patched && SAV_KINDS.has(st.savKind);
      if (!known && shape && !same.has(shape)) found.add('shapes');
      if (!known && st.resIcon && !same.has(st.resIcon)) found.add('shapes');
      if (st.prIcon) found.add('shapes');
      const geo = c.el.getElementsByTagName('mxGeometry')[0];
      if (geo && geo.getAttribute('relative') === '1') found.add('shapes'); // placed along its parent: drawio.js puts it elsewhere
      if (st.labelPosition && st.labelPosition !== 'center' || (st.verticalLabelPosition && st.verticalLabelPosition !== 'middle' && st.verticalLabelPosition !== 'bottom')) found.add('label_places');
      if (st.fontFamily && !(patched ? /^(helvetica|arial|verdana|georgia|times new roman|courier new|inter|caveat)$/i : /^(helvetica|arial|verdana|georgia|times new roman|courier new|inter)$/i).test(st.fontFamily)) found.add('styles');
      if (isGroup(c) && isGroup(byId.get(c.parent))) found.add('nested_groups');
    }
    if (isEdge(c)) {
      const g = c.el.getElementsByTagName('mxGeometry')[0];
      if (g && [...g.getElementsByTagName('Array')].some((a) => a.getAttribute('as') === 'points' && a.getElementsByTagName('mxPoint').length) && st.curved !== '1') found.add('routes');
      if (g && (+g.getAttribute('x') || +g.getAttribute('y'))) found.add('label_places');
      if (g && [...g.children].some((p) => p.getAttribute('as') === 'offset' && (+p.getAttribute('x') || +p.getAttribute('y')))) found.add('label_places');
      for (const k of ['startArrow', 'endArrow']) if (st[k] !== undefined && !HEADS.has(st[k])) found.add('styles');
      if (/entityRelation|segment|isometric|loop|sideToSide|topToBottom/.test(st.edgeStyle || '')) found.add('routes');
      for (const k of ['source', 'target']) {
        const ref = c.el.getAttribute(k);
        if (!ref) continue;
        const t = byId.get(ref);
        if (!t || isEdge(t) || isGroup(t) || isRow(t) || (t.st._edgeLabel || t.st.edgeLabel !== undefined)) found.add('connections');
      }
    }
  }
  return Object.keys(DRAWIO_UNREAD).filter((k) => found.has(k) && (minor || !MINOR.has(k)));
}

/** Whether a .drawio file (its XML text) has parts that drawio.js does not read: if so, it is not to be written over. */
export async function drawioUnread(xml, { minor = false, patched = false } = {}) {
  return (await drawioUnreadParts(xml, { minor, patched })).length > 0;
}
