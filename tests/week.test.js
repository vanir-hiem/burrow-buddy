// "Run next week" (watchers/week.js) with stand-ins for everything it would reach: no Discord, no Wise Old Man, no Notion.
require('./no-electron');
const test = require('node:test'), assert = require('node:assert/strict');

const stub = (file, exports) => { require.cache[require.resolve(file)] = { exports }; };
const kept = {}, used = [], lines = [];
stub('../src/core/config', { get: () => ({ clan: {}, wom: { groupId: 1 } }), secret: (k) => (/Webhook$/.test(k) ? `https://discord.invalid/${k}` : 'x') });
stub('../src/core/store', { get: (k, d) => (k in kept ? kept[k] : d), set: (k, v) => { kept[k] = v; } });
stub('../src/core/errlog', { record() {} });
stub('../src/watchers/clan', { usedPick: (m) => used.push(m) });
stub('../src/watchers/hub', { setCurrentWeek: async (l) => { lines.push(l); return 'ok'; } });
const week = require('../src/watchers/week');

test('nothing is announced and no event is made before its competition exists, and Go again mends it', async (t) => {
  const out = [], real = global.fetch; let down = () => true, id = 700; t.after(() => { global.fetch = real; });
  global.fetch = async (url, o) => {
    const json = typeof o.body === 'string' ? JSON.parse(o.body) : JSON.parse(o.body.get('payload_json')), wom = /wiseoldman/.test(url);
    if (wom && down(json)) return new Response('{"message":"down"}', { status: 503 });
    out.push([wom ? 'wom' : /scheduled-events/.test(url) ? 'event' : 'post', JSON.stringify(json)]); return new Response(JSON.stringify({ id: ++id }));
  };
  const arg = { boss: { name: 'Zalcano', metric: 'zalcano' }, skill: { name: 'Mining', metric: 'mining' } }, kinds = () => out.map(([k]) => k).join(), go = async () => { out.length = 0; const r = await week.run(arg); return Object.fromEntries(r.steps.map((s) => [s.id, s])); };
  let s = await go(); assert.equal(kinds(), '', 'Wise Old Man is down: nothing goes out'); assert.deepEqual([s.post.ok, s.events.ok], [false, false]); for (const k of ['post', 'events']) assert.match(s[k].msg, /Waiting for the Wise Old Man competition/);
  down = (j) => j.metric === 'mining'; s = await go(); assert.equal(kinds(), 'wom,post,event', 'only the one that exists'); assert.match(out[1][1], /competitions\/701/); assert.equal(s.post.ok, false);
  down = () => false; s = await go(); assert.equal(kinds(), 'wom,post,event', 'and then only the other one'); assert.match(out[1][1], /Mining/); assert.match(out[1][1], /competitions\/704/); assert.doesNotMatch(out[1][1], /once the competition exists/); assert.deepEqual(Object.values(s).map((x) => x.ok), [true, true, true, true]);
  await go(); assert.equal(kinds(), '', 'done is done'); assert.deepEqual(used, ['zalcano', 'mining']);
});
test('an unfinished run goes on with its own numbers, picks and dates after a restart and past its Sunday, and never makes a second pair', async (t) => {
  const real = global.fetch, out = []; let discord = false, id = 800; t.after(() => { global.fetch = real; }); for (const k in kept) delete kept[k]; kept['week.n'] = { botw: 11, sotw: 21 };
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 0, 9, 12) }); // a Friday
  global.fetch = async (url, o) => { const wom = /wiseoldman/.test(url), json = typeof o.body === 'string' ? JSON.parse(o.body) : JSON.parse(o.body.get('payload_json')); if (!wom && !discord) return new Response('{"message":"down"}', { status: 503 }); out.push([wom ? 'wom' : /scheduled-events/.test(url) ? 'event' : 'post', JSON.stringify(json)]); return new Response(JSON.stringify({ id: ++id })); };
  const A = { boss: { name: 'Zalcano', metric: 'zalcano' }, skill: { name: 'Mining', metric: 'mining' } }, B = { boss: { name: 'Nex', metric: 'nex' }, skill: { name: 'Hunter', metric: 'hunter' } }, nums = (p) => [p.botw.n, p.sotw.n], sunday = new Date(2026, 0, 11, 20).getTime();
  const first = (await week.run({ ...A, picked: true })).plan; assert.deepEqual([nums(first), first.start], [[12, 22], sunday]); assert.equal(out.length, 2, 'both competitions');
  for (const arg of [A, { ...A, picked: true }, B]) assert.deepEqual(nums(week.preview(arg).plan), [12, 22], 'after a restart: its own numbers, not the next ones');
  t.mock.timers.setTime(sunday + 36e5); // the suggestions change on Sunday evening too
  for (const arg of [B, { ...A, picked: true }]) assert.deepEqual([week.preview(arg).plan.key, week.preview(arg).plan.start, nums(week.preview(arg).plan)], [first.key, sunday, [12, 22]]);
  const other = week.preview({ ...B, picked: true }).plan; assert.deepEqual([other.botw.metric, other.start, nums(other)], ['nex', new Date(2026, 0, 18, 20).getTime(), [13, 23]], 'another pick starts over');
  discord = true; out.length = 0; const r = await week.run(B); assert.equal(r.ok, true); assert.deepEqual(out.map(([k]) => k), ['post', 'post', 'event', 'event'], 'only what was left'); assert.match(out[0][1], /#12[^]*Zalcano|Zalcano[^]*#12/);
  const next = week.preview(B).plan; assert.deepEqual([next.botw.metric, next.start, nums(next)], ['nex', new Date(2026, 0, 18, 20).getTime(), [13, 23]], 'done: the next week');
});
test('a run that made nothing moves on with the week, and so does one whose week is over', async (t) => {
  const real = global.fetch; let up = false; t.after(() => { global.fetch = real; }); for (const k in kept) delete kept[k];
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 0, 9, 12) }); global.fetch = async (url) => (up && /wiseoldman/.test(url) ? new Response('{"id":1}') : new Response('{"message":"down"}', { status: 503 }));
  const A = { boss: { name: 'Zalcano', metric: 'zalcano' }, skill: { name: 'Mining', metric: 'mining' } }, start = () => new Date(week.preview(A).plan.start).getDate();
  await week.run(A); t.mock.timers.setTime(new Date(2026, 0, 12, 12).getTime()); assert.equal(start(), 18);
  up = true; await week.run(A); t.mock.timers.setTime(new Date(2026, 0, 20, 12).getTime()); assert.equal(start(), 18, 'half done'); t.mock.timers.setTime(new Date(2026, 0, 26, 12).getTime()); assert.equal(start(), 1);
});
