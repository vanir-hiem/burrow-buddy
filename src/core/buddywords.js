// The Buddy page's sentences and what fits a filter, apart from the page so they can be tested. Loaded as a plain script by panel.html and by the tests.
((root) => {
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const list = (w) => (w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w.at(-1)}` : w[0] || '');

// one of his latest moments: what it was, and what more there is to say. item(id) gives an item's name, n(x) writes a number
function moment(r, item, n = (x) => (x || 0).toLocaleString('en-US')) {
  if (r.type === 'level') return [`${cap(r.skill)} level ${r.level}`, ''];
  if (r.type === 'clog') return [`New ${r.pet ? 'pet' : 'collection log item'}: ${r.name}`, ''];
  if (r.type === 'outfit' || r.type === 'holiday') return [`${r.name} unlocked`, ''];
  if (r.type === 'casket') return [`${cap(r.tier)} casket`, list([`${n(r.worth)} coins`, ...(r.rares || []).map(item)])];
  if (r.type === 'reward') return [`${cap(r.tier)} clue`, `for ${r.why || 'a clan event'}`];
  if (r.type === 'key') return ['Loot key', !r.id ? 'an empty chest' : r.mega ? `a mega rare, ${item(r.id)}` : item(r.id)];
  return ['', ''];
}

// what he is up to. long(minutes) and ago(time) write a time
function doing(V, long, ago, at = Date.now()) {
  const s = V.session, now = V.now || {}, last = V.lastSession;
  if (!s?.live) return last ? `Resting, played ${ago(last.last)}` : 'Waiting for you to play';
  return `${now.boss ? `Fighting at ${now.boss}` : now.skill === 'combat' ? 'Fighting' : now.skill ? `Training ${cap(now.skill)}` : 'Playing'}, ${long((at - s.start) / 60e3)}`;
}

const KINDS = ['All', 'Weapons', 'Armour', 'Skilling', 'Outfits', 'Capes and jewellery', 'Skill capes', 'Quests and diaries', 'Holidays', 'Clue finds', 'Collection log'];
const TOOL = /axe|pickaxe|lumberjack|prospector|angler|harpoon|net|chef|cooking/i;
// u: { slot, why } of something he may wear. from: names of the outfits, ids of the account's rewards, names of the log's pages
const inKind = (kind, u, name, from) => (({ All: () => true, Weapons: () => u.slot === 3 && !TOOL.test(name), Armour: () => [0, 4, 5, 7, 9, 10].includes(u.slot) && !TOOL.test(name) && !/clue/.test(u.why), Skilling: () => TOOL.test(name), Outfits: () => from.outfits.has(u.why),
  'Capes and jewellery': () => [1, 2, 12].includes(u.slot), 'Skill capes': () => / 99$/.test(u.why), 'Quests and diaries': () => from.account.has(u.id), Holidays: () => u.why === 'Holiday', 'Clue finds': () => /clue|treasure trails/i.test(u.why), 'Collection log': () => from.pages.has(u.why) })[kind] || (() => false))();
const matches = (q, u, name) => `${name} ${u.why}`.toLowerCase().includes(q.trim().toLowerCase());

const api = { moment, doing, KINDS, inKind, matches };
if (typeof module === 'object') module.exports = api; else root.BuddyWords = api;
})(globalThis);
