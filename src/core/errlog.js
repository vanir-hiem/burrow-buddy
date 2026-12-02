// Recent problems: a short, scrubbed list of things that went wrong behind the scenes (a failed web call, a
// Notion error, a crash). Shown under Settings → About and copied by "Copy diagnostics". Keys never end up here.
const store = require('./store');
const config = require('./config');

const KEEP = 100, MERGE_MS = 10 * 60e3;
let onChange = () => {};

// Strips every saved secret, webhook URLs, bot/GitHub/Notion tokens and key= style query values.
function redact(text) {
  let s = String(text ?? '');
  for (const n of config.secretNames()) { const v = config.secret(n); if (v && v.length >= 6) s = s.split(v).join(`[${n}]`); }
  return s
    .replace(/https?:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/webhooks\/[^\s"'<>)]+/gi, '[webhook]')
    .replace(/\bgithub_pat_\w+|\bgh[pousr]_\w{20,}/g, '[token]')
    .replace(/\b(?:secret_|ntn_)\w{20,}/g, '[token]')
    .replace(/\b[\w-]{23,28}\.[\w-]{6,7}\.[\w-]{27,40}\b/g, '[token]') // Discord bot token shape
    .replace(/([?&](?:api_?key|apikey|token|access_token|key|code|password|pass)=)[^&\s"']+/gi, '$1[hidden]')
    .replace(/((?:X-Api-Key|X-Emby-Token|Authorization)["']?\s*[:=]\s*["']?)(?:Bearer |Bot )?[^\s"',}]+/gi, '$1[hidden]');
}
function list() { return store.get('errs', []); }
function record(label, err) {
  try {
    const msg = redact(err && err.message ? err.message : err).slice(0, 400);
    const where = redact(label).slice(0, 80);
    const all = list(); const now = Date.now();
    const same = all.find(e => e.where === where && e.msg === msg && now - e.last < MERGE_MS);
    if (same) { same.count++; same.last = now; }
    else all.unshift({ where, msg, first: now, last: now, count: 1 });
    all.sort((a, b) => b.last - a.last);
    store.set('errs', all.slice(0, KEEP)); onChange(list());
  } catch {}
}
function clear() { store.set('errs', []); onChange([]); return { ok: true }; }
function watch(cb) { onChange = cb; }
module.exports = { record, list, clear, redact, watch };
