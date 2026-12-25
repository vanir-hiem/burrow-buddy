const test = require('node:test');
const assert = require('node:assert');
const T = require('../src/core/todaygrid');
const KINDS = ['wide', 'medium'], EDITIONS = ['owner', 'buddy'];
const pin = (n) => Array.from({ length: n }, (_, i) => ({ id: `p:bo:boss${i}` }));

test('the usual layouts fit their grid', () => {
  for (const e of EDITIONS) for (const k of KINDS) assert.ok(T.grid(k, e).ok(T.usual(k, e)), `${k} ${e}`);
  for (const e of EDITIONS) for (const k of KINDS) assert.deepStrictEqual(T.usual(k, e), { space: [0, 0, 24, 13], timers: [0, 13, 12, 31], buddy: [12, 13, 24, 31] });
  for (const k of KINDS) assert.ok(T.grid(k, 'owner').ok({ ...T.usual(k, 'owner'), discord: [0, 31, 12, 44] }), 'Discord has a place, for a leader who asks for it');
});

test('an old list keeps what was hidden and what was pinned', () => {
  const list = [{ id: 'chores', hidden: true }, { id: 'timers', w: 2 }, { id: 'jellyfin' }, { id: 'p:sk:slayer', w: 1 }, { id: 'p:raids', w: 2 }, { id: 'discord' }, { id: 'char', hidden: true }, null, { id: 7 }];
  for (const k of KINDS) {
    const l = T.fromOld(list, k, 'owner'); assert.deepStrictEqual(Object.keys(l).sort(), ['discord', 'p:raids', 'p:sk:slayer', 'space', 'timers'], k); assert.ok(T.grid(k, 'owner').ok(l));
    assert.deepStrictEqual(Object.keys(T.fromOld(list, k, 'buddy')).sort(), ['p:raids', 'p:sk:slayer', 'space', 'timers'], 'a clanmate has no Discord panel');
  }
  assert.ok(!T.fromOld([{ id: 'discord', hidden: true }], 'wide', 'owner').discord);
  assert.deepStrictEqual(T.fromOld('nonsense', 'wide', 'owner'), T.usual('wide', 'owner'));
});

test('a pinned panel that finds no room is named, not lost', () => {
  const list = pin(30), g = T.convert(list, 'owner');
  assert.ok(T.clean(g));
  for (const k of KINDS) {
    const on = g[k].filter((p) => !p.off).map((p) => p.id); assert.ok(g.away[k].length, k);
    assert.deepStrictEqual(list.map((p) => p.id).filter((id) => !on.includes(id)), g.away[k], k);
  }
  assert.deepStrictEqual(T.convert(pin(2), 'owner').away, { wide: [], medium: [] });
});

test('clean refuses what is not an arrangement', () => {
  const good = T.convert([], 'owner'), wide = good.wide;
  assert.deepStrictEqual(T.clean(good), good); assert.deepStrictEqual(T.clean({ wide, medium: null }), { wide, medium: null });
  const swap = (i, x) => ({ wide: wide.map((p, n) => (n === i ? { ...p, ...x } : p)), medium: null });
  for (const bad of [null, 'x', [], { wide: 'x' }, { wide: [null] }, { wide: [] }, swap(1, { at: [0, 12, 6, 31] }), swap(1, { at: [0, 13, 6] }), swap(1, { at: [0, 13.5, 6, 31] }), swap(1, { at: [0, 13, 2, 31] }), swap(1, { at: [0, 13, 6, 99] }), swap(1, { id: '<b>' }), swap(1, { id: 'space' }),
    { wide: Array.from({ length: 61 }, (_, i) => ({ id: `p:bo:${i}`, at: [i % 6 * 4, (i / 6 | 0) * 4, i % 6 * 4 + 4, (i / 6 | 0) * 4 + 4] })) }]) assert.strictEqual(T.clean(bad), null, JSON.stringify(bad)?.slice(0, 80));
});

test('a leader who becomes a clanmate loses the Discord panel without the others moving, and gets it back in its place', () => {
  const g = T.convert([{ id: 'discord' }, { id: 'p:raids' }], 'owner'), all = T.open(g, 'owner'), S = T.open(g, 'buddy');
  for (const k of KINDS) { const { discord, ...rest } = all[k].lay; assert.ok(discord); assert.deepStrictEqual(S[k].lay, rest); }
  const L = T.grid('wide', 'buddy'), moved = T.put(S, 'wide', 'buddy', L.move(S.wide.lay, 'p:raids', 18, 40)); // arranging meanwhile
  assert.deepStrictEqual(T.open(T.clean(T.pack(moved, 'buddy')), 'owner').wide.lay.discord, all.wide.lay.discord);
});

test('if its place was taken meanwhile it is named when it returns, and stays on at the other width', () => {
  const g = T.convert([{ id: 'discord' }, { id: 'p:raids' }], 'owner'), save = (S, e) => T.clean(T.pack(S, e));
  for (const k of KINDS) {
    const o = KINDS.find((x) => x !== k), all = T.open(g, 'owner'), S = T.open(g, 'buddy'), spot = all[k].lay.discord;
    const saved = save(T.put(S, k, 'buddy', { ...S[k].lay, 'p:raids': spot }), 'buddy'); assert.deepStrictEqual(saved.away, { [k]: ['discord'], [o]: [] }, k);
    // still a clanmate, and Today is arranged again after a restart, at either width: it is put nowhere and not forgotten
    let still = T.open(saved, 'buddy');
    for (const at of KINDS) { still = T.open(save(T.put(still, at, 'buddy', still[at].lay), 'buddy'), 'buddy'); for (const x of KINDS) assert.ok(!still[x].lay.discord, `${k} ${at} ${x}`); }
    let S2 = T.open(save(still, 'buddy'), 'owner'); // a leader again
    assert.ok(!S2[k].lay.discord); assert.deepStrictEqual(S2.away[k], ['discord'], 'the note names it'); assert.deepStrictEqual(S2[o].lay.discord, all[o].lay.discord, 'its place at the other width');
    S2 = T.open(save(T.put(S2, k, 'owner', T.hide(T.grid(k, 'owner'), S2[k].lay, 'timers')), 'owner'), 'owner'); // one more change where it is not showing
    assert.ok(S2[o].lay.discord, 'still on at the other width'); assert.deepStrictEqual(S2.away[k], ['discord']);
  }
});

test('one damaged width does not cost the other one', () => {
  const g = T.convert([{ id: 'discord', hidden: true }, { id: 'p:raids' }], 'owner');
  for (const k of KINDS) {
    const o = KINDS.find((x) => x !== k), r = T.load({ ...g, [k]: [{ id: 'space', at: 'x' }] }, 'owner'); assert.deepStrictEqual(T.open(r, 'owner')[o], T.open(g, 'owner')[o], k); assert.deepStrictEqual(T.clean(r), r);
    assert.deepStrictEqual(Object.keys(T.open(r, 'owner')[k].lay).sort(), Object.keys(T.open(g, 'owner')[k].lay).sort(), 'the same panels, in places of their own');
  }
  assert.deepStrictEqual(T.load(g, 'owner'), g); for (const bad of [null, [], 'x', { wide: 'x', medium: 'x' }]) assert.strictEqual(T.load(bad, 'owner'), null);
});

test('the same panels show at both widths, each in its own place', () => {
  let S = T.open(null, 'owner'); const L = T.grid('wide', 'owner'), first = S;
  S = T.put(S, 'wide', 'owner', T.hide(L, S.wide.lay, 'timers'), { timers: S.wide.lay.timers }); assert.ok(!S.medium.lay.timers);
  S = T.put(S, 'wide', 'owner', T.add(L, S.wide.lay, 'timers', S.wide.was.timers)); assert.deepStrictEqual([S.wide.lay.timers, S.medium.lay.timers], [first.wide.lay.timers, first.medium.lay.timers]);
  for (const { id } of pin(8)) S = T.put(S, 'wide', 'owner', T.add(L, S.wide.lay, id));
  for (const { id } of pin(8)) assert.ok(S.wide.lay[id] && (S.medium.lay[id] || S.away.medium.includes(id)), id);
  const m = T.put(S, 'medium', 'owner', S.medium.lay); assert.deepStrictEqual(Object.keys(m.wide.lay), Object.keys(S.wide.lay), 'no room at one width does not take it off at the other');
  for (const k of KINDS) assert.ok(T.grid(k, 'owner').ok(S[k].lay));
});

test('many pins put on and taken off can still be saved', () => {
  let S = T.open(null, 'owner'); const L = T.grid('wide', 'owner');
  for (let i = 0; i < 70; i++) { const id = `p:bo:b${i}`, lay = T.add(L, S.wide.lay, id); S = T.put(S, 'wide', 'owner', lay); S = T.put(S, 'wide', 'owner', T.hide(L, lay, id), { ...S.wide.was, [id]: lay[id] }); }
  assert.ok(T.clean(T.pack(S, 'owner'))); assert.deepStrictEqual(S.wide.lay.timers, [0, 13, 12, 31], 'and the panel above has not grown');
});

test('a drag that is sideways to the eye moves sideways: a row is less than half as high as a column is wide', () => {
  const L = T.grid('wide', 'owner'), l = { a: [0, 0, 6, 18], b: [6, 0, 14, 18] };
  assert.deepStrictEqual(T.move(L, l, 'a', 5, 4, 'b', 68 / 30), { b: [0, 0, 8, 18], a: [8, 0, 14, 18] });
  assert.deepStrictEqual(T.move(L, l, 'a', 1, 20, null, 68 / 30).a, [1, 20, 7, 38], 'a free place is taken exactly');
});
