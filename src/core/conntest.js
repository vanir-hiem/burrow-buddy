// Connections page: one "does this work?" check per integration, plus when each last worked.
// Every check is read-only. Nothing posts, edits or restarts anything. Results are kept in state.json.
const fs = require('fs');
const config = require('./config');
const store = require('./store');

const RULES_CHANNEL = '000000000000000002';
const svcBase = (id) => { const s = (config.get().services || []).find(x => x.id === id); return s ? (s.web || s.url || '').replace(/\/(ping|api\/v1\/status|System\/Info\/Public)?$/, '').replace(/\/$/, '') : ''; };
const base = (id) => (config.get()[id]?.base || svcBase(id) || '').replace(/\/$/, '');

async function get(url, opts = {}) {
  const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(10000) });
  const body = await res.text(); let json = null; try { json = JSON.parse(body); } catch {}
  return { status: res.status, ok: res.ok, json, body };
}
const need = (name) => { const v = config.secret(name); if (!v) throw Object.assign(new Error('Not set up yet'), { notSet: true }); return v; };
const http = (r, what) => { if (r.status === 401 || r.status === 403) throw new Error(`${what} says the key is wrong`); if (!r.ok) throw new Error(`${what} answered ${r.status}`); return r; };

const CHECKS = {
  async jellyfin() { const r = http(await get(`${base('jellyfin')}/System/Info`, { headers: { 'X-Emby-Token': need('jellyfin') } }), 'Jellyfin'); return `Version ${r.json?.Version || '?'}`; },
  async jellyseerr() { http(await get(`${base('jellyseerr')}/api/v1/settings/main`, { headers: { 'X-Api-Key': need('jellyseerr') } }), 'Jellyseerr'); return 'Key accepted'; },
  async sonarr() { const r = http(await get(`${base('sonarr')}/api/v3/system/status`, { headers: { 'X-Api-Key': need('sonarr') } }), 'Sonarr'); return `Version ${r.json?.version || '?'}`; },
  async radarr() { const r = http(await get(`${base('radarr')}/api/v3/system/status`, { headers: { 'X-Api-Key': need('radarr') } }), 'Radarr'); return `Version ${r.json?.version || '?'}`; },
  async prowlarr() { const r = http(await get(`${base('prowlarr')}/api/v1/system/status`, { headers: { 'X-Api-Key': need('prowlarr') } }), 'Prowlarr'); return `Version ${r.json?.version || '?'}`; },
  async bazarr() { http(await get(`${base('bazarr')}/api/system/status`, { headers: { 'X-API-KEY': need('bazarr') } }), 'Bazarr'); return 'Key accepted'; },
  async qbittorrent() {
    const b = (config.get().qbittorrent?.base || '').replace(/\/$/, ''); if (!b) throw Object.assign(new Error('Add the Web UI address under General first'), { notSet: true });
    const r = await get(`${b}/api/v2/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Referer: b }, body: new URLSearchParams({ username: config.get().qbittorrent?.user || 'admin', password: need('qbittorrent') }) });
    if (!/Ok/i.test(r.body)) throw new Error('qBittorrent refused the password'); return 'Signed in';
  },
  async discord() {
    const r = http(await get('https://discord.com/api/v10/users/@me', { headers: { Authorization: `Bot ${need('discord')}` } }), 'Discord');
    return `Signed in as ${r.json?.username || 'the bot'} (read only)`;
  },
  async butlerWebhook() { const r = http(await get(need('butlerWebhook')), 'Discord'); return `Webhook "${r.json?.name || '?'}" in channel ${r.json?.channel_id || '?'}`; },
  async achievementsWebhook() { const r = http(await get(need('achievementsWebhook')), 'Discord'); return `Webhook "${r.json?.name || '?'}" in channel ${r.json?.channel_id || '?'}`; },
  async announceWebhook() { const r = http(await get(need('announceWebhook')), 'Discord'); return `Webhook "${r.json?.name || '?'}" in channel ${r.json?.channel_id || '?'}`; },
  async eventsWebhook() { const r = http(await get(need('eventsWebhook')), 'Discord'); return `Webhook "${r.json?.name || '?'}" in channel ${r.json?.channel_id || '?'}`; },
  async pvmWebhook() { const r = http(await get(need('pvmWebhook')), 'Discord'); return `Webhook "${r.json?.name || '?'}" in channel ${r.json?.channel_id || '?'}`; },
  async skillingWebhook() { const r = http(await get(need('skillingWebhook')), 'Discord'); return `Webhook "${r.json?.name || '?'}" in channel ${r.json?.channel_id || '?'}`; },
  async womCode() { need('womCode'); const id = config.get().wom?.groupId; if (!id) throw new Error('No clan group ID set'); const r = http(await get(`https://api.wiseoldman.net/v2/groups/${id}`), 'Wise Old Man'); return `Saved for ${r.json?.name || 'the group'} (checked when you first run a week)`; },
  async temple() {
    const rsn = config.get().owner?.rsn; if (!rsn) throw Object.assign(new Error('Add your RSN under General'), { notSet: true });
    const r = http(await get(`https://templeosrs.com/api/player_info.php?player=${encodeURIComponent(rsn)}`), 'TempleOSRS');
    if (r.json?.error) throw new Error('Temple doesn\'t know this player yet. Add them on templeosrs.com'); return 'Temple knows you';
  },
  async runelite() {
    const d = config.get().paths?.runelite; if (!d) throw Object.assign(new Error('Not set up yet'), { notSet: true });
    if (!fs.existsSync(require('path').join(d, 'profiles2'))) throw new Error('That isn\'t a RuneLite folder (no profiles2 inside)');
    const v = require('../watchers/runelite').view(); if (v.error) throw new Error(v.error);
    return v.shotsDir && fs.existsSync(v.shotsDir) ? 'Timers and screenshots found' : 'Timers found, no screenshots folder yet';
  },
  async githubToken() {
    const r = await get('https://api.github.com/repos/vanir-hiem/bidoof-buddy', { headers: { Authorization: `Bearer ${need('githubToken')}`, 'User-Agent': 'BidoofBuddy' } });
    if (r.status === 401) throw new Error('GitHub says the token is wrong or expired'); if (r.status === 404 || r.status === 403) throw new Error('The token can\'t see the bidoof-buddy repo. Give it Contents: read on that repo');
    if (!r.ok) throw new Error(`GitHub answered ${r.status}`); return 'Can read the bidoof-buddy repo';
  },
  async rulesWebhook() {
    const r = http(await get(need('rulesWebhook')), 'Discord');
    if (r.json?.channel_id !== RULES_CHANNEL) throw new Error(`This webhook posts to a different channel (${r.json?.channel_id}), not #rules-and-access`);
    return `Webhook "${r.json?.name || '?'}" posts to #rules-and-access`;
  },
  async notion() {
    const r = http(await get('https://api.notion.com/v1/users/me', { headers: { Authorization: `Bearer ${need('notion')}`, 'Notion-Version': '2022-06-28' } }), 'Notion');
    const hubId = config.get().notion?.hubPage || '00000000000000000000000000000001';
    const p = await get(`https://api.notion.com/v1/pages/${hubId}`, { headers: { Authorization: `Bearer ${need('notion')}`, 'Notion-Version': '2022-06-28' } });
    if (p.status === 404) throw new Error('Key works, but the hub page isn\'t shared with it (••• → Connections)');
    return `Signed in as ${r.json?.name || 'the integration'}, hub page shared`;
  },
  async twitchClientId() { return CHECKS.twitchSecret(); },
  async twitchSecret() {
    const r = await get('https://id.twitch.tv/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: need('twitchClientId'), client_secret: need('twitchSecret'), grant_type: 'client_credentials' }) });
    if (!r.ok) throw new Error('Twitch refused the client ID or secret'); return 'Client ID and secret accepted';
  },
  async uptimerobot() {
    const r = await get('https://api.uptimerobot.com/v2/getAccountDetails', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ api_key: need('uptimerobot'), format: 'json' }) });
    if (r.json?.stat !== 'ok') throw new Error('UptimeRobot refused the key'); return `${r.json.account?.up_monitors ?? '?'} monitors up`;
  },
  async ntfy() { need('ntfy'); const r = await require('./notify').ntfyTest(); if (r && r.ok === false) throw new Error(r.msg || 'ntfy did not accept it'); return 'Test alert sent to your phone'; },
  async wom() {
    const rsn = config.get().owner?.rsn; if (!rsn) throw Object.assign(new Error('Add your RSN under General'), { notSet: true });
    const r = http(await get(`https://api.wiseoldman.net/v2/players/${encodeURIComponent(rsn)}`), 'Wise Old Man'); return `Tracking ${r.json?.displayName || rsn}`;
  },
  async backups() { return folder(config.get().paths?.backups, 'Backups folder'); },
  async fangame() { return folder(config.get().paths?.fangame, 'Fangame folder'); },
  async wishlist() { const f = config.get().paths?.wishlist; if (!f) throw Object.assign(new Error('Not set up yet'), { notSet: true }); if (!fs.existsSync(f)) throw new Error('Can\'t find that file'); return 'File found'; }
};
function folder(p, label) {
  if (!p) throw Object.assign(new Error('Not set up yet'), { notSet: true });
  if (!fs.existsSync(p)) throw new Error(`Can't find the ${label.toLowerCase()}`);
  return `${fs.readdirSync(p).length} items inside`;
}

const all = () => store.get('connStatus', {});
async function test(id) {
  if (!CHECKS[id]) return { ok: false, msg: 'No check for this one yet' };
  const prev = all()[id] || {};
  let res;
  try { res = { ok: true, msg: await CHECKS[id](), at: Date.now(), lastOk: Date.now() }; }
  catch (e) { res = { ok: false, notSet: !!e.notSet, msg: e.name === 'TimeoutError' ? 'No answer within 10 seconds' : /fetch failed/i.test(e.message) ? 'Couldn\'t reach it (is it running?)' : e.message, at: Date.now(), lastOk: prev.lastOk || null }; }
  store.set('connStatus', { ...all(), [id]: res });
  return res;
}
async function testAll(ids) { const out = {}; await Promise.all(ids.map(async id => { out[id] = await test(id); })); return out; }
const AUTO = Object.keys(CHECKS).filter(k => k !== 'ntfy' && k !== 'twitchClientId'); // ntfy's check sends a real phone alert
module.exports = { test, testAll: (ids) => testAll(ids || AUTO), all };
