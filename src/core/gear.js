// 0.21.0: more gear for the buddy to find and unlock (approved mock-up v2, 2026-12-06: mockups/gear-mockup-v2.html).
// Item ids were picked by name from the game files RuneLite keeps. Drop rates are the OSRS Wiki's, kills per hour are rough
// averages. What's here:
//  - LADDER: gear for every skill, on top of character.js GEAR (Crafting, Smithing and Fletching = what you can make at that level)
//  - OUTFITS: minigame, guild and skilling sets earned by time Discord sees you at their place, Graceful colours, defenders
//  - capes at 99 in app, holiday items by the PC's date, quest / diary / combat achievement rewards from your real account (WikiSync)
//  - collection log pages the app couldn't earn before (Slayer, TzHaar, Shayzien armour, Lizardman shamans), Yama and
//    The Fractured Archive rates, and Buddy loot keys (one per hour of bossing, 1 in 50 for a mega rare). Real rates stay.

// ---- skill gear: [item id, level, slot]
const LADDER = {
  crafting: [[1059,1,9],[1061,7,10],[1692,8,2],[1169,9,0],[1063,11,9],[1129,14,4],[1095,18,7],[1694,24,2],[1696,31,2],[1133,41,4],[1097,44,7],[1698,50,2],[1065,57,9],[1099,60,7],[1135,63,4],[2487,66,9],[2493,68,7],[1700,70,2],[2499,71,4],[2489,73,9],[2495,75,7],[2501,77,4],[2491,79,9],[1702,80,2],[2497,82,7],[2503,84,4],[6581,90,2],[19541,98,2]],
  smithing: [[1580,1,9],[1117,18,4],[1115,33,4],[1119,48,4],[1121,68,4],[1123,88,4],[1127,99,4]],
  fletching: [[841,5,3],[9174,9,3],[839,10,3],[843,20,3],[845,25,3],[849,35,3],[9177,39,3],[847,40,3],[9179,46,3],[853,50,3],[9181,54,3],[851,55,3],[9183,61,3],[857,65,3],[9185,69,3],[855,70,3],[21902,78,3],[861,80,3],[859,85,3]],
  firemaking: [[20712,50,9],[20720,50,3]],
  runecraft: [[5527,1,0],[5529,2,0],[5531,5,0],[5535,9,0],[5537,14,0],[5533,20,0],[5539,27,0],[5543,35,0],[9106,40,0],[5541,44,0],[5545,54,0],[5547,65,0],[5549,77,0],[22121,95,0]],
  hunter: [[10065,1,4],[10067,1,7],[10053,1,4],[10055,1,7],[10057,1,4],[10059,1,7],[10061,1,4],[10063,1,7],[10045,28,0],[10043,28,4],[10041,28,7],[10051,38,0],[10049,38,4],[10047,38,7],[10039,52,0],[10037,52,4],[10035,52,7]],
  farming: [[5329,1,3],[7409,30,3]],
  thieving: [[8921,1,0],[21143,1,2],[10075,54,9]],
  prayer: [[544,1,4],[542,1,7],[5574,10,0],[5575,10,4],[5576,10,7],[9672,20,0],[9674,20,4],[9676,20,7],[1724,30,2]],
  slayer: [[4551,5,0],[4164,10,0],[4166,15,0],[4168,15,0],[4156,25,5],[8923,35,2],[7159,37,10],[23037,44,10],[21643,50,10],[11902,55,3],[20727,65,3]],
  fishing: [[23762,71,3]],
  mining: [[23680,71,3]],
  woodcutting: [[28196,1,3],[28199,1,3],[28202,6,3],[28205,11,3],[28208,21,3],[28211,31,3],[28214,41,3],[28217,61,3],[28220,71,3]],
  magic: [[1383,1,3],[1385,1,3],[1387,1,3],[1391,30,3],[1401,40,3],[3385,40,0],[3387,40,4],[3389,40,7],[3391,40,9],[3393,40,10],[6914,60,3]],
  ranged: [[6326,30,0],[6322,30,4],[6324,30,7],[6328,30,10],[10499,50,1],[9185,61,3],[10382,70,0],[10378,70,4],[10380,70,7],[10376,70,9]],
  defence: [[3122,50,5],[3140,60,4],[6128,65,0],[6129,65,4],[6130,65,7]],
  strength: [[3105,1,10],[4153,50,3],[6528,60,3],[11128,60,2]],
  attack: [[21646,50,3],[1305,60,3],[1215,60,3]],
  agility: [[88,1,10]],
  construction: [[8794,1,3]]
};
// gear from LADDER that he doesn't pick for himself while training (felling axes, bows you fletched, a lit torch): wardrobe only
const WARDROBE_ONLY = new Set(['crafting', 'fletching', 'firemaking', 'woodcutting', 'farming', 'construction', 'thieving']);

// ---- outfits: time at a place (RuneLite's Discord place names), or time training a skill anywhere.
// placeOnly: the status doesn't say "Training" there, so the place alone counts. of: shares another outfit's time.
// step: pieces come one at a time, every this many minutes.
const OUTFITS = [
  { key: 'spirit_angler', name: 'Spirit angler outfit', skill: 'fishing', where: 'Fishing at Tempoross', place: /tempoross/i, placeOnly: true, hours: 3, items: [[25592, 0], [25594, 4], [25596, 7], [25598, 10]] },
  { key: 'smiths', name: "Smiths' uniform", skill: 'smithing', where: "Smithing at Giants' Foundry", place: /giants'? foundry/i, placeOnly: true, hours: 3, items: [[27023, 4], [27025, 7], [27027, 10], [27029, 9]] },
  { key: 'eye', name: 'Raiments of the Eye', skill: 'runecraft', where: 'Runecraft at Guardians of the Rift', place: /guardians of the rift/i, placeOnly: true, hours: 4, items: [[26850, 0], [26852, 4], [26854, 7], [26856, 10]] },
  { key: 'zealot', name: "Zealot's robes", skill: 'prayer', where: "Shades of Mort'ton", place: /mort'?ton/i, placeOnly: true, hours: 3, items: [[25438, 0], [25434, 4], [25436, 7], [25440, 10]] },
  { key: 'guild_hunter', name: 'Guild hunter outfit', skill: 'hunter', where: "Any Hunter training (Hunters' Rumours)", hours: 4, items: [[29263, 0], [29265, 4], [29267, 7], [29269, 10], [29305, 3]] },
  { key: 'alchemist', name: 'Alchemist outfit', skill: 'herblore', where: 'Any Herblore training', hours: 3, items: [[29974, 0], [29978, 4], [29982, 7], [29986, 9]] },
  { key: 'carpenter', name: "Carpenter's outfit", skill: 'construction', where: 'Any Construction training', hours: 3, items: [[24872, 0], [24874, 4], [24876, 7], [24878, 10]] },
  { key: 'forestry', name: 'Forestry outfit', skill: 'woodcutting', where: 'Any Woodcutting (Forestry events)', hours: 6, items: [[28173, 0], [28169, 4], [28171, 7], [28175, 10]] },
  { key: 'molch', name: 'Pearl rods', skill: 'fishing', where: 'Aerial fishing at Lake Molch', place: /molch/i, placeOnly: true, hours: 2, items: [[22846, 3], [22844, 3], [22842, 3]] },
  { key: 'infinity', name: 'Infinity robes', skill: 'magic', group: 'mini', where: 'The Mage Training Arena', place: /mage training arena/i, placeOnly: true, hours: 5, items: [[6918, 0], [6916, 4], [6924, 7], [6922, 9], [6920, 10], [6889, 5]] },
  { key: 'ba', name: 'Fighter torso set', skill: 'combat', group: 'mini', where: 'Barbarian Assault', place: /barbarian assault/i, placeOnly: true, hours: 4, items: [[10551, 4], [10555, 7], [10548, 0], [10553, 9]] },
  { key: 'void', name: 'Void Knight equipment', skill: 'combat', group: 'mini', where: 'Pest Control', place: /pest control/i, placeOnly: true, hours: 5, items: [[8839, 4], [8840, 7], [8842, 9], [11665, 0], [11664, 0], [11663, 0]] },
  { key: 'cw', name: 'Castle Wars armour', skill: 'combat', group: 'mini', where: 'Castle Wars', place: /castle wars/i, placeOnly: true, hours: 3, items: [[12637, 0], [12638, 0], [12639, 0], [4513, 0], [4514, 1]] },
  { key: 'sw', name: 'Soul Wars cape', skill: 'combat', group: 'mini', where: 'Soul Wars', place: /soul wars/i, placeOnly: true, hours: 2, items: [[25344, 1]] },
  { key: 'def', name: 'Defenders', skill: 'combat', group: 'mini', where: "The Warriors' Guild", place: /warriors'? guild/i, placeOnly: true, hours: 200 / 60, step: 25, items: [[8844, 5], [8845, 5], [8846, 5], [8847, 5], [8848, 5], [8849, 5], [8850, 5], [12954, 5]] },
  { key: 'pp', name: "Pharaoh's sceptre", skill: 'thieving', group: 'mini', where: 'Pyramid Plunder', place: /pyramid plunder/i, placeOnly: true, hours: 2, items: [[9044, 3]] },
  { key: 'tb', name: 'Pirate outfit', skill: 'cooking', group: 'mini', where: 'Trouble Brewing', place: /trouble brewing/i, placeOnly: true, hours: 2, items: [[8952, 4], [8959, 0], [8991, 7], [8954, 4], [8961, 0], [8993, 7]] },
  { key: 'hs', name: 'Hallowed Sepulchre', skill: 'agility', group: 'mini', where: 'The Hallowed Sepulchre', place: /hallowed sepulchre/i, placeOnly: true, hours: 4, items: [[24725, 2], [24723, 5], [24727, 3]] },
  // Graceful colours: more rooftop hours after the first set (character.js 'graceful', 4 h): one colour every 2 h
  ...[['arceuus', 'Arceuus', 13579], ['piscarilius', 'Piscarilius', 13591], ['lovakengj', 'Lovakengj', 13603], ['shayzien', 'Shayzien', 13615], ['hosidius', 'Hosidius', 13627], ['kourend', 'Great Kourend', 13667]]
    .map(([k, n, b], i) => ({ key: `gr_${k}`, name: `${n} graceful`, skill: 'agility', group: 'graceful', where: 'Rooftop courses, after the first Graceful set', of: 'graceful', hours: 6 + 2 * i, items: [0, 1, 4, 7, 9, 10].map((sl, j) => [b + 2 * j, sl]) })),
  { key: 'gr_arena', name: 'Agility Arena graceful', skill: 'agility', group: 'graceful', where: 'The Brimhaven Agility Arena', place: /brimhaven agility arena/i, placeOnly: true, hours: 3, items: [[21061, 0], [21064, 1], [21067, 4], [21070, 7], [21073, 9], [21076, 10]] },
  { key: 'gr_hallowed', name: 'Hallowed graceful', skill: 'agility', group: 'graceful', where: 'The Hallowed Sepulchre', of: 'hs', hours: 5, items: [[24743, 0], [24746, 1], [24749, 4], [24752, 7], [24755, 9], [24758, 10]] }
];

// ---- skill capes: 99 in app. Trimmed once you have a second 99. Hood with it. All 99s: Max cape.
const CAPE_T = { attack: 9748, strength: 9751, defence: 9754, ranged: 9757, prayer: 9760, magic: 9763, runecraft: 9766, hitpoints: 9769, agility: 9772, herblore: 9775, thieving: 9778,
  crafting: 9781, fletching: 9784, slayer: 9787, construction: 9790, mining: 9793, smithing: 9796, fishing: 9799, cooking: 9802, firemaking: 9805, woodcutting: 9808, farming: 9811, hunter: 9949 };
const cape = (k) => k === 'sailing' ? { cape: 31288, trim: 31290, hood: 31292 } : CAPE_T[k] ? { cape: CAPE_T[k] - 1, trim: CAPE_T[k], hood: CAPE_T[k] + 1 } : null;
const MAX_CAPE = [13280, 13281];
function capes(levels) {
  const n99 = Object.values(levels).filter(l => l >= 99).length, out = [];
  for (const [k, l] of Object.entries(levels)) { const c = cape(k); if (!c || l < 99) continue; out.push([n99 >= 2 ? c.trim : c.cape, 1, `${k[0].toUpperCase() + k.slice(1)} 99`], [c.hood, 0, `${k[0].toUpperCase() + k.slice(1)} 99`]); }
  if (n99 && n99 === Object.keys(levels).length) out.push([MAX_CAPE[0], 1, 'Every skill at 99'], [MAX_CAPE[1], 0, 'Every skill at 99']);
  return out;
}

// ---- holidays, by this PC's date. Minutes played in the holiday count; some items are for one day.
function easter(y) { // the Gregorian computus
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mo - 1, da);
}
const PHATS = [1038, 1040, 1042, 1044, 1046, 1048];
const HOLIDAYS = [
  { key: 'xmas', name: 'Christmas', when: 'December', live: (d) => d.getMonth() === 11, items: [
    { key: 'santa_hat', name: 'Santa hat', how: 'Play 1 hour in December', mins: 60, ids: [[1050, 0]] },
    { key: 'cracker', name: 'Christmas cracker', how: 'Play 5 hours in December. Pull it for a random partyhat', mins: 300, cracker: true, ids: [] },
    { key: 'santa', name: 'Santa outfit', how: 'Play 10 hours in December', mins: 600, ids: [[12887, 0], [12888, 4], [12889, 7], [12890, 9], [12891, 10]] },
    { key: 'antisanta', name: 'Antisanta outfit', how: 'Play on Christmas Eve or Christmas Day', day: (d) => d.getDate() === 24 || d.getDate() === 25, ids: [[12892, 0], [12893, 4], [12894, 7], [12895, 9], [12896, 10]] },
    { key: 'reindeer', name: 'Reindeer hat', how: 'Play on Christmas Day', day: (d) => d.getDate() === 25, ids: [[10507, 0]] },
    { key: 'snowimp', name: 'Snow imp costume', how: 'Play 20 hours in December', mins: 1200, ids: [[21847, 0], [21849, 4], [21851, 7], [21853, 1], [21855, 9], [21857, 10]] },
    { key: 'snowball', name: 'Snowball', how: 'Play any time in December', mins: 1, ids: [[10501, 3]] }] },
  { key: 'halloween', name: 'Halloween', when: 'October', live: (d) => d.getMonth() === 9, items: [
    { key: 'hmask', name: 'Halloween mask', how: 'Play 1 hour in October (random colour)', mins: 60, pick: [[1053, 0], [1055, 0], [1057, 0]], ids: [] },
    { key: 'jack', name: 'Jack lantern mask', how: 'Play 5 hours in October', mins: 300, ids: [[9920, 0]] },
    { key: 'scythe', name: 'Scythe', how: 'Play on 31 October', day: (d) => d.getDate() === 31, ids: [[1419, 3]] }] },
  { key: 'easter', name: 'Easter', when: 'Easter week', live: (d) => { const e = easter(d.getFullYear()), t = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return t >= new Date(e - 6 * 864e5) && t <= new Date(+e + 864e5); }, items: [
    { key: 'bunny', name: 'Bunny ears', how: 'Play 1 hour in Easter week', mins: 60, ids: [[1037, 0]] },
    { key: 'basket', name: 'Easter basket', how: 'Play 3 hours in Easter week', mins: 180, ids: [[4565, 3]] },
    { key: 'egghelm', name: 'Easter egg helm', how: 'Play on Easter Sunday', day: (d) => { const e = easter(d.getFullYear()); return d.getMonth() === e.getMonth() && d.getDate() === e.getDate(); }, ids: [[21214, 0]] }] }
];
const hstate = (s) => { if (!s.hol) s.hol = { mins: {}, got: {}, items: {}, crackers: 0 }; for (const k of ['mins', 'got', 'items']) if (!s.hol[k]) s.hol[k] = {}; return s.hol; };
// a minute of play: returns what was earned ([{ key, name, ids }])
function holidayTick(s, mins, d = new Date(), rng = Math.random) {
  const h = hstate(s), out = [];
  for (const H of HOLIDAYS) { if (!H.live(d)) continue;
    const yk = `${H.key}-${d.getFullYear()}`; h.mins[yk] = (h.mins[yk] || 0) + mins;
    for (const it of H.items) { if (h.got[it.key]) continue;
      if (!(it.day ? it.day(d) : h.mins[yk] >= it.mins)) continue;
      h.got[it.key] = Date.now(); let ids = it.ids;
      if (it.pick) ids = [it.pick[Math.floor(rng() * it.pick.length)]];
      if (it.cracker) h.crackers = (h.crackers || 0) + 1;
      for (const [id, sl] of ids) h.items[id] = sl;
      out.push({ key: it.key, name: it.cracker ? 'Christmas cracker' : it.pick ? 'Halloween mask' : it.name, ids: ids.map(x => x[0]), cracker: !!it.cracker });
    } }
  return out;
}
function pullCracker(s, rng = Math.random) { const h = hstate(s); if (!(h.crackers > 0)) return null; h.crackers--; const id = PHATS[Math.floor(rng() * PHATS.length)]; h.items[id] = 0; return id; }
function holidayView(s, d = new Date()) {
  const h = hstate(s);
  return { crackers: h.crackers || 0, list: HOLIDAYS.map(H => { const yk = `${H.key}-${d.getFullYear()}`;
    return { key: H.key, name: H.name, when: H.when, live: H.live(d), mins: Math.round(h.mins[yk] || 0), items: H.items.map(it => ({ key: it.key, name: it.name, how: it.how, need: it.mins || 0, day: !!it.day,
      got: !!h.got[it.key], ids: it.cracker ? [962] : it.pick ? (it.pick.find(p => h.items[p[0]] != null) || it.pick[0]).slice(0, 1) : it.ids.map(x => x[0]) })) }; }) };
}
const holidayItems = (s) => Object.entries(hstate(s).items).map(([id, sl]) => [+id, sl, 'Holiday']);

// ---- your real account (WikiSync): quests, diaries, combat achievements
const QUESTS = [[7462, 9, 'Recipe for Disaster'], [4587, 3, 'Monkey Madness I'], [19481, 3, 'Monkey Madness II'], [10499, 1, 'Animal Magnetism'], [22109, 1, 'Dragon Slayer II'],
  [4675, 3, 'Desert Treasure I'], [10828, 0, 'The Fremennik Isles'], [3751, 0, 'The Fremennik Trials'], [3749, 0, 'The Fremennik Trials'], [3755, 0, 'The Fremennik Trials'],
  [1215, 3, 'Lost City'], [1377, 3, "Heroes' Quest"], [1305, 3, "Legends' Quest"], [1540, 5, 'Dragon Slayer I'], [1127, 4, 'Dragon Slayer I'], [775, 9, 'Family Crest'],
  [776, 9, 'Family Crest'], [777, 9, 'Family Crest'], [2412, 1, 'Mage Arena I'], [21791, 1, 'Mage Arena II'], [12608, 5, 'Horror from the Deep'], [3840, 5, 'Horror from the Deep'],
  [3842, 5, 'Horror from the Deep'], [3844, 5, 'Horror from the Deep'], [7409, 3, 'Fairytale I'], [9096, 0, 'Lunar Diplomacy'], [9097, 4, 'Lunar Diplomacy'], [9098, 7, 'Lunar Diplomacy'],
  [23971, 0, 'Song of the Elves'], [25818, 5, 'A Kingdom Divided'], [24699, 3, 'Sins of the Father'], [22398, 3, 'Sins of the Father'], [6746, 3, 'Shadow of the Storm'],
  [2402, 3, 'Demon Slayer'], [1409, 3, 'Underground Pass'], [9674, 4, 'The Slug Menace'], [10581, 3, 'Contact!'], [25979, 3, 'Beneath Cursed Sands'], [2997, 9, 'Cabin Fever']];
const QP_CAPE = [[9813, 1], [9814, 0]];
const DIARY = { Ardougne: 13121, Varrock: 13104, Falador: 13117, Karamja: [11136, 11138, 11140, 13103], Fremennik: 13129, Kandarin: 13137, Desert: 13133, Morytania: 13112, 'Western Provinces': 13141, Wilderness: 13108 };
const DIARY_SLOT = { Ardougne: 1, Varrock: 4, Falador: 5, Karamja: 9, Fremennik: 10, Kandarin: 0, Desert: 2, Morytania: 7, 'Western Provinces': 3, Wilderness: 3 };
const DIARY_CAPE = [[19476, 1], [13070, 0]];
const CA_TIERS = [['Easy', 41, [[25926, 5]]], ['Medium', 169, [[25928, 5]]], ['Hard', 436, [[25930, 5], [23235, 3]]], ['Elite', 1100, [[25932, 5], [27550, 5]]], ['Master', 1965, [[25934, 5]]], ['Grandmaster', 2697, [[25936, 5], [27552, 5]]]];
const norm = (q) => String(q || '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();
// done: quest names done in the game (RuneLite's names, through WikiSync). Exact names, plus the ones RuneLite spells longer.
const QALIAS = { 'fairytale i': 'fairytale i growing pains' };
function questDone(done, q) { const n = norm(q), want = QALIAS[n] || n; return done.some(d => norm(d) === want || norm(d) === n); }
function accountRewards(acc, caTier) {
  const out = [], rows = { quests: [], diaries: [], ca: [] }, q = acc?.quests, done = q?.doneNames || [];
  for (const [id, sl, quest] of QUESTS) { const ok = !!q && questDone(done, quest); rows.quests.push({ id, quest, ok }); if (ok) out.push([id, sl, quest]); }
  const allQ = !!q && q.total > 0 && q.done >= q.total; rows.quests.push({ id: QP_CAPE[0][0], quest: 'Every quest', ok: allQ }); if (allQ) for (const [id, sl] of QP_CAPE) out.push([id, sl, 'Quest point cape']);
  const di = acc?.diaries || [];
  for (const [area, base] of Object.entries(DIARY)) { const a = di.find(x => norm(x.area) === norm(area));
    for (let t = 0; t < 4; t++) { const id = Array.isArray(base) ? base[t] : base + t, ok = !!a?.tiers?.[t]?.done; rows.diaries.push({ id, area, tier: t + 1, ok }); if (ok) out.push([id, DIARY_SLOT[area], `${area} diary`]); } }
  const allD = di.length > 0 && di.every(a => a.tiers?.[3]?.done); rows.diaries.push({ id: DIARY_CAPE[0][0], area: 'Every elite diary', tier: 0, ok: allD }); if (allD) for (const [id, sl] of DIARY_CAPE) out.push([id, sl, 'Achievement diary cape']);
  const ids = acc?.ca?.ids || [], pts = caTier ? ids.reduce((a, t) => a + (caTier[t] || 0), 0) : null;
  for (const [tier, need, items] of CA_TIERS) for (const [id, sl] of items) { const ok = pts != null && pts >= need; rows.ca.push({ id, tier, need, ok }); if (ok) out.push([id, sl, `${tier} combat achievements`]); }
  return { items: out, rows, caPoints: pts, synced: !!acc?.syncAt };
}

// ---- collection log pages earned by place or Slayer time: { page, re, kph, drops: [[id, 1 in N]] } or a fixed order (every mins)
const SLAYER = [ // [monster, kills an hour, share of Slayer time, [[item, 1 in N]]]
  ['Abyssal demons', 110, 8, [[4151, 512], [7979, 6000], [13265, 32000]]], ['Crawling hands', 300, 1, [[7975, 500]]],
  ['Cockatrice', 200, 1, [[7976, 500], [4117, 512], [4121, 128]]], ['Basilisks', 150, 2, [[7977, 500], [4109, 512]]], ['Basilisk knights', 60, 2, [[24268, 1000]]],
  ['Kurask', 150, 3, [[7978, 3000], [11902, 384], [20727, 1026], [4111, 512]]], ['Turoth', 150, 2, [[11902, 500], [34401, 129], [4113, 512]]],
  ['Gargoyles', 140, 5, [[4153, 512], [4101, 512]]], ['Aberrant spectres', 150, 4, [[4103, 512]]], ['Banshees', 300, 1, [[4105, 512]]], ['Nechryael', 150, 5, [[4131, 117]]],
  ['Bloodveld', 250, 4, [[4125, 128]]], ['Cave crawlers', 200, 1, [[4119, 128]]], ['Cave slime', 200, 1, [[4121, 128]]], ['Pyrefiends', 200, 1, [[4123, 128], [4115, 512]]],
  ['Jellies', 200, 2, [[4127, 128]]], ['Spiritual mages', 120, 2, [[11840, 128]]], ['Smoke devils', 150, 3, [[12002, 350], [3140, 32768]]], ['Dust devils', 300, 4, [[3140, 32768]]],
  ['Cave kraken', 150, 2, [[11908, 200], [12004, 400]]], ['Dark beasts', 120, 3, [[11235, 512]]], ['Skeletal wyverns', 80, 2, [[6809, 512], [11286, 10000]]],
  ['Fossil Island wyverns', 80, 2, [[21643, 1024], [21646, 5000], [21637, 10000]]], ['Drakes', 100, 2, [[22960, 512], [22957, 512]]], ['Hydras', 60, 2, [[22971, 181], [22973, 181], [22969, 181]]],
  ['Brine rats', 200, 1, [[11037, 512]]], ['Cave horrors', 150, 2, [[8901, 512]]], ['Wyrms', 120, 3, [[21009, 10000], [21028, 10000]]],
  ['Sulphur Nagua', 100, 1, [[29084, 450]]], ['Frost Nagua', 100, 1, [[29889, 500], [29895, 10]]], ['Earthen Nagua', 100, 1, [[30957, 400]]], ['Custodian stalkers', 80, 1, [[31081, 650], [31084, 62]]],
  ['Gryphons', 100, 1, [[31243, 1000], [31235, 7]]], ['Aquanites', 100, 1, [[32876, 750]]], ['Killerwatts', 150, 1, [[34404, 64]]], ['Warped creatures', 150, 1, [[28583, 320]]],
  ['Venators', 100, 1, [[33661, 19]]], ['Zombie pirates', 150, 1, [[29455, 66667]]]];
const SUPERIOR = 200, SUP_UNIQUE = 120, SUP_ITEMS = [[20724, 1], [21270, 1], [20736, 3], [20730, 3]]; // a superior every 1 in 200 kills; its unique table
const BRIMSTONE = 320, BRIM_ITEMS = [[22963, 200], [23047, 1000], [23050, 1000], [23053, 1000], [23056, 1000], [23059, 1000]]; // Konar keys, then the chest
const PLACES = [
  { page: 'TzHaar', re: /mor ul rek|tzhaar|fight (caves|pits)|tztok-jad|tzkal-zuk|inferno/i, every: 40, order: [6568, 6524, 6528, 6523, 6525, 6526, 6522, 21298, 21301, 21304] },
  { page: 'Shayzien Armour', re: /shayzien/i, combat: true, every: 60 / 5, order: null }, // one piece every 12 min, tier 1 to 5 (the log page's own order)
  { page: 'Miscellaneous', re: /lizardman (caves|temple)/i, combat: true, kph: 60, drops: [[13576, 3000]] } // shamans: the Dragon warhammer
];
function placeFor(txt) { return PLACES.find(p => p.re.test(txt || '')) || null; }
// rolls a table of [[id, 1 in N]] for k kills
function rollList(list, kills, rng) { const got = []; for (const [id, n] of list) { const p = 1 - Math.pow(1 - 1 / n, kills); if (rng() < p) got.push(id); } return got; }
function slayerTick(s, mins, rng = Math.random) { // returns item ids
  const g = s.gear || (s.gear = {}); g.slay = (g.slay || 0) + mins; const got = [];
  const W = SLAYER.reduce((a, x) => a + x[2], 0);
  while (g.slay >= 1) { g.slay -= 1; // one minute of a task, on a monster picked by share
    let r = rng() * W, m = SLAYER[0]; for (const x of SLAYER) { if (r < x[2]) { m = x; break; } r -= x[2]; }
    const kills = m[1] / 60; got.push(...rollList(m[3], kills, rng));
    if (rng() < kills / SUPERIOR && rng() < 1 / SUP_UNIQUE * 8) { const t = SUP_ITEMS.reduce((a, x) => a + x[1], 0); let q = rng() * t; for (const [id, w] of SUP_ITEMS) { if (q < w) { got.push(id); break; } q -= w; } }
    if (rng() < kills / BRIMSTONE) got.push(...rollList(BRIM_ITEMS, 1, rng));
  }
  return got;
}
// time at a place: returns [{ id, page }]. pageItems(page) gives the log page's items (for Shayzien's order)
function placeTick(s, place, mins, combat, pageItems, rng = Math.random) {
  const p = placeFor(place); if (!p || (p.combat && !combat)) return [];
  const g = s.gear || (s.gear = {}); g.place = g.place || {}; g.place[p.page] = (g.place[p.page] || 0) + mins; const out = [];
  if (p.drops) { while (g.place[p.page] >= 1) { g.place[p.page] -= 1; for (const id of rollList(p.drops, p.kph / 60, rng)) out.push({ id, page: p.page }); } return out; }
  const order = p.order || pageItems(p.page) || []; g.placeN = g.placeN || {};
  while (g.place[p.page] >= p.every && (g.placeN[p.page] || 0) < order.length) { g.place[p.page] -= p.every; out.push({ id: order[g.placeN[p.page] = (g.placeN[p.page] || 0) + 1, g.placeN[p.page] - 1], page: p.page }); }
  return out;
}

// ---- rates the Collection Log Luck plugin doesn't have yet (wiki, December 2026). Same shape as clog-rates.json: [source, chance, rolls]
// The Fractured Archive: a duo's personal unique chance (1 in 34), split by the uniques' weights out of 15.
const FA = 'FRACTURED_ARCHIVE_COMPLETIONS', FAU = 1 / 34;
const EXTRA_RATES = {
  34646: [[FA, 1 / 750, 1]], 34719: [[FA, FAU * 5 / 15, 1]], 34727: [[FA, FAU * 4 / 15, 1]], 34679: [[FA, FAU * 3 / 15, 1]], 34681: [[FA, FAU * 2 / 15, 1]], 34717: [[FA, FAU / 15, 1]],
  34675: [[FA, 1 / 56, 1]], 34677: [[FA, 1 / 56, 1]], 34673: [[FA, 1 / 56, 1]], 34671: [[FA, 1 / 56, 1]], 34669: [[FA, 55 / 330, 3]], 34722: [[FA, 1 / 15, 1]],
  30888: [['YAMA_KILLS', 1 / 2500, 1]], 30750: [['YAMA_KILLS', 1 / 600, 1]], 30753: [['YAMA_KILLS', 1 / 600, 1]], 30756: [['YAMA_KILLS', 1 / 600, 1]], 30759: [['YAMA_KILLS', 1 / 300, 1]],
  30765: [['YAMA_KILLS', 1 / 17, 1]], 30763: [['YAMA_KILLS', 1 / 33, 1]], 30803: [['YAMA_KILLS', 1 / 12, 1]]
};
const EXTRA_KTIME = { 'The Fractured Archive': 30 };

// ---- mega rares and Buddy loot keys (X: keep real rates, plus a key every hour of bossing with 1 in 50 for a mega rare)
const MEGA = [20997, 22486, 27277, 12819, 12827, 12823, 21043, 21003, 13652, 21018, 21021, 21024, 21015, 22324, 22481, 22326, 22327, 22328, 22477, 26219, 25975, 25985,
  27226, 27229, 27232, 26376, 26378, 26380, 26235, 26372, 26370, 24419, 24420, 24421, 24417, 24422, 24517, 24511, 24514, 13576, 27681, 26241, 26243, 26245, 30750, 30753, 30756,
  34681, 34717, 34727, 34719, 34679, 10350, 10348, 10346, 10352, 10334, 10330, 10332, 10336, 10342, 10338, 10340, 10344, 23336, 12437, 12422, 12424, 12426, 20014, 20011, 12389, 23185];
const KEY_MINS = 60, KEY_MEGA = 50;
const kstate = (s) => { const g = s.gear || (s.gear = {}); if (!g.keys) g.keys = { n: 0, t: 0, opened: 0, megas: 0 }; return g.keys; };
function keyTick(s, mins) { const k = kstate(s); k.t += mins; let got = 0; while (k.t >= KEY_MINS) { k.t -= KEY_MINS; k.n++; got++; } return got; }
// opens one key: { mega, id } (normals: a random unique from a random boss or raid page). pages: [{ name, items }] that roll
function openKey(s, pages, isPet, rng = Math.random) {
  const k = kstate(s); if (!(k.n > 0)) return null; k.n--; k.opened++;
  if (rng() < 1 / KEY_MEGA) { k.megas++; return { mega: true, id: MEGA[Math.floor(rng() * MEGA.length)] }; }
  const mega = new Set(MEGA), ok = pages.filter(p => p.items.some(i => !mega.has(i) && !isPet(i)));
  if (!ok.length) return { mega: false, id: null };
  const p = ok[Math.floor(rng() * ok.length)], items = p.items.filter(i => !mega.has(i) && !isPet(i));
  return { mega: false, id: items[Math.floor(rng() * items.length)], page: p.name };
}

const ALL_IDS = () => [...new Set([...Object.values(LADDER).flat().map(x => x[0]), ...OUTFITS.flatMap(o => o.items.map(x => x[0])), ...Object.values(CAPE_T).flatMap(t => [t - 1, t, t + 1]), 31288, 31290, 31292, ...MAX_CAPE,
  ...HOLIDAYS.flatMap(h => h.items.flatMap(i => [...i.ids, ...(i.pick || [])].map(x => x[0]))), ...PHATS, 962, ...QUESTS.map(x => x[0]), ...QP_CAPE.map(x => x[0]), ...DIARY_CAPE.map(x => x[0]),
  ...Object.values(DIARY).flatMap(b => Array.isArray(b) ? b : [b, b + 1, b + 2, b + 3]), ...CA_TIERS.flatMap(t => t[2].map(x => x[0])), ...MEGA, 23490])];

module.exports = { LADDER, WARDROBE_ONLY, OUTFITS, capes, cape, HOLIDAYS, holidayTick, holidayView, holidayItems, pullCracker, easter, accountRewards, questDone, SLAYER, slayerTick, placeTick, placeFor, PLACES,
  EXTRA_RATES, EXTRA_KTIME, MEGA, KEY_MINS, KEY_MEGA, keyTick, openKey, kstate, ALL_IDS };
