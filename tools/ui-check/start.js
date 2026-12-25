// Starts the cut-off copy of the app (app.js) on a throwaway folder, for the checks beside this file. It never touches an installed Burrow Buddy.
const { spawn, spawnSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, fn, ms = 9000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(60)) { const v = await fn(); if (v) return v; } throw new Error(`Waited ${ms} ms for ${what}`); };

async function connect(target) {
  const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((r, no) => { ws.onopen = r; ws.onerror = no; });
  let n = 0; const waiting = new Map(), errors = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { waiting.get(d.id)?.(d); waiting.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise((r, no) => { const id = ++n, late = setTimeout(() => no(new Error(`No answer to ${method}`)), 10e3); waiting.set(id, (d) => { clearTimeout(late); d.error ? no(new Error(d.error.message)) : r(d.result); }); ws.send(JSON.stringify({ id, method, params })); });
  await send('Runtime.enable');
  await send('Emulation.setFocusEmulationEnabled', { enabled: true }); // another copy that starts takes the focus, and a blur drops a drag in the middle
  const js = async (code) => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const type = async (t) => { for (const c of t) await send('Input.dispatchKeyEvent', { type: 'char', text: c }); };
  const shot = async () => Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64');
  return { js, type, errors, shot, send, until: (code, ms) => until(code, () => js(`!!(${code})`), ms) };
}

// Windows picks a free port, so checks running side by side never reach each other's app.
const freePort = () => new Promise((r) => { const s = require('net').createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });
// mode: 'owner' is a clan leader, 'friend' a clanmate. state: what state.json holds besides. dir: start again on the folder of an earlier copy.
// art: with the pictures of the game, when RuneLite is on this PC: its game files are linked into the folder, and only read.
// real: modules that are the app's own instead of standing still (see app.js).
async function start({ skin = 'burrow', mode = 'owner', settings = {}, state = {}, dir: old, real = [], fresh = false, art = false } = {}) {
  const dir = old || fs.mkdtempSync(path.join(os.tmpdir(), 'bb-check-')), data = path.join(dir, 'data'), port = await freePort();
  if (!old) {
    fs.mkdirSync(data);
    if (!fresh) { // fresh: a folder with nothing in it, as on a new PC
      fs.writeFileSync(path.join(data, 'settings.json'), JSON.stringify({ mode, ui: { skin, calm: true }, phone: { enabled: false, port: await freePort() }, ...settings }));
      fs.writeFileSync(path.join(data, 'state.json'), JSON.stringify({ welcomed: true, 'welcome.done': 1, ...state }));
    }
  }
  if (art && !old) try {
    const from = path.join(os.homedir(), '.runelite/jagexcache/oldschool/LIVE'), to = path.join(dir, '.runelite/jagexcache/oldschool/LIVE'), files = fs.readdirSync(from).filter((f) => f.startsWith('main_file_cache.')); fs.mkdirSync(to, { recursive: true });
    for (const f of files) fs.linkSync(path.join(from, f), path.join(to, f));
  } catch { console.log("      no game files here: pictures without the game's art"); }
  const env = { ...process.env, BURROW_CHECK_DIR: dir, BURROW_USER_DATA: data, BURROW_CHECK_REAL: real.join() }; delete env.ELECTRON_RUN_AS_NODE;
  const child = spawn(require('electron'), [path.join(__dirname, 'app.js'), '--panel', `--remote-debugging-port=${port}`, '--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'], { env, stdio: 'ignore' });
  let over = false; const gone = new Promise((r) => child.once('exit', () => { over = true; r(true); }));
  const find = async (part) => { try { return (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page' && t.url.split(/[?#]/)[0].endsWith(part)); } catch { return null; } };
  const page = async (part) => connect(await until(part, () => find(part), 20000)), said = (f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter(Boolean); } catch { return []; } };
  const a = {
    dir, data, gone, find, page, isOver: () => over, said,
    end: () => over || spawnSync('taskkill', ['/PID', child.pid, '/T', '/F']), // this copy and what it started, by its own number
    clean: async () => { a.end(); await gone; fs.rmSync(dir, { recursive: true, force: true, maxRetries: 15, retryDelay: 200 }); },
    panel: async () => { const p = await page('panel/panel.html'); await p.until("document.readyState==='complete'&&typeof showTab==='function'"); return p; },
    do: async (what) => { const to = path.join(dir, 'do'); await until('the last order', () => !fs.existsSync(to)); fs.writeFileSync(to + '-next', what); fs.renameSync(to + '-next', to); },
    answer: async (...x) => { await a.do('answer ' + JSON.stringify(x)); await until('the answer', () => !fs.existsSync(path.join(dir, 'do'))); await wait(50); }, // what the app's own side says to the page, instead of asking anyone
    files: () => ['settings.json', 'state.json'].map((f) => fs.readFileSync(path.join(data, f), 'utf8')),
  };
  return a;
}
module.exports = { start, until, connect, freePort, wait };
