/**
 * Working together on the lists with other people (lib/share.php): every few seconds the app asks what the others
 * changed since the revision of each shared list it has (tasks.sync), and says which list (and task) is open here, so the
 * others see who is on it. Fast while a shared list is on screen (faster with somebody else on it), slow otherwise, very
 * slow in a tab out of sight; nothing at all without shared lists.
 *
 * What arrives is done on the state of the app (a task newer than the one here replaces it; the tasks that left a list go;
 * a list that is no longer reachable goes with its tasks) and told with the event «savtasks-remote» {tasks, lists, lost},
 * which the screen and the open task use to draw themselves again. A new list shared with the account: everything is
 * read again. The comments of each list come with a stamp: when it changes they are read again (threads.js).
 */
import { S, api, drop, keep, listById, loadAll } from './store.js';
import { syncComments } from './threads.js';

const CLIENT = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
/** What is open here: the list on screen and the task in its window; the others on that list (people). */
export const here = { list: null, task: null, people: [] };
let timer = 0, busy = false, quiet = 0;

const sharedLists = () => S.lists.filter((l) => l.shared || (l.role && l.role !== 'owner'));
function delay() {
  if (document.hidden) return 60000;
  const on = here.list && listById(here.list)?.shared;
  if (on) return here.people.length ? 2500 : 5000;
  return 20000;
}
function later(ms = delay()) { clearTimeout(timer); timer = setTimeout(tick, ms); }

/** The list on screen (or none) and the task open (or none): asked at once, so the others see it soon. */
export function seeing(list, task) {
  const [list0, task0] = [here.list, here.task];
  if (list !== undefined) here.list = list || null;
  if (task !== undefined) here.task = task || null;
  if (list0 !== here.list) here.people = [];
  if ((list0 !== here.list || task0 !== here.task) && listById(here.list)?.shared) later(150);
}

export function startTogether() {
  if (startTogether.on) return;
  startTogether.on = true;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) later(300); });
  later(4000);
}

/** Now: after a change of the sharing, or when a list of others is opened. */
export const syncSoon = () => later(200);

async function tick() {
  if (busy) return later();
  const lists = sharedLists().filter((l) => !l.review);
  if (!S.user?.verified || !S.ready || (!lists.length && !here.list)) return later(30000);
  busy = true;
  try {
    const r = await api('tasks.sync', { revs: Object.fromEntries(lists.map((l) => [l.id, l.rev || 0])), list: here.list || undefined, task: here.task || undefined, client: CLIENT });
    quiet = 0;
    await apply(r);
  } catch (e) {
    if (e.code === 'unauthorized' || e.status === 401) return; // signed out: the app goes to the sign-in
    quiet++;
  } finally {
    busy = false;
  }
  later(quiet ? Math.min(60000, delay() * (quiet + 1)) : delay());
}

async function apply(r) {
  const changed = new Set(), lists = new Set(), lost = [];
  const seen = JSON.stringify(here.people.map((p) => [p.id, p.task]));
  here.people = r.people || [];
  const peopleMoved = seen !== JSON.stringify(here.people.map((p) => [p.id, p.task]));
  // the lists no longer reachable (taken away, suspended, in the trash) go with their tasks
  for (const id of r.lost || []) {
    if (!listById(id)) continue;
    S.lists = S.lists.filter((l) => l.id !== id);
    S.tasks = S.tasks.filter((x) => x.list !== id);
    lost.push(id);
  }
  const all = Object.entries(r.lists || {});
  // first what left every list (a task moved from one list to another arrives in the second one after)
  for (const [, x] of all) for (const id of x.gone || []) { drop(id); changed.add(id); }
  for (const [lid, x] of all) {
    const l = listById(lid);
    if (!l) continue;
    if (x.full) {
      const keepIds = new Set((x.tasks || []).map((y) => y.id));
      S.tasks = S.tasks.filter((y) => y.list !== lid || keepIds.has(y.id));
    }
    for (const t of x.tasks || []) {
      const mine = S.tasks.find((y) => y.id === t.id);
      if (!mine || (t.ver || 0) > (mine.ver || 0) || mine.list !== t.list) { keep(t); changed.add(t.id); }
    }
    if (x.list) { Object.assign(l, x.list); lists.add(lid); }
    l.rev = x.rev;
  }
  // a list of others the app does not know yet (just shared with the account): everything again
  if ((r.others || []).some((id) => !listById(id))) { try { await loadAll(); } catch { /* the next time */ } lists.add('*'); }
  // new, changed or resolved comments (threads.js tells the screen itself)
  await syncComments(r.comments);
  if (changed.size || lists.size || lost.length || peopleMoved) dispatchEvent(new CustomEvent('savtasks-remote', { detail: { tasks: [...changed], lists: [...lists], lost, people: peopleMoved } }));
}

/** The others with the list on screen open (each person once), and the ones on a task. */
export const peopleOn = (task) => here.people.filter((p) => (task ? p.task === task : true)).filter((p, i, a) => a.findIndex((q) => q.id === p.id) === i);
