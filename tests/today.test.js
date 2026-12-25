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
