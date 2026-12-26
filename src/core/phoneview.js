// What the phone gets: an explicit, trimmed copy of what the panel shows. Only names, numbers and words go out.
// No keys, tokens, webhook URLs, file paths, IP addresses or the ntfy topic are ever copied in here.
const needs = require('./needs'), W = require('./burrowwords'), C = require('./clanwords');

const s = (v, n = 200) => (v == null ? null : String(v).slice(0, n));
const n = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
const ts = (v) => { const t = typeof v === 'number' ? v : Date.parse(v); return isFinite(t) ? t : null; };
const img = (v) => (typeof v === 'string' && (/^data:image\/(png|jpe?g|webp|gif);base64,/.test(v) || /^https:\/\/image\.tmdb\.org\//.test(v)) ? v : null);

// Needs you, with only the buttons a phone may press. Everything else says "On your PC".
const PHONE_KINDS = new Set(['restart', 'restartAll', 'approve', 'decline']);
function phoneActions(i) {
  const out = [];
  for (const a of i.actions || []) {
    if (PHONE_KINDS.has(a.kind)) out.push({ label: s(a.label, 40), kind: a.kind, id: a.id != null ? s(a.id, 60) : undefined, ids: a.ids?.map(x => s(x, 60)), name: s(a.name, 80), names: a.names?.map(x => s(x, 60)), ghost: !!a.ghost });
    else if (a.kind === 'act' && /^restart:[\w-]+$/.test(a.id || '')) out.push({ label: s(a.label, 40), kind: 'restart', id: a.id.slice(8), ghost: !!a.ghost });
    else if (a.kind === 'go' && !a.pc) out.push({ label: s(a.label, 40), kind: 'go', tab: { home: 'today', iron: 'fe' }[a.tab] || a.tab, sub: s(a.sub, 20), ghost: !!a.ghost });
  }
  if (!out.some(a => a.kind !== 'go') && (i.actions || []).some(a => a.pc || (a.kind === 'act' && !/^restart:/.test(a.id || '')))) out.push({ label: 'On your PC', kind: 'pc', ghost: true });
  return out;
}
function needsView(latest) {
  const r = needs.list(latest);
  return { known: r.known, say: r.say, owner: r.owner, snoozed: r.snoozed, items: r.items.map(i => ({ key: s(i.key, 300), sev: i.sev, kind: i.kind, icon: s(i.icon, 80), title: s(i.title, 160), sub: s(i.sub, 300), since: ts(i.since), snooze: n(i.snooze), actions: phoneActions(i) })) };
}

function fe(a) {
  if (!a?.ready) return { ready: false, rsn: s(a?.rsn, 20), note: s(Object.values(a?.errors || {})[0], 160) };
  const wk = a.gains?.week || null, sk = wk?.skills || [];
  return {
    ready: true, rsn: s(a.rsn, 20), type: s(a.type, 20), combat: n(a.combat), total: n(a.total), ehp: n(a.ehp), ehb: n(a.ehb), ttm: n(a.ttm), maxPct: n(a.maxPct), count99: n(a.count99),
    quests: a.quests ? { done: n(a.quests.done), total: n(a.quests.total), qp: n(a.quests.qp) } : null,
    diaryDone: n(a.diaryDone), diaryOf: n(a.diaryOf), clog: a.clog ? { count: n(a.clog.count), of: n(a.clog.of ?? a.clog.total) } : null,
    week: wk ? { xp: n(wk.xp), ehp: n(wk.ehp), ehb: n(wk.ehb), clogs: n(wk.clogs), levels: sk.reduce((t, x) => t + (x.levels || 0), 0), topSkill: s(sk[0]?.name, 30), topBoss: wk.bosses?.[0] ? { name: s(wk.bosses[0].name, 40), kills: n(wk.bosses[0].kills) } : null } : null,
    goals: (a.goals?.list || []).slice(0, 6).map(g => ({ text: s(g.text, 120), pct: n(g.pct), done: !!g.done, icon: s(g.icon, 80) })),
    next: a.goals?.next ? s(a.goals.next.text, 120) : null,
    skills: (a.skills || []).map(x => ({ skill: s(x.skill, 20), name: s(x.name, 20), level: n(x.level) })),
    womUpdated: ts(a.womUpdated), note: s(Object.values(a.errors || {})[0], 160)
  };
}
function iron(v) {
  if (!v) return null;
  const t = (x) => ({ id: s(x.id, 40), name: s(x.name, 60), icon: s(x.icon, 80), mins: n(x.mins), endAt: n(x.endAt), variant: s(x.variant, 30), variants: x.variants ? Object.fromEntries(Object.entries(x.variants).slice(0, 20).map(([k, m]) => [s(k, 30), n(m)])) : null, source: s(x.source, 20) });
  const c = (x) => ({ id: s(x.id, 40), name: s(x.name, 80), why: s(x.why, 140), done: !!x.done });
  return { timers: (v.timers || []).map(t), daily: (v.daily || []).map(c), weekly: (v.weekly || []).map(c) };
}
function discord(d, w) {
  const now = Date.now();
  const comps = (w?.competitions || []).filter(C.coming).map(c => ({ kind: s(c.kind, 10), title: s(c.title, 80), live: C.live(c), start: ts(c.startsAt), end: ts(c.endsAt), leader: c.top?.[0] ? { name: s(c.top[0].name, 30), gained: n(c.top[0].gained) } : null }));
  const events = (d?.events || []).filter(e => (e.end || e.start) > now).slice(0, 5).map(e => ({ name: s(e.name, 80), start: n(e.start), end: n(e.end), live: e.start <= now, interested: n(e.interested) }));
  return {
    connected: !!d?.connected, state: C.facts(d).discord, bots: C.bots(d), note: d?.connected ? null : s(d?.error, 160), online: n(d?.online), members: n(d?.memberCount), joins: C.count(d, 'joinsWeek'),
    mod: C.count(d, 'modQueue'), botsOff: (d?.botsOffline || []).map(x => s(x, 30)), comps, noComps: C.noComps(w), events,
    achievements: (w?.achievements || []).slice(0, 4).map(a => ({ who: s(a.who, 30), name: s(a.name, 80), at: ts(a.at) }))
  };
}
function jellyfin(m, services) {
  const e = (services || []).find(x => /ersatz/i.test(x.id));
  return {
    known: { watching: W.isKnown(m, 'jellyfin-sessions'), requests: W.isKnown(m, 'jellyseerr'), recent: W.isKnown(m, 'jellyfin-new') }, // without it an empty list means nothing
    watching: (m?.nowPlaying || []).slice(0, 4).map(p => ({ user: s(p.user, 30), title: s(p.title, 100), client: s(p.client, 40), paused: !!p.paused, pct: n(p.pct), transcoding: !!p.transcoding })),
    requests: (m?.pending || []).slice(0, 8).map(r => ({ id: s(r.id, 30), title: s(r.title, 100), type: r.type === 'tv' ? 'tv' : 'movie', who: s(r.who, 30), seasons: (r.seasons || []).slice(0, 20).map(n), poster: img(r.poster), year: s(r.year, 4), at: ts(r.at) })),
    recent: (m?.recent || []).slice(0, 6).map(r => ({ title: s(r.series || r.name, 100), sub: r.type === 'Movie' ? `Movie${r.year ? ` · ${r.year}` : ''}` : s(`${r.se || ''} ${r.name || ''}`.trim(), 100), movie: r.type === 'Movie', at: ts(r.at), poster: img(r.poster) })),
    live: e ? { name: '24/7 Throwbacks', state: e.state, id: e.restartable ? e.id : null } : null,
    note: s(m?.lastError?.['jellyfin-sessions'] || m?.lastError?.jellyseerr, 160)
  };
}
function burrow(latest, cfg) {
  const svc = (latest.services || []).map(x => ({ id: s(x.id, 40), name: s(x.name, 60), state: x.state, detail: s(x.detail, 120), restartable: !!x.restartable, checkedAt: n(x.checkedAt) }));
  const sys = latest.system || {}, net = latest.network || {}, d = { services: latest.services || [], problems: latest.problems || [], cert: sys.cert, network: latest.network };
  return {
    services: svc, friends: W.friends(d), fine: W.fine(d), say: s(W.sentence(d), 200),
    disks: (sys.disks || []).map(d => ({ name: s(d.name, 4), freeGB: n(d.freeGB), pct: d.usedGB != null && d.freeGB != null ? Math.round((100 * d.usedGB) / (d.usedGB + d.freeGB)) : null })),
    backup: sys.backup ? { at: n(sys.backup.at), error: sys.backup.error ? 'Can\'t read the backup folder' : null } : null,
    cert: sys.cert ? { ok: !!sys.cert.ok, days: n(sys.cert.days) } : null,
    requests: sys.requests ? { ok: !!sys.requests.ok } : null,
    net: { state: s(net.state, 10), since: n(net.since), checkedAt: n(net.checkedAt), outages: (net.outages || []).slice(-3).reverse().map(o => ({ start: n(o.start ?? o.from), end: n(o.end ?? o.to), kind: s(o.state ?? o.kind, 10) })) },
    urls: { friends: s(cfg.publicUrl, 120), requests: s(cfg.requestsUrl, 120) }
  };
}
function clan(latest, post) {
  const w = latest.wom || {};
  const comps = w.competitions || [];
  return {
    members: (w.members || []).filter(m => m.suggested && m.suggested !== 'opal').slice(0, 12).map(m => ({ name: s(m.name, 30), suggested: s(m.suggested, 20), days: n(m.days) })),
    weekSet: !w.competitions || comps.some(c => C.coming(c) && !C.live(c)),
    post: { channels: (post?.channels || []).map(c => ({ hook: s(c.hook, 30), name: s(c.name, 30), ready: !!c.ready })), posted: (post?.posted || []).slice(0, 6).map(p => ({ at: n(p.at), kind: s(p.kind, 10), title: s(p.title, 80), channel: s(p.channel, 30) })) }
  };
}
// 0.16.0 Buddy tab: your in-app character (levels from time seen playing, clue scrolls, outfits, latest moments)
const cap = (x) => (x ? x[0].toUpperCase() + x.slice(1) : '');
function sess(x) { return x ? { live: !!x.live, start: n(x.start), last: n(x.last), mins: n(x.mins), top: s(x.skills?.[0]?.skill, 20), levels: (x.levels || []).slice(0, 10).map(l => ({ skill: s(l.skill, 20), level: n(l.level) })), clues: n(x.clues), drops: (x.drops || []).length } : null; }
function recentText(r) {
  return r.type === 'level' ? `${cap(r.skill)} level ${r.level}` : r.type === 'clog' ? `New collection log item: ${r.name}` : r.type === 'outfit' ? `${r.name} unlocked`
    : r.type === 'casket' ? `${cap(r.tier)} casket: ${(r.worth || 0).toLocaleString()} coins${r.rares?.length ? ' and a rare find' : ''}` : r.type === 'reward' ? `${cap(r.tier)} clue for ${r.why || 'a clan event'}` : '';
}
function buddy(c, acct) {
  if (!c?.skills) return null;
  return {
    name: s(acct?.rsn, 20), total: n(c.total), played: n(c.played), count99: n(c.count99), ofSkills: c.skills.length,
    now: c.now?.skill || c.now?.boss ? { skill: s(c.now.skill, 20), boss: s(c.now.boss, 60), place: s(c.now.place, 60), since: n(c.now.since) } : null,
    session: sess(c.session), lastSession: sess(c.lastSession),
    held: (c.clues?.held || []).slice(0, 8).map(t => s(t, 10)), opened: Object.values(c.clues?.opened || {}).reduce((a, x) => a + (x || 0), 0),
    skills: c.skills.map(x => ({ skill: s(x.skill, 20), level: n(x.level), mins: n(x.mins) })),
    outfits: (c.outfits || []).map(o => ({ name: s(o.name, 40), skill: s(o.skill, 20), ok: !!o.ok, have: n(o.have), need: n(o.need) })),
    recent: (c.recent || []).slice(0, 10).map(r => ({ type: s(r.type, 10), at: n(r.at), text: s(recentText(r), 140) }))
  };
}
function activity(feed) {
  return (feed || []).slice(0, 80).map(f => ({ t: n(f.t), level: s(f.level, 10), title: s(f.title, 120), message: s(f.message, 240), category: s(f.category, 20) }));
}

// 0.19.0 Hub tab: scenes, rooms and lights, the shared list, chores and timers, and the cameras (one picture at most)
function hub(v) {
  if (!v || !v.enabled) return null;
  const cams = (v.cameras?.list || []).slice().sort((a, b) => (b.lastMotion || 0) - (a.lastMotion || 0));
  const ppl = (v.people || []).map(p => ({ id: s(p.id, 20), name: s(p.name, 24), color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#888888', home: p.home ?? null }));
  return {
    scene: v.scene ? { id: s(v.scene.id, 20), at: n(v.scene.at) } : null, people: ppl,
    rooms: (v.rooms || []).map(r => ({ name: s(r.name, 30), lights: r.lights.map(l => ({ id: s(l.id, 60), name: s(l.name, 40), on: !!l.on, bri: n(l.bri) })),
      chips: [...r.tvs.map(t => [t.power === 'on' ? 'ok' : '', `Sony TV · ${t.power === 'setup' ? 'not set up' : t.power === 'on' ? 'on' : 'standby'}`]), ...(r.ps4 ? [[r.ps4.power === 'on' ? 'ok' : '', `PS4 · ${r.ps4.power === 'on' ? (r.ps4.game || 'on') : r.ps4.power}`]] : []),
        ...r.cameras.map(c => [c.lastMotion && Date.now() - c.lastMotion < 3600e3 ? 'bad' : c.armed ? 'ok' : '', `${s(c.name, 30)} · ${c.lastMotion && Date.now() - c.lastMotion < 3600e3 ? 'motion' : c.armed ? 'armed' : 'off'}`])].map(([k, t]) => [k, s(t, 60)]) })),
    tvs: (v.tvs || []).filter(t => t.power !== 'setup').map(t => ({ id: s(t.id, 20), name: s(t.name, 30), on: t.power === 'on', playing: t.playing ? { title: s(t.playing.title, 80), paused: !!t.playing.paused } : null })),
    cameras: { signedIn: !!v.cameras?.signedIn, armed: v.cameras?.armed ?? null, list: cams.slice(0, 4).map((c, i) => ({ id: s(c.id, 30), name: s(c.name, 30), armed: !!c.armed, lastMotion: n(c.lastMotion), img: i === 0 ? img(c.img) : null })) },
    list: (v.list || []).slice(0, 30).map(x => ({ id: s(x.id, 20), text: s(x.text, 80), done: !!x.done, who: s(x.who, 20) })),
    chores: (v.chores || []).map(c => ({ id: s(c.id, 20), text: s(c.text, 60), done: !!c.done, who: s(c.who, 20) })),
    timers: (v.timers || []).filter(t => !t.game).map(t => ({ id: s(t.id, 20), name: s(t.name, 40), endAt: n(t.endAt) })),
    weather: v.weather?.now ? { temp: n(v.weather.now.temp), text: s(v.weather.now.text, 60) } : null,
    can: Object.fromEntries(Object.entries(v.can || {}).filter(([, x]) => ['yes', 'pin', 'no'].includes(x)).map(([k, x]) => [s(k, 20), x])) // 0.25.0 who can do what, for this phone
  };
}
// 0.25.0: a phone whose person doesn't get server details sees only the Hub tab
function hubOnly(v) {
  return { at: v.at, version: v.version, owner: false, hubOnly: true, font: v.font, skin: v.skin, glassBack: v.glassBack, glassClear: v.glassClear, health: { known: 0, up: 0, total: 0, down: [] }, needs: { items: [] }, clan: { weekSet: true }, activity: [], hub: v.hub };
}

function build(latest, { config, notify, clanpost, version, skin, glass, home }) {
  const cfg = config.get();
  const svc = latest.services || [];
  return {
    at: Date.now(), version: s(version, 20), owner: (latest.mode || cfg.mode || 'owner') !== 'friend',
    health: { known: svc.filter(x => x.state !== 'unknown').length, up: svc.filter(x => x.state === 'up').length, total: svc.length, down: svc.filter(x => x.state === 'down').map(x => s(x.name, 60)) },
    font: ['game', 'num', 'all', 'off'].includes(cfg.ui?.font) ? cfg.ui.font : 'game',
    skin: /^[a-z]{3,12}$/.test(skin || '') ? skin : 'classic', glassBack: glass?.glassBack, glassClear: !!glass?.glassClear, // what lies behind Glass
    needs: needsView(latest),
    fe: fe(latest.account), iron: iron(latest.iron), buddy: buddy(latest.char, latest.account),
    discord: discord(latest.discord, latest.wom), jellyfin: jellyfin(latest.media, svc),
    burrow: burrow(latest, cfg), clan: clan(latest, clanpost.view()),
    activity: activity(notify.getFeed()),
    hub: home ? hub(home()) : null
  };
}
module.exports = { build, needsView, hubOnly, _parts: { hub, buddy, fe, iron, discord, jellyfin, burrow, clan, activity } };
