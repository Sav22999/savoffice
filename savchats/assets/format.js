/**
 * SavChats — the format of the words of a message. It travels as plain text with marks, so an older SavChats (or a
 * notification) still shows every word:
 *   **bold**  __italic__  ++underline++  ^^overline^^  ~~strikethrough~~  ||spoiler||  `code`  ^{superscript}  _{subscript}
 *   > a quote (a line that starts with «> »)     [words](https://…) a link with its words
 * Marks nest (**__bold and italic__**); code is shown as written. A mark holds only around words: it does not start or end
 * with a space, and ** __ do not touch a letter outside (snake__case stays as it is).
 *   draw(text, {link, spoiler}) -> nodes      plain(text) -> the words without marks, spoilers covered (▒▒▒▒)
 *   MARKS: what the bar of the box and its keys put around the words selected
 */
import { h } from './ui.js';

export const MARKS = [
  { k: 'b', m: '**', tag: 'strong', icon: 'bold', key: 'b' },
  { k: 'i', m: '__', tag: 'em', icon: 'italic', key: 'i' },
  { k: 'u', m: '++', tag: 'u', icon: 'underline', key: 'u' },
  { k: 'o', m: '^^', tag: 'span.fovl', icon: 'overline', key: 'O', shift: true },
  { k: 's', m: '~~', tag: 's', icon: 'strikethrough', key: 'X', shift: true },
  { k: 'sp', m: '||', tag: null, icon: 'eye-off', key: 'P', shift: true },
  { k: 'code', m: '`', tag: 'code.fcode', icon: 'code', key: 'M', shift: true },
  { k: 'sup', m: '^{', e: '}', tag: 'sup', icon: 'superscript', key: '.' },
  { k: 'sub', m: '_{', e: '}', tag: 'sub', icon: 'subscript', key: ',' },
];
const BY = new Map(MARKS.map((x) => [x.m, x]));
const OPEN = /\^\{|_\{|\*\*|__|\+\+|\^\^|~~|\|\||`|\[/g;
const WORD = /[\p{L}\p{N}_]/u;
const LINK = /^\[([^\]\n]{1,300})\]\((https?:\/\/[^\s)]{1,2000})\)/;

/** The next mark that opens and closes, from i: {at, end, mark, inner} or null. */
function nextSpan(s, i) {
  OPEN.lastIndex = i;
  for (let m; (m = OPEN.exec(s));) {
    const at = m.index, mk = m[0];
    if (mk === '[') {
      const l = LINK.exec(s.slice(at));
      if (l) return { at, end: at + l[0].length, link: l[2], inner: l[1] };
      continue;
    }
    const from = at + mk.length, mark = BY.get(mk), end = mark.e || mk;
    if (!s[from] || /\s/.test(s[from])) continue; // no space after the opening mark
    if (mk === '__' && at > 0 && WORD.test(s[at - 1])) continue; // snake__case
    let close = s.indexOf(end, from + 1);
    while (close !== -1 && /\s/.test(s[close - 1])) close = s.indexOf(end, close + 1); // no space before the closing mark
    if (mark.e && close !== -1 && s.slice(from, close).includes('\n')) continue; // ^{…} _{…} on one line
    if (close === -1) continue;
    if (mk === '__' && WORD.test(s[close + mk.length] || '')) continue;
    if (mk !== '`' && s.slice(from, close).includes('\n\n')) continue; // not across paragraphs
    return { at, end: close + end.length, mark, inner: s.slice(from, close) };
  }
  return null;
}

/** The words of a line with their marks, as nodes: o.text(s) for plain words (links found in them), o.spoiler(nodes). */
function inline(s, o) {
  const out = [];
  let i = 0;
  for (let sp; (sp = nextSpan(s, i));) {
    if (sp.at > i) out.push(...o.text(s.slice(i, sp.at)));
    if (sp.link) out.push(h('a', { href: sp.link, target: '_blank', rel: 'noopener noreferrer nofollow', title: sp.link }, ...inline(sp.inner, { ...o, text: (x) => [x] })));
    else if (sp.mark.k === 'code') out.push(h(sp.mark.tag, sp.inner));
    else if (sp.mark.k === 'sp') out.push(o.spoiler(inline(sp.inner, o)));
    else out.push(h(sp.mark.tag, ...inline(sp.inner, o)));
    i = sp.end;
  }
  if (i < s.length) out.push(...o.text(s.slice(i)));
  return out;
}

/** The whole message: its quotes (lines that start with «> ») as blocks, the rest as lines of words. */
export function draw(s, o) {
  const lines = String(s || '').split('\n'), out = [];
  for (let n = 0; n < lines.length;) {
    if (/^>\s?/.test(lines[n])) {
      const q = [];
      while (n < lines.length && /^>\s?/.test(lines[n])) q.push(lines[n++].replace(/^>\s?/, ''));
      out.push(h('blockquote.fquote', ...inline(q.join('\n'), o)));
      continue;
    }
    const q = [];
    while (n < lines.length && !/^>\s?/.test(lines[n])) q.push(lines[n++]);
    out.push(...inline(q.join('\n'), o));
  }
  return out;
}
/** True when the text has a mark (else it is drawn as before, links only). */
export const hasMarks = (s) => /\^\{|_\{|\*\*|__|\+\+|\^\^|~~|\|\||`|\[[^\]]+\]\(https?:|^>/m.test(String(s || ''));

/** The words without their marks (a preview, a notification, a quote of a reply): spoilers covered. */
export function plain(s) {
  s = String(s || '');
  const one = (x) => {
    let out = '', i = 0;
    for (let sp; (sp = nextSpan(x, i));) {
      out += x.slice(i, sp.at);
      out += sp.link ? one(sp.inner) : sp.mark.k === 'sp' ? '▒▒▒▒' : sp.mark.k === 'code' ? sp.inner : one(sp.inner);
      i = sp.end;
    }
    return out + x.slice(i);
  };
  return one(s.replace(/^>\s?/gm, ''));
}
