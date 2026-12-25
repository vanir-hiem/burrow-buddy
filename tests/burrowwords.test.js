const test = require('node:test');
const assert = require('node:assert');
const W = require('../src/core/burrowwords');
const svc = (n, state = 'up') => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, name: `App ${i}`, state }));

test('the sentence says what is known, and that friends can connect only when that was looked at', () => {
  const ok = { ok: true, status: 200, days: 50 };
  assert.equal(W.sentence({ services: svc(3), cert: ok }), 'All 3 services are up and friends can connect.');
  assert.equal(W.sentence({ services: svc(3) }), 'All 3 services are up.');
  assert.equal(W.sentence({ services: svc(3), cert: { ok: false, err: 'x' } }), 'All 3 services are up, but friends may not be able to connect.');
  assert.equal(W.sentence({}), 'Checking every service.');
  assert.equal(W.sentence({ services: svc(3, 'unknown') }), 'Checking every service.');
  assert.equal(W.sentence({ services: [...svc(2), ...svc(1, 'unknown')], cert: ok }), '2 services are up and 1 is not known yet. Friends can connect.');
  assert.equal(W.sentence({ services: [...svc(2), { id: 'sonarr', name: 'Sonarr', state: 'down' }], cert: ok }), 'One service is down. Friends can connect.');
  assert.equal(W.sentence({ services: [...svc(1), { id: 'caddy', name: 'Caddy', state: 'down' }, ...svc(1, 'down')], cert: ok }), '2 services are down. Friends may not be able to connect.');
});
test('friends: a down gate, a dead certificate, a problem about it or no internet each say no', () => {
  const ok = { ok: true, status: 200 };
  assert.equal(W.friends({ cert: ok, services: svc(1) }), true);
  assert.equal(W.friends({ cert: { ok: true, status: 502 } }), false);
  assert.equal(W.friends({ cert: ok, problems: [{ title: 'The friend link is down' }] }), false);
  assert.equal(W.friends({ cert: ok, network: { state: 'isp' } }), false);
  assert.equal(W.friends({ services: svc(1) }), null);
});
test('needs: a service that already has its problem is not counted twice', () => {
  const services = [{ id: 'a', name: 'Sonarr', state: 'down' }, { id: 'b', name: 'Radarr', state: 'down' }], problems = [{ key: 'k', title: 'Sonarr is down', message: '' }];
  assert.deepEqual(W.needs({ services, problems }).map((n) => n.title), ['Sonarr is down', 'Radarr is down']);
});
test('fine: only when every service is up and friends can connect', () => {
  const cert = { ok: true, status: 200 }; assert.equal(W.fine({ services: svc(3), cert }), true);
  for (const d of [{}, { services: [], cert }, { services: svc(3) }, { services: [...svc(1), ...svc(5, 'unknown')], cert }, { services: svc(3), cert: { ok: false } }, { services: svc(3), cert, problems: [{ title: 'Drive D is getting full' }] }, { services: svc(2, 'down'), cert }]) assert.equal(W.fine(d), false);
});
test('recap: everyone reads their own week, a leader the new members too; a media server is never spoken of, there is none here', () => {
  const r = { jellyfin: { hours: 2.2, episodes: 18, movies: 0 }, adoption: { savedMin: 421 }, discord: { joins: 2 }, fe: { playMin: 49, sessions: 1 } };
  assert.equal(W.recap(r, true), 'Last week you played 49 minutes in one session. 2 new members joined.');
  assert.equal(W.recap(r, false), 'Last week you played 49 minutes in one session.');
  assert.equal(W.recap({ ...r, adoption: null, discord: { joins: 1 } }, true), 'Last week you played 49 minutes in one session. One new member joined.');
  assert.equal(W.recap({ ...r, adoption: null, discord: { joins: 0 } }, true), 'Last week you played 49 minutes in one session.');
  assert.equal(W.recap({ fe: null, adoption: { savedMin: 20 } }, true), 'No RuneLite sessions were counted last week.');
  assert.equal(W.recap({ ...r, fe: { playMin: 0, sessions: 0 } }, false), 'No RuneLite sessions were counted last week.');
  assert.equal(W.recap({ ...r, fe: { playMin: 125, sessions: 3 } }, false), 'Last week you played 2 hours and 5 minutes in 3 sessions.');
  assert.equal(W.recap(null, true), 'No recap has been built yet.');
});
test('recap: Discord in one sentence, and no word of streams: nothing here counts them', () => {
  assert.equal(W.around({ discord: { joins: 0, messages: 0 }, stream: { count: 0, mins: 0, peak: 0 } }), 'No new members and no messages counted this week.');
  assert.equal(W.around({ discord: { joins: 1, messages: 40 }, stream: { count: 2, mins: 90, peak: 7 } }), '1 new member and 40 messages this week.');
});
