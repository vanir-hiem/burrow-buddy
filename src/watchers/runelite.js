// RuneLite, read only: farm and birdhouse timers from the Time Tracking plugin, new screenshots become
// Moments (with a dance), and play sessions from RuneLite opening and closing.
// Nothing here writes to the RuneLite folder.
const fs = require('fs');
const path = require('path');
const config = require('../core/config');
const notify = require('../core/notify');
const store = require('../core/store');
const moments = require('../core/moments');
const { processes, isWin } = require('../core/util');

const dir = () => config.get().paths?.runelite || path.join(process.env.USERPROFILE || require('os').homedir(), '.runelite');
const rsn = () => config.get().owner?.rsn || '';
let onView = () => {};
const view = { ok: false, error: null, profile: null, birdhouse: null, herbs: null, session: null, lastSession: null, shotsDir: null };

// ---------- Time Tracking ----------
// Keys look like timetracking.rsprofile.<id>.<region>.<varbit>=<value>:<unix seconds>, written when the value changes.
let propsRead = { sig: null, out: null }; // asked for twice a minute, and only new after RuneLite wrote
function readProps() {
  const p = path.join(dir(), 'profiles2'); const out = {};
  const files = fs.readdirSync(p).filter(f => f.endsWith('.properties')), sig = p + files.map(f => { const s = fs.statSync(path.join(p, f)); return `${f} ${s.mtimeMs} ${s.size}`; }).join();
  if (propsRead.sig === sig) return propsRead.out;
  for (const f of files) {
    for (const line of fs.readFileSync(path.join(p, f), 'utf8').split(/\r?\n/)) {
      if (!line.startsWith('rsprofile.rsprofile.') && !line.startsWith('timetracking.rsprofile.') && !line.startsWith('slayer.rsprofile.')) continue; // nothing else is read
      const i = line.indexOf('='); if (i > 0) out[line.slice(0, i)] = line.slice(i + 1).replace(/\\:/g, ':');
    }
  }
  propsRead = { sig, out }; return out;
}
function pickProfile(props) {
  const ids = {}; for (const k of Object.keys(props)) { const m = k.match(/^rsprofile\.rsprofile\.([^.]+)\.(displayName|type)$/); if (m) (ids[m[1]] ||= {})[m[2]] = props[k]; }
  const name = rsn().toLowerCase(); const list = Object.entries(ids).map(([id, x]) => ({ id, ...x }));
  return list.find(x => x.displayName?.toLowerCase() === name && x.type === 'STANDARD') || null;
}
// 0.13.0: the RuneLite account you logged in last (its Time Tracking or Slayer values were written most recently)
function lastLogin() {
  let props; try { props = readProps(); } catch { return null; }
  const names = {}, at = {};
  for (const [k, v] of Object.entries(props)) {
    let m = k.match(/^rsprofile\.rsprofile\.([^.]+)\.displayName$/); if (m) { names[m[1]] = v; continue; }
    m = k.match(/^(?:timetracking|slayer)\.rsprofile\.([^.]+)\./); if (m) { const t = +String(v).split(':')[1] || 0; if (t > (at[m[1]] || 0)) at[m[1]] = t; }
  }
  const best = Object.entries(at).filter(([id]) => names[id]).sort((a, b) => b[1] - a[1])[0];
  return best ? names[best[0]] : null;
}
const val = (props, key) => { const v = props[key]; if (!v) return null; const [a, b] = v.split(':'); return { v: +a, t: +b * 1000 }; };
// Herb patches that share varbit 4774: Falador, Catherby, Ardougne, Port Phasmatys, Hosidius, Civitas.
const HERB_PATCHES = { 12083: 'Falador', 11062: 'Catherby', 10548: 'Ardougne', 14391: 'Morytania', 6967: 'Hosidius', 6192: 'Civitas' };
const HERBS = [['Guam', 4], ['Marrentill', 11], ['Tarromin', 18], ['Harralander', 25], ['Ranarr', 32], ['Toadflax', 39], ['Irit', 46], ['Avantoe', 53], ['Kwuarm', 60], ['Snapdragon', 67], ['Cadantine', 74], ['Lantadyme', 81], ['Dwarf weed', 88], ['Torstol', 95]];
const STAGE = 20 * 60e3;
function herbState(v) { for (const [name, b] of HERBS) if (v >= b && v <= b + 6) return { name, stage: v - b, ready: v - b >= 4 }; return null; }
function timers(props, id) {
  const pre = `timetracking.rsprofile.${id}.`;
  // Birdhouses (Fossil Island, varps 1626-1629): 0 empty, multiple of 3 seeded, else built. Full 50 minutes after seeding.
  const bh = [1626, 1627, 1628, 1629].map(n => val(props, `${pre}birdhouse.${n}`)).filter(Boolean);
  const seeded = bh.filter(b => b.v > 0 && b.v % 3 === 0);
  const birdhouse = bh.length ? { seeded: seeded.length, of: bh.length, endAt: seeded.length ? Math.max(...seeded.map(b => b.t)) + 50 * 60e3 : null } : null;
  const patches = [];
  for (const [region, where] of Object.entries(HERB_PATCHES)) {
    const p = val(props, `${pre}${region}.4774`); if (!p) continue; const s = herbState(p.v);
    patches.push({ where, herb: s?.name || null, endAt: s ? (s.ready ? p.t : p.t + (4 - s.stage) * STAGE) : null, seen: p.t });
  }
  const newest = Math.max(0, ...patches.map(p => p.seen)); const growing = patches.filter(p => p.endAt && p.seen >= newest - 2 * 3600e3); // this run only
  const herbs = patches.length ? { patches, endAt: growing.length ? Math.max(...growing.map(p => p.endAt)) : null, herb: growing[0]?.herb || null } : null;
  return { birdhouse, herbs };
}
// Slayer plugin: slayer.rsprofile.<id>.taskName / amount (left) / initialAmount / streak / points.
function slayer(props, id) {
  const g = (k) => props[`slayer.rsprofile.${id}.${k}`]; const num = (k) => (g(k) == null || g(k) === '' ? null : +g(k));
  const task = g('taskName') || null; if (!task && num('streak') == null) return null;
  return { task, left: num('amount') ?? 0, initial: num('initialAmount'), streak: num('streak'), points: num('points'), location: g('taskLocation') || null };
}
// A task counts as done when the kills left hit 0, or the streak went up (a new task was handed out in between).
function slayerDone(prev, s) {
  if (!prev || !s || !prev.task) return false;
  if (prev.left > 0 && s.left === 0 && s.task === prev.task) return true;
  return prev.left > 0 && prev.streak != null && s.streak != null && s.streak > prev.streak; // left 0 already counted it
}
function syncTimers() {
  try {
    const props = readProps(); const prof = pickProfile(props);
    if (!prof) { view.ok = false; view.error = rsn() ? `RuneLite has no main-game profile for ${rsn()} yet. Log in once with RuneLite.` : 'Add your RSN under General.'; return; }
    view.profile = prof.id; const t = timers(props, prof.id); view.birdhouse = t.birdhouse; view.herbs = t.herbs; view.ok = true; view.error = null;
    const sl = slayer(props, prof.id); const prev = store.get('rl.slayer', null);
    if (slayerDone(prev, sl)) {
      store.log('slayer', { task: prev.task, streak: sl.streak });
      notify.say('cheer', 'Slayer task done!', `${prev.initial || ''} ${prev.task} handled${sl.streak != null ? `. Streak ${sl.streak}` : ''}${sl.points != null ? `, ${sl.points} points` : ''}. Off to the master.`.trim(), { category: 'osrs', anim: 'dance' });
    }
    if (sl && JSON.stringify(sl) !== JSON.stringify(prev)) store.set('rl.slayer', sl);
    view.slayer = sl;
    const iron = require('./iron');
    if (t.birdhouse?.endAt && t.birdhouse.seeded === t.birdhouse.of) iron.syncTimer('birdhouse', t.birdhouse.endAt, 'RuneLite');
    if (t.herbs?.endAt) iron.syncTimer('herbs', t.herbs.endAt, 'RuneLite', t.herbs.herb);
  } catch (e) { view.ok = false; view.error = e.code === 'ENOENT' ? `Can't find RuneLite's settings in ${dir()}` : e.message; }
}

// ---------- Screenshots → Moments ----------
// RuneLite names them "<Folder>/<What>(<n>) 2026-11-29_20-37-40.png".
function parseShot(folder, file) {
  const base = file.replace(/\s\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.png$/i, ''); const n = (base.match(/\((\d+)\)$/) || [])[1]; const inner = (base.match(/\(([^)]+)\)$/) || [])[1];
  const name = base.replace(/\s*\([^)]*\)$/, '');
  switch (folder) {
    case 'Levels': return { kind: 'level', title: `${name} level ${n}`, party: true, big: +n === 99, skill: name.toLowerCase(), level: +n };
    case 'Collection Log': return { kind: 'clog', title: `New collection log slot: ${inner || name}`, item: inner || name, party: true, big: true };
    case 'Pets': return { kind: 'pet', title: 'PET!', party: true, big: true };
    case 'Combat Achievements': return { kind: 'ca', title: `Combat task: ${inner || name}`, party: true };
    case 'Quests': return { kind: 'quest', title: `Quest complete: ${inner || name}`, party: true };
    case 'Boss Kills': { const k = +n; const milestone = k === 1 || k % 50 === 0; return { kind: 'boss', title: `${name} kill #${k}`, party: milestone, quiet: !milestone }; }
    case 'Clue Scroll Rewards': return { kind: 'clue', title: `${name} clue #${n}`, party: +n % 25 === 0, quiet: +n % 25 !== 0 };
    case 'Valuable Drops': case 'Untradeable Drops': return { kind: 'drop', title: name.replace(/^(Valuable|Untradeable) drop\s*/i, 'Drop: '), party: true };
    case 'Deaths': return { kind: 'death', title: 'Died', quiet: true };
    default: return null; // chest loot, kingdom and the rest are kept out of Moments
  }
}
const PARTY = {
  level: (m) => m.big ? `${m.title}!!! 99! Cape time! I'm doing the dance of my people.` : `${m.title}! *happy wiggle*`,
  clog: (m) => `${m.item}! Purple loot dance! No GE, no trades, all you.`,
  pet: () => 'A PET!!! I\'m losing my mind. Screenshot it, frame it, tell the clan.',
  ca: (m) => `${m.title}. Tasks don't do themselves. Nice.`,
  quest: (m) => `${m.title}. Quest cape inches closer.`,
  boss: (m) => `${m.title}. Milestone kill!`,
  clue: (m) => `${m.title}. Casket enjoyer.`,
  drop: (m) => `${m.title}! Drop party!`
};
let watcher = null, startedAt = 0;
const seenShots = new Set();
function onShot(full) {
  if (seenShots.has(full)) return; seenShots.add(full);
  let st; try { st = fs.statSync(full); } catch { return; }
  if (st.mtimeMs < startedAt) return; // only shots taken while the app runs
  const rel = path.relative(view.shotsDir, full).split(path.sep); if (rel.length < 2) return;
  const m = parseShot(rel[0], rel[rel.length - 1]); if (!m) return;
  const saved = moments.add({ ...m, at: st.mtimeMs, file: full, source: 'screenshot' });
  if (!saved) return;
  if (session.cur) session.cur.moments = (session.cur.moments || 0) + (m.quiet ? 0 : 1);
  if (m.kind === 'clog') { tickClogGoal(m.item); setTimeout(() => require('./temple').tick().catch(() => {}), 10 * 60e3); }
  if (m.party) notify.say('cheer', m.kind === 'level' ? 'Level up!' : m.kind === 'clog' ? 'COLLECTION LOG!' : m.kind === 'pet' ? 'PET!' : 'Nice!', PARTY[m.kind]?.(m) || m.title,
    { anim: 'celebrate', toast: true, force: m.big, category: 'iron', actions: [{ label: 'Moments', id: 'open-panel:ironman' }] });
  onView(view);
}
function tickClogGoal(item) {
  const goals = config.get().iron.clogGoals || []; const i = goals.findIndex(g => !g.got && g.name.toLowerCase() === String(item).toLowerCase());
  if (i >= 0) require('./iron').clog({ got: i });
}
function watchShots() {
  const d = path.join(dir(), 'screenshots', rsn()); view.shotsDir = d;
  if (watcher) { try { watcher.close(); } catch {} watcher = null; }
  if (!rsn() || !fs.existsSync(d)) return;
  try { watcher = fs.watch(d, { recursive: true }, (ev, f) => { if (f && /\.png$/i.test(f)) setTimeout(() => onShot(path.join(d, f)), 1500); }); } catch (e) { view.error = `Can't watch screenshots: ${e.message}`; }
}

// ---------- Sessions ----------
const session = { cur: store.get('rl.session', null) };
async function checkSession() {
  if (!isWin && !process.env.BURROW_FAKE_RL) return;
  const running = process.env.BURROW_FAKE_RL ? process.env.BURROW_FAKE_RL === '1' : (await processes()).has('runelite.exe');
  const acct = () => { try { const v = require('./account').get(); return v?.ready ? v.skills.reduce((s, x) => s + (x.xp || 0), 0) : null; } catch { return null; } };
  if (running && !session.cur) { session.cur = { start: Date.now(), xp: acct(), moments: 0 }; store.set('rl.session', session.cur); }
  if (!running && session.cur) {
    const s = session.cur; session.cur = null; store.set('rl.session', null);
    const mins = Math.round((Date.now() - s.start) / 60e3);
    if (mins < 5) return; // a quick peek isn't a session
    let xp = null; try { await require('./account').updateWom().catch(() => {}); await require('./account').tick(); const now = acct(); if (now != null && s.xp != null) xp = Math.max(0, now - s.xp); } catch {}
    const got = moments.list().filter(m => m.at >= s.start && !m.quiet);
    const done = { start: s.start, end: Date.now(), mins, xp, levels: got.filter(m => m.kind === 'level').length, clogs: got.filter(m => m.kind === 'clog').length, moments: got.length };
    const list = store.get('rl.sessions', []); list.push(done); store.set('rl.sessions', list.slice(-60));
    const bits = [done.xp ? `${done.xp >= 1e6 ? (done.xp / 1e6).toFixed(2) + 'M' : Math.round(done.xp / 1e3) + 'k'} XP` : null, done.levels ? `${done.levels} level${done.levels > 1 ? 's' : ''}` : null, done.clogs ? `${done.clogs} clog slot${done.clogs > 1 ? 's' : ''}` : null].filter(Boolean);
    notify.say('info', 'Session wrapped', `${fmtMins(mins)} on ${config.get().owner?.rsn || 'your account'}${bits.length ? `: ${bits.join(', ')}` : ''}. Drink some water.`, { category: 'iron' });
  }
  view.session = session.cur; view.lastSession = store.get('rl.sessions', []).slice(-1)[0] || null;
}
function fmtMins(m) { return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; }
function sessionsView() {
  const list = store.get('rl.sessions', []); const week = list.filter(s => s.end > Date.now() - 7 * 864e5);
  return { recent: list.slice(-8).reverse(), weekMins: week.reduce((a, s) => a + s.mins, 0), weekXp: week.reduce((a, s) => a + (s.xp || 0), 0), weekCount: week.length };
}

async function tick() { if (path.join(dir(), 'screenshots', rsn()) !== view.shotsDir || (!watcher && rsn())) watchShots(); syncTimers(); await checkSession().catch(() => {}); view.sessions = sessionsView(); view.moments = moments.list().slice(0, 30); onView(view); }
function start(cb) {
  onView = cb; startedAt = Date.now(); watchShots(); tick();
  return setInterval(tick, 60e3);
}
// Small preview for the panel, read from the screenshot on disk.
function thumb(file, width = 220) {
  try {
    const d = path.resolve(dir(), 'screenshots'); const f = path.resolve(file);
    if (!f.startsWith(d + path.sep)) return null; // only RuneLite screenshots
    const { nativeImage } = require('electron'); const img = nativeImage.createFromPath(f); if (img.isEmpty()) return null;
    return img.resize({ width }).toDataURL();
  } catch { return null; }
}
module.exports = { lastLogin, start, tick, view: () => view, thumb, _parseShot: parseShot, _timers: timers, _herbState: herbState, _slayer: slayer, _slayerDone: slayerDone, _pickProfile: pickProfile, _onShot: onShot, _dir: dir };
