// Moments: the good stuff from RuneLite screenshots, Wise Old Man achievements and the TempleOSRS
// collection log, in one list. "Share to #achievements" posts only when X presses it.
const fs = require('fs');
const path = require('path');
const store = require('./store');
const config = require('./config');

const list = () => store.get('moments', []);
let onChange = () => {};
function key(m) { return `${m.kind}|${String(m.item || m.title).toLowerCase()}`; }
// Same thing from two sources (a clog screenshot, then Temple a few hours later) is one moment.
function add(m) {
  const all = list(); const k = key(m);
  if (all.some(x => key(x) === k && Math.abs((x.at || 0) - (m.at || 0)) < 3 * 864e5)) return null;
  const item = { id: `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, at: Date.now(), ...m };
  all.unshift(item); all.sort((a, b) => b.at - a.at);
  store.set('moments', all.slice(0, 300)); onChange(); return item;
}
async function share(id, note = '') {
  const url = config.secret('achievementsWebhook'); if (!url) return { ok: false, msg: 'Paste the #achievements webhook in Settings → Connections first.' };
  const m = list().find(x => x.id === id); if (!m) return { ok: false, msg: 'That moment is gone.' };
  const rsn = config.get().owner?.rsn || 'Burrow Buddy';
  const content = `**${rsn}**: ${m.title}${note ? `\n${String(note).slice(0, 300)}` : ''}`;
  const form = new FormData();
  form.append('payload_json', JSON.stringify({ content, username: 'Burrow Buddy', allowed_mentions: { parse: [] } }));
  if (m.file) { try { form.append('files[0]', new Blob([fs.readFileSync(m.file)], { type: 'image/png' }), path.basename(m.file)); } catch {} }
  try {
    const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'wait=true', { method: 'POST', body: form, signal: AbortSignal.timeout(20000) });
    if (!r.ok) return { ok: false, msg: `Discord said ${r.status}` };
    const all = list(); const x = all.find(y => y.id === id); if (x) { x.sharedAt = Date.now(); store.set('moments', all); onChange(); }
    return { ok: true, msg: 'Posted to #achievements.' };
  } catch (e) { return { ok: false, msg: `Couldn't post: ${e.message}` }; }
}
module.exports = { add, list, share, onChange: (cb) => { onChange = cb; } };
