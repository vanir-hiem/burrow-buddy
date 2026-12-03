// 0.13.0: more than one OSRS account. The app keeps working on one account at a time (the "playing now" one);
// switching tucks that account's own things away and brings the other account's back. Shared things (Discord,
// Jellyfin, The Burrow, chores, the desktop window, Settings) never move. Your existing data becomes your first account.
const config = require('./config');
const store = require('./store');

// what belongs to one account: [config group, key] and state keys
const PER_CFG = [['owner', 'rsn'], ['owner', 'accountType'], ['mascot', 'setup'], ['iron', 'goals'], ['iron', 'clogGoals'], ['iron', 'timerOn'], ['iron', 'crop']];
const PER_STORE = ['char', 'iron.timers', 'iron.remindedFor', 'temple.cache', 'temple.ids', 'mascot.realKits', 'mascot.built', 'wom.prevPlayer', 'wom.lastAch', 'wom.init', 'acct.rates', 'rl.slayer', 'rl.session', 'rl.sessions', 'extras.beam'];
const TYPES = ['regular', 'ironman', 'hardcore', 'ultimate', 'group'];
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, n);
const newId = () => 'a' + Math.random().toString(36).slice(2, 8);

function list() {
  const c = config.get(); let L = Array.isArray(c.accounts) && c.accounts.length ? c.accounts : null;
  if (!L) { L = [{ id: 'a1', rsn: c.owner?.rsn || '', type: c.owner?.accountType || 'ironman' }]; config.save({ accounts: L, activeAccount: 'a1' }); }
  return L;
}
const activeId = () => { const L = list(), a = config.get().activeAccount; return L.some(x => x.id === a) ? a : L[0].id; };
const active = () => list().find(x => x.id === activeId());
function snapshot() {
  const c = config.get(), cfg = {}, st = {};
  for (const [g, k] of PER_CFG) cfg[g + '.' + k] = c[g]?.[k] ?? null;
  for (const k of PER_STORE) st[k] = store.get(k, null);
  return { cfg, st };
}
function apply(b, acc) {
  const patch = {};
  for (const [g, k] of PER_CFG) { const v = b?.cfg?.[g + '.' + k]; (patch[g] ||= {})[k] = v === undefined ? null : v; }
  patch.owner = { ...patch.owner, rsn: acc.rsn, accountType: acc.type };
  if (!Array.isArray(patch.iron.goals)) patch.iron.goals = []; if (!Array.isArray(patch.iron.clogGoals)) patch.iron.clogGoals = [];
  if (patch.mascot.setup == null) patch.mascot.setup = '';
  config.save(patch);
  for (const k of PER_STORE) store.set(k, b?.st?.[k] ?? undefined);
}
let onSwitch = () => {};
function switchTo(id, why = 'you') {
  const L = list(), cur = activeId(), to = L.find(x => x.id === id); if (!to || id === cur) return view();
  store.set(`accounts.data.${cur}`, snapshot());           // tuck this one away
  apply(store.get(`accounts.data.${id}`, null), to);       // and bring the other back
  config.save({ activeAccount: id }); store.flush();
  onSwitch(to, why); return view();
}
function add({ rsn, type } = {}) {
  const r = clean(rsn, 12); if (!r) return { ok: false, msg: 'Type the RSN first.' };
  const L = list(); if (L.some(x => x.rsn.toLowerCase() === r.toLowerCase())) return { ok: false, msg: 'That account is already here.' };
  if (L.length >= 8) return { ok: false, msg: 'Eight accounts is the most.' };
  config.save({ accounts: [...L, { id: newId(), rsn: r, type: TYPES.includes(type) ? type : 'regular' }] }); return { ok: true, view: view() };
}
function edit({ id, rsn, type } = {}) {
  const L = list().map(x => x.id !== id ? x : { ...x, ...(rsn != null && clean(rsn, 12) ? { rsn: clean(rsn, 12) } : {}), ...(TYPES.includes(type) ? { type } : {}) });
  config.save({ accounts: L }); const a = L.find(x => x.id === id);
  if (a && id === activeId()) config.save({ owner: { rsn: a.rsn, accountType: a.type } });
  return { ok: true, view: view() };
}
function remove(id) {
  const L = list(); if (id === activeId()) return { ok: false, msg: "Switch to another account first. The one you're playing can't be removed." };
  config.save({ accounts: L.filter(x => x.id !== id) }); store.set(`accounts.data.${id}`, undefined); return { ok: true, view: view() };
}
// Discord doesn't say which account you're on, so "playing now" follows the RuneLite account you logged in last
let lastSeen = () => null;
function auto() {
  if (config.get().accountAuto === false || list().length < 2) return;
  const name = lastSeen(); if (!name) return;
  const a = list().find(x => x.rsn.toLowerCase() === String(name).toLowerCase()); if (a && a.id !== activeId()) switchTo(a.id, 'runelite');
}
const view = () => ({ list: list(), active: activeId(), auto: config.get().accountAuto !== false, types: TYPES });
function init(o = {}) { if (o.onSwitch) onSwitch = o.onSwitch; if (o.lastSeen) lastSeen = o.lastSeen; list(); }
module.exports = { init, list, active, activeId, switchTo, add, edit, remove, auto, view, TYPES };
