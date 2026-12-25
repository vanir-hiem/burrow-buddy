// "Run next week" (watchers/week.js) with stand-ins for everything it would reach: no Discord, no Wise Old Man, no Notion.
require('./no-electron');
const test = require('node:test'), assert = require('node:assert/strict');

const stub = (file, exports) => { require.cache[require.resolve(file)] = { exports }; };
const kept = {}, used = [], lines = [];
stub('../src/core/config', { get: () => ({ clan: {}, wom: { groupId: 1 } }), secret: (k) => (/Webhook$/.test(k) ? `https://discord.invalid/${k}` : 'x') });
stub('../src/core/store', { get: (k, d) => (k in kept ? kept[k] : d), set: (k, v) => { kept[k] = v; } });
stub('../src/core/errlog', { record() {} });
stub('../src/watchers/clan', { usedPick: (m) => used.push(m) });
let noNotion = false; stub('../src/watchers/hub', { setCurrentWeek: async (l) => { if (noNotion) throw new Error('Notion is down.'); lines.push(l); return 'ok'; } });
// the app's own file with a server id put in, or left empty: nothing here can reach a server
const load = (guild) => { const M = require('node:module'), file = require.resolve('../src/watchers/week'), m = new M(file, module); m.filename = file; m.paths = module.paths; m._compile(require('node:fs').readFileSync(file, 'utf8').replace(/const GUILD = '\d*'/, `const GUILD = '${guild}'`), file); return m.exports; };
const week = load('1'), wom = require('../src/watchers/wom');
const A = { boss: { name: 'Zalcano', metric: 'zalcano' }, skill: { name: 'Mining', metric: 'mining' } }, B = { boss: { name: 'Nex', metric: 'nex' }, skill: { name: 'Hunter', metric: 'hunter' } };
const FRIDAY = new Date(2026, 0, 9, 12), SUNDAY = new Date(2026, 0, 11, 20).getTime(), DAY = 864e5;
// Everything that would go out, on an empty store and a Friday. answer(kind, json) gives a Response, or an error to throw; nothing: it works.
function world(t) {
  const real = global.fetch, w = { out: [], answer: () => null }; let id = 900; t.after(() => { global.fetch = real; }); for (const k in kept) delete kept[k]; t.mock.timers.enable({ apis: ['Date'], now: FRIDAY });
  global.fetch = async (url, o) => { const kind = /wiseoldman/.test(url) ? 'wom' : /scheduled-events/.test(url) ? 'event' : /pvmWebhook/.test(url) ? 'pvm' : 'skilling', json = typeof o.body === 'string' ? JSON.parse(o.body) : JSON.parse(o.body.get('payload_json')); w.out.push(kind); const a = await w.answer(kind, json); if (a instanceof Error) throw a; return a || new Response(JSON.stringify({ id: ++id })); };
  w.go = async (arg, on = week) => { w.out.length = 0; for (const k in kept) kept[k] = JSON.parse(JSON.stringify(kept[k])); const r = await on.run(arg); return { ...r, sent: w.out.join(), by: Object.fromEntries((r.steps || []).map((s) => [s.id, s])) }; }; return w;
}
const down = () => new Response('{"message":"down"}', { status: 429 }), lost = () => Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error('gone'), { code: 'ECONNRESET' }) }), never = (code) => Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error(code), { code }) });

test('nothing is announced and no event is made before its competition exists, and Go again mends it', async (t) => {
  const out = [], real = global.fetch; let down = () => true, id = 700; t.after(() => { global.fetch = real; });
  global.fetch = async (url, o) => {
    const json = typeof o.body === 'string' ? JSON.parse(o.body) : JSON.parse(o.body.get('payload_json')), wom = /wiseoldman/.test(url);
    if (wom && down(json)) return new Response('{"message":"down"}', { status: 429 });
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
  global.fetch = async (url, o) => { const wom = /wiseoldman/.test(url), json = typeof o.body === 'string' ? JSON.parse(o.body) : JSON.parse(o.body.get('payload_json')); if (!wom && !discord) return new Response('{"message":"down"}', { status: 429 }); out.push([wom ? 'wom' : /scheduled-events/.test(url) ? 'event' : 'post', JSON.stringify(json)]); return new Response(JSON.stringify({ id: ++id })); };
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
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 0, 9, 12) }); global.fetch = async (url) => (up && /wiseoldman/.test(url) ? new Response('{"id":1}') : new Response('{"message":"down"}', { status: 429 }));
  const A = { boss: { name: 'Zalcano', metric: 'zalcano' }, skill: { name: 'Mining', metric: 'mining' } }, start = () => new Date(week.preview(A).plan.start).getDate();
  await week.run(A); t.mock.timers.setTime(new Date(2026, 0, 12, 12).getTime()); assert.equal(start(), 18);
  up = true; await week.run(A); t.mock.timers.setTime(new Date(2026, 0, 20, 12).getTime()); assert.equal(start(), 18, 'half done'); t.mock.timers.setTime(new Date(2026, 0, 26, 12).getTime()); assert.equal(start(), 1);
});
test('posted, but another step failed: it goes on until its week begins, whatever is suggested then', async (t) => {
  const w = world(t); w.answer = (k) => k === 'event' && down(); let r = await w.go(A); assert.equal(r.sent, 'wom,wom,pvm,skilling,event,event'); assert.equal(r.by.post.ok, true);
  assert.equal(week.preview(B).plan.key, r.plan.key, 'another suggestion is not another week'); w.answer = () => null; r = await w.go(B); assert.deepEqual([r.sent, r.ok], ['event,event', true]);
  const w2 = world2(t, w); w2.answer = (k) => k === 'event' && down(); await w2.go(A); t.mock.timers.setTime(SUNDAY + 36e5); assert.equal(week.preview(B).plan.start, SUNDAY + 7 * DAY, 'its week has begun: the next one'); assert.equal(week.preview(B).already, null);
});
const world2 = (t, w) => { for (const k in kept) delete kept[k]; t.mock.timers.setTime(FRIDAY.getTime()); return w; };
test('a second pair in the same days is refused until it is asked for', async (t) => {
  const w = world(t), first = await w.go(A), says = /^This week already has Zalcano and Mining on Wise Old Man\./; assert.equal(first.ok, true); assert.equal(week.preview(A).already, null, 'the same run again');
  for (const [arg, why] of [[B, 'another suggestion'], [{ ...B, picked: true }, 'another pick'], [{ ...A, start: SUNDAY + DAY }, 'the start a day later'], [{ ...A, start: SUNDAY - DAY, end: SUNDAY + DAY }, 'a day earlier']]) {
    assert.match(week.preview(arg).already, says, why); for (const second of [undefined, 'yes', 1]) { const r = await w.go({ ...arg, second }); assert.deepEqual([r.ok, r.sent], [false, ''], why); assert.match(r.msg, says); }
  }
  assert.equal((await w.go(A)).sent, '', 'and nothing is forgotten by asking'); assert.equal(week.preview({ ...B, start: SUNDAY + 7 * DAY, end: SUNDAY + 14 * DAY }).already, null, 'the next week starts as this one ends');
  w.answer = () => down(); let r = await w.go({ ...B, picked: true, second: true }); assert.equal(r.sent, 'wom,wom'); assert.match(week.preview({ boss: B.boss, skill: A.skill, picked: true }).already, says, 'a second one that made nothing does not hide the first');
  w.answer = () => null; r = await w.go({ ...B, picked: true, second: true }); assert.equal(r.sent, 'wom,wom,pvm,skilling,event,event'); assert.equal((await w.go({ ...B, picked: true })).sent, '', 'its own run goes on without the question');
});
test('half done, then the start moved a day: refused, and the first one still goes on', async (t) => {
  const w = world(t); w.answer = (k, j) => (k === 'wom' && j.metric === 'mining') && down(); assert.equal((await w.go(A)).sent, 'wom,wom,pvm,event');
  const moved = await w.go({ ...A, start: SUNDAY + DAY }); assert.deepEqual([moved.ok, moved.sent], [false, '']); assert.match(moved.msg, /already has Zalcano on Wise Old Man/); w.answer = () => null; assert.equal((await w.go(A)).sent, 'wom,skilling,event');
});
test('without a server id there is no step for Discord events, and a run can end', async (t) => {
  const w = world(t), none = load(''); noNotion = true; let r = await w.go(A, none); assert.equal(r.ok, false); assert.equal(none.preview(B).plan.key, r.plan.key, 'only Notion is left, and it is still the same run'); noNotion = false; r = await w.go(B, none); assert.deepEqual([r.ok, r.sent], [true, '']); world2(t, w); assert.deepEqual(none.preview(A).steps.map((s) => s.id), ['wom', 'post', 'notion']); r = await w.go(A, none); assert.deepEqual([r.ok, r.sent], [true, 'wom,wom,pvm,skilling']); assert.equal(none.preview(B).plan.botw.metric, 'nex');
});
test('an answer that got lost: named, and sent again only after a look', async (t) => {
  const w = world(t), at = (arg) => week.preview(arg).maybe;
  for (const e of [lost(), new DOMException('The operation was aborted due to timeout', 'TimeoutError')]) {
    world2(t, w); w.answer = (k) => k === 'pvm' && e; let r = await w.go(A); assert.equal(r.sent, 'wom,wom,pvm,skilling,event,event', 'the other post still goes'); assert.match(r.by.post.msg, /No answer came back\. The post in #pvm may already be there\. Look first\./); assert.deepEqual(at(A), [{ at: 'post.botw', say: 'The post in #pvm may already be there. Look first.' }]);
    w.answer = () => null; for (const lost of [undefined, true, ['post.botw'], { 'post.sotw': 'again' }, { 'post.botw': true }, { 'post.botw': 'look' }]) { r = await w.go({ ...A, lost }); assert.equal(r.sent, '', JSON.stringify(lost)); assert.match(r.by.post.msg, /Not sent again\. The post in #pvm may already be there/); }
    w.answer = () => never('ENOTFOUND'); await w.go({ ...A, lost: { 'post.botw': 'again' } }); assert.equal(at(A).length, 1, 'the first one is still not known'); w.answer = () => null; r = await w.go({ ...A, lost: { 'post.botw': 'again' } }); assert.deepEqual([r.sent, r.ok, at(A).length], ['pvm', true, 0]);
  }
  world2(t, w); w.answer = (k, j) => k === 'wom' && j.metric === 'zalcano' && lost(); let r = await w.go(A); assert.equal(r.sent, 'wom,wom,skilling,event'); assert.match(r.by.wom.msg, /The Zalcano competition may already be on Wise Old Man\. Look first\./); assert.match(week.preview({ ...A, start: SUNDAY + DAY }).already, /already has Zalcano and Mining/);
  t.mock.timers.setTime(SUNDAY + 36e5); assert.equal(week.preview(B).plan.key, r.plan.key, 'past its Sunday too'); w.answer = () => null; assert.equal((await w.go(A)).sent, ''); assert.equal((await w.go({ ...A, lost: { 'wom.botw': 'again' } })).sent, 'wom,pvm,event');
  world2(t, w); w.answer = (k) => k === 'wom' && lost(); await w.go(A); assert.match(week.preview({ ...B, picked: true }).already, /^This week may already have Zalcano and Mining/); assert.equal(week.preview(B).plan.botw.metric, 'zalcano');
  world2(t, w); w.answer = (k) => k === 'pvm' && new Response(new ReadableStream({ start(c) { c.error(new Error('cut')); } })); assert.match((await w.go(A)).by.post.msg, /may already be there/, 'it said yes and was cut off');
});
test('Wise Old Man answers without a competition: not done, and nothing is announced', async (t) => {
  const w = world(t); w.answer = (k) => k === 'wom' && new Response('{}'); const r = await w.go(A); assert.equal(r.sent, 'wom,wom'); assert.equal(r.by.wom.ok, false); assert.match(r.by.wom.msg, /did not say which competition it made\. The Zalcano competition may already be/); assert.equal((await w.go(A)).sent, '');
});
test('what surely never left, and a real no, are tried again without a question', async (t) => {
  const w = world(t); for (const e of ['ENOTFOUND', 'ECONNREFUSED', 'ENETUNREACH'].map((c) => () => never(c)).concat(down)) { world2(t, w); w.answer = (k) => k === 'pvm' && e(); await w.go(A); assert.deepEqual(week.preview(A).maybe, []); w.answer = () => null; assert.equal((await w.go(A)).sent, 'pvm'); }
});
test('one at a time: a second Go or the winners do nothing while one is going out, and a mark is kept before anything goes', async (t) => {
  const w = world(t); let open; const wait = new Promise((r) => { open = r; }), seen = []; w.answer = async (k) => { seen.push(Object.keys(Object.values(kept['week.progress'])[0].maybe).join()); await wait; };
  const one = week.run(A), two = await week.run(A), win = await week.postWinners(5); for (const r of [two, win]) { assert.equal(r.ok, false); assert.match(r.msg, /still sending/); } open(); assert.equal((await one).ok, true); assert.equal(w.out.length, 6); assert.equal(seen[0], 'wom.botw'); w.answer = () => null; assert.equal((await w.go(A)).ok, true, 'free again');
});
test('the winners: a lost answer is not sent again before a look', async (t) => {
  const w = world(t), was = wom.view; t.after(() => { wom.view = was; }); wom.view = () => ({ competitions: [{ id: 5, kind: 'BOTW', ended: true, title: 'Boss of the Week: Zalcano', target: 'Zalcano', top: [{ name: 'Sample Fisher', gained: 9 }] }] });
  w.answer = () => never('ENOTFOUND'); assert.equal((await week.postWinners(5)).ok, false); assert.equal(week.view().maybe[5], undefined); w.answer = () => lost(); let r = await week.postWinners(5); assert.match(r.msg, /The winners may already be in #pvm\. Look first\./); assert.equal(week.view().maybe[5], true);
  w.answer = () => null; w.out.length = 0; r = await week.postWinners(5); assert.match(r.msg, /Not sent again/); for (const x of [true, 'look', 'yes']) await week.postWinners(5, x); assert.equal(w.out.length, 0); r = await week.postWinners(5, 'again'); assert.equal(r.ok, true); assert.equal(w.out.length, 1); assert.equal(week.view().maybe[5], undefined); assert.match((await week.postWinners(5, 'again')).msg, /Already posted/);
});
test('an answer of 500 or more may have arrived too, one of 400 has not', async (t) => {
  const w = world(t), broken = (status) => new Response('{"message":"oops"}', { status }), was = wom.view; t.after(() => { wom.view = was; });
  for (const [kind, at] of [['wom', 'wom.botw'], ['pvm', 'post.botw'], ['event', 'events.botw']]) {
    world2(t, w); w.answer = (k) => k === kind && broken(502); const r = await w.go(A), ids = () => week.preview(A).maybe.map((m) => m.at); assert.ok(ids().includes(at), at); assert.match(r.by[at.split('.')[0]].msg, /The answer was an error \(502\)\. .+ may already be .+ Look first\./); w.answer = () => null; assert.ok(!(await w.go(A)).sent.includes(kind), 'not by itself');
    world2(t, w); w.answer = (k) => k === kind && broken(404); await w.go(A); assert.deepEqual(ids(), []);
  }
  wom.view = () => ({ competitions: [{ id: 6, kind: 'SOTW', ended: true, title: 'Skill of the Week: Mining', target: 'Mining', top: [{ name: 'Sample Fisher', gained: 9 }] }] });
  w.answer = () => broken(500); assert.match((await week.postWinners(6)).msg, /error \(500\)\. The winners may already be in #skilling/); w.out.length = 0; assert.equal((await week.postWinners(6)).ok, false); assert.equal(w.out.length, 0);
  const there = await week.postWinners(6, 'there'); assert.equal(there.ok, true); assert.match(there.crown, /Sample Fisher/); assert.equal(w.out.length, 0); assert.ok(week.view().winners[6]); assert.equal(week.view().maybe[6], undefined);
});
test('"It is there" marks a post as done and sends nothing, and only for one that got lost', async (t) => {
  const w = world(t); w.answer = (k) => k === 'pvm' && lost(); await w.go(A); w.answer = () => null;
  const r = await w.go({ ...A, lost: { 'post.botw': 'there' } }); assert.deepEqual([r.ok, r.sent], [true, '']); assert.deepEqual(week.preview(A).maybe, []); assert.equal((await w.go(A)).sent, '');
  world2(t, w); assert.equal((await w.go({ ...A, lost: { 'wom.botw': 'there', 'post.botw': 'there', 'post.sotw': 'there' }, links: { 'wom.botw': '7' } })).sent, 'wom,wom,pvm,skilling,event,event', 'nothing was lost, so nothing is skipped');
});
test('"It is there" for a competition needs its link, and that has to be the right one', async (t) => {
  const w = world(t), at = 'wom.botw', real = global.fetch; let comp = {}, asked = []; t.after(() => { global.fetch = real; });
  const go = (link) => { asked = []; return w.go({ ...A, lost: { [at]: 'there' }, links: { [at]: link } }); }, send = global.fetch, right = { metric: 'zalcano', groupId: 1, startsAt: new Date(SUNDAY).toISOString(), endsAt: new Date(SUNDAY + 7 * DAY).toISOString() };
  global.fetch = async (url, o) => { if (o.method) return send(url, o); asked.push(url); return comp instanceof Response ? comp.clone() : new Response(JSON.stringify(comp)); };
  w.answer = (k, j) => k === 'wom' && j.metric === 'zalcano' && lost(); await w.go(A); w.answer = () => null; comp = right;
  for (const bad of [undefined, '', 'soon', '-4', '0', 'https://example.com/competitions/77', 'https://wiseoldman.net/players/77', { a: 1 }]) { const r = await go(bad); assert.deepEqual([r.sent, asked.length], ['', 0], String(bad)); assert.match(r.by.wom.msg, /link or number/); assert.equal(week.preview(A).maybe.length, 1); }
  for (const [c, words] of [[{ ...right, metric: 'nex' }, /not the Zalcano competition/], [{ ...right, startsAt: '2025-01-05T00:00:00Z', endsAt: '2025-01-12T00:00:00Z' }, /not the Zalcano competition/], [{ ...right, groupId: 2 }, /not the Zalcano competition/], [new Response('{}', { status: 404 }), /no competition 77/], [new Response('{}', { status: 503 }), /could not be checked/]]) { comp = c; const r = await go('77'); assert.equal(r.sent, ''); assert.match(r.by.wom.msg, words); assert.equal(week.preview(A).maybe.length, 1, 'still lost'); }
  comp = right; const r = await go(' https://wiseoldman.net/competitions/77?x=1 '); assert.match(asked[0], /competitions\/77$/); assert.deepEqual([r.ok, r.sent], [true, 'pvm,event']); assert.equal(kept['week.progress'][r.plan.key].wom.botw, 77); assert.match(JSON.stringify(week.preview(A).messages.botw), /competitions\/77/);
});
test('a lost one whose week has begun does not hold up the next week', async (t) => {
  const w = world(t), next = SUNDAY + 7 * DAY; for (const kind of ['pvm', 'wom']) {
    world2(t, w); w.answer = (k) => k === kind && lost(); await w.go(A); w.answer = () => null; t.mock.timers.setTime(SUNDAY + 5 * DAY); assert.equal(week.preview(B).plan.start, SUNDAY, 'by itself it is still the old one');
    for (const [arg, start] of [[{ ...B, picked: true }, next], [{ ...B, start: next }, next], [{ ...B, start: next + 7 * DAY }, next + 7 * DAY], [{ ...A, picked: true, start: next }, next]]) { const pv = week.preview(arg); assert.deepEqual([pv.already, pv.plan.start, pv.plan.end, pv.plan.botw.metric], [null, start, start + 7 * DAY, arg.boss.metric], JSON.stringify(arg)); assert.deepEqual(pv.maybe, []); }
    const r = await w.go({ ...B, start: next }); assert.deepEqual([r.ok, r.sent], [true, 'wom,wom,pvm,skilling,event,event']);
  }
});
const nums = (p) => [p.botw.n, p.sotw.n], next = SUNDAY + 7 * DAY;
test('back on an earlier run: its own numbers, whatever was run after it', async (t) => {
  const w = world(t), fresh = () => { world2(t, w); kept['week.n'] = { botw: 11, sotw: 21 }; }, texts = [];
  const say = (no) => { texts.length = 0; w.answer = (k, j) => { texts.push(JSON.stringify(j)); return no?.(k); }; }, twelve = () => { assert.ok(texts.length); for (const x of texts) assert.match(x, /#(12|22)\b/); };
  fresh(); say((k) => k !== 'wom' && down()); await w.go(A); say(down); assert.deepEqual(nums((await w.go({ ...B, start: next })).plan), [13, 23]); assert.deepEqual(nums(week.preview(A).plan), [12, 22]);
  say(); let r = await w.go(A); assert.equal(r.sent, 'pvm,skilling,event,event'); twelve(); assert.deepEqual(nums(week.preview({ ...B, start: next }).plan), [13, 23], 'the one that made nothing goes on from the count');
  fresh(); say((k) => k === 'pvm' && lost()); await w.go(A); say(); r = await w.go({ ...B, start: next }); assert.deepEqual([r.ok, nums(r.plan)], [true, [13, 23]]); say(); r = await w.go({ ...A, picked: true, lost: { 'post.botw': 'again' } }); assert.deepEqual([r.sent, r.ok], ['pvm', true]); twelve();
  fresh(); say((k) => k !== 'wom' && down()); await w.go(A); say(); r = await w.go({ ...B, picked: true, second: true }); assert.deepEqual(nums(r.plan), [13, 23]); say(); assert.equal((await w.go({ ...A, picked: true })).sent, 'pvm,skilling,event,event'); twelve();
  fresh(); w.answer = (k, j) => k === 'wom' && j.metric === 'mining' && down(); await w.go(A); w.answer = () => null; await w.go({ ...B, start: next, botwN: 13, sotwN: 23 }); await w.go({ ...A, picked: true }); assert.deepEqual(kept['week.n'], { botw: 13, sotw: 23 }, 'an earlier run that ends later does not turn the count back');
});
test('once a competition exists, or may, the run keeps its own start, end and numbers', async (t) => {
  const w = world(t), other = { ...A, start: SUNDAY + 18e5, end: next + DAY, botwN: '40', sotwN: '41' }, own = [SUNDAY, next, 12, 22], of = (p) => [p.start, p.end, ...nums(p)]; let seen = [];
  for (const no of [(k) => k !== 'wom' && down(), (k) => k === 'wom' && lost()]) {
    world2(t, w); kept['week.n'] = { botw: 11, sotw: 21 }; w.answer = no; const key = (await w.go(A)).plan.key, pv = week.preview(other); assert.deepEqual([pv.plan.key, pv.plan.own, ...of(pv.plan)], [key, true, ...own]); assert.match(JSON.stringify(pv.messages.botw), /#12\b/);
    seen = []; w.answer = (k, j) => { seen.push([k, j]); return null; }; const r = await w.go({ ...other, lost: { 'wom.botw': 'again', 'wom.sotw': 'again' } }); assert.equal(r.ok, true); assert.deepEqual(of(r.plan), own); for (const [k, j] of seen) { assert.match(JSON.stringify(j), /#(12|22)\b/); if (k === 'wom') assert.deepEqual([Date.parse(j.startsAt), Date.parse(j.endsAt)], [SUNDAY, next]); }
  }
  world2(t, w); w.answer = (k) => k !== 'wom' && down(); await w.go(A); assert.deepEqual(nums(week.preview(other).plan), [null, null], 'made without a number: it stays without');
  world2(t, w); w.answer = () => down(); await w.go(A); assert.deepEqual([week.preview(other).plan.own, ...of(week.preview(other).plan)], [false, SUNDAY + 18e5, next + DAY, 40, 41], 'nothing made: the fields count');
});
test('a finished run pressed again with other dates saves nothing new', async (t) => {
  const w = world(t); await w.go(A); w.answer = (k) => k !== 'wom' && down(); const on = (await w.go({ ...B, start: next })).plan.key, was = JSON.stringify(kept); w.answer = () => null;
  const r = await w.go({ ...A, picked: true, start: SUNDAY + 18e5, end: next + DAY, botwN: 40 }); assert.deepEqual([r.ok, r.sent], [true, '']); assert.equal(JSON.stringify(kept), was); assert.equal(week.preview(A).plan.key, on, 'the one that is not done still goes on');
});
