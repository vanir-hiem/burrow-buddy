// Your OSRS account, the full nerd view: official ironman hiscores (ranks, boss KC, clues), Wise Old Man
// (EHP, EHB, time to max, gains) and the wiki's WikiSync plugin data (quests, diaries, combat achievements).
// Everything is cached in the store so the panel has something to show while offline.
const config = require('../core/config');
const notify = require('../core/notify');
const store = require('../core/store');
const { http } = require('../core/util');

const WOM = 'https://api.wiseoldman.net/v2';
const HISCORE = { regular: 'hiscore_oldschool', ironman: 'hiscore_oldschool_ironman', hardcore: 'hiscore_oldschool_hardcore_ironman', ultimate: 'hiscore_oldschool_ultimate' };
const SKILLS = ['attack', 'defence', 'strength', 'hitpoints', 'ranged', 'prayer', 'magic', 'cooking', 'woodcutting', 'fletching', 'fishing', 'firemaking', 'crafting', 'smithing', 'mining', 'herblore', 'agility', 'thieving', 'slayer', 'farming', 'runecraft', 'hunter', 'construction', 'sailing'];
const NOT_BOSSES = /league|deadman|bounty|clue|last man|lms|pvp arena|soul wars|rifts|colosseum glory|collections logged/i;
const DIARY_TIERS = ['Easy', 'Medium', 'Hard', 'Elite'];
const UA = { 'User-Agent': 'BurrowBuddy (personal desktop app)' };

const XP = [0, 0]; { let pts = 0; for (let l = 1; l < 127; l++) { pts += Math.floor(l + 300 * Math.pow(2, l / 7)); XP[l + 1] = Math.floor(pts / 4); } }
const xpFor = (lvl) => XP[Math.max(1, Math.min(126, lvl))];
const levelFor = (xp) => { let l = 1; while (l < 126 && XP[l + 1] <= xp) l++; return l; };
const MAX_XP = xpFor(99);
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const nice = (s) => String(s).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).replace(/\bOf\b/g, 'of').replace(/\bThe\b/g, 'the');

let view = store.get('acct.cache', null) || { ready: false };
view.errors = {};
let onView = () => {};

function rsn() { return config.get().owner.rsn || ''; }
function type() { return config.get().owner.accountType || 'ironman'; }
function links() {
  const n = encodeURIComponent(rsn());
  return {
    wom: `https://wiseoldman.net/players/${n}`,
    hiscores: `https://secure.runescape.com/m=${HISCORE[type()] || HISCORE.ironman}/hiscorepersonal?user1=${n}`,
    temple: `https://templeosrs.com/player/overview.php?player=${n}`,
    clog: `https://templeosrs.com/player/collection-log.php?player=${n}`,
    wiki: 'https://oldschool.runescape.wiki/'
  };
}
const wiki = (name) => `https://oldschool.runescape.wiki/?search=${encodeURIComponent(name)}`;

async function fetchHiscores() {
  const url = `https://secure.runescape.com/m=${HISCORE[type()] || HISCORE.ironman}/index_lite.json?player=${encodeURIComponent(rsn())}`;
  return http(url, { timeout: 20000, headers: UA });
}
async function fetchWom() { return http(`${WOM}/players/${encodeURIComponent(rsn().toLowerCase())}`, { timeout: 20000 }); }
async function fetchGains(period) { return http(`${WOM}/players/${encodeURIComponent(rsn().toLowerCase())}/gained?period=${period}`, { timeout: 20000 }); }
async function fetchSync() { return http(`https://sync.runescape.wiki/runelite/player/${encodeURIComponent(rsn())}/STANDARD`, { timeout: 20000, headers: UA }); }

function build(hs, wom, sync, gains) {
  const snap = wom?.latestSnapshot?.data || {};
  const hsSkills = Object.fromEntries((hs?.skills || []).map(s => [slug(s.name), s]));
  const skills = SKILLS.filter(k => hsSkills[k] || snap.skills?.[k]).map(k => {
    const h = hsSkills[k], w = snap.skills?.[k] || {};
    const xp = Math.max(0, h?.xp ?? w.experience ?? 0), level = h?.level > 0 ? h.level : (w.level || levelFor(xp));
    return { skill: k, name: nice(k), level, xp, rank: h?.rank > 0 ? h.rank : null, toNext: level >= 126 ? 0 : xpFor(level + 1) - xp, to99: Math.max(0, MAX_XP - xp), ehp: w.ehp ?? null, wiki: wiki(nice(k)) };
  });
  const overall = hsSkills.overall || {};
  const bossMap = new Map();
  for (const a of hs?.activities || []) if (!NOT_BOSSES.test(a.name) && a.score > 0) bossMap.set(slug(a.name), { boss: slug(a.name), name: a.name, kills: a.score, rank: a.rank > 0 ? a.rank : null });
  for (const [k, b] of Object.entries(snap.bosses || {})) {
    if (!(b.kills > 0)) continue;
    const cur = bossMap.get(k) || { boss: k, name: nice(k), kills: b.kills, rank: null };
    cur.ehb = b.ehb ?? null; bossMap.set(k, cur);
  }
  const bosses = [...bossMap.values()].map(b => ({ ...b, wiki: wiki(b.name) })).sort((a, b) => b.kills - a.kills);
  const act = (re) => (hs?.activities || []).find(a => re.test(a.name));
  const clueRows = (hs?.activities || []).filter(a => /clue/i.test(a.name)).map(a => ({ name: a.name.replace(/clue scrolls?\s*/i, '').replace(/[()]/g, '') || 'all', score: Math.max(0, a.score), rank: a.rank > 0 ? a.rank : null }));
  const clogHs = act(/collections logged/i), clogWom = snap.activities?.collections_logged;
  const clog = { count: (clogHs?.score > 0 ? clogHs.score : null) ?? (clogWom?.score > 0 ? clogWom.score : null), rank: clogHs?.rank > 0 ? clogHs.rank : null };
  // WikiSync
  let quests = null, diaries = null, ca = null;
  if (sync && sync.quests) {
    const q = Object.entries(sync.quests);
    quests = { doneNames: q.filter(([, v]) => v === 2).map(([n]) => n), done: q.filter(([, v]) => v === 2).length, started: q.filter(([, v]) => v === 1).map(([n]) => n).sort(), notStarted: q.filter(([, v]) => v === 0).map(([n]) => n).sort(), total: q.length };
  }
  if (sync && sync.achievement_diaries) {
    diaries = Object.entries(sync.achievement_diaries).map(([area, tiers]) => ({ area, tiers: DIARY_TIERS.map(t => { const x = tiers?.[t]; const tasks = Array.isArray(x?.tasks) ? x.tasks : []; return { tier: t, done: !!x?.complete, got: tasks.filter(Boolean).length, of: tasks.length }; }) })).sort((a, b) => a.area.localeCompare(b.area));
  }
  if (sync && Array.isArray(sync.combat_achievements)) ca = { count: sync.combat_achievements.length, ids: sync.combat_achievements.filter(Number.isInteger) }; // 0.21.0: task ids, for the reward tiers
  if (sync && sync.collection_log && clog.count == null) clog.count = Array.isArray(sync.collection_log) ? sync.collection_log.length : Object.keys(sync.collection_log).length;
  const maxXp = skills.reduce((s, x) => s + Math.min(x.xp, MAX_XP), 0), maxOf = skills.length * MAX_XP;
  const g = {};
  for (const [period, d] of Object.entries(gains || {})) {
    if (!d?.data) continue;
    const sk = Object.entries(d.data.skills || {}).filter(([k, v]) => k !== 'overall' && v.experience?.gained > 0).map(([k, v]) => ({ skill: k, name: nice(k), xp: v.experience.gained, levels: v.level?.gained || 0 })).sort((a, b) => b.xp - a.xp);
    const bo = Object.entries(d.data.bosses || {}).filter(([, v]) => v.kills?.gained > 0).map(([k, v]) => ({ boss: k, name: nice(k), kills: v.kills.gained })).sort((a, b) => b.kills - a.kills);
    g[period] = { xp: d.data.skills?.overall?.experience?.gained || 0, ehp: d.data.computed?.ehp?.value?.gained || 0, ehb: d.data.computed?.ehb?.value?.gained || 0, skills: sk, bosses: bo, clogs: d.data.activities?.collections_logged?.score?.gained || 0 };
  }
  return {
    ready: true, rsn: rsn(), type: type(), fetchedAt: Date.now(),
    womUpdated: wom?.updatedAt || null, syncAt: sync?.timestamp || null,
    total: overall.level > 0 ? overall.level : snap.skills?.overall?.level ?? skills.reduce((s, x) => s + Math.min(99, x.level), 0),
    totalXp: overall.xp > 0 ? overall.xp : snap.skills?.overall?.experience ?? skills.reduce((s, x) => s + x.xp, 0),
    totalRank: overall.rank > 0 ? overall.rank : null,
    combat: wom?.combatLevel ?? null,
    ehp: wom?.ehp ?? null, ehb: wom?.ehb ?? null, ttm: wom?.ttm ?? null, tt200m: wom?.tt200m ?? null,
    ehpRank: snap.computed?.ehp?.rank > 0 ? snap.computed.ehp.rank : null,
    maxPct: maxOf ? (100 * maxXp) / maxOf : 0, xpToMax: maxOf - maxXp, maxTotal: skills.length * 99, count99: skills.filter(s => s.level >= 99).length,
    skills, bosses, clues: clueRows, clog, quests, diaries, ca,
    diaryDone: diaries ? diaries.reduce((s, a) => s + a.tiers.filter(t => t.done).length, 0) : null, diaryOf: diaries ? diaries.length * 4 : null,
    gains: g, links: links()
  };
}

// Wise Old Man milestones (99s, 100 KC, base levels) become Moments. The first run only remembers what's there.
async function womAchievements() {
  const list = await http(`${WOM}/players/${encodeURIComponent(rsn().toLowerCase())}/achievements`, { timeout: 20000 });
  const last = store.get('acct.lastAch', null); const newest = (list || []).reduce((m, a) => Math.max(m, Date.parse(a.createdAt) || 0), 0);
  if (last != null) for (const a of (list || []).filter(x => Date.parse(x.createdAt) > last)) require('../core/moments').add({ kind: 'achievement', title: a.name, at: Date.parse(a.createdAt), source: 'wom' });
  if (newest && newest !== last) store.set('acct.lastAch', newest);
}
// ---------- goal time estimates (WOM efficiency rates) ----------
async function fetchRates() {
  const c = store.get('acct.rates', null); if (c && Date.now() - c.at < 864e5) return c;
  const t = type() === 'regular' ? 'main' : 'ironman';
  const [ehp, ehb] = await Promise.all([http(`${WOM}/efficiency/rates?metric=ehp&type=${t}`, { timeout: 20000 }).catch(() => null), http(`${WOM}/efficiency/rates?metric=ehb&type=${t}`, { timeout: 20000 }).catch(() => null)]);
  if (!ehp && !ehb) return c;
  return store.set('acct.rates', { at: Date.now(), ehp: ehp || c?.ehp || [], ehb: ehb || c?.ehb || [] });
}
// Hours of efficient play from xp a to xp b, walking the rate brackets (xp/hour by starting xp).
function skillHours(rates, skill, a, b) {
  const r = (rates?.ehp || []).find(x => x.skill === skill); const m = (r?.methods || []).filter(x => x.rate > 0).sort((x, y) => x.startExp - y.startExp);
  if (!m.length || b <= a) return null;
  let h = 0;
  for (let i = 0; i < m.length; i++) {
    const lo = Math.max(a, m[i].startExp), hi = Math.min(b, m[i + 1]?.startExp ?? Infinity);
    if (hi > lo) h += (hi - lo) / m[i].rate;
  }
  return h;
}
function bossHours(rates, boss, kills) { const r = (rates?.ehb || []).find(x => (x.boss || x.metric) === boss); return r?.rate > 0 ? kills / r.rate : null; }
// Your own rate wins where you set one: slots or kills per hour, or hours for a custom goal.
const RATE_KINDS = { clog: 'perHour', boss: 'perHour', custom: 'hoursEach' };
function ownEta(goal, out) {
  const r = goal.rate; if (!r || !(r.n > 0) || !RATE_KINDS[goal.kind]) return false;
  const left = goal.kind === 'custom' ? 1 : Math.max(0, (out.need ?? goal.target) - (out.have || 0));
  out.etaHours = r.unit === 'hoursEach' ? left * r.n : left / r.n; out.ownRate = true; return true;
}
function eta(goal, v, out) {
  const rates = store.get('acct.rates', null); if (out.done) return;
  if (ownEta(goal, out)) {
    const wk = goal.kind === 'boss' ? v.gains?.week?.bosses?.find(x => x.boss === goal.key)?.kills || 0 : 0;
    if (wk > 0) out.paceWeeks = Math.max(0, goal.target - (out.have || 0)) / wk;
    return;
  }
  if (goal.kind === 'skill') {
    const s = v.skills.find(x => x.skill === goal.key); if (!s) return;
    out.etaHours = skillHours(rates, goal.key, s.xp, xpFor(goal.target));
    const wk = v.gains?.week?.skills?.find(x => x.skill === goal.key)?.xp || 0;
    if (wk > 0) out.paceWeeks = (xpFor(goal.target) - s.xp) / wk;
  } else if (goal.kind === 'boss') {
    out.etaHours = bossHours(rates, goal.key, Math.max(0, goal.target - (out.have || 0)));
    const wk = v.gains?.week?.bosses?.find(x => x.boss === goal.key)?.kills || 0;
    if (wk > 0) out.paceWeeks = Math.max(0, goal.target - (out.have || 0)) / wk;
  }
}

// ---------- goals (editable) ----------
function goals() { return config.get().iron.goals || []; }
function progress(goal, v) {
  const out = { ...goal, pct: 0, have: null, need: null, done: !!goal.done, text: '' };
  if (!v?.ready) return out;
  if (goal.kind === 'skill') {
    const s = v.skills.find(x => x.skill === goal.key); if (!s) return out;
    const startXp = goal.fromXp ?? xpFor(Math.min(s.level, goal.target - 1)), goalXp = xpFor(goal.target);
    out.have = s.level; out.need = goal.target; out.done = s.level >= goal.target;
    out.pct = out.done ? 100 : Math.max(0, Math.min(100, (100 * (s.xp - startXp)) / Math.max(1, goalXp - startXp)));
    out.text = out.done ? `${s.name} ${goal.target} reached!` : `${s.name} ${s.level} → ${goal.target}, ${(goalXp - s.xp).toLocaleString()} XP to go`;
    out.icon = `skills/${goal.key}.png`;
  } else if (goal.kind === 'boss') {
    const b = v.bosses.find(x => x.boss === goal.key); const k = b?.kills || 0;
    out.have = k; out.need = goal.target; out.done = k >= goal.target; out.pct = Math.min(100, (100 * k) / Math.max(1, goal.target));
    out.text = out.done ? `${goal.target} ${b?.name || nice(goal.key)} kills done!` : `${b?.name || nice(goal.key)}: ${k} / ${goal.target} kills`;
  } else if (goal.kind === 'clog') {
    const c = v.clog?.count || 0; out.have = c; out.need = goal.target; out.done = c >= goal.target; out.pct = Math.min(100, (100 * c) / Math.max(1, goal.target));
    out.text = `Collection log: ${c} / ${goal.target} slots`;
  } else if (goal.kind === 'total') {
    out.have = v.total; out.need = goal.target; out.done = v.total >= goal.target; out.pct = Math.min(100, (100 * v.total) / Math.max(1, goal.target));
    out.text = `Total level ${v.total} / ${goal.target}`;
  } else if (goal.kind === 'quest') {
    const q = v.quests; const st = q ? (q.started.includes(goal.key) ? 1 : q.notStarted.includes(goal.key) ? 0 : 2) : null;
    out.done = st === 2; out.pct = st === 2 ? 100 : st === 1 ? 50 : 0; out.text = `${goal.key}${st === 2 ? ' done!' : st === 1 ? ' (started)' : ''}`;
  } else if (goal.kind === 'diary') {
    const [area, tier] = String(goal.key).split('|'); const t = v.diaries?.find(d => d.area === area)?.tiers.find(x => x.tier === tier);
    out.done = !!t?.done; out.pct = t ? (t.done ? 100 : (100 * t.got) / Math.max(1, t.of)) : 0; out.text = `${area} ${tier} diary${t ? (t.done ? ' done!' : ` (${t.got}/${t.of} tasks)`) : ''}`;
  } else {
    out.text = goal.label || 'Goal'; out.pct = out.done ? 100 : 0;
  }
  if (goal.label && goal.kind !== 'custom') out.text = `${goal.label}: ${out.text}`;
  try { eta(goal, v, out); } catch {}
  return out;
}
function goalView(v = view) {
  const list = goals().map(g => progress(g, v));
  // Nothing set yet? Suggest the closest 99 so Home always has something to chase.
  let suggestion = null;
  if (v?.ready && !list.some(g => !g.done)) {
    const s = v.skills.filter(x => x.level < 99).sort((a, b) => a.to99 - b.to99)[0];
    if (s) suggestion = progress({ id: 'suggest', kind: 'skill', key: s.skill, target: 99, suggested: true }, v);
  }
  return { list, next: list.find(g => !g.done) || suggestion };
}
function editGoals(arg) {
  let list = [...goals()];
  if (arg.add) {
    const g = arg.add; const kind = ['skill', 'boss', 'clog', 'total', 'quest', 'diary', 'custom'].includes(g.kind) ? g.kind : 'custom';
    const goal = { id: `g${Date.now().toString(36)}`, kind, key: String(g.key || '').slice(0, 80), target: Math.max(1, Math.min(kind === 'skill' ? 99 : 1e7, parseInt(g.target, 10) || (kind === 'skill' ? 99 : 1))), label: String(g.label || '').slice(0, 80), done: false, at: Date.now() };
    if (kind === 'skill') { const s = view.skills?.find(x => x.skill === goal.key); if (s) goal.fromXp = s.xp; }
    list.push(goal);
  }
  if (arg.update) list = list.map(g => g.id === arg.update.id ? { ...g, ...pickEdit(arg.update, g) } : g);
  if (arg.remove) list = list.filter(g => g.id !== arg.remove);
  if (arg.toggle) list = list.map(g => g.id === arg.toggle ? { ...g, done: !g.done, doneAt: !g.done ? Date.now() : null } : g);
  if (arg.move) { const i = list.findIndex(g => g.id === arg.move.id), j = i + (arg.move.dir < 0 ? -1 : 1); if (i >= 0 && j >= 0 && j < list.length) [list[i], list[j]] = [list[j], list[i]]; }
  config.save({ iron: { goals: list } });
  const v = { ...view, goals: goalView() }; onView(v); return v;
}
function pickEdit(u, g) {
  const o = {}; if (u.target != null) o.target = Math.max(1, parseInt(u.target, 10) || 1); if (u.label != null) o.label = String(u.label).slice(0, 80);
  if (u.rate !== undefined) { const n = parseFloat(u.rate); o.rate = n > 0 && n < 1e6 && RATE_KINDS[g?.kind] ? { n, unit: RATE_KINDS[g.kind] } : null; }
  return o;
}

function celebrate(prevGoals, v) {
  const before = Object.fromEntries((prevGoals || []).map(g => [g.id, g.done]));
  for (const g of goalView(v).list) if (g.done && before[g.id] === false && g.kind !== 'custom') notify.say('cheer', 'Goal smashed!', `${g.text} Ironman grind pays off. GZ!`, { anim: 'celebrate', toast: true, category: 'iron' });
}

async function tick() {
  if (!rsn()) { view = { ready: false, errors: { setup: 'Set your RSN in Settings → General.' } }; onView(view); return view; }
  const errors = {};
  const grab = async (k, fn) => { try { return await fn(); } catch (e) { errors[k] = e.status === 404 ? 'not found (check the RSN and account type)' : e.message; return null; } };
  fetchRates().catch(() => {});
  womAchievements().catch(() => {});
  const [hs, wom, sync, day, week, month] = await Promise.all([grab('hiscores', fetchHiscores), grab('wom', fetchWom), grab('wikisync', fetchSync),
    grab('gains', () => fetchGains('day')), grab('gains', () => fetchGains('week')), grab('gains', () => fetchGains('month'))]);
  if (!hs && !wom) { view = { ...(view || {}), errors, stale: true }; view.goals = goalView(); onView(view); return view; }
  const prevGoals = view?.ready ? goalView(view).list : null;
  const fresh = build(hs, wom, sync || (view?.syncCache ?? null), { day, week, month });
  fresh.syncCache = sync || view?.syncCache || null;
  if (!sync && view?.syncCache) errors.wikisync = (errors.wikisync || 'unavailable') + ' (showing the last copy)';
  view = { ...fresh, errors };
  if (prevGoals) celebrate(prevGoals, view);
  view.goals = goalView();
  store.set('acct.cache', { ...view, errors: {} });
  onView(view); return view;
}
async function updateWom() {
  try { await http(`${WOM}/players/${encodeURIComponent(rsn().toLowerCase())}`, { method: 'POST', timeout: 60000 }); }
  catch (e) { return { ok: false, msg: /429/.test(e.message) ? 'Wise Old Man says slow down. Try again in a minute.' : e.message }; }
  await tick(); return { ok: true };
}
function start(cb) { onView = cb; if (!view?.ready) { const c = store.get('acct.cache', null); if (c?.ready) view = { ...c, errors: {} }; } // 0.17.0: the store isn't open yet when this file loads, so read the offline copy here
  if (view?.ready) { view.goals = goalView(); onView(view); } tick(); return setInterval(tick, 20 * 60e3); }
function get() { return { ...view, goals: goalView() }; }
module.exports = { _ownEta: ownEta, _pickEdit: pickEdit, start, tick, get, editGoals, updateWom, xpFor, levelFor, SKILLS, _build: build, _progress: progress, _skillHours: skillHours };
