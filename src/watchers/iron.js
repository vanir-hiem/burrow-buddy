// Ironman life: farm run timers, daily/weekly chores and collection log goals.
const config = require('../core/config');
const notify = require('../core/notify');
const store = require('../core/store');

const TIMERS = {
  birdhouse: { name: 'Birdhouses', mins: 50, icon: 'skills/hunter.png', done: ['Birdhouses are full! Fossil Island awaits. Seeds in, nests out.', 'Birdhouse run time. Free Hunter XP and bird nests, the ironman way.'] },
  herbs: { name: 'Herb run', mins: 80, icon: 'skills/herblore.png', done: ['Herbs are grown! Go pick them before the Grand Exchange... oh wait. You can\'t. Pick them anyway.', 'Herb run ready. Ranarr money, but it\'s potion money because IRONMAN.'] },
  seaweed: { name: 'Seaweed', mins: 40, icon: 'skills/crafting.png', done: ['Giant seaweed is ready. Glass for days.'] },
  trees: { name: 'Tree run', mins: 400, icon: 'skills/woodcutting.png', variants: { Oak: 200, Willow: 280, Maple: 320, Yew: 400, Magic: 480 }, done: ['Your trees are fully grown. Check health, collect XP, feel smug.'] },
  fruit: { name: 'Fruit trees', mins: 960, icon: 'skills/farming.png', done: ['Fruit trees are done! Palm trees, papayas, all that sweet Farming XP.'] }
};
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
const dayKey = () => new Date().toISOString().slice(0, 10); // OSRS daily reset is 00:00 UTC
const weekKey = () => { const d = new Date(); const back = (d.getUTCDay() - 3 + 7) % 7; d.setUTCDate(d.getUTCDate() - back); return 'w' + d.toISOString().slice(0, 10); }; // weekly reset: Wednesday 00:00 UTC

let onView = () => {};
function view() {
  const t = store.get('iron.timers', {}), ch = store.get('iron.chores', {});
  const d = ch[dayKey()] || {}, w = ch[weekKey()] || {};
  return {
    timers: Object.entries(TIMERS).map(([id, x]) => ({ id, name: x.name, icon: x.icon, mins: x.mins, variants: x.variants || null, endAt: t[id]?.endAt || null, variant: t[id]?.variant || null, source: t[id]?.source || null })),
    daily: DAILY.map(([id, name, why]) => ({ id, name, why, done: !!d[id] })),
    weekly: WEEKLY.map(([id, name, why]) => ({ id, name, why, done: !!w[id] })),
    clog: config.get().iron.clogGoals || []
  };
}
function emit() { onView(view()); }
function startTimer(id, variant) {
  const x = TIMERS[id]; if (!x) return view();
  const mins = (variant && x.variants?.[variant]) || x.mins;
  const t = store.get('iron.timers', {});
  t[id] = { endAt: Date.now() + mins * 60e3, variant: variant || null, told: false };
  store.set('iron.timers', t); emit(); return view();
}
// RuneLite's Time Tracking knows when things were planted. Use it unless X started a newer timer by hand.
function syncTimer(id, endAt, source, variant) {
  if (!TIMERS[id] || !endAt || endAt < Date.now() - 6 * 3600e3) return;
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
      notify.say('nudge', `${TIMERS[id].name} ready`, pick(TIMERS[id].done), { anim: 'tap', toast: true, category: 'iron', actions: [{ label: 'Start again', id: `iron-timer:${id}${x.variant ? ':' + x.variant : ''}` }] });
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
module.exports = { start, view, startTimer, syncTimer, stopTimer, chore, clog, TIMERS };
