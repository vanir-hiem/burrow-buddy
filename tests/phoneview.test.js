// What the phone is told of the media server: a thing nobody read is "not known", and "everything is fine" is only sent when all of it was looked at.
const test = require('node:test'), assert = require('node:assert/strict');
require.cache[require.resolve('../src/core/store')] = { exports: { get: (k, d) => d, set() {} } };
const { _parts: P } = require('../src/core/phoneview'), names = ['jellyfin', 'jellyseerr', 'sonarr', 'radarr', 'prowlarr', 'bazarr', 'qbittorrent', 'ersatztv', 'caddy', 'duckdns', 'discord', 'vlcstream'];
const FULL = { services: names.map((id) => ({ id, name: `App ${id}`, state: 'up' })), problems: [], system: { cert: { ok: true, status: 200, days: 61 } }, network: { state: 'online' }, media: { nowPlaying: [], pending: [], recent: [], known: { 'jellyfin-sessions': true, jellyseerr: true, 'jellyfin-new': true }, lastError: {} } };
const BAD = { ...FULL, services: FULL.services.map((s, i) => (i === 2 ? { ...s, state: 'down' } : s)) }, AWAY = { services: FULL.services.map((s) => ({ ...s, state: 'unknown' })), problems: [], system: {}, network: {}, media: { ...FULL.media, known: { jellyseerr: false }, lastError: { 'jellyfin-sessions': 'no answer' } } };
const burrow = (more = {}, base = FULL) => P.burrow({ ...base, ...more }, {});

test('Jellyfin: what was read goes along as known, and the lists the old page reads stay lists', () => {
  assert.deepEqual(P.jellyfin(FULL.media, []).known, { watching: true, requests: true, recent: true });
  for (const m of [AWAY.media, undefined, null]) { const j = P.jellyfin(m, []); assert.deepEqual(j.known, { watching: false, requests: false, recent: false }); assert.deepEqual([j.watching, j.requests, j.recent], [[], [], []]); }
  assert.deepEqual(P.jellyfin({ ...FULL.media, lastError: { jellyseerr: 'no answer' } }, []).known, { watching: true, requests: false, recent: true });
});
test('friends: the same answer as the PC gives, not only the certificate', () => {
  assert.equal(burrow().friends, true); assert.equal(burrow({}, AWAY).friends, null); assert.equal(burrow({ network: { state: 'isp' } }).friends, false);
  assert.equal(burrow({ services: FULL.services.map((s) => (s.id === 'caddy' ? { ...s, state: 'down' } : s)) }).friends, false); assert.deepEqual(burrow().cert, { ok: true, days: 61 }, 'the old page reads this');
});
test('fine only when every service is up and friends can connect; otherwise the sentence says what is known', () => {
  assert.equal(burrow().fine, true); assert.equal(burrow({}, BAD).fine, false); assert.equal(burrow({}, AWAY).fine, false); assert.equal(burrow({}, AWAY).say, 'Checking every service.');
  const some = burrow({ services: FULL.services.map((s, i) => (i < 5 ? { ...s, state: 'unknown' } : s)) }); assert.equal(some.fine, false); assert.equal(some.say, '7 services are up and 5 are not known yet. Friends can connect.');
});
test('Discord: the same words as on the PC, and no competition that is over', () => {
  const past = new Date(Date.now() - 1000).toISOString(), d = P.discord({ connected: true, error: 'not in the clan', botsOffline: [] }, { competitions: [{ kind: 'BOTW', title: 'Over', ongoing: true, ended: false, endsAt: past }, { kind: 'SOTW', title: 'Next', ongoing: false, ended: false }] });
  assert.deepEqual([d.state, d.comps.map((c) => c.title), d.bots], ['Needs a look', ['Next'], ['?', 'bots online', false]]); assert.equal(P.discord(null, null).state, 'Not known yet'); assert.deepEqual([null, { connected: true }].map((x) => P.discord(x, null)).map((x) => [x.joins, x.mod]), [['?', '?'], [0, 0]]); assert.match(P.discord(null, null).noComps, /not known yet/); assert.equal(P.discord({ connected: true, botsOffline: ['a'], bots: { of: 2, seen: 1 } }, null).bots.join(' '), '1 bot off false');
});
