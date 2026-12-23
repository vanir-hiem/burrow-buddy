// Self-update from this public repo's GitHub releases. Read only. No token needed; a GitHub token (the encrypted
// 'githubToken' secret) only raises GitHub's rate limit. Checks on start and every 6 hours.
// Installing only happens when X presses Install: download, check the SHA-256, run the installer silently.
// The installer closes the app, replaces the files and starts it again. Settings and keys live elsewhere and stay.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app } = require('electron');
const config = require('./config');
const store = require('./store');
const notify = require('./notify');

const REPO = 'vanir-hiem/burrow-buddy';
const API = `https://api.github.com/repos/${REPO}`;
let onView = () => {};
const view = { current: null, latest: null, state: 'idle', msg: '', progress: null, checkedAt: store.get('upd.checkedAt', null) };

const cmp = (a, b) => { const x = String(a).replace(/^v/, '').split('.').map(Number), y = String(b).replace(/^v/, '').split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; };
function headers(extra = {}) { const t = config.secret('githubToken'); return { 'User-Agent': 'BurrowBuddy', 'X-GitHub-Api-Version': '2022-11-28', ...(t ? { Authorization: `Bearer ${t}` } : {}), ...extra }; }
function emit(patch) { Object.assign(view, patch); if (patch.state === 'error') { try { require('./errlog').record('Updates', patch.msg); } catch {} } onView({ ...view }); }

async function check({ quiet = false } = {}) {
  view.current = app.getVersion();
  emit({ state: 'checking', msg: 'Checking GitHub…' });
  try {
    const r = await fetch(`${API}/releases/latest`, { headers: headers({ Accept: 'application/vnd.github+json' }), signal: AbortSignal.timeout(20000) });
    if (r.status === 401 || r.status === 403) throw new Error('GitHub says the token is wrong or can\'t read this repo.');
    if (r.status === 404) throw new Error('No releases yet.');
    if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
    const rel = await r.json();
    const exe = (rel.assets || []).find(a => /^Burrow-Buddy-Clan-Setup-.*\.exe$/i.test(a.name));
    const sumAsset = (rel.assets || []).find(a => /\.sha256$/i.test(a.name));
    const bodySum = (String(rel.body || '').match(/\b[a-f0-9]{64}\b/i) || [])[0];
    const latest = { version: String(rel.tag_name || '').replace(/^v/, ''), name: rel.name, notes: String(rel.body || '').slice(0, 3000), url: rel.html_url, at: rel.published_at, asset: exe ? { id: exe.id, name: exe.name, size: exe.size } : null, sumAssetId: sumAsset?.id || null, sha256: bodySum || null };
    store.set('upd.checkedAt', Date.now());
    const newer = latest.version && cmp(latest.version, view.current) > 0;
    emit({ latest, checkedAt: Date.now(), state: newer ? (latest.asset ? 'available' : 'noasset') : 'uptodate', msg: newer ? (latest.asset ? `${latest.version} is ready.` : `${latest.version} is out but has no installer attached.`) : `You're on the newest version (${view.current}).` });
    if (newer && latest.asset && !quiet && store.get('upd.told') !== latest.version) {
      store.set('upd.told', latest.version);
      notify.say('info', `Burrow Buddy ${latest.version} is ready`, 'Open Settings › General › Updates to see what\'s new and install it. Takes about a minute.', { category: 'general', actions: [{ label: 'See update', id: 'open-panel:update' }] });
    }
  } catch (e) { emit({ state: 'error', msg: /fetch failed/i.test(e.message) ? 'Couldn\'t reach GitHub.' : e.message }); }
  return view;
}
async function download(assetId, dest) {
  const r = await fetch(`${API}/releases/assets/${assetId}`, { headers: headers({ Accept: 'application/octet-stream' }), redirect: 'follow', signal: AbortSignal.timeout(15 * 60e3) });
  if (!r.ok) throw new Error(`Download failed (${r.status})`);
  const total = +r.headers.get('content-length') || view.latest?.asset?.size || 0; let got = 0, lastPct = -1;
  const hash = crypto.createHash('sha256'); const out = fs.createWriteStream(dest);
  for await (const chunk of r.body) {
    hash.update(chunk); got += chunk.length;
    if (!out.write(chunk)) await new Promise(res => out.once('drain', res));
    const pct = total ? Math.floor(100 * got / total) : null; if (pct !== lastPct) { lastPct = pct; emit({ progress: pct }); }
  }
  await new Promise((res, rej) => out.end(err => err ? rej(err) : res()));
  return hash.digest('hex');
}
async function install() {
  const L = view.latest; if (!L?.asset || cmp(L.version, app.getVersion()) <= 0) return { ok: false, msg: 'Nothing newer to install.' };
  if (view.state === 'downloading') return { ok: false, msg: 'Already downloading.' };
  const dir = path.join(app.getPath('userData'), 'updates'); fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, L.asset.name.replace(/[^\w.-]/g, '_'));
  try {
    emit({ state: 'downloading', msg: `Downloading ${L.version}…`, progress: 0 });
    let want = L.sha256;
    if (!want && L.sumAssetId) {
      const s = await fetch(`${API}/releases/assets/${L.sumAssetId}`, { headers: headers({ Accept: 'application/octet-stream' }), signal: AbortSignal.timeout(30000) });
      want = ((await s.text()).match(/\b[a-f0-9]{64}\b/i) || [])[0];
    }
    if (!want) throw new Error('The release has no checksum, so it won\'t be installed.');
    const got = await download(L.asset.id, dest);
    if (got.toLowerCase() !== want.toLowerCase()) { try { fs.renameSync(dest, dest + '.bad'); } catch {} throw new Error('The download doesn\'t match its checksum. Not installing it.'); }
    emit({ state: 'installing', msg: `Installing ${L.version}. Burrow Buddy will be right back.`, progress: 100 });
    store.set('upd.justInstalled', { from: app.getVersion(), to: L.version, at: Date.now() }); store.flush();
    const { spawn } = require('child_process');
    const child = spawn(dest, ['/S'], { detached: true, stdio: 'ignore', windowsHide: false }); child.on('error', () => {}); child.unref();
    setTimeout(() => app.quit(), 1500); // the installer also closes the app before copying files
    return { ok: true, msg: 'Installing…' };
  } catch (e) { emit({ state: 'error', msg: e.message, progress: null }); return { ok: false, msg: e.message }; }
}
function afterStart() {
  const j = store.get('upd.justInstalled', null); if (!j) return;
  store.set('upd.justInstalled', null);
  if (cmp(app.getVersion(), j.to) >= 0) notify.say('cheer', `Updated to ${app.getVersion()}`, 'Fresh Burrow Buddy, same settings. See Settings › General › Updates for what changed.', { category: 'general' });
}
// Every installer this app downloaded stayed here. Once an update has run they are never needed again.
function tidy(dir = path.join(app.getPath('userData'), 'updates')) {
  if (['downloading', 'installing'].includes(view.state)) return;
  let names = []; try { names = fs.readdirSync(dir); } catch { return; }
  for (const f of names) if (/^(Burrow|Bidoof)-Buddy(-Clan)?-Setup-[\w.-]+\.exe(\.bad)?$/i.test(f)) try { fs.unlinkSync(path.join(dir, f)); } catch { /* still in use: next start */ }
}
let timer = null;
function start(cb) {
  onView = cb; view.current = app.getVersion(); afterStart();
  setTimeout(() => { tidy(); check().catch(() => {}); }, 30e3);
  timer = setInterval(() => check().catch(() => {}), 6 * 3600e3);
  return timer;
}
module.exports = { start, check, install, view: () => ({ ...view, current: app.getVersion() }), _cmp: cmp, _tidy: tidy };
