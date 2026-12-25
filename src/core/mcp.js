// 0.23.0 Claude (MCP), approved mock-up v1 2026-12-07 with both write tools. The app answers Claude's questions on this PC only:
// a loopback HTTP endpoint (127.0.0.1, random port, new random token each start, both written to mcp.json in userData) that the
// stdio bridge src/mcp/server.js talks to. Claude Desktop / Claude Code start that bridge with the app's own exe in Node mode.
// Read tools are grouped (Clan, Your account, The Burrow) with a switch each. The two write tools are off until X turns them on:
// accept_record asks X in a bubble first; draft_clan_post only fills in the Clan > Events composer (X still presses Post).
// Never shared: keys, webhooks, Hub/home, IP addresses, phone pairing, settings.json.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app } = require('electron');
const config = require('./config');
const store = require('./store');

const VERSION = 1;
const cfg = () => { const c = config.get().mcp || {}; return { enabled: c.enabled !== false, groups: { clan: true, account: true, burrow: true, ...(c.groups || {}) }, write: { accept_record: false, draft_clan_post: false, ...(c.write || {}) } }; };
const file = () => path.join(app.getPath('userData'), 'mcp.json');
let server = null, token = null, deps = null, onView = () => {};
const pending = new Map();

const S = { type: 'string' }, N = { type: 'number' };
const obj = (props = {}, required = []) => ({ type: 'object', properties: props, ...(required.length ? { required } : {}), additionalProperties: false });
const TOOLS = [
  { name: 'clan_roster', group: 'clan', description: "The clan's members from Wise Old Man: RSN, account type, role, join date, days in the clan and the gem rank they're due.", inputSchema: obj() },
  { name: 'clan_records', group: 'clan', description: 'Clan drop records saved by Burrow Buddy Intake (from Discord, pictures and pasted logs). Filter by member, item, boss or days back. Newest first.',
    inputSchema: obj({ member: S, item: S, boss: S, days: { ...N, description: 'How many days back (default 30)' }, limit: { ...N, description: 'Most records to return (default 50, max 200)' } }) },
  { name: 'review_queue', group: 'clan', description: "Drop records Intake wasn't sure about and that wait for the owner's review, with the confidence of each field.", inputSchema: obj() },
  { name: 'clan_events', group: 'clan', description: 'Coming clan events: Wise Old Man competitions (BOTW/SOTW), Discord scheduled events, clan anniversaries and birthdays.', inputSchema: obj({ days: { ...N, description: 'How many days ahead (default 30)' } }) },
  { name: 'account_summary', group: 'account', description: "The owner's OSRS account: skills, total and combat level, boss kills, quests, achievement diaries, combat achievements and goals.", inputSchema: obj() },
  { name: 'collection_log', group: 'account', description: "The owner's collection log by tab and page (got / total, missing items) and pets.", inputSchema: obj({ page: { ...S, description: 'Only this page, e.g. "Vorkath"' } }) },
  { name: 'timers', group: 'account', description: 'Farming, birdhouse and other in-game timers, and today\'s and this week\'s chores.', inputSchema: obj() },
  { name: 'server_health', group: 'burrow', description: 'The Burrow media server apps: which are up, down or stuck, and current problems.', inputSchema: obj() },
  { name: 'media_requests', group: 'burrow', description: 'Jellyseerr requests waiting for approval, what is playing on Jellyfin right now, and the download queue.', inputSchema: obj() },
  { name: 'accept_record', group: 'write', description: "Resolve a record in the Intake review queue: mark it right, fix fields, or mark it not a record. The owner is asked to allow it in Burrow Buddy first; the call waits up to 50 seconds for that answer.",
    inputSchema: obj({ id: { ...S, description: 'Record id from review_queue' }, action: { type: 'string', enum: ['right', 'fix', 'not_a_record'] },
      fields: { type: 'object', description: 'For fix: any of who, item, boss, kc, value', properties: { who: S, item: S, boss: S, kc: S, value: S }, additionalProperties: false } }, ['id', 'action']) },
  { name: 'draft_clan_post', group: 'write', description: "Write a draft clan post into Burrow Buddy's Clan > Events composer. It does not post: the owner reviews it and presses Post.",
    inputSchema: obj({ kind: { type: 'string', enum: ['announce', 'event', 'shout', 'give'] }, title: S, text: S, who: { ...S, description: 'For a shoutout: who it is for' }, when: S, where: S, prize: S, ends: S, how: S }, ['kind', 'text']) },
];
const allowed = (t, c = cfg()) => t.group === 'write' ? !!c.write[t.name] : !!c.groups[t.group];

// ---------- answers (trimmed copies of what the app already shows) ----------
const days = (n, d) => Math.max(1, Math.min(365, Number(n) || d));
const has = (s, q) => !q || String(s || '').toLowerCase().includes(String(q).toLowerCase());
function recordOut(r) {
  const g = (k) => r.fields.find(f => f.k === k);
  return { id: r.id, who: g('who')?.val || null, item: g('item')?.val || null, boss: g('boss')?.val || null, kc: g('kc')?.n ?? null, value_gp: g('value')?.n ?? null,
    source: r.source.kind === 'paste' ? 'pasted log' : `Discord #${r.source.channel}${r.source.kind === 'picture' ? ' (picture)' : ''}`, at: new Date(r.source.at || r.at).toISOString(),
    saved: r.status || null, confidence: r.firstConf ?? r.conf };
}
async function run(name, a = {}) {
  const L = deps.latest();
  switch (name) {
    case 'clan_roster': return (L.wom?.members || []).map(m => ({ rsn: m.name, type: m.type, role: m.role, joined: m.joined, days: m.days, due_rank: m.eligibleFor, promoted_to: m.promotedTo }));
    case 'clan_records': {
      const since = Date.now() - days(a.days, 30) * 864e5, lim = Math.max(1, Math.min(200, Number(a.limit) || 50));
      return store.get('intake.saved', []).filter(r => (r.source.at || r.at) >= since).map(recordOut).filter(r => has(r.who, a.member) && has(r.item, a.item) && has(r.boss, a.boss)).slice(0, lim);
    }
    case 'review_queue': return store.get('intake.queue', []).map(r => ({ ...recordOut(r), message: r.source.text || '', fields: r.fields.map(f => ({ field: f.k, value: f.val, confidence: f.p, note: f.why || '', options: f.opts?.slice(0, 6) })) }));
    case 'clan_events': {
      const until = Date.now() + days(a.days, 30) * 864e5;
      return { competitions: (L.wom?.competitions || []).filter(require('./clanwords').coming).map(c => ({ title: c.title, metric: c.metric, starts: c.startsAt, ends: c.endsAt, ongoing: require('./clanwords').live(c) })),
        discord_events: (L.discord?.events || []).filter(e => !e.start || e.start <= until).map(e => ({ name: e.name, start: e.start ? new Date(e.start).toISOString() : null })),
        anniversaries_and_birthdays: (L.clan?.upcoming || []).filter(e => e.inDays <= days(a.days, 30)).map(e => ({ who: e.name, what: e.kind === 'anniversary' ? `${e.years} year${e.years > 1 ? 's' : ''} in the clan` : e.kind, date: e.date ? e.date.slice(0, 10) : null })).slice(0, 30) };
    }
    case 'account_summary': {
      const v = L.account || {}, p = L.wom?.player || {};
      return { rsn: config.get().owner?.rsn || p.name, type: p.type, total_level: p.total, combat_level: p.combat,
        skills: (v.skills || []).map(s => ({ skill: s.name, level: s.level, xp: s.xp })), bosses: (v.bosses || []).map(b => ({ boss: b.name, kills: b.kills })).slice(0, 80),
        quests: v.quests ? { done: v.quests.done, of: v.quests.total, started: v.quests.started?.slice(0, 40) } : null,
        diaries: (v.diaries || []).map(d => ({ area: d.area, done: d.tiers.filter(t => t.done).map(t => t.tier) })), combat_achievements: v.ca?.count ?? null,
        goals: (v.goals?.list || []).map(g => ({ goal: g.text || `${g.kind} ${g.key} ${g.target}`, percent: Math.round(g.pct || 0), done: !!g.done })).slice(0, 30) };
    }
    case 'collection_log': {
      const t = L.temple || {}, tabs = (t.tabs || []).map(x => ({ tab: x.tab, got: x.got, of: x.of, pages: x.pages.filter(pg => has(pg.page, a.page)).map(pg => ({ page: pg.page, got: pg.got, of: pg.of, missing: pg.missing?.slice(0, 40) })) }));
      return { source: t.source || null, tabs: a.page ? tabs.filter(x => x.pages.length) : tabs.map(x => ({ tab: x.tab, got: x.got, of: x.of, pages: x.pages.map(pg => ({ page: pg.page, got: pg.got, of: pg.of })) })), pets: t.pets?.have || [] };
    }
    case 'timers': { const v = L.iron || {}; return { timers: (v.timers || []).map(x => ({ name: x.name, item: x.item || null, ready_at: x.endAt ? new Date(x.endAt).toISOString() : null, ready: !!(x.endAt && x.endAt <= Date.now()) })),
      daily: (v.daily || []).map(c => ({ chore: c.name, done: c.done })), weekly: (v.weekly || []).map(c => ({ chore: c.name, done: c.done })) }; }
    case 'server_health': return { apps: (L.services || []).map(s => ({ app: s.name, state: s.state, detail: s.detail || null })), problems: (L.problems || []).map(p => ({ title: p.title, message: p.message })) };
    case 'media_requests': { const m = L.media || {}; return { waiting_for_approval: (m.pending || []).map(r => ({ title: r.title, seasons: r.seasons || null, requested_by: r.who || null })),
      playing_now: (m.nowPlaying || []).map(n => ({ who: n.user, title: n.title, device: n.device, paused: n.paused })), downloads: (m.queue || []).map(q => ({ title: q.title, app: q.app, stuck: !!q.stuck, why: q.why || null })) }; }
    case 'accept_record': {
      const intake = require('./intake'), r = store.get('intake.queue', []).find(x => x.id === a.id);
      if (!r) throw new Error('No record with that id is waiting for review. Call review_queue for current ids.');
      const o = recordOut(r), act = a.action === 'right' ? 'ok' : a.action === 'fix' ? 'fix' : a.action === 'not_a_record' ? 'no' : null;
      if (!act) throw new Error('action must be right, fix or not_a_record.');
      const what = act === 'no' ? 'mark it not a record' : act === 'fix' ? `fix it to ${Object.entries(a.fields || {}).map(([k, v]) => `${k} ${v}`).join(', ')}` : 'mark it right';
      const ok = await ask(`Claude wants to ${what}`, `${o.who || 'Someone'}: ${o.item || '?'}${o.boss ? ` (${o.boss})` : ''}. Allow it?`);
      if (!ok) return { done: false, msg: 'The owner said no, or did not answer within 50 seconds.' };
      const res = intake.review({ id: a.id, act, fields: act === 'fix' ? a.fields || {} : undefined, remember: false });
      return { done: res.ok !== false, msg: res.msg || 'Done.' };
    }
    case 'draft_clan_post': {
      const d = {}; for (const k of ['title', 'text', 'who', 'when', 'where', 'prize', 'ends', 'how']) if (a[k] != null) d[k] = String(a[k]).slice(0, k === 'text' ? 3500 : 200);
      deps.draft({ id: crypto.randomBytes(4).toString('hex'), kind: ['announce', 'event', 'shout', 'give'].includes(a.kind) ? a.kind : 'announce', draft: d });
      return { done: true, msg: 'The draft is in Clan > Events. Nothing was posted; the owner reviews it and presses Post.' };
    }
  }
  throw new Error(`Unknown tool ${name}`);
}

// ---------- asking X (bubble with Allow / No) ----------
function ask(title, message) {
  const id = crypto.randomBytes(5).toString('hex');
  return new Promise((resolve) => {
    const t = setTimeout(() => { pending.delete(id); onView(view()); resolve(false); }, 50e3); // Claude gives up on a tool after about a minute
    pending.set(id, { title, message, at: Date.now(), done: (v) => { clearTimeout(t); pending.delete(id); onView(view()); resolve(v); } });
    require('./notify').say('event', title, message, { category: 'clan', key: `mcp:${id}`, force: true, actions: [{ label: 'Allow', id: `mcp-ok:${id}` }, { label: 'No', id: `mcp-no:${id}` }] });
    onView(view());
  });
}
function answer(id, yes) { const f = pending.get(id); if (f) f.done(!!yes); return !!f; }

// ---------- the loopback endpoint ----------
function logCall(name, args, result, err) {
  const sum = err ? `error: ${String(err.message || err).slice(0, 80)}` : Array.isArray(result) ? `${result.length} item${result.length === 1 ? '' : 's'}` : result?.msg ? String(result.msg).slice(0, 80) : 'answered';
  const arg = Object.entries(args || {}).filter(([k]) => k !== 'fields' && k !== 'text').map(([k, v]) => `${k} = ${JSON.stringify(v)}`).join(', ').slice(0, 120);
  const l = store.get('mcp.log', []); l.unshift({ t: Date.now(), name, arg, sum }); store.set('mcp.log', l.slice(0, 20)); store.log('mcp.call', { name }); if (!err) require('./adoption').count('claude');
  onView(view());
}
function handle(req, res) {
  const send = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
  if (req.method !== 'POST' || req.url !== '/mcp') return send(404, { error: 'not found' });
  const a = Buffer.from(String(req.headers['x-burrow-token'] || '')), b = Buffer.from(token || '');
  if (!token || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return send(403, { error: 'bad token' });
  let body = ''; req.on('data', (c) => { body += c; if (body.length > 256e3) req.destroy(); });
  req.on('end', async () => {
    let m; try { m = JSON.parse(body); } catch { return send(400, { error: 'bad json' }); }
    const c = cfg();
    if (!c.enabled) return send(200, { error: "Claude access is turned off in Burrow Buddy (Settings > Claude)." });
    if (m.op === 'list') return send(200, { tools: TOOLS.filter(t => allowed(t, c)).map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) });
    if (m.op === 'call') {
      const t = TOOLS.find(x => x.name === m.name);
      if (!t || !allowed(t, c)) { logCall(m.name, m.args, null, new Error('turned off')); return send(200, { error: `${m.name} is turned off in Burrow Buddy.` }); }
      try { const r = await run(t.name, m.args || {}); logCall(t.name, m.args, r); return send(200, { result: r }); }
      catch (e) { logCall(t.name, m.args, null, e); return send(200, { error: e.message }); }
    }
    send(400, { error: 'unknown op' });
  });
}
function start(d, cb) {
  deps = d; onView = cb || (() => {});
  stop();
  if (!cfg().enabled) { onView(view()); return; }
  token = crypto.randomBytes(24).toString('hex');
  server = http.createServer(handle);
  server.on('error', (e) => { try { require('./errlog').record('Claude (MCP)', e); } catch {} });
  server.listen(0, '127.0.0.1', () => {
    try { fs.writeFileSync(file(), JSON.stringify({ v: VERSION, port: server.address().port, token, pid: process.pid })); } catch (e) { try { require('./errlog').record('Claude (MCP) file', e); } catch {} }
    onView(view());
  });
}
function stop() { if (server) { try { server.close(); } catch {} server = null; } token = null; try { fs.unlinkSync(file()); } catch {} }

// ---------- setting it up in Claude ----------
const bridge = () => path.join(__dirname, '..', 'mcp', 'server.js');
const entry = () => ({ command: process.execPath, args: [bridge()], env: { ELECTRON_RUN_AS_NODE: '1' } });
function desktopFiles() {
  const roam = process.env.APPDATA || path.join(app.getPath('home'), 'AppData', 'Roaming'), local = process.env.LOCALAPPDATA || path.join(app.getPath('home'), 'AppData', 'Local');
  const out = [path.join(roam, 'Claude', 'claude_desktop_config.json')];
  try { for (const d of fs.readdirSync(path.join(local, 'Packages'))) if (/^Claude_/i.test(d)) out.push(path.join(local, 'Packages', d, 'LocalCache', 'Roaming', 'Claude', 'claude_desktop_config.json')); } catch {}
  return out;
}
function inDesktop() { return desktopFiles().some(f => { try { return !!JSON.parse(fs.readFileSync(f, 'utf8'))?.mcpServers?.['burrow-buddy-clan']; } catch { return false; } }); }
function addToDesktop() {
  const files = desktopFiles(); let done = 0, lastErr = null;
  for (const f of files) {
    const exists = fs.existsSync(f); if (!exists && f !== files[0]) continue;
    try {
      let c = {}; if (exists) { const raw = fs.readFileSync(f, 'utf8'); c = raw.trim() ? JSON.parse(raw) : {}; fs.writeFileSync(`${f}.burrow-backup`, raw); }
      c.mcpServers = { ...(c.mcpServers || {}), 'burrow-buddy-clan': entry() };
      fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(c, null, 2)); done++;
    } catch (e) { lastErr = e; }
  }
  onView(view());
  return done ? { ok: true, msg: 'Added to Claude Desktop. Quit and reopen Claude to see it.' } : { ok: false, msg: lastErr ? `Couldn't change Claude's settings: ${lastErr.message}` : "Couldn't find Claude Desktop's settings." };
}
const q = (s) => /[\s"]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s;
const codeCmd = () => `claude mcp add burrow-buddy -e ELECTRON_RUN_AS_NODE=1 -- ${q(process.execPath)} ${q(bridge())}`;

function view() {
  const c = cfg();
  return { enabled: c.enabled, running: !!server?.listening, groups: c.groups, write: c.write, inDesktop: inDesktop(), desktopJson: JSON.stringify({ 'burrow-buddy': entry() }, null, 2), codeCmd: codeCmd(),
    tools: TOOLS.map(t => ({ name: t.name, group: t.group })), log: store.get('mcp.log', []), asks: [...pending.entries()].map(([id, a]) => ({ id, title: a.title, message: a.message })) };
}
function set(a) {
  const m = {};
  if (typeof a.enabled === 'boolean') m.enabled = a.enabled;
  if (a.groups && typeof a.groups === 'object') m.groups = Object.fromEntries(Object.entries(a.groups).filter(([k, v]) => ['clan', 'account', 'burrow'].includes(k) && typeof v === 'boolean'));
  if (a.write && typeof a.write === 'object') m.write = Object.fromEntries(Object.entries(a.write).filter(([k, v]) => ['accept_record', 'draft_clan_post'].includes(k) && typeof v === 'boolean'));
  config.save({ mcp: m });
  if ('enabled' in m) { if (m.enabled && !server) start(deps, onView); else if (!m.enabled) stop(); }
  const v = view(); onView(v); return v;
}
module.exports = { start, stop, view, set, answer, addToDesktop, TOOLS, _run: run, _handle: handle };
