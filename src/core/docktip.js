// The name of the dock's icon you point at, over a page that is drawn on top of the panel (panel/dock.js sends it, with its place and
// colours). A view of its own, no larger than the name. Burrow Owner and Burrow Buddy have the same file: change both.
const path = require('path');
const { WebContentsView } = require('electron');
let host = null, view = null, ready = false, want = null;

const LOOK = ['color', 'background', 'borderColor', 'borderRadius', 'font', 'muted', 'smallFont'], text = (s) => String(s ?? '').slice(0, 200);
function clean(v) {
  if (!v || !['x', 'y', 'width', 'height'].every((k) => Number.isFinite(v[k])) || v.width < 1 || v.height < 1) return null;
  return { box: { x: Math.floor(v.x), y: Math.floor(v.y), width: Math.ceil(Math.min(v.width, 600)) + 1, height: Math.ceil(Math.min(v.height, 80)) + 1 }, words: { name: text(v.name), small: text(v.small), look: Object.fromEntries(LOOK.map((k) => [k, text(v.look?.[k])])) } };
}
function make(win) {
  host = win; ready = false; const v = view = new WebContentsView({ webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } });
  v.setBackgroundColor('#00000000'); v.setVisible(false); win.contentView.addChildView(v);
  v.webContents.on('will-navigate', (e) => e.preventDefault()); v.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  v.webContents.on('render-process-gone', () => drop(v));
  win.once('closed', () => drop(v));
  v.webContents.loadFile(path.join(__dirname, '..', 'panel', 'docktip.html')).then(() => { if (view === v) { ready = true; draw(); } }).catch(() => {});
}
function drop(v) { if (view === v) { view = host = null; ready = false; } try { if (!v.webContents.isDestroyed()) v.webContents.close(); } catch {} }
let shown = ''; // the words it holds now
async function draw() {
  if (!view || !ready) return; if (!want) return view.setVisible(false);
  const v = view, mine = want, now = JSON.stringify(mine.words); v.setBounds(mine.box);
  if (now !== shown) { v.setVisible(false); shown = now; await v.webContents.executeJavaScript(`show(${now})`).catch(() => {}); if (view !== v || shown !== now || !want) return; } // never the old name in the new place
  if (host.contentView.children.at(-1) !== v) host.contentView.addChildView(v); v.setVisible(true);
}
function handle(win, v) { want = clean(v); if (want && win && !win.isDestroyed() && host !== win) { shown = ''; make(win); } draw(); return { ok: true }; }
module.exports = { handle, clean };
