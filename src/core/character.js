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
const clog = require('./clog');
const gear = require('./gear'); // 0.21.0: more gear to find and unlock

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
// 0.21.0: gear for every skill (a fourth field marks the new ones), and the minigame, guild and Graceful colour sets
for (const [k, l] of Object.entries(gear.LADDER)) GEAR[k] = [...(GEAR[k] || []), ...l.map(([id, req, slot]) => [id, req, slot, true])];
OUTFITS.push(...gear.OUTFITS);
const outMins = (o, s) => s.area[o.of || o.key] || 0;
const outfitDone = (o, s) => outMins(o, s) >= o.hours * 60;
// the pieces you have (defenders come one at a time)
const outfitHave = (o, s) => o.step ? o.items.slice(0, Math.min(o.items.length, Math.floor(outMins(o, s) / o.step))) : outfitDone(o, s) ? o.items : [];
// the starter look before anything is unlocked
const STARTER = [[1019, 0, 1, 'Starter'], [1059, 0, 9, 'Starter']];

// ---- animations while training (official ids). Tools pick their own swing.
const TOOL_ANIM = { 1351: 879, 1349: 877, 1353: 875, 1361: 873, 1355: 871, 1357: 869, 1359: 867, 6739: 2846, 23673: 8324,
  1265: 625, 1267: 626, 1269: 627, 12297: 3873, 1273: 629, 1271: 628, 1275: 624, 11920: 7139,
  303: 621, 311: 618, 21028: 7401, 4151: 1658, 1381: 711, 4675: 711 };
const SKILL_ANIM = { cooking: 896, smithing: 898, fletching: 1248, firemaking: 733, herblore: 363, crafting: 885, thieving: 881, runecraft: 791, prayer: 645,
  magic: 711, ranged: 426, farming: 2273, hunter: 5208, construction: 3676, agility: 824, attack: 390, strength: 390, defence: 390, slayer: 390, hitpoints: 390, sailing: 808 };
const REST = { sit: 'Sit on the ground', cup: 'Tea break', doze: 'Doze off',
  // 0.15.0: the Resting plugin's poses (official animation ids). Sleep and Rest sit down first, then lie back.
  sleep: 'Sleep', rest: 'Rest', lounge: 'Lounge', deeplounge: 'Deep Lounge', relax: 'Relax', leanback: 'Lean Back' };
const POSE_ANIMS = { idle: 808, p_down: 7627, p_sleep: 6296, p_lounge: 6284, p_deeplounge: 5814, p_relax: 8409, p_leanback: 6913 };
// poses are a model of their own without the weapon and shield (nothing to hold while lying down)
const poseJob = (body, eq) => { const e = (eq || []).slice(); while (e.length < 14) e.push(-1); e[3] = -1; e[5] = -1; return { body, eq: e, anims: POSE_ANIMS }; };
// 0.15.0 tools in hand while skilling. The game's own skilling animations say which items sit in each hand (fletching: a
// knife and logs). An item you've unlocked that does the same job takes its place; the chisel has no held model in the
// game, so it's fitted onto the left hand. [game tool, your upgrade]
const TOOL_UPGRADE = [[946, 31043], [2347, 25644]]; // knife -> Fletching knife (Forestry), hammer -> Imcando hammer
const HAND_INV = { crafting: { 5: { item: 1755, donor: 31043 } } }; // the chisel, held where the Fletching knife goes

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
let now = { skill: null, boss: null, page: null, place: null, since: 0, raw: null };
let onChange = () => {};
function presence(acts) { // acts: Discord activities of the owner
  const a = (acts || []).find(x => /runelite|old ?school|runescape/i.test(x.name || '')) || null;
  let skill = null, boss = null, place = null, page = null;
  if (a) {
    place = a.state && !/Training:/i.test(a.state) ? a.state : null; // RuneLite: details "Training: Mining", state the area
    const m = /Training:\s*([A-Za-z]+)/i.exec(a.details || '') || /Training:\s*([A-Za-z]+)/i.exec(a.state || '');
    if (m && REAL[m[1].toLowerCase()]) skill = m[1].toLowerCase();
    const txt = `${a.details || ''} | ${a.state || ''}`;
    boss = BOSSES.find(b => txt.toLowerCase().includes(b.toLowerCase())) || null;
    // 0.15.0: the collection log page you're at (bosses and raids roll their drops while you're there)
    page = clog.match(txt);
    if (page && !boss) boss = page;
    if (boss && SKILL_BOSS[boss]) skill = skill || SKILL_BOSS[boss];
    else if (page && !skill) skill = clog.skillFor(page);
    else if (boss && !skill) skill = 'combat';
  }
  const raw = a ? [a.details, a.state].filter(Boolean).join(' · ') : null;
  if (skill !== now.skill || boss !== now.boss || page !== now.page) { now = { skill, boss, page, place, since: Date.now(), raw }; onChange(now); } else { now.raw = raw; now.place = place; }
}

// ---- saved state
const blank = () => ({ events: {}, mins: {}, area: {}, boss: {}, bossClues: {}, levels: {}, made: false, look: null, idle: null, clues: { held: [], opened: {}, finds: {}, last: null }, rest: null, last: null, recent: [], session: null, lastSession: null, rewards: {} });
function S() { const s = store.get('char', null) || blank(); for (const [k, v] of Object.entries(blank())) if (s[k] == null) s[k] = v; return s; }
const save = s => store.set('char', s);
let realSkills = () => ({});
let realAccount = () => null; // 0.21.0: the account page's data (WikiSync quests, diaries, combat achievements)
function realLevel(skill) { const r = realSkills(); return r[skill] ?? null; }
function appLevels(s = S()) { const o = {}; for (const k of SKILLS) o[k] = levelOf(k, s.mins[k]); return o; }
function unlocked(skill, req, s = S(), lv = appLevels(s)) { const r = realLevel(skill); return lv[skill] >= req && (r == null || r >= req); }
// everything wearable that's yours: [id, slot, why]
function unlocks(s = S()) {
  const lv = appLevels(s), out = STARTER.map(([id, , slot, why]) => [id, slot, why]);
  for (const [sk, list] of Object.entries(GEAR)) for (const [id, req, slot] of list) if (unlocked(sk, req, s, lv)) out.push([id, slot, `${cap(sk)} ${req}`]);
  for (const o of OUTFITS) for (const [id, slot] of outfitHave(o, s)) out.push([id, slot, o.name]);
  // 0.21.0: capes at 99, holiday items, and what your real account has earned (quests, diaries, combat achievements)
  out.push(...gear.capes(lv), ...gear.holidayItems(s), ...gear.accountRewards(realAccount(), clog.caTiers()).items);
  for (const id of Object.keys(s.events || {})) { const it = EVENT_SLOTS[id]; if (it != null) out.push([+id, it, 'Random event']); }
  const have = new Set(out.map(x => x[0]));
  for (const [id, slot, page] of clog.wearables(s)) if (!have.has(id)) { have.add(id); out.push([id, slot, page]); }
  for (const [id, n] of Object.entries(s.clues.finds)) { const slot = slotOfFind(+id); if (n > 0 && slot >= 0 && !have.has(+id)) out.push([+id, slot, `${cap(tierOfFind(+id))} clue`]); }
  const seen = new Set(); return out.filter(x => !seen.has(x[0]) && seen.add(x[0])); // an item two ways shows once
}
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
function slotOfFind(id) { for (const l of [...Object.values(RARE), AGE]) for (const [i, sl] of l) if (i === id) return sl; const c = clog.slot(id); return c === 13 ? -1 : c; }
function tierOfFind(id) { for (const [t, l] of Object.entries(RARE)) if (l.some(x => x[0] === id)) return t; return AGE.some(x => x[0] === id) ? '3rd age' : ''; }

// the best gear for an activity: highest-requirement item per slot from the skill's list (plus defence armour while fighting)
function bestFor(skill, s = S()) {
  const lv = appLevels(s), eq = Array(14).fill(-1);
  const best = {}; // 0.21.0: the highest requirement wins a slot (the original item on a tie); made things stay in the wardrobe
  const take = (sk, onlySlots) => { for (const [id, req, slot, extra] of GEAR[sk] || []) { if (extra && slot === 3 && gear.WARDROBE_ONLY.has(sk)) continue;
    if ((!onlySlots || onlySlots.includes(slot)) && unlocked(sk, req, s, lv) && !(best[slot] > req) && !(extra && best[slot] === req && eq[slot] > 0)) { eq[slot] = id; best[slot] = req; } } };
  const style = skill === 'combat' ? 'melee' : skill;
  if (['melee', 'attack', 'strength', 'defence', 'slayer', 'hitpoints'].includes(style)) { take('defence'); take('attack'); take('strength'); take('slayer'); }
  else if (style === 'ranged') { take('defence', [0, 10]); take('ranged'); }
  else if (style === 'magic') { take('magic'); }
  else take(skill);
  for (const o of OUTFITS) if (o.skill === skill && !o.group && outfitDone(o, s)) for (const [id, slot] of o.items) eq[slot] = id;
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
  const txt = [now.place, now.boss, now.raw].filter(Boolean).join(' | '), trawler = !!(now.place && /fishing trawler/i.test(now.place));
  // 0.21.0: minigames and places where the status doesn't say "Training" count too
  const atPlace = !!txt && (OUTFITS.some(o => o.placeOnly && o.place.test(txt)) || !!gear.placeFor(txt));
  if (!now.skill && !trawler && !atPlace) return null;
  const s = S(), before = appLevels(s), parts = !now.skill ? [] : now.skill === 'combat' ? split(mins) : [[now.skill, mins]];
  if (now.skill === 'combat' || COMBAT.includes(now.skill)) parts.push(['hitpoints', mins / 3]);
  for (const [k, m] of parts) s.mins[k] = (s.mins[k] || 0) + m;
  if (now.boss) s.boss[now.boss] = (s.boss[now.boss] || 0) + mins;
  const got = [], had = new Map(OUTFITS.map(o => [o.key, outfitHave(o, s).length]));
  for (const o of OUTFITS) { if (o.of) continue;
    const at = o.place ? !!txt && o.place.test(txt) : true;
    if (!(o.placeOnly ? at : at && (now.skill === o.skill || (o.key === 'angler' && !now.skill) || (o.key === 'pyromancer' && now.boss === 'Wintertodt')))) continue;
    s.area[o.key] = (s.area[o.key] || 0) + mins;
  }
  for (const o of OUTFITS) { const n = outfitHave(o, s).length; if (n > had.get(o.key)) got.push(o.step ? { ...o, name: n >= o.items.length ? o.name : `${clogName(o.items[n - 1][0]) || o.name}`, items: [o.items[n - 1]] } : o); }
  const drops = now.page ? clog.tick(s, now.page, mins) : [];
  // 0.21.0: Slayer time rolls the Slayer log page; TzHaar, Shayzien and the Lizardman shamans by place
  const fighting = now.skill === 'combat' || now.skill === 'slayer' || COMBAT.includes(now.skill);
  if (now.skill === 'slayer') for (const id of gear.slayerTick(s, mins)) drops.push({ id, page: 'Slayer', fresh: clog.add(s, id, 'Slayer') });
  for (const d of gear.placeTick(s, txt, mins, fighting, clog.pageItems)) drops.push({ ...d, fresh: clog.add(s, d.id, d.page) });
  const hol = gear.holidayTick(s, mins), keys = (now.page || now.boss) && fighting ? gear.keyTick(s, mins) : 0;
  s.last = { at: Date.now(), skill: now.skill || (trawler ? 'fishing' : 'combat'), boss: now.boss };
  // 0.16.0: this play session (Today's Now playing card). A gap of 15 minutes starts a new one.
  if (!s.session || Date.now() - s.session.last > SESSION_GAP) { if (s.session) s.lastSession = s.session; s.session = { start: Date.now() - mins * 60e3, last: Date.now(), mins: {}, levels: [], clues: 0, drops: [], bosses: {} }; }
  const ss = s.session; ss.last = Date.now();
  for (const [k, m] of parts) if (k !== 'hitpoints') ss.mins[k] = (ss.mins[k] || 0) + m;
  if (!parts.length && trawler) ss.mins.fishing = (ss.mins.fishing || 0) + mins;
  if (now.boss) ss.bosses[now.boss] = (ss.bosses[now.boss] || 0) + mins;
  for (const d of drops) ss.drops.push({ id: d.id, fresh: !!d.fresh });
  const after = appLevels(s), ups = [];
  for (const k of SKILLS) if (after[k] > before[k]) {
    const newly = (GEAR[k] || []).filter(([, req]) => req > before[k] && req <= after[k] && (realLevel(k) == null || realLevel(k) >= req)).map(([id]) => id);
    if (after[k] >= 99 && before[k] < 99) { const c = gear.cape(k); if (c) newly.push(c.cape); } // 0.21.0: the skill cape
    ups.push({ skill: k, level: after[k], items: newly });
  }
  if (now.skill && s.clues.held.length < 3 && Math.random() < mins / CLUE_EVERY) {
    let r = Math.random() * 100, t = TIERS[0]; for (const x of TIERS) { if (r < x[3]) { t = x; break; } r -= x[3]; }
    s.clues.held.push({ tier: t[0], at: Date.now(), boss: now.boss || null }); events({ type: 'clue', tier: t[0], item: t[1] }); ss.clues++;
  }
  for (const u of ups) { ss.levels.push({ skill: u.skill, level: u.level }); addRecent(s, { type: 'level', skill: u.skill, level: u.level, items: u.items }); }
  for (const o of got) addRecent(s, { type: 'outfit', key: o.key, name: o.name, items: o.items.map(x => x[0]) });
  for (const h of hol) addRecent(s, { type: 'holiday', key: h.key, name: h.name, items: h.ids });
  for (const d of drops) if (d.fresh) addRecent(s, { type: 'clog', id: d.id, name: clog.name(d.id) || `Item ${d.id}`, page: d.page, pet: clog.isPet(d.id) });
  save(s);
  for (const u of ups) events({ type: 'level', ...u });
  for (const o of got) events({ type: 'outfit', key: o.key, name: o.name, items: o.items.map(x => x[0]) });
  for (const d of drops) events(clogEvent(d));
  for (const h of hol) events({ type: 'holiday', ...h });
  if (keys) events({ type: 'key', n: gear.kstate(s).n });
  return ups;
}
// 0.16.0: the buddy's latest moments (levels, outfits, new log slots, caskets), for the Buddy page and share cards
const SESSION_GAP = 15 * 60e3;
const clogName = (id) => clog.name(id);
function addRecent(s, e) { s.recent = [{ id: `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, at: Date.now(), ...e }, ...(s.recent || [])].slice(0, 40); }
// a new collection log item: name, where it goes when worn, whether it's a pet (it can then walk by and hang out)
function clogEvent(d) {
  if (d.fresh) store.log('clog', { id: d.id, page: d.page });
  return { type: 'clog', id: d.id, page: d.page, fresh: d.fresh, name: clog.name(d.id) || `Item ${d.id}`, slot: clog.slot(d.id), pet: clog.isPet(d.id) };
}
// 0.13.0 random events: a clue from the Mysterious Old Man, a lamp's 10 minutes, outfit pieces
const EVENT_SLOTS = { 6182: 0, 6180: 4, 6181: 7, 25129: 0, 25131: 4, 25133: 7, 25135: 9, 25137: 10, 6188: 0 };
// 0.16.0: a casket for taking part in a clan competition, once per competition
function reward(key, tier, why) {
  const s = S(); s.rewards = s.rewards || {}; if (s.rewards[key]) return false;
  s.rewards[key] = Date.now(); s.clues.held.push({ tier, at: Date.now(), boss: null, why }); if (s.clues.held.length > 8) s.clues.held.shift();
  addRecent(s, { type: 'reward', tier, why }); save(s); events({ type: 'clue', tier, item: (TIERS.find(t => t[0] === tier) || TIERS[0])[1], why }); return true;
}
function giveClue(tier) { const s = S(); if (s.clues.held.length >= 5) return false; s.clues.held.push({ tier, at: Date.now(), boss: null }); save(s); events({ type: 'clue', tier, item: (TIERS.find(t => t[0] === tier) || TIERS[0])[1] }); return true; }
function addMins(skill, m) { if (!SKILLS.includes(skill)) return null; const s = S(), before = levelOf(skill, s.mins[skill]); s.mins[skill] = (s.mins[skill] || 0) + m; save(s); const after = levelOf(skill, s.mins[skill]); if (after > before) events({ type: 'level', skill, level: after, items: [] }); return after; }
const eventItems = () => Object.keys(S().events || {}).map(Number);
function giveEventItem(id) { const s = S(); s.events = { ...(s.events || {}), [id]: Date.now() }; clog.add(s, id, clog.EVENT_PAGE); save(s); }
// open the oldest clue you're holding: coins and filler, plus every Treasure Trail unique rolled at its real rate (0.15.0).
// Uniques go in the collection log too; the wearable ones can then be worn (Dress him).
function openClue(rng = Math.random) {
  const s = S(), c = s.clues.held.shift(); if (!c) return { ok: false, msg: 'No clue scroll to open.' };
  const ti = TIERS.findIndex(x => x[0] === c.tier), t = TIERS[ti], n = c.tier === 'easy' ? 3 : c.tier === 'medium' ? 4 : 5, items = [];
  const COIN = { easy: [500, 3000], medium: [2000, 8000], hard: [5000, 20000], elite: [10000, 40000], master: [20000, 80000] }[c.tier] || [500, 3000];
  items.push({ id: 995, qty: Math.round(COIN[0] + rng() * (COIN[1] - COIN[0])) });
  const got = clog.rollClue(c.tier, rng), rares = [];
  for (const id of got) {
    const page = clog.pageOf(id, c.tier), fresh = clog.add(s, id, page || `${cap(c.tier)} Treasure Trails`);
    s.clues.finds[id] = (s.clues.finds[id] || 0) + 1;
    items.push({ id, qty: 1, rare: true, fresh, name: clog.name(id) }); rares.push(id);
  }
  items.push({ id: 10476, qty: 3 + Math.floor(rng() * 6) }); if (items.length < n) items.push({ id: 7329, qty: 5 });
  while (items.length < n) items.push({ id: 995, qty: 150 * (1 + ti) });
  s.clues.opened[c.tier] = (s.clues.opened[c.tier] || 0) + 1;
  if (c.boss) s.bossClues[c.boss] = (s.bossClues[c.boss] || 0) + 1;
  const third = rares.some(id => /^3rd age|^gilded/i.test(clog.name(id) || '') || AGE.some(a => a[0] === id));
  const worth = items.reduce((a, x) => a + (x.id === 995 ? x.qty : x.id === 10476 ? x.qty * 50 : x.id === 7329 ? x.qty * 30 : 0), 0) + rares.reduce((a, id) => a + (/^3rd age/i.test(clog.name(id) || '') ? 250e6 : 250e3), 0);
  const rare = rares[0] ?? null;
  s.clues.last = { at: Date.now(), tier: c.tier, rare };
  addRecent(s, { type: 'casket', tier: c.tier, casket: t[2], items: items.map(x => ({ id: x.id, qty: x.qty, rare: !!x.rare })), worth, rares });
  save(s);
  store.log('clue', { tier: c.tier, rare, rares });
  return { ok: true, tier: c.tier, casket: t[2], items, count: s.clues.opened[c.tier], worth, rare, rares, third, wearable: rares.some(id => slotOfFind(id) >= 0), left: s.clues.held.length };
}

// ---- the look (creator) and the idle outfit (Dress him)
function setLook(p) {
  const s = S(), k = p?.kits || {}, c = p?.colors || {}, kits = {}, colors = {};
  for (const n of ['hair', 'jaw', 'torso', 'arms', 'hands', 'legs', 'boots']) if (Number.isInteger(k[n]) && k[n] >= -1 && k[n] < 1000) kits[n] = k[n];
  for (const n of ['hair', 'torso', 'legs', 'boots', 'skin']) if (Number.isInteger(c[n]) && c[n] >= 0 && c[n] < 40) colors[n] = c[n];
  if (!p?.female && kits.jaw === -1) kits.jaw = 14; // 0.13.0: clean-shaven chin, not a hole
  s.look = { female: !!p?.female, kits, colors }; s.made = true; save(s); return s.look;
}
// what he has on stays allowed: a quest cape is not among his unlocks until your account has been read. So after a change of account
// an item the old one gave stays on until it is taken off, and then it cannot be put on again.
function setIdle(eq) {
  const s = S(), mine = new Map(unlocks(s).map(([id, slot]) => [id, slot])), out = Array(14).fill(-1);
  for (let i = 0; i < 14; i++) { const id = eq?.[i]; if (id > 0 && (mine.get(id) === i || s.idle?.[i] === id)) out[i] = id; }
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
  if (key === 'pose') return poseJob(body, idle);
  const skill = key.replace(/^act-/, ''), eq = bestFor(skill, s), act = actAnim(skill, eq), job = { body, eq, anims: { ...mascot.ANIMS, act } };
  if (!TOOL_ANIM[eq[3]]) { // not a tool with its own swing: hold what the animation needs (your gear in a filled hand stays)
    const mine = new Set(unlocks(s).map(x => x[0]));
    job.hands = 'act'; job.keepHands = [3, 5].filter(sl => eq[sl] > 0);
    job.handSwap = Object.fromEntries(TOOL_UPGRADE.filter(([, up]) => mine.has(up)));
    if (HAND_INV[skill] && !job.keepHands.includes(5)) job.handInv = HAND_INV[skill];
  }
  return job;
}
// 0.17.0: models carry the head-slot layer, so every model builds once more
const hash = j => crypto.createHash('sha1').update('bake17' + JSON.stringify(j)).digest('hex').slice(0, 12);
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
  ...Object.values(RARE).flat().map(x => x[0]), ...AGE.map(x => x[0]), ...JUNK.map(x => x[0]), ...OUTFITS.flatMap(o => o.items.map(x => x[0])), 7732, 6568, 1704, ...extras.ITEM_IDS, ...require('../watchers/iron').CROP_IDS(), ...gear.ALL_IDS()])];
async function cached(name, job) {
  const cache = mascot.findCache(); if (!cache) return null;
  const f = path.join(dir(), `${name}.json`);
  try { const d = JSON.parse(fs.readFileSync(f, 'utf8')); if (d.cache === cache.mtime && d.v === 6) return d.data; } catch {}
  const r = await mascot.run({ ...job, cacheDir: cache.dir }); if (!r.ok) return null;
  const data = name.endsWith('icons') ? r.icons : name === 'sprites' ? r.sprites : name === 'fonts' ? r.fonts : { kits: r.kits, colors: r.colors };
  try { fs.mkdirSync(dir(), { recursive: true }); fs.writeFileSync(f, JSON.stringify({ v: 6, cache: cache.mtime, data })); } catch {}
  return data;
}
async function icons() { return iconCache || (iconCache = await cached('icons', { mode: 'icons', ids: ALL_IDS() })); }
// 0.15.0: every collection log item's picture (and the coin stacks), cached apart since it's big
let clogIconCache = null;
async function clogIcons() {
  if (clogIconCache) return clogIconCache;
  const L = await clog.layout(); if (!L) return null;
  const ids = [...new Set([...L.tabs.flatMap(t => t.pages.flatMap(p => p.items)), 996, 997, 998, 999, 1000, 1001, 1002, 1003, 1004])];
  return (clogIconCache = await cached('clogicons', { mode: 'icons', ids }));
}
async function allIcons() { const [a, b] = await Promise.all([icons(), clogIcons().catch(() => null)]); return { ...(b || {}), ...(a || {}) }; }
// 0.16.0: interface pictures from the game files: the Old School skin, account-type icons, share cards
const SPRITES = [[297, 0], [897, 0], [1040, 0], [1031, 0], [1017, 0], [913, 0], [914, 0], [915, 0], [916, 0], [917, 0], [918, 0], [919, 0], [920, 0], [170, 0], [1110, 0], [1111, 0],
  [423, 2], [423, 3], [423, 10], [423, 41], [423, 42], [898, 0], [899, 0], [900, 0], [901, 0], [1103, 0]];
let spriteCache = null;
async function sprites() { return spriteCache || (spriteCache = await cached('sprites', { mode: 'sprites', ids: SPRITES })); }
// 0.17.0: the game's Plain 11, Plain 12 and Bold 12 fonts, made from this PC's game files (the readability pass)
let fontCache = null;
async function fonts() { return fontCache || (fontCache = await cached('fonts', { mode: 'fonts' })); }
async function kits() { return kitCache || (kitCache = await cached('kits', { mode: 'kits' })); }

// ---- the view for the panel (Today, Adventurer, Character tab)
function view() {
  const s = S(), lv = appLevels(s), real = realSkills();
  const skills = SKILLS.map(k => ({ skill: k, level: lv[k], mins: Math.round(s.mins[k] || 0), to99: Math.round(REAL[k] / 10 * 60), from: Math.round(minsFor(k, lv[k])), next: lv[k] < 99 ? Math.round(minsFor(k, lv[k] + 1) - (s.mins[k] || 0)) : 0,
    real: real[k] ?? null, gear: (GEAR[k] || []).map(([id, req, slot, extra]) => ({ id, req, slot, ok: unlocked(k, req, s, lv), nw: !!extra })).sort((a, b) => a.req - b.req) }));
  const total = skills.reduce((a, x) => a + x.level, 0);
  // hitpoints time is a share of combat time, so it isn't counted twice
  const played = Object.entries(s.mins).filter(([k]) => k !== 'hitpoints').reduce((a, [, x]) => a + x, 0);
  const latest = s.last;
  return {
    made: s.made, look: look(s), idle: s.idle || null, skills, total, played: Math.round(played), count99: skills.filter(x => x.level >= 99).length,
    bosses: Object.entries(s.boss).map(([name, m]) => ({ name, mins: Math.round(m), clues: s.bossClues[name] || 0 })).sort((a, b) => b.mins - a.mins),
    clues: { held: s.clues.held.map(c => c.tier), opened: s.clues.opened, finds: s.clues.finds, last: s.clues.last },
    unlocks: unlocks(s).map(([id, slot, why]) => ({ id, slot, why })),
    outfits: OUTFITS.map(o => ({ key: o.key, name: o.name, skill: o.skill, group: o.group || (gear.OUTFITS.includes(o) ? 'skill' : 'old'), step: o.step || 0, got: outfitHave(o, s).length, where: o.where, need: Math.round(o.hours * 60), have: Math.round(outMins(o, s)), ok: outfitDone(o, s), items: o.items.map(([id, slot]) => ({ id, slot })) })),
    now: { ...now }, last: latest, rest: REST,
    session: sessView(s.session, true), lastSession: sessView(s.session && Date.now() - s.session.last > SESSION_GAP ? s.session : s.lastSession), recent: (s.recent || []).slice(0, 30), tiers: TIERS.map(([t, item, casket, w]) => ({ tier: t, item, casket, weight: w })),
    ...extraView(s, lv),
    rare: { ...Object.fromEntries(Object.entries(RARE).map(([t, l]) => [t, l.map(x => x[0])])), age: AGE.map(x => x[0]) }, real: REAL, everyClue: CLUE_EVERY
  };
}

// 0.21.0: a Buddy loot key (one per hour at bosses and raids): 1 in 50 a mega rare, else a boss or raid unique. Into the log.
function openKey() {
  const s = S(), r = gear.openKey(s, clog.kcPages(), clog.isPet); if (!r) return { ok: false, msg: 'No loot key to open.' };
  let fresh = false, page = r.page || null;
  if (r.id) { page = page || clog.pageOf(r.id) || 'Loot key'; fresh = clog.add(s, r.id, page); }
  addRecent(s, { type: 'key', id: r.id, mega: r.mega, page }); save(s); store.log('lootKey', { id: r.id, mega: r.mega });
  return { ok: true, id: r.id, mega: r.mega, page, fresh, name: r.id ? clog.name(r.id) : null, wearable: r.id ? clog.slot(r.id) >= 0 && clog.slot(r.id) !== 13 : false, left: gear.kstate(s).n };
}
// the Christmas cracker: a partyhat in a random colour
function pullCracker() { const s = S(), id = gear.pullCracker(s); if (!id) return { ok: false, msg: 'No cracker to pull.' }; addRecent(s, { type: 'holiday', key: 'partyhat', name: 'Partyhat', items: [id] }); save(s); return { ok: true, id }; }
// 0.21.0: capes, holidays, your account's rewards, loot keys and the mega rares
function extraView(s, lv) {
  const acc = gear.accountRewards(realAccount(), clog.caTiers()), k = gear.kstate(s), have = clog._st(s).items;
  return {
    capes: SKILLS.map(sk => { const c = gear.cape(sk); return c && { skill: sk, level: lv[sk], ...c }; }).filter(Boolean),
    holidays: gear.holidayView(s), account: { ...acc.rows, caPoints: acc.caPoints, synced: acc.synced },
    keys: { n: k.n, opened: k.opened, megas: k.megas, next: Math.max(0, Math.round(gear.KEY_MINS - k.t)), every: gear.KEY_MINS, mega: gear.KEY_MEGA },
    mega: gear.MEGA.map(id => ({ id, page: clog.pageOf(id), got: !!have[id], per: clog.rateFor(id), mins: clog.pageMins(clog.pageOf(id)) }))
  };
}
function sessView(x, live) {
  if (!x) return null; const on = live ? !!(now.skill || now.boss) && Date.now() - x.last < SESSION_GAP : false;
  if (live && !on) return null;
  const mins = Object.values(x.mins || {}).reduce((a, m) => a + m, 0), top = Object.entries(x.mins || {}).sort((a, b) => b[1] - a[1]);
  return { start: x.start, last: x.last, live: on, mins: Math.round(mins), skills: top.map(([k, m]) => ({ skill: k, mins: Math.round(m) })), levels: x.levels || [], clues: x.clues || 0, drops: x.drops || [],
    bosses: Object.entries(x.bosses || {}).map(([name, m]) => ({ name, mins: Math.round(m) })) };
}
function init(o = {}) {
  if (o.onChange) onChange = o.onChange; if (o.events) events = o.events;
  if (o.realSkills) realSkills = o.realSkills; if (o.womGains) wom = o.womGains; if (o.realAccount) realAccount = o.realAccount;
}
module.exports = { openKey, pullCracker, init, presence, tick, openClue, giveClue, reward, sprites, fonts, SPRITES, addMins, eventItems, giveEventItem, setLook, setIdle, unlocks, bestFor, actAnim, appLevels, levelOf, minsFor, view, model, modelKey, jobFor,
  icons, clogIcons, allIcons, poseJob, kits, current: () => ({ ...now }), REST, SKILLS, REAL, GEAR, OUTFITS, ALL_IDS, TF, _state: S, _save: save };
