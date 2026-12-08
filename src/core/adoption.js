// 0.24.0 Adoption numbers (approved mock-up v1, 2026-12-07): active clanmates, weekly use and time saved per task.
// - Active clanmate = their app checked in through the clan link that day (the check-in it already makes once a minute).
//   Their app now adds an install id and its version; nothing else is collected.
// - Tasks are counted by the app as they happen; X sets the minutes each one saves (estimates, starting at the defaults below).
// - 12 weeks are kept in state.json, on this PC only. Copy summary and the CSV have no clanmate names.
const config = require('./config');
const store = require('./store');
const DAY = 864e5, KEEP_DAYS = 12 * 7 + 7;
const VERSION = (() => { try { return require('../../package.json').version; } catch { return '0.0.0'; } })();

// key, label, where the count comes from, default minutes saved each
const TASKS = [
  ['intake_auto', 'Drop records saved by Intake', 'Intake (auto-saved)', 3],
  ['intake_check', 'Drop records you checked', 'Intake review cards', 1],
  ['claude', 'Questions Claude answered', 'Claude card log', 4],
  ['clan_post', 'Clan posts sent', 'Clan › Events', 10],
  ['discord_edit', 'Discord posts kept up to date', 'Ranking and rules post edits', 3],
  ['approve', 'Media requests approved', 'Jellyseerr', 2],
  ['stuck', 'Stuck downloads cleared', 'The Burrow', 5],
  ['problem', 'Server problems caught', 'Alerts', 10],
];
const KEYS = new Set(TASKS.map(t => t[0]));

const dayKey = (t = Date.now()) => new Date(t).toLocaleDateString('en-CA');
function weekStart(t = Date.now()) { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); } // Monday
function days() {
  const d = store.get('adoption.days', {}), cut = dayKey(Date.now() - KEEP_DAYS * DAY);
  for (const k of Object.keys(d)) if (k < cut) delete d[k];
  return d;
}
function today(d) { const k = dayKey(); return d[k] || (d[k] = { mates: {}, tasks: {} }); }

// ---------- counting ----------
let onView = () => {}, viewTimer = null;
const changed = () => { clearTimeout(viewTimer); viewTimer = setTimeout(() => onView(view()), 2000); };
// once: count a thing at most once a day (a server problem that is still down after a restart is the same problem)
function count(task, n = 1, once = '') {
  if (!KEYS.has(task) || !(n > 0)) return;
  try { const d = days(), x = today(d);
    if (once) { const o = x.once || (x.once = {}); if (o[`${task}:${once}`]) return; o[`${task}:${once}`] = 1; } x.tasks[task] = (x.tasks[task] || 0) + n; store.set('adoption.days', d); changed(); } catch {}
}
const cleanName = (s) => String(s || '').replace(/[^\w '’.#-]/g, '').trim().slice(0, 40);
const cleanVer = (s) => /^\d+\.\d+\.\d+$/.test(String(s || '')) ? String(s) : '';
// Called from the clan link answer (owner side) for each good check-in.
function checkin(name, id, version) {
  const who = cleanName(name) || (/^[\w-]{6,40}$/.test(String(id || '')) ? `Clanmate ${String(id).slice(0, 4)}` : '');
  if (!who) return;
  const key = who.toLowerCase(), v = cleanVer(version);
  const seen = store.get('adoption.seen', {}), was = seen[key];
  seen[key] = { name: who, at: Date.now(), v: v || was?.v || '' };
  if (!was) for (const [k, s] of Object.entries(seen)) if ((s.at || 0) < Date.now() - KEEP_DAYS * DAY) delete seen[k];
  store.set('adoption.seen', seen);
  const d = days(), x = today(d);
  if (!x.mates[key]) { x.mates[key] = 1; store.set('adoption.days', d); changed(); }
}

// ---------- what the panel shows ----------
const minutes = () => { const m = config.get().adoption?.minutes || {}; return Object.fromEntries(TASKS.map(([k, , , def]) => [k, Number.isFinite(+m[k]) ? Math.max(0, Math.min(240, +m[k])) : def])); };
const vnum = (v) => String(v || '').split('.').map(Number).reduce((a, n, i) => a + (n || 0) * [1e6, 1e3, 1][i], 0);
function view() {
  const d = days(), mins = minutes(), ws = weekStart();
  const weeks = [];
  for (let i = 11; i >= 0; i--) {
    const s = new Date(ws); s.setDate(s.getDate() - 7 * i); const start = s.getTime();
    const keys = Array.from({ length: 7 }, (_, j) => { const x = new Date(start); x.setDate(x.getDate() + j); return dayKey(x.getTime()); });
    const mates = new Set(), tasks = {};
    for (const k of keys) { const x = d[k]; if (!x) continue; Object.keys(x.mates || {}).forEach(m => mates.add(m)); for (const [t, n] of Object.entries(x.tasks || {})) tasks[t] = (tasks[t] || 0) + n; }
    const savedMin = Object.entries(tasks).reduce((a, [t, n]) => a + n * (mins[t] || 0), 0);
    weeks.push({ start: keys[0], keys, active: mates.size, mates: [...mates], tasks, savedMin, done: Object.values(tasks).reduce((a, b) => a + b, 0) });
  }
  const cur = weeks[11], prev = weeks[10];
  const seen = store.get('adoption.seen', {});
  const linked = Object.keys(seen).length;
  const mates = Object.entries(seen).map(([k, s]) => {
    const dots = cur.keys.map(dk => !!d[dk]?.mates?.[k]);
    return { name: s.name, days: dots, n: dots.filter(Boolean).length, at: s.at, v: s.v || '', old: !!s.v && Math.floor(vnum(s.v) / 1e3) < Math.floor(vnum(VERSION) / 1e3) - 1 };
  }).sort((a, b) => b.n - a.n || b.at - a.at);
  const activeNow = mates.filter(m => m.n);
  return {
    ok: true, version: VERSION, weekOf: cur.start, linked, serving: !!config.get().clanLink?.serve,
    active: cur.active, activePrev: prev.active,
    avgDays: activeNow.length ? Math.round(10 * activeNow.reduce((a, m) => a + m.n, 0) / activeNow.length) / 10 : 0,
    savedMin: cur.savedMin, savedPrev: prev.savedMin, done: cur.done,
    tasks: TASKS.map(([key, label, src, def]) => ({ key, label, src, def, min: mins[key], n: cur.tasks[key] || 0 })),
    weeks: weeks.map(w => ({ start: w.start, active: w.active, savedMin: w.savedMin, done: w.done, tasks: w.tasks })),
    mates,
  };
}
function setMinutes(key, min) {
  if (!KEYS.has(key)) return { ok: false, msg: 'Unknown task.' };
  const a = config.get().adoption || {};
  config.save({ adoption: { ...a, minutes: { ...(a.minutes || {}), [key]: Math.max(0, Math.min(240, Math.round(+min || 0))) } } });
  return view();
}
const hm = (m) => { m = Math.round(m); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`; };
// No clanmate names in either of these (they are for sharing).
function summary(v = view()) {
  const first = v.weeks.find(w => w.active || w.done) || v.weeks[0];
  const top = v.tasks.filter(t => t.n).sort((a, b) => b.n * b.min - a.n * a.min).slice(0, 3).map(t => `${t.label} (${t.n})`).join(', ');
  const short = (k) => new Date(k + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return [`Burrow Buddy, week of ${short(v.weekOf)}`,
    `Active clanmates: ${v.active} of ${v.linked} linked (last week ${v.activePrev}${first !== v.weeks[11] ? `, week of ${short(first.start)}: ${first.active}` : ''})`,
    `Average use: ${v.avgDays} days a week`,
    `Time saved: ${hm(v.savedMin)} this week across ${v.done} tasks (last week ${hm(v.savedPrev)}; minutes per task are estimates)`,
    top ? `Most saved: ${top}` : ''].filter(Boolean).join('\n');
}
function csv(v = view()) {
  const head = ['week_of', 'active_clanmates', 'tasks_done', 'minutes_saved', ...TASKS.map(t => t[0])];
  return [head.join(','), ...v.weeks.map(w => [w.start, w.active, w.done, Math.round(w.savedMin), ...TASKS.map(t => w.tasks[t[0]] || 0)].join(','))].join('\r\n') + '\r\n';
}
function start(cb) { onView = cb || onView; }
module.exports = { TASKS, count, checkin, view, setMinutes, summary, csv, start, hm };
