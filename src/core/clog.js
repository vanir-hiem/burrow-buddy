// 0.15.0: the in-app collection log (approved mock-up, 2026-12-03). Every slot of the real log, read from the game files
// RuneLite keeps (tabs, pages and items, so new content shows up after a game update by itself). While Discord shows you at a
// boss or raid, each average kill adds a KC and rolls that page's real drop table; clue caskets roll every Treasure Trail
// unique. Only uniques are logged. Rates: clog-rates.json, built by tools/clog/rates.py from the Collection Log Luck plugin
// (BSD-2), raids at average points (Chambers 30,000, normal Theatre, Tombs about 300 invocation). X chose real rates, no luck
// boost. Pages with no clear place yet (Slayer, minigames, Miscellaneous...) show all their slots and are earned later.
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const mascot = require('./mascot');
const RATES = require('./clog-rates.json');
// 0.21.0: Yama and The Fractured Archive (the plugin has no rates for them yet), see gear.js
const gear = require('./gear');
for (const [id, r] of Object.entries(gear.EXTRA_RATES)) if (!RATES[id]) RATES[id] = r;

// ---- the layout from the game files (cached per game update)
let L = null, loading = null;
const file = () => path.join(app.getPath('userData'), 'mascot', 'char', 'clog.json');
function layout() {
  if (L) return Promise.resolve(L);
  if (loading) return loading;
  loading = (async () => {
    const cache = mascot.findCache(); if (!cache) return null;
    try { const d = JSON.parse(fs.readFileSync(file(), 'utf8')); if (d.cache === cache.mtime && d.v === 2) return (L = index(d.data)); } catch {}
    const r = await mascot.run({ mode: 'clog', cacheDir: cache.dir }); if (!r.ok) return null;
    const data = { tabs: r.tabs, names: r.names, slots: r.slots || {}, ca: r.ca || {} };
    try { fs.mkdirSync(path.dirname(file()), { recursive: true }); fs.writeFileSync(file(), JSON.stringify({ v: 2, cache: cache.mtime, data })); } catch {}
    return (L = index(data));
  })().finally(() => { loading = null; });
  return loading;
}

// ---- which pages can be earned, and how
// a variant of a boss that Discord can't tell apart from the normal one: only the normal one rolls
const VARIANT = /_CM_|HARD|ENTRY|EXPERT|PHOSANIS|CORRUPTED|DEMONIC_BRUTUS|DEEPEST/;
// how many of a source one in-app KC is worth (a Tempoross game hands out about 5 reward permits)
const PER_KC = { REWARD_PERMITS_CLAIMED: 5 };
// average minutes per KC (the wiki's typical kill times: mass worlds for the skilling bosses, a normal team for raids)
const KTIME = {
  'Abyssal Sire': 3, 'Alchemical Hydra': 3, Amoxliatl: 1.5, Araxxor: 2.5, 'Barrows Chests': 6, Brutus: 1.5, Bryophyta: 2, 'Callisto and Artio': 2,
  Cerberus: 1.5, 'Chaos Elemental': 1.5, 'Chaos Fanatic': 1, 'Commander Zilyana': 2, 'Corporeal Beast': 6, 'Crazy Archaeologist': 1, 'Dagannoth Kings': 1.5,
  'Deranged Archaeologist': 1, 'Doom of Mokhaiotl': 6, 'Duke Sucellus': 2.5, 'The Fight Caves': 50, 'Fortis Colosseum': 30, 'The Gauntlet': 10, 'General Graardor': 2,
  'Giant Mole': 1.5, 'Grotesque Guardians': 2.5, Hespori: 2, 'The Hueycoatl': 5, 'The Inferno': 75, 'Kalphite Queen': 2.5, 'King Black Dragon': 1.5, Kraken: 1,
  "Kree'arra": 2, "K'ril Tsutsaroth": 2, 'The Leviathan': 2.5, 'The Mad Angel': 2, 'Maggot King': 2, 'Moons of Peril': 6, Nex: 5, 'The Nightmare': 5, Obor: 2,
  'Phantom Muspah': 2.5, 'Royal Titans': 2, Sarachnis: 1.5, Scorpia: 1.5, Scurrius: 1.5, 'Shellbane Gryphon': 2, Skotizo: 2, Tempoross: 5,
  'Thermonuclear Smoke Devil': 1.5, Vardorvis: 2, 'Venenatis and Spindel': 2, "Vet'ion and Calvar'ion": 2, Vorkath: 2.5, 'The Whisperer': 3, Wintertodt: 4,
  Yama: 6, Zalcano: 1.5, Zulrah: 1.5, 'Chambers of Xeric': 30, 'Theatre of Blood': 25, 'Tombs of Amascut': 30, ...gear.EXTRA_KTIME
};
// how RuneLite's Discord status names a page when it isn't simply the page's own name
const ALIAS = { 'Barrows Chests': /barrows/, 'Callisto and Artio': /callisto|artio/, 'Venenatis and Spindel': /venenatis|spindel/, "Vet'ion and Calvar'ion": /vet'?ion|calvar'?ion/,
  'Dagannoth Kings': /dagannoth (kings|rex|prime|supreme)/, 'The Fight Caves': /fight caves?|tztok-jad/, 'The Inferno': /inferno|tzkal-zuk/, 'Fortis Colosseum': /colosseum|sol heredit/,
  'The Gauntlet': /gauntlet|hunllef/, 'Moons of Peril': /moons of peril|blood moon|blue moon|eclipse moon/, 'Grotesque Guardians': /grotesque guardians|dusk|dawn/,
  'Thermonuclear Smoke Devil': /smoke devil/, 'Chambers of Xeric': /chambers of xeric|\bcox\b|great olm/, 'Theatre of Blood': /theatre of blood|\btob\b|verzik/,
  'Tombs of Amascut': /tombs of amascut|\btoa\b|wardens/, 'Royal Titans': /royal titans|eldric|branda/, 'The Hueycoatl': /hueycoatl/, 'The Nightmare': /nightmare/,
  'The Leviathan': /leviathan/, 'The Whisperer': /whisperer/, 'Doom of Mokhaiotl': /doom of mokhaiotl|mokhaiotl/ };
const SKILL_PAGE = { Wintertodt: 'firemaking', Tempoross: 'fishing', Zalcano: 'mining', Hespori: 'farming' };
// The Random Events page fills from the in-app random events (their outfit pieces)
const EVENT_PAGE = 'Random Events';

function index(d) {
  const pages = new Map(), bySource = new Map(), tabOf = new Map();
  for (const t of d.tabs) for (const p of t.pages) {
    const all = new Map();
    for (const id of p.items) for (const [s] of RATES[id] || []) if (!VARIANT.test(s)) all.set(s, (all.get(s) || 0) + 1);
    let kind = 'later';
    if (t.name === 'Clues') kind = 'clue';
    else if ((t.name === 'Bosses' || t.name === 'Raids') && all.size && KTIME[p.name]) kind = 'kc';
    else if (p.name === EVENT_PAGE) kind = 'event';
    else if (p.name === 'All Pets') kind = 'pets';
    const name = p.name.replace(/^The /, '').toLowerCase().replace(/[^a-z0-9' ]/g, '');
    const re = ALIAS[p.name] || new RegExp(`\\b${name.replace(/'/g, "'?").replace(/ /g, '\\s+')}\\b`, 'i');
    pages.set(p.name, { ...p, tab: t.name, kind, sources: [...all.keys()], kcSource: [...all.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null, re, mins: KTIME[p.name] || 0 });
    tabOf.set(p.name, t.name);
  }
  for (const [id, rows] of Object.entries(RATES)) for (const [s] of rows) { if (!bySource.has(s)) bySource.set(s, []); bySource.get(s).push(+id); }
  return { tabs: d.tabs, names: d.names, slots: d.slots, ca: d.ca || {}, pages, bySource };
}

// the page Discord says you're at (bosses and raids that roll); text = RuneLite's details and state
function match(text) {
  if (!L || !text) return null;
  const t = String(text).toLowerCase();
  for (const p of L.pages.values()) if (p.kind === 'kc' && p.re.test(t)) return p.name;
  return null;
}
const skillFor = (page) => SKILL_PAGE[page] || 'combat';

// ---- rolling
// one KC on a page: pick which of its sources this kill was (Dagannoth Kings: Rex, Prime or Supreme), roll every item on it
function rollPage(page, rng = Math.random) {
  const p = L?.pages.get(page); if (!p || !p.sources.length) return [];
  const src = p.sources[Math.floor(rng() * p.sources.length)], times = PER_KC[src] || 1, got = [];
  for (const id of p.items) for (const [s, chance, n] of RATES[id] || []) {
    if (s !== src) continue;
    let hit = false; for (let k = 0; k < n * times && !hit; k++) if (rng() < chance) hit = true;
    if (hit) { got.push(id); break; }
  }
  return got;
}
// a clue casket: every Treasure Trail unique of that tier (shared rewards too) at its own rate and number of rolls
const CLUE_SRC = { beginner: 'BEGINNER_CLUES_COMPLETED', easy: 'EASY_CLUES_COMPLETED', medium: 'MEDIUM_CLUES_COMPLETED', hard: 'HARD_CLUES_COMPLETED', elite: 'ELITE_CLUES_COMPLETED', master: 'MASTER_CLUES_COMPLETED' };
function rollClue(tier, rng = Math.random) {
  const src = CLUE_SRC[tier]; if (!src) return [];
  const ids = L?.bySource.get(src) || [...new Set(Object.entries(RATES).filter(([, r]) => r.some(x => x[0] === src)).map(([i]) => +i))];
  const got = [];
  for (const id of ids) for (const [s, chance, n] of RATES[id] || []) {
    if (s !== src) continue; let hit = false;
    for (let k = 0; k < n && !hit; k++) if (rng() < chance) hit = true;
    if (hit) got.push(id);
  }
  return got;
}
const rateOf = (id, src) => (RATES[id] || []).find(r => r[0] === src)?.[1] ?? null;

// ---- saved state lives in the character's store entry: s.clog = { items: { id: { n, at, page } }, kc: { page: n }, t: { page: minutes } }
const blank = () => ({ items: {}, kc: {}, t: {} });
function st(s) { if (!s.clog) s.clog = blank(); for (const [k, v] of Object.entries(blank())) if (!s.clog[k]) s.clog[k] = v; return s.clog; }
function add(s, id, page) { const c = st(s), was = c.items[id]?.n || 0; c.items[id] = { n: was + 1, at: Date.now(), page }; return was === 0; }
// time at a page: returns what dropped this minute ([{ id, page, fresh }])
function tick(s, page, mins, rng = Math.random) {
  const p = L?.pages.get(page); if (!p || p.kind !== 'kc') return [];
  const c = st(s), out = []; c.t[page] = (c.t[page] || 0) + mins;
  while (c.t[page] >= p.mins) {
    c.t[page] -= p.mins; c.kc[page] = (c.kc[page] || 0) + 1;
    for (const id of rollPage(page, rng)) out.push({ id, page, fresh: add(s, id, page) });
  }
  return out;
}
const name = (id) => L?.names?.[id] || null;
// the page an item sits on (a clue unique: its tier's page first, else the first page that lists it)
function pageOf(id, prefer) { if (!L) return null; const ps = [...L.pages.values()].filter(p => p.items.includes(+id)); return (ps.find(p => prefer && p.name.toLowerCase().startsWith(prefer)) || ps[0])?.name || null; }
const slot = (id) => L?.slots?.[id] ?? -1;
const isPet = (id) => !!L?.pages.get('All Pets')?.items.includes(+id);
// pets you've rolled in app (their item names; extras.js finds each one's follower)
const pets = (s) => Object.keys(st(s).items).filter(isPet).map(id => name(+id)).filter(Boolean);
// wearables you've rolled in app: [id, slot, why] for Dress him
const wearables = (s) => Object.entries(st(s).items).map(([id, v]) => [+id, slot(+id), v.page]).filter(x => x[1] >= 0 && x[1] !== 13);

// ---- the view for the panel (layout once, then what you have)
function view(s) {
  const c = st(s);
  if (!L) return { ready: false, items: c.items, kc: c.kc };
  return {
    ready: true,
    tabs: L.tabs.map(t => ({ name: t.name, pages: t.pages.map(p => { const m = L.pages.get(p.name); return { name: p.name, items: p.items, kind: m.kind, kc: c.kc[p.name] || 0, mins: m.mins, src: m.kcSource }; }) })),
    names: L.names, items: c.items, kc: c.kc,
    rates: Object.fromEntries([...new Set(L.tabs.flatMap(t => t.pages.flatMap(p => p.items)))].filter(id => RATES[id]).map(id => [id, RATES[id].filter(r => !VARIANT.test(r[0])).map(r => [r[0], r[1], r[2]])]))
  };
}
// 0.21.0: combat achievement task id -> its tier (points), from the game files
const caTiers = () => L?.ca || null;
// the pages that roll (bosses and raids), for loot keys
const kcPages = () => L ? [...L.pages.values()].filter(p => p.kind === 'kc').map(p => ({ name: p.name, items: p.items })) : [];
const pageItems = (page) => L?.pages.get(page)?.items || null;
// an item's chance per in-app KC on the page that rolls it (1 in N), and that page's minutes per KC
function rateFor(id) { const r = (RATES[id] || []).filter(x => !VARIANT.test(x[0])); if (!r.length) return null; const c = r.reduce((a, x) => Math.max(a, 1 - Math.pow(1 - x[1], x[2] * (PER_KC[x[0]] || 1))), 0); return c > 0 ? Math.round(1 / c) : null; }
const pageMins = (page) => L?.pages.get(page)?.mins || KTIME[page] || 0;
module.exports = { rateFor, pageMins, caTiers, kcPages, pageItems, layout, match, pageOf, skillFor, tick, rollPage, rollClue, add, name, slot, isPet, pets, wearables, view, rateOf, CLUE_SRC, KTIME, EVENT_PAGE, _st: st, _index: index, _layout: () => L };
