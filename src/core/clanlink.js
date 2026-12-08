// 0.16.0 Clan link: one bot for the whole clan.
// Server side (owner): the clan's Discord bot already sees every member's RuneLite status. Clanmates' apps ask this PC
// (through the phone address, so Caddy brings the HTTPS traffic) for their own status and the clan's buddy board, with
// the clan code. Only the RuneLite part of a status ever leaves this PC, and only to apps that have the code.
// Clanmate side: their app asks once a minute and levels their buddy from it, so they don't need a bot of their own.
const crypto = require('crypto');
const config = require('./config');
const store = require('./store');

const DAY = 864e5;
// ---------- the buddy board: minutes each member's RuneLite status shows them playing, per day (kept 8 days) ----------
const dayKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
function addBoard(name, skill) {
  if (!name) return;
  const b = store.get('clan.board', {}), k = dayKey(), d = b[k] || (b[k] = {}), m = d[name] || (d[name] = { mins: 0, skills: {} });
  m.mins++; if (skill) m.skills[skill] = (m.skills[skill] || 0) + 1;
  for (const old of Object.keys(b)) if (Date.parse(old) < Date.now() - 8 * DAY) delete b[old];
  store.set('clan.board', b);
}
// last 7 days, most time first
function board(n = 15) {
  const b = store.get('clan.board', {}), since = dayKey(Date.now() - 6 * DAY), tot = {};
  for (const [k, d] of Object.entries(b)) if (k >= since) for (const [name, m] of Object.entries(d)) {
    const t = tot[name] || (tot[name] = { name, mins: 0, skills: {} }); t.mins += m.mins;
    for (const [s, x] of Object.entries(m.skills || {})) t.skills[s] = (t.skills[s] || 0) + x;
  }
  return Object.values(tot).sort((a, b) => b.mins - a.mins).slice(0, n)
    .map(t => ({ name: t.name, mins: t.mins, top: Object.entries(t.skills).sort((a, b) => b[1] - a[1])[0]?.[0] || null }));
}

// ---------- server side ----------
const linkCfg = () => config.get().clanLink || {};
function code() { return config.secret('clanCode'); }
function newCode() { const c = crypto.randomBytes(9).toString('base64url'); config.setSecrets({ clanCode: c }); return c; }
const eq = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || '')); return x.length === y.length && crypto.timingSafeEqual(x, y); };
// GET /api/clan/buddy?u=<discord name>, header x-clan-code. presenceOf comes from the Discord watcher.
function answer(req, url, presenceOf) {
  if (!linkCfg().serve || !code()) return [404, { ok: false }];
  if (!eq(req.headers['x-clan-code'], code())) return [403, { ok: false, msg: 'That clan code doesn\'t match. Ask your clan leader for the new one.' }];
  const u = String(url.searchParams.get('u') || '').trim().slice(0, 40);
  // 0.24.0 adoption numbers: count this clanmate as active today (name, or a short install id if they gave none, plus app version)
  try { require('./adoption').checkin(u, url.searchParams.get('i'), url.searchParams.get('v')); } catch {}
  const p = u ? presenceOf(u) : null;
  return [200, { ok: true, found: !!p?.member, activity: p?.activity || null, board: board(), at: Date.now() }];
}

// ---------- clanmate side ----------
// 0.24.0: the check-in also says which app version this is, and a random install id (so a clanmate without a Discord name still counts once).
const VERSION = (() => { try { return require('../../package.json').version; } catch { return ''; } })();
function installId() { let i = store.get('clan.installId'); if (!i) { i = crypto.randomBytes(6).toString('hex'); store.set('clan.installId', i); } return i; }
let timer = null, last = { ok: null, msg: '', at: 0, found: null, board: [] };
async function poll(onActivity, onBoard) {
  const c = linkCfg(), addr = String(c.url || '').replace(/\/+$/, ''), who = String(c.discord || '').trim(), key = config.secret('clanLinkCode');
  if (!addr || !key) { last = { ok: null, msg: 'Not linked.', at: Date.now(), found: null, board: [] }; return last; }
  try {
    const r = await fetch(`${addr}/api/clan/buddy?u=${encodeURIComponent(who)}&i=${installId()}&v=${VERSION}`, { headers: { 'x-clan-code': key }, signal: AbortSignal.timeout(12000) });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d?.ok) { last = { ok: false, msg: d?.msg || (r.status === 404 ? 'Your clan leader has the clan link turned off.' : `The clan PC said ${r.status}.`), at: Date.now(), found: null, board: last.board }; return last; }
    last = { ok: true, msg: '', at: Date.now(), found: d.found, board: Array.isArray(d.board) ? d.board.slice(0, 15) : [] };
    if (who) onActivity(d.activity ? [{ name: 'RuneLite', details: d.activity.details || '', state: d.activity.state || '' }] : []);
    onBoard(last.board);
  } catch (e) { last = { ok: false, msg: /timeout|abort/i.test(e.message) ? 'The clan PC isn\'t answering.' : 'Can\'t reach the clan PC.', at: Date.now(), found: null, board: last.board }; }
  return last;
}
function startClient(onActivity, onBoard) { clearInterval(timer); poll(onActivity, onBoard); timer = setInterval(() => poll(onActivity, onBoard), 60e3); }
const status = () => ({ ...last, linked: !!(linkCfg().url && config.secret('clanLinkCode')), discord: linkCfg().discord || '', url: linkCfg().url || '' });

module.exports = { addBoard, board, answer, code, newCode, poll, startClient, status };
