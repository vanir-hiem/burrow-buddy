// "Run next week": BOTW + SOTW in one go. Nothing here runs on a timer. Every step happens only when X
// presses Go after seeing the preview, and each step is remembered so pressing Go again only retries what failed.
//   1. Wise Old Man competitions in the clan group (needs the group verification code)
//   2. Announcements in #pvm and #skilling through their own webhooks, banner attached
//   3. Discord Scheduled Events (only with a server id in GUILD, and if the bot was given Create Events; otherwise a copy helper)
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
const KINDS = ['botw', 'sotw'], made = (prog) => KINDS.filter((k) => prog?.wom?.[k] || prog?.maybe?.[`wom.${k}`]); // what is, or may be, on Wise Old Man
const worked = (prog) => steps().every((s) => !s.ready || prog[s.id]?.ok); // every step that is set up
// The last run goes on as it was: until its week is over while a competition or its post is missing, and until its week begins while another step that is set up
// has not worked. Unless X picks another boss or skill, or a week after it.
function unfinished(arg) {
  const last = store.get('week.last', null), prog = store.get('week.progress', {})[last?.key], now = Date.now(); if (!made(prog).length || last.end <= now || arg.start >= last.end) return null;
  if (prog.wom?.ok && prog.post?.ok && (last.start <= now || worked(prog))) return null;
  return arg.picked && (arg.boss?.metric !== last.botw.metric || arg.skill?.metric !== last.sotw.metric) ? null : last;
}
// Another run that already made competitions in the same days, in words. Going on with a run that made its own asks nothing.
function already(p) {
  const all = store.get('week.progress', {}), last = store.get('week.last', null); if (made(all[p.key]).length) return null;
  const names = [], sure = []; for (const [key, prog] of Object.entries(all)) { const was = prog.run || (last?.key === key ? last : null); if (key === p.key || !was || was.start >= p.end || was.end <= p.start) continue; for (const k of made(prog)) { names.push(was[k].name); sure.push(!!prog.wom?.[k]); } }
  return names.length ? `This week ${sure.some(Boolean) ? 'already has' : 'may already have'} ${new Intl.ListFormat('en').format(names)} on Wise Old Man.` : null;
}
function plan(arg = {}) {
  const on = unfinished(arg), t = on || defaultTimes(); const start = +arg.start || t.start, end = +arg.end || start + t.end - t.start;
  const boss = on?.botw || arg.boss || {}, skill = on?.sotw || arg.skill || {}, key = `${new Date(start).toISOString().slice(0, 10)}|${boss.metric}|${skill.metric}`;
  const last = store.get('week.last', null), prog = store.get('week.progress', {})[key], is = made(prog).length > 0, was = (is && prog.run) || (last?.key === key ? last : null), n = counts(); // pressed again, a run keeps its numbers: the count went up with it
  const own = is && !!was, num = (k, typed) => (own ? was[k].n : +typed || was?.[k].n || (n[k] != null ? n[k] + 1 : null)); // what is, or may be, on Wise Old Man has its dates and numbers: the fields change nothing then
  return {
    key, own, start: own ? was.start : start, end: own ? was.end : end,
    botw: { kind: 'BOTW', name: boss.name, metric: boss.metric, n: num('botw', arg.botwN), title: `Boss of the Week: ${boss.name}`, hook: 'pvmWebhook', channel: '#pvm' },
    sotw: { kind: 'SOTW', name: skill.name, metric: skill.metric, n: num('sotw', arg.sotwN), title: `Skill of the Week: ${skill.name}`, hook: 'skillingWebhook', channel: '#skilling' }
  };
}
function bannerFile(kind) { const f = config.get().clan.banners?.[kind]; return f && fs.existsSync(f) ? f : BUILT_IN[kind]; }
function message(p, ev, compId) {
  const json = JSON.parse(wom.draft({ kind: ev.kind, n: ev.n ?? '?', target: ev.name, start: day(p.start), end: day(p.end), compId: compId || '(link once the competition exists)' }));
  if (ev.n == null) json.embeds[0].title = json.embeds[0].title.replace(' #? - ', ': ');
  json.embeds[0].image = { url: `attachment://${ev.kind.toLowerCase()}${path.extname(bannerFile(ev.kind.toLowerCase()))}` };
  json.allowed_mentions = { parse: ['everyone'] }; return json;
}
function steps() {
  const has = (k) => !!config.secret(k);
  return [
    { id: 'wom', label: 'Create both Wise Old Man competitions in your group', ready: has('womCode'), need: 'the WOM group verification code' },
    { id: 'post', label: 'Post the announcements in #pvm and #skilling with the banners', ready: has('pvmWebhook') && has('skillingWebhook'), need: 'the #pvm and #skilling webhooks' },
    ...(GUILD ? [{ id: 'events', label: 'Create the Discord Scheduled Events', ready: has('discord'), need: 'the bot token (and its Create Events permission)' }] : []),
    { id: 'notion', label: 'Update the BOTW/SOTW line in your Notion hub', ready: has('notion'), need: 'the Notion key' }
  ];
}
// Where something that got no answer may be. X looks there before it is sent again.
const look = (at, ev) => `${at.startsWith('wom') ? `The ${ev.name} competition may already be on Wise Old Man` : at.startsWith('post') ? `The post in ${ev.channel} may already be there` : `The event for ${ev.name} may already be on the server`}. Look first.`;
function preview(arg) {
  const p = plan(arg); const prog = store.get('week.progress', {})[p.key] || {};
  return {
    ok: !!(p.botw.metric && p.sotw.metric), plan: p, done: prog, steps: steps(), already: already(p),
    maybe: Object.keys(prog.maybe || {}).map((at) => ({ at, say: look(at, p[at.split('.')[1]]) })),
    messages: { botw: message(p, p.botw, prog.wom?.botw), sotw: message(p, p.sotw, prog.wom?.sotw) }
  };
}
// Asking again after a time-out, a dropped line or a server's own error could do it twice: such an error is marked lost. These never left this PC.
const NEVER_LEFT = ['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ENETUNREACH', 'EHOSTUNREACH', 'ENETDOWN', 'UND_ERR_CONNECT_TIMEOUT', 'ERR_INVALID_URL'];
async function req(url, opts = {}) {
  const lost = (e) => { throw Object.assign(e, { lost: !NEVER_LEFT.includes(e.cause?.code) }); };
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(20000) }).catch(lost), text = await r.text().catch((e) => (r.ok ? lost(e) : '')); let json = null; try { json = JSON.parse(text); } catch {}
  if (!r.ok) { const e = new Error(json?.message || `${r.status}`); e.status = r.status; if (r.status >= 500) { e.lost = true; e.words = `The answer was an error (${r.status}).`; } throw e; } return json;
}
const hookBody = (json) => ({ allowed_mentions: { parse: [] }, ...json }); // only the announcements ask for a ping
async function postHook(hookName, json, file) {
  const url = config.secret(hookName); const form = new FormData();
  form.append('payload_json', JSON.stringify(hookBody(json)));
  if (file) form.append('files[0]', new Blob([fs.readFileSync(file)]), path.basename(json.embeds?.[0]?.image?.url?.replace('attachment://', '') || path.basename(file)));
  return req(url + (url.includes('?') ? '&' : '?') + 'wait=true', { method: 'POST', body: form });
}
// One at a time: a second Go, or the winners, while something is still going out does nothing.
let busy = false;
const alone = (fn) => async (...a) => { if (busy) return { ok: false, msg: 'Burrow Buddy is still sending the last one. Wait until it is done.' }; busy = true; try { return await fn(...a); } finally { busy = false; } };
// "It is there" for a competition: the number in its link, when Wise Old Man says it is this one. The posts link to it.
async function found(ev, p, link) {
  const id = +(/^\s*(?:(?:https?:\/\/)?(?:www\.)?wiseoldman\.net\/competitions\/)?(\d{1,9})(?:[/?#]\S*)?\s*$/i.exec(typeof link === 'string' ? link : '')?.[1] || 0); if (!id) throw new Error(`Paste the link or number of the ${ev.name} competition on Wise Old Man.`);
  const c = await req(`${WOM}/competitions/${id}`).catch((e) => { throw new Error(e.status === 404 ? `Wise Old Man has no competition ${id}.` : `Competition ${id} could not be checked on Wise Old Man. Try again.`); });
  if (c?.metric !== ev.metric || (c.groupId && +c.groupId !== +config.get().wom.groupId) || !(Date.parse(c.startsAt) < p.end && Date.parse(c.endsAt) > p.start)) throw new Error(`Competition ${id} is not the ${ev.name} competition of this week.`);
  return id;
}
// arg.second: X said yes to a second pair in the same week. arg.lost: what X found for each lost one, such as { 'post.botw': 'there' } or 'again'; arg.links: a competition's link.
const run = alone(async (arg) => {
  const pv = preview(arg); if (!pv.ok) return { ok: false, msg: 'Pick a boss and a skill first.' };
  if (pv.already && arg.second !== true) return { ok: false, msg: `${pv.already} Nothing was made or posted.` };
  const p = pv.plan; const all = store.get('week.progress', {}); const prog = all[p.key] || {}; const out = [];
  const save = () => { all[p.key] = prog; store.set('week.progress', all); };
  const step = async (id, fn) => {
    if (prog[id]?.ok) { out.push({ id, ok: true, msg: 'Already done', skipped: true }); return; }
    try { const msg = await fn(); prog[id] = { ...(prog[id] || {}), ok: true, at: Date.now() }; out.push({ id, ok: true, msg }); }
    catch (e) { prog[id] = { ...(prog[id] || {}), ok: false, err: e.message }; try { require('../core/errlog').record(`Run next week: ${id}`, e); } catch {} out.push({ id, ok: false, msg: e.message, help: e.help }); }
    save();
  };
  // Both of a step, each once. It is marked before it goes out and the mark goes when an answer comes, so one that got lost is known, also after a crash.
  const both = async (id, fn) => {
    const bad = []; prog[id] = prog[id] || {};
    for (const ev of [p.botw, p.sotw]) {
      const k = ev.kind.toLowerCase(), at = `${id}.${k}`, was = prog.maybe?.[at]; if (prog[id][k]) continue;
      try {
        if (was && arg.lost?.[at] === 'there') { prog[id][k] = id === 'wom' ? await found(ev, p, arg.links?.[at]) : true; delete prog.maybe[at]; save(); continue; }
        if (was && arg.lost?.[at] !== 'again') throw new Error(`Not sent again. ${look(at, ev)}`);
        const send = fn(ev, k); prog.maybe = { ...prog.maybe, [at]: true }; save(); store.flush?.();
        try { prog[id][k] = await send(); delete prog.maybe[at]; }
        catch (e) { if (e.lost) throw new Error(`${e.words || 'No answer came back.'} ${look(at, ev)}`); if (!was) delete prog.maybe[at]; throw e; }
      } catch (e) { bad.push(e); }
      save();
    }
    if (bad.length) throw Object.assign(new Error([...new Set(bad.map((e) => e.message))].map((m) => (/[.!?]$/.test(m) ? m : `${m}.`)).join(' ')), { help: bad.find((e) => e.help)?.help });
  };
  const words = (say) => (e) => { throw e.lost ? e : say(e); };
  if (!(prog.wom?.ok && prog.post?.ok && worked(prog))) { prog.run = { start: p.start, end: p.end, botw: p.botw, sotw: p.sotw }; store.set('week.last', { key: p.key, ...prog.run }); } // before anything goes out, so a run cut short is known too
  await step('wom', async () => {
    const code = config.secret('womCode'); if (!code) throw new Error('Paste the WOM group verification code in Settings first.');
    const groupId = config.get().wom.groupId;
    await both('wom', (ev) => async () => {
      const r = await req(`${WOM}/competitions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: ev.n ? `${ev.title} #${ev.n}` : ev.title, metric: ev.metric, startsAt: new Date(p.start).toISOString(), endsAt: new Date(p.end).toISOString(), groupId, groupVerificationCode: code }) })
        .catch(words((e) => new Error(e.status === 400 && /code/i.test(e.message) ? 'Wise Old Man says the verification code is wrong.' : `Wise Old Man: ${e.message}`)));
      return r?.competition?.id || r?.id || Promise.reject(Object.assign(new Error(), { lost: true, words: 'Wise Old Man answered, but did not say which competition it made.' }));
    });
    return `Competitions ${prog.wom.botw} and ${prog.wom.sotw}`;
  });
  const comp = (k) => { if (!prog.wom?.[k]) throw new Error('Waiting for the Wise Old Man competition.'); return prog.wom[k]; }; // what goes out links to it, and it goes out once
  await step('post', async () => {
    await both('post', (ev, k) => {
      if (!config.secret(ev.hook)) throw new Error(`Paste the ${ev.channel} webhook in Settings first.`);
      const json = message(p, ev, comp(k)); return async () => (await postHook(ev.hook, json, bannerFile(k)).catch(words((e) => new Error(`${ev.channel}: Discord said ${e.message}`))))?.id || true;
    });
    return 'Posted in #pvm and #skilling';
  });
  if (GUILD) await step('events', async () => {
    const token = config.secret('discord'); if (!token) throw new Error('No bot token in Settings.');
    await both('events', (ev, k) => {
      const id = comp(k); return async () => (await req(`https://discord.com/api/v10/guilds/${GUILD}/scheduled-events`, { method: 'POST', headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: ev.n ? `${ev.title} #${ev.n}` : ev.title, privacy_level: 2, entity_type: 3, scheduled_start_time: new Date(p.start).toISOString(), scheduled_end_time: new Date(p.end).toISOString(),
          entity_metadata: { location: `https://wiseoldman.net/competitions/${id}` }, description: `${ev.kind}: ${ev.name}. Tracked on Wise Old Man. Good luck Burrow!` }) })
        .catch(words((e) => { const x = new Error(e.status === 403 ? 'The bot isn\'t allowed to create events yet.' : `Discord said ${e.message}`); if (e.status === 403) x.help = 'Server Settings → Roles → the app bot\'s role → turn on Create Events. Or make them by hand: Events → Create Event, with the times shown above.'; return x; })))?.id || true;
    });
    return 'Both events are on the server';
  });
  await step('notion', async () => {
    const line = `BOTW: ${p.botw.name} · SOTW: ${p.sotw.name} (${day(p.start)} to ${day(p.end)}, 8 PM Central)`;
    return require('./hub').setCurrentWeek(line);
  });
  if (prog.wom?.botw && prog.wom?.sotw && !prog.counted) {
    const n = counts(); if (!Object.values(all).some((x) => x.counted && x.run?.start >= p.start)) store.set('week.n', { botw: p.botw.n ?? n.botw, sotw: p.sotw.n ?? n.sotw }); prog.counted = true; save();
    require('./clan').usedPick(p.botw.metric); require('./clan').usedPick(p.sotw.metric);
  }
  return { ok: out.every(s => s.ok), steps: out, plan: p };
});
// Winners: the top 3 from WOM, posted in each channel when X presses the button.
// lost: X looked for the post that got no answer, and it is 'there', or not and goes out 'again'.
const postWinners = alone(async (compId, lost) => {
  const c = (wom.view().competitions || []).find(x => String(x.id) === String(compId)); if (!c) return { ok: false, msg: 'Wise Old Man hasn\'t sent that competition yet. Try Refresh.' };
  if (!c.ended) return { ok: false, msg: 'That one is still running.' };
  if (!c.top[0]) return { ok: false, msg: 'Nobody gained anything, so there\'s no winner to post.' };
  const posted = store.get('week.winners', {}); if (posted[c.id]) return { ok: false, msg: 'Already posted.' };
  const hook = c.kind === 'BOTW' ? 'pvmWebhook' : 'skillingWebhook'; if (!config.secret(hook)) return { ok: false, msg: `Paste the ${c.kind === 'BOTW' ? '#pvm' : '#skilling'} webhook in Settings first.` };
  const maybe = (v) => { const m = { ...store.get('week.maybe', {}) }; if (v) m[c.id] = true; else delete m[c.id]; store.set('week.maybe', m); store.flush?.(); }, was = store.get('week.maybe', {})[c.id];
  const there = `The winners may already be in ${c.kind === 'BOTW' ? '#pvm' : '#skilling'}. Look first.`; const isThere = was && lost === 'there'; if (was && !isThere && lost !== 'again') return { ok: false, msg: `Not sent again. ${there}` };
  if (!isThere) { maybe(true); try { await postHook(hook, { content: winnersText(c) }); } catch (e) { if (e.lost) return { ok: false, msg: `${e.words || 'No answer came back.'} ${there}` }; maybe(was); return { ok: false, msg: `Discord said ${e.message}` }; } }
  maybe(false); posted[c.id] = Date.now(); store.set('week.winners', posted);
  const crown = `/temprole add @${c.top[0].name} 7d ${c.kind} Champion`;
  return { ok: true, msg: `${isThere ? 'Marked as posted' : 'Posted'}. The crown command is copied: ${crown}`, crown };
});
function view() { return { last: store.get('week.last', null), winners: store.get('week.winners', {}), maybe: store.get('week.maybe', {}), defaults: defaultTimes(), counts: counts() }; }
module.exports = { hookBody, preview, run, postWinners, winnersText, view, defaultTimes };
