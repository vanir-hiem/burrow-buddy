// 0.12.0: your own OSRS character. Levels, gear and clue scrolls are earned from the time Discord sees you
// playing (RuneLite's Discord plugin puts "Training: Woodcutting" or the boss you're fighting in your status).
// Each skill's 99 takes 10% of a typical player's hours for it; levels inside a skill follow the game's pace.
// Gear unlocks at the item's real level requirement, and your real (hiscores) level must be there too.
// 0.12.1: skilling outfits unlock by time spent in their area instead (see OUTFITS).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app } = require('electron');
const config = require('./config');
const store = require('./store');
const mascot = require('./mascot');

// ---- levels
const XP = [0]; for (let l = 1, p = 0; l < 99; l++) { p += Math.floor(l + 300 * Math.pow(2, l / 7)); XP.push(Math.floor(p / 4)); }
// share of the time to 99 needed for each level: the game's XP per level, slowed by level (better methods later)
const TF = (() => { const t = [0]; for (let l = 1; l < 99; l++) t.push(t[l - 1] + (XP[l] - XP[l - 1]) / (l * l)); return t.map(v => v / t[98]); })();
// typical hours for a real 99 (first guesses from common rates; In app 99 = a tenth of this)
const REAL = { attack: 110, strength: 130, defence: 110, ranged: 90, magic: 70, hitpoints: 100, prayer: 60, runecraft: 400, construction: 50, agility: 250,
  herblore: 70, thieving: 140, crafting: 90, fletching: 40, slayer: 450, hunter: 160, mining: 220, smithing: 80, fishing: 200, cooking: 40,
  firemaking: 40, woodcutting: 180, farming: 120, sailing: 150 };
const SKILLS = Object.keys(REAL);
const COMBAT = ['attack', 'strength', 'defence', 'ranged', 'magic'];
const levelOf = (skill, mins) => { const need = REAL[skill] / 10 * 60, f = (mins || 0) / need; let L = 1; while (L < 99 && TF[L] <= f) L++; return L; };
const minsFor = (skill, L) => REAL[skill] / 10 * 60 * TF[Math.max(0, Math.min(98, L - 1))];

// ---- gear: [item id, level needed, slot]. Slots: 0 head 1 cape 2 neck 3 weapon 4 body 5 shield 7 legs 9 hands 10 feet 12 ring
const T = (ids, req) => ids.map(([id, slot]) => [id, req, slot]);
const GEAR = {
  woodcutting: [[1351, 1, 3], [1349, 1, 3], [1353, 6, 3], [1361, 11, 3], [1355, 21, 3], [1357, 31, 3], [1359, 41, 3], [6739, 61, 3], [23673, 71, 3]],
  mining: [[1265, 1, 3], [1267, 1, 3], [1269, 6, 3], [12297, 11, 3], [1273, 21, 3], [1271, 31, 3], [1275, 41, 3], [11920, 61, 3]],
  fishing: [[303, 1, 3], [311, 35, 3], [21028, 61, 3]],
  cooking: [[1949, 1, 0], [775, 1, 9]],
  attack: [[1321, 1, 3], [1323, 1, 3], [1325, 5, 3], [1327, 10, 3], [1329, 20, 3], [1331, 30, 3], [1333, 40, 3], [4587, 60, 3], [4151, 70, 3]],
  defence: [...T([[1155, 0], [1117, 4], [1075, 7], [1189, 5]], 1), ...T([[1153, 0], [1115, 4], [1067, 7], [1191, 5]], 1), ...T([[1157, 0], [1119, 4], [1069, 7], [1193, 5]], 5),
    ...T([[1165, 0], [1125, 4], [1077, 7], [1195, 5]], 10), ...T([[1159, 0], [1121, 4], [1071, 7], [1197, 5]], 20), ...T([[1161, 0], [1123, 4], [1073, 7], [1199, 5]], 30),
    ...T([[1163, 0], [1127, 4], [1079, 7], [1201, 5], [4131, 10]], 40), ...T([[1149, 0], [4087, 7], [1187, 5], [11840, 10]], 60)],
  strength: [[1725, 1, 2]],
  ranged: [[841, 1, 3], [843, 5, 3], [849, 20, 3], [853, 30, 3], [857, 40, 3], ...T([[1135, 4], [1099, 7], [1065, 9]], 40), [861, 50, 3], ...T([[2499, 4], [2493, 7], [2487, 9]], 50),
    ...T([[2501, 4], [2495, 7], [2489, 9]], 60), ...T([[2503, 4], [2497, 7], [2491, 9]], 70)],
  magic: [[1381, 1, 3], [1731, 1, 2], ...T([[4089, 0], [4091, 4], [4093, 7]], 40), [4675, 50, 3]],
  prayer: [[1718, 1, 2]],
  slayer: [[11864, 55, 0]],
  thieving: [], agility: [], herblore: [], crafting: [], fletching: [], smithing: [], firemaking: [], runecraft: [], farming: [], hunter: [], construction: [], hitpoints: [], sailing: []
};
// 0.12.1: skilling outfits aren't handed out by level. Each unlocks after time training its skill in the place the
// game gives it out, as RuneLite's Discord status shows it (the place names are the plugin's own). Minigames where
// the status doesn't say "Training" count on the place alone.
const OUTFITS = [
  { key: 'pyromancer', name: 'Pyromancer outfit', skill: 'firemaking', where: 'Firemaking at Wintertodt', place: /wintertodt/i, hours: 3, items: [[20708, 0], [20704, 4], [20706, 7], [20710, 10]] },
  { key: 'prospector', name: 'Prospector kit', skill: 'mining', where: 'Mining at the Motherlode Mine', place: /motherlode/i, hours: 3, items: [[12013, 0], [12014, 4], [12015, 7], [12016, 10]] },
  { key: 'graceful', name: 'Graceful outfit', skill: 'agility', where: 'Agility on the rooftop courses', place: /draynor|al kharid|varrock|canifis|falador|seers|pollnivneach|rellekka|ardougne/i, hours: 4, items: [[11850, 0], [11852, 1], [11854, 4], [11856, 7], [11858, 9], [11860, 10]] },
  { key: 'angler', name: 'Angler outfit', skill: 'fishing', where: 'Fishing at Fishing Trawler', place: /fishing trawler/i, hours: 3, items: [[13258, 0], [13259, 4], [13260, 7], [13261, 10]] },
  { key: 'lumberjack', name: 'Lumberjack outfit', skill: 'woodcutting', where: 'Woodcutting in Morytania or Temple Trekking', place: /morytania|temple trekking|canifis|mort myre|port phasmatys|darkmeyer|slepe|burgh de rott/i, hours: 3, items: [[10941, 0], [10939, 4], [10940, 7], [10933, 10]] },
  { key: 'farmer', name: "Farmer's outfit", skill: 'farming', where: 'Farming at the Tithe Farm', place: /tithe farm/i, hours: 3, items: [[13646, 0], [13642, 4], [13640, 7], [13644, 10]] },
  { key: 'rogue', name: 'Rogue equipment', skill: 'thieving', where: "Thieving in the Rogues' Den", place: /rogues'? den/i, hours: 2, items: [[5554, 0], [5553, 4], [5555, 7], [5556, 9], [5557, 10]] }
];
const outfitDone = (o, s) => (s.area[o.key] || 0) >= o.hours * 60;
// the starter look before anything is unlocked
const STARTER = [[1019, 0, 1, 'Starter'], [1059, 0, 9, 'Starter']];

// ---- animations while training (official ids). Tools pick their own swing.
const TOOL_ANIM = { 1351: 879, 1349: 877, 1353: 875, 1361: 873, 1355: 871, 1357: 869, 1359: 867, 6739: 2846, 23673: 8324,
  1265: 625, 1267: 626, 1269: 627, 12297: 3873, 1273: 629, 1271: 628, 1275: 624, 11920: 7139,
  303: 621, 311: 618, 21028: 7401, 4151: 1658, 1381: 711, 4675: 711 };
const SKILL_ANIM = { cooking: 896, smithing: 898, fletching: 1248, firemaking: 733, herblore: 363, crafting: 885, thieving: 881, runecraft: 791, prayer: 645,
  magic: 711, ranged: 426, farming: 2273, hunter: 5208, construction: 3676, agility: 824, attack: 390, strength: 390, defence: 390, slayer: 390, hitpoints: 390, sailing: 808 };
const REST = { sit: 'Sit on the ground', cup: 'Tea break', doze: 'Doze off' };

// ---- clue scrolls
const TIERS = [['easy', 2677, 20546, 40], ['medium', 2801, 20545, 30], ['hard', 2722, 20544, 18], ['elite', 12073, 20543, 9], ['master', 19835, 19836, 3]];
const RARE = { easy: [[2631, 0]], medium: [[2577, 10]], hard: [[2581, 0], [3481, 4]], elite: [[12596, 4]], master: [[19564, -1]] };
const AGE = [[10350, 0], [10348, 4], [23185, 12]];
const JUNK = [[995, 'coins'], [10476, 'sweets'], [7329, 'firelighters']];
const CLUE_EVERY = 45; // minutes of play per clue, on average

// ---- Discord: what is the owner doing in game right now?
const BOSSES = ['Abyssal Sire', 'Araxxor', 'Cerberus', 'Commander Zilyana', 'Corporeal Beast', 'Dagannoth Kings', 'Duke Sucellus', 'General Graardor', 'Giant Mole',
  'Grotesque Guardians', 'Hespori', 'Alchemical Hydra', 'Kalphite Queen', 'Kraken', "Kree'arra", "K'ril Tsutsaroth", 'Nex', 'Nightmare', 'Phantom Muspah', 'Sarachnis',
  'Skotizo', 'Thermonuclear smoke devil', 'Tempoross', 'The Leviathan', 'Royal Titans', 'The Whisperer', 'Vardorvis', 'Vorkath', 'Wintertodt', 'Yama', 'Zalcano', 'Zulrah',
  'Barrows', 'Chambers of Xeric', 'Theatre of Blood', 'Tombs of Amascut', 'The Gauntlet', 'The Inferno', 'Fight Caves', 'Fortis Colosseum', 'Scurrius', 'Amoxliatl', 'Hueycoatl', 'Doom of Mokhaiotl'];
const SKILL_BOSS = { Wintertodt: 'firemaking', Tempoross: 'fishing', Zalcano: 'mining', Hespori: 'farming' };
let now = { skill: null, boss: null, place: null, since: 0, raw: null };
let onChange = () => {};
function presence(acts) { // acts: Discord activities of the owner
  const a = (acts || []).find(x => /runelite|old ?school|runescape/i.test(x.name || '')) || null;
  let skill = null, boss = null, place = null;
  if (a) {
    place = a.state && !/Training:/i.test(a.state) ? a.state : null; // RuneLite: details "Training: Mining", state the area
    const m = /Training:\s*([A-Za-z]+)/i.exec(a.details || '') || /Training:\s*([A-Za-z]+)/i.exec(a.state || '');
    if (m && REAL[m[1].toLowerCase()]) skill = m[1].toLowerCase();
    const txt = `${a.details || ''} | ${a.state || ''}`;
    boss = BOSSES.find(b => txt.toLowerCase().includes(b.toLowerCase())) || null;
    if (boss && SKILL_BOSS[boss]) skill = skill || SKILL_BOSS[boss];
    else if (boss && !skill) skill = 'combat';
  }
  const raw = a ? [a.details, a.state].filter(Boolean).join(' · ') : null;
  if (skill !== now.skill || boss !== now.boss) { now = { skill, boss, place, since: Date.now(), raw }; onChange(now); } else { now.raw = raw; now.place = place; }
}

// ---- saved state
const blank = () => ({ events: {}, mins: {}, area: {}, boss: {}, bossClues: {}, levels: {}, made: false, look: null, idle: null, clues: { held: [], opened: {}, finds: {}, last: null }, rest: null, last: null });
function S() { const s = store.get('char', null) || blank(); for (const [k, v] of Object.entries(blank())) if (s[k] == null) s[k] = v; return s; }
const save = s => store.set('char', s);
let realSkills = () => ({});
function realLevel(skill) { const r = realSkills(); return r[skill] ?? null; }
function appLevels(s = S()) { const o = {}; for (const k of SKILLS) o[k] = levelOf(k, s.mins[k]); return o; }
function unlocked(skill, req, s = S(), lv = appLevels(s)) { const r = realLevel(skill); return lv[skill] >= req && (r == null || r >= req); }
// everything wearable that's yours: [id, slot, why]
function unlocks(s = S()) {
  const lv = appLevels(s), out = STARTER.map(([id, , slot, why]) => [id, slot, why]);
  for (const [sk, list] of Object.entries(GEAR)) for (const [id, req, slot] of list) if (unlocked(sk, req, s, lv)) out.push([id, slot, `${cap(sk)} ${req}`]);
  for (const o of OUTFITS) if (outfitDone(o, s)) for (const [id, slot] of o.items) out.push([id, slot, o.name]);
  for (const id of Object.keys(s.events || {})) { const it = EVENT_SLOTS[id]; if (it != null) out.push([+id, it, 'Random event']); }
  for (const [id, n] of Object.entries(s.clues.finds)) { const slot = slotOfFind(+id); if (n > 0 && slot >= 0) out.push([+id, slot, `${cap(tierOfFind(+id))} clue`]); }
  return out;
}
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
function slotOfFind(id) { for (const l of [...Object.values(RARE), AGE]) for (const [i, sl] of l) if (i === id) return sl; return -1; }
function tierOfFind(id) { for (const [t, l] of Object.entries(RARE)) if (l.some(x => x[0] === id)) return t; return AGE.some(x => x[0] === id) ? '3rd age' : ''; }

// the best gear for an activity: highest-requirement item per slot from the skill's list (plus defence armour while fighting)
function bestFor(skill, s = S()) {
  const lv = appLevels(s), eq = Array(14).fill(-1);
  const take = (sk, onlySlots) => { for (const [id, req, slot] of GEAR[sk] || []) if ((!onlySlots || onlySlots.includes(slot)) && unlocked(sk, req, s, lv)) eq[slot] = id; };
  const style = skill === 'combat' ? 'melee' : skill;
  if (['melee', 'attack', 'strength', 'defence', 'slayer', 'hitpoints'].includes(style)) { take('defence'); take('attack'); take('strength'); take('slayer'); }
  else if (style === 'ranged') { take('defence', [0, 10]); take('ranged'); }
  else if (style === 'magic') { take('magic'); }
  else take(skill);
  for (const o of OUTFITS) if (o.skill === skill && outfitDone(o, s)) for (const [id, slot] of o.items) eq[slot] = id;
  // keep the cape, neck and ring you picked, so he still looks like yours
  const idle = s.idle || []; for (const sl of [1, 2, 12]) if (eq[sl] < 0 && idle[sl] > 0) eq[sl] = idle[sl];
  return eq;
}
function actAnim(skill, eq) {
  const w = eq[3]; if (TOOL_ANIM[w]) return TOOL_ANIM[w];
  if (['combat', 'attack', 'strength', 'defence', 'slayer', 'hitpoints'].includes(skill)) return w > 0 ? 390 : 422;
  return SKILL_ANIM[skill] || 808;
}

// ---- the minute tick: count time, level up, maybe a clue
let events = () => {};
let wom = () => null;
function split(mins) { // combat time spread over the combat skills you gained XP in this week (Wise Old Man); else melee
  const g = wom() || {}, got = COMBAT.map(k => [k, g[k] || 0]).filter(x => x[1] > 0), tot = got.reduce((a, x) => a + x[1], 0);
  return tot > 0 ? got.map(([k, v]) => [k, mins * v / tot]) : [['attack', mins / 3], ['strength', mins / 3], ['defence', mins / 3]];
}
function tick(mins = 1) {
  if (!now.skill && !(now.place && /fishing trawler/i.test(now.place))) return null;
  const s = S(), before = appLevels(s), parts = !now.skill ? [] : now.skill === 'combat' ? split(mins) : [[now.skill, mins]];
  if (now.skill === 'combat' || COMBAT.includes(now.skill)) parts.push(['hitpoints', mins / 3]);
  for (const [k, m] of parts) s.mins[k] = (s.mins[k] || 0) + m;
  if (now.boss) s.boss[now.boss] = (s.boss[now.boss] || 0) + mins;
  const got = [], txt = [now.place, now.boss, now.raw].filter(Boolean).join(' | ');
  for (const o of OUTFITS) if (txt && o.place.test(txt) && (now.skill === o.skill || (o.key === 'angler' && !now.skill) || (o.key === 'pyromancer' && now.boss === 'Wintertodt'))) {
    const was = outfitDone(o, s); s.area[o.key] = (s.area[o.key] || 0) + mins; if (!was && outfitDone(o, s)) got.push(o);
  }
  s.last = { at: Date.now(), skill: now.skill || 'fishing', boss: now.boss };
  const after = appLevels(s), ups = [];
  for (const k of SKILLS) if (after[k] > before[k]) {
    const newly = (GEAR[k] || []).filter(([, req]) => req > before[k] && req <= after[k] && (realLevel(k) == null || realLevel(k) >= req)).map(([id]) => id);
    ups.push({ skill: k, level: after[k], items: newly });
  }
  if (now.skill && s.clues.held.length < 3 && Math.random() < mins / CLUE_EVERY) {
    let r = Math.random() * 100, t = TIERS[0]; for (const x of TIERS) { if (r < x[3]) { t = x; break; } r -= x[3]; }
    s.clues.held.push({ tier: t[0], at: Date.now(), boss: now.boss || null }); events({ type: 'clue', tier: t[0], item: t[1] });
  }
  save(s);
  for (const u of ups) events({ type: 'level', ...u });
  for (const o of got) events({ type: 'outfit', key: o.key, name: o.name, items: o.items.map(x => x[0]) });
  return ups;
}
// 0.13.0 random events: a clue from the Mysterious Old Man, a lamp's 10 minutes, outfit pieces
const EVENT_SLOTS = { 6182: 0, 6180: 4, 6181: 7, 25129: 0, 25131: 4, 25133: 7, 25135: 9, 25137: 10, 6188: 0 };
function giveClue(tier) { const s = S(); if (s.clues.held.length >= 5) return false; s.clues.held.push({ tier, at: Date.now(), boss: null }); save(s); events({ type: 'clue', tier, item: (TIERS.find(t => t[0] === tier) || TIERS[0])[1] }); return true; }
function addMins(skill, m) { if (!SKILLS.includes(skill)) return null; const s = S(), before = levelOf(skill, s.mins[skill]); s.mins[skill] = (s.mins[skill] || 0) + m; save(s); const after = levelOf(skill, s.mins[skill]); if (after > before) events({ type: 'level', skill, level: after, items: [] }); return after; }
const eventItems = () => Object.keys(S().events || {}).map(Number);
function giveEventItem(id) { const s = S(); s.events = { ...(s.events || {}), [id]: Date.now() }; save(s); }
// open the oldest clue you're holding: mostly coins and junk, sometimes a wearable, very rarely 3rd age
function openClue(rng = Math.random) {
  const s = S(), c = s.clues.held.shift(); if (!c) return { ok: false, msg: 'No clue scroll to open.' };
  const ti = TIERS.findIndex(x => x[0] === c.tier), t = TIERS[ti], n = c.tier === 'easy' ? 3 : c.tier === 'medium' ? 4 : 5, items = [];
  items.push({ id: 995, qty: Math.round((200 + rng() * 800) * (1 + ti)) });
  items.push({ id: 10476, qty: 3 + Math.floor(rng() * 6) }); if (n > 3) items.push({ id: 7329, qty: 5 });
  let rare = null;
  if (ti >= 2 && rng() < 1 / 3000) rare = AGE[Math.floor(rng() * AGE.length)];
  else if (rng() < 1 / 15) { const R = RARE[c.tier]; rare = R[Math.floor(rng() * R.length)]; }
  if (rare) { items.push({ id: rare[0], qty: 1, rare: true }); s.clues.finds[rare[0]] = (s.clues.finds[rare[0]] || 0) + 1; }
  while (items.length < n) items.push({ id: 995, qty: 150 });
  s.clues.opened[c.tier] = (s.clues.opened[c.tier] || 0) + 1;
  if (c.boss) s.bossClues[c.boss] = (s.bossClues[c.boss] || 0) + 1;
  const is3a = !!rare && AGE.some(a => a[0] === rare[0]);
  const worth = items.reduce((a, x) => a + (x.id === 995 ? x.qty : x.id === 10476 ? x.qty * 50 : x.id === 7329 ? x.qty * 30 : 0), 0) + (rare ? (is3a ? 250e6 : 250e3) : 0);
  s.clues.last = { at: Date.now(), tier: c.tier, rare: rare ? rare[0] : null }; save(s);
  store.log('clue', { tier: c.tier, rare: rare ? rare[0] : null });
  return { ok: true, tier: c.tier, casket: t[2], items, count: s.clues.opened[c.tier], worth, rare: rare ? rare[0] : null, third: is3a, wearable: !!rare && rare[1] >= 0, left: s.clues.held.length };
}

// ---- the look (creator) and the idle outfit (Dress him)
function setLook(p) {
  const s = S(), k = p?.kits || {}, c = p?.colors || {}, kits = {}, colors = {};
  for (const n of ['hair', 'jaw', 'torso', 'arms', 'hands', 'legs', 'boots']) if (Number.isInteger(k[n]) && k[n] >= -1 && k[n] < 1000) kits[n] = k[n];
  for (const n of ['hair', 'torso', 'legs', 'boots', 'skin']) if (Number.isInteger(c[n]) && c[n] >= 0 && c[n] < 40) colors[n] = c[n];
  if (!p?.female && kits.jaw === -1) kits.jaw = 14; // 0.13.0: clean-shaven chin, not a hole
  s.look = { female: !!p?.female, kits, colors }; s.made = true; save(s); return s.look;
}
function setIdle(eq) {
  const s = S(), mine = new Map(unlocks(s).map(([id, slot]) => [id, slot])), out = Array(14).fill(-1);
  for (let i = 0; i < 14; i++) { const id = eq?.[i]; if (id > 0 && mine.get(id) === i) out[i] = id; }
  s.idle = out; save(s); return out;
}
const look = (s = S()) => s.look || (() => { const b = mascot.body(); return { female: b.female, kits: b.kits, colors: b.colors || {} }; })();

// ---- models for the desktop window: idle look, each activity's gear, the tea cup. Built when first needed, cached by content.
const dir = () => path.join(app.getPath('userData'), 'mascot', 'char');
const IDLE_ANIMS = () => ({ ...mascot.ANIMS, doze: 7746 });
const extras = require('./extras');
function jobFor(key, s = S()) {
  const body = look(s), idle = (s.idle || Array(14).fill(-1)).slice();
  if (key === 'idle') return extras.withCape({ body, eq: idle, anims: IDLE_ANIMS() }); // 0.13.0: plus the worn skill cape's emote
  if (key === 'cup') { const eq = idle.slice(); eq[3] = 7732; eq[5] = -1; return { body, eq, anims: { idle: 808, rest: 3703 } }; }
  if (key === 'preview') return { body, eq: [], anims: { idle: 808 } };
  const skill = key.replace(/^act-/, ''), eq = bestFor(skill, s);
  return { body, eq, anims: { ...mascot.ANIMS, act: actAnim(skill, eq) } };
}
const hash = j => crypto.createHash('sha1').update(JSON.stringify(j)).digest('hex').slice(0, 12);
const pending = new Map();
async function model(key, job = jobFor(key)) {
  const cache = mascot.findCache(); if (!cache) return { ok: false, msg: "Couldn't find the game files. Open RuneLite once and log in, then try again." };
  const out = path.join(dir(), `${key}-${hash(job)}.bbm`);
  if (fs.existsSync(out)) return { ok: true, file: out, key };
  if (pending.has(out)) return pending.get(out);
  const p = mascot.run({ ...job, cacheDir: cache.dir, out }).then(r => {
    pending.delete(out);
    if (!r.ok) return { ok: false, msg: r.msg || 'Building failed.' };
    try { for (const f of fs.readdirSync(dir())) if (f.startsWith(key + '-') && path.join(dir(), f) !== out) fs.unlinkSync(path.join(dir(), f)); } catch {}
    return { ok: true, file: out, key, log: r.log };
  });
  pending.set(out, p); return p;
}
// which model the desktop should show now
const modelKey = () => (now.skill ? `act-${now.skill}` : 'idle');

// ---- item pictures and body kits from the game files (cached on disk; rebuilt when the game updates)
let iconCache = null, kitCache = null;
const ALL_IDS = () => [...new Set([...Object.values(GEAR).flat().map(x => x[0]), ...STARTER.map(x => x[0]), ...TIERS.flatMap(t => [t[1], t[2]]),
  ...Object.values(RARE).flat().map(x => x[0]), ...AGE.map(x => x[0]), ...JUNK.map(x => x[0]), ...OUTFITS.flatMap(o => o.items.map(x => x[0])), 7732, 6568, 1704, ...extras.ITEM_IDS, ...require('../watchers/iron').CROP_IDS()])];
async function cached(name, job) {
  const cache = mascot.findCache(); if (!cache) return null;
  const f = path.join(dir(), `${name}.json`);
  try { const d = JSON.parse(fs.readFileSync(f, 'utf8')); if (d.cache === cache.mtime && d.v === 5) return d.data; } catch {}
  const r = await mascot.run({ ...job, cacheDir: cache.dir }); if (!r.ok) return null;
  const data = name === 'icons' ? r.icons : { kits: r.kits, colors: r.colors };
  try { fs.mkdirSync(dir(), { recursive: true }); fs.writeFileSync(f, JSON.stringify({ v: 5, cache: cache.mtime, data })); } catch {}
  return data;
}
async function icons() { return iconCache || (iconCache = await cached('icons', { mode: 'icons', ids: ALL_IDS() })); }
async function kits() { return kitCache || (kitCache = await cached('kits', { mode: 'kits' })); }

// ---- the view for the panel (Today, Adventurer, Character tab)
function view() {
  const s = S(), lv = appLevels(s), real = realSkills();
  const skills = SKILLS.map(k => ({ skill: k, level: lv[k], mins: Math.round(s.mins[k] || 0), to99: Math.round(REAL[k] / 10 * 60), from: Math.round(minsFor(k, lv[k])), next: lv[k] < 99 ? Math.round(minsFor(k, lv[k] + 1) - (s.mins[k] || 0)) : 0,
    real: real[k] ?? null, gear: (GEAR[k] || []).map(([id, req, slot]) => ({ id, req, slot, ok: unlocked(k, req, s, lv) })) }));
  const total = skills.reduce((a, x) => a + x.level, 0);
  // hitpoints time is a share of combat time, so it isn't counted twice
  const played = Object.entries(s.mins).filter(([k]) => k !== 'hitpoints').reduce((a, [, x]) => a + x, 0);
  const latest = s.last;
  return {
    made: s.made, look: look(s), idle: s.idle || null, skills, total, played: Math.round(played), count99: skills.filter(x => x.level >= 99).length,
    bosses: Object.entries(s.boss).map(([name, m]) => ({ name, mins: Math.round(m), clues: s.bossClues[name] || 0 })).sort((a, b) => b.mins - a.mins),
    clues: { held: s.clues.held.map(c => c.tier), opened: s.clues.opened, finds: s.clues.finds, last: s.clues.last },
    unlocks: unlocks(s).map(([id, slot, why]) => ({ id, slot, why })),
    outfits: OUTFITS.map(o => ({ key: o.key, name: o.name, skill: o.skill, where: o.where, need: o.hours * 60, have: Math.round(s.area[o.key] || 0), ok: outfitDone(o, s), items: o.items.map(([id, slot]) => ({ id, slot })) })),
    now: { ...now }, last: latest, rest: REST, tiers: TIERS.map(([t, item, casket, w]) => ({ tier: t, item, casket, weight: w })),
    rare: { ...Object.fromEntries(Object.entries(RARE).map(([t, l]) => [t, l.map(x => x[0])])), age: AGE.map(x => x[0]) }, real: REAL, everyClue: CLUE_EVERY
  };
}

function init(o = {}) {
  if (o.onChange) onChange = o.onChange; if (o.events) events = o.events;
  if (o.realSkills) realSkills = o.realSkills; if (o.womGains) wom = o.womGains;
}
module.exports = { init, presence, tick, openClue, giveClue, addMins, eventItems, giveEventItem, setLook, setIdle, unlocks, bestFor, actAnim, appLevels, levelOf, minsFor, view, model, modelKey, jobFor,
  icons, kits, current: () => ({ ...now }), REST, SKILLS, REAL, GEAR, OUTFITS, TF, _state: S, _save: save };
