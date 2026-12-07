// Settings live in %APPDATA%/burrow-buddy/settings.json (copied from %APPDATA%/bidoof-buddy on first start, see main.js). Secrets (API keys, tokens, passwords) are encrypted with
// Windows DPAPI through Electron's safeStorage and stored separately in secrets.bin, never in plain text.
const { app, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');

const LAN = 'http://127.0.0.1';
const DEFAULTS = {
  owner: { rsn: 'Adventurer', accountType: 'ironman', discordName: '' },
  quietHours: { enabled: true, start: 23, end: 8, allowOutages: true },
  muted: false,
  toasts: true,
  wear: { hat: null, glasses: null, seasonal: true },
  ui: { banners: true, calm: false, textSize: 'normal', trayPopover: true }, // Settings → Appearance
  // 0.11.0 desktop mascot (0.13.0: your own character, or your real look) built from the game files RuneLite keeps (Settings → Appearance → Mascot).
  // 0.12.0: kind 'char' = your own character (levels and gear from Discord play time); rest = rest animations he takes turns with.
  mascot: { kind: 'char', setup: '', look: 'pixel', size: 'M', face: 20, every: '3-8', extras: ['dance', 'jig', 'yawn', 'laugh', 'flex', 'shrug', 'cheer'], rest: ['sit'], restEvery: '10', restAfter: 5 },
  // 0.14.0 built-in browser (Settings › Links). 'app' opens in More › Browser, 'browser' in the normal web browser.
  links: { browser: true, wiki: 'app', osrs: 'browser', other: 'browser', shift: true, persist: false,
    quick: [{ name: 'Wiki', url: 'https://oldschool.runescape.wiki/' }, { name: 'GE prices', url: 'https://prices.runescape.wiki/osrs/' },
      { name: 'Collection log', url: 'https://oldschool.runescape.wiki/w/Collection_log' }, { name: 'Quests', url: 'https://oldschool.runescape.wiki/w/Quests/List' }] },
  // 0.16.0 Clan link: serve = this PC answers clanmates' apps (owner); url + discord = where a clanmate's app asks (code is the 'clanLinkCode' secret)
  clanLink: { serve: false, url: '', discord: '' },
  pollSeconds: 60,
  mode: null, // 'owner' runs the server watchers, 'friend' is the clanmate edition. Asked on first run.
  autoHeal: { enabled: true, afterMinutes: 5, cooldownMinutes: 30, skip: ['qbittorrent', 'vlcstream', 'protonvpn'] },
  publicUrl: 'https://example.duckdns.org',
  duckdnsHost: 'example.duckdns.org',
  requestsUrl: 'https://requests.example.duckdns.org',
  friendTimeoutSec: 45, // the public address loops through the router from Homebase and can stall ~15 s
  ntfy: { server: 'https://ntfy.sh', afterMinutes: 3 }, // phone alerts; the topic is stored encrypted as the 'ntfy' secret
  // Burrow Buddy on your phone (Settings → Connections → Phone). Listens on 127.0.0.1 only; Caddy serves the address over HTTPS.
  // The PIN is stored encrypted as the 'phonePin' secret (scrypt hash), paired phones in state.json (token hashes only).
  phone: { enabled: false, port: 8737, address: 'https://buddy.example.duckdns.org' },
  streamsBackup: 'C:\\Users\\you\\Burrow Backups\\Streams',
  paths: {
    backups: 'D:\\Backups\\Burrow',
    wishlist: path.join(process.env.USERPROFILE || 'C:\\Users\\you', 'Desktop', 'The Burrow', 'server stuff.txt'),
    apps: 'D:\\Apps',
    runelite: path.join(process.env.USERPROFILE || 'C:\\Users\\you', '.runelite'),
    fangame: path.join(process.env.USERPROFILE || 'C:\\Users\\you', 'Desktop', 'Pokemon Fangame'),
    caddyfile: path.join(process.env.USERPROFILE || 'C:\\Users\\you', 'Desktop', 'The Burrow', 'services', 'Caddy', 'Caddyfile'),
    serverDoc: path.join(process.env.USERPROFILE || 'C:\\Users\\you', 'Desktop', 'The Burrow', 'Bidoof Buddy', 'The Burrow Server Master Reference.docx')
  },
  disk: { watch: ['C', 'D'], warnGB: 100 },
  // Each service: how to tell it's up, and what the one-click restart does.
  // restart.kind: 'api' (ask the app to restart itself), 'cmd' (run a .cmd/.bat), 'exe' (kill + relaunch a program).
  services: [
    { id: 'jellyfin', name: 'Jellyfin', url: `${LAN}:8096/theburrow/System/Info/Public`, web: `${LAN}:8096/theburrow/web/`,
      restart: { kind: 'api', method: 'POST', path: `${LAN}:8096/theburrow/System/Restart`, keyHeader: 'X-Emby-Token', key: 'jellyfin',
        fallbackExe: 'C:\\Program Files\\Jellyfin\\Server\\jellyfin-windows-tray\\Jellyfin.Windows.Tray.exe' } },
    { id: 'jellyseerr', name: 'Jellyseerr', url: `${LAN}:5055/api/v1/status`, web: 'https://requests.example.duckdns.org', restart: { kind: 'cmd', file: 'D:\\Apps\\Restart-Web-Access.cmd' } },
    { id: 'sonarr', name: 'Sonarr', url: `${LAN}:8989/ping`, web: `${LAN}:8989/`,
      restart: { kind: 'api', method: 'POST', path: `${LAN}:8989/api/v3/system/restart`, keyHeader: 'X-Api-Key', key: 'sonarr', fallbackExe: 'D:\\Apps\\Start-Sonarr.cmd' } },
    { id: 'radarr', name: 'Radarr', url: `${LAN}:7878/ping`, web: `${LAN}:7878/`,
      restart: { kind: 'api', method: 'POST', path: `${LAN}:7878/api/v3/system/restart`, keyHeader: 'X-Api-Key', key: 'radarr', fallbackExe: 'D:\\Apps\\Start-Radarr.cmd' } },
    { id: 'prowlarr', name: 'Prowlarr', url: `${LAN}:9696/ping`, web: `${LAN}:9696/`,
      restart: { kind: 'api', method: 'POST', path: `${LAN}:9696/api/v1/system/restart`, keyHeader: 'X-Api-Key', key: 'prowlarr', fallbackExe: 'D:\\Apps\\Start-Prowlarr.cmd' } },
    { id: 'bazarr', name: 'Bazarr', url: `${LAN}:6767/`, web: `${LAN}:6767/`,
      restart: { kind: 'api', method: 'POST', path: `${LAN}:6767/api/system?action=restart`, keyHeader: 'X-API-KEY', key: 'bazarr', fallbackExe: 'D:\\Apps\\Start-Bazarr.cmd' } },
    { id: 'flaresolverr', name: 'FlareSolverr', url: `${LAN}:8191/`, restart: { kind: 'cmd', file: 'D:\\Apps\\Start-FlareSolverr.cmd' } },
    { id: 'ersatztv', name: 'ErsatzTV (24/7 Throwbacks)', url: `${LAN}:8409/iptv/channels.m3u`, web: `${LAN}:8409/`,
      restart: { kind: 'cmd', file: 'D:\\Apps\\Fix-ErsatzTV-Startup.cmd' } },
    { id: 'caddy', name: 'Caddy (HTTPS)', process: 'caddy.exe', restart: { kind: 'cmd', file: 'D:\\Apps\\Restart-Web-Access.cmd' } },
    { id: 'boottasks', name: 'Boot tasks (Task Scheduler → Burrow)', schedTasks: { path: '\\Burrow\\', expect: 6 }, restart: { kind: 'cmd', file: 'D:\\Apps\\Restart-Boot-Tasks.cmd' } },
    { id: 'qbittorrent', name: 'qBittorrent', process: 'qbittorrent.exe',
      restart: { kind: 'exe', image: 'qbittorrent.exe', file: 'C:\\Program Files\\qBittorrent\\qbittorrent.exe' } },
    { id: 'protonvpn', name: 'ProtonVPN', processMatch: 'proton.?vpn', restart: { kind: 'cmd', file: 'D:\\Apps\\Start-ProtonVPN.cmd' } },
    { id: 'vlcstream', name: 'Discord stream (VLC)', process: 'vlc.exe', restart: { kind: 'cmd', file: 'D:\\Apps\\Setup-Discord-Stream.cmd' } },
    { id: 'helper', name: 'Burrow helper (live TV resume)', cmdMatch: 'clear-live-resume', restart: { kind: 'cmd', file: 'D:\\Apps\\Restart-Burrow-Helper.cmd' } },
    { id: 'duckdns', name: 'DuckDNS updater', logFresh: { file: path.join(process.env.USERPROFILE || 'C:\\Users\\you', 'Desktop', 'The Burrow', 'services', 'DuckDNS', 'duckdns.log'), minutes: 12, ok: '\\bOK\\s*$' }, restart: { kind: 'cmd', file: 'D:\\Apps\\Restart-DuckDNS.cmd' } }
  ],
  jellyfin: { base: `${LAN}:8096/theburrow` },
  jellyseerr: { base: `${LAN}:5055` },
  sonarr: { base: `${LAN}:8989` },
  radarr: { base: `${LAN}:7878` },
  qbittorrent: { base: '', user: 'admin' }, // optional: Web UI address, e.g. http://127.0.0.1:8080
  discord: { guildId: '000000000000000001', generalChannel: '000000000000000048', ticketsChannelName: 'tickets',
    logChannelName: 'log-channel', streamAlertsChannelName: 'stream-alerts', homiesRoleName: 'homies',
    watchBots: ['burrow bot', 'Pingcord', 'Wise Old Man', 'Burrow_tv', 'Lofi Boy'], quietDays: 4 },
  wom: { groupId: 0 },
  twitch: { login: '' },
  wellness: { breakMinutes: 60, waterMinutes: 90, fangameApps: ['GameMaker.exe', 'Unity.exe'], bedtimeHour: 1 },
  clan: { birthdays: [], shoutoutHour: 10, overrides: {}, banners: {} }, // notion: { hubPage, todosDb } and posts: { ranking } can override the built-in IDs
  iron: { choresReminderHour: 19, clogGoals: [], goals: [] },
  // 0.19.0 Hub mode (Settings › Hub): the smart home screen on the TV above the desk. Secrets: hueKey, sonyPsk:<tv>,
  // ps4Cred, blinkAuth (tokens only, never the password), calUrl:<person> (Google Calendar secret iCal addresses).
  home: { enabled: false, display: null, nightAt: '00:30', view: 'household', care: true,
    auto: { patioSun: true, lightsFollow: true, leftOn: true, ps4Nudge: true, welcome: true },
    people: [{ id: 'alex', name: 'Alex', color: '#e0a35a', ip: '' }, { id: 'sam', name: 'Sam', color: '#5fcf5f', ip: '' }],
    tvs: [{ id: 'living', name: 'Living room TV', room: 'Living room', ip: '', jfDevice: '' }, { id: 'bedroom', name: 'Bedroom TV', room: 'Bedroom', ip: '', jfDevice: '' }],
    ps4: { ip: '', room: 'Living room' }, hue: { ip: '', id: '', room: 'Living room' }, rooms: ['Living room', 'Patio', 'Bedroom'],
    cameraRooms: {}, lightRooms: {}, weather: { place: null, units: 'f', alerts: true }, dismissed: [], pcRoom: 'Living room', patioBri: 40,
    scenes: { movieRoom: 'Living room' } }
};

let file, secretFile, cfg, secrets = {};
function merge(base, over) {
  if (over === null) return null; // 0.13.0: null clears a saved list or group (Back to the defaults)
  if (Array.isArray(base)) return Array.isArray(over) ? over : base;
  if (base && typeof base === 'object') {
    const out = { ...base };
    for (const k of Object.keys(over || {})) out[k] = merge(base[k], over[k]);
    return out;
  }
  return over === undefined ? base : over;
}
function init() {
  const dir = app.getPath('userData');
  file = path.join(dir, 'settings.json'); secretFile = path.join(dir, 'secrets.bin');
  let saved = {};
  try { saved = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  cfg = merge(DEFAULTS, saved);
  // Services merge by id, so new health checks reach people who already saved their settings.
  if (Array.isArray(saved.services)) {
    const byId = Object.fromEntries(saved.services.map(x => [x.id, x]));
    cfg.services = [...DEFAULTS.services.map(d => byId[d.id] ? { ...d, ...byId[d.id], cmdMatch: d.cmdMatch, logFresh: d.logFresh, restart: (!byId[d.id].restart || byId[d.id].restart.kind === 'none') ? d.restart : { ...d.restart, ...byId[d.id].restart } } : d),
      ...saved.services.filter(x => !DEFAULTS.services.some(d => d.id === x.id))];
  }
  try {
    const raw = fs.readFileSync(secretFile);
    secrets = JSON.parse(safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(raw) : raw.toString('utf8'));
  } catch { secrets = {}; }
  return cfg;
}
function get() { return cfg; }
function save(patch) {
  cfg = merge(cfg, patch);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2));
  return cfg;
}
function secret(name) { return secrets[name] || ''; }
function setSecrets(patch) {
  for (const [k, v] of Object.entries(patch)) { if (v === null || v === '') delete secrets[k]; else secrets[k] = String(v); }
  const json = JSON.stringify(secrets);
  fs.writeFileSync(secretFile, safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(json) : Buffer.from(json));
}
function secretNames() { return Object.keys(secrets); }
// Nightly copy of settings.json (never secrets.bin) into userData/backups, keeping the last 14.
// Restoring is manual: copy a file back over settings.json while Burrow Buddy is closed.
const KEEP = 14;
function backupDir() { return path.join(path.dirname(file), 'backups'); }
function backups() {
  const dir = backupDir(); let list = [];
  try { list = fs.readdirSync(dir).filter(f => /^settings-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse(); } catch {}
  const last = list[0] ? fs.statSync(path.join(dir, list[0])).mtimeMs : null;
  return { folder: dir, count: list.length, keep: KEEP, last };
}
function backup(force) {
  if (!file || !fs.existsSync(file)) return backups();
  const dir = backupDir(); fs.mkdirSync(dir, { recursive: true });
  const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const out = path.join(dir, `settings-${day}.json`);
  if (force || !fs.existsSync(out)) fs.copyFileSync(file, out);
  const old = fs.readdirSync(dir).filter(f => /^settings-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse().slice(KEEP);
  for (const f of old) { try { fs.unlinkSync(path.join(dir, f)); } catch {} }
  return backups();
}
module.exports = { init, get, save, secret, setSecrets, secretNames, backup, backups, DEFAULTS };
