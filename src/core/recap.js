// Weekly recap (Sunday 6 PM), monthly maintenance checklist (first Saturday), new-friend helper.
const config = require('./config');
const notify = require('./notify');
const store = require('./store');
const { http } = require('./util');

function weekly() {
  const since = Date.now() - 7 * 864e5;
  const ev = store.readLog(since);
  const by = (t) => ev.filter(e => e.type === t);
  const mins = {}; for (const w of by('watching')) mins[w.who] = (mins[w.who] || 0) + (w.mins || 1);
  const titles = {}; for (const w of by('watching')) titles[w.title] = (titles[w.title] || 0) + (w.mins || 1);
  const totalHrs = Object.values(mins).reduce((a, b) => a + b, 0) / 60;
  const topWatcher = Object.entries(mins).sort((a, b) => b[1] - a[1])[0];
  const topTitle = Object.entries(titles).sort((a, b) => b[1] - a[1])[0];
  const ni = by('newitems');
  const movies = ni.reduce((a, e) => a + (e.movies || 0), 0), episodes = ni.reduce((a, e) => a + (e.episodes || 0), 0);
  const newShows = [...new Set(ni.flatMap(e => e.shows || []))];
  const requests = by('request').length;
  const health = by('health'); const up = {}; for (const h of health.filter(h => h.up >= 0)) { up[h.id] = up[h.id] || [0, 0]; up[h.id][0] += h.up; up[h.id][1]++; }
  const uptime = Object.entries(up).map(([id, [u, n]]) => ({ id, pct: Math.round(100 * u / n) })).sort((a, b) => a.pct - b.pct);
  const outages = by('problem').length;
  const d = by('disk').filter(x => x.name === 'D'); const dDelta = d.length > 1 ? d[d.length - 1].freeGB - d[0].freeGB : null;
  const joins = by('dc.join').length, msgs = by('dc.msg').length;
  const streams = by('stream'); const care = by('care').length;
  const r = {
    from: since, to: Date.now(),
    jellyfin: { hours: Math.round(totalHrs * 10) / 10, topWatcher: topWatcher && { who: topWatcher[0], hrs: Math.round(topWatcher[1] / 6) / 10 }, topTitle: topTitle && topTitle[0], movies, episodes, newShows, requests },
    health: { worst: uptime.slice(0, 3), outages, dFreeChangeGB: dDelta },
    discord: { joins, messages: msgs },
    stream: { count: streams.length, mins: streams.reduce((a, s) => a + (s.mins || 0), 0), peak: Math.max(0, ...streams.map(s => s.peak || 0)) },
    bidoof: { care },
    fe: feWeek(since, by('slayer').length),
    adoption: adoptionWeek()
  };
  store.set('recap.last', r);
  return r;
}
// 0.24.0 the same adoption numbers as the Recap card (owner only; empty when nothing was counted)
function adoptionWeek() {
  if (config.get().mode === 'friend') return null;
  try { const v = require('./adoption').view(); return (v.active || v.done) ? { active: v.active, linked: v.linked, avgDays: v.avgDays, savedMin: v.savedMin, done: v.done } : null; } catch { return null; }
}
// Adventurer's week: levels, new clog slots and pets from Moments, play time from RuneLite sessions,
// and the best moment (pet, then a 99, then a clog slot, then anything marked big).
function feWeek(since, slayer = 0) {
  const ms = require('./moments').list().filter(m => (m.at || 0) >= since);
  const uniq = (a) => [...new Set(a)];
  const levels = uniq(ms.filter(m => m.kind === 'level').map(m => m.title.replace(/ level /, ' ')));
  const clogs = uniq(ms.filter(m => m.kind === 'clog').map(m => m.item || m.title.replace(/^New collection log slot: /, '')));
  const pets = uniq(ms.filter(m => m.kind === 'pet').map(m => m.item || 'A new pet'));
  const sess = store.get('rl.sessions', []).filter(x => (x.end || 0) >= since);
  const score = (m) => (m.kind === 'pet' ? 50 : m.kind === 'level' && m.big ? 40 : m.kind === 'clog' ? 30 : m.big ? 20 : m.party ? 10 : 0) + (m.file ? 1 : 0);
  const best = ms.filter(m => score(m) >= 10).sort((a, b) => score(b) - score(a) || b.at - a.at)[0] || null;
  return { rsn: config.get().owner?.rsn || '', levels, clogs, pets, slayer, sessions: sess.length, playMin: sess.reduce((a, x) => a + (x.mins || 0), 0),
    best: best ? { title: best.title, at: best.at, file: best.file || null, id: best.id } : null };
}
function recapLine(r) {
  const j = r.jellyfin; const bits = [];
  if (j.movies || j.episodes) bits.push(`${j.movies} movies + ${j.episodes} episodes added${j.newShows.length ? ` (${j.newShows.slice(0, 2).join(', ')})` : ''}`);
  if (j.hours) bits.push(`${j.hours} h watched${j.topWatcher ? `, ${j.topWatcher.who} led with ${j.topWatcher.hrs} h` : ''}`);
  if (r.health.dFreeChangeGB != null) bits.push(`D: ${r.health.dFreeChangeGB >= 0 ? '+' : ''}${Math.round(r.health.dFreeChangeGB)} GB`);
  if (r.discord.joins) bits.push(`${r.discord.joins} new Discord members`);
  if (r.stream.count) bits.push(`${r.stream.count} streams`);
  const f = r.fe; if (f && (f.levels.length || f.clogs.length || f.pets.length)) bits.push(`${f.rsn || 'Adventurer'}: ${[f.levels.length && `${f.levels.length} level${f.levels.length > 1 ? 's' : ''}`, f.clogs.length && `${f.clogs.length} clog slot${f.clogs.length > 1 ? 's' : ''}`, f.pets.length && 'a PET'].filter(Boolean).join(', ')}`);
  const a = r.adoption; if (a) bits.push(`${a.active} clanmate${a.active === 1 ? '' : 's'} active, ${require('./adoption').hm(a.savedMin)} saved`);
  return bits.length ? bits.join(' · ') : 'A quiet week. Cozy.';
}
const MONTHLY = [
  'From your phone on cellular: both the watch and request addresses load with a padlock',
  'Windows updates, then restart. Click Go Live in Discord PTB afterwards',
  'Windows Security full scan',
  'Copy branding.xml to a new branding.xml.bak* before any theme change',
  'Sonarr, Radarr and Prowlarr: System > Status has no red warnings',
  'Clan: promotion check (jade 2 months, red topaz 3 months, if active)',
  'Free space on D: well above 100 GB',
  'Delete old game repacks / installers you no longer need',
  'C:\\Users\\you\\Burrow Backups\\Streams has every recording from D:\\Media\\Streams (Burrow Buddy checks this too)',
  'Task Scheduler → Burrow: all six boot tasks Running'
];
function monthKey() { return new Date().toLocaleDateString('en-CA').slice(0, 7); }
function monthly() { return { month: monthKey(), items: MONTHLY.map((label, i) => ({ i, label, done: !!store.get(`monthly.${monthKey()}`, {})[i] })) }; }
function tickMonthly(i, done) { const k = `monthly.${monthKey()}`; const m = store.get(k, {}); m[i] = done; store.set(k, m); return monthly(); }

function schedule() {
  setInterval(() => {
    const d = new Date(), k = d.toLocaleDateString('en-CA');
    if (d.getDay() === 0 && d.getHours() === 18 && store.get('recap.sent') !== k) {
      store.set('recap.sent', k); const r = weekly();
      notify.say('cheer', 'Weekly Burrow recap', recapLine(r), { category: 'recap', toast: true, actions: [{ label: 'See recap', id: 'open-panel:recap' }] });
    }
    if (d.getDay() === 6 && d.getDate() <= 7 && d.getHours() === 12 && store.get('monthly.sent') !== monthKey()) {
      store.set('monthly.sent', monthKey());
      notify.say('nudge', 'Monthly Burrow checklist', '8 quick checks to keep The Burrow healthy. Ticks are in the panel.', { category: 'maintenance', actions: [{ label: 'Open checklist', id: 'open-panel:burrow' }] });
    }
    if (d.getDate() === 1 && d.getHours() === 10) store.trimLog(60);
  }, 60e3);
}

// New friend: create the Jellyfin account + import into Jellyseerr, then hand back the invite text.
async function addFriend({ username, password }) {
  const key = config.secret('jellyfin'); if (!key) return { ok: false, msg: 'Add the Jellyfin API key in Settings first.' };
  const base = config.get().jellyfin.base, h = { 'X-Emby-Token': key };
  try {
    const user = await http(`${base}/Users/New`, { method: 'POST', headers: h, body: { Name: username, Password: password } });
    // Friends get at most 2 streams at once (same as everyone else; the GPU is shared with the shrink job and live TV).
    try { const full = await http(`${base}/Users/${user.Id}`, { headers: h }); await http(`${base}/Users/${user.Id}/Policy`, { method: 'POST', headers: h, json: false, body: { ...full.Policy, MaxActiveSessions: 2 } }); } catch {}
    let seerr = 'skipped (no Jellyseerr key)';
    const sk = config.secret('jellyseerr');
    if (sk) { try { await http(`${config.get().jellyseerr.base}/api/v1/user/import-from-jellyfin`, { method: 'POST', headers: { 'X-Api-Key': sk }, body: { jellyfinUserIds: [user.Id] } }); seerr = 'imported'; } catch (e) { seerr = `failed (${e.message})`; } }
    const url = config.get().publicUrl, req = config.get().requestsUrl;
    return { ok: true, msg: `Created ${username} in Jellyfin with the 2-stream limit. Jellyseerr: ${seerr}.`, invite:
`Welcome to The Burrow! 🐾\n\nWatch: ${url}\nRequest: ${req}\nUsername: ${username}\nPassword: ${password}\n\nPlease change your password after you log in (profile icon → Profile → Password).\nOn a phone or TV, install the Jellyfin app and enter ${url} as the server.\nWant something added? Request it at ${req} with the same login (2 movies + 1 season a week).\nYou can watch on up to 2 screens at once.` };
  } catch (e) { return { ok: false, msg: `Jellyfin said no: ${e.message}` }; }
}
module.exports = { weekly, recapLine, monthly, tickMonthly, schedule, addFriend };
