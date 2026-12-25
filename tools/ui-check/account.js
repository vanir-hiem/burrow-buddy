// Your account on invented data, in each of its states, for check.js and the pictures: node only, nothing here is anyone's.
const now = Date.now(), H = 3600e3, DAY = 24 * H, iso = (t) => new Date(t).toISOString(), wiki = (n) => `https://oldschool.runescape.wiki/?search=${encodeURIComponent(n)}`;
const nice = (s) => s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const XP = [0]; for (let n = 1, s = 0; n < 100; n++) { s += Math.floor(n + 300 * 2 ** (n / 7)); XP.push(Math.floor(s / 4)); }
const LEVELS = { attack: 87, hitpoints: 89, mining: 68, strength: 91, agility: 62, smithing: 73, defence: 83, herblore: 75, fishing: 79, ranged: 84, thieving: 81, cooking: 92, prayer: 74, crafting: 80, firemaking: 85, magic: 95, fletching: 99, woodcutting: 76, runecraft: 57, slayer: 82, farming: 88, construction: 77, hunter: 99, sailing: 52 };
const skills = Object.entries(LEVELS).map(([skill, level], i) => { const xp = level === 99 ? 13034431 + i * 77777 : Math.round(XP[level - 1] + (XP[level] - XP[level - 1]) * (i % 7 + 1) / 9); return { skill, name: nice(skill), level, xp, rank: 200000 + i * 1357, toNext: level === 99 ? 0 : XP[level] - xp, to99: Math.max(0, 13034431 - xp), wiki: wiki(nice(skill)) }; });
const BOSSES = [['Zulrah', 1111], ['Vorkath', 777], ['Wintertodt', 333], ['Barrows Chests', 234], ['Kraken', 221], ['Chambers of Xeric', 111], ['Tempoross', 99], ['Dagannoth Rex', 88], ['Dagannoth Prime', 77], ['Dagannoth Supreme', 66], ['Cerberus', 55], ['The Corrupted Gauntlet', 44], ['Calvar\'ion', 37], ['Kree\'Arra', 29], ['Tombs of Amascut: Expert Mode', 26], ['Phosani\'s Nightmare', 22], ['Spindel', 18], ['TzTok-Jad', 9], ['Theatre of Blood', 8], ['A boss of the week after next', 6]];
const bosses = BOSSES.map(([name, kills], i) => ({ boss: name.toLowerCase().replace(/[^a-z0-9]+/g, '_'), name, kills, rank: i % 6 === 5 ? null : 71000 + i * 1234, ehb: i % 4 === 3 ? null : kills / 30, wiki: wiki(name) }));
const gain = (k) => ({ xp: 2222222 * k, ehp: 5.5 * k, ehb: 1.5 * k, clogs: 7 * k, skills: [['slayer', 777000, 1], ['thieving', 654321, 1], ['farming', 432100, 0], ['construction', 234567, 3], ['magic', 124234, 0]].map(([skill, xp, levels]) => ({ skill, name: nice(skill), xp: xp * k, levels: levels * k })), bosses: [{ boss: 'kraken', name: 'Kraken', kills: 45 * k }, { boss: 'zulrah', name: 'Zulrah', kills: 9 * k }] });
const goal = (id, kind, key, text, pct, more = {}) => ({ id, kind, key, text, pct, need: null, done: false, etaHours: null, paceWeeks: null, ...more });
const TIERS = ['Easy', 'Medium', 'Hard', 'Elite'];
const crafting = skills.find((s) => s.skill === 'crafting'), sum = (k) => skills.reduce((n, s) => n + s[k], 0);
const full = {
  ready: true, rsn: 'Sample Iron', type: 'ironman', fetchedAt: now, womUpdated: iso(now - 3 * DAY), syncAt: iso(now), syncReadAt: now - 6 * 60e3, total: sum('level'), totalXp: sum('xp'), totalRank: 123456, combat: 104, ehp: 543.2, ehb: 12.3, ehpRank: 234567, ttm: 1450, tt200m: 12345,
  maxPct: 100 - sum('to99') / 3128263.44, xpToMax: sum('to99'), maxTotal: 2376, count99: 2, errors: {}, skills, bosses, clues: [['all', 333], ['beginner', 21], ['easy', 66], ['medium', 101], ['hard', 99], ['elite', 44], ['master', 2]].map(([name, score], i) => ({ name, score, rank: i === 6 ? null : 12345 + i * 1111 })), clog: { count: 555, rank: 45678 },
  quests: { done: 171, total: 200, started: ['Desert Treasure II, The Fallen Empire', 'Song of the Elves'], notStarted: Array.from({ length: 27 }, (_, i) => `A quest nobody wrote, part ${i + 1}`) },
  diaries: ['Ardougne', 'Desert', 'Falador', 'Fremennik', 'Kandarin', 'Karamja', 'Kourend & Kebos', 'Lumbridge & Draynor', 'Morytania', 'Varrock', 'Western Provinces', 'Wilderness'].map((area, i) => ({ area, tiers: TIERS.map((tier, n) => ({ tier, of: 10 + n, got: n * 12 + i < 29 ? 10 + n : i % 9, done: n * 12 + i < 29 })) })), diaryDone: 29, diaryOf: 48, ca: { count: 321, ids: [] },
  gains: { day: { ...gain(0.1), skills: [], bosses: [] }, week: gain(1), month: gain(4) }, links: { wom: 'https://one.example/', hiscores: 'https://two.example/', temple: 'https://three.example/', clog: 'https://four.example/' },
  goals: { list: [goal('g1', 'skill', 'crafting', `Crafting 80 → 99, ${crafting.to99.toLocaleString('en-US')} XP to go`, 12, { need: 99, icon: 'skills/crafting.png', etaHours: 77, paceWeeks: 8.3 }), goal('g2', 'boss', 'zulrah', 'Zulrah: 1,111 / 2,000 kills', 55.5, { need: 2000, etaHours: 33, ownRate: true, rate: { n: 27 } }), goal('g3', 'quest', 'Song of the Elves', 'Song of the Elves (started)', 50), goal('g4', 'custom', '', 'Fire cape', 100, { done: true })], next: null },
};
const NAMES = { overview: 'Overview', skills: 'Skills', bosses: 'Bosses', clog: 'Clog', progress: 'Progress' }, regular = { ...full, type: 'regular', rsn: 'Sample Regular Name', combat: 97, womUpdated: null };
const noSync = { ...full, syncAt: null, syncReadAt: null, quests: null, diaries: null, ca: null, diaryDone: null, diaryOf: null, errors: { wikisync: 'WikiSync: 404' }, goals: { list: [], next: { text: 'Thieving 81 → 85, 1,010,101 XP to go' } }, gains: {} };
const none = { ready: false, rsn: '', errors: { setup: 'Set your RSN in Settings, General.' } }, failed = { ...full, womUpdated: iso(now - 9 * DAY), errors: { hiscores: 'timed out', wom: 'status 500', wikisync: 'timed out' } };
const temple = { ready: true, at: now - 12 * 60e3, source: 'TempleOSRS', errors: {}, got: 555, of: 1700, tabs: [['Bosses', 180, 338], ['Raids', 9, 66], ['Clues', 150, 661], ['Minigames', 86, 248], ['Other', 130, 425]].map(([tab, got, of]) => ({ tab, got, of, pages: [{ page: `${tab}, a first page`, got: 2, of: 4, missing: ['Dragon warhammer', 'Trident of the seas (full)'] }, { page: `${tab}, a finished page`, got: 3, of: 3, missing: [] }] })), pets: { have: ['Beaver', 'Tangleroot', 'Vorki'], of: 62 }, recent: [] };
const iron = { timers: [], patches: [], daily: [], weekly: [], clog: [{ name: 'Dragon warhammer', got: false }, { name: 'Pet rock', got: true, at: now - 2 * DAY }, { name: 'An item with a name that is longer than its row is wide', got: false }] };
const moments = [['level', 'Crafting level 80'], ['clog', 'New collection log slot: Uncut onyx'], ['pet', 'PET!'], ['boss', 'Zulrah kill #1100'], ['achievement', '200 Kraken kills'], ['drop', 'Drop: Tanzanite fang']].map(([kind, title], i) => ({ id: 'm' + i, kind, title, at: now - i * 7 * H, source: i % 2 ? 'temple' : 'wom', ...(i === 1 && { sharedAt: now }) }));

// puts it in the page, the way the app does when it has read something
const fill = (p, v = full, more = {}) => p.js(`(()=>{const put=(t,v)=>{data[t]=v;R[t]?.(v)};put('temple',${JSON.stringify(more.temple || temple)});put('iron',${JSON.stringify(more.iron || iron)});put('runelite',{slayer:{task:'Cave krakens',left:40,initial:125,streak:23,points:345},session:{start:${now}-${H}},sessions:{weekCount:3,weekMins:456}});put('account',${JSON.stringify(v)});put('moments',${JSON.stringify(moments)});return 1})()`);
// Every state, at every width: say(name, page, width).
async function states(look, say, widths, { height = 1000, only, art = false } = {}) {
  const { start, wait } = require('./start'), a = await start({ skin: look, art });
  try {
    const p = await a.panel(), js = p.js, press = (sel) => js(`document.querySelector(${JSON.stringify(sel)}).click()`), type = (sel, w) => js(`(f=>{f.value=${JSON.stringify(w)};f.dispatchEvent(new Event('input',{bubbles:true}))})(document.querySelector(${JSON.stringify(sel)}))`);
    const tell = async (n) => { if (only && !only.test(n)) return; for (const w of widths) { await p.send('Emulation.setDeviceMetricsOverride', { width: w, height, deviceScaleFactor: 1, mobile: false }); await js("document.querySelector('main').scrollTo(0,0)"); await wait(400); await say(n, p, w); } };
    await p.until("!document.documentElement.classList.contains('booting')");
    await js("showTab('iron')"); await fill(p); const go = (s) => press(`#iron-nav [data-isub=${s}]`);
    for (const s of Object.keys(NAMES)) { await go(s); await tell(NAMES[s]); }
    await go('overview'); await press('#ir-gedit'); await tell('Overview, editing the goals'); await press('#ir-gedit');
    await go('skills'); await press('#skview [data-v=table]'); await tell('Skills as a table'); await press('#skview [data-v=grid]');
    await go('bosses'); await press('#bochips [data-bf=Slayer]'); await tell('Bosses, only Slayer'); await press('#bochips [data-bf=All]'); await type('#bosearch', 'zzzz'); await tell('Bosses, no match'); await type('#bosearch', '');
    await go('clog'); await press('#tp-clog .bu-head'); await press('#ir-hedit'); await tell('Clog, a category open'); await press('#ir-hedit'); await press('#tp-clog .bu-head'); await go('progress'); await press('#fe-quests .bu-head'); await press('#gseg [data-g=day]'); await tell('Progress, not started'); await press('#gseg [data-g=week]');
    for (const [n, v] of [['no WikiSync', noSync], ['not an ironman', regular], ['a failed update', failed]]) { await fill(p, v); for (const s of n === 'no WikiSync' ? ['overview', 'progress'] : ['overview']) { await go(s); await tell(`${NAMES[s]}, ${n}`); } }
    await fill(p, none, { temple: {}, iron: { ...iron, clog: [] } }); await go('overview'); await tell('No account');
  } finally { await a.clean(); }
}
module.exports = { full, noSync, regular, failed, none, temple, iron, moments, fill, states };
