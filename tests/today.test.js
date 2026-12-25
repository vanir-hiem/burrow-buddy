require('./no-electron');
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/core/todaywords');

test('the line under the name: what is not known is left out, comma and all', () => {
  assert.equal(W.account({ type: 'ironman', combat: 104, totalRank: 123456 }), 'Ironman, combat 104, rank 123,456');
  assert.equal(W.account({ type: 'group', combat: 90, totalRank: null }), 'Group ironman, combat 90');
  assert.equal(W.account({ type: 'regular' }), 'Main');
  assert.equal(W.account({ type: 'something-new', combat: 3 }), 'something-new, combat 3');
});
test('what needs you, counted in words; nothing says nothing', () => {
  assert.deepEqual([0, 1, 12].map(W.count), ['', 'One thing needs you', '12 things need you']);
});
test('how long something is snoozed', () => {
  const now = new Date(2026, 11, 23, 17, 43).getTime(), H = 3600e3;
  assert.match(W.asleep(now + H, now), /^Snoozed until 6:43\sPM$/);
  assert.match(W.asleep(now + 24 * H, now), /^Snoozed until tomorrow, 5:43\sPM$/);
  assert.match(W.asleep(now + 72 * H, now), /^Snoozed until Saturday, 5:43\sPM$/);
});
test('a length of time in words', () => {
  assert.deepEqual([0, 50, 80, 900, 1500, 2880].map(W.long), ['0 min', '50 min', '1 h 20 min', '15 h', '1 d 1 h', '2 d']);
});

test('the snoozed ones are told by name, the count stays a number for the phone, and one can be woken', () => {
  const store = require('../src/core/store'), had = [store.get, store.set], state = {};
  store.get = (k, d) => (k in state ? state[k] : d); store.set = (k, v) => { state[k] = v; };
  try {
    const needs = require('../src/core/needs'), latest = { mode: 'owner', services: [{ id: 'a', state: 'up' }], problems: [{ key: 'x', title: 'One', message: 'Words' }, { key: 'y', title: 'Two', message: 'Words' }, { key: 'z', title: 'Three', message: 'Words' }] };
    needs.snooze('prob:x', 600); needs.snooze('prob:y', 60); needs.snooze('prob:gone', 60);
    const r = needs.list(latest);
    assert.deepEqual(r.items.map((i) => i.title), ['Three']); assert.equal(r.snoozed, 2);
    assert.deepEqual(r.asleep.map((i) => i.title), ['Two', 'One'], 'the first to come back is first'); assert.ok(r.asleep[0].until > Date.now());
    needs.wake('prob:y'); needs.wake('nothing'); needs.wake();
    assert.deepEqual(needs.list(latest).asleep.map((i) => i.title), ['One']);
  } finally { [store.get, store.set] = had; }
});

test('what Today can say when the list is empty rests on what this app reads: the clan group on Wise Old Man', () => {
  const store = require('../src/core/store'), had = [store.get, store.set]; store.get = (k, d) => d; store.set = () => {};
  try {
    const { list } = require('../src/core/needs'), got = { group: Date.now() }, ask = (wom, more) => { const r = list({ mode: 'owner', wom, ...more }); return [r.known, r.say]; };
    assert.deepEqual(ask(undefined), [false, 'Checking everything…'], 'before the first answer');
    assert.deepEqual(ask({ grouped: true, got, errors: {}, members: [] }), [true, ''], 'read, and no service was ever asked');
    assert.deepEqual(ask({ grouped: false, got: {}, errors: { group: 'x' } }), [true, ''], 'no group is set, so there are no rank-ups to know of');
    for (const g of [{}, got]) assert.deepEqual(ask({ grouped: true, got: g, errors: { group: 'no answer' } }), [false, "Wise Old Man isn't answering, so rank-ups are not known."]);
    assert.deepEqual(ask(undefined, { mode: 'friend' }), [true, ''], 'a clanmate has no such list');
  } finally { [store.get, store.set] = had; }
});
test('no button in the list leads to a page this app does not have', () => {
  const { build } = require('../src/core/needs'), html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/panel/panel.html'), 'utf8');
  const all = build({ mode: 'owner', services: [{ id: 'a', name: 'A', state: 'down', restartable: true }], problems: [{ key: 'p', title: 'P', message: 'm', actions: [] }], hub: { pending: { a: 1 }, rulesPending: [1] }, intake: { queue: [1] }, iron: { timers: [{ id: 't', name: 'T', endAt: 1 }] }, wom: { members: [{ name: 'N', suggested: 'jade' }] },
    media: { pending: [1, 2, 3, 4].map((id) => ({ id, title: 'R' })), queue: [1, 2, 3].map((id) => ({ id, app: 'sonarr', title: 'Q', stuck: true })) } });
  assert.ok(all.length >= 12); assert.deepEqual(all.flatMap((i) => i.actions).filter((a) => a.kind === 'go' && !html.includes(`id="tab-${a.tab}"`)), []); assert.ok(all.find((i) => i.key.startsWith('stuck:more')).title);
});
