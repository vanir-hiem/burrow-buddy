// What the Clan page says, apart from the page so it can be tested. Loaded as a plain script by panel.html, by the tests and by what sends to Discord:
// the page shows the very message that goes out.
((root) => {
const { bossKey } = typeof module === 'object' ? require('./account-rows') : root.AccountRows;
const cap = (s) => String(s).replace(/[_-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

// ---------- messages to Discord ----------
const COLORS = { announce: 0xe0a35a, event: 0x6fcf6f, shout: 0xd1338f, give: 0xffd34d };
const clean = (s, n) => String(s ?? '').replace(/\r/g, '').slice(0, n);
// The kinds with a "Ping @everyone" tick box. This decides for the page and for what is sent: a tick left over from another kind never pings.
const MAY_PING = ['announce', 'event', 'give'], pings = (m) => !!m?.allowed_mentions?.parse?.includes('everyone');
function post(a) {
  const kind = COLORS[a.kind] ? a.kind : 'announce', fields = [], add = (name, v, n = 100) => fields.push({ name, value: clean(v, n), inline: n === 100 || undefined });
  if (kind === 'event' && a.when) add('When', a.when);
  if (kind === 'event' && a.where) add('Where', a.where);
  if (kind === 'give' && a.prize) add('Prize', a.prize);
  if (kind === 'give' && a.ends) add('Ends', a.ends);
  if (kind === 'give') add('How to enter', a.how || 'React below to enter.', 200);
  const embed = { title: clean(a.title, 200) || undefined, description: clean(a.text, 3500) || undefined, color: COLORS[kind], fields: fields.length ? fields : undefined };
  const everyone = a.everyone && MAY_PING.includes(kind), content = [everyone ? '@everyone' : '', kind === 'shout' && a.who ? `Shoutout to **${clean(a.who, 60)}**!` : ''].filter(Boolean).join(' ') || undefined;
  return { content, username: 'Burrow Buddy', embeds: [embed], allowed_mentions: { parse: everyone ? ['everyone'] : [] } };
}
function winners(c) {
  const unit = c.kind === 'BOTW' ? 'kills' : 'XP';
  return `🏆 **${c.title} is over!**\n${c.top.slice(0, 3).map((t, i) => `${['🥇', '🥈', '🥉'][i]} **${t.name}**: ${t.gained.toLocaleString()} ${unit}`).join('\n')}\n\nGZ ${c.top[0]?.name}! Champion role is on its way. Thanks to everyone who joined in 🐾`;
}

// ---------- the four facts at the top: what nobody knows is said, never guessed ----------
// the last answer can be older than the start and the end, so the times decide
const coming = (c) => !c.ended && !(new Date(c.endsAt).getTime() < Date.now()); // on now, or still to come
const live = (c) => coming(c) && (!!c.ongoing || new Date(c.startsAt).getTime() <= Date.now());
// how many of a list of Discord's: none is only said when Discord is known to be connected
const count = (d, key) => d?.[key]?.length || (d?.connected && !d.error ? 0 : '?');
// why an empty list of competitions does not mean there are none; '' when it does
const noComps = (w) => (w?.errors?.competitions ? 'Wise Old Man does not answer, so the competitions are not known.' : w?.got?.competitions ? '' : 'The competitions are not known yet.');
// the watched bots as one figure and the words under it, for Today and the phone: [figure, words, whether all is well]
function bots(d) {
  const b = d?.bots, off = d?.botsOffline?.length;
  if (!d?.connected || d.error) return ['?', 'bots online', false];
  return off ? [`${off}`, off === 1 ? 'bot off' : 'bots off', false] : !b ? ['?', 'bots online', false] : !b.of ? ['0', 'bots watched', false] : b.seen < b.of ? [`${b.seen} of ${b.of}`, 'bots seen online', false] : ['all', 'bots online', true];
}
function facts(d, w) {
  const on = (w?.competitions || []).filter(live), known = d?.connected && !d.error, off = d?.botsOffline || [];
  return {
    discord: known ? 'Connected' : !d ? 'Not known yet' : d.connected ? 'Needs a look' : d.error || d.memberCount != null ? 'Not connected' : 'Connecting…',
    week: on.length ? `${on.map((c) => c.kind).join(' and ')} live` : w?.errors?.competitions ? 'Not known' : w?.got?.competitions ? 'Between events' : 'Not known yet',
    bots: !known || !d.bots ? 'Not known' : !d.bots.of ? 'None watched' : off.length ? `${off.length} offline` : d.bots.seen < d.bots.of ? `${d.bots.seen} of ${d.bots.of} seen online` : 'All online',
    wom: ['group', 'competitions', 'achievements'].some((k) => w?.errors?.[k]) ? 'Not answering' : Object.values(w?.got || {}).some(Boolean) ? 'Answering' : 'Not known yet',
  };
}

// ---------- pictures ----------
const SKILLS = 'agility attack construction cooking crafting defence farming firemaking fishing fletching herblore hitpoints hunter magic mining prayer ranged runecraft sailing slayer smithing strength thieving woodcutting'.split(' ');
const BOSS = { barrows: 'barrows-brothers', barrowschests: 'barrows-brothers', barrowsbrothers: 'barrows-brothers', hydra: 'hydra', alchemicalhydra: 'hydra', kreearra: 'kree-arra' };
for (const b of ['vorkath', 'zalcano', 'tempoross', 'hespori', 'herbiboar', 'nex']) BOSS[b] = b;
// '' when there is no picture of it. A name or Wise Old Man's own word for it, both work
function art(name) { const k = bossKey(name); return SKILLS.includes(k) ? `skills/${k}.png` : BOSS[k] ? `bosses/${BOSS[k]}.png` : ''; }
// "500 Brutus kills", "99 Attack", "2277 Overall"
function milestone(name) { const m = /^[\d.,]+[kmb]? (.+?)( kills| xp)?$/i.exec(String(name ?? '').trim()); return art(m?.[1] ?? name) || (/kills$/i.test(name) ? 'icons/slayer-master.png' : 'icons/hiscores.png'); }
// The rank a member has in the game, in Wise Old Man's words
const RANKS = ['opal', 'jade', 'red-topaz', 'sapphire', 'emerald', 'ruby', 'diamond', 'dragonstone', 'onyx', 'zenyte', 'administrator', 'deputy-owner'];
function rank(role) { if (!role) return null; const id = String(role).toLowerCase().replace(/[_ ]/g, '-'); return { name: cap(id).replace(/ (\w)/g, (s, c, i) => (id === 'red-topaz' ? s : ` ${c.toLowerCase()}`)), pic: RANKS.includes(id) ? `ranks/${id}.png` : id === 'owner' ? 'ranks/administrator.png' : '' }; }

// a day that exists, as MM-DD (29 February counts)
function birthday(s) { const m = /^(\d{1,2})-(\d{1,2})$/.exec(String(s).trim()); if (!m) return null; const [mo, d] = [+m[1], +m[2]], t = new Date(2024, mo - 1, d); return mo >= 1 && t.getMonth() === mo - 1 && t.getDate() === d ? `${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : null; }

const api = { post, MAY_PING, pings, winners, live, coming, count, noComps, bots, facts, art, milestone, rank, birthday };
if (typeof module === 'object') module.exports = api; else root.ClanWords = api;
})(globalThis);
