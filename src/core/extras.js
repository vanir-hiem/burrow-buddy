// 0.13.0: the desktop extras. Skill cape emotes, pets you've earned walking past, the raids light beam and random events.
// Every model comes from the game files RuneLite keeps on this PC (built by osrs-bake.js); nothing from the game ships with the app.
const { app } = require('electron');
const fs = require('fs');
const path = require('path');
const mascot = require('./mascot');
const store = require('./store');

// [cape item, emote animation, emote graphic]. The trimmed cape is the next item id and plays the same emote.
const CAPES = {
  attack: [9747, 4959, 823], strength: [9750, 4981, 828], defence: [9753, 4961, 824], ranged: [9756, 4973, 832], prayer: [9759, 4979, 829],
  magic: [9762, 4939, 813], runecraft: [9765, 4947, 817], hitpoints: [9768, 4971, 833], agility: [9771, 4977, 830], herblore: [9774, 4969, 835],
  thieving: [9777, 4965, 826], crafting: [9780, 4949, 818], fletching: [9783, 4937, 812], slayer: [9786, 4967, 1656], construction: [9789, 4953, 820],
  mining: [9792, 4941, 814], smithing: [9795, 4943, 815], fishing: [9798, 4951, 819], cooking: [9801, 4955, 821], firemaking: [9804, 4975, 831],
  woodcutting: [9807, 4957, 822], farming: [9810, 4963, 825], hunter: [9948, 5158, 907]
};
const OTHER = { 9813: ['Quest point cape', 4945, 816], 13068: ['Quest point cape', 4945, 816], 13069: ['Achievement diary cape', 2709, 323], 19476: ['Achievement diary cape', 2709, 323] };
const MAX = [13280, 13329, 13331, 13333, 13335, 13337, 20760, 21285, 21776, 21780, 21784, 21898, 24855];
function capeEmote(id) {
  for (const [sk, [c, seq, gfx]] of Object.entries(CAPES)) if (id === c || id === c + 1) return { skill: sk, seq, gfx };
  if (OTHER[id]) return { skill: OTHER[id][0], seq: OTHER[id][1], gfx: OTHER[id][2] };
  if (MAX.includes(id)) return { skill: 'Max cape', seq: 7121, gfx: 1286 };
  return null;
}
// add the worn cape's emote to a model job (eq slot 1 is the cape)
function withCape(job) {
  const c = job?.eq?.[1] > 0 ? capeEmote(job.eq[1]) : null; if (!c) return job;
  return { ...job, anims: { ...(job.anims || {}), cape: c.seq }, fx: { ...(job.fx || {}), cape: c.gfx } };
}

// ---- models for visitors (pets, random events) and the beam: built once per game update, kept on disk
const dir = () => path.join(app.getPath('userData'), 'mascot', 'extras');
const pending = new Map();
function built(name, job) {
  const cache = mascot.findCache(); if (!cache) return Promise.resolve({ ok: false, msg: "Couldn't find the game files." });
  const out = path.join(dir(), `${name}-${Math.round(cache.mtime)}.bbm`);
  if (fs.existsSync(out)) return Promise.resolve({ ok: true, file: out });
  if (pending.has(out)) return pending.get(out);
  const p = mascot.run({ ...job, cacheDir: cache.dir, out }).then(r => {
    pending.delete(out); if (!r.ok) return { ok: false, msg: r.msg };
    try { for (const f of fs.readdirSync(dir())) if (f.startsWith(name + '-') && path.join(dir(), f) !== out) fs.unlinkSync(path.join(dir(), f)); } catch {}
    return { ok: true, file: out, name: r.name };
  });
  pending.set(out, p); return p;
}
const npcModel = (id) => built(`npc${id | 0}`, { mode: 'npc', id: id | 0 });
// the light beam over loot in raids (RuneLite's Loot Beams use the same model): white, or purple for a rare
const BEAM = { white: 120, purple: 52038 };
const beamModel = (color) => built(`beam-${color}`, { mode: 'model', id: 5809, recolor: [[6371, BEAM[color] ?? BEAM.white]] });

// ---- pets: your collection log names the pet items; the game marks pet NPCs as followers
let followers = null;
async function followerList() {
  if (followers) return followers;
  const cache = mascot.findCache(); if (!cache) return [];
  const f = path.join(dir(), 'followers.json');
  try { const d = JSON.parse(fs.readFileSync(f, 'utf8')); if (d.cache === cache.mtime) return (followers = d.list); } catch {}
  const r = await mascot.run({ mode: 'followers', cacheDir: cache.dir }); if (!r.ok) return [];
  followers = r.followers; try { fs.mkdirSync(dir(), { recursive: true }); fs.writeFileSync(f, JSON.stringify({ cache: cache.mtime, list: followers })); } catch {}
  return followers;
}
// a few pet items whose follower has another name
const PET_ALIAS = { 'pet chaos elemental': 'chaos elemental jr.', 'pet dagannoth prime': 'dagannoth prime jr.', 'pet dagannoth rex': 'dagannoth rex jr.', 'pet dagannoth supreme': 'dagannoth supreme jr.',
  "pet kree'arra": "kree'arra jr.", 'pet general graardor': 'general graardor jr.', 'pet zilyana': 'zilyana jr.', "pet k'ril tsutsaroth": "k'ril tsutsaroth jr.", 'pet penance queen': 'penance pet',
  'tzrek-jad': 'tzrek-jad', 'jal-nib-rek': 'jal-nib-rek', 'rock golem': 'rock golem', 'pet kraken': 'kraken', 'pet smoke devil': 'smoke devil', 'pet dark core': 'dark core', 'pet snakeling': 'snakeling' };
async function pets(have = []) {
  const list = await followerList(), byName = new Map();
  for (const [id, n] of list) { const k = n.toLowerCase(); if (!byName.has(k)) byName.set(k, id); }
  const out = [];
  for (const name of have) {
    const k = String(name).toLowerCase(), want = PET_ALIAS[k] || k.replace(/^pet /, '');
    const id = byName.get(want) ?? byName.get(want + ' jr.') ?? [...byName.entries()].find(([n]) => n.startsWith(want))?.[1];
    if (id != null) out.push({ name, id });
  }
  return out;
}

// ---- random events: a visitor turns up now and then while you're not playing or streaming. Click them within 2 minutes.
// [npc, name, what they say, reward]. Rewards: lamp = 10 minutes of a skill you pick (in app), clue = a clue scroll,
// a piece of the event's outfit now and then (wearable in Dress him), otherwise a snack he eats.
const EVENTS = [
  [326, 'Genie', 'Ahem, master...', 'lamp'], [6750, 'Mysterious Old Man', 'Greetings, adventurer!', 'clue'],
  [5510, 'Sandwich lady', 'Sandwiches, lovely sandwiches!', 'food'], [322, 'Drunken Dwarf', "'Ere, matey, 'ave a kebab!", 'food'],
  [6748, 'Freaky Forester', 'Help me hunt a pheasant?', 'lederhosen'], [6747, 'Bee keeper', 'My bees have escaped!', 'beekeeper'],
  [312, 'Frog', 'Ribbit. Kiss the royal frog?', 'frog'], [307, 'Dr Jekyll', 'Care for a potion?', 'food'], [323, 'Strange plant', '...', 'food'],
  [375, 'Rick Turpentine', 'Stand and deliver... a gift!', 'food'], [390, 'Evil Bob', 'Meow. Purrhaps you need a holiday?', 'food'],
  [6755, 'Quiz Master', "It's time for the quiz!", 'lamp'], [12551, 'Count Check', 'Have you secured your account?', 'food']
];
const OUTFITS = { lederhosen: [6182, 6180, 6181], beekeeper: [25129, 25131, 25133, 25135, 25137], frog: [6188] };
const FOOD = { 'Sandwich lady': 'a baguette', 'Drunken Dwarf': 'a kebab', 'Dr Jekyll': 'a mystery potion', 'Strange plant': 'a strange fruit', 'Rick Turpentine': 'a bag of coins',
  'Evil Bob': 'a raw shrimp', 'Count Check': 'a warm feeling of account security' };
const ITEM_IDS = [2528, ...Object.values(OUTFITS).flat()];
function pickEvent(rng = Math.random) { const e = EVENTS[Math.floor(rng() * EVENTS.length)]; return { npc: e[0], name: e[1], line: e[2], reward: e[3], token: Math.random().toString(36).slice(2, 10), at: Date.now() }; }
// what a claimed event gives (character does the saving)
function reward(ev, character, rng = Math.random) {
  if (ev.reward === 'clue') { const tier = ['easy', 'medium', 'hard'][Math.floor(rng() * 3)]; character.giveClue(tier); return { kind: 'clue', tier, msg: `${ev.name} hands you a ${tier} clue scroll. Click it to open.` }; }
  if (ev.reward === 'lamp') return { kind: 'lamp', msg: `${ev.name} leaves a lamp. Pick a skill for 10 minutes of training.` };
  const set = OUTFITS[ev.reward];
  if (set) { const have = character.eventItems(), left = set.filter(id => !have.includes(id));
    if (left.length && rng() < 0.35) { const id = left[Math.floor(rng() * left.length)]; character.giveEventItem(id); return { kind: 'item', id, msg: `${ev.name} gives you a piece of their outfit! It's in Dress him now.` }; }
    return { kind: 'food', msg: `${ev.name} says thanks and wanders off.` }; }
  return { kind: 'food', msg: `${ev.name} gives you ${FOOD[ev.name] || 'a snack'}. Yum.` };
}

// ---- the beam: white after your first 99, purple after your first rare clue find or a new pet
function beamUnlocks({ count99 = 0, real99 = 0, rareFinds = 0, pets = 0 } = {}) {
  const st = store.get('extras.beam', null) || { pets0: pets };
  if (st.pets0 == null) st.pets0 = pets;
  const u = { white: count99 > 0 || real99 > 0, purple: rareFinds > 0 || pets > st.pets0 };
  store.set('extras.beam', st); return u;
}

module.exports = { built, CAPES, capeEmote, withCape, npcModel, beamModel, pets, followerList, EVENTS, pickEvent, reward, beamUnlocks, ITEM_IDS, OUTFITS };
