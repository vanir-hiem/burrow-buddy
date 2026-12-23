// "Copy diagnostics": one plain-text report to paste when something's off. Everything goes through
// errlog.redact, and secrets are listed only as "set" or "not set", never their values.
const os = require('os');
const config = require('./config');
const store = require('./store');
const notify = require('./notify');
const errlog = require('./errlog');

const when = (t) => t ? new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'never';
function build({ version, electron, secretFields = [], views = {} } = {}) {
  const c = config.get(); const set = new Set(config.secretNames());
  const L = [];
  L.push(`Burrow Buddy ${version} (${c.mode || 'owner'} edition), Electron ${electron}, ${os.type()} ${os.release()} ${os.arch()}`);
  L.push(`Report made ${new Date().toISOString()}`);
  L.push('', '== Keys and links (set or not, never the value) ==');
  L.push(secretFields.map(n => `${n}: ${set.has(n) ? 'set' : 'not set'}`).join(', '));
  L.push(`RSN: ${c.owner?.rsn ? 'set' : 'not set'}, RuneLite folder: ${c.paths?.runelite ? 'custom' : 'default'}`);
  const conn = store.get('connStatus', {});
  L.push('', '== Last connection checks ==');
  const ids = Object.keys(conn);
  if (!ids.length) L.push('None run yet (Settings › Connections › Test everything).');
  for (const id of ids.sort()) { const r = conn[id]; L.push(`${id}: ${r.ok ? 'OK' : r.notSet ? 'not set up' : 'FAILED'} (${r.msg || ''}) at ${when(r.at)}${!r.ok && r.lastOk ? `, last worked ${when(r.lastOk)}` : ''}`); }
  L.push('', '== Watchers ==');
  for (const [k, v] of Object.entries(views)) {
    if (!v) continue;
    const bits = [];
    if (v.error) bits.push(`error: ${v.error}`);
    if (v.lastError && typeof v.lastError === 'object') { for (const [ek, ev] of Object.entries(v.lastError)) if (ev) bits.push(`${ek}: ${ev}`); } else if (v.lastError) bits.push(`last error: ${v.lastError}`);
    if (v.errors && typeof v.errors === 'object') for (const [ek, ev] of Object.entries(v.errors)) if (ev) bits.push(`${ek}: ${ev}`);
    if (v.state) bits.push(`state: ${v.state}`); if (v.msg && v.state) bits.push(v.msg);
    if (v.at || v.updatedAt) bits.push(`updated ${when(v.at || v.updatedAt)}`);
    L.push(`${k}: ${bits.length ? bits.join('; ') : 'fine'}`);
  }
  const probs = notify.getProblems();
  L.push('', `== Open problems (${probs.length}) ==`);
  for (const p of probs) L.push(`${p.title}: ${p.message} (since ${when(p.since)})`);
  const errs = errlog.list().slice(0, 50);
  L.push('', `== Recent problems (${errs.length}) ==`);
  for (const e of errs) L.push(`${when(e.last)} ${e.where}: ${e.msg}${e.count > 1 ? ` (x${e.count}, first ${when(e.first)})` : ''}`);
  const alerts = store.readLog(Date.now() - 2 * 864e5).filter(e => e.type === 'alert' && e.level === 'warn').slice(-15);
  L.push('', `== Warnings, last 2 days (${alerts.length}) ==`);
  for (const a of alerts) L.push(`${when(a.t)} ${a.title}: ${a.message}`);
  return errlog.redact(L.join('\n'));
}
module.exports = { build };
