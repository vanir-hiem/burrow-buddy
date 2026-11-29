const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ago = (t) => { if (!t) return 'never'; const m = Math.round((Date.now() - (typeof t === 'number' ? t : Date.parse(t))) / 60000); if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); if (h < 48) return `${h} h ago`; return `${Math.round(h / 24)} days ago`; };
const when = (t) => new Date(t).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const data = {};

// tabs
function showTab(t) {
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('.tab').forEach(s => s.classList.toggle('on', s.id === `tab-${t}`));
  if (t === 'settings') loadSettings();
  if (t === 'stream') api.invoke('preflight').then(() => {});
}
document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
api.onTab(showTab);

// ---------- renderers ----------
const R = {
  services(list) {
    $('#lights').innerHTML = list.map(s => `<div class="light"><div class="top"><span class="dot ${s.state}"></span>${esc(s.name)}</div>
      <div class="detail">${esc(s.detail || '')}${s.checkedAt ? ` · ${ago(s.checkedAt)}` : ''}</div>
      <div class="btns">${s.restartable ? `<button class="small" data-restart="${s.id}">Restart</button>` : ''}${s.web ? `<button class="small ghost" data-open="${s.id}">Open</button>` : ''}</div></div>`).join('');
    const up = list.filter(s => s.state === 'up').length, known = list.filter(s => s.state !== 'unknown').length;
    $('#foot').textContent = `${up}/${known} services up`;
  },
  problems(list) {
    $('#problems').innerHTML = list.length ? list.map(p => `<div class="problem"><div><b>${esc(p.title)}</b><div class="muted">${esc(p.message)} · since ${ago(p.since)}</div></div>
      <div>${(p.actions || []).filter(a => a.id !== 'open-panel').map(a => `<button class="small" data-act="${esc(a.id)}">${esc(a.label)}</button>`).join(' ')}</div></div>`).join('')
      : `<div class="allgood">✅ All green. Bidoof is napping on the job.</div>`;
  },
  feed(list) {
    const li = (f) => `<li class="${f.level}"><small>${ago(f.t)}</small><b>${esc(f.title)}</b> ${esc(f.message)}</li>`;
    $('#feed').innerHTML = list.length ? list.slice(0, 40).map(li).join('') : '<li class="muted">Nothing yet.</li>';
  },
  system(s) {
    const disks = (s.disks || []).map(d => { const pct = Math.round(100 * d.usedGB / (d.usedGB + d.freeGB)); return `<div><b>${d.name}:</b> ${Math.round(d.freeGB)} GB free <div class="bar"><i style="width:${pct}%"></i></div></div>`; }).join('');
    const b = s.backup ? (s.backup.error ? esc(s.backup.error) : `${esc(s.backup.file)} (${ago(s.backup.at)})`) : 'checking…';
    const dns = s.dns ? (s.dns.publicIp ? `${s.dns.resolved.join(', ') || '?'} ${s.dns.resolved.includes(s.dns.publicIp) ? '✅ matches' : `⚠️ your IP is ${s.dns.publicIp}`}` : 'could not read public IP') : 'checking…';
    const cert = s.cert ? (s.cert.ok ? `✅ valid, ${s.cert.days} days left · HTTP ${s.cert.status}` : `⚠️ ${esc(s.cert.err || s.cert.status)}`) : 'checking…';
    $('#sysinfo').innerHTML = `${disks}<p><b>Last backup:</b> ${b}</p><p><b>DuckDNS:</b> ${dns}</p><p><b>Friend URL:</b> ${cert}</p>`;
  },
  media(m) {
    $('#nowplaying').innerHTML = m.nowPlaying?.length ? `<table>${m.nowPlaying.map(p => `<tr><td><b>${esc(p.user)}</b></td><td>${esc(p.title)}</td><td class="muted">${esc(p.client)}${p.paused ? ' · paused' : ''}${p.transcoding ? ' · transcoding' : ''}</td></tr>`).join('')}</table>`
      : `<p class="muted">${m.lastError?.['jellyfin-sessions'] ? esc(m.lastError['jellyfin-sessions']) : 'Nobody is watching right now.'}</p>`;
    $('#pending').innerHTML = m.pending?.length ? `<table>${m.pending.map(r => `<tr><td><b>${esc(r.who)}</b></td><td>${esc(r.title)}${r.seasons?.length ? ` <span class="muted">S${r.seasons.join(', S')}</span>` : ''}</td><td><button class="small" data-approve="${r.id}">Approve</button></td></tr>`).join('')}</table>`
      : `<p class="muted">${m.lastError?.jellyseerr ? esc(m.lastError.jellyseerr) : 'No requests waiting.'}</p>`;
    const w = m.wishlist || [];
    $('#wishlist').innerHTML = w.length ? w.map(i => `<span class="chip ${i.found ? 'yes' : ''}" title="${esc(i.match || i.note || '')}">${i.found ? '✓ ' : ''}${esc(i.title)}</span>`).join('') + `<p class="muted" style="width:100%">${w.filter(i => i.found).length} of ${w.length} on the server${data.cfgSecrets && !data.cfgSecrets.includes('jellyfin') ? ' · add the Jellyfin key to check' : ''}</p>` : '<p class="muted">Loading…</p>';
  },
  discord(d) {
    const last = d.lastGeneral ? ago(d.lastGeneral) : 'unknown';
    $('#dcinfo').innerHTML = d.error ? `<p class="muted">${esc(d.error)}</p>` :
      `<p>${d.connected ? '🟢 Connected' : '🔴 Disconnected'}${d.memberCount ? ` · ${d.memberCount} members` : ''}</p><p><b>Last #general message:</b> ${last}</p>${d.botsOffline?.length ? `<p>⚠️ Offline bots: ${esc(d.botsOffline.join(', '))}</p>` : '<p class="muted">All watched bots online.</p>'}`
      + (d.events?.length ? `<h3 style="margin-top:12px">Scheduled events</h3><table>${d.events.map(e => `<tr><td>${esc(e.name)}</td><td class="muted">${when(e.start)}${e.end ? ` → ${when(e.end)}` : ''}</td></tr>`).join('')}</table>` : '');
  },
  wom(w) {
    const comps = w.competitions || [];
    $('#competitions').innerHTML = comps.length ? comps.map(c => `<div style="margin-bottom:12px"><div class="comp-head">${CLAN_ICON(c.title + ' ' + (c.metric || '')) ? `<img src="${CLAN_ICON(c.title + ' ' + (c.metric || ''))}" alt="">` : ''}<div><b>${esc(c.kind)}: ${esc(c.title)}</b><div class="muted">${c.ongoing ? '🟢 live now' : c.ended ? 'ended' : 'upcoming'} · ends ${when(c.endsAt)} · <a class="lnk" data-url="https://wiseoldman.net/competitions/${c.id}">leaderboard</a></div></div></div>
      ${c.top.length ? `<table>${c.top.map((p, i) => `<tr><td>${['🥇', '🥈', '🥉', '4', '5'][i]}</td><td>${esc(p.name)}</td><td>${p.gained.toLocaleString()}</td></tr>`).join('')}</table>` : '<p class="muted">No gains yet.</p>'}
      ${c.ended && c.top[0] ? `<button class="small" data-copy="/temprole add @${esc(c.top[0].name)} 7d ${c.kind} Champion">Copy crown command</button>` : ''}</div>`).join('')
      : `<p class="muted">${w.error ? esc(w.error) : 'No current competitions.'}</p>`;
    const mem = w.members || [];
    $('#members').innerHTML = mem.length ? `<table><tr><th>Member</th><th>In clan</th><th>Eligible for</th></tr>${mem.map(m => `<tr><td>${esc(m.name)} <span class="muted">${esc(m.type || '')}</span></td><td>${m.days} days</td><td>${m.suggested === 'opal' ? '<span class="muted">opal</span>' : `<b>${esc(m.suggested)}</b>`}</td></tr>`).join('')}</table>` : `<p class="muted">${esc(w.error || 'Loading…')}</p>`;
    $('#achievements').innerHTML = (w.achievements || []).length ? w.achievements.map(a => `<li class="cheer"><small>${ago(a.at)}</small><b>${esc(a.who)}</b> ${esc(a.name)}</li>`).join('') : '<li class="muted">None yet.</li>';
    const p = w.player;
    $('#iron-sub').textContent = p ? `${p.name} · ${p.type || ''} · total ${p.total ?? '?'} · combat ${p.combat ?? '?'}` : '';
    $('#iron').innerHTML = p ? `<div class="cards2"><div><h3>Lowest skills</h3><table>${p.lowest.map(s => `<tr><td>${esc(s.skill)}</td><td>${s.level}</td></tr>`).join('')}</table></div>
      <div><h3>Top bosses</h3><table>${(p.topBosses || []).map(b => `<tr><td>${esc(b.boss)}</td><td>${b.kills}</td></tr>`).join('') || '<tr><td class="muted">No boss kills tracked yet</td></tr>'}</table></div></div>
      <h3>Bidoof's ironman advice</h3><ul>${(w.tips || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul><p class="muted">WOM last updated ${ago(p.updated)}.</p>` : `<p class="muted">${esc(w.error || 'Loading your Wise Old Man stats…')}</p>`;
  },
  stream(s) {
    $('#preflight').innerHTML = (s.preflight || []).map(p => `<div class="pf">${p.auto ? (p.ok ? '✅' : '⬜') : `<input type="checkbox" data-pf="${p.id}" ${localStorage.getItem('pf.' + p.id) === '1' ? 'checked' : ''}>`} ${esc(p.label)}<span class="note">${esc(p.note || '')}</span></div>`).join('');
    $('#twitch').innerHTML = s.error && !s.live ? `<p class="muted">${esc(s.error)}</p>` : s.live
      ? `<div class="stat"><b>🔴 LIVE</b><span>${esc(s.game)}</span></div><div class="stat"><b>${s.viewers}</b><span>viewers</span></div><p>${esc(s.title)}</p><p class="muted">Started ${ago(s.startedAt)}</p>`
      : `<p class="muted">Offline. I check Twitch while OBS is open.</p>`;
  },
  wellness(w) {
    $('#fangame-saves').textContent = w.savesToday ? `💾 ${w.savesToday} fangame save${w.savesToday > 1 ? 's' : ''} today` : 'No fangame saves yet today.';
    $('#care').innerHTML = `<div class="stat"><b>${w.happiness}%</b><span>happiness</span></div><div class="stat"><b>${w.streak}</b><span>day fangame streak</span></div><div class="stat"><b>${w.fangameToday}</b><span>fangame minutes today</span></div><div class="stat"><b>${w.activeMins}</b><span>minutes active</span></div>`;
  },
  wear(w) { data.wear = w; renderWear(); },
  monthly(m) {
    $('#month').textContent = m.month;
    $('#monthly').innerHTML = m.items.map(i => `<label class="check"><input type="checkbox" data-month="${i.i}" ${i.done ? 'checked' : ''}> ${esc(i.label)}</label>`).join('');
  },
  recap(r) {
    if (!r) return;
    const j = r.jellyfin;
    $('#recap').innerHTML = `<p class="muted">${when(r.from)} → ${when(r.to)}</p>
      <div class="card"><h3>🎬 The Burrow</h3><div class="stat"><b>${j.hours}</b><span>hours watched</span></div><div class="stat"><b>${j.movies}</b><span>movies added</span></div><div class="stat"><b>${j.episodes}</b><span>episodes added</span></div><div class="stat"><b>${j.requests}</b><span>requests</span></div>
        ${j.topWatcher ? `<p>🏆 Top watcher: <b>${esc(j.topWatcher.who)}</b> (${j.topWatcher.hrs} h)${j.topTitle ? ` · most watched: <b>${esc(j.topTitle)}</b>` : ''}</p>` : ''}${j.newShows.length ? `<p>New shows: ${esc(j.newShows.join(', '))}</p>` : ''}</div>
      <div class="card"><h3>🩺 Health</h3><div class="stat"><b>${r.health.outages}</b><span>outages</span></div>${r.health.dFreeChangeGB != null ? `<div class="stat"><b>${r.health.dFreeChangeGB >= 0 ? '+' : ''}${Math.round(r.health.dFreeChangeGB)} GB</b><span>D: free space change</span></div>` : ''}
        ${r.health.worst.length ? `<p class="muted">Lowest uptime: ${r.health.worst.map(w => `${esc(w.id)} ${w.pct}%`).join(' · ')}</p>` : ''}</div>
      <div class="cards2"><div class="card"><h3>⚔️ Discord</h3><div class="stat"><b>${r.discord.joins}</b><span>new members</span></div><div class="stat"><b>${r.discord.messages}</b><span>messages</span></div></div>
      <div class="card"><h3>🔴 Stream</h3><div class="stat"><b>${r.stream.count}</b><span>streams</span></div><div class="stat"><b>${Math.round(r.stream.mins / 6) / 10}</b><span>hours live</span></div><div class="stat"><b>${r.stream.peak}</b><span>peak viewers</span></div></div></div>
      <p class="muted">Bidoof was fed or petted ${r.bidoof.care} times. He says thanks.</p>`;
  }
};
api.onData((topic, payload) => { data[topic] = payload; R[topic]?.(payload); });

// ---------- wardrobe ----------
let HATS = [], GLASSES = [];
function renderWear() {
  const w = data.wear || {};
  $('#hats').innerHTML = HATS.map(([id, l]) => `<span class="chip ${(w.hat || 'none') === id ? 'on' : ''}" data-hat="${id}">${esc(l)}</span>`).join('');
  $('#glasses').innerHTML = GLASSES.map(([id, l]) => `<span class="chip ${(w.glasses || 'none') === id ? 'on' : ''}" data-glasses="${id}">${esc(l)}</span>`).join('');
  $('#seasonal').checked = !!w.seasonal;
}
$('#seasonal').addEventListener('change', (e) => api.invoke('wear', { seasonal: e.target.checked }));

// ---------- clicks ----------
function alertNote(el, msg) { const n = document.createElement('div'); n.className = 'note'; n.textContent = msg; (el.closest('.body,.card,.light') || el.parentElement).appendChild(n); setTimeout(() => n.remove(), 12000); }
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-restart],[data-open],[data-act],[data-approve],[data-copy],[data-hat],[data-glasses]'); if (!t) return;
  if (t.dataset.restart) { const old = t.textContent; t.disabled = true; t.textContent = '…'; const r = await api.invoke('restart', t.dataset.restart); t.textContent = r.ok ? 'Done ✓' : 'Didn\'t work'; t.title = r.msg; if (!r.ok) alertNote(t, r.msg); setTimeout(() => { t.disabled = false; t.textContent = old; }, 6000); }
  if (t.dataset.open) api.invoke('action', `open:${t.dataset.open}`);
  if (t.dataset.act) api.invoke('action', t.dataset.act);
  if (t.dataset.approve) { t.disabled = true; const r = await api.invoke('approve', t.dataset.approve); t.textContent = r.ok ? 'Approved ✓' : 'Failed'; t.title = r.msg; }
  if (t.dataset.copy) { api.invoke('copy', t.dataset.copy); t.textContent = 'Copied ✓'; }
  if (t.dataset.hat) api.invoke('wear', { hat: t.dataset.hat === 'none' ? null : t.dataset.hat });
  if (t.dataset.glasses) api.invoke('wear', { glasses: t.dataset.glasses === 'none' ? null : t.dataset.glasses });
});
document.addEventListener('change', (e) => {
  if (e.target.dataset.month) api.invoke('monthly', { i: +e.target.dataset.month, done: e.target.checked }).then(R.monthly);
  if (e.target.dataset.pf) localStorage.setItem('pf.' + e.target.dataset.pf, e.target.checked ? '1' : '0');
});
$('#refresh').addEventListener('click', () => api.invoke('refresh'));
$('#pf-refresh').addEventListener('click', () => api.invoke('preflight').then(pf => R.stream({ ...(data.stream || {}), preflight: pf })));
$('#recap-now').addEventListener('click', async () => { const r = await api.invoke('recap'); R.recap(r); });
$('#do-feed').addEventListener('click', () => api.invoke('do', 'feed'));
$('#pet').addEventListener('click', () => api.invoke('do', 'pet'));
$('#cheer').addEventListener('click', () => api.invoke('do', 'cheer'));

// new friend
$('#nf-go').addEventListener('click', async () => {
  const username = $('#nf-user').value.trim(), password = $('#nf-pass').value;
  if (!username || !password) { $('#nf-out').innerHTML = '<p class="muted">Pick a username and a starter password.</p>'; return; }
  $('#nf-go').disabled = true;
  const r = await api.invoke('addFriend', { username, password });
  $('#nf-go').disabled = false;
  $('#nf-out').innerHTML = `<p>${esc(r.msg)}</p>` + (r.invite ? `<pre class="code" id="nf-invite">${esc(r.invite)}</pre><button class="small" id="nf-copy">Copy invite</button>` : '');
  $('#nf-copy')?.addEventListener('click', () => api.invoke('copy', r.invite));
});

// BOTW/SOTW draft
const nextSunday = (weeks = 0) => { const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7) + weeks * 7); return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }); };
$('#d-start').value = nextSunday(0); $('#d-end').value = nextSunday(1);
$('#d-go').addEventListener('click', async () => {
  const out = await api.invoke('draft', { kind: $('#d-kind').value, n: $('#d-n').value || '?', target: $('#d-target').value || '{BOSS}', compId: $('#d-comp').value || '{COMP_ID}', start: $('#d-start').value, end: $('#d-end').value, banner: $('#d-banner').value });
  $('#d-out').textContent = out;
});
$('#d-copy').addEventListener('click', () => { if ($('#d-out').textContent) api.invoke('copy', $('#d-out').textContent); });
$('#d-open').addEventListener('click', () => api.invoke('openUrl', 'https://discohook.app/'));

// ---------- settings ----------
const LABELS = { ntfy: 'ntfy topic (phone alerts)', uptimerobot: 'UptimeRobot API key (optional)', jellyfin: 'Jellyfin API key', jellyseerr: 'Jellyseerr API key', sonarr: 'Sonarr API key', radarr: 'Radarr API key', prowlarr: 'Prowlarr API key', bazarr: 'Bazarr API key', qbittorrent: 'qBittorrent Web UI password', discord: 'Discord bot token', twitchClientId: 'Twitch client ID', twitchSecret: 'Twitch client secret' };
let cfg = null;
async function loadSettings() {
  const r = await api.invoke('config'); cfg = r.config; data.cfgSecrets = r.secretsSet;
  $('#secrets').innerHTML = r.secretFields.map(f => `<label>${LABELS[f] || f}</label><input type="password" data-secret="${f}" placeholder="${r.secretsSet.includes(f) ? '•••••• saved (type to replace, or CLEAR to remove)' : 'not set'}">`).join('');
  $('#general').innerHTML = [
    ['owner.rsn', 'Your RSN (for ironman tips)'], ['publicUrl', 'Friend URL'], ['duckdnsHost', 'DuckDNS host'], ['jellyfin.base', 'Jellyfin address'], ['jellyseerr.base', 'Jellyseerr address'],
    ['sonarr.base', 'Sonarr address'], ['radarr.base', 'Radarr address'], ['qbittorrent.base', 'qBittorrent Web UI (optional)'], ['qbittorrent.user', 'qBittorrent user'],
    ['paths.backups', 'Backups folder'], ['paths.wishlist', 'Wishlist file'], ['disk.warnGB', 'Warn when free GB under'], ['twitch.login', 'Twitch channel'],
    ['paths.fangame', 'Fangame folder (saves count toward your streak)'], ['wellness.bedtimeHour', 'Bedtime nudge after (hour, 0-4)'], ['iron.choresReminderHour', 'Daily chores reminder (hour, 0-23)'],
    ['wellness.breakMinutes', 'Break reminder (minutes)'], ['wellness.waterMinutes', 'Water reminder (minutes)'], ['discord.quietDays', 'Quiet server nudge after (days)']
  ].map(([k, l]) => `<label>${l}</label><input data-cfg="${k}" value="${esc(k.split('.').reduce((o, p) => o?.[p], cfg) ?? '')}">`).join('');
  const ah = cfg.autoHeal;
  $('#autoheal').innerHTML = `<label>Restart things that stay down</label><input type="checkbox" id="ah-on" ${ah.enabled ? 'checked' : ''} style="flex:none;width:auto">
    <label>After (minutes down)</label><input id="ah-after" value="${ah.afterMinutes}"><label>Then wait before trying again (minutes)</label><input id="ah-cool" value="${ah.cooldownMinutes}">
    <div class="muted" style="grid-column:1/-1;font-size:12px">Bidoof only auto-restarts when your internet is up, and never touches ${esc(ah.skip.join(', '))}.</div>`;
  const q = cfg.quietHours;
  $('#quiet').innerHTML = `<label>Enabled</label><input type="checkbox" data-q="enabled" ${q.enabled ? 'checked' : ''} style="flex:none;width:auto">
    <label>From (hour, 0-23)</label><input data-q="start" value="${q.start}"><label>Until</label><input data-q="end" value="${q.end}">
    <label>Still alert on outages</label><input type="checkbox" data-q="allowOutages" ${q.allowOutages ? 'checked' : ''} style="flex:none;width:auto">`;
  $('#restarts').innerHTML = cfg.services.map((s, i) => {
    const r = s.restart || {};
    const val = r.kind === 'cmd' || r.kind === 'exe' ? r.file : r.kind === 'api' ? (r.fallbackExe || '') : '';
    const hint = r.kind === 'api' ? 'Restarts through its API (needs its key). Launch file if it is fully stopped:' : r.kind === 'none' ? 'No restart yet. Add a .cmd/.exe to enable:' : 'Runs:';
    return `<label>${esc(s.name)}</label><div><div class="muted" style="font-size:12px">${hint}</div><input data-restartcfg="${i}" value="${esc(val)}" placeholder="C:\\path\\to\\launch.cmd"></div>`;
  }).join('');
}
$('#ntfy-test').addEventListener('click', async () => { $('#ntfy-note').textContent = 'Sending…'; const r = await api.invoke('ntfyTest'); $('#ntfy-note').textContent = r.msg; });
$('#save-secrets').addEventListener('click', async () => {
  const patch = {}; document.querySelectorAll('[data-secret]').forEach(i => { if (i.value === 'CLEAR') patch[i.dataset.secret] = null; else if (i.value) patch[i.dataset.secret] = i.value.trim(); });
  const r = await api.invoke('saveSecrets', patch); $('#secrets-note').textContent = r.note; loadSettings();
});
$('#save-config').addEventListener('click', async () => {
  const patch = {};
  const setp = (path, v) => { const ks = path.split('.'); let o = patch; ks.slice(0, -1).forEach(k => o = o[k] = o[k] || {}); o[ks[ks.length - 1]] = v; };
  document.querySelectorAll('[data-cfg]').forEach(i => { const cur = i.dataset.cfg.split('.').reduce((o, p) => o?.[p], cfg); setp(i.dataset.cfg, typeof cur === 'number' ? Number(i.value) : i.value.trim()); });
  patch.autoHeal = { enabled: $('#ah-on').checked, afterMinutes: +$('#ah-after').value || 5, cooldownMinutes: +$('#ah-cool').value || 30 };
  patch.quietHours = { enabled: $('[data-q=enabled]').checked, start: +$('[data-q=start]').value, end: +$('[data-q=end]').value, allowOutages: $('[data-q=allowOutages]').checked };
  patch.services = cfg.services.map((s, i) => {
    const v = $(`[data-restartcfg="${i}"]`).value.trim(); const r = { ...(s.restart || {}) };
    if (r.kind === 'api') r.fallbackExe = v; else if (r.kind === 'cmd' || r.kind === 'exe') r.file = v; else if (v) { r.kind = /\.exe$/i.test(v) ? 'exe' : 'cmd'; r.file = v; r.image = /\.exe$/i.test(v) ? v.split('\\').pop() : undefined; }
    return { ...s, restart: r };
  });
  await api.invoke('saveConfig', patch); $('#config-note').textContent = 'Saved ✓'; setTimeout(() => $('#config-note').textContent = '', 3000);
});

api.invoke('config').then(r => { HATS = r.hats; GLASSES = r.glasses; data.cfgSecrets = r.secretsSet; renderLocked(r.locked); setMode(r.mode); renderWear(); });

// ---------- The Burrow guide ----------
(function burrowGuide() {
  const G = window.BURROW; if (!G) return;
  const btn = (b) => b.restart ? `<button class="small" data-restart="${b.restart}">${esc(b.label)}</button>`
    : b.url ? `<button class="small ghost" data-url="${esc(b.url)}">${esc(b.label)}</button>`
    : b.path ? `<button class="small ghost" data-path="${esc(b.path)}">${esc(b.label)}</button>`
    : b.script ? `<button class="small" data-script="${esc(b.script)}">${esc(b.label)}</button>`
    : b.refresh ? `<button class="small ghost" data-refresh="1">${esc(b.label)}</button>` : '';
  // sub-tabs
  document.querySelectorAll('#burrow-nav button').forEach(b => b.addEventListener('click', () => showSub(b.dataset.sub)));
  window.showSub = (s) => {
    document.querySelectorAll('#burrow-nav button').forEach(x => x.classList.toggle('on', x.dataset.sub === s));
    document.querySelectorAll('#tab-burrow .sub').forEach(x => x.classList.toggle('on', x.id === `sub-${s}`));
  };
  $('#b-url').textContent = G.friendUrl;
  $('#b-copy-url').addEventListener('click', (e) => { api.invoke('copy', G.friendUrl); e.target.textContent = 'Copied ✓'; });
  $('#b-open-url').addEventListener('click', () => api.invoke('openUrl', G.friendUrl));
  $('#b-req').textContent = G.requestsUrl;
  $('#b-copy-req').addEventListener('click', (e) => { api.invoke('copy', G.requestsUrl); e.target.textContent = 'Copied ✓'; });
  $('#b-open-req').addEventListener('click', () => api.invoke('openUrl', G.requestsUrl));
  $('#remote-warn').textContent = '⚠️ ' + G.remoteWarning;
  $('#b-todo').innerHTML = G.todo.map(t => `<div class="listrow" style="align-items:flex-start"><div><b>${esc(t.title)}</b><ol class="steps">${t.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>${t.url ? `<button class="small ghost" data-url="${esc(t.url)}">Open</button>` : ''}</div>`).join('');
  // fix a problem
  $('#fix-list').innerHTML = G.problems.map(p => `<details class="fix"><summary><span>${p.icon}</span>${esc(p.title)}</summary><div class="body">
    <p class="why"><b>Why:</b> ${esc(p.why)}</p><ol class="steps">${p.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    ${p.warn ? `<div class="warnbox">⚠️ ${esc(p.warn)}</div>` : ''}${p.buttons ? `<div class="row">${p.buttons.map(btn).join('')}</div>` : ''}</div></details>`).join('');
  // friends
  $('#friend-steps').innerHTML = G.friendSteps.map(s => `<li>${esc(s)}</li>`).join('');
  $('#friend-help').innerHTML = G.friendHelp.map(s => `<li>${esc(s)}</li>`).join('') + `<li>Watch: <b>${esc(G.friendUrl)}</b></li><li>Request: <b>${esc(G.requestsUrl)}</b></li>`;
  // live tv
  $('#live-about').textContent = G.live.about;
  $('#live-networks').innerHTML = G.live.networks.map(n => `<span class="chip yes">${esc(n)}</span>`).join('');
  $('#live-add').innerHTML = G.live.addSteps.map(s => `<li>${esc(s)}</li>`).join('');
  $('#live-new').textContent = '💡 ' + G.live.newNetwork;
  $('#live-discord').innerHTML = G.live.discordSteps.map(s => `<li>${esc(s)}</li>`).join('');
  // upkeep
  const wk = (() => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return d.toLocaleDateString('en-CA'); })();
  $('#weekly').innerHTML = G.weekly.map(([t, s], i) => `<label class="check"><input type="checkbox" data-weekly="${i}" ${localStorage.getItem(`wk.${wk}.${i}`) === '1' ? 'checked' : ''}> <span><b>${esc(t)}</b><br><span class="muted">${esc(s)}</span></span></label>`).join('');
  $('#theme-steps').innerHTML = G.theme.map(s => `<li>${esc(s)}</li>`).join('');
  $('#scripts').innerHTML = G.scripts.map(([f, d]) => `<div class="listrow"><div><b>${esc(f.replace('.cmd', ''))}</b><div class="muted">${esc(d)}</div></div><button class="small ghost" data-script="${esc(f)}">Run</button></div>`).join('');
  document.addEventListener('change', (e) => { if (e.target.dataset.weekly) localStorage.setItem(`wk.${wk}.${e.target.dataset.weekly}`, e.target.checked ? '1' : '0'); });
  // how it works
  $('#flow').innerHTML = G.flow.map((s, i) => `<div class="step"><div class="ic">${s.icon}</div><b>${i + 1}. ${esc(s.name)}</b><span>${esc(s.text)}</span></div>`).join('');
  $('#apps').innerHTML = G.apps.map(([n, d, u]) => `<div class="listrow"><div><b>${esc(n)}</b><div class="muted">${esc(d)}</div></div>${u ? `<button class="small ghost" data-url="${esc(u)}">Open</button>` : ''}</div>`).join('');
  $('#facts').innerHTML = `<div class="kv">${G.facts.map(([k, v]) => `<div>${esc(k)}</div><div>${esc(v)}</div>`).join('')}</div>`;
  $('#folders').innerHTML = G.folders.map(([n, p]) => `<div class="listrow"><div><b>${esc(n)}</b><div class="muted">${esc(p)}</div></div><button class="small ghost" data-path="${esc(p)}">Open</button></div>`).join('');
  // buttons used across the guide
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-url],[data-path],[data-script],[data-refresh]'); if (!t) return;
    if (t.dataset.url) api.invoke('openUrl', t.dataset.url);
    if (t.dataset.path) api.invoke('openPath', t.dataset.path);
    if (t.dataset.refresh) { api.invoke('refresh'); t.textContent = 'Checking… see Home'; }
    if (t.dataset.script) { const old = t.textContent; t.disabled = true; const r = await api.invoke('runScript', t.dataset.script); t.textContent = r.ok ? 'Started ✓' : 'Failed'; t.title = r.msg; setTimeout(() => { t.disabled = false; t.textContent = old; }, 5000); }
  });
})();

// Overview tiles: plain-language status built from the same data as the Home tab.
function burrowTiles() {
  if (!$('#b-tiles')) return;
  const svc = Object.fromEntries((data.services || []).map(s => [s.id, s]));
  const sys = data.system || {}, m = data.media || {};
  const tile = (label, value, hint, cls) => `<div class="tile ${cls}"><div class="label">${label}</div><div class="value">${value}</div><div class="hint">${hint}</div></div>`;
  const core = ['jellyfin', 'jellyseerr', 'sonarr', 'radarr', 'prowlarr', 'caddy'].map(id => svc[id]).filter(Boolean);
  const down = core.filter(s => s.state === 'down');
  const out = [];
  out.push(down.length ? tile('Server', `${down.length} app${down.length > 1 ? 's' : ''} down`, `${down.map(s => s.name).join(', ')}. See "Fix a problem".`, 'bad')
    : core.length ? tile('Server', 'Running smoothly', 'Jellyfin and the request apps are all up.', 'good') : tile('Server', 'Checking…', '', ''));
  const c = sys.cert;
  out.push(!c ? tile('Friends can connect?', 'Checking…', '', '') : (c.ok && typeof c.status === 'number' && c.status < 500)
    ? tile('Friends can connect?', 'Yes ✅', `Padlock is valid for ${c.days} more days.`, 'good')
    : tile('Friends can connect?', 'Maybe not ⚠️', 'See "Friends can\'t connect" under Fix a problem.', 'bad'));
  const d = (sys.disks || []).find(x => x.name === 'D');
  out.push(d ? tile('Space for new stuff (D:)', `${Math.round(d.freeGB)} GB free`, d.freeGB < 100 ? 'Getting full. Time to clean up.' : 'Plenty of room.', d.freeGB < 100 ? 'bad' : d.freeGB < 250 ? 'meh' : 'good') : tile('Space for new stuff (D:)', '—', 'Only shown on Homebase.', ''));
  const b = sys.backup;
  const bOk = b && b.at && Date.now() - b.at < 30 * 3600e3;
  out.push(tile('Last backup', b?.at ? ago(b.at) : '—', b?.error ? 'Can\'t see the backup folder.' : bOk ? 'Settings are safe.' : 'Late! Check the Upkeep tab.', b?.at ? (bOk ? 'good' : 'bad') : ''));
  const tv = svc.ersatztv;
  out.push(tile('24/7 Throwbacks', tv?.state === 'up' ? 'On air 📺' : tv?.state === 'down' ? 'Off air' : 'Checking…', tv?.state === 'down' ? 'Use "Fix the channel" in Live TV.' : 'Shuffled, always on.', tv?.state === 'up' ? 'good' : tv?.state === 'down' ? 'bad' : ''));
  const rq = sys.requests;
  out.push(tile('Request site', !rq ? 'Checking…' : rq.ok ? 'Up ✅' : 'Not loading ⚠️', rq ? (rq.ok ? 'requests.example.duckdns.org' : 'Try Restart-Web-Access in Upkeep.') : '', !rq ? '' : rq.ok ? 'good' : 'bad'));
  const sb = sys.streamsBackup;
  if (sb && sb.src != null) out.push(tile('Live TV backup', sb.bak == null ? 'Not found' : sb.bak >= sb.src ? 'Complete' : `${sb.src - sb.bak} missing`, sb.bak == null ? 'C:\\Users\\you\\Burrow Backups\\Streams' : `${sb.bak} of ${sb.src} recordings copied`, sb.bak != null && sb.bak >= sb.src ? 'good' : 'meh'));
  const n = (m.nowPlaying || []).length;
  out.push(tile('Watching now', n ? `${n} ${n === 1 ? 'person' : 'people'}` : 'Nobody', n ? m.nowPlaying.map(p => p.user).join(', ') : 'Quiet right now.', n ? 'good' : ''));
  $('#b-tiles').innerHTML = out.join('');
}
api.onData((topic) => { if (['services', 'system', 'media'].includes(topic)) burrowTiles(); });

// ---------- Clan guide ----------
const CLAN_ICON = (name) => {
  const G = window.CLAN; if (!G || !name) return '';
  const n = String(name).toLowerCase();
  const boss = { barrows: 'barrows-brothers', vorkath: 'vorkath', hydra: 'hydra', zalcano: 'zalcano', tempoross: 'tempoross', hespori: 'hespori', herbiboar: 'herbiboar', "kree": 'kree-arra', nex: 'nex' };
  for (const [k, v] of Object.entries(boss)) if (n.includes(k)) return `${G.art}bosses/${v}.png`;
  const sk = ['agility', 'attack', 'construction', 'cooking', 'crafting', 'defence', 'farming', 'firemaking', 'fishing', 'fletching', 'herblore', 'hitpoints', 'hunter', 'magic', 'mining', 'prayer', 'ranged', 'runecraft', 'sailing', 'slayer', 'smithing', 'strength', 'thieving', 'woodcutting'].find(s => n.includes(s));
  if (sk) return `${G.art}skills/${sk}.png`;
  return '';
};
(function clanGuide() {
  const G = window.CLAN; if (!G) return;
  const img = (p, cls = 'ico') => `<img class="${cls}" src="${G.art}${p}" alt="">`;
  const nice = (id) => id.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  window.showClanSub = (s) => {
    document.querySelectorAll('#clan-nav button').forEach(x => x.classList.toggle('on', x.dataset.csub === s));
    document.querySelectorAll('#tab-clan .csub').forEach(x => x.classList.toggle('on', x.id === `csub-${s}`));
  };
  document.querySelectorAll('#clan-nav button').forEach(b => b.addEventListener('click', () => showClanSub(b.dataset.csub)));
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-csubgo]'); if (t) showClanSub(t.dataset.csubgo); });
  // overview
  $('#c-invite').textContent = G.invite.replace('https://', '');
  $('#c-copy-invite').addEventListener('click', (e) => { api.invoke('copy', G.invite); e.target.textContent = 'Copied ✓'; });
  $('#c-copy-recruit').addEventListener('click', (e) => {
    api.invoke('copy', `🐾 **Your Clan** is recruiting!\nA small, cozy OSRS clan. No requirements, all account types welcome (ironmen get extra respect).\nCC: Your Clan · Home world 322\nWeekly Boss of the Week + Skill of the Week, socials and bingo.\n*Life is good here.*\n${G.invite}`);
    e.target.textContent = 'Copied ✓';
  });
  $('#c-facts').innerHTML = `<div class="kv">${G.facts.map(([k, v]) => `<div>${esc(k)}</div><div>${esc(v)}</div>`).join('')}</div>`;
  $('#c-links').innerHTML = G.links.map(([l, u, i]) => `<button class="small ghost" data-url="${esc(u)}">${img(i, 'hico')} ${esc(l)}</button>`).join('');
  $('#c-onboard').textContent = G.onboarding;
  $('#c-greeting').textContent = '“' + G.greeting + '”';
  // ranks
  $('#c-ranks').innerHTML = G.ranks.map(r => `<div class="gem">${img(`ranks/${r.id}.png`)}<div><b>${esc(r.name)}</b><div class="what">${esc(r.what)}</div><div class="how">${esc(r.how)}</div></div></div>`).join('');
  $('#c-promo').innerHTML = G.promoRules.map(s => `<li>${esc(s)}</li>`).join('');
  $('#c-specialty').innerHTML = G.specialty.map(s => `<div class="irow">${img(s.icon)}<div class="grow"><b>${esc(s.name)}</b><div class="muted">${esc(s.how)}</div></div></div>`).join('')
    + `<div class="note">Champion roles are timed. Use <code>${esc(G.crown)}</code> (or SOTW Champion) so Carl-bot takes them off after a week.</div>`;
  $('#c-chain').innerHTML = G.chain.map(([i, n, d]) => `<div class="irow">${img(i.includes('/') ? `${i}.png` : `ranks/${i}.png`)}<div class="grow"><b>${esc(n)}</b><div class="muted">${esc(d)}</div></div></div>`).join('');
  $('#c-self').innerHTML = G.selfRoles.map(([grp, roles]) => `<div class="muted" style="margin-top:8px">${esc(grp)}</div>` + roles.map(([n, i]) => `<div class="irow">${img(i)}<div class="grow">${esc(n)}</div></div>`).join('')).join('');
  // events
  $('#c-event-steps').innerHTML = G.eventSteps.map(s => `<li>${esc(s)}</li>`).join('');
  $('#c-crown').textContent = G.crown;
  const pick = (kind, id) => `<button data-pick="${kind}|${esc(nice(id))}">${img(`${kind === 'BOTW' ? 'bosses' : 'skills'}/${id}.png`)}${esc(nice(id))}</button>`;
  $('#c-bosses').innerHTML = G.bossIdeas.map(b => pick('BOTW', b)).join('');
  $('#c-skills').innerHTML = G.skillIdeas.map(s => pick('SOTW', s)).join('');
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-pick]'); if (!t) return;
    const [k, v] = t.dataset.pick.split('|'); $('#d-kind').value = k; $('#d-target').value = v; $('#d-target').focus();
  });
  // rules & mod
  $('#c-rules').innerHTML = G.rules.map(r => `<li>${esc(r)}</li>`).join('');
  $('#c-modhelp').innerHTML = G.modHelp.map(p => `<details class="fix"><summary><span>${p.icon}</span>${esc(p.title)}</summary><div class="body">
    <ol class="steps">${p.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>${p.tip ? `<div class="note">💡 ${esc(p.tip)}</div>` : ''}</div></details>`).join('');
  $('#c-automod-how').textContent = G.automodHow;
  $('#c-automod-first').innerHTML = G.automodFirst.map(s => `<li>${esc(s)}</li>`).join('');
  $('#c-automod').innerHTML = `<tr class="muted"><td>Rule</td><td>Now</td><td>Set it to</td><td>Then</td><td>Why</td></tr>` + G.automod.map(([n, at, then, st, why]) =>
    `<tr><td><b>${esc(n)}</b></td><td><span class="pill ${st}">${st === 'on' ? 'Working' : 'Not set'}</span></td><td>${esc(at)}</td><td>${esc(then)}</td><td class="muted">${esc(why)}</td></tr>`).join('');
  // bots & setup
  $('#c-bots').innerHTML = G.bots.map(b => `<div class="irow">${img(b.icon)}<div class="grow"><b>${esc(b.name)}</b><div class="muted">${esc(b.job)}</div></div>${b.url ? `<button class="small ghost" data-url="${esc(b.url)}">Open</button>` : ''}</div>`).join('');
  const todoRow = (key) => ([t, d], i) => `<label class="check" style="align-items:flex-start"><input type="checkbox" data-clantodo="${key}${i}" ${localStorage.getItem(`ct.${key}${i}`) === '1' ? 'checked' : ''}> <span><b>${esc(t)}</b><br><span class="muted">${esc(d)}</span></span></label>`;
  $('#c-todo').innerHTML = G.todo.map(todoRow('t')).join('');
  $('#c-quick').innerHTML = G.quick.map(todoRow('q')).join('');
  document.addEventListener('change', (e) => { if (e.target.dataset.clantodo) localStorage.setItem('ct.' + e.target.dataset.clantodo, e.target.checked ? '1' : '0'); });
  $('#c-done').innerHTML = G.done.map(d => `<span class="chip yes">✓ ${esc(d)}</span>`).join('');
  $('#c-channels').innerHTML = `<div class="kv">${G.channels.map(([k, v]) => `<div>${esc(k)}</div><div>${esc(v)}</div>`).join('')}</div>`;
  $('#c-fun').innerHTML = ['capybara-walk', 'crab-dance', 'bob-cat', 'smooth-dance', 'rat'].map(f => img(`fun/${f}.gif`, '')).join('');
})();

// Clan overview tiles, from the live Discord + Wise Old Man data.
function clanTiles() {
  if (!$('#c-tiles') || !window.CLAN) return;
  const G = window.CLAN, d = data.discord || {}, w = data.wom || {};
  const tile = (icon, label, value, hint, cls) => `<div class="tile ${cls}"><div class="label"><img class="ico" src="${G.art}${icon}" alt="">${label}</div><div class="value">${value}</div><div class="hint">${hint}</div></div>`;
  const out = [], fr = document.body.classList.contains('friend');
  if (!fr) out.push(d.error && !d.connected ? tile('icons/chat.png', 'Discord', 'Not linked yet', 'Add a bot token in Settings.', 'meh')
    : tile('icons/chat.png', 'Discord', d.connected ? `${d.memberCount || '?'} members` : 'Connecting…', d.lastGeneral ? `Last #general message ${ago(d.lastGeneral)}.` : '', d.connected ? 'good' : ''));
  const live = (w.competitions || []).filter(c => c.ongoing);
  out.push(tile('icons/fire-cape.gif', 'This week', live.length ? live.map(c => c.kind).join(' + ') + ' live' : (w.competitions || []).length ? 'Between events' : '—',
    live.length ? live.map(c => `${c.title}${c.top[0] ? `: ${c.top[0].name} leads` : ''}`).join(' · ') : 'Set one up in BOTW & SOTW.', live.length ? 'good' : 'meh'));
  const elig = (w.members || []).filter(m => m.suggested && m.suggested !== 'opal');
  out.push(tile('ranks/jade.png', 'Ready for a rank-up', elig.length ? `${elig.length} ${elig.length === 1 ? 'person' : 'people'}` : (w.members ? 'Nobody yet' : '—'), elig.length ? elig.slice(0, 4).map(m => m.name).join(', ') : 'Checked against WOM join dates.', elig.length ? 'meh' : ''));
  if (!fr) out.push(tile('icons/robot.png', 'Bots', d.botsOffline?.length ? `${d.botsOffline.length} offline` : d.connected ? 'All online' : '—', d.botsOffline?.length ? d.botsOffline.join(', ') : 'Carl-bot, Pingcord, WOM and friends.', d.botsOffline?.length ? 'bad' : d.connected ? 'good' : ''));
  out.push(tile('icons/wom.png', 'Wise Old Man', 'Your group', (w.achievements || [])[0] ? `Latest: ${w.achievements[0].who} ${w.achievements[0].name}` : 'Tracks XP and boss kills.', ''));
  $('#c-tiles').innerHTML = out.join('');
}
api.onData((topic) => { if (['discord', 'wom'].includes(topic)) clanTiles(); });
clanTiles();


// ---------- mode (owner vs clanmate edition) ----------
function setMode(m) { document.body.classList.toggle('friend', m === 'friend'); clanTiles(); }
R.mode = setMode;
R.wardrobe = (w) => { HATS = w.hats; renderLocked(w.locked); renderWear(); };
function renderLocked(list) {
  if (!$('#locked')) return;
  $('#locked').innerHTML = (list || []).length ? list.map(l => `<div class="irow"><img class="ico" src="../assets/wear/hats-${l.id}.png" style="filter:grayscale(1) brightness(.6)"><div class="grow"><b>${esc(l.label)}</b> 🔒<div class="muted">${esc(l.how)}</div></div></div>`).join('') : '<p>🎉 You\'ve unlocked every milestone hat!</p>';
}

// ---------- internet ----------
R.network = (n) => {
  const st = { online: ['🟢', 'Online', 'Homebase can reach the internet.'], isp: ['🔴', 'Internet down', 'The router answers but nothing outside does. That\'s the ISP.'], router: ['🔴', 'Router not answering', 'Check the router\'s lights or unplug it for 30 seconds.'], unknown: ['⚪', 'Checking…', ''] }[n.state] || ['⚪', n.state, ''];
  const o = n.outside;
  const outside = !o ? `<p class="muted">Want to see what friends see? Add a free UptimeRobot key in Settings.</p>`
    : o.error ? `<p class="muted">${esc(o.error)}</p>` : o.monitors.map(m => `<div class="listrow"><div>${m.up ? '🟢' : '🔴'} <b>${esc(m.name)}</b> <span class="muted">from the outside: ${esc(m.status)}</span></div><span class="muted">${m.week ? `${m.week}% this week` : ''}</span></div>`).join('');
  const fmt = (t) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const outages = (n.outages || []).slice(0, 8).map(x => `<div class="listrow"><div>${x.kind === 'router' ? 'Router' : 'ISP'} outage · ${fmt(x.start)}</div><span class="muted">${x.end ? `${Math.max(1, Math.round((x.end - x.start) / 60e3))} min` : 'ongoing'}</span></div>`).join('');
  const total = (n.outages || []).filter(x => x.end && x.end > Date.now() - 30 * 864e5).reduce((m, x) => m + (x.end - x.start), 0);
  $('#netinfo').innerHTML = `<div class="cards2" style="margin:0"><div><div class="big">${st[0]} ${st[1]}</div><p class="muted">${st[2]}${n.since ? ` Since ${ago(n.since)}.` : ''}${n.gateway ? ` Router: ${esc(n.gateway)}.` : ''}</p>${outside}</div>
    <div><b>Outage log</b> <span class="muted">${total ? `${Math.round(total / 60e3)} min down in the last 30 days` : ''}</span>${outages || '<p class="muted">No outages logged yet. 🎉</p>'}
    ${(n.outages || []).length ? `<button class="small ghost" id="copy-outages">Copy log for your ISP</button>` : ''}</div></div>`;
  $('#copy-outages')?.addEventListener('click', (e) => { api.invoke('copy', 'Internet outages at my address:\n' + n.outages.filter(x => x.end).map(x => `${fmt(x.start)} to ${fmt(x.end)} (${Math.round((x.end - x.start) / 60e3)} min)`).join('\n')); e.target.textContent = 'Copied ✓'; });
};

// ---------- ironman ----------
const hm = (ms) => { const m = Math.max(0, Math.round(ms / 60e3)); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
R.iron = (v) => {
  data.iron = v;
  const art = '../assets/clan/';
  $('#timers').innerHTML = v.timers.map(t => {
    const left = t.endAt ? t.endAt - Date.now() : null, ready = left != null && left <= 0;
    const pct = t.endAt ? Math.min(100, 100 - (left / ((t.variant && t.variants ? t.variants[t.variant] : t.mins) * 60e3)) * 100) : 0;
    const start = t.variants ? `<select data-tvar="${t.id}">${Object.entries(t.variants).map(([k, m]) => `<option ${k === (t.variant || 'Yew') ? 'selected' : ''} value="${k}">${k} (${hm(m * 60e3)})</option>`).join('')}</select><button class="small" data-tstart="${t.id}">${t.endAt ? 'Restart' : 'Start'}</button>`
      : `<button class="small" data-tstart="${t.id}">${t.endAt ? 'Restart' : 'Start'}</button>`;
    return `<div class="timer ${ready ? 'ready' : ''}"><img class="ico" src="${art}${t.icon}"><div class="grow"><b>${esc(t.name)}${t.variant ? ` <span class="muted">${esc(t.variant)}</span>` : ''}</b>
      <div class="muted">${ready ? '✅ Ready! Go go go' : t.endAt ? `${hm(left)} left · ready ${new Date(t.endAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : `${hm(t.mins * 60e3)} grow time`}</div>
      ${t.endAt ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ''}</div><div class="row" style="margin:0">${start}${t.endAt ? `<button class="small ghost" data-tstop="${t.id}">Clear</button>` : ''}</div></div>`;
  }).join('');
  const chores = (list, kind) => list.map(c => `<label class="check" style="align-items:flex-start"><input type="checkbox" data-chore="${c.id}" data-kind="${kind}" ${c.done ? 'checked' : ''}> <span><b>${esc(c.name)}</b><br><span class="muted">${esc(c.why)}</span></span></label>`).join('');
  $('#daily').innerHTML = chores(v.daily, 'daily') + `<p class="muted">${v.daily.filter(c => c.done).length}/${v.daily.length} done today</p>`;
  $('#weekly-iron').innerHTML = chores(v.weekly, 'weekly');
  const goals = v.clog || [];
  $('#clog').innerHTML = (goals.length ? goals.map((g, i) => `<div class="irow"><span>${g.got ? '🟣' : '⬜'}</span><div class="grow"><b>${esc(g.name)}</b>${g.got ? `<div class="muted">Got it ${ago(g.at)}! GZ</div>` : ''}</div>${g.got ? '' : `<button class="small" data-cloggot="${i}">Got it!</button>`}</div>`).join('') : '<p class="muted">No goals yet. What are you hunting?</p>')
    + `<details><summary>${goals.length ? 'Change goals' : 'Set goals'}</summary><div class="row"><input id="clog1" placeholder="e.g. Dragon warhammer" value="${esc(goals[0]?.name || '')}"><input id="clog2" placeholder="e.g. Tanzanite fang" value="${esc(goals[1]?.name || '')}"><input id="clog3" placeholder="e.g. Pet rock" value="${esc(goals[2]?.name || '')}"></div><button class="small" id="clog-save">Save goals</button></details>`;
  $('#clog-save')?.addEventListener('click', async () => R.iron(await api.invoke('iron', { clog: { set: [$('#clog1').value, $('#clog2').value, $('#clog3').value] } })));
};
setInterval(() => { if (data.iron && $('#tab-iron').classList.contains('on')) R.iron(data.iron); }, 30e3);
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-tstart],[data-tstop],[data-cloggot]'); if (!t) return;
  if (t.dataset.tstart) R.iron(await api.invoke('iron', { timer: t.dataset.tstart, variant: $(`[data-tvar="${t.dataset.tstart}"]`)?.value }));
  if (t.dataset.tstop) R.iron(await api.invoke('iron', { timer: t.dataset.tstop, stop: true }));
  if (t.dataset.cloggot) R.iron(await api.invoke('iron', { clog: { got: +t.dataset.cloggot } }));
});
document.addEventListener('change', async (e) => { if (e.target.dataset.chore) R.iron(await api.invoke('iron', { chore: e.target.dataset.chore, kind: e.target.dataset.kind, done: e.target.checked })); });
api.invoke('iron', {}).then(R.iron);

// ---------- clan extras: picks, celebrations, bingo ----------
R.clan = (v) => {
  data.clan = v; const art = '../assets/clan/';
  const p = v.picks;
  if (p) $('#c-picks').innerHTML = `<div class="picks-big">${[['BOTW', p.boss], ['SOTW', p.skill]].map(([k, x]) => `<div class="pickcard"><img src="${art}${x.icon}" alt=""><div><div class="muted">${k}</div><b>${esc(x.name)}</b></div><button class="small" data-usepick="${k}|${esc(x.name)}|${esc(x.metric)}">Use</button></div>`).join('')}<button class="small ghost" id="c-reroll">🎲 Something else</button></div>`;
  $('#c-reroll')?.addEventListener('click', async () => R.clan(await api.invoke('clan', { reroll: true })));
  const up = v.upcoming || [];
  $('#c-upcoming').innerHTML = up.length ? up.map(e => `<div class="irow"><span style="font-size:20px">${e.kind === 'birthday' ? '🎂' : '🎉'}</span><div class="grow"><b>${esc(e.name)}</b> <span class="muted">${e.kind === 'birthday' ? 'birthday' : `${e.years}-year anniversary`} · ${e.inDays === 0 ? '<b>today!</b>' : e.inDays === 1 ? 'tomorrow' : `in ${e.inDays} days`}</span></div><button class="small ghost" data-copy="${esc(e.text)}">Copy shoutout</button></div>`).join('')
    : '<p class="muted">Nothing in the next 30 days.</p>';
  const bds = (data.cfgBirthdays = (window.__cfg?.clan?.birthdays) || data.cfgBirthdays || []);
  $('#bd-list').innerHTML = bds.map((b, i) => `<div class="listrow"><div>${esc(b.name)} <span class="muted">${esc(b.date)}</span></div><button class="small ghost" data-bddel="${i}">Remove</button></div>`).join('');
};
api.invoke('config').then(r => { window.__cfg = r.config; data.cfgBirthdays = r.config.clan?.birthdays || []; api.invoke('clan', {}).then(R.clan); });
$('#bd-add').addEventListener('click', async () => {
  const name = $('#bd-name').value.trim(), date = $('#bd-date').value.trim();
  if (!name || !/^\d{2}-\d{2}$/.test(date)) { $('#bd-date').focus(); return; }
  data.cfgBirthdays = [...data.cfgBirthdays, { name, date }]; window.__cfg.clan.birthdays = data.cfgBirthdays;
  $('#bd-name').value = $('#bd-date').value = ''; R.clan(await api.invoke('clan', { birthdays: data.cfgBirthdays }));
});
document.addEventListener('click', async (e) => {
  const d = e.target.closest('[data-bddel]'); if (d) { data.cfgBirthdays = data.cfgBirthdays.filter((_, i) => i !== +d.dataset.bddel); window.__cfg.clan.birthdays = data.cfgBirthdays; R.clan(await api.invoke('clan', { birthdays: data.cfgBirthdays })); }
  const u = e.target.closest('[data-usepick]'); if (u) { const [k, name, metric] = u.dataset.usepick.split('|'); $('#d-kind').value = k; $('#d-target').value = name; api.invoke('clan', { used: metric }); u.textContent = 'In the form ✓'; }
});

const BINGO = {
  pvm: [['bosses/barrows-brothers.png', 'Any Barrows item'], ['bosses/vorkath.png', 'Vorkath head'], ['bosses/hydra.png', 'Hydra leather'], ['bosses/zalcano.png', 'Crystal tool seed'], ['bosses/kree-arra.png', 'Armadyl piece'], ['bosses/nex.png', 'Nex KC with the clan'], ['bosses/hespori.png', 'Hespori bottomless bucket'], ['icons/raids.png', 'Any raid purple'], ['icons/fire-cape.gif', 'Fire cape'], ['icons/slayer-master.png', 'Slayer task: 200 kills'], ['icons/tbow.png', 'Twisted bow (lol)'], ['icons/raids.png', 'Royal Titans unique'], ['icons/slayer-master.png', 'Any boss pet'], ['icons/gm-ca.png', '5 combat achievements']],
  skill: [['bosses/tempoross.png', 'Tempoross unique'], ['bosses/herbiboar.png', 'Herbiboar 50 KC'], ['skills/thieving.png', 'Rogue outfit piece'], ['skills/agility.png', '100 marks of grace'], ['skills/woodcutting.png', 'Bird nest from a tree'], ['skills/mining.png', 'Golden nugget x100'], ['skills/runecraft.png', 'GotR pet or outfit'], ['skills/fishing.png', 'Angler piece'], ['skills/farming.png', 'Farmer\'s outfit piece'], ['skills/hunter.png', '50 birdhouse runs'], ['skills/sailing.png', 'Sailing level up'], ['skills/construction.png', 'Mahogany Homes plank sack'], ['skills/firemaking.png', 'Wintertodt pyro piece'], ['skills/cooking.png', 'Cook 1,000 of anything']],
  iron: [['icons/clog.png', 'New clog slot'], ['icons/diary.png', 'Finish a diary tier'], ['skills/herblore.png', 'Make 100 prayer pots'], ['skills/crafting.png', 'Make 500 molten glass'], ['icons/hiscores.png', 'Level up 3 skills'], ['skills/smithing.png', 'Smith a rune item'], ['skills/prayer.png', 'Unlock Rigour or Augury'], ['skills/magic.png', 'Alch 1,000 items'], ['icons/compass.png', 'Complete a quest'], ['skills/slayer.png', 'Finish 5 slayer tasks']],
  social: [['icons/pub.png', 'Clan photo at the pub'], ['icons/chat.png', 'Help a newbie'], ['icons/minigame.png', 'Win a minigame'], ['icons/event.png', 'Join a Burrow event'], ['icons/poll.png', 'Do a clue scroll'], ['fun/party.gif', 'Bankstand in W322'], ['icons/flag.png', 'Visit every city'], ['icons/member.png', 'Recruit a homie']]
};
function bingo() {
  const mix = $('#bingo-mix').value;
  const weights = { mix: ['pvm', 'skill', 'iron', 'social'], pvm: ['pvm', 'pvm', 'pvm', 'skill', 'social'], skill: ['skill', 'skill', 'skill', 'iron', 'social'], iron: ['iron', 'iron', 'skill', 'pvm', 'social'] }[mix];
  const pool = weights.flatMap(k => BINGO[k].map(x => [k, ...x]));
  const seen = new Set(), cells = [];
  for (const x of pool.sort(() => Math.random() - .5)) { if (seen.has(x[2])) continue; seen.add(x[2]); cells.push(x); if (cells.length === 24) break; }
  while (cells.length < 24) cells.push(['social', 'icons/clan-hub.png', 'Say GZ in clan chat']);
  cells.splice(12, 0, ['free', 'icons/clan-hub.png', 'FREE: Life is good here']);
  data.bingo = cells;
  $('#bingo-date').textContent = new Date().toLocaleDateString([], { month: 'long', year: 'numeric' });
  $('#bingo').innerHTML = cells.map(([k, img, t]) => `<div class="cell ${k}"><img src="../assets/clan/${img}" alt=""><span>${esc(t)}</span></div>`).join('');
}
$('#bingo-new').addEventListener('click', bingo); $('#bingo-mix').addEventListener('change', bingo); bingo();
$('#bingo-save').addEventListener('click', async () => {
  $('#bingo-card').scrollIntoView({ block: 'start' }); await new Promise(r => setTimeout(r, 150));
  const r = $('#bingo-card').getBoundingClientRect();
  const out = await api.invoke('bingo', { rect: { x: r.x, y: r.y, width: r.width, height: Math.min(r.height, window.innerHeight - r.y) } });
  $('#bingo-out').textContent = out?.file ? `Saved to ${out.file} and copied. Paste it straight into Discord with Ctrl+V.` : out?.ok ? 'Copied! Paste it into Discord with Ctrl+V.' : 'Couldn\'t save it.';
});
$('#bingo-text').addEventListener('click', (e) => {
  const rows = []; for (let i = 0; i < 25; i += 5) rows.push(data.bingo.slice(i, i + 5).map(c => c[2]).join(' | '));
  api.invoke('copy', `**Your Clan Bingo**\n${rows.map((r, i) => `${'BINGO'[i]}: ${r}`).join('\n')}`); e.target.textContent = 'Copied ✓';
});
