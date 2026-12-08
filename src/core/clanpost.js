// Clan posts from the Events composers (announcement, event, shoutout, giveaway). Nothing is sent until X
// presses Post on the confirm step. Each kind goes through the webhook for its channel.
const config = require('./config');
const store = require('./store');

const CHANNELS = {
  announceWebhook: '#announcements',
  eventsWebhook: '#events',
  achievementsWebhook: '#achievements',
  pvmWebhook: '#pvm',
  skillingWebhook: '#skilling'
};
const COLORS = { announce: 0xe0a35a, event: 0x6fcf6f, shout: 0xd1338f, give: 0xffd34d };
const clean = (s, n) => String(s ?? '').replace(/\r/g, '').slice(0, n);

function channels() { return Object.entries(CHANNELS).map(([hook, name]) => ({ hook, name, ready: !!config.secret(hook) })); }
// Builds the same message the panel previews. @everyone only when X ticks it.
function build(a) {
  const kind = COLORS[a.kind] ? a.kind : 'announce';
  const fields = [];
  if (kind === 'event' && a.when) fields.push({ name: 'When', value: clean(a.when, 100), inline: true });
  if (kind === 'event' && a.where) fields.push({ name: 'Where', value: clean(a.where, 100), inline: true });
  if (kind === 'give' && a.prize) fields.push({ name: 'Prize', value: clean(a.prize, 100), inline: true });
  if (kind === 'give' && a.ends) fields.push({ name: 'Ends', value: clean(a.ends, 100), inline: true });
  if (kind === 'give') fields.push({ name: 'How to enter', value: clean(a.how || 'React below to enter.', 200) });
  const embed = { title: clean(a.title, 200) || undefined, description: clean(a.text, 3500) || undefined, color: COLORS[kind], fields: fields.length ? fields : undefined };
  const content = [a.everyone ? '@everyone' : '', kind === 'shout' && a.who ? `Shoutout to **${clean(a.who, 60)}**!` : ''].filter(Boolean).join(' ') || undefined;
  return { content, username: 'Burrow Buddy', embeds: [embed], allowed_mentions: { parse: a.everyone ? ['everyone'] : [] } };
}
async function post(a) {
  if (!CHANNELS[a.hook]) return { ok: false, msg: 'Pick a channel.' };
  const url = config.secret(a.hook); if (!url) return { ok: false, msg: `Paste the ${CHANNELS[a.hook]} webhook in Settings > Connections first.` };
  if (!String(a.title || a.text || '').trim()) return { ok: false, msg: 'Write something first.' };
  const body = build(a);
  try {
    const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'wait=true', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
    if (!r.ok) return { ok: false, msg: `Discord said ${r.status}` };
    const log = store.get('clan.posted', []);
    log.unshift({ at: Date.now(), kind: a.kind, title: clean(a.title || a.text, 80), channel: CHANNELS[a.hook] });
    store.set('clan.posted', log.slice(0, 30)); require('./adoption').count('clan_post');
    return { ok: true, msg: `Posted in ${CHANNELS[a.hook]}.`, posted: log.slice(0, 8) };
  } catch (e) { return { ok: false, msg: `Couldn't post: ${e.message}` }; }
}
function view() { return { channels: channels(), posted: store.get('clan.posted', []).slice(0, 8) }; }
module.exports = { post, view, build, CHANNELS };
