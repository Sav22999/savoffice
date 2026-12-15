/*
 * SavOffice for Android — drives the WebView of an installed debug app through the DevTools protocol (adb forward), for
 * the tests (smoke.mjs). Debug builds only: SavOfficeActivity turns WebView debugging on when the app is debuggable.
 */
import { execFileSync } from 'node:child_process';

const SDK = process.env.ANDROID_HOME || `${process.env.HOME}/Library/Android/sdk`;
export const ADB = `${SDK}/platform-tools/adb`;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const adb = (...a) => execFileSync(ADB, [...(process.env.SERIAL ? ['-s', process.env.SERIAL] : []), ...a], { encoding: 'utf8' });

let nextPort = 9500 + Math.floor(Math.random() * 200);

/** The page of an app: { eval(expr), cookies(), close() }. Waits until the app runs and its page is on savoffice.eu. */
export async function attach(pkg, { timeout = 30000, path = '' } = {}) {
  const until = Date.now() + timeout;
  let ws, port;
  for (;;) {
    let pid = '';
    try { pid = adb('shell', 'pidof', pkg).trim().split(/\s+/)[0]; } catch { /* not running yet */ }
    if (pid) {
      port = nextPort++;
      try {
        adb('forward', `tcp:${port}`, `localabstract:webview_devtools_remote_${pid}`);
        const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
        const page = list.find((p) => p.type === 'page' && p.url.startsWith('https://www.savoffice.eu' + path));
        if (page) { ws = new WebSocket(page.webSocketDebuggerUrl); break; }
      } catch { /* not yet */ }
      try { adb('forward', '--remove', `tcp:${port}`); } catch { /* gone */ }
    }
    if (Date.now() > until) throw new Error(`${pkg}: no page`);
    await sleep(700);
  }
  await new Promise((ok, ko) => { ws.addEventListener('open', ok, { once: true }); ws.addEventListener('error', ko, { once: true }); });
  let seq = 0;
  const pending = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data), p = m.id && pending.get(m.id);
    if (p) { pending.delete(m.id); m.error ? p.ko(new Error(m.error.message)) : p.ok(m.result); }
  });
  const send = (method, params = {}) => new Promise((ok, ko) => { const id = ++seq; pending.set(id, { ok, ko }); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  return {
    send,
    eval: evaluate,
    /** waits until expr (returning a truthy value) holds */
    until: async (expr, ms = 20000) => {
      const end = Date.now() + ms;
      for (;;) {
        try { const v = await evaluate(expr); if (v) return v; } catch { /* page changing */ }
        if (Date.now() > end) throw new Error(`timeout: ${expr}`);
        await sleep(400);
      }
    },
    cookies: async () => (await send('Network.getCookies', { urls: ['https://www.savoffice.eu/savnotes/', 'https://www.savoffice.eu/savdrive/'] })).cookies,
    setCookie: (c) => send('Network.setCookie', c),
    close: () => { try { ws.close(); adb('forward', '--remove', `tcp:${port}`); } catch { /* gone */ } },
  };
}
