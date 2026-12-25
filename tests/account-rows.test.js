'use strict';
// One row for every boss, and WikiSync read again: the account page's rules, then the real watcher on invented answers. Nothing leaves this PC.
require('./no-electron');
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { bossKey, findBoss, killsOf, oneEach, mergeBosses, syncNews } = require('../src/core/account-rows');

const PAIRS = [["Calvar'ion", 'calvarion'], ["K'ril Tsutsaroth", 'kril_tsutsaroth'], ["Kree'arra", 'kreearra'], ["Vet'ion", 'vetion'], ["Phosani's Nightmare", 'phosanis_nightmare'], ['Tombs of Amascut: Expert Mode', 'tombs_of_amascut_expert'], ['TzKal-Zuk', 'tzkal_zuk']];

// the hiscores' own list
const HISCORES = ['Abyssal Sire', 'Alchemical Hydra', 'Amoxliatl', 'Araxxor', 'Artio', 'Barrows Chests', 'Bryophyta', 'Callisto', "Calvar'ion", 'Cerberus', 'Chambers of Xeric', 'Chambers of Xeric: Challenge Mode', 'Chaos Elemental', 'Chaos Fanatic', 'Commander Zilyana', 'Corporeal Beast', 'Crazy Archaeologist', 'Dagannoth Prime', 'Dagannoth Rex', 'Dagannoth Supreme', 'Deranged Archaeologist', 'Doom of Mokhaiotl', 'Duke Sucellus', 'General Graardor', 'Giant Mole', 'Grotesque Guardians', 'Hespori', 'Kalphite Queen', 'King Black Dragon', 'Kraken', "Kree'Arra", "K'ril Tsutsaroth", 'Lunar Chests', 'Mimic', 'Nex', 'Nightmare', "Phosani's Nightmare", 'Obor', 'Phantom Muspah', 'Sarachnis', 'Scorpia', 'Scurrius', 'Skotizo', 'Sol Heredit', 'Spindel', 'Tempoross', 'The Gauntlet', 'The Corrupted Gauntlet', 'The Hueycoatl', 'The Leviathan', 'The Royal Titans', 'The Whisperer', 'Theatre of Blood', 'Theatre of Blood: Hard Mode', 'Thermonuclear Smoke Devil', 'Tombs of Amascut', 'Tombs of Amascut: Expert Mode', 'TzKal-Zuk', 'TzTok-Jad', 'Vardorvis', 'Venenatis', "Vet'ion", 'Vorkath', 'Wintertodt', 'Yama', 'Zalcano', 'Zulrah'];

test('a boss both sources know is one row: rank from the hiscores, EHB from Wise Old Man', () => {
  const rows = mergeBosses(PAIRS.map(([name], i) => ({ name, score: 100 + i, rank: 900 + i })), Object.fromEntries(PAIRS.map(([, k], i) => [k, { kills: 100 + i, ehb: i + 0.5 }])));
  assert.equal(rows.length, PAIRS.length); assert.equal(rows.reduce((n, b) => n + b.kills, 0), 721, 'kills count once');
  PAIRS.forEach(([name], i) => { const b = rows.find((x) => x.name === name); assert.equal(b.rank, 900 + i, name); assert.equal(b.ehb, i + 0.5, name); });
  assert.equal(rows.find((b) => b.name === "Calvar'ion").boss, 'calvar_ion', 'the id goals were saved under');
});
test('a boss one source knows keeps its row, and what is no boss gets none', () => {
  assert.deepEqual(mergeBosses([{ name: 'Obor', score: 5, rank: -1 }, { name: 'Clue Scrolls (all)', score: 9, rank: 1 }, { name: 'Zulrah', score: -1, rank: -1 }], { the_leviathan: { kills: 7, ehb: 1 }, zulrah: { kills: -1 } }),
    [{ boss: 'the_leviathan', name: 'The Leviathan', kills: 7, rank: null, ehb: 1 }, { boss: 'obor', name: 'Obor', kills: 5, rank: null, ehb: null }]);
  assert.deepEqual(mergeBosses(null, null), []);
});
test('no two bosses the app knows share a key', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8');
  const lists = {
    art: [...read('panel/fe.js').match(/const BOSS = \{([\s\S]*?)\n  \};/)[1].matchAll(/(?:^|[\s,])([a-z]+): \[/g)].map((m) => m[1]),
    clan: [...read('watchers/clan.js').match(/const BOSSES = ([\s\S]*?\]);/)[1].matchAll(/\[(?:'[^']*'|"[^"]*"), '([a-z_]+)'/g)].map((m) => m[1]),
    hiscores: HISCORES,
  };
  for (const [name, list] of Object.entries(lists)) { assert.ok(list.length > 12, name); assert.equal(new Set(list.map(bossKey)).size, list.length, name); }
  for (const k of lists.art) assert.equal(bossKey(k), k, 'its picture is found by its key');
});
test('rows the released version kept twice become one', () => {
  const rows = oneEach([{ boss: 'calvarion', name: 'Calvarion', kills: 40, rank: null, ehb: 2 }, { boss: 'calvar_ion', name: "Calvar'ion", kills: 40, rank: 7 }, { boss: 'zulrah', name: 'Zulrah', kills: 90, rank: 3, ehb: 4 }]);
  assert.deepEqual(rows, [{ boss: 'zulrah', name: 'Zulrah', kills: 90, rank: 3, ehb: 4 }, { boss: 'calvar_ion', name: "Calvar'ion", kills: 40, rank: 7, ehb: 2 }]);
});
// the ids 0.44 and older saved: letters only, of the name on the row or of either source's id, and the raids' own
const letters = (s) => String(s).toLowerCase().replace(/[^a-z]/g, ''), womId = (n) => (/Expert Mode$/.test(n) ? 'tombs_of_amascut_expert' : n.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '_'));
test('a panel pinned to Today finds its boss, by every id an older version saved, from both sources and from each alone', () => {
  const names = [...HISCORES, 'A boss of the week after next'], scores = names.map((name, i) => ({ name, score: 10 + i, rank: 500 + i })), wom = Object.fromEntries(names.map((n, i) => [womId(n), { kills: 10 + i, ehb: 1 }]));
  const raids = [...fs.readFileSync(path.join(__dirname, '../src/panel/v17.js'), 'utf8').match(/const RAIDS = ([\s\S]*?\]);/)[1].matchAll(/\['([a-z]+)', '/g)].map((m) => m[1]); assert.equal(raids.length, 8);
  for (const [from, rows] of [['both', mergeBosses(scores, wom)], ['the hiscores', mergeBosses(scores, null)], ['Wise Old Man', mergeBosses(null, wom)]]) {
    names.forEach((n, i) => { for (const id of [letters(n), letters(womId(n))]) assert.equal(findBoss(rows, id)?.kills, 10 + i, `${from}: ${id}`); });
    for (const id of [...raids, 'tombsofamascutexpert']) assert.ok(findBoss(rows, id), `${from}: ${id}`);
  }
  assert.equal(findBoss(undefined, 'zulrah'), undefined);
});
test('a goal of the Space counts the kills whichever source answered', () => {
  const { numbers, goal } = require('../src/core/spaces'), have = (bosses, name) => goal(['kc', name, name, 50], numbers({ acct: { bosses } })).have;
  for (const name of ["Calvar'ion", 'TzTok-Jad', 'The Royal Titans']) for (const rows of [mergeBosses([{ name, score: 40, rank: 1 }], null), mergeBosses(null, { [womId(name)]: { kills: 40, ehb: 1 } })]) assert.equal(have(rows, name), 40, name);
});
test('what WikiSync says is new, in words', () => {
  const v = (quests, diaryDone, count) => ({ quests: { done: quests }, diaryDone, ca: { count } });
  assert.equal(syncNews(v(5, 3, 9), v(5, 3, 9)), 'Nothing new.'); assert.equal(syncNews(v(5, 3, 9), v(4, 3, 9)), 'Nothing new.');
  assert.equal(syncNews(v(5, 3, 9), v(6, 3, 9)), '1 quest is new.'); assert.equal(syncNews(v(5, 3, 9), v(7, 4, 9)), '2 quests and 1 diary are new.');
  assert.equal(syncNews(v(5, 3, 9), v(6, 5, 12)), '1 quest, 2 diaries and 3 combat tasks are new.');
  assert.equal(syncNews({}, v(6, 5, 1)), 'Read for the first time: 6 quests, 5 diaries and 1 combat task.');
});

// ---------- the watcher itself ----------
const stub = (file, exports) => { const f = require.resolve(file); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
// Nothing of a person: an invented name, and settings as 0.44 writes them (a boss goal's key is the hiscores' name with _, or what was typed)
const goal = (id, key, target = 100) => ({ id, kind: 'boss', key, target, label: '', done: false, at: 1 });
let cfg = { owner: { rsn: 'Sample Iron', accountType: 'ironman' }, iron: { goals: [goal('a', 'calvar_ion'), goal('b', 'calvarion'), goal('c', 'kree_arra'), goal('d', 'kreearra')], clogGoals: [{ name: 'Pet rock' }] } };
const mem = { 'acct.rates': { at: Date.now(), ehp: [], ehb: [{ boss: 'calvarion', rate: 50 }, { boss: 'kreearra', rate: 25 }] } };
stub('../src/core/config', { get: () => cfg, save: (p) => { cfg = { ...cfg, iron: { ...cfg.iron, ...p.iron } }; } });
stub('../src/core/store', { get: (k, d) => mem[k] ?? d, set: (k, v) => (mem[k] = v) });
const cheers = []; stub('../src/core/notify', { say: (...a) => cheers.push(a[2]) }); stub('../src/core/moments', { add() {} });
let net = {}; const asked = [];
stub('../src/core/util', { http: async (url, o = {}) => { const what = /wikisync|sync\.runescape/.test(url) ? 'sync' : /index_lite/.test(url) ? 'hiscores' : o.method === 'POST' ? 'update' : /gained/.test(url) ? 'gains' : /achievements/.test(url) ? 'ach' : 'wom'; asked.push(what); await new Promise((r) => setTimeout(r, 5));
  const a = net[what]; if (a instanceof Error) throw a; return structuredClone(a); } });
const SYNC = (done) => ({ timestamp: '2026-12-01T00:00:00Z', quests: Object.fromEntries(['One', 'Two', 'Three', 'Four'].map((n, i) => [n, i < done ? 2 : 0])), achievement_diaries: { Desert: { Easy: { complete: true, tasks: [true] } } }, combat_achievements: [1, 2] });
const full = () => ({ hiscores: { skills: [{ name: 'Overall', level: 1500, xp: 9e6, rank: 5 }, { name: 'Attack', level: 70, xp: 8e5, rank: 6 }], activities: [{ name: "Calvar'ion", score: 40, rank: 900 }, { name: "Kree'arra", score: 60, rank: 800 }] },
  wom: { updatedAt: '2026-12-01T00:00:00Z', latestSnapshot: { data: { skills: {}, bosses: { calvarion: { kills: 40, ehb: 0.8 }, kreearra: { kills: 60, ehb: 2.4 } } } } },
  gains: { data: { skills: {}, bosses: { calvarion: { kills: { gained: 10 } } } } }, sync: SYNC(1), ach: [], update: {} });
const account = require('../src/watchers/account'), fails = (status) => Object.assign(new Error(`HTTP ${status} from a.sample`), { status });

test('the watcher: one row a boss, and goals on either spelling find it, with the week and the hours', async () => {
  net = full(); const v = await account.tick(); assert.deepEqual(v.bosses.map((b) => [b.name, b.kills, b.rank, b.ehb]), [["Kree'arra", 60, 800, 2.4], ["Calvar'ion", 40, 900, 0.8]]); assert.ok(v.bosses[0].wiki);
  assert.deepEqual(v.gains.week.bosses, [{ boss: 'calvar_ion', name: "Calvar'ion", kills: 10 }]);
  const g = Object.fromEntries(v.goals.list.map((x) => [x.id, x])); assert.deepEqual(['a', 'b', 'c', 'd'].map((k) => g[k].have), [40, 40, 60, 60]);
  for (const k of ['a', 'b']) { assert.equal(g[k].etaHours, 60 / 50, k); assert.equal(g[k].paceWeeks, 6, k); assert.match(g[k].text, /^Calvar'ion: 40/); } assert.equal(g.c.etaHours, 40 / 25);
  assert.deepEqual(cfg.iron.goals.map((x) => x.key), ['calvar_ion', 'calvarion', 'kree_arra', 'kreearra'], 'the settings are not rewritten'); assert.ok(v.syncReadAt > Date.now() - 5000);
});
test('WikiSync alone: new figures, its own time, one request for two presses, and nothing else is asked', async () => {
  net.sync = SYNC(3); asked.length = 0; const was = account.get(); await new Promise((r) => setTimeout(r, 5)); const [a, b] = await Promise.all([account.sync(), account.sync()]);
  assert.deepEqual(a, { ok: true, msg: '2 quests are new.' }); assert.deepEqual(b, a); assert.deepEqual(asked, ['sync']); const v = account.get(); assert.equal(v.quests.done, 3); assert.ok(v.syncReadAt > was.syncReadAt); assert.equal(v.fetchedAt, was.fetchedAt);
  assert.equal(mem['acct.cache'].quests.done, 3, 'kept for the next start');
});
test('a failed read keeps the old figures and the old time, and says so', async () => {
  const was = account.get();
  for (const bad of [fails(500), fails(400), {}, 'no json']) { net.sync = bad; const r = await account.sync(); assert.equal(r.ok, false); assert.match(r.msg, /^[A-Z][^{}<>]*\.$/); assert.doesNotMatch(r.msg, /HTTP|a\.sample/); const v = account.get(); assert.equal(v.syncReadAt, was.syncReadAt); assert.deepEqual(v.quests, was.quests); }
  const v = await account.tick(); assert.equal(v.syncReadAt, was.syncReadAt); assert.deepEqual(v.quests, was.quests); assert.match(v.errors.wikisync, /last/);
});
test('Update Wise Old Man: two presses make one request, and a failure says so in words', async () => {
  net = full(); asked.length = 0; const [a] = await Promise.all([account.updateWom(), account.updateWom()]); assert.equal(a.ok, true); assert.equal(asked.filter((x) => x === 'update').length, 1); assert.equal(asked.filter((x) => x === 'hiscores').length, 1);
  net.update = fails(502); const was = account.get(), r = await account.updateWom(); assert.equal(r.ok, false); assert.doesNotMatch(r.msg, /HTTP/); assert.equal(account.get().total, was.total); net.update = fails(429); assert.match((await account.updateWom()).msg, /minute/);
});
test('Update waits for a reading that began before it, then reads again, and promises nothing it could not read', async () => {
  net = full(); asked.length = 0; const early = account.tick(), r1 = await account.updateWom(); await early; assert.equal(r1.ok, true); assert.deepEqual(['update', 'wom', 'hiscores'].map((w) => asked.filter((x) => x === w).length), [1, 2, 2]);
  net.wom = fails(500); const r = await account.updateWom(); assert.equal(r.ok, false); assert.match(r.msg, /updated, but/);
});
test('a goal of a thousand and more has its thousands mark', () => { const g = account._progress({ id: 'x', kind: 'boss', key: 'zulrah', target: 2000 }, { ready: true, bosses: [{ boss: 'zulrah', name: 'Zulrah', kills: 1111 }] }); assert.equal(g.text, 'Zulrah: 1,111 / 2,000 kills'); });
test('another account does not get this one\'s WikiSync, also when it is switched in the middle', async () => {
  net = full(); const slow = account.tick(); cfg = { ...cfg, owner: { rsn: 'Sample Two', accountType: 'regular' } }; net.sync = fails(400); await slow; assert.notEqual(account.get().rsn, 'Sample Two', 'the first one\'s answers are not filed under the second name');
  const v = await account.tick(); assert.equal(v.rsn, 'Sample Two'); assert.equal(v.quests, null); assert.equal(v.syncReadAt, null); assert.doesNotMatch(v.errors.wikisync, /last/);
});
test('no name set: nothing is asked', async () => {
  cfg = { ...cfg, owner: { rsn: '', accountType: 'ironman' } }; asked.length = 0; const r = await account.sync(); assert.equal(r.ok, false); assert.deepEqual(asked, []);
});

test('a boss that is not in the list is not ranked, and with no list nothing is known: never 0', () => {
  const list = [{ boss: 'vorkath', name: 'Vorkath', kills: 1234 }, { boss: 'zulrah', name: 'Zulrah', kills: 0 }];
  assert.deepEqual(['vorkath', 'zulrah', 'chambers_of_xeric'].map((k) => killsOf(list, k)), ['1,234', '0', 'Not ranked']);
  assert.deepEqual([killsOf([], 'vorkath'), killsOf(undefined, 'vorkath')], ['Not known', 'Not known']);
});
