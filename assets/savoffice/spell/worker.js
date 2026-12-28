/** The checker of the texts, away from the page: what it is asked and what it answers are in spell.js. */
import { judge, knows, learn, near } from './judge.js';

onmessage = ({ data: d }) => {
  let r = null;
  try {
    if (d.op === 'learn') { learn(d.lang, d.files); r = true; }
    else if (d.op === 'judge') { const mine = new Set(d.mine); r = d.texts.map(([text, lang]) => judge(text, lang, d.on, mine)); }
    else if (d.op === 'near') r = knows(d.lang) ? near(d.word, d.lang) : [];
  } catch (e) { postMessage({ id: d.id, error: String(e) }); return; }
  postMessage({ id: d.id, r });
};
postMessage({ id: 0, r: 'ready' });
