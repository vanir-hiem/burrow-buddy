// Today's "Needs you" list, built in one place so the PC panel, the tray popover and the phone show the same items.
// Snoozes live here too (state.json), so snoozing on the phone hides it on the PC and the other way round.
const store = require('./store');

const KEY = 'needs.snooze';
const btn = (label, a, ghost) => ({ label, ghost: !!ghost, ...a });

// latest: the last payload per topic (services, problems, media, iron, wom, hub, mode).
function build(latest) {
  const owner = (latest.mode || 'owner') !== 'friend';
  const services = latest.services || [];
  const down = services.filter(s => s.state === 'down');
  const stuckApps = new Set((latest.media?.queue || []).filter(q => q.stuck).map(q => q.app));
  const probs = (latest.problems || []).filter(p => !down.some(d => p.key === `svc:${d.id}`) && !(stuckApps.has(String(p.key).split(':')[0]) && /:stuck$/.test(p.key || '')));
  const items = [];
  if (owner && down.length) {
    const rs = down.filter(d => d.restartable), names = down.map(d => d.name);
    items.push({ key: `down:${down.map(d => d.id).sort().join(',')}`, sev: 0, kind: 'down', title: `${down.length} app${down.length > 1 ? 's are' : ' is'} down`,
      sub: `${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''} stopped answering`,
      actions: [...(rs.length > 1 ? [btn('Restart all', { kind: 'restartAll', ids: rs.map(d => d.id), names: rs.map(d => d.name) })] : rs.length ? [btn(`Restart ${rs[0].name}`, { kind: 'restart', id: rs[0].id, name: rs[0].name })] : []),
        btn('What\'s wrong?', { kind: 'go', tab: 'burrow', sub: 'fix' }, true)], snooze: 60 });
  }
  if (owner) for (const p of probs) items.push({ key: `prob:${p.key || p.title}`, sev: 1, kind: 'problem', title: p.title, sub: p.message, since: p.since || null,
    actions: (p.actions || []).filter(a => a.id !== 'open-panel').slice(0, 2).map(a => btn(a.label, { kind: 'act', id: a.id })), snooze: 60 });
  const hub = latest.hub || {};
  const rankN = Object.keys(hub.pending || {}).length;
  if (owner && rankN) items.push({ key: `rank:${rankN}`, sev: 2, kind: 'rank', title: `Ranking System has ${rankN} change${rankN > 1 ? 's' : ''} waiting`, sub: 'Nothing goes to Discord until you confirm', actions: [btn('Review & post', { kind: 'go', tab: 'clan', sub: 'ranks', pc: true })] });
  if (owner && hub.rulesPending?.length) items.push({ key: `rules:${hub.rulesPending.length}`, sev: 2, kind: 'rules', title: `Rules have ${hub.rulesPending.length} change${hub.rulesPending.length > 1 ? 's' : ''} waiting`, sub: '#rules-and-access. Nothing posts until you confirm', actions: [btn('Review & post', { kind: 'go', tab: 'clan', sub: 'mod', pc: true })] });
  // 0.22.0 Clan > Intake: records it wasn't sure about
  const iq = owner ? (latest.intake?.queue || []).length : 0;
  if (iq) items.push({ key: `intake:${iq}`, sev: 2, kind: 'intake', title: `${iq} clan record${iq > 1 ? 's need' : ' needs'} a look`, sub: "Burrow Buddy wasn't sure about these", actions: [btn('Review', { kind: 'go', tab: 'clan', sub: 'intake', pc: true })], snooze: 12 * 60 });
  const pend = owner ? (latest.media?.pending || []) : [];
  for (const r of pend.slice(0, 3)) items.push({ key: `req:${r.id}`, sev: 3, kind: 'request', title: `${r.title}${r.seasons?.length ? ` (S${r.seasons.join(', S')})` : ''}`, sub: `Requested by ${r.who || 'someone'} in Jellyseerr`,
    actions: [btn('Approve', { kind: 'approve', id: r.id, name: r.title }), btn('Decline', { kind: 'decline', id: r.id, name: r.title }, true)], snooze: 24 * 60 });
  if (pend.length > 3) items.push({ key: `req:more${pend.length}`, sev: 3, kind: 'request', title: `${pend.length - 3} more request${pend.length - 3 > 1 ? 's' : ''} waiting`, sub: 'Jellyseerr', actions: [btn('See requests', { kind: 'go', tab: 'burrow', sub: 'overview' }, true)] });
  const stuck = owner ? (latest.media?.queue || []).filter(q => q.stuck) : [];
  for (const q of stuck.slice(0, 2)) items.push({ key: `stuck:${q.app}:${q.id}`, sev: 3, kind: 'stuck', title: `${q.title} is stuck`, sub: `${q.app === 'sonarr' ? 'Sonarr' : 'Radarr'}: ${q.why || 'not moving'}`,
    actions: [btn('Search again', { kind: 'research', app: q.app, id: q.id, name: q.title, pc: true }), btn('See downloads', { kind: 'go', tab: 'burrow', sub: 'health' }, true)], snooze: 12 * 60 });
  if (stuck.length > 2) items.push({ key: `stuck:more${stuck.length}`, sev: 3, kind: 'stuck', title: `${stuck.length - 2} more stuck download${stuck.length - 2 > 1 ? 's' : ''}`, sub: 'Sonarr and Radarr', actions: [btn('See downloads', { kind: 'go', tab: 'burrow', sub: 'health' }, true)], snooze: 12 * 60 });
  const ready = (latest.iron?.timers || []).filter(t => t.endAt && t.endAt <= Date.now());
  if (ready.length) items.push({ key: `timers:${ready.map(t => t.id || t.name).join(',')}:${Math.max(...ready.map(t => t.endAt))}`, sev: 4, kind: 'timers', icon: ready[0].icon, title: `${ready.map(t => t.name).join(' and ')} ${ready.length > 1 ? 'are' : 'is'} ready`, sub: `${latest.account?.rsn || 'Your account'}, farm timers`, actions: [btn('Open timers', { kind: 'go', tab: 'home', sub: 'farm' })], snooze: 30 });
  const elig = (latest.wom?.members || []).filter(m => m.suggested && m.suggested !== 'opal');
  if (owner && elig.length) items.push({ key: `promo:${elig.map(m => m.name).join(',')}`, sev: 5, kind: 'promo', title: `${elig.length} ${elig.length === 1 ? 'person is' : 'people are'} ready for a rank-up`, sub: elig.slice(0, 4).map(m => `${m.name} (${m.suggested})`).join(', '), actions: [btn('See who', { kind: 'go', tab: 'clan', sub: 'members' })], snooze: 24 * 60 });
  return items;
}

function snoozes() {
  const now = Date.now(), s = store.get(KEY, {}), live = {};
  for (const [k, t] of Object.entries(s)) if (t > now) live[k] = t;
  if (Object.keys(live).length !== Object.keys(s).length) store.set(KEY, live);
  return live;
}
function snooze(key, mins) {
  const k = String(key || '').slice(0, 300), m = Math.max(1, Math.min(7 * 24 * 60, parseInt(mins, 10) || 60));
  if (!k) return snoozes();
  const s = snoozes(); s[k] = Date.now() + m * 60e3; store.set(KEY, s); return s;
}
function wake(key) { const s = snoozes(); delete s[String(key || '').slice(0, 300)]; store.set(KEY, s); return s; }
// Snoozes saved by an older panel (localStorage) move here once.
function adopt(old) {
  if (!old || typeof old !== 'object') return snoozes();
  const s = snoozes(), now = Date.now();
  for (const [k, t] of Object.entries(old)) if (typeof t === 'number' && t > now && !(s[k] > t)) s[String(k).slice(0, 300)] = t;
  store.set(KEY, s); return s;
}
// What the pages show: unsnoozed items, most urgent first, plus how many are snoozed and which (the first to come back is first).
function list(latest) {
  const items = build(latest), sn = snoozes(), now = Date.now();
  const show = items.filter(i => !(sn[i.key] > now)).sort((a, b) => a.sev - b.sev);
  const asleep = items.filter(i => sn[i.key] > now).map(i => ({ ...i, until: sn[i.key] })).sort((a, b) => a.until - b.until);
  const known = (latest.services || []).some(s => s.state !== 'unknown');
  return { items: show, snoozed: asleep.length, asleep, known, owner: (latest.mode || 'owner') !== 'friend' };
}
module.exports = { build, list, snooze, snoozes, wake, adopt };
