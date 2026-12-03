const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, shell, clipboard, dialog, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');

function logErr(label, err) {
  try { require('./core/errlog').record(label, err); } catch {}
  try { fs.appendFileSync(path.join(__dirname.includes('app.asar') ? app.getPath('userData') : path.join(__dirname, '..'), 'bidoof-error.log'), `[${new Date().toISOString()}] ${label}: ${(err && err.stack) || err}\n`); } catch {}
}
process.on('uncaughtException', (e) => logErr('uncaughtException', e));
process.on('unhandledRejection', (e) => logErr('unhandledRejection', e));

// Same settings folder whether started from start.bat or the installed app (%APPDATA%\bidoof-buddy).
app.setPath('userData', path.join(app.getPath('appData'), 'bidoof-buddy'));

const config = require('./core/config');
const store = require('./core/store');
const notify = require('./core/notify');
const recap = require('./core/recap');
const services = require('./watchers/services');
const system = require('./watchers/system');
const media = require('./watchers/media');
const discord = require('./watchers/discord');
const wom = require('./watchers/wom');
const stream = require('./watchers/stream');
const wellness = require('./watchers/wellness');
const network = require('./watchers/network');
const iron = require('./watchers/iron');
const runelite = require('./watchers/runelite');
const temple = require('./watchers/temple');
const moments = require('./core/moments');
const week = require('./watchers/week');
const updater = require('./core/update');
const clan = require('./watchers/clan');
const friend = require('./watchers/friend');
const account = require('./watchers/account');
const serverdoc = require('./watchers/serverdoc');
const hub = require('./watchers/hub');
const needs = require('./core/needs');
const phone = require('./core/phone');
const phoneview = require('./core/phoneview');
const clanpost = require('./core/clanpost');
const mascot = require('./core/mascot');
const character = require('./core/character');
const isFriend = () => config.get().mode === 'friend';

const WIN_W = 260, WIN_H = 320; // 0.9.1: was 300 x 380
let win, panel, tray;
const latest = {}; // last payload per topic, so a freshly opened panel gets everything

// ---------- windows ----------
function createBuddy() {
  const wa = screen.getPrimaryDisplay().workArea;
  let saved = store.get('window', null);
  if (saved && !store.get('windowV2')) {   // 0.9.1: window got smaller; keep his feet on the same spot
    saved = { x: saved.x + (300 - WIN_W) / 2, y: saved.y + (380 - WIN_H) };
    store.set('window', saved);
  }
  store.set('windowV2', true);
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
function openPanel(tab) {
  if (panel && !panel.isDestroyed()) { panel.show(); panel.focus(); if (tab) panel.webContents.send('panel:tab', tab); return; }
  const saved = store.get('panelBounds', null);
  const fits = saved && screen.getAllDisplays().some(d => { const a = d.workArea; return saved.x >= a.x - 40 && saved.y >= a.y - 40 && saved.x + 200 <= a.x + a.width && saved.y + 100 <= a.y + a.height; });
  panel = new BrowserWindow({
    ...(fits ? saved : { width: 1180, height: 820 }), minWidth: 860, minHeight: 560, title: 'Bidoof Buddy', backgroundColor: SKIN_BG[effectiveSkin()] || '#1c1512', autoHideMenuBar: true,
    icon: path.join(__dirname, 'assets', 'tray', 'tray32.png'),
    webPreferences: { preload: path.join(__dirname, 'panel', 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  panel.loadFile(path.join(__dirname, 'panel', 'panel.html'));
  panel.webContents.once('did-finish-load', () => { for (const [k, v] of Object.entries(latest)) panel.webContents.send('panel:data', k, v); if (tab) panel.webContents.send('panel:tab', tab); });
  let boundsTimer = null; const keep = () => { clearTimeout(boundsTimer); boundsTimer = setTimeout(() => { if (panel && !panel.isDestroyed() && !panel.isMaximized() && !panel.isMinimized()) store.set('panelBounds', panel.getBounds()); }, 600); };
  panel.on('resize', keep); panel.on('move', keep);
  panel.on('closed', () => { panel = null; });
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
  popover = new BrowserWindow({ width: 420, height: 560, show: false, frame: false, resizable: false, skipTaskbar: true, alwaysOnTop: true, backgroundColor: SKIN_BG[effectiveSkin()] || '#1c1512', title: 'Bidoof Buddy popover',
    webPreferences: { preload: path.join(__dirname, 'panel', 'preload.js'), contextIsolation: true, nodeIntegration: false } });
  popover.loadFile(path.join(__dirname, 'panel', 'panel.html'), { query: { popover: '1' } });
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
const SKIN_IDS = ['classic', 'dark', 'sunrise', 'lilac', 'dusk', 'midnight'];
function skinState() {
  const ui = config.get().ui || {}, ok = id => SKIN_IDS.includes(id);
  return { skin: ok(ui.skin) ? ui.skin : 'classic', follow: !!ui.skinFollow, lt: ok(ui.skinLight) ? ui.skinLight : 'sunrise', dk: ok(ui.skinDark) ? ui.skinDark : 'dark',
    bubble: ui.bubbleSkin !== false, dark: nativeTheme.shouldUseDarkColors };
}
function effectiveSkin(st = skinState()) { return st.follow ? (st.dark ? st.dk : st.lt) : st.skin; }
const SKIN_BG = { classic: '#1c1512', dark: '#151617', sunrise: '#fff7ec', lilac: '#fcfaff', dusk: '#3a1d3c', midnight: '#1c2a4a' }; // window colour before the page paints
function sendSkin() { const st = skinState(); toBuddy('skin', st); toPanel('skin', st); }
nativeTheme.on('updated', () => { if (skinState().follow) sendSkin(); });
// 0.11.0 mascot: the desktop window gets the settings plus a version (the build time), so it reloads after a rebuild
function mascotState() {
  const m = config.get().mascot || {}, built = mascot.view().built;
  if (m.kind === 'char') { // 0.12.0: your own character; the model follows what Discord says you're doing
    if (!charModel.file) return { ...m, kind: 'bidoof', ver: 0 };
    const cur = character.current();
    return { ...m, kind: 'char', model: charModel.key, ver: path.basename(charModel.file), activity: charModel.key.startsWith('act-') ? cur.skill : null };
  }
  return { ...m, kind: m.kind === 'osrs' && built ? 'osrs' : 'bidoof', ver: built?.at || 0 };
}
// 0.12.0 character models: build the one for what you're doing now, then tell the desktop window
const charModel = { key: null, file: null };
let charBusy = null;
async function refreshChar() {
  if (config.get().mascot?.kind !== 'char') return;
  const key = character.modelKey();
  const r = await character.model(key);
  if (!r.ok) { require('./core/errlog').record('Character', r.msg); if (!charModel.file && key !== 'idle') return refreshChar.idle(); return; }
  if (character.modelKey() !== key) return refreshChar(); // you switched activity while it was building
  charModel.key = key; charModel.file = r.file; sendMascot();
}
refreshChar.idle = async () => { const r = await character.model('idle'); if (r.ok) { charModel.key = 'idle'; charModel.file = r.file; sendMascot(); } };
function charChanged() { toPanel('char', character.view()); clearTimeout(charBusy); charBusy = setTimeout(() => refreshChar().catch(e => logErr('character', e)), 400); }
function sendMascot() { toBuddy('mascot', mascotState()); toPanel('mascot', mascot.view()); }
async function buildMascot(setup) {
  toPanel('mascot', { ...mascot.view(), building: true });
  const r = await mascot.build(setup != null ? { setup } : {});
  if (!r.ok) require('./core/errlog').record('Mascot', r.msg);
  sendMascot(); return { ...r, view: mascot.view() };
}
function sendWear() { toBuddy('wear', currentWear()); toPanel('wear', { ...config.get().wear, effective: currentWear() }); }
const HATS = [['none', 'No hat'], ['party', 'Party hat'], ['tophat', 'Top hat'], ['beanie', 'Beanie'], ['cowboy', 'Cowboy hat'], ['crown', 'Crown'], ['santa', 'Santa hat'], ['wizard', 'Wizard hat'], ['helm', 'Iron helm'], ['flower', 'Flower']];
const GLASSES = [['none', 'No glasses'], ['sunglasses', 'Sunglasses'], ['aviators', 'Aviators'], ['hearts', 'Heart shades'], ['3d', '3D glasses'], ['nerd', 'Nerd glasses']];
// Milestone hats: earned, not given. Locked ones show in the panel with what unlocks them.
const UNLOCKS = [
  ['graceful', 'Graceful hood', 'Crown 10 BOTW/SOTW champions', () => Object.keys(store.get('wom.crowned', {})).length >= 10],
  ['slayer', 'Slayer helm', 'Reach 55 Slayer (same as the real one)', () => (wom.view().player?.slayer || 0) >= 55],
  ['bluephat', 'Blue partyhat', 'Feed or pet Bidoof 100 times', () => store.get('care.count', 0) >= 100]
];
function wardrobe() {
  const got = store.get('wear.unlocked', {});
  for (const [id, label, how, test] of UNLOCKS) {
    let ok = false; try { ok = test(); } catch {}
    if (ok && !got[id]) { got[id] = Date.now(); store.set('wear.unlocked', got); notify.say('cheer', 'New hat unlocked!', `${label}: ${how.toLowerCase()}. Right-click me to wear it.`, { anim: 'celebrate', toast: true }); }
  }
  return { hats: [...HATS, ...UNLOCKS.filter(([id]) => got[id]).map(([id, l]) => [id, l])], locked: UNLOCKS.filter(([id]) => !got[id]).map(([id, l, how]) => ({ id, label: l, how })) };
}
function setWear(patch) { config.save({ wear: patch }); sendWear(); }

// ---------- actions (bubble buttons, toasts, panel) ----------
// 0.12.0: count a minute of play each minute Discord says you're in game; level-ups and clue scrolls go to the desktop
function startCharacter() {
  const slugs = () => Object.fromEntries((account.get().skills || []).map(x => [x.skill, x.level]));
  const weekGains = () => Object.fromEntries((account.get().gains?.week?.skills || []).map(x => [x.skill, x.xp]));
  const NAMES = { 1359: 'Rune axe', 6739: 'Dragon axe', 23673: 'Crystal axe', 1275: 'Rune pickaxe', 11920: 'Dragon pickaxe', 4587: 'Dragon scimitar', 4151: 'Abyssal whip' };
  character.init({
    realSkills: slugs, womGains: weekGains,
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
      if (e.type === 'clue') toBuddy('clue', { held: character.view().clues.held, tier: e.tier });
      toPanel('char', character.view());
    }
  });
  setInterval(() => { try { if (character.tick(1)) toPanel('char', character.view()); } catch (e) { logErr('character tick', e); } }, 60e3);
  refreshChar().catch(e => logErr('character', e));
}
async function doAction(id) {
  if (!id) return;
  if (id === 'open-panel') return openPanel();
  if (id.startsWith('open-panel:')) return openPanel(id.split(':')[1]);
  if (id === 'context-menu') return buddyMenu().popup({ window: win });
  if (id.startsWith('restart:')) { const r = await services.restart(id.slice(8)); notify.say(r.ok ? 'info' : 'warn', 'Restart', r.msg, { category: 'health' }); return r; }
  if (id.startsWith('approve:')) { const r = await media.approve(id.slice(8)); notify.say(r.ok ? 'cheer' : 'warn', 'Jellyseerr', r.msg, { category: 'jellyseerr' }); return r; }
  if (id.startsWith('open:')) { const svc = config.get().services.find(s => s.id === id.slice(5)); if (svc?.web) shell.openExternal(svc.web); return; }
  if (id === 'peek') return peek();
  if (id.startsWith('iron-timer:')) { const [, t, v] = id.split(':'); iron.startTimer(t, v); notify.say('info', 'Timer started', `${iron.TIMERS[t]?.name || t}: I'll tell you when it's ready.`, { category: 'iron' }); return; }
  if (id.startsWith('copy:')) { clipboard.writeText(id.slice(5)); notify.say('info', 'Copied', id.slice(5), {}); return; }
}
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
function buddyMenu() {
  const w = config.get().wear;
  return Menu.buildFromTemplate([
    { label: 'Feed a berry', click: () => { toBuddy('do', 'feed'); careCount(); wellness.care('feed'); } },
    { label: ['osrs', 'char'].includes(config.get().mascot?.kind) ? 'Pet him' : 'Pet Bidoof', click: () => { toBuddy('do', 'pet'); careCount(); wellness.care('pet'); } },
    { label: 'Say something', click: () => toBuddy('do', 'cheer') },
    { type: 'separator' },
    { label: 'Hats', submenu: wardrobe().hats.map(([id, label]) => ({ label, type: 'radio', checked: (w.hat || 'none') === id, click: () => setWear({ hat: id === 'none' ? null : id }) })) },
    { label: 'Glasses', submenu: GLASSES.map(([id, label]) => ({ label, type: 'radio', checked: (w.glasses || 'none') === id, click: () => setWear({ glasses: id === 'none' ? null : id }) })) },
    { label: 'Seasonal hats when no hat is chosen', type: 'checkbox', checked: w.seasonal, click: (i) => setWear({ seasonal: i.checked }) },
    { label: 'Farm timers', submenu: Object.entries(iron.TIMERS).map(([id, t]) => t.variants
      ? { label: t.name, submenu: Object.entries(t.variants).map(([v, m]) => ({ label: `${v} (${Math.round(m / 6) / 10} h)`, click: () => doAction(`iron-timer:${id}:${v}`) })) }
      : { label: `${t.name} (${t.mins >= 120 ? Math.round(t.mins / 6) / 10 + ' h' : t.mins + ' min'})`, click: () => doAction(`iron-timer:${id}`) }) },
    { type: 'separator' },
    { label: 'Open control panel', click: () => openPanel() },
    { label: 'Hide Bidoof', click: () => win?.hide() }
  ]);
}
function trayMenu() {
  const c = config.get();
  return Menu.buildFromTemplate([
    { label: 'Open control panel', click: () => openPanel() },
    { label: 'Check for updates', click: () => { openPanel('update'); updater.check({ quiet: true }); } },
    { label: win?.isVisible() ? 'Hide Bidoof' : 'Show Bidoof', click: () => (win.isVisible() ? win.hide() : win.show()) },
    ...(isFriend() ? [] : [{ label: 'Going live? Pre-flight check', click: () => openPanel('stream') }, { label: 'Log it (mod log)…', click: () => openPanel('modlog') }]),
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
function buildTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray', 'tray16.png')));
  tray.setToolTip('Bidoof Buddy');
  tray.on('click', () => (config.get().ui?.trayPopover === false ? openPanel() : togglePopover()));
  tray.on('right-click', () => tray.popUpContextMenu(trayMenu()));
}
function careCount() { store.set('care.count', store.get('care.count', 0) + 1); }
function updateTrayTooltip() {
  const p = notify.getProblems();
  tray?.setToolTip(p.length ? `Bidoof: ${p.length} problem${p.length > 1 ? 's' : ''} — ${p[0].title}` : 'Bidoof: all green');
}

// ---------- IPC ----------
// 0.9.1: the buddy window only takes the mouse over Bidoof or a bubble button. Windows sometimes misses the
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
ipcMain.on('buddy:drag-end', () => { if (win) { const [x, y] = win.getPosition(); store.set('window', { x, y }); } });
ipcMain.on('buddy:action', (_e, id) => doAction(id).catch(e => logErr('action', e)));
ipcMain.handle('buddy:mascot-data', async (_e, key) => {
  const st = mascotState();
  if (st.kind === 'char') { if (key && key !== charModel.key) { const r = await character.model(key); return r.ok ? mascot.data(r.file) : null; } return mascot.data(charModel.file); }
  return st.kind === 'osrs' ? mascot.data() : null;
});
// 0.12.0 clue scrolls: open one from the desktop, item pictures for the casket window
ipcMain.handle('buddy:clue-open', () => { const r = character.openClue(); if (r.ok) { toPanel('char', character.view()); if (r.wearable) charChanged(); } return r; });
ipcMain.handle('buddy:icons', async (_e, ids) => { const all = (await character.icons()) || {}; return Object.fromEntries((ids || []).filter(i => all[i]).map(i => [i, all[i]])); });
ipcMain.on('buddy:ready', () => {
  sendWear(); toBuddy('skin', skinState()); toBuddy('mascot', mascotState()); if (latest.tips) toBuddy('tips', latest.tips);
  try { const h = character.view().clues.held; if (h.length) toBuddy('clue', { held: h }); } catch {}
  const p = notify.getProblems(); // anything that broke before Bidoof finished loading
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
async function invoke(_e, ch, arg) {
  switch (ch) {
    case 'config': { const wr = wardrobe(); return { config: config.get(), secretsSet: config.secretNames(), secretFields: SECRET_FIELDS, hats: wr.hats, locked: wr.locked, glasses: GLASSES, mode: config.get().mode }; }
    case 'saveConfig': config.save(arg); sendWear(); sendSkin(); return { ok: true };
    case 'skin': return skinState();
    case 'mascot': return mascot.view();
    case 'setMascot': { const p = arg || {}, m = {};
      if (['bidoof', 'osrs', 'char'].includes(p.kind)) m.kind = p.kind;
      if (Array.isArray(p.rest)) { const r = p.rest.filter(x => ['sit', 'cup', 'doze'].includes(x)); m.rest = r.length ? r : ['sit']; }
      if (['each', '10', '30'].includes(p.restEvery)) m.restEvery = p.restEvery;
      if ([2, 5, 10].includes(+p.restAfter)) m.restAfter = +p.restAfter;
      if (typeof p.setup === 'string') m.setup = p.setup.trim().slice(0, 120);
      if (['pixel', 'smooth'].includes(p.look)) m.look = p.look;
      if (['S', 'M', 'L'].includes(p.size)) m.size = p.size;
      if (Number.isFinite(+p.face)) m.face = Math.max(-180, Math.min(180, Math.round(+p.face)));
      if (['off', '3-8', '10-20', '1-2'].includes(p.every)) m.every = p.every;
      if (Array.isArray(p.extras)) m.extras = p.extras.filter(x => Object.prototype.hasOwnProperty.call(mascot.ANIMS, x)).slice(0, 20);
      config.save({ mascot: m });
      const needBuild = (m.kind === 'osrs' && !mascot.view().built) || ('setup' in m && config.get().mascot.kind === 'osrs');
      if (needBuild) return buildMascot();
      if (m.kind === 'char') { await refreshChar(); return { ok: true, view: mascot.view() }; }
      sendMascot(); return { ok: true, view: mascot.view() }; }
    case 'buildMascot': return buildMascot();
    // 0.12.0 your character
    case 'char': return character.view();
    case 'charIcons': return (await character.icons()) || {};
    case 'charKits': { const k = await character.kits(); const b = mascot.body(); return k ? { ok: true, ...k, look: character.view().look, real: { female: b.female, kits: b.kits, colors: b.colors || {}, source: b.source, filled: b.filled || [] } } : { ok: false, msg: "Couldn't read the game files. Open RuneLite once and log in, then try again." }; }
    case 'charPreview': { const look = arg || {}, r = await character.model('preview', { body: { female: !!look.female, kits: look.kits || {}, colors: look.colors || {} }, eq: [], anims: { idle: 808, wave: 863 } });
      return r.ok ? { ok: true, data: mascot.data(r.file) } : r; }
    case 'realModelData': { // 0.12.1: In game on the Adventurer card shows your real look (built once if needed)
      if (!mascot.view().built) { const r = await buildMascot(); if (!r.ok) return null; }
      return mascot.data(); }
    case 'charModelData': { const r = await character.model('idle'); return r.ok ? mascot.data(r.file) : null; }
    case 'todayLayout': if (Array.isArray(arg)) store.set('today.layout', arg.filter(x => x && typeof x.id === 'string').slice(0, 20).map(x => ({ id: x.id.slice(0, 20), w: x.w === 2 ? 2 : 1, hidden: !!x.hidden }))); else if (arg === 'reset') store.set('today.layout', null); return store.get('today.layout', null);
    case 'charLook': { const look = character.setLook(arg); charChanged(); return { ok: true, look, view: character.view() }; }
    case 'charIdle': { character.setIdle(arg); charChanged(); return { ok: true, view: character.view() }; }
    case 'charOpenClue': { const r = character.openClue(); if (r.ok) { toPanel('char', character.view()); if (r.wearable) charChanged(); toBuddy('clue', { held: character.view().clues.held }); } return r; }
    case 'mascotPlay': if (Object.prototype.hasOwnProperty.call(mascot.ANIMS, arg)) toBuddy('mascot-play', arg); return { ok: true };
    case 'setSkin': { const p = arg || {}, ui = {};
      for (const k of ['skin', 'skinLight', 'skinDark']) if (SKIN_IDS.includes(p[k])) ui[k] = p[k];
      for (const k of ['skinFollow', 'bubbleSkin']) if (typeof p[k] === 'boolean') ui[k] = p[k];
      config.save({ ui }); sendSkin(); return skinState(); }
    case 'saveSecrets': config.setSecrets(arg); return { ok: true, secretsSet: config.secretNames(), note: 'Saved. Restart Bidoof (tray → Quit, then start.bat) so the Discord bot picks up a new token.' };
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
      // BOTW / SOTW banner art. Pick a picture, Bidoof keeps a copy; "reset" goes back to the built-in one.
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
      // Today avatar: X's own picture, GIF, video or .glb in place of the spinning 3D model. Bidoof keeps a copy.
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
      return iron.view();
    }
    case 'account': {
      if (arg?.goals) return account.editGoals(arg.goals);
      if (arg?.updateWom) return account.updateWom();
      if (arg?.refresh) return account.tick();
      if (arg?.who) { config.save({ owner: { rsn: String(arg.who.rsn || '').trim().slice(0, 12), accountType: ['regular', 'ironman', 'hardcore', 'ultimate'].includes(arg.who.type) ? arg.who.type : 'ironman' } }); return account.tick(); }
      return account.get();
    }
    case 'clan': {
      if (arg.reroll) return clan.reroll();
      if (arg.used) { clan.usedPick(arg.used); return { ok: true }; }
      if (arg.birthdays) return clan.setBirthdays(arg.birthdays);
      return clan.view();
    }
    case 'wardrobe': return wardrobe();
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
    case 'openUrl': if (/^https?:\/\//.test(arg)) shell.openExternal(arg); return { ok: true };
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

function refreshAll() { if (!isFriend()) { services.checkAll(); system.tick(); network.tick(); media.refreshWishlist(); } wom.tick(); account.tick(); }

// Bidoof on your phone: owner edition only, off until turned on in Settings → Connections → Phone.
function startPhone() {
  phone.init({
    config, store, notify, services, media, iron, account, clanpost, needs, latest, refresh: refreshAll,
    onNeeds: () => toPanel('needs', Date.now()),
    view: () => phoneview.build(latest, { config, notify, clanpost, version: app.getVersion(), skin: effectiveSkin() }),
    phoneDir: path.join(__dirname, 'phone'), assetsDir: path.join(__dirname, 'assets')
  }).then((s) => { if (s?.error) notify.say('warn', 'Phone app didn\'t start', s.error, { category: 'phone' }); }).catch((e) => logErr('phone', e));
}

// First run: owner (runs the server) or clanmate edition.
function askMode() {
  const r = dialog.showMessageBoxSync({ type: 'question', title: 'Bidoof Buddy', message: 'Hi, I\'m Bidoof! Do you run The Burrow server on this PC?',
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
      config.init(); store.init();
      app.setAppUserModelId('burrow.bidoof.buddy');
      createBuddy(); buildTray();
      notify.wire({ toBuddy, toPanel: (k, v) => { toPanel(k, v); if (k === 'problems') updateTrayTooltip(); }, openPanel: () => openPanel() });
      toPanel('feed', []); toPanel('problems', []);
      if (!config.get().mode) { if (store.get('welcomed')) config.save({ mode: 'owner' }); else askMode(); }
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
            else notify.say('info', 'OBS is open', 'Going live? Bidoof has your pre-flight check ready.', { category: 'stream', actions: [{ label: 'Pre-flight', id: 'open-panel:stream' }] });
          }
          obsWas = obs;
        });
        recap.schedule();
        serverdoc.start((s) => toPanel('serverdoc', s));
        hub.start((h) => toPanel('hub', h));
        startPhone();
      }
      wom.start((s) => { toPanel('wom', s); toPanel('wardrobe', wardrobe()); }, (tips) => { latest.tips = tips; toBuddy('tips', tips); });
      wellness.start((s) => toPanel('wellness', s));
      updater.start((s) => toPanel('update', s));
      require('./core/errlog').watch((l) => toPanel('errs', l)); toPanel('errs', require('./core/errlog').list());
      iron.start((s) => toPanel('iron', s));
      moments.onChange(() => toPanel('moments', moments.list().slice(0, 60)));
      runelite.start((s) => toPanel('runelite', s));
      temple.start((s) => toPanel('temple', s));
      try { config.backup(); } catch {} setInterval(() => { try { config.backup(); } catch {} }, 6 * 3600e3);
      account.start((s) => toPanel('account', s));
      startCharacter();
      clan.start((s) => toPanel('clan', s));
      if (process.argv.includes('--panel')) openPanel(process.argv.includes('--tab') ? process.argv[process.argv.indexOf('--tab') + 1] : undefined);
      toPanel('monthly', recap.monthly());
      if (store.get('recap.last')) toPanel('recap', store.get('recap.last'));
      if (!store.get('welcomed')) { store.set('welcomed', true); setTimeout(() => notify.say('cheer', 'Hi, I\'m Bidoof!', isFriend() ? 'Click me for pep talks, right-click for hats, snacks and farm timers. Add your RSN in Settings so I can cheer your gains.' : 'Click me for pep talks, right-click for hats and snacks. Open the control panel to plug in your servers.', { actions: [{ label: 'Open panel', id: 'open-panel:settings' }] }), 4000); }
    } catch (e) { logErr('startup', e); }
  }).catch((e) => logErr('whenReady', e));
  app.on('window-all-closed', (e) => e.preventDefault());
  app.on('before-quit', () => { phone.stop().catch(() => {}); store.flush(); });
}
