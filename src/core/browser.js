// 0.14.0 built-in browser (More › Browser). Each tab is a sandboxed WebContentsView drawn over the
// #br-view box in the panel window. Pages get no preload, no Node and no access to settings or keys.
// Pop-ups and downloads go to the normal browser. Settings › General › Where links open decides which links come here.
const { WebContentsView, session, shell } = require('electron');
const pageturn = require('./pageturn');

const MAX_TABS = 8;
const HOME = 'https://oldschool.runescape.wiki/';
let host = null, send = () => {}, tabs = [], active = null, rect = null, shown = false, turning = false, nextId = 1, partitionOf = () => 'burrow-browser';
// 0.15.0: page colours follow the skin (dark skins and a dark Windows give dark pages), and the open tabs are remembered
let schemeOf = () => 'light', session0 = { get: () => null, set: () => {} }, restored = false;
const ready = new Set();
const isWeb = (u) => /^https?:\/\//i.test(String(u || ''));

// the wiki keeps its own dark theme in a cookie; other sites get the standard "prefers dark" signal
function wikiTheme(part, dark) {
  const s = session.fromPartition(part), exp = Math.floor(Date.now() / 1000) + 400 * 86400;
  for (const [name, value] of [['theme', dark ? 'dark' : 'light'], ['darkmode', dark ? 'true' : 'false']])
    s.cookies.set({ url: 'https://oldschool.runescape.wiki/', domain: '.runescape.wiki', name, value, path: '/', secure: true, expirationDate: exp }).catch(() => {});
}
function scheme(t) {
  const dark = schemeOf() === 'dark', wc = t.view.webContents;
  t.view.setBackgroundColor(dark ? '#1b1b1b' : '#ffffff');
  try { if (!wc.debugger.isAttached()) wc.debugger.attach('1.3'); wc.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] }).catch(() => {}); } catch {}
}
function applyScheme() {
  const dark = schemeOf() === 'dark'; for (const p of ready) wikiTheme(p, dark);
  for (const t of tabs) { const was = t.dark; scheme(t); t.dark = dark; if (was != null && was !== dark && /runescape\.wiki/i.test(t.url)) t.view.webContents.reload(); }
}
let quiet = false; // closing because the window closed: keep the saved tabs
function remember() { if (restored && !quiet) session0.set({ tabs: tabs.map(t => t.url).filter(isWeb), active: tabs.findIndex(t => t.id === active) }); }
function setup(part) {
  if (ready.has(part)) return; ready.add(part);
  const s = session.fromPartition(part); wikiTheme(part, schemeOf() === 'dark');
  s.on('will-download', (e, item) => { e.preventDefault(); const u = item.getURL(); if (isWeb(u)) shell.openExternal(u); });
  s.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
}
function state() {
  const t = tabs.find(x => x.id === active); const wc = t?.view.webContents;
  return { tabs: tabs.map(x => ({ id: x.id, title: x.title, url: x.url, loading: x.loading })), active,
    canBack: !!wc && wc.navigationHistory.canGoBack(), canFwd: !!wc && wc.navigationHistory.canGoForward() };
}
const push = () => { remember(); send('browser', state()); };
function layout() {
  for (const t of tabs) {
    const on = shown && t.id === active && rect;
    if (on) t.view.setBounds(rect);
    pageturn.show(t.view, !!on, { turning, back: t.dark ? '#1b1b1b' : '#ffffff' });
  }
}
function attach(win, sendFn, partFn, o = {}) { if (host !== win) { quiet = true; closeAll(); quiet = false; restored = false; } host = win; send = sendFn; if (partFn) partitionOf = partFn; if (o.scheme) schemeOf = o.scheme; if (o.session) session0 = o.session; }
function open(url, { background = false } = {}) {
  if (!host || host.isDestroyed()) return null;
  if (!restored) { reopen(isWeb(url) ? url : null); if (!isWeb(url)) return active; }
  url = isWeb(url) ? url : HOME;
  const same = tabs.find(t => t.url === url);
  if (same) { active = same.id; layout(); push(); return same.id; }
  while (tabs.length >= MAX_TABS) close((tabs.find(t => t.id !== active) || tabs[0]).id, true);
  const part = partitionOf(); setup(part);
  const view = new WebContentsView({ webPreferences: { partition: part, sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false } });
  const t = { id: nextId++, view, title: 'Loading…', url, loading: true };
  scheme(t); t.dark = schemeOf() === 'dark';
  const wc = view.webContents;
  wc.setWindowOpenHandler(({ url: u }) => { if (isWeb(u)) shell.openExternal(u); return { action: 'deny' }; });
  wc.on('will-navigate', (e, u) => { if (!isWeb(u)) e.preventDefault(); });
  wc.on('will-redirect', (e, u) => { if (!isWeb(u)) e.preventDefault(); });
  wc.on('page-title-updated', (_e, title) => { t.title = title; push(); });
  const nav = (_e, u) => { if (isWeb(u)) { t.url = u; push(); } };
  wc.on('did-navigate', nav); wc.on('did-navigate-in-page', nav);
  wc.on('did-start-loading', () => { t.loading = true; push(); });
  wc.on('did-stop-loading', () => { t.loading = false; if (!t.title || t.title === 'Loading…') t.title = wc.getTitle() || t.url; push(); });
  wc.on('did-fail-load', (_e, code, desc, u, main) => { if (main && code !== -3) { t.loading = false; t.title = "Couldn't load"; push(); wc.loadURL(errorPage(desc, u)).catch(() => {}); } });
  wc.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    const k = i.key;
    if (i.alt && k === 'ArrowLeft') { e.preventDefault(); go('back'); }
    else if (i.alt && k === 'ArrowRight') { e.preventDefault(); go('fwd'); }
    else if (k === 'F5' || (i.control && k.toLowerCase() === 'r')) { e.preventDefault(); go('reload'); }
    else if (i.control && k.toLowerCase() === 'w') { e.preventDefault(); close(t.id); }
    else if (i.control && k.toLowerCase() === 'l') { e.preventDefault(); host?.webContents.focus(); send('browserFocusUrl', true); }
  });
  host.contentView.addChildView(view);
  view.setVisible(false);
  tabs.push(t); if (!background || active == null) active = t.id;
  wc.loadURL(url).catch(() => {});
  layout(); push();
  return t.id;
}
const escH = (x) => String(x || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function errorPage(desc, u) {
  return 'data:text/html;charset=utf-8,' + encodeURIComponent(`<!doctype html><meta charset="utf-8"><body style="font:15px Segoe UI,sans-serif;color:#333;display:flex;align-items:center;justify-content:center;height:90vh;text-align:center"><div><h2 style="margin:0 0 8px">Couldn't load this page</h2><div style="color:#777">${escH(u)}<br>${escH(desc)}</div><p style="color:#777">Check the internet light on Today, then press reload.</p></div>`);
}
function close(id, quiet) {
  const i = tabs.findIndex(t => t.id === id); if (i < 0) return;
  const [t] = tabs.splice(i, 1);
  try { host?.contentView.removeChildView(t.view); } catch {}
  try { t.view.webContents.close(); } catch {}
  if (active === id) active = (tabs[i] || tabs[i - 1])?.id ?? null;
  if (!quiet) { layout(); push(); }
}
function closeAll() { for (const t of [...tabs]) close(t.id, true); active = null; push(); }
function go(op, arg) {
  const t = tabs.find(x => x.id === active); const wc = t?.view.webContents;
  if (op === 'home') { if (wc) wc.loadURL(HOME).catch(() => {}); else open(HOME); return; }
  if (!wc) return;
  if (op === 'back' && wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
  if (op === 'fwd' && wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward();
  if (op === 'reload') { if (/^data:/.test(wc.getURL())) wc.loadURL(t.url).catch(() => {}); else wc.reload(); }
  if (op === 'stop') wc.stop();
  if (op === 'load' && isWeb(arg)) wc.loadURL(arg).catch(() => {});
}
// Messages from the Browser page in the panel.
function handle(arg = {}) {
  switch (arg.op) {
    case 'state': return state();
    case 'show': rect = sane(arg.rect); shown = !!rect; turning = arg.turn === true; if (shown && !tabs.length) open(restored ? HOME : null); layout(); return state();
    case 'hide': shown = false; turning = arg.turn === true; layout(); return { ok: true };
    case 'open': open(arg.url); return state();
    case 'select': if (tabs.some(t => t.id === arg.id)) { active = arg.id; turning = false; layout(); push(); } return state();
    case 'close': close(arg.id); return state();
    case 'closeAll': closeAll(); return state();
    case 'external': { const t = tabs.find(x => x.id === active); if (t && isWeb(t.url)) shell.openExternal(t.url); return { ok: true }; }
    default: go(arg.op, arg.url); return state();
  }
}
// the tabs from last time (Settings › General › Where links open › Reopen my last tabs), opened before the first page this run; else the wiki
function reopen(first) {
  const last = arg0.reopen() ? session0.get() : null; restored = true;
  const urls = (last?.tabs || []).filter(isWeb).slice(0, MAX_TABS - (first ? 1 : 0));
  urls.forEach(u => open(u, { background: true }));
  if (urls.length && !first) { const want = tabs[Math.max(0, Math.min(tabs.length - 1, last.active | 0))]; if (want) active = want.id; layout(); push(); send('browserRestored', urls.length); }
  else if (!first) open(HOME);
}
const arg0 = { reopen: () => true };
function sane(r) {
  if (!r) return null; const b = { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
  return b.width > 20 && b.height > 20 ? b : null;
}
function reset() { quiet = true; for (const t of tabs) { try { t.view.webContents.close(); } catch {} } tabs = []; active = null; shown = false; rect = null; host = null; quiet = false; restored = false; }
function setReopen(fn) { arg0.reopen = fn; }
module.exports = { attach, open, handle, closeAll, reset, applyScheme, setReopen, HOME, isWeb };
