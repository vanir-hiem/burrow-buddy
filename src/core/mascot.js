// 0.11.0: the OSRS mascot. Finds the game cache RuneLite keeps on this PC, reads your body (Fashionscape) and
// gear (Inventory Setups) from RuneLite's settings, and builds your character with official animations on a
// background process (osrs-bake.js). Only reads RuneLite's files; never writes to them. No game files ship with the app.
const { app, utilityProcess } = require('electron');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const config = require('./config');
const store = require('./store');

// Official animation ids (names from RuneLite's AnimationID list). His moods map onto these in buddy.js.
const ANIMS = {
  idle: 808, sitDown: 10053, sit: 10061, stand: 12514, yes: 855, joy: 2109, wave: 863, cheer: 862, eat: 829,
  cry: 194, block: 424, think: 857, yawn: 2111, dance: 866, jig: 2106, spin: 2107, headbang: 2108, laugh: 861,
  shrug: 2113, flex: 8917, clap: 865
};
const EXTRAS = [['dance', 'Dance'], ['jig', 'Jig'], ['spin', 'Spin'], ['headbang', 'Headbang'], ['yawn', 'Yawn'], ['laugh', 'Laugh'],
  ['flex', 'Flex'], ['shrug', 'Shrug'], ['cheer', 'Cheer'], ['clap', 'Clap'], ['think', 'Think'], ['wave', 'Wave']];
const MOODS = [['Idle', 'idle', 'Standing (the base loop)'], ['Asleep', 'sit', 'Sits down and rests'], ['Waking up', 'stand', 'Stands up'],
  ['Clicked', 'wave', 'Wave, or Yes / Laugh'], ['Good news', 'cheer', 'Cheer and Jump for joy'], ['Something broke', 'cry', 'Block, then Cry'],
  ['Fed', 'eat', 'Eat'], ['Heads-up', 'joy', 'Jump for joy']];
const KIT_TYPES = ['HEAD', 'CAPE', 'AMULET', 'WEAPON', 'TORSO', 'SHIELD', 'ARMS', 'LEGS', 'HAIR', 'HANDS', 'BOOTS', 'JAW'];

const home = () => process.env.USERPROFILE || require('os').homedir();
const rlDir = () => config.get().paths?.runelite || path.join(home(), '.runelite');
const outFile = () => path.join(app.getPath('userData'), 'mascot', 'osrs.bbm');

// The cache RuneLite uses now (it moved into .runelite at some point; an older copy may still sit in your user folder).
function findCache() {
  const c = [path.join(rlDir(), 'jagexcache', 'oldschool', 'LIVE'), path.join(home(), 'jagexcache', 'oldschool', 'LIVE')];
  let best = null;
  for (const d of c) { try { const st = fs.statSync(path.join(d, 'main_file_cache.dat2')); if (fs.existsSync(path.join(d, 'main_file_cache.idx255')) && (!best || st.mtimeMs > best.mtime)) best = { dir: d, mtime: st.mtimeMs, size: st.size }; } catch {} }
  return best;
}
// Java .properties: key=value with \ escapes
const propsRead = new Map(); // file -> what it said and when: half a megabyte, asked for several times each time a window opens
function readProps(file) {
  const out = {};
  let text, sig; try { const st = fs.statSync(file); sig = `${st.mtimeMs} ${st.size}`; const was = propsRead.get(file); if (was?.sig === sig) return was.out; text = fs.readFileSync(file, 'utf8'); } catch { return out; }
  for (const line of text.split(/\r?\n/)) {
    if (!line || line[0] === '#' || line[0] === '!') continue;
    const m = /^((?:\\.|[^=:\\])*)[=:](.*)$/.exec(line); if (!m) continue;
    const un = s => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\(.)/g, '$1');
    out[un(m[1].trim())] = un(m[2]);
  }
  propsRead.set(file, { sig, out }); return out;
}
function propsFiles() {
  const p2 = path.join(rlDir(), 'profiles2'); let files = [];
  try { files = fs.readdirSync(p2).filter(f => f.endsWith('.properties')).map(f => path.join(p2, f)); } catch {}
  files.sort((a, b) => (path.basename(a).startsWith('default') ? -1 : 0) - (path.basename(b).startsWith('default') ? -1 : 0));
  const old = path.join(rlDir(), 'settings.properties'); if (fs.existsSync(old)) files.push(old);
  return files;
}
// Inventory Setups plugin: inventorysetups.setupsV3_<hash> = {"name":..., "eq":[{id},...14]}
function setups() {
  const seen = new Map();
  for (const f of propsFiles()) {
    const p = readProps(f);
    for (const [k, v] of Object.entries(p)) {
      if (!/^inventorysetups\.setups(V3)?_/.test(k)) continue;
      try { const d = JSON.parse(v); const name = String(d.name || '').trim(); if (!name || seen.has(name)) continue;
        const eq = Array.from({ length: 14 }, (_, i) => { const e = (d.eq || d.equipment || [])[i]; return e && e.id > 0 ? e.id : -1; });
        seen.set(name, { name, eq }); } catch {}
    }
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}
// Fashionscape saves your real body parts as a Java-serialised HashMap<KitType, Integer>.
function parseKits(b64, names = KIT_TYPES) {
  let b; try { b = Buffer.from(b64.replace(/-/g, '+').replace(/_/g, '/'), 'base64'); } catch { return null; }
  const out = {}, s = b.toString('latin1');
  const re = new RegExp('t\\x00[\\s\\S](' + names.join('|') + ')', 'g'); let m;
  while ((m = re.exec(s))) {
    let i = m.index + m[0].length, v = null;
    if (s.startsWith('sq\x00~\x00', i)) v = b.readInt32BE(i + 6);
    else if (s.startsWith('sr', i)) { const j = s.indexOf('xp', i); if (j > 0) v = b.readInt32BE(j + 2); }
    if (v != null && v >= 0 && v < 1000) out[m[1]] = v;
  }
  return Object.keys(out).length ? out : null;
}
// 0.12.1: a helmet hides your hair (and a full helm your beard), so the game saves no kit for them.
// Remember the last ones we saw; otherwise use your made character's, otherwise the game's default.
const DEF_HIDDEN = { m: { hair: 5, jaw: 10 }, f: { hair: 45 } };
function fillHidden(kits, female) {
  const mem = store.get('mascot.realKits', null) || {}, sx = female ? 'f' : 'm', seen = {}, filled = [];
  for (const k of Object.keys(DEF_HIDDEN[sx])) {
    if (kits[k] != null) { seen[k] = kits[k]; continue; }
    const made = store.get('char', null)?.look;
    const v = mem[sx]?.[k] ?? (made && !!made.female === female ? made.kits?.[k] : null) ?? DEF_HIDDEN[sx][k];
    if (v != null && v >= 0) { kits[k] = v; filled.push(k); }
  }
  if (Object.keys(seen).length && JSON.stringify({ ...mem[sx], ...seen }) !== JSON.stringify(mem[sx] || {})) store.set('mascot.realKits', { ...mem, [sx]: { ...mem[sx], ...seen } });
  Object.defineProperty(kits, '_filled', { value: filled, enumerable: false });
  return kits;
}
function body() {
  for (const f of propsFiles()) {
    const p = readProps(f);
    const k = Object.keys(p).find(x => /^fashionscape\.rsprofile\..*\.realKitIds$/.test(x)); if (!k) continue;
    const kt = parseKits(p[k]); if (!kt) continue;
    const kits = {}; const map = { HAIR: 'hair', JAW: 'jaw', TORSO: 'torso', ARMS: 'arms', HANDS: 'hands', LEGS: 'legs', BOOTS: 'boots' };
    for (const [t, n] of Object.entries(map)) if (kt[t] != null) kits[n] = kt[t];
    // 0.12.0: the colours too, when Fashionscape has them (HashMap<ColorType, Integer>)
    const ck = Object.keys(p).find(x => /^fashionscape\.rsprofile\..*\.realColorIds$/.test(x)), cc = ck ? parseKits(p[ck], ['HAIR', 'TORSO', 'LEGS', 'BOOTS', 'SKIN']) : null;
    const colors = cc ? Object.fromEntries(Object.entries(cc).map(([k, v]) => [k.toLowerCase(), v])) : null;
    const female = kits.torso >= 56;
    return { source: 'Fashionscape', female, kits: fillHidden(kits, female), colors, filled: kits._filled };
  }
  return { source: null, female: false, kits: {} };
}

// One background builder at a time; jobs wait their turn. (0.12.0: also item pictures, body kits and the character's models)
let queue = Promise.resolve(), building = null;
function run(job, ms = 120e3) {
  const go = () => new Promise((resolve) => {
    let done = false; const finish = (r) => { if (done) return; done = true; clearTimeout(t); resolve(r); };
    const child = utilityProcess.fork(path.join(__dirname, 'osrs-bake.js'), [], { serviceName: 'Burrow Buddy character builder', stdio: 'ignore' });
    const t = setTimeout(() => { try { child.kill(); } catch {} finish({ ok: false, msg: `Building took too long (over ${Math.round(ms / 60e3)} minutes).` }); }, ms);
    child.on('message', finish);
    child.on('exit', (code) => finish({ ok: false, msg: `The builder stopped (code ${code}).` }));
    child.postMessage(job);
  });
  const p = queue.then(go, go); queue = p.catch(() => {}); return p;
}
function build(opts = {}) {
  if (building) return building;
  const m = config.get().mascot || {}, cache = findCache();
  if (!cache) return Promise.resolve({ ok: false, msg: "Couldn't find the game files. Open RuneLite once and log in, then try again." });
  const want = String(opts.setup ?? m.setup ?? '').trim(), set = want ? setups().find(s => s.name === want) : null;
  const job = require('./extras').withCape({ cacheDir: cache.dir, out: outFile(), body: body(), eq: set ? set.eq : [], anims: ANIMS }); // 0.13.0: plus the cape's emote
  building = run(job).then((r) => {
    building = null;
    if (r.ok) store.set('mascot.built', { bake: 17, at: Date.now(), setup: set?.name || '', worn: r.worn, anims: Object.keys(r.anims || {}), bytes: r.bytes, ms: r.ms, log: r.log, body: job.body.source });
    return r.ok ? { ok: true, setup: set?.name || '', worn: r.worn, anims: Object.keys(r.anims), log: r.log } : { ok: false, msg: r.msg || 'Building failed.' };
  });
  return building;
}
// The built file, unpacked, for the desktop window (an ArrayBuffer crosses IPC fine).
function data(file = outFile()) {
  try { const b = zlib.inflateSync(fs.readFileSync(file)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); } catch { return null; }
}
function view() {
  const m = config.get().mascot || {}, cache = findCache(), bd = body();
  return { mascot: m, cache: cache ? { dir: cache.dir, updated: cache.mtime } : null, runelite: fs.existsSync(rlDir()),
    setups: setups().map(s => s.name), body: { source: bd.source, female: bd.female }, built: fs.existsSync(outFile()) ? store.get('mascot.built', null) : null,
    building: !!building, extras: EXTRAS, moods: MOODS };
}
module.exports = { run, view, build, data, findCache, setups, body, parseKits, readProps, ANIMS };
