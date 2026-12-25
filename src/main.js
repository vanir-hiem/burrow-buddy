const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, shell, clipboard, dialog, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');

function logErr(label, err) {
  try { require('./core/errlog').record(label, err); } catch {}
  try { fs.appendFileSync(path.join(__dirname.includes('app.asar') ? app.getPath('userData') : path.join(__dirname, '..'), 'burrow-error.log'), `[${new Date().toISOString()}] ${label}: ${(err && err.stack) || err}\n`); } catch {}
}
process.on('uncaughtException', (e) => logErr('uncaughtException', e));
process.on('unhandledRejection', (e) => logErr('unhandledRejection', e));

// Settings live in %APPDATA%\burrow-buddy-clan, apart from any other Burrow Buddy on the same PC.
// BURROW_USER_DATA points the app at another settings folder (tests, demos).
app.setPath('userData', process.env.BURROW_USER_DATA || path.join(app.getPath('appData'), 'burrow-buddy-clan'));

// Media-server watching and the smart home Hub are separate products (burrow-server, burrow-hub). When their
// modules aren't installed, each call answers "not part of this edition" instead of failing.
function optional(modPath, what) {
  try { return require(modPath); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND' || !String(e.message).includes(modPath.slice(2))) throw e; }
  const off = { ok: false, off: true, msg: `${what} isn't part of this edition.` };
  const stub = new Proxy(function () {}, { get: (_, k) => (k === 'then' || typeof k === 'symbol' ? undefined : stub), apply: () => ({ ...off }) });
  return stub;
}

const config = require('./core/config');
const store = require('./core/store');
const browser = require('./core/browser');
const notify = require('./core/notify');
const recap = require('./core/recap');
const services = optional('./watchers/services', 'Server health');
const system = optional('./watchers/system', 'PC health');
const media = optional('./watchers/media', 'Media server');
const discord = require('./watchers/discord');
const wom = require('./watchers/wom');
const stream = optional('./watchers/stream', 'Stream checks');
const wellness = require('./watchers/wellness');
const network = optional('./watchers/network', 'Network watching');
const iron = require('./watchers/iron');
const runelite = require('./watchers/runelite');
const temple = require('./watchers/temple');
const moments = require('./core/moments');
const week = require('./watchers/week');
const updater = require('./core/update');
const clan = require('./watchers/clan');
const friend = optional('./watchers/friend', 'Server status');
const account = require('./watchers/account');
const serverdoc = optional('./watchers/serverdoc', 'The server guide');
const hub = require('./watchers/hub');
const needs = require('./core/needs');
const phone = require('./core/phone');
const phoneview = require('./core/phoneview');
const clanpost = require('./core/clanpost');
const mascot = require('./core/mascot');
const extras = require('./core/extras');
const accounts = require('./core/accounts');
const character = require('./core/character');
const clog = require('./core/clog');
const spaces = require('./core/spaces');
const look = require('./core/look');
const todaygrid = require('./core/todaygrid');
const clanlink = require('./core/clanlink');
const intake = require('./core/intake');
const mcp = require('./core/mcp');
const adoption = require('./core/adoption'); // 0.24.0
const home = optional('./home', 'The Hub'); // 0.19.0 Hub mode (smart home screen); src/watchers/hub.js is the Notion clan hub
const REST_KEYS = Object.keys(character.REST); // 0.15.0: plus the Resting plugin's poses
const isFriend = () => config.get().mode === 'friend';

const WIN_W = 440, WIN_H = 320; // 0.9.1: was 300 x 380. 0.13.0: wider, so pets and visitors fit beside him
let win, panel, tray;
const latest = {}; // last payload per topic, so a freshly opened panel gets everything

// ---------- windows ----------
function createBuddy() {
  const wa = screen.getPrimaryDisplay().workArea;
  let saved = store.get('window', null);
  if (saved && !store.get('windowV2')) {   // 0.9.1: window got smaller; keep his feet on the same spot
    saved = { x: saved.x + (300 - 260) / 2, y: saved.y + (380 - WIN_H) };
    store.set('window', saved);
  }
  store.set('windowV2', true);
  if (saved && !store.get('windowV3')) { saved = { x: saved.x - (440 - 260) / 2, y: saved.y }; store.set('window', saved); } // 0.13.0: keep him on the same spot
  store.set('windowV3', true);
  const onScreen = saved && screen.getAllDisplays().some(d => saved.x >= d.bounds.x - 50 && saved.x < d.bounds.x + d.bounds.width && saved.y >= d.bounds.y - 50 && saved.y < d.bounds.y + d.bounds.height);
  win = new BrowserWindow({
    width: WIN_W, height: WIN_H,
    x: onScreen ? saved.x : wa.x + wa.width - WIN_W - 16, y: onScreen ? saved.y : wa.y + wa.height - WIN_H,
    transparent: true, frame: false, resizable: false, hasShadow: false, skipTaskbar: true, alwaysOnTop: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.on('closed', () => { win = null; });
}
// 0.14.0 Settings › General › Where links open: which links open in More › Browser and which in the normal browser.
const OSRS_SITES = /(^|\.)(wiseoldman\.net|templeosrs\.com|runelite\.net|runescape\.com|jagex\.com|ge-tracker\.com|osrs\.guide|collectionlog\.net|tools\.runescape\.wiki)$/i;
function linkGroup(u) { let h = ''; try { h = new URL(u).hostname; } catch {} return /(^|\.)runescape\.wiki$/i.test(h) && !/^tools\./i.test(h) ? 'wiki' : OSRS_SITES.test(h) ? 'osrs' : 'other'; }
function openLink(url, shift) {
  if (!/^https?:\/\//i.test(String(url || ''))) return { ok: false, msg: 'Not a web link.' };
  const L = config.get().links || {};
  const inApp = L.browser !== false && !(shift && L.shift !== false) && (L[linkGroup(url)] || (linkGroup(url) === 'wiki' ? 'app' : 'browser')) === 'app';
  if (!inApp) { shell.openExternal(url); return { ok: true, where: 'browser' }; }
  openPanel('browser'); browser.open(url);
  return { ok: true, where: 'app' };
}
function openPanel(tab) {
  if (panel && !panel.isDestroyed()) { panel.show(); panel.focus(); if (tab) panel.webContents.send('panel:tab', tab); return; }
  const saved = store.get('panelBounds', null);
  const fits = saved && screen.getAllDisplays().some(d => { const a = d.workArea; return saved.x >= a.x - 40 && saved.y >= a.y - 40 && saved.x + 200 <= a.x + a.width && saved.y + 100 <= a.y + a.height; });
  panel = new BrowserWindow({
    ...(fits ? saved : { width: 1180, height: 820 }), minWidth: 860, minHeight: 560, title: 'Burrow Buddy', backgroundColor: SKIN_BG[effectiveSkin()] || '#1c1512', autoHideMenuBar: true, ...acrylic,
    icon: path.join(__dirname, 'assets', 'tray', 'tray32.png'),
    webPreferences: { preload: path.join(__dirname, 'panel', 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  glassWindow(panel);
  panel.webContents.setWindowOpenHandler(({ url }) => { openLink(url); return { action: 'deny' }; });
  panel.webContents.on('will-navigate', (e, url) => { if (url === panel.webContents.getURL()) return; e.preventDefault(); openLink(url); }); // whatever a dropped file tries, the panel stays; a reload is fine
  browser.attach(panel, (topic, v) => { if (panel && !panel.isDestroyed()) panel.webContents.send('panel:data', topic, v); },
    () => (config.get().links?.persist ? 'persist:burrow-browser' : 'burrow-browser'),
    { scheme: browserScheme, session: { get: () => store.get('browser.session', null), set: (v) => store.set('browser.session', v) } });
  browser.setReopen(() => config.get().links?.reopen !== false);
  panel.loadFile(path.join(__dirname, 'panel', 'panel.html'));
  setBrand(savedBrand());
  panel.webContents.once('did-finish-load', () => { for (const [k, v] of Object.entries(latest)) panel.webContents.send('panel:data', k, v); if (tab) panel.webContents.send('panel:tab', tab); });
  let boundsTimer = null; const keep = () => { clearTimeout(boundsTimer); boundsTimer = setTimeout(() => { if (panel && !panel.isDestroyed() && !panel.isMaximized() && !panel.isMinimized()) store.set('panelBounds', panel.getBounds()); }, 600); };
  panel.on('resize', keep); panel.on('move', keep);
  panel.on('closed', () => { browser.reset(); panel = null; });
}
function toBuddy(kind, payload) { if (win && !win.isDestroyed()) win.webContents.send(`buddy:${kind}`, payload); }
function toPanel(topic, payload) {
  latest[topic] = payload;
  for (const w of [panel, popover]) if (w && !w.isDestroyed()) w.webContents.send('panel:data', topic, payload);
}
// Tray popover: Needs you plus the glance cards in a small window by the tray. The full panel is one click away.
let popover = null;
function togglePopover() {
  if (popover && !popover.isDestroyed()) { if (popover.isVisible()) { popover.hide(); return; } placePopover(); popover.show(); popover.focus(); return; }
  popover = new BrowserWindow({ width: 420, height: 560, show: false, frame: false, resizable: false, skipTaskbar: true, alwaysOnTop: true, backgroundColor: SKIN_BG[effectiveSkin()] || '#1c1512', ...acrylic, title: 'Burrow Buddy popover',
    webPreferences: { preload: path.join(__dirname, 'panel', 'preload.js'), contextIsolation: true, nodeIntegration: false } });
  glassWindow(popover);
  popover.loadFile(path.join(__dirname, 'panel', 'panel.html'), { query: { popover: '1' } });
  setBrand(savedBrand());
  popover.webContents.once('did-finish-load', () => { for (const [k, v] of Object.entries(latest)) popover.webContents.send('panel:data', k, v); placePopover(); popover.show(); popover.focus(); });
  popover.on('blur', () => { if (popover && !popover.webContents.isDevToolsOpened()) popover.hide(); });
  popover.on('closed', () => { popover = null; });
}
function placePopover() {
  const tb = tray.getBounds(), d = screen.getDisplayNearestPoint({ x: tb.x, y: tb.y }).workArea, [w, h] = popover.getSize();
  const x = Math.min(Math.max(d.x + 8, Math.round(tb.x + tb.width / 2 - w / 2)), d.x + d.width - w - 8);
  const y = tb.y > d.y + d.height / 2 ? d.y + d.height - h - 8 : d.y + 8;
  popover.setPosition(x, y);
}

// ---------- 0.19.0 Hub mode ----------
// A borderless window filling the TV display. focusable:false keeps it from ever coming to the front when clicked
// (Windows: WS_EX_NOACTIVATE), so it sits under everything else you drag onto that screen but still takes clicks.
// Show desktop (Win+D) minimizes it like any window, so a guard puts it back without taking focus.
let hubWin = null, hubGuard = null, hubTyping = false;
function hubDisplay() {
  const id = config.get().home?.display, all = screen.getAllDisplays(), primary = screen.getPrimaryDisplay();
  return all.find(d => String(d.id) === String(id)) || all.find(d => d.id !== primary.id) || primary;
}
function placeHub() { if (hubWin && !hubWin.isDestroyed()) hubWin.setBounds(hubDisplay().bounds); }
function syncHub() {
  const want = !isFriend() && !!config.get().home?.enabled && store.get('hub.hidden') !== true;
  if (!want) { clearInterval(hubGuard); hubGuard = null; if (hubWin && !hubWin.isDestroyed()) hubWin.close(); hubWin = null; return; }
  if (hubWin && !hubWin.isDestroyed()) { placeHub(); return; }
  hubWin = new BrowserWindow({
    ...hubDisplay().bounds, frame: false, resizable: false, movable: false, minimizable: true, maximizable: false, fullscreenable: false,
    skipTaskbar: true, focusable: false, show: false, backgroundColor: '#14100d', title: 'Burrow Buddy Hub', hasShadow: false,
    webPreferences: { preload: path.join(__dirname, 'hub', 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
  });
  hubWin.loadFile(path.join(__dirname, 'hub', 'hub.html'));
  hubWin.webContents.once('did-finish-load', () => { if (!hubWin) return; hubWin.showInactive(); hubWin.webContents.send('hub:data', 'home', home.view()); });
  hubWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  hubWin.webContents.on('will-navigate', (e) => e.preventDefault());
  hubWin.on('closed', () => { hubWin = null; });
  clearInterval(hubGuard);
  hubGuard = setInterval(() => {
    if (!hubWin || hubWin.isDestroyed()) return;
    if (hubWin.isMinimized()) { hubWin.restore(); hubWin.showInactive(); }
    else if (!hubWin.isVisible()) hubWin.showInactive();
    const b = hubWin.getBounds(), d = hubDisplay().bounds; if (b.x !== d.x || b.y !== d.y || b.width !== d.width) placeHub();
  }, 1500);
}
function toHub(topic, v) { if (hubWin && !hubWin.isDestroyed()) hubWin.webContents.send('hub:data', topic, v); }
// typing into the shared list needs keyboard focus for a moment; it gives it back when the box loses focus
ipcMain.handle('hub:typing', (_e, on) => {
  if (!hubWin || hubWin.isDestroyed()) return false;
  hubTyping = !!on; hubWin.setFocusable(hubTyping); if (hubTyping) hubWin.focus(); else hubWin.blur();
  return true;
});
ipcMain.handle('hub:brand', () => { try { const f = path.join(app.getPath('userData'), 'brand.png'); return fs.existsSync(f) ? `data:image/png;base64,${fs.readFileSync(f).toString('base64')}` : null; } catch { return null; } });
ipcMain.handle('hub:invoke', async (_e, a) => {
  try { if (a?.op === 'hide') { store.set('hub.hidden', true); syncHub(); return { ok: true }; } if (a?.op === 'panel') { openPanel('settings'); return { ok: true }; }
    // 0.25.0: ask "Leaving?" only when the Hub screen is allowed to run it at all (home.op logs the blocked try)
    if (a?.op === 'scene' && home.SCENES[a.id]?.pin && !a.confirmed && home.perms.cell(config.get().home, 'hub', 'leaving') === 'yes') return { ok: false, confirm: true };
    return await home.op(a, 'Hub'); }
  catch (err) { logErr('Hub', err); return { ok: false, msg: err.message }; }
});
function startHome() {
  home.init({ config, store, notify, latest,
    toHub: (t, v) => toHub(t, v),
    say: (msg, actions) => { toHub('say', { msg, actions: actions || [], at: Date.now() }); notify.say('info', 'Hub', msg, { category: 'home', actions }); },
    motion: (m) => notify.say('event', `${m.camera}: motion`, 'Tap the camera on the Hub for a fresh look.', { category: 'home' }),
    onEnabled: () => syncHub(),
    hubState: () => { const d = hubDisplay(); return { shown: !!hubWin && !hubWin.isDestroyed(), display: `${d.size.width}×${d.size.height}` }; } });
  syncHub();
  screen.on('display-added', placeHub); screen.on('display-removed', placeHub); screen.on('display-metrics-changed', placeHub);
}
// ---------- wardrobe ----------
function currentWear() {
  const w = config.get().wear;
  if (w.hat || !w.seasonal) return w;
  const m = new Date().getMonth(), d = new Date().getDate();
  if (m === 11) return { ...w, hat: 'santa' };                       // December
  if (m === 0 && d === 1) return { ...w, hat: 'party' };              // New Year
  if (m === 9 && d >= 24) return { ...w, hat: 'wizard' };             // Halloween week
  return w;
}
// 0.10.0 skins: the panel, popover, bubble and phone all get the same state and work out the skin from it.
const SKIN_IDS = ['burrow', 'daylight', 'classic', 'osrs', 'dark', 'sunrise', 'lilac', 'dusk', 'midnight', 'glass']; // 0.16.0 osrs = Old School, 0.28.0 glass
function skinState() {
  const ui = config.get().ui || {}, ok = id => SKIN_IDS.includes(id);
  return { skin: ok(ui.skin) ? ui.skin : 'classic', follow: !!ui.skinFollow, lt: ok(ui.skinLight) ? ui.skinLight : 'sunrise', dk: ok(ui.skinDark) ? ui.skinDark : 'dark',
    bubble: true, // 0.17.0: his bubble always follows the skin (the switch is gone)
    glassClear: !!ui.glassClear, glassFx: ui.glassFx !== false, solid: transparencyOff || !acrylicOk, // Glass: Clear option; solid = the desktop can't show through
    ...look.movement(), colours: look.COLOURS, // Settings › Appearance › The thread
    dark: nativeTheme.shouldUseDarkColors };
}
// 0.29.0: the phone and his bubble draw Glass only while its effect is on; off means the flat Classic look
function lookSkin(st = skinState()) { const e = effectiveSkin(st); return e === 'glass' && st.glassFx === false ? 'classic' : e; }
function effectiveSkin(st = skinState()) { return st.follow ? (st.dark ? st.dk : st.lt) : st.skin; }
const SKIN_BG = { burrow: '#1c1512', daylight: '#f7f4ee', classic: '#1c1512', osrs: '#3e3529', dark: '#151617', sunrise: '#fff7ec', lilac: '#fcfaff', dusk: '#3a1d3c', midnight: '#1c2a4a', glass: '#1c1512' }; // window colour before the page paints
function sendSkin() { const st = skinState(); toBuddy('skin', st); toPanel('skin', st); try { browser.applyScheme(); } catch {} glassWindow(panel); glassWindow(popover); }
// Glass on Windows 11 22H2 or later: Windows draws frosted acrylic behind the page. It only works if the window has it from
// the start, so every window is made with it (acrylic) and glassWindow turns it off for the solid skins.
const acrylicOk = process.platform === 'win32' && Number(require('os').release().split('.')[2]) >= 22621;
const acrylic = acrylicOk ? { backgroundMaterial: 'acrylic' } : {};
function glassWindow(w) {
  if (!acrylicOk || !w || w.isDestroyed()) return;
  const on = lookSkin() === 'glass' && !transparencyOff;
  w.setBackgroundMaterial(on ? 'acrylic' : 'none'); w.setBackgroundColor(on ? '#00000000' : SKIN_BG[effectiveSkin()]);
  if (w.isResizable()) w.setMaximizable(true); // acrylic from the start turns maximize off
}
// 0.15.0: the built-in browser's page colours. Match my skin: dark skins give dark pages, Classic follows Windows.
const DARK_SKINS = new Set(['burrow', 'dark', 'dusk', 'midnight', 'osrs', 'glass']);
function browserScheme() {
  const c = config.get().links?.colors; if (c === 'light' || c === 'dark') return c;
  const sk = effectiveSkin(); return sk === 'classic' ? (nativeTheme.shouldUseDarkColors ? 'dark' : 'light') : DARK_SKINS.has(sk) ? 'dark' : 'light';
}
// 0.28.0: Windows Settings > Personalization > Colors > Transparency effects. Off means the Glass skin draws solid.
let transparencyOff = false;
function readTransparency() {
  if (process.platform !== 'win32') return;
  require('./core/util').run('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize', '/v', 'EnableTransparency'], 5000).then(r => {
    const off = r.ok && /EnableTransparency\s+REG_DWORD\s+0x0\b/i.test(r.out); if (off !== transparencyOff) { transparencyOff = off; sendSkin(); }
  }).catch(() => {});
}
nativeTheme.on('updated', () => { readTransparency(); if (skinState().follow) sendSkin(); else try { browser.applyScheme(); } catch {} });
// 0.11.0 mascot: the desktop window gets the settings plus a version (the build time), so it reloads after a rebuild
function mascotState() {
  const m = { ...config.get().mascot, she: himHer() === 'her' }, built = mascot.view().built;
  if (m.kind !== 'osrs') { // 0.12.0: your own character; the model follows what Discord says you're doing (0.13.0: the only other choice is your real look)
    if (!charModel.file) return { ...m, kind: built ? 'osrs' : 'none', ver: built?.at || 0 };
    const cur = character.current();
    return { ...m, kind: 'char', model: charModel.key, ver: path.basename(charModel.file), activity: charModel.key.startsWith('act-') ? cur.skill : null };
  }
  return { ...m, kind: built ? 'osrs' : 'none', ver: built?.at || 0 };
}
// 0.12.0 character models: build the one for what you're doing now, then tell the desktop window
const charModel = { key: null, file: null };
let charBusy = null;
async function refreshChar() {
  if (config.get().mascot?.kind === 'osrs') return;
  const key = character.modelKey();
  const r = await character.model(key);
  if (!r.ok) { require('./core/errlog').record('Character', r.msg); if (!charModel.file && key !== 'idle') return refreshChar.idle(); return; }
  if (character.modelKey() !== key) return refreshChar(); // you switched activity while it was building
  charModel.key = key; charModel.file = r.file; sendMascot();
}
refreshChar.idle = async () => { const r = await character.model('idle'); if (r.ok) { charModel.key = 'idle'; charModel.file = r.file; sendMascot(); } };
function charChanged() { toPanel('char', character.view()); refreshSpaces(); clearTimeout(charBusy); charBusy = setTimeout(() => refreshChar().catch(e => logErr('character', e)), 400); }
function sendMascot() { toBuddy('mascot', mascotState()); toPanel('mascot', mascot.view()); }
async function buildMascot(setup) {
  toPanel('mascot', { ...mascot.view(), building: true });
  const r = await mascot.build(setup != null ? { setup } : {});
  if (!r.ok) require('./core/errlog').record('Mascot', r.msg);
  sendMascot(); return { ...r, view: mascot.view() };
}
function sendWear() { toBuddy('wear', currentWear()); toPanel('wear', { ...config.get().wear, effective: currentWear() }); }
function wardrobe() { return { hats: [], locked: [] }; } // 0.13.0: the old hats and glasses are gone
function setWear(patch) { config.save({ wear: patch }); sendWear(); }

// ---------- actions (bubble buttons, toasts, panel) ----------
// 0.12.0: count a minute of play each minute Discord says you're in game; level-ups and clue scrolls go to the desktop
function startCharacter() {
  const slugs = () => Object.fromEntries((account.get().skills || []).map(x => [x.skill, x.level]));
  const weekGains = () => Object.fromEntries((account.get().gains?.week?.skills || []).map(x => [x.skill, x.xp]));
  const NAMES = { 1359: 'Rune axe', 6739: 'Dragon axe', 23673: 'Crystal axe', 1275: 'Rune pickaxe', 11920: 'Dragon pickaxe', 4587: 'Dragon scimitar', 4151: 'Abyssal whip' };
  character.init({
    realSkills: slugs, womGains: weekGains, realAccount: () => account.get(),
    onChange: () => charChanged(),
    events: async (e) => {
      if (e.type === 'level') {
        const icons = e.items.length ? (await character.icons()) || {} : {}, names = e.items.map(i => icons[i]?.name || NAMES[i]).filter(Boolean);
        const sk = e.skill[0].toUpperCase() + e.skill.slice(1);
        if (config.get().mascot?.kind === 'char') toBuddy('mood', { mood: 'cheer', anim: 'joy', message: `${sk} level ${e.level}!${names.length ? ` ${names.slice(-1)[0]} unlocked.` : ''}` });
        store.log('charLevel', { skill: e.skill, level: e.level }); if (e.items.length) charChanged();
      }
      if (e.type === 'outfit') { // 0.12.1: an outfit earned by time in its area
        if (config.get().mascot?.kind === 'char') toBuddy('mood', { mood: 'cheer', anim: 'joy', message: `${e.name} unlocked!` });
        store.log('charOutfit', { key: e.key }); charChanged();
      }
      if (e.type === 'clue') { toBuddy('clue', { held: character.view().clues.held, tier: e.tier }); if (e.why) notify.say('cheer', 'A clue for your buddy', `${e.tier[0].toUpperCase() + e.tier.slice(1)} clue scroll for ${e.why}. Click the scroll by his feet to open it.`, { category: 'iron', anim: 'joy' }); }
      if (e.type === 'holiday') { // 0.21.0: holiday items (Santa hat, the cracker, masks...)
        if (config.get().mascot?.kind === 'char') toBuddy('mood', { mood: 'cheer', anim: 'joy', message: e.cracker ? 'A Christmas cracker! Pull it on the Buddy page for a partyhat.' : `Found: ${e.name}! It's in Dress ${himHer()}.` });
        store.log('charHoliday', { key: e.key }); charChanged();
      }
      if (e.type === 'key' && config.get().mascot?.kind === 'char') toBuddy('mood', { mood: 'cheer', anim: 'joy', message: `A loot key! That's ${e.n} to open on the Buddy page.` });
      if (e.type === 'clog') { // 0.15.0: a collection log drop in app
        if (config.get().mascot?.kind === 'char' && e.fresh) { toBuddy('mood', { mood: 'cheer', anim: 'joy', message: `New collection log item: ${e.name}!${e.pet ? ' A new pet!' : e.slot >= 0 && e.slot !== 13 ? ' Unlocked to wear.' : ''}` }); }
        if (e.slot >= 0 && e.fresh) charChanged();
        if (e.pet && e.fresh) refreshPets();
        toPanel('clog', clog.view(character._state()));
      }
      toPanel('char', character.view());
    }
  });
  clog.layout().then(async () => { refreshPets(); await character.clogIcons().catch(e => logErr('clog icons', e)); toPanel('clog', clog.view(character._state())); }).catch(e => logErr('clog', e));
  // 0.16.0: tick every minute; the Now playing card needs the session to move even without a level-up
  setInterval(() => { try { character.tick(1); toPanel('char', character.view()); if (Math.random() < 0.2) refreshSpaces(); } catch (e) { logErr('character tick', e); } }, 60e3);
  toPanel('char', character.view());
  if (isFriend()) clanlink.startClient((acts) => character.presence(acts), (b) => toPanel('clanBoard', { board: b, ...clanlink.status() }));
  refreshChar().catch(e => logErr('character', e));
}
async function doAction(id) {
  if (!id) return;
  if (id === 'open-panel') return openPanel();
  if (id.startsWith('open-panel:')) return openPanel(id.split(':')[1]);
  if (id === 'context-menu') return buddyMenu().popup({ window: win });
  if (id.startsWith('restart:')) { const r = await services.restart(id.slice(8)); notify.say(r.ok ? 'info' : 'warn', 'Restart', r.msg, { category: 'health' }); return r; }
  if (id.startsWith('approve:')) { const r = await media.approve(id.slice(8)); notify.say(r.ok ? 'cheer' : 'warn', 'Jellyseerr', r.msg, { category: 'jellyseerr' }); return r; }
  if (id.startsWith('open:')) { const svc = config.get().services.find(s => s.id === id.slice(5)); if (svc?.web) openLink(svc.web); return; }
  if (id.startsWith('home:scene:')) { const r = await home.op({ op: 'scene', id: id.slice(11) }, 'Buddy'); notify.say(r.ok ? 'info' : 'warn', 'Hub', r.msg, { category: 'home' }); return r; }
  if (id === 'peek') return peek();
  if (id.startsWith('mcp-ok:') || id.startsWith('mcp-no:')) { mcp.answer(id.slice(7), id.startsWith('mcp-ok:')); return; } // 0.23.0 Claude asked to change something
  if (id.startsWith('visitor:')) return claimVisitor(id.slice(8));
  if (id.startsWith('iron-timer:')) { const [, t, v] = id.split(':'); iron.startTimer(t, v); notify.say('info', 'Timer started', `${iron.TIMERS[t]?.name || t}: I'll tell you when it's ready.`, { category: 'iron' }); return; }
  if (id.startsWith('copy:')) { clipboard.writeText(id.slice(5)); notify.say('info', 'Copied', id.slice(5), {}); return; }
  if (id.startsWith('need:')) return needAction(id);
  if (id.startsWith('nsnooze:')) { const m = /^nsnooze:(.*):(\d+)$/.exec(id); if (m) { needs.snooze(m[1], +m[2]); toPanel('needs', Date.now()); toBuddy('mood', { mood: 'idle', message: 'Snoozed. I\'ll bring it up again later.' }); } return; }
}
// 0.16.0: Needs you in his bubble too, with the same buttons as Today plus Snooze. Down apps and problems already
// speak up on their own, so this covers the rest (farm runs, requests, rank-ups, Discord changes, stuck downloads).
const NEED_ACT = new Map(), startedAt = Date.now();
function needButtons(i) {
  const out = (i.actions || []).filter(a => a.kind !== 'decline').slice(0, 2).map((a, n) => { const id = `need:${i.key}:${n}`; NEED_ACT.set(id, a); return { label: a.label, id }; });
  return [...out, { label: 'Snooze', id: `nsnooze:${i.key}:${i.snooze || 60}` }];
}
async function needAction(id) {
  const a = NEED_ACT.get(id); if (!a) return openPanel('home');
  if (a.kind === 'restart') { const r = await services.restart(a.id); notify.say(r.ok ? 'info' : 'warn', 'Restart', r.msg, { category: 'health' }); return; }
  if (a.kind === 'restartAll') { for (const x of a.ids || []) await services.restart(x).catch(() => {}); notify.say('info', 'Restarting', (a.names || []).join(', '), { category: 'health' }); return; }
  if (a.kind === 'approve') { const r = await media.approve(a.id); notify.say(r.ok ? 'cheer' : 'warn', 'Jellyseerr', r.msg, { category: 'jellyseerr' }); return; }
  if (a.kind === 'research') { const r = await media.research(a.app, a.id); notify.say(r.ok ? 'info' : 'warn', 'Search again', r.msg || '', { category: 'media' }); return; }
  if (a.kind === 'act') return doAction(a.id);
  if (a.kind === 'go') return openPanel(a.tab === 'home' ? 'home' : a.tab);
  return openPanel('home');
}
function bubbleNeeds() {
  if (!win || notify.quietNow() || config.get().muted) return;
  const seen = store.get('needs.bubbled', {}), now = Date.now();
  for (const k of Object.keys(seen)) if (now - seen[k] > 3 * 864e5) delete seen[k];
  const fresh = needs.list(latest).items.filter(i => !seen[i.key] && !['down', 'problem'].includes(i.kind));
  for (const i of fresh) seen[i.key] = now;
  store.set('needs.bubbled', seen);
  if (!fresh.length || now - startedAt < 3 * 60e3) return; // what's already waiting at start shows on Today, not all at once in his bubble
  const i = fresh[0];
  toBuddy('mood', { mood: 'nudge', message: `${i.title}${i.sub ? `: ${i.sub}` : ''}${fresh.length > 1 ? ` (+${fresh.length - 1} more on Today)` : ''}`, actions: needButtons(i) });
}
setInterval(() => { try { bubbleNeeds(); } catch (e) { logErr('needs bubble', e); } }, 60e3);
// Hover peek: who's watching and whether anything is wrong, without opening the panel.
let lastPeek = 0;
function peek() {
  if (Date.now() - lastPeek < 15000) return; lastPeek = Date.now();
  const lines = [];
  const net = network.view();
  if (!isFriend() && (net.state === 'isp' || net.state === 'router')) lines.push(net.state === 'isp' ? '🌐 Internet is down (ISP).' : '🌐 Router isn\'t answering.');
  const np = (latest.media?.nowPlaying) || [];
  if (np.length) lines.push(...np.slice(0, 3).map(p => `▶ ${p.user}: ${p.title}${p.transcoding ? ' (transcoding)' : ''}${p.paused ? ' ⏸' : ''}`));
  else if (!isFriend()) lines.push('Nobody is watching right now.');
  const probs = notify.getProblems(); if (probs.length) lines.push(`⚠ ${probs.length} problem${probs.length > 1 ? 's' : ''}: ${probs[0].title}`);
  const ready = iron.view().timers.filter(t => t.endAt && t.endAt <= Date.now()); if (ready.length) lines.push(`🌱 Ready: ${ready.map(t => t.name).join(', ')}`);
  const nextGoal = account.get().goals?.next; if (nextGoal) lines.push(`⛏ ${nextGoal.text}`);
  const live = (wom.view().competitions || []).filter(c => c.ongoing && c.top[0]); if (live.length) lines.push(...live.map(c => `🏆 ${c.kind}: ${c.top[0].name} leads`));
  if (!lines.length) lines.push('All quiet in The Burrow.');
  toBuddy('peek', lines.join('\n'));
}
// 0.13.0: right-click him. Who's on the desktop, his emotes, pets, the light beam and farm timers.
const EVENTS_SIZE = [['S', 'Small'], ['M', 'Medium'], ['L', 'Large']];
function buddyMenu() {
  const m = config.get().mascot || {}, kind = mascotState().kind, ex = extrasState(), sets = mascot.setups(), built = mascot.view().built;
  const setMz = (p) => invoke(null, 'setMascot', p).catch(e => logErr('mascot', e));
  const anims = new Set(kind === 'osrs' ? built?.anims || [] : Object.keys(character.jobFor('idle').anims || {}));
  return Menu.buildFromTemplate([
    { label: 'My character (In app)', type: 'radio', checked: kind !== 'osrs', click: () => setMz({ kind: 'char' }) },
    { label: 'Real look (In game)', type: 'radio', checked: kind === 'osrs', submenu: [{ label: 'No gear (just your body)', type: 'radio', checked: kind === 'osrs' && !m.setup, click: () => setMz({ kind: 'osrs', setup: '' }) },
      ...sets.map(n => ({ label: n.name, type: 'radio', checked: kind === 'osrs' && m.setup === n.name, click: () => setMz({ kind: 'osrs', setup: n.name }) }))] },
    { type: 'separator' },
    { label: 'Cape emote', enabled: anims.has('cape'), click: () => toBuddy('mascot-play', 'cape') },
    { label: 'Emote', submenu: mascot.view().extras.map(([k, n]) => ({ label: n, click: () => toBuddy('mascot-play', k) })) },
    { label: 'Pets', submenu: ex.pets.length ? [{ label: 'Walk past now', enabled: !ex.follower, click: () => toBuddy('extras-do', 'pet') }, { type: 'separator' },
      { label: 'Nobody hangs out (pets walk past)', type: 'radio', checked: !ex.follower, click: () => setMz({ hang: false }) },
      ...ex.pets.map(p => ({ label: `Hang out with ${p.name}`, type: 'radio', checked: ex.follower === p.id, click: () => setMz({ hang: true, follower: p.id }) }))]
      : [{ label: 'No pets in your collection log yet', enabled: false }] },
    { label: 'Light beam', submenu: [['big', 'Only when something big happens'], ['white', 'Always: white'], ['purple', 'Always: purple'], ['off', 'Off']].map(([k, n]) => ({ label: n + (k === 'white' && !ex.beam.white ? ' (unlocks at your first 99)' : k === 'purple' && !ex.beam.purple ? ' (unlocks with a rare clue find or a new pet)' : ''),
      type: 'radio', checked: ex.beam.mode === k, enabled: k === 'big' || k === 'off' || ex.beam[k], click: () => setMz({ beam: k }) })) },
    { label: 'Start a farm timer', submenu: iron.view().patches.filter(t => !t.custom).map(t => t.crops?.length > 1
      ? { label: t.name, submenu: t.crops.map(([n, mm]) => ({ label: `${n} (${mm >= 1440 ? Math.round(mm / 144) / 10 + ' days' : mm >= 120 ? Math.round(mm / 6) / 10 + ' h' : mm + ' min'})`, click: () => doAction(`iron-timer:${t.id}:${n}`) })) }
      : { label: `${t.name} (${t.mins >= 1440 ? Math.round(t.mins / 144) / 10 + ' days' : t.mins >= 120 ? Math.round(t.mins / 6) / 10 + ' h' : t.mins + ' min'})`, click: () => doAction(`iron-timer:${t.id}`) }) },
    { label: 'Say something', click: () => toBuddy('do', 'cheer') },
    { label: 'Size', submenu: EVENTS_SIZE.map(([k, n]) => ({ label: n, type: 'radio', checked: (m.size || 'M') === k, click: () => setMz({ size: k }) })) },
    { type: 'separator' },
    { label: 'Open Burrow Buddy', click: () => openPanel() },
    { label: `Hide ${himHer()} for an hour`, click: () => hideFor(60) }
  ]);
}
const himHer = () => (character.view().look?.female ? 'her' : 'him');
let hideT = 0;
function hideFor(mins) { win?.hide(); clearTimeout(hideT); hideT = setTimeout(() => win?.show(), mins * 60e3); }

// ---------- 0.13.0 desktop extras: pets, the light beam, random events ----------
let petList = [];
function extrasState() {
  const m = config.get().mascot || {}, v = character.view();
  const real99 = (account.get().skills || []).filter(x => x.skill !== 'overall' && x.level >= 99).length;
  const rareFinds = Object.values(v.clues?.finds || {}).reduce((a, x) => a + x, 0) + Object.keys(character._state().clog?.items || {}).length, petsN = (latest.temple?.pets?.have || []).length + clog.pets(character._state()).length;
  const u = extras.beamUnlocks({ count99: v.count99, real99, rareFinds, pets: petsN });
  const mode = ['big', 'white', 'purple', 'off'].includes(m.beam) ? m.beam : 'big';
  // 0.15.0: one pet can hang out by his side (m.hang); while it does, the others don't walk past. The pick is remembered.
  const hangPet = petList.some(p => p.id === m.follower) ? m.follower : (petList[0]?.id ?? null), hang = m.hang !== false && m.follower != null && hangPet != null;
  return { capeEmotes: m.capeEmotes !== false, pets: m.pets === false ? [] : petList, petsOn: m.pets !== false, follower: m.pets !== false && hang ? hangPet : null, hang, hangPet,
    events: m.events !== false, turn: m.turn === true, beam: { mode: (mode === 'white' && !u.white) || (mode === 'purple' && !u.purple) ? 'big' : mode, white: u.white, purple: u.purple } };
}
async function refreshPets() { try { petList = await extras.pets([...new Set([...(latest.temple?.pets?.have || []), ...clog.pets(character._state())])]); } catch (e) { logErr('pets', e); } sendExtras(); }
// ---------- 0.18.0 Spaces: the scene behind each character card. Unlocks from your account (ig) and the buddy's progress (bd)
let spacePets = { ig: [], bd: [] }, spaceT = 0;
function spaceNumbers() { const cs = character._state(); return spaces.numbers({ acct: account.get() || {}, char: character.view(), charState: cs, clogCount: Object.keys(cs.clog?.items || {}).length }); }
function spacesView() { const N = spaceNumbers(); return spaces.view(N, spaces.check(N), spacePets); }
async function refreshSpacePets() {
  try { spacePets = { ig: await extras.pets(latest.temple?.pets?.have || []), bd: await extras.pets(clog.pets(character._state())) }; } catch (e) { logErr('space pets', e); }
}
// checked a couple of seconds after anything changes (WOM, TempleOSRS, the buddy); new unlocks get a popup and a Moment
function refreshSpaces() { clearTimeout(spaceT); spaceT = setTimeout(async () => {
  try {
    await refreshSpacePets();
    const N = spaceNumbers(), st = spaces.check(N), fresh = spaces.newly(st, account.get()?.rsn || config.get().owner?.rsn, N.ig.ready);
    const kindWord = { floor: 'floor', sky: 'sky', decor: 'decoration' };
    for (const f of fresh.slice(0, 4)) {
      const whose = f.who === 'bd' ? "Your buddy's Space" : 'Your Space';
      moments.add({ kind: 'space', title: `${whose}: ${f.name} unlocked (${f.t})`, item: `${f.who}:${f.id}`, at: Date.now() });
      toPanel('spaceUnlock', { ...f, at: Date.now() });
    }
    if (fresh.length) notify.say('cheer', 'Space unlocked!', fresh.length === 1 ? `${fresh[0].name}, a new ${kindWord[fresh[0].kind]} for ${fresh[0].who === 'bd' ? "your buddy's" : 'your'} Space (${fresh[0].t}).` : `${fresh.length} new things for your Spaces: ${fresh.slice(0, 4).map(f => f.name).join(', ')}${fresh.length > 4 ? '…' : ''}.`, { category: 'iron', anim: 'joy', actions: [{ label: 'Edit Space', id: 'open-panel:today' }] });
    toPanel('spaces', spaces.view(N, st, spacePets));
  } catch (e) { logErr('spaces', e); }
}, 2000); }
function sendExtras() { const st = extrasState(); toBuddy('extras', st); toPanel('extras', st); }
// a visitor every hour or two, only while you're not playing or streaming
let visitor = null, visitT = 0;
function scheduleVisitor() { clearTimeout(visitT); visitT = setTimeout(() => { tryVisitor(); scheduleVisitor(); }, (60 + Math.random() * 60) * 60e3); }
function tryVisitor(force) {
  const st = extrasState(); if (!force && (!st.events || character.current().skill || latest.stream?.live || !win?.isVisible())) return false;
  visitor = extras.pickEvent(); toBuddy('visitor', visitor); return true;
}
async function claimVisitor(token) {
  const ev = visitor; if (!ev || ev.token !== token || Date.now() - ev.at > 3 * 60e3) return; visitor = null;
  const r = extras.reward(ev, character); store.log('randomEvent', { npc: ev.npc, reward: r.kind });
  if (r.kind === 'lamp') {
    const skills = character.SKILLS.map(sk => ({ label: sk[0].toUpperCase() + sk.slice(1), click: () => { const lv = character.addMins(sk, 10); toBuddy('mood', { mood: 'cheer', anim: 'joy', message: `10 minutes of ${sk} added${lv ? ` (level ${lv})` : ''}. Thanks, ${ev.name}!` }); toPanel('char', character.view()); } }));
    toBuddy('mood', { mood: 'ok', message: r.msg }); Menu.buildFromTemplate([{ label: 'Rub the lamp: pick a skill', enabled: false }, { type: 'separator' }, ...skills]).popup({ window: win });
    return;
  }
  toBuddy('mood', { mood: 'cheer', anim: r.kind === 'food' ? 'eat' : 'joy', message: r.msg });
  if (r.kind === 'item') charChanged(); toPanel('char', character.view());
}
// models for the desktop: a pet or visitor (NPC), or the beam
ipcMain.handle('buddy:extra-model', async (_e, what) => {
  const r = what?.beam ? await extras.beamModel(what.beam) : await extras.npcModel(+what?.npc);
  return r.ok ? mascot.data(r.file) : null;
});
// 0.13.0: switching accounts reloads everything that belongs to one account
const later = (f) => Promise.resolve().then(f).catch(e => logErr('account switch', e));
function switchedAccount(a, why) {
  toPanel('accounts', accounts.view());
  if (why === 'runelite') notify.say('info', 'Playing now', `Switched to ${a.rsn}, the account RuneLite logged in last.`, { category: 'iron' });
  later(() => account.tick()); later(() => wom.tick()); later(() => temple.tick()); later(() => runelite.tick());
  toPanel('iron', iron.view()); charChanged(); toPanel('clog', clog.view(character._state())); later(refreshPets);
  if (config.get().mascot?.kind === 'osrs') later(() => buildMascot());
}
const acctMenu = () => { const v = accounts.view(); return v.list.length > 1 ? [{ label: 'Playing now', submenu: v.list.map(a => ({ label: a.rsn || 'No RSN yet', type: 'radio', checked: a.id === v.active, click: () => accounts.switchTo(a.id) })) }] : []; };
function trayMenu() {
  const c = config.get();
  return Menu.buildFromTemplate([
    ...acctMenu(),
    { label: 'Open control panel', click: () => openPanel() },
    { label: 'Check for updates', click: () => { openPanel('update'); updater.check({ quiet: true }); } },
    { label: win?.isVisible() ? `Hide ${himHer()}` : `Show ${himHer()}`, click: () => (win.isVisible() ? win.hide() : win.show()) },
    ...(!isFriend() && c.home?.enabled ? [{ label: hubWin ? 'Hide the Hub' : 'Show the Hub', click: () => { store.set('hub.hidden', !!hubWin); syncHub(); } }] : []),
    ...(isFriend() ? [] : [{ label: 'Log it (mod log)…', click: () => openPanel('modlog') }]),
    { type: 'separator' },
    { label: 'Mute friendly alerts (outages still show)', type: 'checkbox', checked: c.muted, click: (i) => { config.save({ muted: i.checked }); } },
    { label: 'Windows notifications', type: 'checkbox', checked: c.toasts, click: (i) => config.save({ toasts: i.checked }) },
    { label: 'Clanmate edition (no server watching)', type: 'checkbox', checked: isFriend(), click: (i) => { config.save({ mode: i.checked ? 'friend' : 'owner' }); app.relaunch(); app.quit(); } },
    { label: 'Start with Windows', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: (i) => app.setLoginItemSettings({ openAtLogin: i.checked }) },
    { type: 'separator' },
    { label: 'Test', submenu: [
      { label: 'Friendly alert', click: () => notify.say('event', 'Test', 'Someone started watching Bob\'s Burgers.', {}) },
      { label: 'Outage', click: () => notify.problem('test', 'Test outage', 'Pretend FlareSolverr fell over.', [{ label: 'Fix it', id: 'test-fix' }]) },
      { label: 'Clear outage', click: () => notify.resolve('test', 'all better!') },
      { label: 'Weekly recap now', click: () => { const r = recap.weekly(); toPanel('recap', r); notify.say('cheer', 'Weekly Burrow recap', recap.recapLine(r), { actions: [{ label: 'See recap', id: 'open-panel:recap' }] }); } } ] },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ]);
}
function setBrand(img) {
  if (!img || img.isEmpty()) return;
  tray?.setImage(img.resize({ width: 16, height: 16, quality: 'best' }));
  for (const w of [panel, popover]) if (w && !w.isDestroyed()) w.setIcon(img.resize({ width: 32, height: 32, quality: 'best' }));
}
const savedBrand = () => { try { const f = path.join(app.getPath('userData'), 'brand.png'); return fs.existsSync(f) ? nativeImage.createFromPath(f) : null; } catch { return null; } };
function buildTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray', 'tray16.png')));
  tray.setToolTip('Burrow Buddy'); setBrand(savedBrand());
  tray.on('click', () => (config.get().ui?.trayPopover === false ? openPanel() : togglePopover()));
  tray.on('right-click', () => tray.popUpContextMenu(trayMenu()));
}
function careCount() { store.set('care.count', store.get('care.count', 0) + 1); }
function updateTrayTooltip() {
  const p = notify.getProblems();
  tray?.setToolTip(p.length ? `Burrow Buddy: ${p.length} problem${p.length > 1 ? 's' : ''} — ${p[0].title}` : 'Burrow Buddy: all green');
}

// ---------- IPC ----------
// 0.9.1: the buddy window only takes the mouse over him or a bubble button. Windows sometimes misses the
// "mouse left" event on a see-through window, so while it takes the mouse we check the cursor every 100 ms
// and hand clicks back to the desktop as soon as it is outside the window.
let mouseWatch = null;
function setBuddyMouse(ignore) {
  if (!win || win.isDestroyed()) return;
  win.setIgnoreMouseEvents(ignore, { forward: true });
  clearInterval(mouseWatch); mouseWatch = null;
  if (!ignore) mouseWatch = setInterval(() => {
    if (!win || win.isDestroyed()) { clearInterval(mouseWatch); mouseWatch = null; return; }
    const p = screen.getCursorScreenPoint(), b = win.getBounds();
    if (p.x < b.x || p.y < b.y || p.x >= b.x + b.width || p.y >= b.y + b.height) { setBuddyMouse(true); win.webContents.send('buddy:unhot'); }
  }, 100);
}
ipcMain.on('buddy:ignore-mouse', (_e, ignore) => setBuddyMouse(!!ignore));
ipcMain.on('buddy:drag', (_e, { dx, dy }) => { if (!win) return; const [x, y] = win.getPosition(); win.setPosition(Math.round(x + dx), Math.round(y + dy)); });
ipcMain.on('buddy:drag-end', () => { if (win) { const [x, y] = win.getPosition(); store.set('window', { x, y: y + winGrow }); } });
// 0.15.0: the clue reward sits above his head, so the window grows upward while it's open (his feet don't move)
let winGrow = 0;
ipcMain.handle('buddy:grow', (_e, px) => {
  if (!win || win.isDestroyed()) return 0;
  px = Math.max(0, Math.min(260, Math.round(+px || 0))); if (px === winGrow) return px;
  const [x, y] = win.getPosition(), base = y + winGrow;
  win.setResizable(true); win.setBounds({ x, y: base - px, width: WIN_W, height: WIN_H + px }); win.setResizable(false);
  winGrow = px; return px;
});
ipcMain.on('buddy:action', (_e, id) => doAction(id).catch(e => logErr('action', e)));
ipcMain.handle('buddy:mascot-data', async (_e, key) => {
  const st = mascotState();
  if (key === 'pose' && (st.kind === 'char' || st.kind === 'osrs')) { // 0.15.0 rest poses: lying down, nothing in his hands
    let job = character.jobFor('pose');
    if (st.kind === 'osrs') { const m = config.get().mascot || {}, set = m.setup ? mascot.setups().find(x => x.name === m.setup) : null; job = character.poseJob(mascot.body(), set ? set.eq : []); }
    const r = await character.model(st.kind === 'osrs' ? 'realpose' : 'pose', job); return r.ok ? mascot.data(r.file) : null;
  }
  if (st.kind === 'char') { if (key && key !== charModel.key) { const r = await character.model(key); return r.ok ? mascot.data(r.file) : null; } return mascot.data(charModel.file); }
  return st.kind === 'osrs' ? mascot.data() : null;
});
// 0.12.0 clue scrolls: open one from the desktop, item pictures for the casket window
ipcMain.handle('buddy:clue-open', () => { const r = character.openClue(); if (r.ok) { toPanel('char', character.view()); if (r.wearable) charChanged(); } return r; });
ipcMain.handle('buddy:icons', async (_e, ids) => { const all = (await character.allIcons()) || {}; return Object.fromEntries((ids || []).filter(i => all[i]).map(i => [i, all[i]])); });
ipcMain.on('buddy:ready', () => {
  toBuddy('skin', skinState()); toBuddy('mascot', mascotState()); toBuddy('extras', extrasState()); if (latest.tips) toBuddy('tips', latest.tips);
  try { const h = character.view().clues.held; if (h.length) toBuddy('clue', { held: h }); } catch {}
  const p = notify.getProblems(); // anything that broke before the app finished loading
  if (p.length) toBuddy('mood', { mood: 'hurt', message: `${p[0].title}: ${p[0].message}`, actions: p[0].actions });
});

const SECRET_FIELDS = ['ntfy', 'uptimerobot', 'jellyfin', 'jellyseerr', 'sonarr', 'radarr', 'prowlarr', 'bazarr', 'qbittorrent', 'discord', 'twitchClientId', 'twitchSecret', 'notion', 'butlerWebhook', 'rulesWebhook', 'achievementsWebhook', 'pvmWebhook', 'skillingWebhook', 'announceWebhook', 'eventsWebhook', 'womCode', 'githubToken'];
// Every panel call goes through here. Failures (thrown, or an { ok: false } answer) land in Recent problems,
// except the friendly "set this up first" kind.
const QUIET_FAIL = /Settings|first\b|Already|already|still running|Nothing newer|Pick a|is gone|Not an approved/;
ipcMain.handle('panel:invoke', async (e, ch, arg) => {
  try {
    const r = await invoke(e, ch, arg);
    if (r && r.ok === false && r.msg && !QUIET_FAIL.test(r.msg)) require('./core/errlog').record(`Panel: ${ch}`, r.msg);
    return r;
  } catch (err) { logErr(`Panel: ${ch}`, err); throw err; }
});
// 0.16.0 game-style share cards: the panel draws the card, this saves it as a Moment and can post it to #achievements
async function shareCard(a) {
  if (typeof a.png !== 'string' || !a.png.startsWith('data:image/png;base64,') || a.png.length > 6e6) return { ok: false, msg: 'No picture.' };
  const dir = path.join(app.getPath('userData'), 'cards'); fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `card-${Date.now()}.png`); fs.writeFileSync(file, Buffer.from(a.png.split(',')[1], 'base64'));
  for (const f of fs.readdirSync(dir).sort().slice(0, -60)) try { fs.unlinkSync(path.join(dir, f)); } catch {}
  const m = moments.add({ kind: 'buddy', title: String(a.title || 'Burrow Buddy').slice(0, 160), file, at: Date.now() }) || moments.list().find(x => x.title === a.title);
  if (a.op === 'copy') { clipboard.writeImage(nativeImage.createFromPath(file)); return { ok: true, msg: 'Copied. Paste it anywhere with Ctrl+V.' }; }
  if (a.op === 'save') { const out = path.join(app.getPath('pictures'), `Burrow-Buddy-${new Date().toISOString().slice(0, 10)}-${Date.now() % 1e5}.png`); try { fs.copyFileSync(file, out); return { ok: true, msg: `Saved to ${out}`, file: out }; } catch (e) { return { ok: false, msg: e.message }; } }
  if (a.op === 'post' && m) return moments.share(m.id, String(a.note || '').slice(0, 300));
  return { ok: true };
}
// 0.16.0 first run: which hiscores list the RSN is on tells the account type
async function detectType(rsn) {
  rsn = rsn.trim().slice(0, 12); if (!rsn) return { ok: false, msg: 'Type your RSN first.' };
  const list = [['ultimate', 'hiscore_oldschool_ultimate'], ['hardcore', 'hiscore_oldschool_hardcore_ironman'], ['ironman', 'hiscore_oldschool_ironman'], ['regular', 'hiscore_oldschool']];
  for (const [type, hs] of list) {
    try { const r = await fetch(`https://secure.runescape.com/m=${hs}/index_lite.json?player=${encodeURIComponent(rsn)}`, { signal: AbortSignal.timeout(10000) }); if (r.ok) return { ok: true, type, rsn }; }
    catch { return { ok: false, msg: 'Couldn\'t reach the hiscores. Pick your account type below.' }; }
  }
  return { ok: false, msg: 'That name isn\'t on the hiscores yet (new accounts show up once a skill is high enough). Pick your account type below.' };
}
// 0.16.0 Clan link (Settings › OSRS › Clan link, or the welcome steps)
async function clanLinkOp(a) {
  if (a.op === 'serve') { config.save({ clanLink: { serve: !!a.on } }); if (a.on && !clanlink.code()) clanlink.newCode(); if (!isFriend()) await startPhone(); }
  if (a.op === 'newCode') clanlink.newCode();
  if (a.op === 'copyInvite') { const c = config.get(); clipboard.writeText(`Burrow Buddy clan link\nAddress: ${c.phone?.address || ''}\nClan code: ${clanlink.code()}\nIn Burrow Buddy: Settings › OSRS › Clan link. Type these and your Discord name.`); return { ok: true, msg: 'Copied. Send it to clanmates in a DM.' }; }
  if (a.op === 'link') {
    const url = String(a.url || '').trim().replace(/\/+$/, ''); if (!/^https:\/\/[\w.-]+(:\d+)?$/i.test(url)) return { ok: false, msg: 'The address should start with https:// (your clan leader has it).' };
    config.save({ clanLink: { url, discord: String(a.discord || '').trim().replace(/^@/, '').slice(0, 40) } }); if (a.code) config.setSecrets({ clanLinkCode: String(a.code).trim().slice(0, 40) });
    const r = await clanlink.poll((acts) => character.presence(acts), (b) => toPanel('clanBoard', { board: b, ...clanlink.status() }));
    if (r.ok) clanlink.startClient((acts) => character.presence(acts), (b) => toPanel('clanBoard', { board: b, ...clanlink.status() }));
    return { ...view(), ok: !!r.ok, msg: r.ok ? (r.found === false ? 'Linked, but the clan bot can\'t find that Discord name. Check the spelling.' : 'Linked. Your buddy now levels from your RuneLite status.') : r.msg };
  }
  if (a.op === 'unlink') { config.save({ clanLink: { url: '', discord: '' } }); config.setSecrets({ clanLinkCode: null }); }
  return view();
  function view() { const c = config.get(); return { ok: true, owner: !isFriend(), serve: !!c.clanLink?.serve, code: !isFriend() && c.clanLink?.serve ? clanlink.code() : null, address: c.phone?.address || '', phoneOn: !!c.phone?.enabled, running: phone.view?.()?.running ?? null, board: isFriend() ? (clanlink.status().board || []) : clanlink.board(), client: clanlink.status() }; }
}
// 0.22.0 Clan > Intake: the view gets item pictures from the collection log icons and the server's channel names
async function sendIntake(v) {
  const ids = [...(v.queue || []), ...(v.saved || [])].flatMap(r => r.fields.filter(f => f.k === 'item' && f.id).map(f => f.id));
  let icons = {}; try { const all = await character.clogIcons(); if (all) for (const id of ids) if (all[id]) icons[id] = all[id]; } catch {}
  toPanel('intake', { ...v, icons, dcChannels: discord.textChannels() });
}
// 0.23.0 Claude (MCP): a draft from Claude goes into Clan > Events. It never posts.
function clanDraft(d) {
  toPanel('clanDraft', { ...d, at: Date.now() });
  notify.say('info', 'Claude wrote a clan post draft', 'It is in Clan > Events. Nothing was posted. Read it over and press Post if it is right.', { category: 'clan', actions: [{ label: 'Open it', id: 'open-panel:clan' }] });
}
// 0.24.0 Recap > Adoption: the minutes each task saves, Copy summary and Export CSV (no clanmate names in either).
function adoptionOp(a) {
  switch (a.op) {
    case 'minutes': { const v = adoption.setMinutes(String(a.key || ''), a.min); toPanel('adoption', v); return v; }
    case 'copy': { const t = adoption.summary(); clipboard.writeText(t); return { ok: true, text: t, msg: 'Copied. No clanmate names in it.' }; }
    case 'csv': {
      try { const f = path.join(app.getPath('downloads'), `burrow-adoption-${new Date().toLocaleDateString('en-CA')}.csv`); fs.writeFileSync(f, adoption.csv()); shell.showItemInFolder(f); return { ok: true, msg: `Saved ${path.basename(f)} to Downloads.` }; }
      catch (e) { require('./core/errlog').record('adoption csv', e); return { ok: false, msg: `Couldn't save it: ${e.message}` }; }
    }
    default: return adoption.view();
  }
}
function mcpOp(a) {
  switch (a.op) {
    case 'set': return mcp.set(a);
    case 'desktop': return mcp.addToDesktop();
    case 'copyCode': clipboard.writeText(mcp.view().codeCmd); return { ok: true };
    case 'answer': return { ok: mcp.answer(String(a.id || ''), !!a.yes) };
    case 'clearLog': store.set('mcp.log', []); { const v = mcp.view(); toPanel('mcp', v); return v; }
    default: return mcp.view();
  }
}
async function intakeOp(a) {
  switch (a.op) {
    case 'review': return intake.review(a);
    case 'undo': return intake.undo(String(a.id || ''));
    case 'forget': return intake.forget(a.kind === 'item' ? 'item' : 'who', String(a.key || ''));
    case 'paste': return intake.fromPaste(String(a.text || '').slice(0, 20000), config.get().owner?.rsn || '');
    case 'rules': return intake.setRules(a);
    case 'notionTable': try { return await intake.makeTable(); } catch (e) { return { ok: false, msg: e.message }; }
    default: sendIntake(intake.view()); return { ok: true };
  }
}
const LEADERS_ONLY = ['clanPost', 'week', 'modlog', 'promote', 'hub']; // they post, make competitions or write in Notion
async function invoke(_e, ch, arg) {
  if (isFriend() && LEADERS_ONLY.includes(ch)) return { ok: false, msg: 'This is part of the owner edition.' };
  switch (ch) {
    case 'config': { const wr = wardrobe(); return { config: config.get(), secretsSet: config.secretNames(), secretFields: SECRET_FIELDS, hats: wr.hats, locked: wr.locked, glasses: [], mode: config.get().mode }; }
    case 'saveConfig': config.save(arg); sendWear(); sendSkin(); if (arg?.links?.browser === false) browser.closeAll(); return { ok: true };
    case 'skin': return skinState();
    case 'brandIcon': { // 0.13.0: your character's head becomes the tray and window picture
      if (typeof arg !== 'string' || !arg.startsWith('data:image/png;base64,') || arg.length > 200e3) return { ok: false };
      const img = nativeImage.createFromDataURL(arg); if (img.isEmpty()) return { ok: false };
      try { fs.writeFileSync(path.join(app.getPath('userData'), 'brand.png'), img.toPNG()); } catch {}
      setBrand(img); return { ok: true }; }
    case 'mascot': return mascot.view();
    case 'extras': if (arg?.visitor) return { ok: tryVisitor(true) }; if (arg?.pet) { toBuddy('extras-do', 'pet'); return { ok: true }; } return extrasState();
    case 'setMascot': { const p = arg || {}, m = {};
      if (['osrs', 'char'].includes(p.kind)) m.kind = p.kind;
      for (const k of ['turn', 'capeEmotes', 'pets', 'events', 'hang']) if (typeof p[k] === 'boolean') m[k] = p[k]; // 0.13.0; 0.15.0 hang
      if (['big', 'white', 'purple', 'off'].includes(p.beam)) m.beam = p.beam;
      if (Number.isInteger(p.follower) && p.follower > 0) m.follower = p.follower; else if (p.follower === 0) m.hang = false; // 0 = nobody hangs out (old menus)
      if (Array.isArray(p.rest)) { const r = p.rest.filter(x => REST_KEYS.includes(x)); m.rest = r.length ? r : ['sit']; }
      if (['each', '10', '30'].includes(p.restEvery)) m.restEvery = p.restEvery;
      if ([2, 5, 10].includes(+p.restAfter)) m.restAfter = +p.restAfter;
      if (typeof p.setup === 'string') m.setup = p.setup.trim().slice(0, 120);
      if (['pixel', 'smooth'].includes(p.look)) m.look = p.look;
      if (['S', 'M', 'L'].includes(p.size)) m.size = p.size;
      if (Number.isFinite(+p.face)) m.face = Math.max(-180, Math.min(180, Math.round(+p.face)));
      if (['off', '3-8', '10-20', '1-2'].includes(p.every)) m.every = p.every;
      if (Array.isArray(p.extras)) m.extras = p.extras.filter(x => Object.prototype.hasOwnProperty.call(mascot.ANIMS, x)).slice(0, 20);
      config.save({ mascot: m }); if (['turn', 'capeEmotes', 'pets', 'events', 'beam', 'follower', 'hang'].some(k => k in m)) sendExtras();
      const needBuild = (m.kind === 'osrs' && !mascot.view().built) || ('setup' in m && config.get().mascot.kind === 'osrs');
      if (needBuild) return buildMascot();
      if (m.kind === 'char') { await refreshChar(); return { ok: true, view: mascot.view() }; }
      sendMascot(); return { ok: true, view: mascot.view() }; }
    case 'buildMascot': return buildMascot();
    // 0.16.0 interface pictures from the game files (Old School skin, account icons, share cards)
    case 'sprites': return (await character.sprites().catch(() => null)) || {};
    case 'realClogIds': return { ids: store.get('temple.ids', []) }; // 0.17.0: your real collection log (TempleOSRS) in the game's log window
    case 'gameFonts': return (await character.fonts().catch(() => null)) || {};
    case 'shareCard': return shareCard(arg || {});
    case 'clanLink': return clanLinkOp(arg || {});
    case 'adoption': return isFriend() ? { ok: false, owner: false } : adoptionOp(arg || {});
    case 'mcp': return isFriend() ? { ok: false, msg: 'Claude access is part of the owner edition.' } : mcpOp(arg || {}); // 0.23.0
    case 'intake': return isFriend() ? { ok: false, msg: 'Intake is part of the owner edition.' } : intakeOp(arg || {}); // 0.22.0
    case 'detectType': return detectType(String(arg?.rsn || ''));
    case 'welcome': {
      if (arg?.op === 'done') { store.set('welcome.done', Date.now()); if (arg.mode === 'owner' && isFriend()) { config.save({ mode: 'owner' }); setTimeout(() => { app.relaunch(); app.exit(0); }, 600); return { ok: true, restarting: true }; } return { ok: true }; }
      if (arg?.op === 'again') { store.set('welcome.done', null); return { ok: true }; }
      return { show: !store.get('welcome.done') && !!store.get('welcome.firstRun'), owner: !isFriend(), cache: !!mascot.findCache(), rsn: config.get().owner?.rsn || '' }; }
    // 0.12.0 your character
    case 'char': return character.view();
    case 'charIcons': return (await character.allIcons()) || {};
    case 'clog': await clog.layout(); return clog.view(character._state()); // 0.15.0 the in-app collection log
    case 'charKits': { const k = await character.kits(); const b = mascot.body(); return k ? { ok: true, ...k, look: character.view().look, real: { female: b.female, kits: b.kits, colors: b.colors || {}, source: b.source, filled: b.filled || [] } } : { ok: false, msg: "Couldn't read the game files. Open RuneLite once and log in, then try again." }; }
    case 'charPreview': { const look = arg || {}, r = await character.model('preview', { body: { female: !!look.female, kits: look.kits || {}, colors: look.colors || {} }, eq: [], anims: { idle: 808, wave: 863 } });
      return r.ok ? { ok: true, data: mascot.data(r.file) } : r; }
    case 'realModelData': { // 0.12.1: In game on the Adventurer card shows your real look (built once if needed)
      if (!mascot.view().built || (mascot.view().built.bake || 0) < 17) { const r = await buildMascot(); // 0.17.0: rebuilt once for the mask fix
        if (!r.ok) return null; }
      return mascot.data(); }
    case 'spaces': return spacesView();
    case 'spacesSet': { const w = arg?.who === 'bd' ? 'bd' : 'ig', N = spaceNumbers(), st = spaces.check(N); spaces.setPicks(w, arg || {}, st[w]); const v = spaces.view(N, st, spacePets); toPanel('spaces', v); return v; }
    case 'spaceArt': { const t = await spaces.textures(); return t || { textures: {}, title: null }; }
    case 'spaceObj': { const x = spaces.BY.get(String(arg)); if (!x?.obj) return null; const r = await extras.built(`obj${x.obj}`, { mode: 'object', id: x.obj }); return r.ok ? mascot.data(r.file) : null; }
    case 'spacePlace': return spaces.place(String(arg));
    // 0.20.0: animals, fishing spots, bosses (n<id> / boss<id>) and the loot by his feet (i<id>) for a real place
    case 'spaceModel': { const k = String(arg), n = /^(?:n|boss)(\d+)$/.exec(k), i = /^i(\d+)$/.exec(k); let r = null;
      if (n) r = await extras.npcModel(+n[1]); else if (i) r = await extras.built(`item${+i[1]}`, { mode: 'item', id: +i[1], count: +i[1] === 995 ? 10000 : 0 });
      return r?.ok ? mascot.data(r.file) : null; }
    case 'spacePet': { const r = await extras.npcModel(+arg); return r.ok ? mascot.data(r.file) : null; }
    case 'charModelData': { const r = await character.model('idle'); return r.ok ? mascot.data(r.file) : null; }
    // Where Today's panels sit (core/todaygrid.js). The list from before 0.34 (today.layout) is read once and left alone, so an older version still finds it.
    case 'todayGrid': { const edition = isFriend() ? 'buddy' : 'owner';
      if (arg === 'reset') store.set('today.grid', { wide: null, medium: null });
      else if (arg) { const g = todaygrid.clean(arg); if (!g) return { ok: false }; store.set('today.grid', g); }
      else if (!todaygrid.load(store.get('today.grid'), edition)) { // never arranged, but a leader whose bot is connected had Discord on Today: it stays
        const old = store.get('today.layout') || (edition === 'owner' && config.secretNames().includes('discord') ? [{ id: 'discord' }] : null);
        if (old) store.set('today.grid', todaygrid.convert(old, edition)); }
      return { ok: true, edition, grid: todaygrid.load(store.get('today.grid'), edition) }; }
    case 'charLook': { const look = character.setLook(arg); charChanged(); return { ok: true, look, view: character.view() }; }
    case 'charIdle': { character.setIdle(arg); charChanged(); return { ok: true, view: character.view() }; }
    case 'charOpenKey': { const r = character.openKey(); if (r.ok) { toPanel('char', character.view()); toPanel('clog', clog.view(character._state())); if (r.wearable && r.fresh) charChanged();
      if (r.mega && config.get().mascot?.kind === 'char') toBuddy('mood', { mood: 'cheer', anim: 'joy', message: `MEGA RARE! ${r.name || 'Something shiny'}!` }); } return r; }
    case 'charPullCracker': { const r = character.pullCracker(); if (r.ok) { toPanel('char', character.view()); charChanged(); } return r; }
    case 'charOpenClue': { const r = character.openClue(); if (r.ok) { toPanel('char', character.view()); if (r.wearable) charChanged(); toBuddy('clue', { held: character.view().clues.held }); } return r; }
    case 'mascotPlay': if (arg === 'cape' || Object.prototype.hasOwnProperty.call(mascot.ANIMS, arg)) toBuddy('mascot-play', arg); return { ok: true };
    case 'setSkin': { const p = arg || {}, ui = {};
      for (const k of ['skin', 'skinLight', 'skinDark']) if (SKIN_IDS.includes(p[k])) ui[k] = p[k];
      for (const k of ['skinFollow', 'bubbleSkin', 'glassClear', 'glassFx']) if (typeof p[k] === 'boolean') ui[k] = p[k];
      Object.assign(ui, look.pick(p));
      config.save({ ui }); sendSkin(); return skinState(); }
    case 'saveSecrets': config.setSecrets(arg); return { ok: true, secretsSet: config.secretNames(), note: 'Saved. Restart Burrow Buddy (tray → Quit, then start it again) so the Discord bot picks up a new token.' };
    case 'action': return doAction(arg);
    case 'restart': return services.restart(arg);
    case 'approve': return media.approve(arg);
    case 'decline': return media.decline(arg?.id, arg?.reason);
    case 'research': return media.research(arg?.app, arg?.id);
    case 'serverdoc': return arg?.refresh ? serverdoc.refresh() : serverdoc.view();
    case 'hub': {
      // Clan edits: Notion always, Discord only when you press Update Discord.
      const a = arg || {};
      try {
        if (a.op === 'refresh') { await hub.tick(true); return hub.view(); }
        if (a.op === 'edit') return await hub.edit(a.section, a.data);
        if (a.op === 'todo') return await hub.todo(a.id, a.done);
        if (a.op === 'preview') return await hub.preview();
        if (a.op === 'apply') return await hub.apply();
        if (a.op === 'discard') return hub.discardPending();
        if (a.op === 'rulesScan') return await hub.rulesScan();
        if (a.op === 'rulesRepost') return await hub.rulesRepost();
        if (a.op === 'rulesPreview') return await hub.rulesPreview();
        if (a.op === 'rulesApply') return await hub.rulesApply();
        if (a.op === 'rulesDiscard') return hub.rulesDiscard();
        if (a.op === 'rulesFinished') return hub.rulesFinished();
        if (a.op === 'rulesReset') return hub.rulesReset();
        return hub.view();
      } catch (e) { return { ok: false, msg: e.message }; }
    }
    case 'banner': {
      // BOTW / SOTW banner art. Pick a picture, the app keeps a copy; "reset" goes back to the built-in one.
      const KINDS = ['botw', 'sotw', 'welcome', 'ranks', 'members'], kind = KINDS.includes(arg?.kind) ? arg.kind : 'botw', banners = { ...(config.get().clan.banners || {}) };
      if (arg?.op === 'pick') {
        const r = await dialog.showOpenDialog(panel, { title: { welcome: 'Pick the Clan welcome picture', ranks: 'Pick the Ranks picture', members: 'Pick the Members picture' }[kind] || `Pick the ${kind.toUpperCase()} banner`, properties: ['openFile'], filters: [{ name: 'Pictures', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'] }] });
        if (r.canceled || !r.filePaths[0]) return { ok: false };
        const dir = path.join(app.getPath('userData'), 'banners'); fs.mkdirSync(dir, { recursive: true });
        const dest = path.join(dir, kind + path.extname(r.filePaths[0]).toLowerCase()); fs.copyFileSync(r.filePaths[0], dest);
        banners[kind] = dest; config.save({ clan: { banners } });
      }
      if (arg?.op === 'reset') { banners[kind] = null; config.save({ clan: { banners } }); }
      if (arg?.op === 'copy') { const f = banners[kind]; if (!f) return { ok: false, msg: 'Using the built-in banner.' }; clipboard.writeImage(nativeImage.createFromPath(f)); return { ok: true }; }
      if (arg?.op === 'open') { const f = banners[kind]; if (f) shell.showItemInFolder(f); return { ok: true }; }
      const out = {};
      for (const k of KINDS) { const f = (config.get().clan.banners || {})[k]; if (f) try { const ext = path.extname(f).slice(1).replace('jpg', 'jpeg'); out[k] = `data:image/${ext};base64,${fs.readFileSync(f).toString('base64')}`; } catch {} }
      return { ok: true, banners: out };
    }
    case 'charModel': { const f = config.get().iron.characterModel || path.join(__dirname, 'assets', 'adventurer.glb'); try { return fs.readFileSync(f); } catch { return null; } }
    case 'avatar': {
      // Today avatar: X's own picture, GIF, video or .glb in place of the 3D model. The app keeps a copy.
      const ui = config.get().ui || {}, MAX = 40 * 1024 * 1024;
      const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm' };
      if (arg?.op === 'pick') {
        const r = await dialog.showOpenDialog(panel, { title: 'Pick a picture, GIF, video or 3D model', properties: ['openFile'], filters: [{ name: 'Pictures, video, 3D', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'mp4', 'webm', 'glb'] }] });
        if (r.canceled || !r.filePaths[0]) return { ok: false };
        const src = r.filePaths[0], ext = path.extname(src).toLowerCase();
        if (fs.statSync(src).size > MAX) return { ok: false, msg: 'That file is over 40 MB. Pick a smaller one.' };
        const dir = path.join(app.getPath('userData'), 'avatar'); fs.mkdirSync(dir, { recursive: true });
        for (const f of fs.readdirSync(dir)) try { fs.unlinkSync(path.join(dir, f)); } catch {}
        const dest = path.join(dir, 'avatar' + ext); fs.copyFileSync(src, dest);
        if (ext === '.glb') config.save({ ui: { avatar: null }, iron: { characterModel: dest } }); else config.save({ ui: { avatar: dest } });
      }
      if (arg?.op === 'reset') config.save({ ui: { avatar: null }, iron: { characterModel: null } });
      const f = (config.get().ui || {}).avatar, ext = f ? path.extname(f).toLowerCase() : '';
      if (f && MIME[ext]) try { return { ok: true, custom: true, kind: MIME[ext].split('/')[0], url: `data:${MIME[ext]};base64,${fs.readFileSync(f).toString('base64')}` }; } catch {}
      return { ok: true, custom: !!config.get().iron.characterModel, kind: 'model' };
    }
    case 'pet': {
      // Latest pet from RuneLite's Pets screenshots. The screenshot has no pet name, so X can type it once.
      const all = store.get('moments', []), m = all.find(x => x.kind === 'pet');
      if (!m) return { ok: true, pet: null, count: 0 };
      if (arg?.name != null) { m.petName = String(arg.name).replace(/[^\w '()-]/g, '').trim().slice(0, 40) || null; store.set('moments', all); }
      let shot = null; if (m.file) try { shot = `data:image/png;base64,${fs.readFileSync(m.file).toString('base64')}`; } catch {}
      return { ok: true, pet: { id: m.id, at: m.at, name: m.petName || null, shot }, count: all.filter(x => x.kind === 'pet').length };
    }
    case 'clanPost': return arg?.op === 'post' ? clanpost.post(arg) : clanpost.view();
    case 'needs': {
      if (arg?.adopt) needs.adopt(arg.adopt);
      if (arg?.snooze) needs.snooze(arg.snooze, arg.mins);
      if (arg?.wake) needs.wake(arg.wake);
      return needs.list(latest);
    }
    case 'phone': return arg?.op ? phone.op(arg) : phone.view();
    case 'jfMessage': return media.message(arg.id, arg.text, arg.from);
    case 'wear': setWear(arg); return { ok: true };
    case 'do': toBuddy('do', arg); if (arg === 'feed' || arg === 'pet') { careCount(); wellness.care(arg); } return { ok: true };
    case 'week': {
      if (arg?.op === 'run') return week.run(arg);
      if (arg?.op === 'winners') { const r = await week.postWinners(arg.id); if (r.crown) clipboard.writeText(r.crown); return r; }
      if (arg?.op === 'preview') return week.preview(arg);
      return week.view();
    }
    case 'modlog': return hub.logMod(arg || {});
    case 'promote': {
      const name = String(arg?.name || '').slice(0, 40), rank = ['jade', 'red topaz'].includes(arg?.rank) ? arg.rank : null; if (!name || !rank) return { ok: false, msg: 'Pick a rank.' };
      const log = await hub.logMod({ type: 'Mod action', who: name, area: ['Roles'], note: `Promoted to ${rank}`, title: `${name}: promoted to ${rank}` });
      const p = store.get('clan.promoted', {}); p[name] = { rank, at: Date.now() }; store.set('clan.promoted', p); wom.tick().catch(() => {});
      return { ok: true, logged: log.ok, msg: `${log.ok ? 'Logged in Notion.' : `Not logged in Notion (${log.msg}).`} Now change ${name}'s rank in game (Clan settings → Members) and in Discord (right-click → Roles).` };
    }
    case 'update': return arg?.op === 'check' ? updater.check({ quiet: true }) : arg?.op === 'install' ? updater.install() : updater.view();
    case 'runelite': return runelite.view();
    case 'temple': return arg?.refresh ? temple.tick() : temple.view();
    case 'moments': {
      if (arg?.share) return moments.share(arg.share, arg.note);
      if (arg?.thumb) return runelite.thumb(arg.thumb);
      return moments.list().slice(0, 60);
    }
    case 'iron': {
      if (arg.timer) return arg.stop ? iron.stopTimer(arg.timer) : iron.startTimer(arg.timer, arg.variant);
      if (arg.chore) return iron.chore(arg.kind, arg.chore, arg.done);
      if (arg.clog) return iron.clog(arg.clog);
      if (arg.edit) return iron.edit(arg.edit);
      if (arg.patch) return iron.setPatch(arg.patch);
      return iron.view();
    }
    case 'accounts': {
      if (arg?.add) return accounts.add(arg.add);
      if (arg?.edit) return accounts.edit(arg.edit);
      if (arg?.remove) return accounts.remove(arg.remove);
      if (arg?.switch) return { ok: true, view: accounts.switchTo(arg.switch) };
      if (typeof arg?.auto === 'boolean') { config.save({ accountAuto: arg.auto }); accounts.auto(); return { ok: true, view: accounts.view() }; }
      return accounts.view();
    }
    case 'account': {
      if (arg?.goals) return account.editGoals(arg.goals);
      if (arg?.updateWom) return account.updateWom();
      if (arg?.sync) return account.sync();
      if (arg?.refresh) return account.tick();
      if (arg?.who) { config.save({ owner: { rsn: String(arg.who.rsn || '').trim().slice(0, 12), accountType: ['regular', 'ironman', 'hardcore', 'ultimate'].includes(arg.who.type) ? arg.who.type : 'ironman' } }); accounts.edit({ id: accounts.activeId(), rsn: config.get().owner.rsn, type: config.get().owner.accountType }); toPanel('accounts', accounts.view()); return account.tick(); }
      return account.get();
    }
    case 'clan': {
      if (arg.reroll) return clan.reroll();
      if (arg.used) { clan.usedPick(arg.used); return { ok: true }; }
      if (arg.birthdays) return clan.setBirthdays(arg.birthdays);
      return clan.view();
    }
    case 'wardrobe': return wardrobe();
    case 'home': return home.op(arg || {}, 'Panel');
    // 0.25.0 Settings › Hub: Proof, Who can do what, Activity. Copy summary has numbers only; CSVs go to Downloads.
    case 'hubGov': {
      if (isFriend()) return { ok: false };
      const a = arg || {};
      if (a.op === 'copy') { const t = home.govView().proof.summary; clipboard.writeText(t); return { ok: true, msg: 'Copied. Numbers only, no names or addresses.' }; }
      if (a.op === 'proofCsv' || a.op === 'activityCsv') {
        try { const f = path.join(app.getPath('downloads'), `burrow-hub-${a.op === 'proofCsv' ? 'proof' : 'activity'}-${new Date().toLocaleDateString('en-CA')}.csv`);
          fs.writeFileSync(f, a.op === 'proofCsv' ? home.proof.csv(config.get().home.proofMinutes) : home.audit.csv()); shell.showItemInFolder(f); return { ok: true, msg: `Saved ${path.basename(f)} to Downloads.` }; }
        catch (e) { require('./core/errlog').record('hub csv', e); return { ok: false, msg: `Couldn't save it: ${e.message}` }; }
      }
      return home.setup({ ...a, op: ['perm', 'proofMinutes', 'proofReset', 'proofCheck'].includes(a.op) ? a.op : 'gov' });
    }
    case 'homeSetup': { if (arg?.op === 'displays') return { ok: true, list: screen.getAllDisplays().map((d, i) => ({ id: String(d.id), name: `Screen ${i + 1}${d.id === screen.getPrimaryDisplay().id ? ' (main)' : ''}`, size: `${d.size.width} × ${d.size.height}` })), current: String(hubDisplay().id), shown: !!hubWin };
      if (arg?.op === 'show') { store.set('hub.hidden', !arg.on); syncHub(); return { ok: true, shown: !!hubWin }; }
      const r = await home.setup(arg || {}); if (arg?.op === 'save') placeHub(); return r; }
    case 'ntfyTest': return notify.ntfyTest();
    case 'popover': if (arg === 'open-panel') { popover?.hide(); openPanel(); } else if (arg?.startsWith?.('tab:')) { popover?.hide(); openPanel(arg.slice(4)); } else popover?.hide(); return { ok: true };
    case 'connTest': return require('./core/conntest').test(arg);
    case 'connTestAll': return require('./core/conntest').testAll(arg);
    case 'connStatus': return require('./core/conntest').all();
    case 'diagnostics': {
      const views = {}; for (const k of ['media', 'discord', 'wom', 'temple', 'runelite', 'iron', 'account', 'hub', 'serverdoc', 'update', 'clan', 'stream', 'system', 'network']) if (latest[k] && !Array.isArray(latest[k])) views[k] = latest[k];
      const text = require('./core/diag').build({ version: app.getVersion(), electron: process.versions.electron, secretFields: SECRET_FIELDS, views });
      if (arg?.copy !== false) clipboard.writeText(text);
      return { ok: true, text, msg: 'Copied. Paste it wherever you need it. Keys and webhook links are left out.' };
    }
    case 'errs': return arg?.op === 'clear' ? require('./core/errlog').clear() : require('./core/errlog').list();
    case 'appInfo': return { version: app.getVersion(), electron: process.versions.electron, userData: app.getPath('userData'), owner: !isFriend(), backups: config.backups() };
    case 'backup': { try { return { ok: true, ...config.backup(true) }; } catch (e) { return { ok: false, msg: `Couldn't back up: ${e.message}`, ...config.backups() }; } }
    case 'bingo': {
      // Snapshot the bingo card straight from the panel (canvas can't export file:// images), save it and copy it.
      const r = arg.rect; const img = await panel.webContents.capturePage({ x: Math.floor(r.x), y: Math.floor(r.y), width: Math.ceil(r.width), height: Math.ceil(r.height) });
      clipboard.writeImage(img);
      for (const dir of [app.getPath('desktop'), app.getPath('pictures'), app.getPath('userData')]) {
        try { fs.mkdirSync(dir, { recursive: true }); const file = path.join(dir, `Burrow-bingo-${new Date().toISOString().slice(0, 10)}.png`); fs.writeFileSync(file, img.toPNG()); return { ok: true, file }; } catch {}
      }
      return { ok: true, file: null };
    }
    case 'draft': return wom.draft(arg);
    case 'addFriend': return recap.addFriend(arg);
    case 'monthly': return arg ? recap.tickMonthly(arg.i, arg.done) : recap.monthly();
    case 'recap': { const r = recap.weekly(); toPanel('recap', r); return { ...r, line: recap.recapLine(r) }; }
    case 'refresh': refreshAll(); return { ok: true };
    case 'copy': clipboard.writeText(String(arg)); return { ok: true };
    case 'openUrl': return typeof arg === 'object' && arg ? openLink(arg.url, !!arg.shift) : openLink(arg);
    case 'browser': return browser.handle(arg);
    case 'openPath': { const err = await shell.openPath(arg); return err ? { ok: false, msg: err } : { ok: true }; }
    case 'preflight': return stream.preflight();
    case 'runScript': {
      // Only the known-good helpers from the master reference. Fix-ErsatzTV-Data.cmd is retired and deliberately not allowed.
      const OK = ['Restart-Web-Access.cmd', 'Apply-Burrow-Updates.cmd', 'Restart-Burrow-Helper.cmd', 'Start-FlareSolverr.cmd', 'Fix-ErsatzTV-Startup.cmd', 'Start-Shrink.cmd', 'Setup-Discord-Stream.cmd'];
      if (!OK.includes(arg)) return { ok: false, msg: 'Not an approved helper script.' };
      const file = path.join(config.get().paths.apps, arg);
      if (!fs.existsSync(file)) return { ok: false, msg: `Can't find ${file}` };
      require('./core/util').launchDetached(file); notify.say('info', 'Helper started', arg, { category: 'health' });
      return { ok: true, msg: `Started ${arg}` };
    }
  }
}

// 0.16.0: took part in a BOTW or SOTW? Your buddy gets a clue when it ends: master for 1st, elite for the top 3, hard for taking part.
function compRewards(v) {
  for (const c of v?.competitions || []) {
    if (!c.ended || !c.me || !(c.me.gained > 0)) continue;
    const tier = c.me.rank === 1 ? 'master' : c.me.rank <= 3 ? 'elite' : 'hard';
    try { character.reward(`comp:${c.id}`, tier, `${c.me.rank <= 3 ? `placing ${['1st', '2nd', '3rd'][c.me.rank - 1]} in` : 'taking part in'} ${c.kind} (${c.title})`); } catch (e) { logErr('comp reward', e); }
  }
}
function refreshAll() { if (!isFriend()) { services.checkAll(); system.tick(); network.tick(); media.refreshWishlist(); } wom.tick(); account.tick(); }

// Burrow Buddy on your phone: owner edition only, off until turned on in Settings → Connections → Phone.
function startPhone() {
  return phone.init({
    config, store, notify, services, media, iron, account, clanpost, needs, latest, refresh: refreshAll,
    presenceOf: (u) => discord.presenceOf(u), // 0.16.0 Clan link
    openClue: async () => { const r = character.openClue(); if (r.ok) { toPanel('char', character.view()); if (r.wearable) charChanged(); toBuddy('clue', { held: character.view().clues.held }); r.names = (r.rares || []).map(id => clog.name(id)).filter(Boolean); } return r; },
    onNeeds: () => toPanel('needs', Date.now()),
    home: config.get().home ? home : null,
    // 0.25.0: each phone sees the Hub as its person (who can do what); a phone without "Server details" gets the Hub tab only
    view: (col, hubOnly) => {
      const h = config.get().home, who = col || h?.people?.[0]?.id;
      const v = phoneview.build(latest, { config, notify, clanpost, version: app.getVersion(), skin: lookSkin(), home: () => (h?.enabled ? { ...home.view(who), can: Object.fromEntries(home.perms.ACTIONS.map(x => [x.id, home.perms.cell(h, who, x.id)])) } : null) });
      return hubOnly ? phoneview.hubOnly(v) : v;
    },
    phoneDir: path.join(__dirname, 'phone'), assetsDir: path.join(__dirname, 'assets')
  }).then((s) => { if (s?.error) notify.say('warn', 'Phone app didn\'t start', s.error, { category: 'phone' }); }).catch((e) => logErr('phone', e));
}

// Before 0.16.0 the first run asked this in a box; the welcome steps ask it last now. Kept for reference.
function askMode() {
  const r = dialog.showMessageBoxSync({ type: 'question', title: 'Burrow Buddy', message: 'Hi, I\'m Burrow Buddy! Do you run The Burrow server on this PC?',
    detail: 'Pick "I run the server" to watch Jellyfin, Discord and the rest. Pick "I\'m a clanmate" for the lite edition: clan events, ironman timers and pep talks.',
    buttons: ['I run the server', 'I\'m a clanmate'], defaultId: 0, cancelId: 0 });
  config.save(r === 1 ? { mode: 'friend', owner: { rsn: '', discordName: '' } } : { mode: 'owner' });
}

// ---------- start ----------
const lock = app.requestSingleInstanceLock();
if (!lock) app.quit();
else {
  app.on('second-instance', () => { win?.show(); openPanel(); });
  app.whenReady().then(() => {
    try {
      config.init(); store.init(); readTransparency(); // 0.28.0 Glass skin
      app.setAppUserModelId('burrow.buddy.clan'); // install identity, as package.json build.appId
      createBuddy(); buildTray();
      notify.wire({ toBuddy, toPanel: (k, v) => { toPanel(k, v); if (k === 'problems') updateTrayTooltip(); }, openPanel: () => openPanel() });
      toPanel('feed', []); toPanel('problems', []);
      // 0.21.2: say so when settings or keys had to be recovered after a hard restart
      setTimeout(() => { try { const h = config.health();
        if (h.recovered.settings || h.recovered.secrets) notify.say('warn', 'Settings recovered', 'Windows shut down while I was saving, so I put back the last good copy of your settings. Check Settings in case anything from today is missing.', { category: 'health' });
        if (h.secretsBroken) notify.say('warn', 'Keys need entering again', 'I could not open your saved keys after the restart. I kept the old file (secrets.bin.unreadable) and nothing was overwritten. Re-enter them in Settings.', { category: 'health' });
      } catch {} }, 4000);
      // 0.16.0: no question box on first run. Start in the lite edition and open the welcome steps (the game first; running the server is the last step)
      if (!config.get().mode) { if (store.get('welcomed')) config.save({ mode: 'owner' }); else { config.save({ mode: 'friend', owner: { rsn: '', discordName: '' } }); store.set('welcome.firstRun', true); setTimeout(() => openPanel('welcome'), 1500); } }
      toPanel('mode', config.get().mode || 'owner');
      if (isFriend()) friend.start((s) => toPanel('services', s));
      else {
        network.start((s) => toPanel('network', s));
        services.start((s) => toPanel('services', s));
        system.start((s) => toPanel('system', s));
        media.start((s) => toPanel('media', s));
        discord.start((s) => toPanel('discord', s));
        let obsWas = null;
        stream.start((s) => {
          toPanel('stream', s);
          const obs = !!(s.preflight || []).find(x => x.id === 'obs')?.ok;
          if (obsWas === false && obs) {
            if (panel && !panel.isDestroyed() && panel.isVisible()) openPanel('stream');
            else notify.say('info', 'OBS is open', 'Going live? Your pre-flight check is ready.', { category: 'stream', actions: [{ label: 'Pre-flight', id: 'open-panel:stream' }] });
          }
          obsWas = obs;
        });
        recap.schedule();
        serverdoc.start((s) => toPanel('serverdoc', s));
        hub.start((h) => toPanel('hub', h));
        intake.start(sendIntake, () => (latest.wom?.members || []).map(m => m.name)); // 0.22.0
        mcp.start({ latest: () => latest, draft: clanDraft }, (v) => toPanel('mcp', v)); // 0.23.0 Claude
        adoption.start((v) => toPanel('adoption', v)); // 0.24.0 adoption numbers
        startPhone();
        startHome();
      }
      wom.start((s) => { toPanel('wom', s); toPanel('wardrobe', wardrobe()); compRewards(s); }, (tips) => { latest.tips = tips; toBuddy('tips', tips); });
      wellness.start((s) => toPanel('wellness', s));
      updater.start((s) => toPanel('update', s));
      require('./core/errlog').watch((l) => toPanel('errs', l)); toPanel('errs', require('./core/errlog').list());
      iron.start((s) => toPanel('iron', s));
      moments.onChange(() => toPanel('moments', moments.list().slice(0, 60)));
      runelite.start((s) => toPanel('runelite', s));
      temple.start((s) => { const n = (latest.temple?.pets?.have || []).length; toPanel('temple', s); refreshSpaces(); if ((s?.pets?.have || []).length !== n || !petList.length) refreshPets(); });
      scheduleVisitor(); setTimeout(refreshPets, 20e3);
      try { config.backup(); } catch {} setInterval(() => { try { config.backup(); } catch {} }, 6 * 3600e3);
      accounts.init({ onSwitch: switchedAccount, lastSeen: () => runelite.lastLogin() }); toPanel('accounts', accounts.view());
      accounts.auto(); setInterval(() => { try { accounts.auto(); } catch (e) { logErr('accounts', e); } }, 60e3);
      account.start((s) => { toPanel('account', s); refreshSpaces(); try { toPanel('char', character.view()); } catch {} }); // 0.21.0: quest and diary rewards follow the account
      startCharacter(); refreshSpaces();
      clan.start((s) => toPanel('clan', s));
      if (process.argv.includes('--panel')) openPanel(process.argv.includes('--tab') ? process.argv[process.argv.indexOf('--tab') + 1] : undefined);
      toPanel('monthly', recap.monthly());
      if (store.get('recap.last')) toPanel('recap', store.get('recap.last'));
      if (!store.get('welcomed')) { store.set('welcomed', true); setTimeout(() => notify.say('cheer', 'Hi, I\'m Burrow Buddy!', isFriend() ? 'Click me for pep talks, right-click me for emotes, pets and farm timers. Add your RSN in Settings so I can cheer your gains.' : 'Click me for pep talks, right-click me for emotes, pets and farm timers. Open the control panel to plug in your servers.', { actions: [{ label: 'Open panel', id: 'open-panel:settings' }] }), 4000); }
    } catch (e) { logErr('startup', e); }
  }).catch((e) => logErr('whenReady', e));
  app.on('window-all-closed', (e) => e.preventDefault());
  app.on('before-quit', () => { phone.stop().catch(() => {}); try { mcp.stop(); } catch {} store.flush(); });
}
