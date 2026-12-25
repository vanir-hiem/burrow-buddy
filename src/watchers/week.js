// "Run next week": BOTW + SOTW in one go. Nothing here runs on a timer. Every step happens only when X
// presses Go after seeing the preview, and each step is remembered so pressing Go again only retries what failed.
//   1. Wise Old Man competitions in the clan group (needs the group verification code)
//   2. Announcements in #pvm and #skilling through their own webhooks, banner attached
//   3. Discord Scheduled Events (only if the bot was given Create Events; otherwise a copy helper)
//   4. The BOTW/SOTW line in the Notion hub
// Afterwards "Post winners" announces the top 3 in the same channels.
const fs = require('fs');
const path = require('path');
const config = require('../core/config');
const store = require('../core/store');
const wom = require('./wom');
const { winners: winnersText } = require('../core/clanwords');

const WOM = 'https://api.wiseoldman.net/v2';
const GUILD = '';
const ASSETS = path.join(__dirname, '..', 'assets', 'clan', 'banners');
const BUILT_IN = { botw: path.join(ASSETS, 'heading-1.png'), sotw: path.join(ASSETS, 'heading-4.png') };

// Sunday 8 PM (this PC's clock, which is Central) to the Sunday after.
function defaultTimes(now = new Date()) {
  const s = new Date(now); s.setHours(20, 0, 0, 0);
  const add = (7 - s.getDay()) % 7; s.setDate(s.getDate() + add); if (s <= now) s.setDate(s.getDate() + 7);
  const e = new Date(s); e.setDate(e.getDate() + 7);
  return { start: s.getTime(), end: e.getTime() };
}
const day = (t) => new Date(t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
function counts() { return store.get('week.n', { botw: null, sotw: null }); }
// The last run, while a competition of it exists that is not fully announced: it goes on as it was, until its week is over or X picks another boss or skill.
function unfinished(arg) {
  const last = store.get('week.last', null), prog = store.get('week.progress', {})[last?.key];
  if (!(prog?.wom?.botw || prog?.wom?.sotw) || (prog.wom.ok && prog.post?.ok) || last.end <= Date.now()) return null;
  return arg.picked && (arg.boss?.metric !== last.botw.metric || arg.skill?.metric !== last.sotw.metric) ? null : last;
}
function plan(arg = {}) {
  const on = unfinished(arg), t = on || defaultTimes(); const start = +arg.start || t.start, end = +arg.end || t.end;
  const boss = on?.botw || arg.boss || {}, skill = on?.sotw || arg.skill || {}, key = `${new Date(start).toISOString().slice(0, 10)}|${boss.metric}|${skill.metric}`;
  const last = store.get('week.last', null), own = last?.key === key ? last : null, n = counts(); // pressed again, a run keeps its numbers: the count went up with it
  return {
    key, start, end,
    botw: { kind: 'BOTW', name: boss.name, metric: boss.metric, n: +arg.botwN || own?.botw.n || (n.botw != null ? n.botw + 1 : null), title: `Boss of the Week: ${boss.name}`, hook: 'pvmWebhook', channel: '#pvm' },
    sotw: { kind: 'SOTW', name: skill.name, metric: skill.metric, n: +arg.sotwN || own?.sotw.n || (n.sotw != null ? n.sotw + 1 : null), title: `Skill of the Week: ${skill.name}`, hook: 'skillingWebhook', channel: '#skilling' }
  };
}
function bannerFile(kind) { const f = config.get().clan.banners?.[kind]; return f && fs.existsSync(f) ? f : BUILT_IN[kind]; }
function message(p, ev, compId) {
  const json = JSON.parse(wom.draft({ kind: ev.kind, n: ev.n ?? '?', target: ev.name, start: day(p.start), end: day(p.end), compId: compId || '(link once the competition exists)' }));
  if (ev.n == null) json.embeds[0].title = json.embeds[0].title.replace(' #? - ', ': ');
  json.embeds[0].image = { url: `attachment://${ev.kind.toLowerCase()}${path.extname(bannerFile(ev.kind.toLowerCase()))}` };
  json.allowed_mentions = { parse: ['everyone'] }; return json;
}
function preview(arg) {
  const p = plan(arg); const prog = store.get('week.progress', {})[p.key] || {};
  const has = (k) => !!config.secret(k);
  return {
    ok: !!(p.botw.metric && p.sotw.metric), plan: p, done: prog,
    steps: [
      { id: 'wom', label: 'Create both Wise Old Man competitions in your group', ready: has('womCode'), need: 'the WOM group verification code' },
      { id: 'post', label: 'Post the announcements in #pvm and #skilling with the banners', ready: has('pvmWebhook') && has('skillingWebhook'), need: 'the #pvm and #skilling webhooks' },
      { id: 'events', label: 'Create the Discord Scheduled Events', ready: has('discord'), need: 'the bot token (and its Create Events permission)' },
      { id: 'notion', label: 'Update the BOTW/SOTW line in your Notion hub', ready: has('notion'), need: 'the Notion key' }
    ],
    messages: { botw: message(p, p.botw, prog.wom?.botw), sotw: message(p, p.sotw, prog.wom?.sotw) }
  };
}
async function req(url, opts = {}) {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(20000) }); const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
  if (!r.ok) { const e = new Error(json?.message || `${r.status}`); e.status = r.status; throw e; } return json;
}
const hookBody = (json) => ({ allowed_mentions: { parse: [] }, ...json }); // only the announcements ask for a ping
async function postHook(hookName, json, file) {
  const url = config.secret(hookName); const form = new FormData();
  form.append('payload_json', JSON.stringify(hookBody(json)));
  if (file) form.append('files[0]', new Blob([fs.readFileSync(file)]), path.basename(json.embeds?.[0]?.image?.url?.replace('attachment://', '') || path.basename(file)));
  return req(url + (url.includes('?') ? '&' : '?') + 'wait=true', { method: 'POST', body: form });
}
async function run(arg) {
  const pv = preview(arg); if (!pv.ok) return { ok: false, msg: 'Pick a boss and a skill first.' };
  const p = pv.plan; const all = store.get('week.progress', {}); const prog = all[p.key] || {}; const out = [];
  const save = () => { all[p.key] = prog; store.set('week.progress', all); };
  const step = async (id, fn) => {
    if (prog[id]?.ok) { out.push({ id, ok: true, msg: 'Already done', skipped: true }); return; }
    try { const msg = await fn(); prog[id] = { ...(prog[id] || {}), ok: true, at: Date.now() }; out.push({ id, ok: true, msg }); }
    catch (e) { prog[id] = { ...(prog[id] || {}), ok: false, err: e.message }; try { require('../core/errlog').record(`Run next week: ${id}`, e); } catch {} out.push({ id, ok: false, msg: e.message, help: e.help }); }
    save();
  };
  store.set('week.last', { key: p.key, start: p.start, end: p.end, botw: p.botw, sotw: p.sotw }); // before anything goes out, so a run cut short is known too
  await step('wom', async () => {
    const code = config.secret('womCode'); if (!code) throw new Error('Paste the WOM group verification code in Settings first.');
    const groupId = config.get().wom.groupId; prog.wom = prog.wom || {};
    for (const ev of [p.botw, p.sotw]) {
      const k = ev.kind.toLowerCase(); if (prog.wom[k]) continue;
      const r = await req(`${WOM}/competitions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: ev.n ? `${ev.title} #${ev.n}` : ev.title, metric: ev.metric, startsAt: new Date(p.start).toISOString(), endsAt: new Date(p.end).toISOString(), groupId, groupVerificationCode: code }) })
        .catch(e => { throw new Error(e.status === 400 && /code/i.test(e.message) ? 'Wise Old Man says the verification code is wrong.' : `Wise Old Man: ${e.message}`); });
      prog.wom[k] = r?.competition?.id || r?.id; save();
    }
    return `Competitions ${prog.wom.botw} and ${prog.wom.sotw}`;
  });
  const comp = (k) => { if (!prog.wom?.[k]) throw new Error('Waiting for the Wise Old Man competition.'); return prog.wom[k]; }; // what goes out links to it, and it goes out once
  await step('post', async () => {
    prog.post = prog.post || {};
    for (const ev of [p.botw, p.sotw]) {
      const k = ev.kind.toLowerCase(); if (prog.post[k]) continue;
      if (!config.secret(ev.hook)) throw new Error(`Paste the ${ev.channel} webhook in Settings first.`);
      const r = await postHook(ev.hook, message(p, ev, comp(k)), bannerFile(k)).catch(e => { throw new Error(`${ev.channel}: Discord said ${e.message}`); });
      prog.post[k] = r?.id || true; save();
    }
    return 'Posted in #pvm and #skilling';
  });
  await step('events', async () => {
    const token = config.secret('discord'); if (!token) throw new Error('No bot token in Settings.');
    prog.events = prog.events || {};
    for (const ev of [p.botw, p.sotw]) {
      const k = ev.kind.toLowerCase(); if (prog.events[k]) continue; const id = comp(k);
      const r = await req(`https://discord.com/api/v10/guilds/${GUILD}/scheduled-events`, { method: 'POST', headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: ev.n ? `${ev.title} #${ev.n}` : ev.title, privacy_level: 2, entity_type: 3, scheduled_start_time: new Date(p.start).toISOString(), scheduled_end_time: new Date(p.end).toISOString(),
          entity_metadata: { location: `https://wiseoldman.net/competitions/${id}` }, description: `${ev.kind}: ${ev.name}. Tracked on Wise Old Man. Good luck Burrow!` }) })
        .catch(e => { const x = new Error(e.status === 403 ? 'The bot isn\'t allowed to create events yet.' : `Discord said ${e.message}`); if (e.status === 403) x.help = 'Server Settings → Roles → the app bot\'s role → turn on Create Events. Or make them by hand: Events → Create Event, with the times shown above.'; throw x; });
      prog.events[k] = r?.id; save();
    }
    return 'Both events are on the server';
  });
  await step('notion', async () => {
    const line = `BOTW: ${p.botw.name} · SOTW: ${p.sotw.name} (${day(p.start)} to ${day(p.end)}, 8 PM Central)`;
    return require('./hub').setCurrentWeek(line);
  });
  if (prog.wom?.botw && prog.wom?.sotw && !prog.counted) {
    const n = counts(); store.set('week.n', { botw: p.botw.n ?? n.botw, sotw: p.sotw.n ?? n.sotw }); prog.counted = true; save();
    require('./clan').usedPick(p.botw.metric); require('./clan').usedPick(p.sotw.metric);
  }
  return { ok: out.every(s => s.ok), steps: out, plan: p };
}
// Winners: the top 3 from WOM, posted in each channel when X presses the button.
async function postWinners(compId) {
  const c = (wom.view().competitions || []).find(x => String(x.id) === String(compId)); if (!c) return { ok: false, msg: 'Wise Old Man hasn\'t sent that competition yet. Try Refresh.' };
  if (!c.ended) return { ok: false, msg: 'That one is still running.' };
  if (!c.top[0]) return { ok: false, msg: 'Nobody gained anything, so there\'s no winner to post.' };
  const posted = store.get('week.winners', {}); if (posted[c.id]) return { ok: false, msg: 'Already posted.' };
  const hook = c.kind === 'BOTW' ? 'pvmWebhook' : 'skillingWebhook'; if (!config.secret(hook)) return { ok: false, msg: `Paste the ${c.kind === 'BOTW' ? '#pvm' : '#skilling'} webhook in Settings first.` };
  try { await postHook(hook, { content: winnersText(c) }); } catch (e) { return { ok: false, msg: `Discord said ${e.message}` }; }
  posted[c.id] = Date.now(); store.set('week.winners', posted);
  const crown = `/temprole add @${c.top[0].name} 7d ${c.kind} Champion`;
  return { ok: true, msg: `Posted. The crown command is copied: ${crown}`, crown };
}
function view() { return { last: store.get('week.last', null), winners: store.get('week.winners', {}), defaults: defaultTimes(), counts: counts() }; }
module.exports = { hookBody, preview, run, postWinners, winnersText, view, defaultTimes };
