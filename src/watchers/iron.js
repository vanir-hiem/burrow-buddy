// Ironman life: farm run timers, daily/weekly chores and collection log goals.
const config = require('../core/config');
const notify = require('../core/notify');
const store = require('../core/store');

// 0.13.0: every patch type, each with the crops you can plant there: [name, grow minutes, item id for its picture].
// Grow times are from the OSRS Wiki (Seeds page, December 2026). The first five keep their old ids so RuneLite sync still finds them.
const PATCHES = [
  ['birdhouse', 'Birdhouses', 'skills/hunter.png', [['Birdhouses', 50, 5070]], ['Birdhouses are full! Fossil Island awaits. Seeds in, nests out.', 'Birdhouse run time. Free Hunter XP and bird nests, the ironman way.']],
  ['herbs', 'Herbs', 'skills/herblore.png', [['Guam', 80, 199], ['Marrentill', 80, 201], ['Tarromin', 80, 203], ['Harralander', 80, 205], ['Goutweed', 80, 3261], ['Ranarr', 80, 207], ['Toadflax', 80, 3049], ['Irit', 80, 209], ['Avantoe', 80, 211], ['Kwuarm', 80, 213], ['Snapdragon', 80, 3051], ['Huasca', 80, 30097], ['Cadantine', 80, 215], ['Lantadyme', 80, 2485], ['Dwarf weed', 80, 217], ['Torstol', 80, 219]], ["Herbs are grown! Go pick them before the Grand Exchange... oh wait. You can't. Pick them anyway.", "Herb run ready. Ranarr money, but it's potion money because IRONMAN."]],
  ['seaweed', 'Giant seaweed', 'skills/crafting.png', [['Giant seaweed', 40, 21504]], ['Giant seaweed is ready. Glass for days.']],
  ['trees', 'Trees', 'skills/woodcutting.png', [['Oak', 160, 1521], ['Willow', 240, 1519], ['Maple', 320, 1517], ['Yew', 400, 1515], ['Magic', 480, 1513]], ['Your trees are fully grown. Check health, collect XP, feel smug.']],
  ['fruit', 'Fruit trees', 'skills/farming.png', [['Apple', 960, 1955], ['Banana', 960, 1963], ['Orange', 960, 2108], ['Curry', 960, 5970], ['Pineapple', 960, 2114], ['Papaya', 960, 5972], ['Palm', 960, 5974], ['Dragonfruit', 960, 22929]], ['Fruit trees are done! Palm trees, papayas, all that sweet Farming XP.']],
  ['allot', 'Allotments', 'skills/farming.png', [['Potato', 40, 1942], ['Onion', 40, 1957], ['Cabbage', 40, 1965], ['Tomato', 40, 1982], ['Sweetcorn', 60, 5986], ['Strawberry', 60, 5504], ['Watermelon', 80, 5982], ['Snape grass', 70, 231]]],
  ['flower', 'Flowers', 'skills/farming.png', [['Marigold', 20, 6010], ['Rosemary', 20, 6014], ['Nasturtium', 20, 6012], ['Woad', 20, 1793], ['Limpwurt', 20, 225], ['White lily', 20, 22932]]],
  ['hops', 'Hops', 'skills/farming.png', [['Barley', 40, 6006], ['Hammerstone', 40, 5994], ['Asgarnian', 50, 5996], ['Jute', 50, 5931], ['Yanillian', 60, 5998], ['Flax', 60, 1779], ['Krandorian', 70, 6000], ['Wildblood', 80, 6002]]],
  ['bush', 'Bushes', 'skills/farming.png', [['Redberry', 100, 1951], ['Cadavaberry', 120, 753], ['Dwellberry', 140, 2126], ['Jangerberry', 160, 247], ['Whiteberry', 160, 239], ['Poison ivy', 160, 6018]]],
  ['hard', 'Hardwood trees', 'skills/woodcutting.png', [['Teak', 4480, 6333], ['Mahogany', 5120, 6332], ['Camphor', 5120, 32904], ['Ironwood', 5120, 32907], ['Rosewood', 5760, 32910]]],
  ['coral', 'Coral nurseries', 'skills/farming.png', [['Elkhorn', 160, 31481], ['Pillar', 160, 31484], ['Umbral', 160, 31487]]],
  ['cactus', 'Cactus', 'skills/farming.png', [['Cactus', 560, 6016], ['Potato cactus', 70, 3138]]],
  ['mush', 'Mushroom', 'skills/farming.png', [['Bittercap', 240, 6004]]],
  ['bella', 'Belladonna', 'skills/farming.png', [['Belladonna', 320, 2398]]],
  ['grape', 'Grapes', 'skills/farming.png', [['Grapes', 35, 1987]]],
  ['calq', 'Calquat', 'skills/farming.png', [['Calquat', 1280, 5980]]],
  ['cel', 'Celastrus', 'skills/farming.png', [['Celastrus', 800, 22935]]],
  ['crys', 'Crystal tree', 'skills/farming.png', [['Crystal tree', 480, 23661]]],
  ['spirit', 'Spirit tree', 'skills/farming.png', [['Spirit tree', 3840, 5317]]],
  ['red', 'Redwood', 'skills/woodcutting.png', [['Redwood', 6400, 19669]]],
  ['hesp', 'Hespori', 'skills/farming.png', [['Hespori', 1920, 22875]]],
  ['anima', 'Anima', 'skills/farming.png', [['Kronos', 5120, 22885], ['Iasor', 5120, 22883], ['Attas', 5120, 22881]]]
];
const SHOWN = ['birdhouse', 'herbs', 'seaweed', 'trees', 'fruit']; // on Today until you pick your own
const TIMERS = Object.fromEntries(PATCHES.map(([id, name, icon, crops, done]) => [id, { name, icon, crops, mins: crops[crops.length - 1][1],
  variants: crops.length > 1 ? Object.fromEntries(crops.map(c => [c[0], c[1]])) : null, done: done || [`${name} are ready to harvest.`] }]));
const CROP_IDS = () => PATCHES.flatMap(p => p[3].map(c => c[2]));
const DAILY = [
  ['battlestaves', 'Buy battlestaves from Zaff', 'Varrock diary. Free money for an ironman.'],
  ['sand', 'Collect Bert\'s buckets of sand', 'Yanille. Feeds your glass making.'],
  ['herbboxes', 'Buy herb boxes at NMZ', 'Needs NMZ points. Cheap herbs.'],
  ['kingdom', 'Top up Kingdom of Miscellania', 'Keep approval at 100% for the weekly haul.'],
  ['flax', 'Grab flax from the Flax keeper', 'Kandarin diary. Bowstrings!'],
  ['bonemeal', 'Robin\'s bonemeal and slime', 'Morytania diary. Prayer on a budget.']
];
const WEEKLY = [
  ['tog', 'Tears of Guthix', 'Free XP in your lowest skill. Runecraft, probably.'],
  ['penguins', 'Penguin hunting', 'Spy on penguins for points. Very normal.'],
  ['wom', 'Update Wise Old Man', 'So your gains count for BOTW and SOTW.']
];
// X can rename, retime, add and remove timers and chores on Today. Built-ins keep their ids so RuneLite sync still finds them.
const ICONS = ['skills/farming.png', 'skills/hunter.png', 'skills/herblore.png', 'skills/woodcutting.png', 'skills/crafting.png', 'icons/diary.png', 'icons/event.png'];
const clean = (x, n = 60) => String(x ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, n);
function timerList() {
  const c = config.get().iron, on = c.timerOn || Object.fromEntries(SHOWN.map(k => [k, true])), crop = c.crop || {};
  const pat = PATCHES.map(([id, name, icon]) => { const T = TIMERS[id], cr = T.crops.find(x => x[0] === crop[id]) || ({ trees: T.crops[3], herbs: T.crops[5] }[id] || T.crops[0]);
    return { id, name, icon, mins: cr[1], crop: cr[0], item: cr[2], crops: T.crops, variants: T.variants, on: !!on[id] }; });
  // your own timers from before 0.13.0 (or added since) stay, after the patches
  const own = (Array.isArray(c.timerList) ? c.timerList : []).filter(t => t.custom).map(t => ({ ...t, variants: null, crops: null, on: on[t.id] !== false }));
  return [...pat, ...own];
}
// 0.13.0: switch a patch on or off for Today, and pick what's planted in it
function setPatch({ id, on, crop } = {}) {
  const c = config.get().iron, list = timerList(); if (!list.some(t => t.id === id)) return view();
  if (on != null) config.save({ iron: { timerOn: { ...Object.fromEntries(list.map(t => [t.id, t.on])), [id]: !!on } } });
  if (crop != null && TIMERS[id]?.crops.some(x => x[0] === crop)) config.save({ iron: { crop: { ...(c.crop || {}), [id]: crop } } });
  emit(); return view();
}
function choreList(kind) {
  const saved = config.get().iron[kind === 'weekly' ? 'weeklyList' : 'dailyList'];
  return Array.isArray(saved) ? saved.map(c => [c.id, c.name, c.why || '']) : (kind === 'weekly' ? WEEKLY : DAILY);
}
function edit(arg) {
  const id = (n) => clean(n, 24).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';
  const uniq = (list) => { const seen = new Set(); return list.map(x => { let k = x.id || id(x.name); while (seen.has(k)) k += '2'; seen.add(k); return { ...x, id: k }; }); };
  if (Array.isArray(arg.timers)) {
    const list = uniq(arg.timers.filter(t => !TIMERS[t.id]).slice(0, 16).map(t => ({ id: t.id ? clean(t.id, 30) : '', name: clean(t.name) || 'Timer', mins: Math.max(1, Math.min(10080, Math.round(+t.mins || 60))), icon: ICONS.includes(t.icon) ? t.icon : ICONS[0], custom: true })));
    config.save({ iron: { timerList: list } });
    const live = store.get('iron.timers', {}); for (const k of Object.keys(live)) if (!list.some(t => t.id === k)) delete live[k]; store.set('iron.timers', live);
  }
  for (const kind of ['daily', 'weekly']) if (Array.isArray(arg[kind])) {
    const list = uniq(arg[kind].slice(0, 20).map(c => ({ id: c.id ? clean(c.id, 30) : '', name: clean(c.name) || 'Chore', why: clean(c.why, 120) }))).filter(c => c.name);
    config.save({ iron: { [kind === 'weekly' ? 'weeklyList' : 'dailyList']: list } });
  }
  if (arg.reset) { const k = { timers: 'timerList', daily: 'dailyList', weekly: 'weeklyList' }[arg.reset]; if (k) config.save({ iron: { [k]: null } }); if (arg.reset === 'timers') config.save({ iron: { timerOn: null, crop: null } }); }
  emit(); return view();
}
const dayKey = () => new Date().toISOString().slice(0, 10); // OSRS daily reset is 00:00 UTC
const weekKey = () => { const d = new Date(); const back = (d.getUTCDay() - 3 + 7) % 7; d.setUTCDate(d.getUTCDate() - back); return 'w' + d.toISOString().slice(0, 10); }; // weekly reset: Wednesday 00:00 UTC

let onView = () => {};
function view() {
  const t = store.get('iron.timers', {}), ch = store.get('iron.chores', {});
  const d = ch[dayKey()] || {}, w = ch[weekKey()] || {}, all = timerList();
  return {
    // Today shows the ones switched on (and any still growing); patches is everything, for Manage
    timers: all.filter(x => x.on || t[x.id]?.endAt).map(x => ({ ...x, endAt: t[x.id]?.endAt || null, variant: t[x.id]?.variant || null, source: t[x.id]?.source || null,
      item: (x.crops?.find(c => c[0] === t[x.id]?.variant) || [])[2] || x.item })),
    patches: all.map(x => ({ id: x.id, name: x.name, icon: x.icon, on: x.on, crop: x.crop, item: x.item, mins: x.mins, crops: x.crops, custom: !!x.custom })),
    daily: choreList('daily').map(([id, name, why]) => ({ id, name, why, done: !!d[id] })),
    weekly: choreList('weekly').map(([id, name, why]) => ({ id, name, why, done: !!w[id] })),
    clog: config.get().iron.clogGoals || []
  };
}
function emit() { onView(view()); }
function startTimer(id, variant) {
  const x = timerList().find(y => y.id === id); if (!x) return view();
  variant = variant || x.crop || null; const mins = (variant && x.variants?.[variant]) || x.mins;
  const t = store.get('iron.timers', {});
  t[id] = { endAt: Date.now() + mins * 60e3, variant: variant || null, told: false };
  store.set('iron.timers', t); emit(); return view();
}
// RuneLite's Time Tracking knows when things were planted. Use it unless X started a newer timer by hand.
function syncTimer(id, endAt, source, variant) {
  if (!timerList().some(y => y.id === id) || !endAt || endAt < Date.now() - 6 * 3600e3) return;
  const t = store.get('iron.timers', {}); const cur = t[id];
  if (cur && (cur.endAt === endAt || (cur.source !== source && cur.endAt > endAt))) return;
  t[id] = { endAt, variant: variant || null, told: endAt <= Date.now(), source };
  store.set('iron.timers', t); emit();
}
function stopTimer(id) { const t = store.get('iron.timers', {}); delete t[id]; store.set('iron.timers', t); emit(); return view(); }
function chore(kind, id, done) {
  const ch = store.get('iron.chores', {}); const k = kind === 'weekly' ? weekKey() : dayKey();
  ch[k] = { ...(ch[k] || {}), [id]: !!done };
  for (const key of Object.keys(ch)) if (key !== dayKey() && key !== weekKey()) delete ch[key];
  store.set('iron.chores', ch); emit(); return view();
}
function clog(arg) {
  const goals = [...(config.get().iron.clogGoals || [])];
  if (arg.set) { const old = Object.fromEntries(goals.map(g => [g.name.toLowerCase(), g])); config.save({ iron: { clogGoals: arg.set.map(n => String(n).trim()).filter(Boolean).slice(0, 12).map(n => old[n.toLowerCase()] || { name: n.slice(0, 60), got: false }) } }); }
  if (arg.add) { const n = String(arg.add).trim().slice(0, 60); if (n && !goals.some(g => g.name.toLowerCase() === n.toLowerCase()) && goals.length < 12) { goals.push({ name: n, got: false }); config.save({ iron: { clogGoals: goals } }); } }
  if (arg.got != null && goals[arg.got]) {
    goals[arg.got] = { ...goals[arg.got], got: true, at: Date.now() };
    config.save({ iron: { clogGoals: goals } });
    notify.say('cheer', 'COLLECTION LOG!', `${goals[arg.got].name}! *purple loot dance* No GE, no trades, all you. GZ Iron!`, { anim: 'celebrate', toast: true, force: true, category: 'iron' });
  }
  emit(); return view();
}
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function tick() {
  const t = store.get('iron.timers', {}); let changed = false;
  for (const [id, x] of Object.entries(t)) {
    if (!x.told && x.endAt <= Date.now()) {
      x.told = true; changed = true;
      const def = timerList().find(y => y.id === id) || { name: 'Timer' };
      notify.say('nudge', `${def.name} ready`, pick(TIMERS[id]?.done || [`${def.name} is ready.`]), { anim: 'tap', toast: true, category: 'iron', actions: [{ label: 'Start again', id: `iron-timer:${id}${x.variant ? ':' + x.variant : ''}` }] });
    }
  }
  if (changed) store.set('iron.timers', t);
  // evening reminder for unfinished dailies, once per day
  const h = new Date().getHours(), c = config.get().iron;
  const v = view();
  if (h === c.choresReminderHour && store.get('iron.remindedFor') !== dayKey()) {
    store.set('iron.remindedFor', dayKey());
    const left = v.daily.filter(d => !d.done);
    if (left.length) notify.say('nudge', 'Ironman dailies', `${left.length} daily chore${left.length > 1 ? 's' : ''} left: ${left.slice(0, 3).map(d => d.name.toLowerCase()).join(', ')}${left.length > 3 ? '…' : ''}. Reset is at 6 PM Central.`, { category: 'iron', actions: [{ label: 'Checklist', id: 'open-panel:iron' }] });
  }
  onView(v);
}
function start(cb) { onView = cb; tick(); return setInterval(tick, 30e3); }
module.exports = { start, view, startTimer, syncTimer, stopTimer, chore, clog, edit, setPatch, TIMERS, PATCHES, CROP_IDS, ICONS };
