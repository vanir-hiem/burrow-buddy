// The hiscores say "Calvar'ion", Wise Old Man says calvarion: one boss, one row. Loaded as a plain script by panel.html and by the tests.
((root) => {
const NOT_BOSSES = /league|deadman|bounty|clue|last man|lms|pvp arena|soul wars|rifts|colosseum glory|collections logged/i;
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const nice = (s) => String(s).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).replace(/\bOf\b/g, 'of').replace(/\bThe\b/g, 'the').replace(/^the /, 'The ');

// letters and digits only: how a boss from one source is found in another
const bossKey = (name) => String(name ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^(tombsofamascutexpert)$/, '$1mode'); // the one boss Wise Old Man calls by a shorter name
// The row a saved id or a name of either source means
const findBoss = (rows, id) => { const k = bossKey(id); return (rows || []).find((b) => bossKey(b.boss) === k || bossKey(b.name) === k); };
// The first row of a boss gives its id and name, a later one only fills in what that one does not know. One without an EHB came from the hiscores
function oneEach(rows) {
  const by = new Map();
  for (const b of [...rows].sort((a, b) => ('ehb' in a) - ('ehb' in b))) { const k = bossKey(b.boss), was = by.get(k); by.set(k, was ? { ...b, ...was, rank: was.rank ?? b.rank ?? null, ehb: was.ehb ?? b.ehb ?? null } : b); }
  return [...by.values()].map((b) => ({ ...b, ehb: b.ehb ?? null })).sort((a, b) => b.kills - a.kills);
}
const mergeBosses = (activities, womBosses) => oneEach([
  ...(activities || []).filter((a) => !NOT_BOSSES.test(a.name) && a.score > 0).map((a) => ({ boss: slug(a.name), name: a.name, kills: a.score, rank: a.rank > 0 ? a.rank : null })),
  ...Object.entries(womBosses || {}).filter(([, b]) => b.kills > 0).map(([k, b]) => ({ boss: k, name: nice(k), kills: b.kills, rank: null, ehb: b.ehb ?? null })),
]);

// before, after: the account as it was and as it is now
function syncNews(before, after) {
  const of = (v) => [v?.quests?.done, v?.diaryDone, v?.ca?.count], was = of(before), now = of(after), NAMES = [['quest', 'quests'], ['diary', 'diaries'], ['combat task', 'combat tasks']];
  const say = (list) => { const w = list.map((n, i) => (n > 0 ? `${n} ${NAMES[i][n > 1 ? 1 : 0]}` : '')).filter(Boolean); return w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w.at(-1)}` : w[0] || ''; };
  if (was.every((n) => n == null) && say(now)) return `Read for the first time: ${say(now)}.`;
  const more = now.map((n, i) => (n == null || was[i] == null ? 0 : n - was[i])), words = say(more);
  return words ? `${words} ${more.reduce((a, n) => a + Math.max(0, n), 0) > 1 ? 'are' : 'is'} new.` : 'Nothing new.';
}

// A boss's kills in words. The hiscores list a boss only from a rank on, so one that is not in the list is not the same as no kills.
const killsOf = (list, name) => { const b = findBoss(list, name); return b?.kills != null ? Number(b.kills).toLocaleString('en-US') : list?.length ? 'Not ranked' : 'Not known'; };

const api = { bossKey, findBoss, killsOf, oneEach, mergeBosses, syncNews };
if (typeof module === 'object') module.exports = api; else root.AccountRows = api;
})(globalThis);
