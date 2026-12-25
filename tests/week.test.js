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
