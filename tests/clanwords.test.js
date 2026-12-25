require('./no-electron');
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/core/clanwords');

test('a post: @everyone only when ticked, and what the kind asks for', () => {
  const p = W.post({ kind: 'give', title: 'Sample prize night', prize: 'Ten sharks', text: 'Come along', everyone: false, who: 'nobody', when: 'never' });
  assert.equal(p.content, undefined); assert.deepEqual(p.allowed_mentions.parse, []);
  assert.deepEqual(p.embeds[0].fields.map((f) => [f.name, f.value]), [['Prize', 'Ten sharks'], ['How to enter', 'React below to enter.']]);
  const shout = W.post({ kind: 'shout', who: 'Sample Friend', title: 'x', everyone: true }); assert.equal(shout.content, 'Shoutout to **Sample Friend**!', 'a shoutout has no tick box, so it never pings'); assert.deepEqual(shout.allowed_mentions.parse, []); assert.equal(W.pings(shout), false);
  for (const kind of ['announce', 'event', 'give']) { const m = W.post({ kind, title: 'x', everyone: true }); assert.deepEqual([m.content, m.allowed_mentions.parse, W.pings(m), W.MAY_PING.includes(kind)], ['@everyone', ['everyone'], true, true]); }
  assert.equal(W.pings(W.post({ kind: 'announce', title: '@everyone', text: '@everyone' })), false, 'typed words are never a ping');
  assert.equal(require('../src/core/clanpost').build, W.post, 'what is shown is what is sent');
  assert.equal(require('../src/watchers/week').winnersText, W.winners);
});
test('the winners, word for word', () => {
  const c = { kind: 'BOTW', title: 'Boss of the Week: Zulrah', top: [{ name: 'One', gained: 1200 }, { name: 'Two', gained: 3 }] };
  assert.equal(W.winners(c), '🏆 **Boss of the Week: Zulrah is over!**\n🥇 **One**: 1,200 kills\n🥈 **Two**: 3 kills\n\nGZ One! Champion role is on its way. Thanks to everyone who joined in 🐾');
  assert.match(W.winners({ ...c, kind: 'SOTW' }), /1,200 XP/);
  assert.deepEqual(require('../src/watchers/week').hookBody({ content: '@everyone' }).allowed_mentions, { parse: [] }, 'a name in the winners cannot ping');
});
test('the four facts never say online, connected or nothing on when nobody knows', () => {
  assert.deepEqual(W.facts(), { discord: 'Not known yet', week: 'Not known yet', bots: 'Not known', wom: 'Not known yet' });
  assert.equal(W.facts({ connected: false, error: 'Add a bot token' }).discord, 'Not connected');
  assert.equal(W.facts({ connected: false, error: null, memberCount: null }).discord, 'Connecting…');
  const on = { connected: true, error: null, memberCount: 9, botsOffline: [], bots: { of: 3, seen: 3 } };
  assert.deepEqual([W.facts(on).discord, W.facts(on).bots], ['Connected', 'All online']);
  assert.equal(W.facts({ ...on, bots: null }).bots, 'Not known');
  assert.equal(W.facts({ ...on, connected: false }).bots, 'Not known');
  assert.equal(W.facts({ ...on, connected: false }).discord, 'Not connected');
  assert.equal(W.facts({ ...on, bots: { of: 3, seen: 2 } }).bots, '2 of 3 seen online'); assert.equal(W.facts({ ...on, error: 'not in the clan' }).discord, 'Needs a look');
  assert.equal(W.facts({ ...on, botsOffline: ['a', 'b'] }).bots, '2 offline');
  const w = (x) => W.facts(null, { competitions: [], got: { competitions: 1 }, errors: {}, ...x });
  assert.equal(w().week, 'Between events'); assert.equal(w({ got: {} }).week, 'Not known yet');
  assert.deepEqual([w({ errors: { competitions: 'x' } }).week, w({ errors: { group: 'x' } }).wom], ['Not known', 'Not answering']);
  assert.equal(w({ got: { group: 1 }, errors: { player: 'x' } }).wom, 'Answering', 'your own account is not the clan');
  assert.equal(w({ competitions: [{ ongoing: true, kind: 'BOTW' }, { ongoing: true, kind: 'SOTW' }, { ended: true, kind: 'BOTW' }] }).week, 'BOTW and SOTW live');
  const gone = { ongoing: true, kind: 'BOTW', endsAt: new Date(Date.now() - 1000).toISOString() }; assert.equal(w({ competitions: [gone], errors: { competitions: 'x' } }).week, 'Not known', 'over since the last answer'); assert.equal(W.live({ ...gone, endsAt: Date.now() + 9e4 }), true);
  assert.equal(W.facts({ ...on, bots: { of: 0, seen: 0 } }).bots, 'None watched');
});
test('the bots in one figure, and what is still an event', () => {
  const on = { connected: true, error: null, botsOffline: [], bots: { of: 3, seen: 3 } };
  assert.deepEqual([W.bots(on), W.bots({ ...on, botsOffline: ['a', 'b'] }), W.bots({ ...on, botsOffline: ['a'] }), W.bots({ ...on, bots: { of: 3, seen: 1 } })], [['all', 'bots online', true], ['2', 'bots off', false], ['1', 'bot off', false], ['1 of 3', 'bots seen online', false]]);
  for (const d of [null, { ...on, bots: null }, { ...on, connected: false }, { ...on, error: 'x' }]) assert.deepEqual(W.bots(d), ['?', 'bots online', false]);
  const past = new Date(Date.now() - 1000).toISOString(); assert.deepEqual([{ ongoing: true, endsAt: past }, { ongoing: true }, { ongoing: false }, { ended: true }].map(W.coming), [false, true, true, false]);
  const next = new Date(Date.now() + 9e6).toISOString(), stale = [{ ongoing: false, startsAt: past, endsAt: past }, { ongoing: false, startsAt: past, endsAt: next }, { ongoing: false, startsAt: next, endsAt: next }]; // the last answer can be older than the start and the end
  assert.deepEqual([stale.map(W.coming), stale.map(W.live)], [[false, true, true], [false, true, false]]);
  assert.deepEqual([null, { connected: false }, { connected: true, error: 'not in the clan' }, { connected: true }, { connected: true, joinsWeek: ['a'] }, { connected: false, joinsWeek: ['a'] }].map((d) => W.count(d, 'joinsWeek')), ['?', '?', '?', 0, 1, 1]);
});
test('without competitions it says whether there are none or nobody knows', () => {
  assert.equal(W.noComps({ got: { competitions: 1 }, errors: {} }), '');
  assert.match(W.noComps({ got: { competitions: 1 }, errors: { competitions: 'x' } }), /does not answer/, 'the last answer is too old to say none');
  for (const w of [null, {}, { got: {}, errors: { group: 'x' } }]) assert.match(W.noComps(w), /not known yet/);
});
test('pictures by what it is, however it is spelled', () => {
  assert.equal(W.art("Kree'arra"), W.art('kreearra')); assert.equal(W.art('barrows_chests'), 'bosses/barrows-brothers.png'); assert.equal(W.art('Farming'), 'skills/farming.png');
  assert.equal(W.art('phantom'), '', 'nex is not in phantom'); assert.equal(W.art('annexed'), '');
  assert.equal(W.milestone('99 Attack'), 'skills/attack.png'); assert.equal(W.milestone('500 Vorkath kills'), 'bosses/vorkath.png');
  assert.equal(W.milestone('500 Zulrah kills'), 'icons/slayer-master.png'); assert.equal(W.milestone('2277 Overall'), 'icons/hiscores.png'); assert.equal(W.milestone(null), 'icons/hiscores.png');
});
test('a rank in words, with its picture when there is one', () => {
  assert.deepEqual(W.rank('red_topaz'), { name: 'Red Topaz', pic: 'ranks/red-topaz.png' }); assert.deepEqual(W.rank('deputy_owner'), { name: 'Deputy owner', pic: 'ranks/deputy-owner.png' });
  assert.deepEqual(W.rank('member'), { name: 'Member', pic: '' }); assert.equal(W.rank(''), null);
});
test('a birthday is a day that exists', () => {
  assert.deepEqual(['3-14', '03-14', '02-29', '13-01', '02-30', '00-10', '14 March', ''].map(W.birthday), ['03-14', '03-14', '02-29', null, null, null, null, null]);
});
