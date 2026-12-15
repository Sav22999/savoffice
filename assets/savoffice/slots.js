/**
 * SavOffice — the slots of an upload queue (SavDrive, SavPhotos, SavPdfs): `normal` files travel at the same time. A file that
 * takes long no longer holds a normal slot: it goes on in an extra slot, and the next file starts in the slot it leaves
 * free, so 1000 files are not slowed down by the one that takes an hour. "Long", by the speed of the connection: after
 * `lookMs` (1 minute) of travel, a file that at its speed so far would take more than `longMs` in all (10 minutes); or
 * any file still travelling after `longMs` (stuck, or no progress known). The extra slot is only that file's: when it
 * arrives the slot goes away (never used for the next files). One extra slot for each file that takes long (1, 2, 3…);
 * the pace of the requests still keeps the hosting safe (its budget of a minute, and its pauses when it asks).
 *
 *   const pool = slots({ take: () => nextItemOrNull, work: async (item) => {…}, onExtra: (n) => … });
 *   pool.poke();  // new items in the queue: start them if there is room
 *   await pool.done;
 *
 * take() claims the next item (or gives null when there is none, or the queue was stopped); work(item) sends it.
 * onExtra(n): how many extra slots are in use now (the pace of the requests can grow by as many).
 * progress(item): [bytes sent, bytes in all] of an item travelling, to know its speed.
 */
export const LONG_MS = 10 * 60 * 1000, LOOK_MS = 60 * 1000;

export function slots({ take, work, onExtra, progress, normal = 2, extra = Infinity, longMs = LONG_MS, lookMs = LOOK_MS }) {
  const running = new Map(); // item → when it started
  let extraNow = 0, finish, over = false; // over: everything sent (a new upload makes a new pool)
  const done = new Promise((r) => { finish = r; });
  const timer = setInterval(() => fill(), Math.max(1000, Math.min(15000, lookMs / 4)));
  // a file that takes long: past longMs, or past lookMs with a speed that brings it past longMs in all
  const isLong = (item, t0) => {
    const ran = Date.now() - t0;
    if (ran >= longMs) return true;
    if (ran < lookMs || !progress) return false;
    const [sent, size] = progress(item) || [];
    return sent > 0 && size > sent && (ran * size) / sent >= longMs;
  };
  // once long, a file stays long until it arrives (its extra slot is its own)
  const long = new Set();
  const longOnes = () => { for (const [item, t0] of running) if (!long.has(item) && isLong(item, t0)) long.add(item); return Math.min(extra, long.size); };
  function fill() {
    if (over) return;
    const ex = longOnes();
    if (ex !== extraNow) { extraNow = ex; onExtra?.(ex); }
    while (running.size < normal + extraNow) {
      const item = take();
      if (!item) break;
      running.set(item, Date.now());
      Promise.resolve().then(() => work(item)).catch(() => {}).finally(() => { running.delete(item); long.delete(item); fill(); });
    }
    if (!running.size) {
      over = true;
      clearInterval(timer);
      if (extraNow) { extraNow = 0; onExtra?.(0); }
      finish();
    }
  }
  queueMicrotask(fill);
  return { done, poke: fill, get over() { return over; }, get extra() { return extraNow; } };
}
