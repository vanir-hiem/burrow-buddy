// Burrow Buddy on your phone: a small web server for the phone app (src/phone). Off until you turn it on in
// Settings → Connections → Phone. It only listens on this PC (127.0.0.1); Caddy brings it the HTTPS traffic
// from buddy.example.duckdns.org.
//
// Safety rules:
// - A phone has to be paired with a one-time QR code (or typed code) from the PC, plus the PIN.
// - The PIN is asked once a day on each phone. 5 wrong tries lock that phone for 15 minutes and ping ntfy.
// - Only the actions listed in ACTIONS exist. The panel's commands are never reachable from here.
// - Keys, tokens, webhook URLs and file paths never go to the phone (see phoneview.js).
// - Every phone action shows in Activity ("from your phone").
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PIN_DAY = 24 * 3600e3, LOCK_MS = 15 * 60e3, PAIR_MS = 5 * 60e3, HANDOFF_MS = 60 * 60e3;
const COOKIE = 'bb';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // typed codes: no 0/O or 1/I
const ASSET_DIRS = ['today', 'clan', 'fe', 'fonts', 'tray'];
const TYPES = { '.woff2': 'font/woff2', '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.gif': 'image/gif', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.webp': 'image/webp' };

let ctx = null, server = null, status = { running: false, error: null, port: null };
let pairing = null;                  // { qr, typed, exp, tries }
const handoffs = new Map();          // code -> { device, exp }
const hits = new Map();              // ip|bucket -> [times]
let pairFails = [];

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const rand = (n = 24) => crypto.randomBytes(n).toString('base64url');
const typedCode = () => [...crypto.randomBytes(8)].map(b => ALPHA[b % ALPHA.length]).join('');
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const cfg = () => ({ enabled: false, port: 8737, address: 'https://buddy.example.duckdns.org', ...(ctx.config.get().phone || {}) });
const devices = () => ctx.store.get('phone.devices', []);
const saveDevices = (list) => ctx.store.set('phone.devices', list.slice(0, 10));
const scrub = (m) => String(m || '').replace(/[A-Za-z]:\\[^\s'"]*/g, 'a file on your PC').replace(/https?:\/\/\S+/g, 'a link').slice(0, 200);
const log = (title, message, level = 'info') => ctx.notify.say(level, title, message, { category: 'phone', key: `phone|${title}|${message}|${Date.now()}` });

// ---------- PIN ----------
function pinSet() { return !!ctx.config.secret('phonePin'); }
function setPin(pin) {
  pin = String(pin || '');
  if (!/^\d{4,8}$/.test(pin)) return { ok: false, msg: 'Use 4 to 8 digits.' };
  const salt = rand(16), hash = crypto.scryptSync(pin, salt, 32).toString('hex');
  ctx.config.setSecrets({ phonePin: `${salt}:${hash}` });
  saveDevices(devices().map(d => ({ ...d, pinAt: 0 }))); // every phone asks for the new PIN
  return { ok: true, msg: 'PIN saved. Each phone asks for it once a day.' };
}
function pinOk(pin) {
  const [salt, hash] = ctx.config.secret('phonePin').split(':'); if (!salt || !hash) return false;
  try { return eq(crypto.scryptSync(String(pin || ''), salt, 32).toString('hex'), hash); } catch { return false; }
}

// ---------- pairing ----------
function startPairing() {
  if (!pinSet()) return { ok: false, msg: 'Set a PIN first.' };
  if (!status.running) return { ok: false, msg: 'Turn the phone app on first.' };
  pairing = { qr: rand(18), typed: typedCode(), exp: Date.now() + PAIR_MS, tries: 0 };
  return pairView();
}
function pairView() {
  if (!pairing || pairing.exp < Date.now()) { pairing = null; return { ok: true, active: false }; }
  const url = `${cfg().address.replace(/\/$/, '')}/#pair=${pairing.qr}`;
  return { ok: true, active: true, url, typed: pairing.typed.replace(/(.{4})/, '$1-'), exp: pairing.exp, qr: require('./qr').svg(url) };
}
function cancelPairing() { pairing = null; return { ok: true, active: false }; }

function newDevice(name, ua) {
  const token = rand(32), d = { id: rand(9), name: String(name || '').replace(/[^\w '’.-]/g, '').trim().slice(0, 40) || guessName(ua), hashes: [sha(token)], created: Date.now(), lastSeen: Date.now(), pinAt: Date.now(), fails: 0, lockUntil: 0 };
  saveDevices([...devices(), d]); return { d, token };
}
function guessName(ua = '') { return /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android phone' : 'Phone'; }
function handoffFor(id) { const code = rand(18); handoffs.set(code, { device: id, exp: Date.now() + HANDOFF_MS }); return code; }

// ---------- http helpers ----------
function ipOf(req) {
  const raw = req.socket.remoteAddress || '';
  const local = raw === '127.0.0.1' || raw === '::1' || raw === '::ffff:127.0.0.1';
  const xff = local ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
  return xff || raw;
}
function limited(ip, bucket, max, perMs = 60e3) {
  const k = `${ip}|${bucket}`, now = Date.now(), list = (hits.get(k) || []).filter(t => now - t < perMs);
  list.push(now); hits.set(k, list);
  if (hits.size > 2000) for (const [key, l] of hits) if (!l.some(t => now - t < perMs)) hits.delete(key);
  return list.length > max;
}
const HEAD = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: https://image.tmdb.org https://oldschool.runescape.wiki; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" };
function send(res, code, body, headers = {}) {
  const json = typeof body !== 'string' && !Buffer.isBuffer(body);
  res.writeHead(code, { ...HEAD, 'Cache-Control': 'no-store', ...(json ? { 'Content-Type': 'application/json' } : {}), ...headers });
  res.end(json ? JSON.stringify(body) : body);
}
function cookieOf(req) { const m = String(req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)`)); return m ? m[1] : null; }
const setCookie = (token) => `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${400 * 86400}`;
const clearCookie = `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
function body(req) {
  return new Promise((resolve) => {
    let n = 0; const parts = [];
    req.on('data', (c) => { n += c.length; if (n > 64 * 1024) { req.destroy(); resolve(null); } else parts.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(parts).toString('utf8') || '{}')); } catch { resolve(null); } });
    req.on('error', () => resolve(null));
  });
}
// POSTs must come from the phone app itself: a custom header (which other sites can't send without a
// preflight we never answer) and, when the browser says, the same origin.
function sameSite(req) {
  if (req.headers['x-burrow'] !== '1') return false;
  const o = req.headers.origin, host = req.headers['x-forwarded-host'] || req.headers.host;
  if (o && host) { try { if (new URL(o).host !== host) return false; } catch { return false; } }
  const sf = req.headers['sec-fetch-site']; if (sf && sf !== 'same-origin' && sf !== 'none') return false;
  return true;
}
function whoIs(req) {
  const t = cookieOf(req); if (!t) return null;
  const h = sha(t), d = devices().find(x => (x.hashes || []).some(y => eq(y, h)));
  return d || null;
}
// 0.25.0: each phone belongs to one of the Hub's people (Settings › Phone); unset = the owner, as before
function personOf(d) { const people = ctx.config.get().home?.people || []; return people.some(p => p.id === d?.person) ? d.person : people[0]?.id || null; }
// does this phone only get the Hub tab? (its person has "Server details" off in Who can do what)
function hubOnly(d) { if (!ctx.home?.perms || !d) return false; const h = ctx.config.get().home || {}; return ctx.home.perms.cell(h, personOf(d), 'server') !== 'yes'; }
function pinCount(d, good) {
  if (good) { touch(d.id, { fails: 0, lockUntil: 0 }); return; }
  const cur = devices().find(x => x.id === d.id) || d, fails = (cur.fails || 0) + 1, lock = fails >= 5;
  touch(d.id, { fails: lock ? 0 : fails, lockUntil: lock ? Date.now() + LOCK_MS : 0 });
  if (lock) { log(`${d.name} locked for 15 minutes`, '5 wrong PINs in a row.', 'warn'); ctx.notify.ntfy('Burrow Buddy: phone locked', `${d.name}: 5 wrong PINs. Locked for 15 minutes.`, { tags: 'lock', priority: 4 }); }
}
function touch(id, patch) { saveDevices(devices().map(d => (d.id === id ? { ...d, ...patch } : d))); }

// ---------- static files ----------
function serveFile(res, rel, root) {
  const file = path.resolve(root, rel);
  if (!file.startsWith(path.resolve(root) + path.sep)) return send(res, 404, { ok: false });
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, { ok: false });
    const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
    send(res, 200, buf, { 'Content-Type': type, 'Cache-Control': /\.(png|gif|jpg|ttf|woff2|webp)$/i.test(file) ? 'public, max-age=86400' : 'no-cache' });
  });
}
function manifest(req, res) {
  const d = whoIs(req); let start = '/';
  if (d) for (const [code, h] of handoffs) if (h.device === d.id && h.exp > Date.now()) { start = `/?h=${code}`; break; }
  send(res, 200, { name: 'Burrow Buddy', short_name: 'Burrow Buddy', start_url: start, scope: '/', display: 'standalone', background_color: '#1c1512', theme_color: '#1c1512',
    icons: [{ src: '/icon-180.png', sizes: '180x180', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }] }, { 'Content-Type': 'application/manifest+json' });
}

// ---------- actions a phone may take ----------
const svcName = (id) => ctx.config.get().services.find(s => s.id === id)?.name || id;
const ACTIONS = {
  async check() { ctx.refresh(); return { ok: true, msg: 'Checking everything now.' }; },
  async restart(a) {
    const s = ctx.config.get().services.find(x => x.id === a.id && x.restart); if (!s) return { ok: false, msg: 'The app can\'t restart that.' };
    const r = await ctx.services.restart(s.id), msg = r.ok ? `${s.name} is restarting. Checking it again in 20 seconds.` : scrub(r.msg);
    log(`Restarted ${s.name} from your phone`, r.ok ? 'Checking it again in 20 seconds.' : msg, r.ok ? 'info' : 'warn'); return { ok: r.ok, msg };
  },
  async restartAll(a) {
    const ids = (Array.isArray(a.ids) ? a.ids : []).slice(0, 20).filter(id => ctx.config.get().services.some(x => x.id === id && x.restart));
    if (!ids.length) return { ok: false, msg: 'Nothing to restart.' };
    let ok = 0; for (const id of ids) { const r = await ctx.services.restart(id).catch(() => ({})); if (r.ok) ok++; }
    log(`Restarted ${ids.length} app${ids.length > 1 ? 's' : ''} from your phone`, ids.map(svcName).join(', '));
    return { ok: ok === ids.length, msg: ok === ids.length ? `Restarted ${ok}.` : `${ok} of ${ids.length} restarted.` };
  },
  async approve(a) {
    const r0 = (ctx.latest.media?.pending || []).find(x => String(x.id) === String(a.id)); if (!r0) return { ok: false, msg: 'That request isn\'t waiting any more.' };
    const r = await ctx.media.approve(r0.id); log(`Approved ${r0.title} from your phone`, `Jellyseerr · asked by ${r0.who || 'someone'}`, r.ok ? 'info' : 'warn'); return { ok: r.ok, msg: scrub(r.msg) };
  },
  async decline(a) {
    const r0 = (ctx.latest.media?.pending || []).find(x => String(x.id) === String(a.id)); if (!r0) return { ok: false, msg: 'That request isn\'t waiting any more.' };
    const r = await ctx.media.decline(r0.id, String(a.reason || '').slice(0, 300)); log(`Declined ${r0.title} from your phone`, `Jellyseerr · asked by ${r0.who || 'someone'}`, r.ok ? 'info' : 'warn');
    return { ok: r.ok, msg: scrub(r.msg), note: r.note ? String(r.note).slice(0, 600) : undefined };
  },
  async snooze(a) { ctx.needs.snooze(a.key, a.mins); ctx.onNeeds(); return { ok: true, msg: 'Snoozed.' }; },
  async chore(a) {
    const kind = a.kind === 'weekly' ? 'weekly' : 'daily', list = ctx.iron.view()[kind] || [], c = list.find(x => x.id === a.id); if (!c) return { ok: false, msg: 'Unknown chore.' };
    ctx.iron.chore(kind, c.id, !!a.done); return { ok: true };
  },
  async timer(a) {
    const t = ctx.iron.view().timers.find(x => x.id === a.id); if (!t) return { ok: false, msg: 'Unknown timer.' };
    const v = t.variants && a.variant && t.variants[a.variant] != null ? a.variant : undefined;
    if (a.stop) ctx.iron.stopTimer(t.id); else ctx.iron.startTimer(t.id, v);
    return { ok: true, msg: a.stop ? `${t.name} cleared.` : `${t.name} started.` };
  },
  // 0.16.0 Buddy tab: open a clue scroll your buddy is holding
  async openClue() { if (!ctx.openClue) return { ok: false, msg: 'Not available.' }; const r = await ctx.openClue(); return r.ok ? { ok: true, msg: r.rare ? `${r.tier[0].toUpperCase() + r.tier.slice(1)} casket: ${(r.names || []).join(', ') || 'a rare find'}!` : `${r.tier[0].toUpperCase() + r.tier.slice(1)} casket: ${r.worth.toLocaleString()} coins.` } : { ok: false, msg: r.msg }; },
  // 0.19.0 Hub tab. 0.25.0: what this phone may do comes from Settings › Hub › Who can do what, by the person the
  // phone belongs to; cells set to "needs the PIN" ask for it every time, and wrong PINs count toward the lock.
  async home(a, d) {
    if (!ctx.home || !ctx.config.get().home?.enabled) return { ok: false, msg: 'The Hub is off.' };
    const OK = ['scene', 'light', 'room', 'allOff', 'tv', 'tvMedia', 'snap', 'arm', 'list', 'chore', 'timer'];
    const x = a.a && typeof a.a === 'object' ? a.a : {}; if (!OK.includes(x.op)) return { ok: false, msg: 'That can\'t be done from a phone.' };
    const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, typeof o[k] === 'string' ? o[k].slice(0, 120) : o[k]]));
    const args = { op: x.op, ...pick(x, ['id', 'room', 'on', 'bri', 'color', 'power', 'input', 'volume', 'cmd', 'add', 'who', 'toggle', 'remove', 'clearDone', 'repeat', 'mins', 'stop']) };
    if (d && d.lockUntil > Date.now()) return { ok: false, msg: 'Locked for a few minutes after 5 wrong PINs.' };
    let good = false;
    if (a.pin) { good = pinOk(a.pin); if (d) pinCount(d, good); }
    const r = await ctx.home.op(args, 'Phone', { col: personOf(d), device: d?.name || 'Phone', pinOk: good, pinTried: !!a.pin && !good });
    if (r.needPin) return { ok: false, needPin: true, msg: r.msg };
    if (r.ok !== false && (x.op === 'scene' || x.op === 'arm')) log(x.op === 'arm' ? `Cameras ${x.on ? 'armed' : 'disarmed'} from ${d?.name || 'a phone'}` : `${r.msg || x.id} (from ${d?.name || 'a phone'})`, 'Hub', 'info');
    return { ok: r.ok !== false, msg: scrub(r.msg || '') || undefined };
  },
  async updateWom() { const r = await ctx.account.updateWom(); return { ok: r.ok, msg: r.ok ? 'Wise Old Man updated.' : scrub(r.msg) }; },
  async preview(a) { return { ok: true, body: ctx.clanpost.build(postArgs(a)) }; },
  async post(a) {
    const args = postArgs(a), r = await ctx.clanpost.post(args);
    if (r.ok) log(`Posted to ${ctx.clanpost.CHANNELS[args.hook]} from your phone`, String(args.title || args.text || '').slice(0, 80));
    return { ok: r.ok, msg: scrub(r.msg) };
  }
};
const POST_HOOK = { announce: 'announceWebhook', event: 'eventsWebhook', shout: 'achievementsWebhook', give: 'announceWebhook' };
function postArgs(a) {
  const kind = POST_HOOK[a.kind] ? a.kind : 'announce', str = (v, n) => String(v ?? '').slice(0, n);
  const hook = ctx.clanpost.CHANNELS[a.hook] ? a.hook : POST_HOOK[kind];
  return { kind, hook, title: str(a.title, 200), text: str(a.text, 3500), when: str(a.when, 100), where: str(a.where, 100), who: str(a.who, 60), prize: str(a.prize, 100), ends: str(a.ends, 100), how: str(a.how, 200), everyone: a.everyone === true };
}

// ---------- routes ----------
async function handle(req, res) {
  const ip = ipOf(req), url = new URL(req.url, 'http://x'), p = url.pathname;
  if (limited(ip, 'all', 300)) return send(res, 429, { ok: false, msg: 'Slow down a little.' });
  // 0.16.0 Clan link: clanmates' apps ask for their own RuneLite status and the buddy board (clan code, no pairing)
  if (p === '/api/clan/buddy' && req.method === 'GET') {
    if (limited(ip, 'clan', 30)) return send(res, 429, { ok: false, msg: 'Slow down a little.' });
    const [code, out] = require('./clanlink').answer(req, url, (u) => ctx.presenceOf?.(u)); return send(res, code, out);
  }
  if (!cfg().enabled) return send(res, 404, { ok: false }); // only the clan link is on
  if (req.method === 'GET') {
    if (p === '/' || p === '/index.html') return serveFile(res, 'index.html', ctx.phoneDir);
    if (p === '/manifest.webmanifest') return manifest(req, res);
    if (/^\/(phone\.css|glass\.css|phone\.js|sw\.js|icon-180\.png|icon-512\.png|head\.png)$/.test(p)) return serveFile(res, p.slice(1), ctx.phoneDir);
    if (p === '/skins.js') return serveFile(res, 'skins.js', path.join(ctx.phoneDir, '..', 'panel')); // 0.10.0 skins, shared with the panel
    if (p === '/skin-osrs.css') return serveFile(res, 'skin-osrs.css', path.join(ctx.phoneDir, '..'));
    if (p === '/burrow-ui.css') return serveFile(res, 'burrow-ui.css', path.dirname(require.resolve('burrow-ui/burrow-ui.css')));
    if (/^\/fonts\/[\w-]+\.woff2$/.test(p)) return serveFile(res, p.slice(1), path.dirname(require.resolve('burrow-ui/burrow-ui.css'))); // burrow-ui.css asks for them
    const m = p.match(/^\/assets\/([a-z]+)\/(.+)$/);
    if (m && ASSET_DIRS.includes(m[1]) && !m[2].includes('..')) return serveFile(res, decodeURIComponent(m[2]), path.join(ctx.assetsDir, m[1]));
    if (p === '/api/me') {
      const d = whoIs(req); if (!d) return send(res, 200, { paired: false });
      return send(res, 200, { paired: true, name: d.name, needPin: Date.now() - (d.pinAt || 0) > PIN_DAY, locked: d.lockUntil > Date.now() ? d.lockUntil : null });
    }
    if (p === '/api/state') {
      const d = whoIs(req); if (!d) return send(res, 401, { ok: false, paired: false });
      if (Date.now() - (d.pinAt || 0) > PIN_DAY) return send(res, 401, { ok: false, needPin: true });
      if (Date.now() - (d.lastSeen || 0) > 60e3) touch(d.id, { lastSeen: Date.now() });
      return send(res, 200, ctx.view(personOf(d), hubOnly(d)));
    }
    return send(res, 404, { ok: false });
  }
  if (req.method !== 'POST' || !p.startsWith('/api/')) return send(res, 405, { ok: false });
  if (!sameSite(req)) return send(res, 403, { ok: false, msg: 'Open Burrow Buddy from your Home Screen.' });
  const a = await body(req); if (!a) return send(res, 400, { ok: false });

  if (p === '/api/pair' || p === '/api/handoff') {
    if (limited(ip, 'auth', 10)) return send(res, 429, { ok: false, msg: 'Too many tries. Wait a minute.' });
    if (p === '/api/handoff') {
      const h = handoffs.get(String(a.h || '')); handoffs.delete(String(a.h || ''));
      const d = h && h.exp > Date.now() && devices().find(x => x.id === h.device);
      if (!d) return send(res, 200, { ok: false, msg: 'Pair this phone again from your PC.' });
      const token = rand(32); touch(d.id, { hashes: [...(d.hashes || []), sha(token)].slice(-3), lastSeen: Date.now() });
      return send(res, 200, { ok: true }, { 'Set-Cookie': setCookie(token) });
    }
    pairFails = pairFails.filter(t => Date.now() - t < 15 * 60e3);
    const code = String(a.code || '').toUpperCase().replace(/[^A-Z0-9_-]/gi, '');
    if (pairFails.length >= 5) return send(res, 200, { ok: false, msg: 'Pairing is paused for a few minutes after too many wrong codes.' });
    const live = pairing && pairing.exp > Date.now();
    const match = live && (eq(code, pairing.qr.toUpperCase()) || eq(code.replace(/-/g, ''), pairing.typed));
    if (!match) {
      pairFails.push(Date.now());
      if (pairFails.length === 5) { log('Someone keeps trying to pair a phone', 'Pairing is paused for 15 minutes. If this wasn\'t you, it\'s safe to ignore.', 'warn'); ctx.notify.ntfy('Burrow Buddy: pairing tries', 'Several wrong pairing codes. Pairing is paused for 15 minutes.', { tags: 'lock', priority: 4 }); }
      return send(res, 200, { ok: false, msg: live ? 'That code doesn\'t match. Check the code on your PC.' : 'That code ran out. Press Pair a phone on your PC again.' });
    }
    if (!pinOk(a.pin)) {
      if (++pairing.tries >= 5) { pairing = null; log('Pairing code cancelled', '5 wrong PINs on one pairing code.', 'warn'); }
      return send(res, 200, { ok: false, msg: pairing ? 'Wrong PIN.' : 'Wrong PIN 5 times. Make a new code on your PC.' });
    }
    pairing = null;
    const { d, token } = newDevice(a.name, req.headers['user-agent']);
    log(`New phone paired: ${d.name}`, 'Settings → Connections → Phone');
    return send(res, 200, { ok: true, name: d.name, h: handoffFor(d.id) }, { 'Set-Cookie': setCookie(token) });
  }

  const d = whoIs(req); if (!d) return send(res, 401, { ok: false, paired: false });
  if (p === '/api/pin') {
    if (limited(ip, 'pin', 10)) return send(res, 429, { ok: false, msg: 'Too many tries. Wait a minute.' });
    if (d.lockUntil > Date.now()) return send(res, 200, { ok: false, locked: d.lockUntil, msg: 'Locked for a few minutes after 5 wrong PINs.' });
    if (pinOk(a.pin)) { touch(d.id, { pinAt: Date.now(), fails: 0, lockUntil: 0, lastSeen: Date.now() }); return send(res, 200, { ok: true }); }
    const fails = (d.fails || 0) + 1, lock = fails >= 5;
    touch(d.id, { fails: lock ? 0 : fails, lockUntil: lock ? Date.now() + LOCK_MS : 0 });
    if (lock) { log(`${d.name} locked for 15 minutes`, '5 wrong PINs in a row.', 'warn'); ctx.notify.ntfy('Burrow Buddy: phone locked', `${d.name}: 5 wrong PINs. Locked for 15 minutes.`, { tags: 'lock', priority: 4 }); }
    return send(res, 200, { ok: false, locked: lock ? Date.now() + LOCK_MS : null, msg: lock ? 'Wrong PIN 5 times. Locked for 15 minutes.' : `Wrong PIN. ${5 - fails} ${5 - fails === 1 ? 'try' : 'tries'} left.` });
  }
  if (p === '/api/forget') { saveDevices(devices().filter(x => x.id !== d.id)); log(`${d.name} was removed`, 'Removed from the phone itself.'); return send(res, 200, { ok: true }, { 'Set-Cookie': clearCookie }); }
  if (Date.now() - (d.pinAt || 0) > PIN_DAY) return send(res, 401, { ok: false, needPin: true });
  if (p === '/api/do') {
    if (limited(ip, 'do', 40)) return send(res, 429, { ok: false, msg: 'Slow down a little.' });
    const fn = Object.prototype.hasOwnProperty.call(ACTIONS, a.op) ? ACTIONS[a.op] : null;
    if (!fn || (a.op !== 'home' && hubOnly(d))) return send(res, 400, { ok: false, msg: 'That can\'t be done from this phone.' });
    try { const r = await fn(a, d); return send(res, 200, { ...r, state: ctx.view(personOf(d), hubOnly(d)) }); }
    catch (e) { return send(res, 200, { ok: false, msg: scrub(e.message) }); }
  }
  return send(res, 404, { ok: false });
}

// ---------- start / stop ----------
function stop() { return new Promise((resolve) => { if (!server) { status = { running: false, error: null, port: null }; return resolve(); } server.close(() => resolve()); server.closeAllConnections?.(); server = null; status = { running: false, error: null, port: null }; }); }
async function start() {
  await stop();
  const c = cfg(); if (!c.enabled && !ctx.config.get().clanLink?.serve) return status;
  const port = Math.max(1024, Math.min(65535, parseInt(c.port, 10) || 8737));
  return new Promise((resolve) => {
    const s = http.createServer((req, res) => { handle(req, res).catch(() => { try { send(res, 500, { ok: false }); } catch {} }); });
    s.headersTimeout = 15000; s.requestTimeout = 30000;
    s.on('error', (e) => { status = { running: false, error: e.code === 'EADDRINUSE' ? `Port ${port} is already in use. Pick another one.` : e.message, port }; server = null; resolve(status); });
    s.listen(port, '127.0.0.1', () => { server = s; status = { running: true, error: null, port }; resolve(status); });
  });
}
function init(c) { ctx = c; return start(); }

// ---------- Settings card ----------
function caddyBlock() {
  const host = (() => { try { return new URL(cfg().address).host; } catch { return 'buddy.example.duckdns.org'; } })();
  return `# Burrow Buddy on your phone. The app only listens on this PC; Caddy brings it the HTTPS traffic.\n${host} {\n\tencode gzip\n\treverse_proxy 127.0.0.1:${cfg().port}\n}\n`;
}
function caddyFile() { return ctx.config.get().paths?.caddyfile || path.join(process.env.USERPROFILE || 'C:\\Users\\you', 'Desktop', 'The Burrow', 'services', 'Caddy', 'Caddyfile'); }
function caddyState() {
  const f = caddyFile(); let text = null; try { text = fs.readFileSync(f, 'utf8'); } catch {}
  const host = (() => { try { return new URL(cfg().address).host; } catch { return ''; } })();
  return { file: f, found: text != null, added: !!(text && host && new RegExp(`^\\s*${host.replace(/\./g, '\\.')}\\s*\\{`, 'm').test(text)) };
}
// Adds the block to the Caddyfile (with a backup next to it), checks it, then asks Caddy to reload.
// Reloading is graceful: Jellyfin and the request site keep running.
async function caddySetup() {
  const st = caddyState(); if (!st.found) return { ok: false, msg: `Can't find the Caddyfile at ${st.file}.` };
  if (st.added) return { ok: true, msg: 'Caddy already has the phone address.', ...caddyState() };
  const exe = path.join(path.dirname(st.file), 'caddy.exe'); if (!fs.existsSync(exe)) return { ok: false, msg: `Can't find caddy.exe next to the Caddyfile.` };
  const old = fs.readFileSync(st.file, 'utf8'), stamp = new Date().toISOString().slice(0, 10), bak = `${st.file}.before-phone-${stamp}`;
  fs.writeFileSync(bak, old);
  fs.writeFileSync(st.file, old.replace(/\s*$/, '\n\n') + caddyBlock());
  const { run } = require('./util');
  const v = await run(exe, ['validate', '--config', st.file, '--adapter', 'caddyfile'], 60000);
  if (!v.ok) { fs.writeFileSync(st.file, old); return { ok: false, msg: `Caddy didn't like the new lines, so nothing changed. ${(v.err || v.out).split('\n').filter(Boolean).slice(-1)[0] || ''}`.trim() }; }
  const r = await run(exe, ['reload', '--config', st.file, '--adapter', 'caddyfile', '--address', 'localhost:2019'], 60000);
  if (!r.ok) return { ok: false, msg: `Saved the Caddyfile (backup: ${path.basename(bak)}), but Caddy didn't reload. Run Restart-Web-Access.cmd from Burrow → Upkeep.` };
  log('Caddy now serves the phone app', cfg().address);
  return { ok: true, msg: `Done. Caddy reloaded and will get the HTTPS certificate in a minute. Backup: ${path.basename(bak)}.`, ...caddyState() };
}
function view() {
  if (!ctx) return { ok: false, msg: 'The phone app is only in the owner edition.', enabled: false, devices: [], pairing: {}, caddy: {} };
  const c = cfg();
  return { enabled: !!c.enabled, address: c.address, port: c.port, running: status.running, error: status.error, pinSet: pinSet(),
    devices: devices().map(d => ({ id: d.id, name: d.name, created: d.created, lastSeen: d.lastSeen, locked: d.lockUntil > Date.now(), person: personOf(d) })),
    people: (ctx.config.get().home?.people || []).map(p => ({ id: p.id, name: p.name })),
    pairing: pairView(), caddy: { ...caddyState(), block: caddyBlock() } };
}
async function op(a = {}) {
  if (!ctx) return view();
  if (a.op === 'enable') { ctx.config.save({ phone: { enabled: !!a.on } }); await start(); log(a.on ? 'Phone app turned on' : 'Phone app turned off', a.on ? cfg().address : 'Phones can\'t reach the app until you turn it back on.'); }
  if (a.op === 'address') {
    let u; try { u = new URL(String(a.address || '')); } catch { return { ...view(), ok: false, msg: 'That doesn\'t look like an address.' }; }
    if (u.protocol !== 'https:') return { ...view(), ok: false, msg: 'The address must start with https://' };
    const port = a.port != null ? Math.max(1024, Math.min(65535, parseInt(a.port, 10) || 8737)) : cfg().port;
    ctx.config.save({ phone: { address: `https://${u.host}`, port } }); await start();
  }
  if (a.op === 'pin') { const r = setPin(a.pin); if (!r.ok) return { ...view(), ...r }; return { ...view(), ...r }; }
  if (a.op === 'pair') { const r = startPairing(); if (!r.ok) return { ...view(), ...r }; }
  if (a.op === 'cancel') cancelPairing();
  if (a.op === 'remove') { const d = devices().find(x => x.id === a.id); saveDevices(devices().filter(x => x.id !== a.id)); for (const [k, h] of handoffs) if (h.device === a.id) handoffs.delete(k); if (d) log(`${d.name} was removed`, 'It has to be paired again to see Burrow Buddy.'); }
  if (a.op === 'caddy') return { ...view(), ...(await caddySetup()) };
  if (a.op === 'person') { const people = ctx.config.get().home?.people || [], d = devices().find(x => x.id === a.id); if (!d || !people.some(p => p.id === a.person)) return { ...view(), ok: false, msg: 'Pick a person.' };
    touch(d.id, { person: a.person }); ctx.home?.audit?.record({ who: people[0].id, whoName: people[0].name, from: 'Panel', action: 'Phone belongs to', on: `${d.name} → ${people.find(p => p.id === a.person).name}`, result: 'done' }); }
  return { ok: true, ...view() };
}
module.exports = { init, start, stop, op, view, _test: { handle, ACTIONS, postArgs, setPin, pinOk, startPairing, sameSite } };
