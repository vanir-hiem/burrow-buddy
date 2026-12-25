// The Buddy page's words and filters, and what he may keep on.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), Module = require('node:module');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'buddy-')), load = Module._load;
Module._load = function (id, ...a) { return id === 'electron' ? { app: { getPath: () => dir }, safeStorage: { isEncryptionAvailable: () => false } } : load.call(this, id, ...a); };
const character = require('../src/core/character'), W = require('../src/core/buddywords'); Module._load = load;
require('../src/core/store').init(); test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
const item = (id) => ({ 5: 'Sample hat', 6: 'Sample boots' })[id];

test('every kind of moment has words, those of a holiday and a loot key too', () => {
  const say = (r) => W.moment(r, item).filter(Boolean).join(': ');
  assert.equal(say({ type: 'level', skill: 'fishing', level: 12 }), 'Fishing level 12');
  assert.equal(say({ type: 'clog', name: 'Sample hat' }), 'New collection log item: Sample hat'); assert.equal(say({ type: 'clog', pet: true, name: 'Rocky' }), 'New pet: Rocky');
  assert.equal(say({ type: 'outfit', name: 'Sample outfit' }), 'Sample outfit unlocked'); assert.equal(say({ type: 'holiday', name: 'Santa hat' }), 'Santa hat unlocked');
  assert.equal(say({ type: 'casket', tier: 'easy', worth: 1234 }), 'Easy casket: 1,234 coins'); assert.equal(say({ type: 'casket', tier: 'hard', worth: 99, rares: [5, 6] }), 'Hard casket: 99 coins, Sample hat and Sample boots');
  assert.equal(say({ type: 'reward', tier: 'elite' }), 'Elite clue: for a clan event');
  assert.equal(say({ type: 'key', id: 5 }), 'Loot key: Sample hat'); assert.equal(say({ type: 'key', id: 6, mega: true }), 'Loot key: a mega rare, Sample boots'); assert.equal(say({ type: 'key', id: null }), 'Loot key: an empty chest');
  assert.deepEqual(W.moment({ type: 'something new' }, item), ['', '']);
});
test('what he is up to', () => {
  const long = (m) => `${Math.round(m)} min`, ago = () => '2 days ago', at = 60 * 60e3, live = { live: true, start: 0 };
  assert.equal(W.doing({}, long, ago), 'Waiting for you to play'); assert.equal(W.doing({ lastSession: { last: 1 } }, long, ago), 'Resting, played 2 days ago');
  assert.equal(W.doing({ session: live, now: { skill: 'fishing' } }, long, ago, at), 'Training Fishing, 60 min'); assert.equal(W.doing({ session: live, now: { skill: 'combat', boss: 'Zulrah' } }, long, ago, at), 'Fighting at Zulrah, 60 min');
  assert.equal(W.doing({ session: live, now: { skill: 'combat' } }, long, ago, at), 'Fighting, 60 min'); assert.equal(W.doing({ session: live, now: {} }, long, ago, at), 'Playing, 60 min');
});
test('each kind of gear, and a search in the name and where it came from', () => {
  const from = { outfits: new Set(['Sample outfit']), account: new Set([9]), pages: new Set(['Zulrah', 'Hard Treasure Trails']) }, kinds = (u, name) => W.KINDS.filter((k) => W.inKind(k, { id: 1, why: '', ...u }, name, from));
  assert.deepEqual(kinds({ slot: 3, why: 'Attack 40' }, 'Rune scimitar'), ['All', 'Weapons']); assert.deepEqual(kinds({ slot: 3, why: 'Woodcutting 41' }, 'Rune axe'), ['All', 'Skilling']);
  assert.deepEqual(kinds({ slot: 0, why: 'Sample outfit' }, 'Sample hood'), ['All', 'Armour', 'Outfits']); assert.deepEqual(kinds({ slot: 1, why: 'Fishing 99' }, 'Fishing cape'), ['All', 'Capes and jewellery', 'Skill capes']);
  assert.deepEqual(kinds({ slot: 9, id: 9, why: 'A quest' }, 'Sample gloves'), ['All', 'Armour', 'Quests and diaries']); assert.deepEqual(kinds({ slot: 0, why: 'Holiday' }, 'Santa hat'), ['All', 'Armour', 'Holidays']);
  assert.deepEqual(kinds({ slot: 4, why: 'Hard Treasure Trails' }, 'Sample robe'), ['All', 'Armour', 'Clue finds', 'Collection log']);
  assert.ok(W.matches(' RUNE ', { why: '' }, 'Rune axe')); assert.ok(W.matches('fishing', { why: 'Fishing 99' }, 'Sample cape')); assert.ok(!W.matches('dragon', { why: 'Fishing 99' }, 'Sample cape'));
});
test('dressing him keeps what he has on while the account it came from is not read yet, and gives nothing he has not got', () => {
  const s = character._state(); s.idle = Array(14).fill(-1); s.idle[1] = 13069; character._save(s); // an achievement diary cape
  const eq = s.idle.slice(); eq[9] = 1059; eq[3] = 4151; eq[0] = 13069; const on = character.setIdle(eq);
  assert.equal(on[1], 13069, 'the cape stays'); assert.equal(on[9], 1059, 'starter gloves'); assert.equal(on[3], -1, 'a whip is not his yet'); assert.equal(on[0], -1, 'a cape is no hat');
  assert.equal(character.setIdle({ ...on, 1: -1 })[1], -1); assert.equal(character.setIdle({ ...on, 1: 13069 })[1], -1, 'taken off, it needs the account again');
});
test('no two things on the page share an id: the birthday name got the name of the buddy', () => {
  const html = fs.readFileSync(path.join(__dirname, '../src/panel/panel.html'), 'utf8'), ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.filter((x, i) => ids.indexOf(x) !== i), []);
});
