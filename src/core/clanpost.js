// Clan posts from the Events composers (announcement, event, shoutout, giveaway). Nothing is sent until X
// presses Post on the confirm step. Each kind goes through the webhook for its channel.
const config = require('./config');
const store = require('./store');
const { post: build } = require('./clanwords');
const clean = (s, n) => String(s ?? '').replace(/\r/g, '').slice(0, n);

const CHANNELS = {
  announceWebhook: '#announcements',
  eventsWebhook: '#events',
  achievementsWebhook: '#achievements',
  pvmWebhook: '#pvm',
  skillingWebhook: '#skilling'
};
function channels() { return Object.entries(CHANNELS).map(([hook, name]) => ({ hook, name, ready: !!config.secret(hook) })); }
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
