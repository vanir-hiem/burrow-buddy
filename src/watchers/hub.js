// Keeps the Clan tab in step with the "Your Clan: Discord Hub" page in Notion, and carries edits made in Bidoof
// back to Notion (always) and to Discord (when you press "Update Discord").
// - To-dos database: checked every 30 s. Hub page: checked every 60 s and re-read when Notion says it changed.
// - Discord: the Ranking System embed in #get-roles was sent by the burrow butler webhook, so Bidoof edits it in
//   place with that webhook (encrypted 'butlerWebhook' secret). Reactions stay. Nothing posts on its own.
const config = require('../core/config');
const store = require('../core/store');
const notion = require('../core/notion');

let view = store.get('hub.cache', null) || { ok: false, clan: null, todos: [], error: null };
let nodes = [], edited = null, lastFull = 0, onView = () => {}, timer = null, n = 0, busy = false;
const cfg = () => config.get().clan || {};
const ids = () => ({ hubPage: '00000000000000000000000000000001', todosDb: '00000000000000000000000000000002', ...(cfg().notion || {}) });
const POSTS = () => ({ ranking: '000000000000000008', getRoles: '000000000000000009', ...(cfg().posts || {}) });

// Built-in copy of the hub's role ID table, used until Notion has been read.
const ROLE_IDS = { 'burrow master': '000000000000000049', moderator: '000000000000000050', 'community mod': '000000000000000051', 'burrow bots': '000000000000000041',
  opal: '000000000000000023', jade: '000000000000000022', 'red topaz': '000000000000000021', sapphire: '000000000000000020', emerald: '000000000000000019',
  ruby: '000000000000000018', diamond: '000000000000000017', dragonstone: '000000000000000016', onyx: '000000000000000015', zenyte: '000000000000000014',
  'dragon rank clogger': '000000000000000010', zukker: '000000000000000011', 'botw champion': '000000000000000007', 'sotw champion': '000000000000000006' };

// ---------- reading ----------
const at = (h2, h3) => (x) => (!h2 || h2.test(x.path[0])) && (!h3 || h3.test(x.path[1]));
const table = (h2, h3) => nodes.find(x => x.type === 'table' && at(h2, h3)(x));
const body = (t) => (t?.rows || []).slice(1); // first row is the header
function refs() {
  return {
    overview: table(/^Overview/), staff: table(null, /Staff/), ranks: table(null, /Clan ranks/), specialty: table(null, /Specialty/),
    greetings: table(null, /Greetings/), onboarding: table(/Onboarding/), selfRoles: table(null, /Self-assign/),
    idTable: nodes.find(x => x.type === 'table' && x.rows?.[0]?.cells?.[1] === 'Role ID'),
    promo: nodes.find(x => x.type === 'paragraph' && /^Promotions/.test(x.text)),
    onboardIntro: nodes.find(x => x.type === 'paragraph' && at(/Onboarding/)(x)),
    rules: nodes.filter(x => x.type === 'numbered_list_item' && at(/^Rules/)(x)),
    code: { ranking: nodes.find(x => x.type === 'code' && /^Ranking System/.test(x.path[1])), getRoles: nodes.find(x => x.type === 'code' && /^Get Roles/.test(x.path[1])) },
    botw: nodes.find(x => x.type === 'paragraph' && at(/BOTW/)(x))
  };
}
function derive() {
  const r = refs(), roles = {};
  for (const row of body(r.idTable)) {
    const [name, roleId, emoji] = row.cells, m = (emoji || '').match(/^([\w~]+):(\d+)/);
    roles[name.toLowerCase()] = { roleId: roleId?.trim(), emojiName: m?.[1], emojiId: m?.[2] };
  }
  const greet = Object.fromEntries(body(r.greetings).map(x => [x.cells[0].toLowerCase(), x.cells[1]]));
  return {
    facts: body(r.overview).map(x => [x.cells[0], x.cells[1]]),
    rules: r.rules.map(x => x.text),
    chain: body(r.staff).map(x => ({ name: x.cells[0], purpose: x.cells[1], heldBy: x.cells[2] })),
    ranks: body(r.ranks).map(x => ({ name: x.cells[0], what: x.cells[1] })),
    promo: r.promo ? r.promo.text.replace(/^Promotions[^:]*:\s*/, '') : '',
    specialty: body(r.specialty).map(x => ({ name: x.cells[0], how: x.cells[1] })),
    greeting: greet.join || '', leave: greet.leave || '',
    onboardIntro: r.onboardIntro?.text || '', onboarding: body(r.onboarding).map(x => x.cells),
    roles, botw: r.botw?.text || '',
    found: Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Array.isArray(v) ? v.length > 0 : k === 'code' ? !!(v.ranking && v.getRoles) : !!v]))
  };
}
function todoOf(p) {
  const P = p.properties || {}, get = (name) => P[name], txt = (x) => notion.plain(x?.title || x?.rich_text);
  const title = Object.values(P).find(x => x.type === 'title');
  const st = get('Status');
  return { id: p.id, url: p.url, title: txt(title), status: st?.status?.name || st?.select?.name || '', statusType: st?.type || 'status',
    type: get('Type')?.select?.name || '', area: (get('Area')?.multi_select || []).map(x => x.name), notes: txt(get('Notes')),
    date: get('Date')?.date?.start || '', edited: p.last_edited_time };
}
function push(patch) {
  view = { ...view, ...patch, overrides: cfg().overrides || {}, pending: store.get('hub.discordPending', {}), hasKey: !!config.secret('notion'), hasWebhook: !!config.secret('butlerWebhook') };
  store.set('hub.cache', { ...view, error: null });
  onView(view);
}
async function tick(force = false) {
  if (busy) return; busy = true;
  try {
    if (!config.secret('notion')) { push({ ok: false, error: 'nokey' }); return; }
    const todos = (await notion.queryDb(ids().todosDb)).map(todoOf)
      .sort((a, b) => (a.status === 'Done') - (b.status === 'Done') || String(b.date || b.edited).localeCompare(String(a.date || a.edited)));
    let clan = view.clan;
    if (force || n++ % 2 === 0) {
      const e = await notion.pageEdited(ids().hubPage);
      if (force || e !== edited || !nodes.length || Date.now() - lastFull > 10 * 60000) {
        nodes = await notion.readPage(ids().hubPage); edited = e; lastFull = Date.now(); clan = derive();
      }
    }
    push({ ok: true, error: null, at: Date.now(), clan, todos });
  } catch (e) { push({ ok: !!view.clan, error: e.message }); }
  finally { busy = false; }
}
function start(cb) { onView = cb; push({}); tick(true); clearInterval(timer); timer = setInterval(() => tick(), 30000); }

// ---------- editing ----------
const same = (a, b) => String(a ?? '').trim() === String(b ?? '').trim();
const roleId = (name) => view.clan?.roles?.[String(name).toLowerCase()]?.roleId || ROLE_IDS[String(name).toLowerCase().replace(/-/g, ' ')];
function queueDiscord(changes) {
  if (!changes.length) return;
  const p = store.get('hub.discordPending', {});
  for (const c of changes) p[c.roleId] = { name: c.name, text: c.text, at: Date.now() };
  store.set('hub.discordPending', p);
}
// Notion row for a name in a table (case and dashes don't matter).
const rowFor = (t, name) => body(t).find(x => x.cells[0].toLowerCase().replace(/-/g, ' ') === String(name).toLowerCase().replace(/-/g, ' '));

async function edit(section, data) {
  const o = { ...(cfg().overrides || {}) }, notes = [], discord = [];
  const live = !!config.secret('notion') && nodes.length > 0;
  if (config.secret('notion') && !nodes.length) await tick(true);
  const r = refs(), canNotion = !!config.secret('notion') && nodes.length > 0;
  const write = async (what, fn) => { if (!canNotion) return; try { await fn(); } catch (e) { notes.push(`Notion (${what}): ${e.message}`); } };

  if (section === 'basics') {
    o.facts = data.facts.filter(([k, v]) => k.trim() || v.trim());
    await write('basics', async () => {
      const rows = body(r.overview);
      for (let i = 0; i < Math.max(rows.length, o.facts.length); i++) {
        if (rows[i] && o.facts[i]) { if (!same(rows[i].cells[0], o.facts[i][0]) || !same(rows[i].cells[1], o.facts[i][1])) await notion.setRow(rows[i], o.facts[i]); }
        else if (o.facts[i]) await notion.addRow(r.overview.id, o.facts[i]);
        else await notion.removeBlock(rows[i].id);
      }
    });
  }
  if (section === 'newpeople') {
    Object.assign(o, { greeting: data.greeting, leave: data.leave, onboarding: data.onboarding });
    await write('greetings', async () => {
      for (const [ev, text] of [['join', data.greeting], ['leave', data.leave]]) { const row = rowFor(r.greetings, ev); if (row && !same(row.cells[1], text)) await notion.setRow(row, [row.cells[0], text]); }
    });
  }
  if (section === 'ranks') {
    o.ranks = Object.fromEntries(data.ranks.map(x => [x.id, { what: x.what, how: x.how }]));
    await write('gem ranks', async () => {
      for (const x of data.ranks) { const row = rowFor(r.ranks, x.id); if (row && !same(row.cells[1], x.what)) await notion.setRow(row, [row.cells[0], x.what]); }
    });
    discord.push(...data.ranks.filter(x => !same(x.what, x.was)).map(x => ({ roleId: roleId(x.id), name: x.name, text: x.what })));
  }
  if (section === 'promotions') {
    Object.assign(o, { promoRule: data.rule, promoSteps: data.steps.filter(s => s.trim()) });
    await write('promotions', async () => { if (r.promo && !same(view.clan?.promo, data.rule)) await notion.setText(r.promo, data.rule, { keepPrefix: true }); });
  }
  if (section === 'specialty') {
    o.specialty = Object.fromEntries(data.specialty.map(x => [x.name, x.how]));
    await write('specialty ranks', async () => {
      for (const x of data.specialty) { const row = rowFor(r.specialty, x.name); if (row && !same(row.cells[1], x.how)) await notion.setRow(row, [row.cells[0], x.how]); }
    });
    discord.push(...data.specialty.filter(x => !same(x.how, x.was)).map(x => ({ roleId: roleId(x.name), name: x.name, text: x.how })));
  }
  if (section === 'chain') {
    o.chain = Object.fromEntries(data.chain.map(x => [x.name, { purpose: x.purpose, heldBy: x.heldBy }]));
    await write('chain of command', async () => {
      for (const x of data.chain) { const row = rowFor(r.staff, x.name); if (row && (!same(row.cells[1], x.purpose) || !same(row.cells[2], x.heldBy))) await notion.setRow(row, [row.cells[0], x.purpose, x.heldBy]); }
    });
    discord.push(...data.chain.filter(x => !same(x.purpose, x.was)).map(x => ({ roleId: roleId(x.name), name: x.name, text: x.purpose })));
  }
  config.save({ clan: { overrides: o } });
  queueDiscord(discord.filter(d => d.roleId));
  if (canNotion) await tick(true); else push({});
  return { ok: !notes.length, notion: canNotion ? (notes.length ? 'partly' : 'saved') : (config.secret('notion') ? 'offline' : 'nokey'), notes, discord: discord.length, wasLive: live };
}

// ---------- Discord (Ranking System embed) ----------
const hook = () => {
  const u = config.secret('butlerWebhook').trim();
  if (!u) throw new Error('Add the burrow butler webhook URL in Settings first.');
  if (!/^https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(u)) throw new Error('That webhook URL doesn\'t look right. It should start with https://discord.com/api/webhooks/.');
  return u;
};
async function dfetch(url, opts = {}) {
  const res = await fetch(url, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) }, signal: AbortSignal.timeout(12000) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(res.status === 404 ? 'Discord can\'t find that message with this webhook. Is it the burrow butler webhook for #get-roles?' : res.status === 401 ? 'Discord says the webhook token is wrong.' : `Discord error ${res.status}`);
  return data;
}
// Rewrites only the lines that mention a changed role, keeping the emoji, spacing and separator style.
function patchLines(desc, pending) {
  return desc.split('\n').map(line => {
    for (const [rid, p] of Object.entries(pending)) {
      const tag = `<@&${rid}>`, i = line.indexOf(tag); if (i < 0) continue;
      const head = line.slice(0, i + tag.length), m = line.slice(head.length).match(/^(\s*-\s*|\s+)?(.*?)(\s*)$/);
      let t = String(p.text || '').trim(); if (/\.$/.test(m[2]) && t && !/[.!?)]$/.test(t)) t += '.';
      return t ? head + (m[1] || ' - ') + t + m[3] : head;
    }
    return line;
  }).join('\n');
}
const cleanEmbed = (e) => { const k = ['title', 'description', 'url', 'color', 'fields', 'timestamp']; const o = {}; for (const x of k) if (e[x] != null) o[x] = e[x];
  for (const x of ['image', 'thumbnail']) if (e[x]?.url) o[x] = { url: e[x].url };
  if (e.footer?.text) o.footer = { text: e.footer.text, ...(e.footer.icon_url ? { icon_url: e.footer.icon_url } : {}) };
  if (e.author?.name) o.author = { name: e.author.name, ...(e.author.url ? { url: e.author.url } : {}), ...(e.author.icon_url ? { icon_url: e.author.icon_url } : {}) };
  return o; };
async function current() {
  const id = POSTS().ranking;
  if (config.secret('butlerWebhook')) {
    const msg = await dfetch(`${hook()}/messages/${id}`);
    if (!/Ranking/i.test(msg.embeds?.[0]?.title || '')) throw new Error(`Message ${id} isn't the Ranking System post, so Bidoof left it alone.`);
    return { source: 'discord', embeds: msg.embeds, content: msg.content };
  }
  const code = refs().code.ranking; if (!code) throw new Error('No webhook yet, and the Ranking System JSON isn\'t in Notion.');
  const j = JSON.parse(code.code); return { source: 'notion', embeds: j.embeds, content: j.content };
}
async function preview() {
  const pending = store.get('hub.discordPending', {});
  const cur = await current(), before = cur.embeds[0].description || '', after = patchLines(before, pending);
  const b = before.split('\n'), a = after.split('\n');
  return { ok: true, source: cur.source, title: cur.embeds[0].title, changed: a.map((l, i) => l !== b[i] ? { before: b[i], after: l } : null).filter(Boolean), canSend: !!config.secret('butlerWebhook') };
}
async function apply() {
  const pending = store.get('hub.discordPending', {});
  if (!Object.keys(pending).length) return { ok: true, msg: 'Discord already matches.' };
  const cur = await current(); if (cur.source !== 'discord') throw new Error('Add the burrow butler webhook URL in Settings first.');
  const desc = patchLines(cur.embeds[0].description || '', pending);
  await dfetch(`${hook()}/messages/${POSTS().ranking}`, { method: 'PATCH', body: JSON.stringify({ embeds: cur.embeds.map((e, i) => ({ ...cleanEmbed(e), ...(i === 0 ? { description: desc } : {}) })) }) });
  store.set('hub.discordPending', {}); store.log('clan.discord', { post: 'ranking', roles: Object.values(pending).map(p => p.name) });
  // Keep the Discohook library in Notion exact.
  let note = '';
  const code = refs().code.ranking;
  if (code && config.secret('notion')) {
    try { const j = JSON.parse(code.code); j.embeds[0].description = desc; await notion.setCode(code, JSON.stringify(j, null, 2)); }
    catch (e) { note = ` (Notion's copy of the JSON didn't update: ${e.message})`; }
  }
  push({});
  return { ok: true, msg: `Ranking System updated in #get-roles. Reactions kept.${note}` };
}
function discardPending() { store.set('hub.discordPending', {}); push({}); return { ok: true }; }

async function todo(id, done) {
  const t = (view.todos || []).find(x => x.id === id); if (!t) return { ok: false, msg: 'That to-do is gone. Refreshing.' };
  const name = done ? 'Done' : (t.status === 'Done' ? 'Not started' : t.status);
  await notion.setPageProps(id, { Status: { [t.statusType === 'select' ? 'select' : 'status']: { name } } });
  await tick(); return { ok: true };
}

module.exports = { start, tick, edit, preview, apply, discardPending, todo, view: () => view, _patchLines: patchLines, _derive: (ns) => { nodes = ns; return derive(); } };
