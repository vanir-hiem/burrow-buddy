// Keeps the Clan tab in step with the "Your Clan: Discord Hub" page in Notion, and carries edits made in the app
// back to Notion (always) and to Discord (when you press "Update Discord").
// - To-dos database: checked every 30 s. Hub page: checked every 60 s and re-read when Notion says it changed.
// - Discord: the Ranking System embed in #get-roles was sent by the burrow butler webhook, so the app edits it in
//   place with that webhook (encrypted 'butlerWebhook' secret). Reactions stay. Nothing posts on its own.
const config = require('../core/config');
const store = require('../core/store');
const notion = require('../core/notion');
const pause = (ms) => new Promise(r => setTimeout(r, ms));

let view = store.get('hub.cache', null) || { ok: false, clan: null, todos: [], error: null };
let nodes = [], edited = null, lastFull = 0, onView = () => {}, timer = null, n = 0, running = null;
let writes = 0, seen = 0; // nodes are older than our own last write while these differ
const cfg = () => config.get().clan || {};
const ids = () => ({ hubPage: '', todosDb: '', ...(cfg().notion || {}) });
const POSTS = () => ({ ranking: '', getRoles: '', ...(cfg().posts || {}) });

// Built-in copy of the hub's role ID table, used until Notion has been read.
const ROLE_IDS = { 'burrow master': '', moderator: '', 'community mod': '', 'burrow bots': '',
  opal: '', jade: '', 'red topaz': '', sapphire: '', emerald: '',
  ruby: '', diamond: '', dragonstone: '', onyx: '', zenyte: '',
  'dragon rank clogger': '', zukker: '', 'botw champion': '', 'sotw champion': '' };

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
    rules: r.rules.map(x => x.text), ruleIds: r.rules.map(x => x.id),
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
  view = { ...view, ...patch, overrides: cfg().overrides || {}, pending: store.get('hub.discordPending', {}), rulesPending: store.get('hub.rulesPending', []), rulesPosts: cfg().posts?.rules || null, hasRulesHook: !!config.secret('rulesWebhook'), hasKey: !!config.secret('notion'), hasWebhook: !!config.secret('butlerWebhook') };
  store.set('hub.cache', { ...view, error: null });
  onView(view);
}
// A forced reading waits for one that already runs: that one may have begun before the last write.
async function tick(force = false) {
  if (running) { if (!force) return; await running; return tick(true); }
  running = read(force); try { await running; } finally { running = null; }
}
async function read(force) {
  try {
    if (!config.secret('notion')) { push({ ok: false, error: 'nokey' }); return; }
    const todos = (await notion.queryDb(ids().todosDb)).map(todoOf)
      .sort((a, b) => (a.status === 'Done') - (b.status === 'Done') || String(b.date || b.edited).localeCompare(String(a.date || a.edited)));
    let clan = view.clan;
    if (force || n++ % 2 === 0) {
      const e = await notion.pageEdited(ids().hubPage);
      if (force || e !== edited || !nodes.length || Date.now() - lastFull > 10 * 60000) {
        const w = writes; nodes = await notion.readPage(ids().hubPage); seen = w; edited = e; lastFull = Date.now(); clan = derive();
      }
    }
    push({ ok: true, error: null, at: Date.now(), clan, todos });
  } catch (e) { push({ ok: !!view.clan, error: e.message }); }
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
  const o = { ...(cfg().overrides || {}) }, notes = [], discord = []; let rulesQueued = 0;
  const live = !!config.secret('notion') && nodes.length > 0;
  if (config.secret('notion') && (!nodes.length || seen !== writes)) await tick(true);
  const r = refs(), canNotion = !!config.secret('notion') && nodes.length > 0 && seen === writes;
  const write = async (what, fn) => { if (!canNotion) return; writes++; try { await fn(); } catch (e) { notes.push(`Notion (${what}): ${e.message}`); } writes++; };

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
  let rows = null; // rules only
  if (section === 'rules') {
    if (!canNotion && config.secret('notion')) return { ok: false, msg: 'Notion could not be reached, so the rules are as they were. Press Save to try again.' };
    rows = data.rules.map(x => ({ id: x.id || '', was: String(x.was || '').trim(), text: x.text.trim(), off: !!x.off, saved: !canNotion, wrote: !canNotion }));
    await write('rules', () => saveRules(rows, r.rules, notes));
    o.rules = rows.map(x => (x.saved ? x.text : x.was)).filter(Boolean);
    // Every change waits, in order. One that was in Notion already may be waiting: then it is the newest of that rule.
    const pending = store.get('hub.rulesPending', []), waits = (x) => { const p = pending.findLast(p => p.id === x.id); return p?.was === x.was && p.text === x.text; };
    const changes = rows.filter(x => x.saved && x.was !== x.text && (x.wrote || !waits(x))).map(({ id, was, text }) => ({ id, was, text })).sort((a, b) => !a.text - !b.text); // what goes comes last, as in Notion: a new rule needs one to stand after
    if (changes.length) { store.set('hub.rulesPending', [...pending, ...changes]); rulesQueued = changes.length; }
  }
  config.save({ clan: { overrides: o } });
  queueDiscord(discord.filter(d => d.roleId));
  if (canNotion) await tick(true); else push({});
  return { ok: !notes.length, notion: canNotion ? (notes.length ? 'partly' : 'saved') : (config.secret('notion') ? 'offline' : 'nokey'), notes, discord: discord.length, rules: rulesQueued, rows: rows?.map(x => x.saved), ids: rows?.map(x => (x.saved && !x.text && (x.was || x.off) ? '' : x.id)), wasLive: live };
}
// A row knows its block in Notion by id; its old words only tell whether somebody changed it there meanwhile. Without an id it is new, or the form
// is from before the first reading and goes by its words. What is already as asked counts as saved, so a save whose answer got lost can be sent
// again. It stops at the first failure.
async function saveRules(rows, items, notes) {
  const free = items.filter(n => !rows.some(x => x.id === n.id)), take = (t) => { const i = t ? free.findIndex(n => same(n.text, t)) : -1; return i < 0 ? null : free.splice(i, 1)[0]; };
  const said = (x) => (x.text ? `"${x.text}"` : x.was ? `without "${x.was}"` : 'without the empty rule'), gone = []; let last = items[items.length - 1]?.id, why = '';
  const go = async (x, fn) => { if (why) return; try { await fn(); x.saved = x.wrote = true; } catch (e) { why = e.message; } };
  for (const x of rows) x.node = items.find(n => n.id === x.id) || (!x.id && take(x.was));
  for (const x of rows) {
    const remove = x.off || !x.text, now = x.node && x.node.text.trim();
    if (!x.node && (x.id === 'new' || (!x.id && (!x.was || !items.length)))) { // to be added
      x.node = take(x.text); if (remove || x.node) { x.saved = true; x.id = x.node?.id || ''; continue; } x.id = 'new';
      await go(x, async () => { const res = await notion.appendAfter(ids().hubPage, last, { type: 'numbered_list_item', numbered_list_item: { rich_text: notion.rich(x.text) } }); last = res?.results?.[0]?.id || last; x.id = res?.results?.[0]?.id || ''; });
    } else if ((x.was === x.text && !x.off) || (x.node ? now === x.text && !x.off : x.id && remove)) x.saved = true; // nothing to do, or done already
    else if (!x.node || now !== x.was) gone.push(x);
    else if (!remove) await go(x, () => notion.setText(x.node, x.text));
    else x.cut = true;
  }
  for (const x of rows) if (x.cut) await go(x, () => notion.removeBlock(x.node.id)); // last, because a new rule is put after one of these
  if (gone.length) notes.push(`These were changed or removed in Notion meanwhile, so they were left alone: ${gone.map(x => `"${x.was}"`).join(', ')}. Close this window and open it again to see the list as it is now.`);
  if (why) { const did = rows.filter(x => x.saved && x.was !== x.text), not = rows.filter(x => !x.saved && !gone.includes(x)); notes.push(`Saved: ${did.map(said).join(', ') || 'nothing'}. Not saved yet: ${not.map(said).join(', ')}. ${why} Press Save to try the rest again.`); }
}

// ---------- Discord (Ranking System embed) ----------
const WEBHOOK_RE = /^https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/;
const hookOf = (name, label) => {
  const u = config.secret(name).trim();
  if (!u) throw new Error(`Add the ${label} webhook URL in Settings first.`);
  if (!WEBHOOK_RE.test(u)) throw new Error('That webhook URL doesn\'t look right. It should start with https://discord.com/api/webhooks/.');
  return u;
};
const hook = () => hookOf('butlerWebhook', 'burrow butler');
async function dfetch(url, opts = {}) {
  const res = await fetch(url, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) }, signal: AbortSignal.timeout(12000) });
  const data = await res.json().catch(() => null);
  if (res.status === 429 && !opts._retried) { await pause(1000 * ((data?.retry_after) || 1)); return dfetch(url, { ...opts, _retried: true }); }
  if (!res.ok) throw new Error(res.status === 404 ? 'Discord can\'t find that message with this webhook. Is it the right webhook for that channel?' : res.status === 401 ? 'Discord says the webhook token is wrong.' : `Discord error ${res.status}`);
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
    if (!/Ranking/i.test(msg.embeds?.[0]?.title || '')) throw new Error(`Message ${id} isn't the Ranking System post, so it was left alone.`);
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
  store.set('hub.discordPending', {}); store.log('clan.discord', { post: 'ranking', roles: Object.values(pending).map(p => p.name) }); require('../core/adoption').count('discord_edit');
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


// ---------- Rules (#rules-and-access) ----------
// The 7 rules messages were posted by X personally, and nobody (bot or webhook) can edit another person's
// message. So once, on X's button press, the app reposts them exactly (text, code blocks, images) through a
// webhook for #rules-and-access. From then on rule edits update that post in place. It never deletes:
// X removes the old messages and moves the Carl-bot homies reaction role to the new access message.
const RULES_CH = () => cfg().rulesChannel || '';
const GUILD = () => config.get().discord?.guildId || '';
const rulesHook = () => hookOf('rulesWebhook', '#rules-and-access');
const rulesPosts = () => cfg().posts?.rules || null;
const dc = () => require('./discord');
const brief = (m) => ({ id: m.id, at: m.at, author: m.author, content: m.content, images: m.attachments.map(a => a.name), embeds: m.embeds.map(cleanEmbed), reactions: m.reactions });
async function originals() {
  const msgs = await dc().readChannel(RULES_CH(), 50);
  return msgs.filter(m => !m.bot && !m.webhookId);
}
// A webhook only ever posts in its own channel, so check that before anything is sent.
async function hookChannel() {
  if (!config.secret('rulesWebhook')) return { ok: false, msg: 'No #rules-and-access webhook in Settings yet.' };
  const w = await dfetch(rulesHook());
  if (w?.channel_id !== RULES_CH()) return { ok: false, msg: `That webhook ("${w?.name || 'webhook'}") posts in a different channel, not #rules-and-access. In Server Settings → Integrations → Webhooks, open it and set its channel to #rules-and-access (the URL stays the same), or make a new one and paste its URL in Settings.` };
  return { ok: true, name: w.name };
}
async function rulesScan() {
  const posts = rulesPosts();
  if (posts?.state === 'done') return { ok: true, done: true, posts, hasHook: !!config.secret('rulesWebhook') };
  const done = posts?.state === 'partial' ? posts.items : [], list = (await originals()).filter(m => !done.some(x => x.from === m.id));
  let hook = { ok: false, msg: 'No #rules-and-access webhook in Settings yet.' };
  try { hook = await hookChannel(); } catch (e) { hook = { ok: false, msg: e.message }; }
  return { ok: true, done: false, partial: done.length, messages: list.map(brief), hasHook: hook.ok, hookMsg: hook.ok ? '' : hook.msg };
}
// Forget a repost (for example one that went to the wrong channel) so it can be done again. Deletes nothing.
function rulesReset() {
  const p = rulesPosts();
  config.save({ clan: { posts: { rules: { state: 'none', items: [], main: null, access: null, finished: false, previous: p?.items?.map(x => x.id) || [] } } } });
  push({}); return { ok: true, previous: p?.items?.length || 0 };
}
async function dpost(url, form) {
  for (let i = 0; i < 3; i++) {
    const res = await fetch(url, { method: 'POST', body: form, signal: AbortSignal.timeout(30000) });
    const data = await res.json().catch(() => null);
    if (res.status === 429) { await pause(1000 * (data?.retry_after || 1)); continue; }
    if (!res.ok) throw new Error(res.status === 401 || res.status === 404 ? 'Discord says that webhook doesn\'t exist. Copy its URL again from Server Settings → Integrations → Webhooks.' : `Discord error ${res.status}: ${data?.message || ''}`);
    return data;
  }
  throw new Error('Discord kept saying "slow down". Try again in a minute; it carries on where it stopped.');
}
async function rulesRepost() {
  let posts = rulesPosts();
  if (posts?.state === 'done') return { ok: false, msg: 'The rules were already reposted.' };
  const url = rulesHook(), check = await hookChannel();
  if (!check.ok) return { ok: false, msg: check.msg };
  const list = await originals();
  if (!list.length) return { ok: false, msg: 'No rules messages from you found in #rules-and-access.' };
  posts = posts?.state === 'partial' ? posts : { state: 'partial', items: [], at: Date.now() };
  for (const m of list) {
    if (posts.items.some(x => x.from === m.id)) continue; // already posted on an earlier try
    const form = new FormData(), payload = { content: m.content || undefined, allowed_mentions: { parse: [] } };
    if (m.embeds.length) payload.embeds = m.embeds.map(cleanEmbed);
    payload.attachments = [];
    for (const [i, a] of m.attachments.entries()) {
      const r = await fetch(a.url, { signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`Couldn't download ${a.name} from Discord (${r.status}).`);
      form.append(`files[${i}]`, new Blob([await r.arrayBuffer()], { type: a.type || 'application/octet-stream' }), a.name);
      payload.attachments.push({ id: i, filename: a.name });
    }
    form.append('payload_json', JSON.stringify(payload));
    const sent = await dpost(`${url}?wait=true`, form);
    posts.items.push({ from: m.id, id: sent.id, content: m.content });
    config.save({ clan: { posts: { rules: posts } } });
    await pause(800);
  }
  const score = (t) => (t.match(/^\s*\d+[.)]/gm) || []).length;
  const main = posts.items.reduce((best, x) => score(x.content) > score(best?.content || '') ? x : best, null);
  const access = posts.items.find(x => /homies/i.test(x.content || ''));
  posts = { ...posts, state: 'done', main: main?.id || null, access: access?.id || null, doneAt: Date.now() };
  config.save({ clan: { posts: { rules: posts } } });
  store.log('clan.rulesRepost', { count: posts.items.length });
  push({});
  return { ok: true, count: posts.items.length, access: posts.access, main: posts.main, old: posts.items.map(x => x.from),
    accessLink: posts.access ? `https://discord.com/channels/${GUILD()}/${RULES_CH()}/${posts.access}` : null };
}
// Line edits on the rules message: change, remove or add a numbered rule, keeping the "1. " style.
function patchRules(content, changes) {
  let lines = String(content).split('\n').map(t => ({ t })); const missing = [], num = /^(\s*)(\d+)([.)]\s*)/;
  const key = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 40);
  for (const c of changes) {
    const text = String(c.text || '').trim(), was = String(c.was || '').trim();
    if (was) {
      // a line that was changed before belongs to that rule (c.id), so two rules can swap words
      const free = lines.filter(l => !l.id || !c.id), l = (c.id && lines.find(x => x.id === c.id)) || free.find(x => x.t.replace(num, '').trim() === was) || free.find(x => key(was) && key(x.t).includes(key(was)));
      if (!l) missing.push(c.was); else if (text) { l.t = (l.t.match(num)?.[0] || '') + text; l.id = c.id; } else lines = lines.filter(x => x !== l);
    } else if (text) { const last = lines.findLastIndex(l => num.test(l.t)), m = last >= 0 ? lines[last].t.match(num) : null; lines.splice(last + 1, 0, { t: (m ? `${m[1]}0${m[3]}` : '') + text, id: c.id }); }
  }
  let n = 0; const out = lines.map(({ t }) => { const m = t.match(num); return m ? `${m[1]}${++n}${m[3]}${t.slice(m[0].length)}` : t; });
  return { content: out.join('\n'), missing };
}
async function rulesPreview() {
  const p = rulesPosts(), pending = store.get('hub.rulesPending', []);
  if (p?.state !== 'done' || !p.main) return { ok: false, msg: 'Repost the rules through Burrow Buddy first.' };
  const msg = await dfetch(`${rulesHook()}/messages/${p.main}`);
  const out = patchRules(msg.content, pending), b = msg.content.split('\n'), a = out.content.split('\n');
  // Line diff (longest common subsequence) so an added rule shows as one added line.
  const L = Array.from({ length: b.length + 1 }, () => new Array(a.length + 1).fill(0));
  for (let i = b.length - 1; i >= 0; i--) for (let j = a.length - 1; j >= 0; j--) L[i][j] = b[i] === a[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const changed = []; let i = 0, j = 0;
  while (i < b.length || j < a.length) {
    if (i < b.length && j < a.length && b[i] === a[j]) { i++; j++; }
    else if (j < a.length && (i >= b.length || L[i][j + 1] >= L[i + 1][j])) changed.push({ before: '', after: a[j++] });
    else changed.push({ before: b[i++], after: '' });
  }
  return { ok: true, changed, missing: out.missing };
}
async function rulesApply() {
  const p = rulesPosts(), pending = store.get('hub.rulesPending', []);
  if (!pending.length) return { ok: true, msg: 'Discord already matches.' };
  if (p?.state !== 'done' || !p.main) return { ok: false, msg: 'Repost the rules through Burrow Buddy first.' };
  const url = rulesHook(), msg = await dfetch(`${url}/messages/${p.main}`), out = patchRules(msg.content, pending);
  if (out.content.length > 2000) return { ok: false, msg: 'The rules would be over Discord\'s 2,000 character limit. Shorten one and try again.' };
  await dfetch(`${url}/messages/${p.main}`, { method: 'PATCH', body: JSON.stringify({ content: out.content, allowed_mentions: { parse: [] } }) });
  store.set('hub.rulesPending', []); store.log('clan.discord', { post: 'rules', changes: pending.length }); require('../core/adoption').count('discord_edit'); push({});
  return { ok: true, msg: `Rules updated in #rules-and-access.${out.missing.length ? ` Couldn't find ${out.missing.length} old rule(s) in the post, so those weren't changed.` : ''}` };
}
function rulesFinished() { const p = rulesPosts(); if (p) config.save({ clan: { posts: { rules: { ...p, finished: true } } } }); push({}); return { ok: true }; }
function rulesDiscard() { store.set('hub.rulesPending', []); push({}); return { ok: true }; }

async function todo(id, done) {
  const t = (view.todos || []).find(x => x.id === id); if (!t) return { ok: false, msg: 'That to-do is gone. Refreshing.' };
  const name = done ? 'Done' : (t.status === 'Done' ? 'Not started' : t.status);
  await notion.setPageProps(id, { Status: { [t.statusType === 'select' ? 'select' : 'status']: { name } } });
  await tick(); return { ok: true };
}

// The BOTW/SOTW line in the hub ("Run next week" step 4). Keeps its bold label.
async function setCurrentWeek(line) {
  if (!config.secret('notion')) throw new Error('No Notion key in Settings.');
  if (!nodes?.length) await tick(true);
  const n = refs().botw; if (!n) throw new Error('Couldn\'t find the BOTW line in your Notion hub.');
  await notion.setText(n, line, { keepPrefix: true }); tick(true).catch(() => {});
  return 'Notion hub updated';
}
// Quick mod log: a row in the hub's log database (the same one the to-dos live in).
async function logMod({ type = 'Mod action', who = '', area = [], note = '', title = '' } = {}) {
  if (!config.secret('notion')) return { ok: false, msg: 'Add the Notion key in Settings first.' };
  try {
    const db = await notion.call(`/databases/${ids().todosDb}`); const P = db.properties || {};
    const byType = (t) => Object.entries(P).find(([, v]) => v.type === t)?.[0];
    const named = (re, t) => Object.entries(P).find(([k, v]) => re.test(k) && (!t || v.type === t))?.[0];
    const props = {}; const tKey = byType('title');
    const name = (title || [type === 'Mod action' && who ? who : '', note].filter(Boolean).join(': ') || type).slice(0, 200);
    props[tKey] = { title: [{ text: { content: name } }] };
    const typeKey = named(/^type$/i); if (typeKey) props[typeKey] = P[typeKey].type === 'multi_select' ? { multi_select: [{ name: type }] } : { select: { name: type } };
    const areaKey = named(/^area$/i); const areas = (Array.isArray(area) ? area : [area]).filter(Boolean);
    if (areaKey && areas.length) props[areaKey] = P[areaKey].type === 'select' ? { select: { name: areas[0] } } : { multi_select: areas.map(a => ({ name: a })) };
    const whoKey = named(/^(who|member|person|people|involved)/i, 'rich_text'); if (whoKey && who) props[whoKey] = { rich_text: [{ text: { content: who.slice(0, 200) } }] };
    const notesKey = named(/^notes?$/i, 'rich_text'); if (notesKey && note) props[notesKey] = { rich_text: [{ text: { content: (whoKey || !who ? note : `${who}: ${note}`).slice(0, 1900) } }] };
    const dateKey = named(/^date$/i, 'date'); if (dateKey) props[dateKey] = { date: { start: new Date().toISOString().slice(0, 10) } };
    const st = named(/^status$/i); if (st && type === 'Mod action') props[st] = { [P[st].type === 'select' ? 'select' : 'status']: { name: 'Done' } };
    const page = await notion.call('/pages', { method: 'POST', body: { parent: { database_id: ids().todosDb }, properties: props } });
    tick(true).catch(() => {});
    return { ok: true, msg: 'Logged in Notion.', url: page?.url };
  } catch (e) { return { ok: false, msg: e.message }; }
}
module.exports = { setCurrentWeek, logMod, start, tick, edit, preview, apply, discardPending, todo, rulesScan, rulesRepost, rulesPreview, rulesApply, rulesDiscard, rulesFinished, rulesReset, _patchRules: patchRules, view: () => view, _patchLines: patchLines, _derive: (ns) => { nodes = ns; return derive(); } };
