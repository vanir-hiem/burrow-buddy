// 0.18.0 Spaces: the little 3D scene behind each character card (floor, sky, decorations, wandering pets).
// Two unlock tracks over one catalogue: the In game Space checks your real account, the buddy's Space checks what he's done in the app.
// Buddy kill-count and count goals are half the in-game goal (his kc builds up slower); level goals stay the same.
// Every floor, decoration and pet is read from the game files on this PC (osrs-bake.js), like the character.
const { app } = require('electron');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const mascot = require('./mascot');
const store = require('./store');
const { bossKey } = require('./account-rows');

const half = (n) => Math.max(1, Math.ceil(n / 2));
// goal builders. Each item has ig (your account) and bd (the buddy) goals: [kind, ...]
const START = { ig: ['start'], bd: ['start'] };
// kc: WOM boss name for you, collection-log page name for him
const KC = (label, wom, page, n) => ({ ig: ['kc', label, wom, n], bd: ['bkc', label, page, half(n)] });
const LV = (sk, n) => ({ ig: ['lv', sk, n], bd: ['blv', sk, n] });
const CON = (n) => LV('construction', n);
const BOTH = (ig, bd) => ({ ig, bd });

const FLOORS = [
  ['grass', 'Gielinor grass', 129, START], ['flag', 'Lumbridge flagstones', 121, START],
  ['planks', 'Wooden planks', 51, BOTH(['n', '100 quests done', 'quests', 100], ['bn', 'Total level 500', 'total', 500])],
  ['cobble', 'Cobblestones', 44, BOTH(['n', '250 clue scrolls', 'clues', 250], ['bn', 'Open 50 caskets', 'caskets', 50])],
  ['ice', 'Frozen ice', 57, KC('Wintertodt', 'Wintertodt', 'Wintertodt', 500)],
  ['snow', 'Snow', 91, KC('Royal Titans', 'The Royal Titans', 'Royal Titans', 100)],
  ['lava', 'Lava', 40, KC('Fight Caves', 'TzTok-Jad', 'The Fight Caves', 100)],
  ['magma', 'Inferno magma', 59, KC('Inferno', 'TzKal-Zuk', 'The Inferno', 1)],
  ['ocean', 'Open sea', 150, KC('Tempoross', 'Tempoross', 'Tempoross', 250)],
  ['skulls', 'Barrows crypt', 116, KC('Barrows chests', 'Barrows Chests', 'Barrows Chests', 250)],
  ['swamp', 'Swamp water', 25, KC('Zulrah', 'Zulrah', 'Zulrah', 100)],
  ['abyss', 'The Abyss', 110, KC('Abyssal Sire', 'Abyssal Sire', 'Abyssal Sire', 100)],
  ['dungeon', 'Dungeon tiles', 125, LV('slayer', 99)],
  ['crystal', 'Crystal', 53, KC('Gauntlet', 'The Gauntlet', 'The Gauntlet', 50)],
  ['sand', 'Desert sand', 38, KC('Kalphite Queen', 'Kalphite Queen', 'Kalphite Queen', 50)],
  ['sandstone', 'Sandstone', 35, KC('Tombs of Amascut', 'Tombs of Amascut', 'Tombs of Amascut', 25)],
  ['blood', 'Blood', 56, KC('Theatre of Blood', 'Theatre of Blood', 'Theatre of Blood', 1)]
].map(([id, name, tex, g]) => ({ id, kind: 'floor', name, tex, ...g }));

// 0.20.0: real places from the game's own map (the floor, its scenery, water, bridges and animals). Each is built from
// this PC's game files the first time it shows (osrs-bake.js 'place', a few seconds) and kept until the game updates.
// A place brings its own sky (night after 7 PM outside); decorations stay on the texture floors for now.
const DIA = (area, tier) => ['dia', area, tier];
const PLACES = [
  ['varlamore', 'Varlamore savanna', 'day', START],
  ['lovakengj', 'Lovakengj snowline', 'kebos', { ig: ['lv', 'mining', 60], bd: ['blv', 'mining', 30] }],
  ['jungle', 'Jungle valley', 'day', { ig: ['lv', 'woodcutting', 70], bd: ['blv', 'woodcutting', 35] }],
  ['fossil', 'Mushroom forest', 'mist', { ig: DIA('Fossil Island', 'Hard'), bd: ['bn', 'Total level 400', 'total', 400] }],
  ['lumbridge', 'Lumbridge riverside', 'day', START],
  ['falador', 'Falador park', 'day', { ig: DIA('Falador', 'Easy'), bd: ['bn', 'Total level 250', 'total', 250] }],
  ['fightcaves', 'Fight Caves', 'volcano', KC('Fight Caves', 'TzTok-Jad', 'The Fight Caves', 1)],
  ['poh', 'Your POH', 'day', { ig: START.ig, bd: ['blv', 'construction', 37] }]
].map(([id, name, sky, g]) => ({ id, kind: 'floor', place: id, name, sky, ...g }));

// skies: the game's area sky colours (RuneLite's Skybox plugin list, BSD-2) + a texture or picture from the game files
const SKIES = [
  ['day', 'Gielinor day', '#7fa6d6', '#b9d6ff', '#b9d6ff', null, START],
  ['night', 'Starry night', '#02030a', '#141a33', '#141a33', 52, BOTH(['kc', 'Lunar Chests', 'Lunar Chests', 100], ['blv', 'magic', 75])],
  ['mist', 'Morytania mist', '#2b3533', '#576f6f', '#576f6f', null, KC('Barrows chests', 'Barrows Chests', 'Barrows Chests', 100)],
  ['volcano', 'Volcanic', '#090504', '#4d020a', '#2a0505', 34, KC('Fight Caves', 'TzTok-Jad', 'The Fight Caves', 1)],
  ['wildy', 'Wilderness', '#1d0707', '#5e2423', '#5e2423', null, KC("Calvar'ion", "Calvar'ion", "Vet'ion and Calvar'ion", 100)],
  ['sea', 'Deep sea', '#0e2433', '#406e8c', '#406e8c', null, KC('Kraken', 'Kraken', 'Kraken', 500)],
  ['storm', 'Tempoross storm', '#2a2f42', '#697387', '#697387', 17, KC('Tempoross', 'Tempoross', 'Tempoross', 100)],
  ['abyss', 'Abyssal', '#120a1c', '#553d75', '#553d75', null, LV('runecraft', 99)],
  ['kebos', 'Kebos lowlands', '#24332f', '#4a706a', '#4a706a', null, KC('Hespori', 'Hespori', 'Hespori', 100)],
  ['title', 'Classic title screen', '#222222', '#555555', '#6d7470', 'title', BOTH(['n', 'Total level 2,000', 'total', 2000], ['bn', 'Total level 1,000', 'total', 1000])]
].map(([id, name, top, bot, fog, over, g]) => ({ id, kind: 'sky', name, top, bot, fog, over, anim: id === 'volcano' ? 1 : id === 'storm' ? 2 : 0, ...g }));

// decorations: the house's own objects. Trophies and capes, then the garden (Construction level to build it)
const DECOR = [
  ['hanger', 'Cape hanger', 29166, 'trophy', START],
  ['firecape', 'Mounted fire cape', 29169, 'trophy', KC('Fight Caves', 'TzTok-Jad', 'The Fight Caves', 1)],
  ['fishcape', 'Mounted fishing cape', 29196, 'trophy', LV('fishing', 99)],
  ['minecape', 'Mounted mining cape', 29208, 'trophy', LV('mining', 99)],
  ['craftcape', 'Mounted crafting cape', 29188, 'trophy', LV('crafting', 99)],
  ['rack', 'Gilded cape rack', 18769, 'trophy', BOTH(['n', '10 skills at 99', 'c99', 10], ['bn', '3 skills at 99', 'c99', 3])],
  ['qcape', 'Mounted quest cape', 29178, 'trophy', BOTH(['all', 'All quests', 'quests', 'qtotal'], ['bn', 'Open 100 caskets', 'caskets', 100])],
  ['dcape', 'Mounted diary cape', 29167, 'trophy', BOTH(['all', 'All diary tiers', 'diaries', 'dof'], ['bn', '100 hours together', 'hours', 100])],
  ['maxcape', 'Mounted max cape', 26714, 'trophy', BOTH(['all', 'Max total level', 'total', 'maxTotal'], ['bn', 'Every skill 99', 'c99', 24])],
  ['kraken', 'Kraken display', 29158, 'trophy', KC('Kraken', 'Kraken', 'Kraken', 1000), 0.8],
  ['cerb', 'Cerberus display', 29161, 'trophy', KC('Cerberus', 'Cerberus', 'Cerberus', 100), 0.8],
  ['sire', 'Abyssal Sire display', 29162, 'trophy', KC('Abyssal Sire', 'Abyssal Sire', 'Abyssal Sire', 100), 0.8],
  ['jad', 'TzHaar-Ket-Rak display', 47241, 'trophy', KC('Fight Caves', 'TzTok-Jad', 'The Fight Caves', 50)],
  ['tempo', 'Tempoross display', 47243, 'trophy', KC('Tempoross', 'Tempoross', 'Tempoross', 500), 0.8],
  ['barrows', 'Barrows portal', 37591, 'trophy', KC('Barrows chests', 'Barrows Chests', 'Barrows Chests', 500)],
  ['gauntlet', 'Gauntlet portal', 36081, 'trophy', KC('Corrupted Gauntlet', 'The Corrupted Gauntlet', 'The Gauntlet', 1), 0.8],
  ['pedestal', 'Ornate trophy pedestal', 29422, 'trophy', BOTH(['n', '500 log slots', 'clog', 500], ['bn', '100 log slots', 'clog', 100])],
  ['coins', 'Mounted coins', 29165, 'trophy', BOTH(['n', '200M total XP', 'xp', 200e6], ['bn', 'Open 25 caskets', 'caskets', 25])],
  ['brazier', 'Brazier', 11017, 'trophy', LV('firemaking', 99)],
  ['bonfire', 'Bonfire', 29300, 'trophy', KC('Wintertodt', 'Wintertodt', 'Wintertodt', 1000)],
  ['cup', 'Clan cup trophy', 7127, 'trophy', BOTH(['never', 'Win a clan competition'], ['never', 'Win a clan buddy event'])],
  // the garden and outdoor builds (build level from the Construction guide)
  ['g-rock', 'Decorative rock', 4526, 'garden', CON(5)], ['g-pond', 'Pond', 4527, 'garden', CON(10)], ['g-imp', 'Imp statue', 4528, 'garden', CON(15)],
  ['g-dungeon', 'Dungeon entrance', 4529, 'garden', CON(70)],
  ['t-dead', 'Dead tree', 4531, 'garden', CON(5)], ['t-nice', 'Nice tree', 4532, 'garden', CON(10)], ['t-oak', 'Oak tree', 4533, 'garden', CON(15)],
  ['t-willow', 'Willow tree', 4534, 'garden', CON(30)], ['t-maple', 'Maple tree', 4535, 'garden', CON(45)], ['t-yew', 'Yew tree', 4536, 'garden', CON(60)],
  ['t-magic', 'Magic tree', 4537, 'garden', CON(75)],
  ['p-fern', 'Fern', 5128, 'garden', CON(1)], ['p-leaf', 'Large-leaf plant', 5132, 'garden', CON(6)], ['p-huge', 'Huge plant', 5133, 'garden', CON(12)],
  ['f-sunflower', 'Sunflower', 5146, 'garden', CON(66)], ['f-rosemary', 'Rosemary', 5140, 'garden', CON(66)], ['f-marigold', 'Marigolds', 5147, 'garden', CON(71)],
  ['f-daffodil', 'Daffodils', 5141, 'garden', CON(71)], ['f-rose', 'Roses', 5148, 'garden', CON(76)], ['f-bluebell', 'Bluebells', 5142, 'garden', CON(76)],
  ['h-box', 'Tall box hedge', 6745, 'garden', CON(80)],
  ['fg-gazebo', 'Gazebo', 6748, 'garden', CON(65)], ['fg-small', 'Small fountain', 6749, 'garden', CON(71)], ['fg-large', 'Large fountain', 6750, 'garden', CON(75)],
  ['fg-posh', 'Posh fountain', 6751, 'garden', CON(81)],
  ['b-teak', 'Teak garden bench', 29270, 'garden', CON(66)], ['b-gnome', 'Gnome bench', 29272, 'garden', CON(77)], ['b-marble', 'Marble decorative bench', 29274, 'garden', CON(88)],
  ['b-obsidian', 'Obsidian decorative bench', 29276, 'garden', CON(98)],
  ['sg-topiary', 'Topiary bush', 29230, 'garden', CON(65)],
  ['topiary', 'Kraken topiary', 29231, 'garden', KC('Kraken', 'Kraken', 'Kraken', 100)],
  ['top-zulrah', 'Zulrah topiary', 29232, 'garden', KC('Zulrah', 'Zulrah', 'Zulrah', 100)],
  ['top-kq', 'Kalphite Queen topiary', 29233, 'garden', KC('Kalphite Queen', 'Kalphite Queen', 'Kalphite Queen', 100)],
  ['top-cerb', 'Cerberus topiary', 29234, 'garden', KC('Cerberus', 'Cerberus', 'Cerberus', 100)],
  ['top-sire', 'Abyssal Sire topiary', 29235, 'garden', KC('Abyssal Sire', 'Abyssal Sire', 'Abyssal Sire', 100)],
  ['top-skotizo', 'Skotizo topiary', 29236, 'garden', KC('Skotizo', 'Skotizo', 'Skotizo', 100)],
  ['top-vorkath', 'Vorkath topiary', 31985, 'garden', KC('Vorkath', 'Vorkath', 'Vorkath', 100)],
  ['pool-restore', 'Restoration pool', 29237, 'garden', CON(65)], ['pool-revital', 'Revitalisation pool', 29238, 'garden', CON(70)],
  ['pool-rejuv', 'Rejuvenation pool', 29239, 'garden', CON(80)], ['pool-fancy', 'Fancy rejuvenation pool', 29240, 'garden', CON(85)],
  ['pool-ornate', 'Ornate rejuvenation pool', 29241, 'garden', CON(90)],
  ['th-zen', 'Zen theme', 29247, 'garden', CON(65)], ['th-other', 'Otherworldly theme', 29253, 'garden', CON(75)],
  ['tp-spirit', 'Spirit tree', 29227, 'garden', CON(75)], ['tp-obelisk', 'Obelisk', 31554, 'garden', CON(80)], ['tp-fairy', 'Fairy ring', 29228, 'garden', CON(85)],
  ['tp-spiritfairy', 'Spiritual fairy tree', 29229, 'garden', CON(95)],
  ['fence', 'Redwood fence', 29262, 'garden', CON(75)]
].map(([id, name, obj, group, g, scale]) => ({ id, kind: 'decor', name, obj, group, scale: scale || 1, ...g }));

const ALL = [...PLACES, ...FLOORS, ...SKIES, ...DECOR], BY = new Map(ALL.map(x => [x.id, x]));
const MAX_DECOR = 5, MAX_PETS = 6;
const DEFAULT = { ig: { floor: 'lumbridge', sky: 'day', decor: ['hanger'], pets: null }, bd: { floor: 'lumbridge', sky: 'day', decor: ['hanger'], pets: null } };

// ---- the numbers the goals read. ig = your account (WOM + WikiSync + TempleOSRS); bd = the buddy's own progress
function numbers({ acct = {}, char = {}, charState = {}, clogCount = 0 } = {}) {
  const kc = {}; for (const b of acct.bosses || []) { const k = bossKey(b.name); kc[k] = Math.max(kc[k] || 0, b.kills || 0); }
  const lv = Object.fromEntries((acct.skills || []).map(x => [x.skill, x.level]));
  const q = acct.quests || {}, quests = Array.isArray(q.done) ? q.done.length : (q.done || 0);
  const ig = { kc, lv, total: acct.total || 0, xp: acct.totalXp || 0, c99: acct.count99 || 0, quests, qtotal: q.total || 0, diaries: acct.diaryDone || 0, dof: acct.diaryOf || 0,
    dia: Object.fromEntries((acct.diaries || []).map(d => [d.area, Object.fromEntries((d.tiers || []).map(t => [t.tier, !!t.done]))])),
    maxTotal: acct.maxTotal || 2376, clog: acct.clog?.count || 0, clues: (acct.clues || []).find(c => c.name === 'all')?.score || 0, ready: !!acct.ready };
  const blv = Object.fromEntries((char.skills || []).map(x => [x.skill, x.level]));
  const bd = { kc: charState.clog?.kc || {}, lv: blv, total: char.total || 0, c99: char.count99 || 0, caskets: Object.values(char.clues?.opened || {}).reduce((a, x) => a + x, 0),
    hours: Math.floor((char.played || 0) / 60), clog: clogCount };
  return { ig, bd };
}
// one goal -> { t: what it asks, have, need, ok }
function goal(g, N) {
  const [k, a, b, c] = g;
  if (k === 'start') return { t: 'Starter', have: 1, need: 1, ok: true };
  if (k === 'never') return { t: a, have: 0, need: 1, ok: false };
  if (k === 'kc') return { t: `${c.toLocaleString('en-US')} ${a} kc`, have: N.ig.kc[bossKey(b)] || 0, need: c };
  if (k === 'bkc') return { t: `${c.toLocaleString('en-US')} ${a} kc`, have: N.bd.kc[b] || 0, need: c };
  if (k === 'lv') return { t: `${a[0].toUpperCase() + a.slice(1)} ${b}`, have: N.ig.lv[a] || 1, need: b };
  if (k === 'blv') return { t: `${a[0].toUpperCase() + a.slice(1)} ${b}`, have: N.bd.lv[a] || 1, need: b };
  if (k === 'dia') { const ok = !!N.ig.dia?.[a]?.[b]; return { t: `${a} ${b.toLowerCase()} diary`, have: ok ? 1 : 0, need: 1, ok }; }
  if (k === 'n') return { t: a, have: N.ig[b] || 0, need: c };
  if (k === 'bn') return { t: a, have: N.bd[b] || 0, need: c };
  if (k === 'all') { const need = N.ig[c] || 0; return { t: a, have: N.ig[b] || 0, need: need || 1, ok: need > 0 && (N.ig[b] || 0) >= need }; }
  return { t: '?', have: 0, need: 1 };
}
function check(N) {
  const out = { ig: {}, bd: {} };
  for (const x of ALL) for (const w of ['ig', 'bd']) { const r = goal(x[w], N); if (r.ok == null) r.ok = r.have >= r.need; out[w][x.id] = r; }
  return out;
}

// ---- saved picks per Space (one per character, shown everywhere that character appears)
function picks(w) {
  const all = store.get('spaces.picks', null) || {}, p = { ...DEFAULT[w], ...(all[w] || {}) };
  return p;
}
function setPicks(w, p, unlocked) {
  const all = store.get('spaces.picks', null) || {}, cur = picks(w), ok = (id, kind) => BY.get(id)?.kind === kind && unlocked[id]?.ok;
  const n = { ...cur };
  if ('floor' in p && ok(p.floor, 'floor')) n.floor = p.floor;
  if ('sky' in p && ok(p.sky, 'sky')) n.sky = p.sky;
  if (Array.isArray(p.decor)) n.decor = [...new Set(p.decor.filter(id => ok(id, 'decor')))].slice(0, MAX_DECOR);
  if ('pets' in p) n.pets = Array.isArray(p.pets) ? p.pets.map(String).slice(0, MAX_PETS) : null;
  if ('on' in p) n.on = !!p.on;
  all[w] = n; store.set('spaces.picks', all); return n;
}

// ---- unlock moments: the first check is quiet (everything you already have just counts), later ones tell you
// ig is remembered per account (switching accounts doesn't announce that account's whole list); nothing is announced before WOM has loaded
function newly(st, rsn, igReady) {
  const fresh = [], ids = w => Object.entries(st[w]).filter(([, r]) => r.ok).map(([id]) => id);
  const one = (key, w) => { const seen = store.get(key, null), now = ids(w);
    if (seen) for (const id of now) if (!seen.includes(id)) fresh.push({ who: w, id, name: BY.get(id).name, kind: BY.get(id).kind, t: st[w][id].t });
    store.set(key, [...new Set([...(seen || []), ...now])]); };
  if (igReady) one(`spaces.seen.ig.${String(rsn || '').toLowerCase()}`, 'ig');
  one('spaces.seen.bd', 'bd');
  return fresh;
}

// ---- the art, from this PC's game files
const dir = () => path.join(app.getPath('userData'), 'mascot', 'space');
let texCache = null;
async function textures() {
  const cache = mascot.findCache(); if (!cache) return null;
  if (texCache && texCache.cache === cache.mtime) return texCache;
  const f = path.join(dir(), `textures-${Math.round(cache.mtime)}.json`);
  try { texCache = JSON.parse(fs.readFileSync(f, 'utf8')); if (texCache.cache === cache.mtime) return texCache; } catch {}
  const ids = [...new Set([...FLOORS.map(x => x.tex), ...SKIES.map(x => x.over).filter(x => typeof x === 'number')])];
  const r = await mascot.run({ mode: 'textures', cacheDir: cache.dir, ids, title: true }); if (!r.ok) return null;
  texCache = { cache: cache.mtime, textures: r.textures, title: r.title || null };
  try { fs.mkdirSync(dir(), { recursive: true }); for (const g of fs.readdirSync(dir())) if (g.startsWith('textures-')) fs.unlinkSync(path.join(dir(), g)); fs.writeFileSync(f, JSON.stringify(texCache)); } catch {}
  return texCache;
}

// ---- 0.20.0 real places: built once per game update into userData/mascot/space/places (objects shared by all places)
const PLACE_VER = 1, placeDir = () => path.join(dir(), 'places'), placeJobs = new Map();
async function place(id) {
  if (!PLACES.some(x => x.id === id)) return null;
  const cache = mascot.findCache(); if (!cache) return { error: "Couldn't find the game files. Open RuneLite once and log in." };
  const tag = `${Math.round(cache.mtime)}-${PLACE_VER}`, out = path.join(placeDir(), `${id}-${tag}.json.gz`), objDir = path.join(placeDir(), `obj-${tag}`);
  if (!fs.existsSync(out)) {
    if (!placeJobs.has(out)) placeJobs.set(out, mascot.run({ mode: 'place', place: id, cacheDir: cache.dir, out, objDir }, 600e3).finally(() => placeJobs.delete(out)));
    const r = await placeJobs.get(out); if (!r?.ok) return { error: r?.msg || 'Building the place failed.' };
    // an older game update's places and objects aren't needed any more
    try { for (const f of fs.readdirSync(placeDir())) if (!f.includes(tag)) fs.rmSync(path.join(placeDir(), f), { recursive: true, force: true }); } catch {}
  }
  let m; try { m = JSON.parse(zlib.gunzipSync(fs.readFileSync(out)).toString()); } catch { try { fs.unlinkSync(out); } catch {} return { error: 'The saved place was damaged; it will be built again.' }; }
  const keys = new Set([...(m.scenery || []), ...(m.props || [])].map(s => s.m)); if (m.fire) keys.add(m.fire);
  const models = {}; for (const k of keys) { const d = mascot.data(path.join(objDir, k + '.bbm')); if (d) models[k] = d; }
  return { map: m, models };
}

// what the panel needs to draw and edit both Spaces
function view(N, st, petsFor) {
  const strip = x => { const o = { id: x.id, kind: x.kind, name: x.name }; for (const k of ['tex', 'obj', 'group', 'scale', 'top', 'bot', 'fog', 'over', 'anim', 'place', 'sky']) if (x[k] != null) o[k] = x[k]; return o; };
  return { catalogue: ALL.map(strip), unlock: st, picks: { ig: picks('ig'), bd: picks('bd') }, pets: petsFor, max: { decor: MAX_DECOR, pets: MAX_PETS }, ready: N.ig.ready };
}

module.exports = { PLACES, place, FLOORS, SKIES, DECOR, ALL, BY, numbers, goal, check, picks, setPicks, newly, textures, view, half, MAX_DECOR, MAX_PETS };
