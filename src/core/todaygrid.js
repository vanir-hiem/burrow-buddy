// Where Today's panels sit: 24 columns, rows of 30px, each panel [left, top, right, bottom]. The moving itself is burrow-ui's layout.js.
// The page and the app both load this; nothing in here touches the page or the disk. Saved as { wide, medium, away, told }: a list for each
// width, the panels that found no room there, and those of them the owner has read about. A null list is the usual layout.
(function (root) {
const node = typeof module !== 'undefined', makeLayout = node ? require('burrow-ui/layout.js') : root.BurrowUI.makeLayout;
const KINDS = ['wide', 'medium'], MOST = 60, SPACE = [0, 0, 24, 13], USUAL = { space: SPACE, timers: [0, 13, 12, 31], buddy: [12, 13, 24, 31] };
const SPOTS = { // owner: a clan leader, who can have Discord on Today too
  owner: { ...USUAL, discord: [0, 31, 12, 44] },
  buddy: USUAL,
};
const GRID = Object.fromEntries(Object.entries(SPOTS).map(([e, s]) => [e, Object.fromEntries(KINDS.map((k) => [k, makeLayout({ W: 24, H: 52, USUAL: s, MIN: { space: [9, 7] } })]))]));
const grid = (kind, edition) => GRID[edition][kind];
const ID = /^(space|discord|timers|buddy|p:[\w:.-]{1,80})$/, PIN = /^p:(sk:|bo:|(clues|clog|pets|hunt|raids|gains|quests|diaries|ca)$)/;
const belongs = (id, edition) => Object.hasOwn(SPOTS[edition], id) || id.startsWith('p:');

function usual(kind, edition) {
  const L = grid(kind, edition), l = L.copy(L.USUAL);
  if (edition === 'owner') delete l.discord; // there, but off until it is asked for
  return l;
}
// The first free place for a panel of this size.
function free(L, l, id, w, h) {
  if (Object.keys(l).length < MOST) for (let y = 0; y <= L.H - h; y++) for (let x = 0; x <= L.W - w; x++) if (!Object.values(l).some((r) => r[0] < x + w && x < r[2] && r[1] < y + h && y < r[3])) return { ...l, [id]: [x, y, x + w, y + h] };
  return null;
}
const LOW = [10, 7, 5, 4]; // a pinned panel is 6 columns wide and this many rows high: lower only when there is no room otherwise
// Takes a panel off. Neighbours beside or below it close the gap; one above does not grow down into it, because Today has room to spare
// below and it would get longer each time.
function hide(L, l, id) {
  const n = L.hide(l, id); if (!Object.keys(n).some((k) => n[k][3] > l[k][3])) return n;
  const left = L.copy(l); delete left[id]; return left;
}
// Puts a panel on: where it was or usually is, or else in the first free place. null when there is no room.
function add(L, l, id, was) {
  const at = was || L.USUAL[id];
  return at ? (Object.keys(l).length < MOST ? L.show(l, id, at) : null) : LOW.reduce((n, h) => n || free(L, l, id, 6, h), null) || free(L, l, id, 4, 4);
}

// ---- the list Today kept before it had a grid: [{ id, w, hidden }] ----
const NAMES = { char: 'buddy', daily: 'timers', weekly: 'timers', chores: 'timers' };
function read(list, edition) {
  const now = (Array.isArray(list) ? list : []).filter((x) => typeof x?.id === 'string').map((x) => ({ id: Object.hasOwn(NAMES, x.id) ? NAMES[x.id] : x.id, hidden: !!x.hidden }))
    .filter((x) => (x.id.startsWith('p:') ? PIN : ID).test(x.id) && belongs(x.id, edition));
  const on = [...new Set(now.filter((x) => !x.hidden).map((x) => x.id))];
  return { on, off: [...new Set(now.map((x) => x.id))].filter((id) => !on.includes(id)) };
}
function fromOld(list, kind, edition) {
  const L = grid(kind, edition), { on, off } = read(list, edition); let l = usual(kind, edition), best = null;
  for (const id of off) if (l[id]) l = hide(L, l, id);
  for (const h of LOW) { // all of them a little lower is better than some of them put away
    let n = l;
    for (const id of on) if (!n[id]) { const spot = L.USUAL[id] && { ...n, [id]: [...L.USUAL[id]] }; n = spot && L.ok(spot) ? spot : free(L, n, id, 6, h) || n; } // nobody else makes room for it
    if (!best || Object.keys(n).length > Object.keys(best).length) best = n;
    if (on.every((id) => n[id])) break;
  }
  return best;
}
function convert(list, edition) {
  const out = { away: {}, told: [] }, { on } = read(list, edition);
  for (const k of KINDS) { const l = fromOld(list, k, edition); out[k] = grid(k, edition).pack(l); out.away[k] = on.filter((id) => !l[id]); }
  return out;
}

// ---- what is saved, in and out ----
const ids = (list) => (Array.isArray(list) ? [...new Set(list.filter((id) => typeof id === 'string' && ID.test(id)))].slice(0, 200) : []);
function clean(saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return null;
  const out = {};
  for (const k of KINDS) {
    const list = saved[k]; if (list == null) { out[k] = null; continue; }
    if (!Array.isArray(list) || list.length > MOST) return null;
    const names = list.map((p) => p?.id); if (new Set(names).size !== names.length || !names.every((id) => typeof id === 'string' && ID.test(id)) || !grid(k, 'owner').unpack(list, names)) return null;
    out[k] = list.map((p) => ({ id: p.id, at: [...p.at], ...(p.off && { off: true }) }));
  }
  if (saved.away) out.away = Object.fromEntries(KINDS.map((k) => [k, ids(saved.away[k])]));
  if (saved.told) out.told = ids(saved.told);
  return out;
}
// What is on the disk. One damaged width gets the same panels as the good one, in places of its own; null when there is nothing to go by.
function load(saved, edition) {
  const whole = clean(saved); if (whole || !saved || typeof saved !== 'object') return whole;
  const bad = KINDS.filter((k) => !clean({ [k]: saved[k] })); if (bad.length !== 1) return null;
  const k = KINDS.find((x) => x !== bad[0]), S = open(clean({ ...saved, [bad[0]]: null }), edition);
  return pack(put(S, k, edition, S[k].lay), edition);
}
// What the page works with. A panel this edition has not got (Discord, for someone who is no longer a leader) is left out; the others stay
// where they are, and `kept` holds its place.
function open(saved, edition) {
  const S = { away: Object.fromEntries(KINDS.map((k) => [k, [...(saved?.away?.[k] || [])]])), told: [...(saved?.told || [])] };
  const lost = (id) => !belongs(id, edition); S.gone = [...S.away.wide, ...S.away.medium].filter(lost);
  for (const k of KINDS) {
    const list = saved?.[k], { lay, was } = (list && grid(k, edition).unpack(list, list.map((p) => p.id))) || { lay: usual(k, edition), was: {} }, kept = {};
    for (const id of Object.keys(lay)) if (lost(id)) { kept[id] = lay[id]; S.gone.push(id); delete lay[id]; }
    S[k] = { lay, was, kept };
  }
  return S;
}
function pack(S, edition) {
  const out = { away: { ...S.away }, told: S.told };
  for (const k of KINDS) {
    const L = grid(k, edition), lay = { ...S[k].lay }, was = { ...S[k].was };
    for (const [id, at] of Object.entries(S[k].kept)) if (L.ok({ ...lay, [id]: at })) lay[id] = at; else { was[id] = at; out.away[k] = [...out.away[k], id]; } // back in its place with the edition, or named if that was taken
    const list = L.pack(lay, was); out[k] = [...list.filter((p) => !p.off), ...list.filter((p) => p.off)].slice(0, MOST);
  }
  return out;
}
// A new layout for one width. The other width shows the same panels, each in the place it has there.
function put(S, kind, edition, lay, was = S[kind].was) {
  const other = KINDS.find((k) => k !== kind), L = grid(other, edition), here = (id) => !S.gone.includes(id), away = S.away[kind].filter((id) => !lay[id]), on = new Set([...Object.keys(lay), ...away].filter(here));
  let there = S[other].lay; const spots = { ...S[other].was }, none = S.away[other].filter((id) => !here(id)); // who has left is put nowhere, and not forgotten
  for (const id of Object.keys(there)) if (!on.has(id)) { spots[id] = there[id]; there = hide(L, there, id); }
  for (const id of on) if (!there[id]) { const n = add(L, there, id, spots[id]); if (n) there = n; else none.push(id); }
  return { gone: S.gone, [kind]: { ...S[kind], lay, was }, [other]: { ...S[other], lay: there, was: spots }, away: { [kind]: away, [other]: none }, told: S.told.filter((id) => away.includes(id) || none.includes(id)) };
}

// ---- helpers for the page ----
// burrow-ui weighs sideways against up and down for the Hub's cells, which are nearly square. Here a column is over twice as wide as a row is
// high (k rows), so a drag that is sideways to the eye is given to it as one, unless the panel can land exactly where it is held.
function move(L, l, id, x, y, over, k) {
  const [a, b, c, d] = l[id], cx = Math.max(0, Math.min(L.W - c + a, x)), cy = Math.max(0, Math.min(L.H - d + b, y));
  const level = Math.abs(cx - a) * k >= Math.abs(cy - b) && !L.ok({ ...l, [id]: [cx, cy, cx + c - a, cy + d - b] });
  return (level && L.move(l, id, x, b, over)) || L.move(l, id, x, y, over);
}
const order = (l) => Object.keys(l).sort((a, b) => l[a][1] - l[b][1] || l[a][0] - l[b][0]); // as you read it
const same = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((id) => b[id] && String(a[id]) === String(b[id]));

const api = { KINDS, grid, usual, fromOld, convert, clean, load, open, pack, put, add, hide, move, order, same };
if (node) module.exports = api; else root.TodayRules = api;
})(globalThis);
