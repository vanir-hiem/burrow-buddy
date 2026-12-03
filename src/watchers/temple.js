// TempleOSRS: collection log by category, plus Temple's EHP/EHB. Read only.
// Temple says which items Adventurer has. The full item list per page comes from RuneLite's Collection Log
// plugin file, so the app can show what's still missing and offer those as goals.
const fs = require('fs');
const path = require('path');
const config = require('../core/config');
const store = require('../core/store');
const moments = require('../core/moments');
const { http } = require('../core/util');

const API = 'https://templeosrs.com/api';
const UA = { 'User-Agent': 'BurrowBuddy (personal desktop app)' };
const rsn = () => config.get().owner?.rsn || '';
let onView = () => {};
let view = store.get('temple.cache', null) || { ready: false };

// RuneLite Collection Log plugin: data/<rsn>/collectionlog-<rsn>.json (newer) or collectionlog-<rsn>.json.
function catalog() {
  const base = path.join(config.get().paths?.runelite || path.join(process.env.USERPROFILE || require('os').homedir(), '.runelite'), 'collectionlog');
  const files = [path.join(base, 'data', rsn(), `collectionlog-${rsn()}.json`), path.join(base, `collectionlog-${rsn()}.json`)]
    .filter(f => fs.existsSync(f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  for (const f of files) {
    try {
      const d = JSON.parse(fs.readFileSync(f, 'utf8')); const tabs = d.tabs || d.collectionLog?.tabs; if (!tabs) continue;
      return { at: fs.statSync(f).mtimeMs, tabs: Object.entries(tabs).map(([tab, pages]) => ({ tab, pages: Object.entries(pages).map(([page, p]) => ({ page, items: (p.items || []).map(i => ({ id: i.id, name: i.name, local: !!i.obtained })) })) })) };
    } catch {}
  }
  return null;
}
// Temple's answer is walked loosely: any object with a numeric id under data.items counts as obtained.
function obtainedIds(json) {
  const ids = new Map(); const root = json?.data?.items ?? json?.data ?? json;
  const walk = (x, cat) => {
    if (Array.isArray(x)) { for (const y of x) walk(y, cat); return; }
    if (!x || typeof x !== 'object') return;
    if (typeof x.id === 'number' && (x.count == null || x.count > 0)) { ids.set(x.id, { name: x.name || null, at: x.date ? Date.parse(String(x.date).replace(' ', 'T') + 'Z') || null : null, cat }); return; }
    for (const [k, v] of Object.entries(x)) walk(v, cat || k);
  };
  walk(root);
  return ids;
}
function statsFrom(json, iron) {
  const d = json?.data || json || {}; const get = (...ks) => { for (const k of ks) for (const key of Object.keys(d)) if (key.toLowerCase() === k) return +d[key]; return null; };
  return iron ? { ehp: get('im_ehp', 'ehp'), ehb: get('im_ehb', 'ehb') } : { ehp: get('ehp'), ehb: get('ehb') };
}
function build(cat, ids, totals) {
  const tabs = (cat?.tabs || []).map(t => {
    const pages = t.pages.map(p => { const items = p.items.map(i => ({ ...i, got: ids ? ids.has(i.id) : i.local })); return { page: p.page, got: items.filter(i => i.got).length, of: items.length, missing: items.filter(i => !i.got).map(i => i.name), ...(/pets/i.test(p.page) ? { have: items.filter(i => i.got).map(i => i.name) } : {}) }; });
    return { tab: t.tab, got: pages.reduce((a, p) => a + p.got, 0), of: pages.reduce((a, p) => a + p.of, 0), pages };
  });
  // The in-game "All Pets" page lists every pet, so the Adventurer page can show which ones you have.
  const pp = tabs.flatMap(t => t.pages).find(p => /^all pets$/i.test(p.page)) || tabs.flatMap(t => t.pages).find(p => p.have);
  const pets = pp ? { have: pp.have || [], of: pp.of } : null;
  return { tabs, pets, got: totals?.got ?? tabs.reduce((a, t) => a + t.got, 0), of: totals?.of ?? tabs.reduce((a, t) => a + t.of, 0) };
}
async function tick() {
  if (!rsn()) { view = { ready: false, error: 'Add your RSN under General.' }; onView(view); return view; }
  const errors = {}; const cat = catalog(); if (!cat) errors.catalog = 'RuneLite\'s Collection Log plugin file is missing, so missing items can\'t be listed.';
  const q = encodeURIComponent(rsn());
  const clog = await http(`${API}/collection-log/player_collection_log.php?player=${q}&categories=all`, { headers: UA, timeout: 20000 }).catch(e => { errors.clog = e.message; return null; });
  const stats = await http(`${API}/player_stats.php?player=${q}&bosses=1`, { headers: UA, timeout: 20000 }).catch(e => { errors.stats = e.message; return null; });
  for (const k of ['clog', 'stats']) if (/fetch failed|ENOTFOUND|ECONN|abort/i.test(errors[k] || '')) errors[k] = 'Couldn\'t reach TempleOSRS';
  if (errors.clog && errors.stats === errors.clog) delete errors.stats;
  if (clog?.error) { errors.clog = clog.error.Message || clog.error.message || 'Temple has no collection log for this player yet. Sync it with the TempleOSRS plugin.'; }
  const ids = clog && !clog.error ? obtainedIds(clog) : null;
  // New slots since the last check become Moments (a screenshot of the same item is merged into one).
  const prev = new Set(store.get('temple.ids', [])); const first = !store.get('temple.ids');
  if (ids) {
    if (!first) for (const [id, x] of ids) if (!prev.has(id)) { const name = x.name || cat?.tabs.flatMap(t => t.pages.flatMap(p => p.items)).find(i => i.id === id)?.name || `item ${id}`; moments.add({ kind: 'clog', item: name, title: `New collection log slot: ${name}`, at: x.at || Date.now(), source: 'temple' }); }
    store.set('temple.ids', [...ids.keys()]);
  }
  const d = clog?.data || {}; const totals = d.total_collections_finished != null ? { got: +d.total_collections_finished, of: +d.total_collections_available || null } : null;
  const iron = (config.get().owner?.accountType || 'ironman') !== 'regular';
  view = { ready: !!(cat || ids), at: Date.now(), source: ids ? 'TempleOSRS' : 'RuneLite plugin file', catalogAt: cat?.at || null, ...build(cat, ids, totals), stats: stats && !stats.error ? statsFrom(stats, iron) : view.stats || null, errors };
  store.set('temple.cache', { ...view, errors: {} }); onView(view); return view;
}
let timer = null;
function start(cb) { onView = cb; if (view.ready) onView(view); tick().catch(() => {}); timer = setInterval(() => tick().catch(() => {}), 6 * 3600e3); return timer; }
module.exports = { start, tick, view: () => view, _obtainedIds: obtainedIds, _build: build, _statsFrom: statsFrom };
