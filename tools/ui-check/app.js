// The real app for the checks, cut off from everything outside its throwaway folder (BURROW_USER_DATA, made by start.js): no network, no other
// programs, no watchers, updater, phone page, Claude server, tray icon, notifications, clipboard or start with Windows, and its windows sit off
// the screen. Whatever it tries anyway is written down in the file 'tried'.
const Module = require('module'), path = require('path'), fs = require('fs');
const electron = require('electron'), { app, BaseWindow, BrowserWindow } = electron;
const dir = process.env.BURROW_CHECK_DIR, tried = (what) => fs.appendFileSync(path.join(dir, 'tried'), what + '\n');
if (!dir || path.relative(dir, process.env.BURROW_USER_DATA || '') !== 'data') throw new Error('Start the checks with start.js');
for (const k of ['appData', 'home', 'desktop', 'pictures', 'documents', 'downloads', 'music', 'videos']) app.setPath(k, dir); app.setLoginItemSettings = () => {}; app.setAppUserModelId = () => {}; app.setAsDefaultProtocolClient = () => false;
for (const k of ['APPDATA', 'LOCALAPPDATA', 'USERPROFILE']) process.env[k] = dir; // nothing of this PC's RuneLite, game files or documents
require('os').homedir = () => dir;
electron.dialog.showMessageBox = async () => ({ response: 0 });
electron.dialog.showSaveDialog = async () => ({ canceled: true, filePaths: [] });
// a file window answers with the path in the file 'pick', or is cancelled; what it was asked is in 'picked'
electron.dialog.showOpenDialog = async (_w, o) => { fs.appendFileSync(path.join(dir, 'picked'), JSON.stringify(o) + '\n'); let f; try { f = fs.readFileSync(path.join(dir, 'pick'), 'utf8'); } catch {} return { canceled: !f, filePaths: f ? [f] : [] }; };
electron.shell.openExternal = electron.shell.openPath = async () => ''; electron.shell.showItemInFolder = () => {};
electron.clipboard.writeText = async () => {}; // only functions Electron has: one stood in for that is gone would hide a break
electron.clipboard.write = async (items) => { for (const i of items) for (const t of i.types) fs.appendFileSync(path.join(dir, 'copied'), `${t} ${(await i.getType(t)).size}\n`); };
electron.clipboard.readText = () => '';
// no connection to anything, this PC included
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND');
require('net').Socket.prototype.connect = function (...to) { const o = [].concat(...to).find((x) => x?.port || x?.path) || {}; tried(`connect ${o.host || o.path || ''}`); process.nextTick(() => this.destroy(new Error('The check has no network'))); return this; };
require('dgram').Socket.prototype.send = () => tried('udp');
const cp = require('child_process'), { EventEmitter } = require('events');
const none = (cmd, ...a) => { tried(`program ${path.basename(String(cmd))}`); const c = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter(), kill() {}, unref() {} }), e = new Error('The check starts no programs'), cb = a.at(-1); process.nextTick(() => (typeof cb === 'function' ? cb(e, '', '') : c.listenerCount('error') && c.emit('error', e))); return c; };
cp.spawn = cp.exec = cp.execFile = cp.fork = none; cp.spawnSync = cp.execFileSync = cp.execSync = (cmd) => { tried(`program ${path.basename(String(cmd))}`); return { status: 1, stdout: '', stderr: '' }; };
const nothing = new Proxy({}, { get: (_t, k) => (typeof k === 'symbol' || k === 'then' ? undefined : /^(init|start|stop|boot|refresh|ensure)$/.test(k) ? async () => ({}) : /^(list|backups|CROP_IDS)$/.test(k) ? () => [] : () => ({})) }); // stands in for every module in OFF
const OFF = /[\\/]src[\\/](watchers[\\/]\w+|core[\\/](update|mcp|clanlink|recap|intake|adoption))\.js$/;
const real = (process.env.BURROW_CHECK_REAL || '').split(','); // settings.js has the settings side of these for itself: with nothing to reach
const load = Module._load;
Module._load = function (request, parent, main) {
  if (request === 'electron') return patched;
  let file; try { file = Module._resolveFilename(request, parent, main); } catch {}
  if (file && /watchers[\\/]clan\.js$/.test(file)) return { ...load.apply(this, arguments), start() {}, tick() {} }; // it saves birthdays and works out dates, in the copy's own folder
  return file && OFF.test(file) && !real.includes(path.basename(file, '.js')) ? nothing : load.apply(this, arguments);
};
const away = (Window) => class extends Window {
  constructor(o) { super({ ...o, x: -6000, y: 100, skipTaskbar: true }); this.setPosition(-6000, 100); }
  center() {} setPosition(_x, y) { super.setPosition(-6000, y); } setBounds(b) { super.setBounds({ ...b, x: -6000 }); }
};
const Away = away(BrowserWindow), AwayBase = away(BaseWindow);
Object.defineProperty(Away, 'name', { value: 'BrowserWindow' }); // Electron finds windows by their class name
const still = (names) => class { constructor() { for (const n of names) this[n] = () => {}; } }, STAND = { BrowserWindow: Away, BaseWindow: AwayBase, Notification: still(['on', 'once', 'show', 'close']), Tray: still(['on', 'once', 'setImage', 'setToolTip', 'setContextMenu', 'popUpContextMenu', 'displayBalloon', 'destroy', 'getBounds']) };
STAND.Notification.isSupported = () => false;
const patched = new Proxy(electron, { get: (t, k) => STAND[k] || t[k] });
// a check can give the page's next answers itself: 'answer ["iron",{...},300]' answers after 300 ms, null fails, and no second value gives the real one back. What was asked of them is in the file 'answered'
const answers = {}, handle = electron.ipcMain.handle.bind(electron.ipcMain);
electron.ipcMain.handle = (name, fn) => handle(name, name !== 'panel:invoke' ? fn : async (e, ch, arg) => {
  if (!answers[ch]) return fn(e, ch, arg); const [v, ms = 0] = answers[ch]; fs.appendFileSync(path.join(dir, 'answered'), JSON.stringify([ch, arg]) + '\n'); await new Promise((r) => setTimeout(r, ms)); if (v === null) throw new Error('The check says no'); return v;
});
const cmd = path.join(dir, 'do'), panel = () => BrowserWindow.getAllWindows().find((w) => /panel\.html$/.test(w.webContents.getURL()));
// the checks ask for things a person would do outside the page: press X, open the panel again, quit
setInterval(() => {
  if (!fs.existsSync(cmd)) return; const what = fs.readFileSync(cmd, 'utf8'); if (!what) return; fs.rmSync(cmd);
  if (what === 'close') panel()?.close();
  if (what === 'open') app.emit('second-instance');
  if (what === 'windows') fs.writeFileSync(path.join(dir, 'windows.json'), JSON.stringify(BaseWindow.getAllWindows().map((w) => ({ title: w.getTitle(), x: w.getBounds().x }))));
  if (what.startsWith('answer ')) { const [ch, ...a] = JSON.parse(what.slice(7)); if (a.length) answers[ch] = a; else delete answers[ch]; }
  if (what.startsWith('data ')) panel()?.webContents.send('panel:data', ...JSON.parse(what.slice(5))); // what a watcher would have told the panel
  if (what === 'quit') app.quit();
}, 50);
require('../../src/main.js');
