const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ago = (t) => { if (!t) return 'never'; const m = Math.round((Date.now() - (typeof t === 'number' ? t : Date.parse(t))) / 60000); if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); if (h < 48) return `${h} h ago`; return `${Math.round(h / 24)} days ago`; };
const until = (t) => { const m = Math.round((t - Date.now()) / 60000); if (m < 60) return `in ${m} min`; const h = Math.round(m / 60); if (h < 48) return `in ${h} h`; return `in ${Math.round(h / 24)} days`; };
const when = (t) => new Date(t).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const data = {};
function liveTvLine() {
  const e = (data.services || []).find(s => /ersatz/i.test(s.id));
  return e ? `<div class="qline" id="q-livetv">📺 Live TV (24/7 Throwbacks): ${e.state === 'up' ? '<b>on air</b>' : e.state === 'down' ? '<b style="color:var(--bu-bad)">off air</b> <button class="small" data-restart="' + e.id + '">Restart</button>' : 'checking…'}</div>` : '';
}
function healthbar() {
  if (data.media && $('#q-livetv')) $('#q-livetv').outerHTML = liveTvLine();
  const down = data.down || [], probs = data.problemsList || [], svc = data.services || [];
  const known = svc.filter(s => s.state !== 'unknown').length;
  const bad = down.length + probs.filter(p => !down.some(d => p.key === `svc:${d.id}`)).length;
  const restartable = down.filter(d => d.restartable);
  $('#healthbar').className = `healthbar ${!known ? '' : bad ? 'bad' : 'good'}`;
  $('#healthbar').innerHTML = !known ? '<span class="dot unknown"></span><b>Checking services…</b>'
    : bad ? `<span class="dot down"></span><b>${bad} thing${bad > 1 ? 's' : ''} need${bad > 1 ? '' : 's'} a look</b><span class="muted">${down.length ? `Down: ${esc(down.slice(0, 4).map(d => d.name).join(', '))}${down.length > 4 ? ` +${down.length - 4} more` : ''}` : ''}</span>${down.length > 4 ? '<button class="small ghost" data-act="open-panel:burrow">Fix a problem guide</button>' : restartable.slice(0, 3).map(d => `<button class="small" data-restart="${d.id}">Restart ${esc(d.name)}</button>`).join('')}`
    : `<span class="dot up"></span><b>All ${known} services fine</b><span class="muted">Burrow Buddy is napping on the job.</span>`;
  shellStatus(known, bad, down);
}
// Sidebar and Today header reflect the same health numbers.
function shellStatus(known, bad, down) {
  const pill = $('#nav-health'), dot = $('#nav-bdot');
  pill.classList.toggle('hidden', !down.length);
  $('#nav-health-text').textContent = `${down.length} app${down.length === 1 ? '' : 's'} down`;
  dot.classList.toggle('hidden', !known); dot.className = `sdot ${bad ? 'bad' : 'ok'}${known ? '' : ' hidden'}`;
  if (!known) $('#today-line').textContent = 'Checking everything…';
}
function todayHeader() {
  const d = new Date(), h = d.getHours();
  $('#today-date').textContent = d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  $('#today-hello').textContent = h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
todayHeader(); setInterval(todayHeader, 60000);

// tabs
// Old tab names still work (tray menu, --tab, links): Stream lives under The Burrow now.
const TAB_ALIAS = { update: ['settings'], modlog: ['clan', 'mod', 'modlog'], stream: ['burrow', 'golive'], ironman: ['iron'], today: ['home'], activity: ['recap'], intake: ['clan', 'intake'] };
function showTab(t) {
  const asked = t;
  const al = TAB_ALIAS[t]; if (al) { t = al[0]; if (al[1]) setTimeout(() => (al[0] === 'clan' ? window.showClanSub : window.showSub)?.(al[1])); if (al[2] === 'modlog') setTimeout(() => window.openModLog?.(), 50); }
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('.tab').forEach(s => s.classList.toggle('on', s.id === `tab-${t}`));
  if (t === 'settings') loadSettings();
  if (t === 'buddy') { let k = 'overview'; try { k = localStorage.getItem('bb.bsub') || k; } catch {} setTimeout(() => window.showBuddySub?.(k)); }
  if (asked === 'update') setTimeout(() => window.openFold?.('updates'));
}
document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
api.onTab(showTab);
document.addEventListener('click', (e) => { const t = e.target.closest('[data-tab-go]'); if (t) showTab(t.dataset.tabGo); });

// ---------- renderers ----------
const R = {
  services(list) {
    $('#lights').innerHTML = list.map(s => `<div class="light ${s.state}"><div class="top"><span class="dot ${s.state}"></span>${esc(s.name)}</div>
      <div class="detail">${esc(s.detail || '')}${s.checkedAt ? ` · ${ago(s.checkedAt)}` : ''}</div>
      <div class="btns">${s.restartable ? `<button class="small" data-restart="${s.id}">Restart</button>` : ''}${s.web ? `<button class="small ghost" data-open="${s.id}">Open</button>` : ''}</div></div>`).join('');
    const up = list.filter(s => s.state === 'up').length, known = list.filter(s => s.state !== 'unknown').length, down = list.filter(s => s.state === 'down');
    $('#foot').textContent = `${up}/${known} services up`;
    const last = Math.max(0, ...list.map(s => s.checkedAt || 0)); if (last) document.querySelectorAll('.checked').forEach(e => e.textContent = `Checked ${ago(last)}`);
    data.down = down; healthbar();
  },
  problems(list) {
    data.problemsList = list;
    $('#problems').innerHTML = list.map(p => `<div class="problem"><div><b>${esc(p.title)}</b><div class="muted">${esc(p.message)} · since ${ago(p.since)}</div></div>
      <div>${(p.actions || []).filter(a => a.id !== 'open-panel').map(a => `<button class="small" data-act="${esc(a.id)}">${esc(a.label)}</button>`).join(' ')}</div></div>`).join('');
    healthbar();
  },
  feed(list) { data.feed = list; paintFeed(); },
  system(s) {
    const disks = (s.disks || []).map(d => { const pct = Math.round(100 * d.usedGB / (d.usedGB + d.freeGB)); const f = (s.forecast || []).find(x => x.name === d.name); return `<div><b>${d.name}:</b> ${Math.round(d.freeGB)} GB free${f ? ` <span class="muted">· ${esc(fcText(f))}</span>` : ''} <div class="bar"><i style="width:${pct}%"></i></div></div>`; }).join('');
    const b = s.backup ? (s.backup.error ? esc(s.backup.error) : `${esc(s.backup.file)} (${ago(s.backup.at)})`) : 'checking…';
    const dns = s.dns ? (s.dns.publicIp ? `${s.dns.resolved.join(', ') || '?'} ${s.dns.resolved.includes(s.dns.publicIp) ? '✅ matches' : `⚠️ your IP is ${s.dns.publicIp}`}` : 'could not read public IP') : 'checking…';
    const cert = s.cert ? (s.cert.ok ? `✅ valid, ${s.cert.days} days left · HTTP ${s.cert.status}` : `⚠️ ${esc(s.cert.err || s.cert.status)}`) : 'checking…';
    const dd = (s.disks || []).find(d => d.name === 'D') || (s.disks || [])[0];
    $('#sys-sum').textContent = [dd ? `${dd.name}: ${Math.round(dd.freeGB)} GB free` : '', s.backup?.at ? `backup ${ago(s.backup.at)}` : '', s.cert?.days != null ? `cert ${s.cert.days} days` : ''].filter(Boolean).join(' · ');
    $('#sysinfo').innerHTML = `${disks}<p><b>Last backup:</b> ${b}</p><p><b>DuckDNS:</b> ${dns}</p><p><b>Friend URL:</b> ${cert}</p>`;
  },
  media(m) {
    const np = m.nowPlaying || [], pend = m.pending || [], rec = m.recent || [];
    window.Today?.jf(m);
    if (!document.activeElement?.closest?.('#nowplaying')) $('#nowplaying').innerHTML = m.nowPlaying?.length ? `<table>${m.nowPlaying.map(p => `<tr><td><b>${esc(p.user)}</b></td><td>${esc(p.title)}</td><td class="muted">${esc(p.client)}${p.paused ? ' · paused' : ''}${p.transcoding ? ' · transcoding' : ''}</td><td style="text-align:right">${p.id ? `<button class="small ghost" data-jfmsg="${esc(p.id)}" title="${p.canMessage ? 'Pops up on their screen' : 'This app may not show messages'}">💬 Message</button>` : ''}</td></tr>
      <tr class="jfmsg-row" id="jfm-${esc(p.id)}" hidden><td colspan="4"><div class="row" style="margin:0"><input data-jftext="${esc(p.id)}" maxlength="300" placeholder="Message to ${esc(p.user)}'s screen, e.g. Movie night in 10!"><button class="small" data-jfsend="${esc(p.id)}">Send</button><span class="muted" data-jfnote="${esc(p.id)}"></span></div>
        <div class="chips" style="margin-top:6px">${['Movie night starts in 10!', 'Server restarting in 5 minutes, sorry!', 'Enjoy the show 🍿', 'Goodnight from the Burrow'].map(q => `<span class="chip click" data-jfquick="${esc(p.id)}|${esc(q)}">${esc(q)}</span>`).join('')}</div></td></tr>`).join('')}</table>`
      : `<p class="muted">${m.lastError?.['jellyfin-sessions'] ? esc(m.lastError['jellyfin-sessions']) : 'Nobody is watching right now.'}</p>`;
    $('#pending').innerHTML = m.pending?.length ? `<div class="reqs">${m.pending.map(r => `<div class="req" data-req="${r.id}">
        ${r.poster ? `<img class="req-poster" src="${esc(r.poster)}" alt="">` : `<div class="req-poster none">${r.type === 'tv' ? '📺' : '🎬'}</div>`}
        <div class="grow"><b>${esc(r.title)}</b>${r.year ? ` <span class="muted">${esc(r.year)}</span>` : ''}${r.seasons?.length ? ` <span class="muted">· S${r.seasons.join(', S')}</span>` : ''}
          <div class="muted small">${esc(r.who)}${r.at ? ` · ${ago(r.at)}` : ''}</div></div>
        <div class="req-btns"><button class="small" data-approve="${r.id}">Approve</button><button class="small ghost" data-decline="${r.id}">Decline</button></div></div>`).join('')}</div>`
      : `<p class="muted">${m.lastError?.jellyseerr ? esc(m.lastError.jellyseerr) : 'No requests waiting.'}</p>`;
    const w = m.wishlist || [];
    $('#wishlist').innerHTML = w.length ? w.map(i => `<span class="chip ${i.found ? 'yes' : ''}" title="${esc(i.match || i.note || '')}">${i.found ? '✓ ' : ''}${esc(i.title)}</span>`).join('') + `<p class="muted" style="width:100%">${w.filter(i => i.found).length} of ${w.length} on the server${data.cfgSecrets && !data.cfgSecrets.includes('jellyfin') ? ' · add the Jellyfin key to check' : ''}</p>` : '<p class="muted">Loading…</p>';
  },
  discord(d) {
    const nextEv = (d.events || []).find(e => (e.end || e.start) > Date.now());
    window.Today?.dc(d);
    const last = d.lastGeneral ? ago(d.lastGeneral) : 'unknown';
    $('#dcinfo').innerHTML = d.error ? `<p class="muted">${esc(d.error)}</p>` :
      `<p>${d.connected ? '🟢 Connected' : '🔴 Disconnected'}${d.memberCount ? ` · ${d.memberCount} members` : ''}</p><p><b>Last #general message:</b> ${last}</p>${d.botsOffline?.length ? `<p>⚠️ Offline bots: ${esc(d.botsOffline.join(', '))}</p>` : '<p class="muted">All watched bots online.</p>'}`
      + (d.events?.length ? `<h3 style="margin-top:12px">Scheduled events</h3><table>${d.events.map(e => `<tr><td>${esc(e.name)}</td><td class="muted">${when(e.start)}${e.end ? ` → ${when(e.end)}` : ''}</td></tr>`).join('')}</table>` : '');
  },
  wom(w) {
    const comps = w.competitions || [];
    $('#competitions').innerHTML = comps.length ? comps.map(c => `<div style="margin-bottom:12px"><div class="comp-head">${CLAN_ICON(c.title + ' ' + (c.metric || '')) ? `<img src="${CLAN_ICON(c.title + ' ' + (c.metric || ''))}" alt="">` : ''}<div><b>${esc(c.kind)}: ${esc(c.title)}</b><div class="muted">${c.ongoing ? '🟢 live now' : c.ended ? 'ended' : 'upcoming'} · ends ${when(c.endsAt)} · <a class="lnk" data-url="https://wiseoldman.net/competitions/${c.id}">leaderboard</a></div></div></div>
      ${c.top.length ? `<table>${c.top.map((p, i) => `<tr><td>${['🥇', '🥈', '🥉', '4', '5'][i]}</td><td>${esc(p.name)}</td><td>${p.gained.toLocaleString()}</td></tr>`).join('')}</table>` : '<p class="muted">No gains yet.</p>'}
      ${c.ended && c.top[0] ? `<div class="row" style="margin:6px 0 0">${(data.week?.winners || {})[c.id] ? '<span class="muted">Winners posted ✓</span>' : `<button class="small" data-winners="${c.id}">Post winners</button>`}<button class="small ghost" data-copy="/temprole add @${esc(c.top[0].name)} 7d ${c.kind} Champion">Copy crown command</button></div>` : ''}</div>`).join('')
      : `<p class="muted">${w.error ? esc(w.error) : 'No current competitions.'}</p>`;
    const mem = w.members || [];
    $('#members').innerHTML = mem.length ? `<table><tr><th>Member</th><th>In clan</th><th>Eligible for</th><th></th></tr>${mem.map(m => `<tr><td>${esc(m.name)} <span class="muted">${esc(m.type || '')}</span></td><td>${m.days} days</td><td>${m.suggested === 'opal' ? `<span class="muted">${m.promotedTo ? `${esc(m.promotedTo)} ✓` : 'opal'}</span>` : `<b>${esc(m.suggested)}</b>`}</td><td style="text-align:right">${m.suggested !== 'opal' && !document.body.classList.contains('friend') ? `<button class="small" data-promote="${esc(m.name)}|${esc(m.suggested)}">Promoted</button>` : ''}</td></tr>`).join('')}</table>` : `<p class="muted">${esc(w.error || 'Loading…')}</p>`;
    $('#achievements').innerHTML = (w.achievements || []).length ? w.achievements.map(a => `<li class="cheer"><small>${ago(a.at)}</small><b>${esc(a.who)}</b> ${esc(a.name)}</li>`).join('') : '<li class="muted">None yet.</li>';
    const p = w.player;
    $('#iron-sub').textContent = p ? `from your lowest skills` : '';
    $('#iron').innerHTML = (w.tips || []).length ? `<ul>${w.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : `<p class="muted">${esc(w.error || 'Loading…')}</p>`;
  },
  stream(s) {
    $('#preflight').innerHTML = (s.preflight || []).map(p => `<div class="pf"><span class="pf-state">${p.auto ? `<span class="status ${p.ok ? 'ok' : 'bad'}">${p.ok ? 'Ready' : 'Not yet'}</span>` : `<label class="status-check"><input type="checkbox" data-pf="${p.id}" ${localStorage.getItem('pf.' + p.id) === '1' ? 'checked' : ''}> You check</label>`}</span><span class="pf-label">${esc(p.label)}</span><span class="note">${esc(p.note || '')}</span></div>`).join('');
    $('#twitch').innerHTML = s.error && !s.live ? `<p class="muted">${esc(s.error)}</p>` : s.live
      ? `<div class="stat"><b>🔴 LIVE</b><span>${esc(s.game)}</span></div><div class="stat"><b>${s.viewers}</b><span>viewers</span></div><p>${esc(s.title)}</p><p class="muted">Started ${ago(s.startedAt)}</p>`
      : `<p class="muted">Offline. I check Twitch while OBS is open.</p>`;
  },
  wellness(w) {
    $('#project-saves').textContent = w.savesToday ? `💾 ${w.savesToday} project save${w.savesToday > 1 ? 's' : ''} today` : 'No project saves yet today.';
    $('#care').innerHTML = `<div class="stat"><b>${w.happiness}%</b><span>happiness</span></div><div class="stat"><b>${w.streak}</b><span>day project streak</span></div><div class="stat"><b>${w.projectToday}</b><span>project minutes today</span></div><div class="stat"><b>${w.activeMins}</b><span>minutes active</span></div>`;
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
      <div class="card"><h3>🔴 Stream</h3><div class="stat"><b>${r.stream.count}</b><span>streams</span></div><div class="stat"><b>${Math.round(r.stream.mins / 6) / 10}</b><span>hours live</span></div><div class="stat"><b>${r.stream.peak}</b><span>peak viewers</span></div></div></div>`;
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

function fcText(f) {
  if (f.learning) return `learning the trend (${Math.floor(f.days)} of 3 days)`;
  if (f.steady) return 'steady, not filling up';
  const when = new Date(f.fullAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: f.daysLeft > 300 ? 'numeric' : undefined });
  return `full around ${when} at ${f.perDay.toFixed(1)} GB a day`;
}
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
document.addEventListener('click', (e) => { if (e.target.closest('[data-checknow]')) api.invoke('refresh'); });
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
const LABELS = { ntfy: 'ntfy topic (phone alerts)', uptimerobot: 'UptimeRobot API key (optional)', jellyfin: 'Jellyfin API key', jellyseerr: 'Jellyseerr API key', sonarr: 'Sonarr API key', radarr: 'Radarr API key', prowlarr: 'Prowlarr API key', bazarr: 'Bazarr API key', qbittorrent: 'qBittorrent Web UI password', discord: 'Discord bot token', twitchClientId: 'Twitch client ID', twitchSecret: 'Twitch client secret', notion: 'Notion integration key (Discord Hub sync)', rulesWebhook: '#rules-and-access webhook URL (rules repost and edits)', butlerWebhook: 'burrow butler webhook URL (edits the Ranking System post)' };
let cfg = null;
async function loadSettings() {
  const r = await api.invoke('config'); cfg = r.config; data.cfgSecrets = r.secretsSet;
  paintConns();
  $('#ui-banners').checked = cfg.ui?.banners !== false; $('#ui-calm').checked = !!cfg.ui?.calm; $('#ui-text').value = cfg.ui?.textSize || 'normal'; $('#ui-font').value = cfg.ui?.font || 'game'; $('#ui-popover').checked = cfg.ui?.trayPopover !== false;
  // [setting, label, least, most]: numbers have a range, the rest is text or a tick
  const cfgRow = ([k, l, min, max]) => { const v = cfgVal(k), num = min != null; return `<label>${l}</label>${typeof v === 'boolean'
    ? `<input type="checkbox" data-cfg="${k}" aria-label="${l}" ${v ? 'checked' : ''} style="flex:none;width:auto">`
    : `<input data-cfg="${k}" aria-label="${l}" value="${esc(v ?? '')}" ${num ? `type="number" required min="${min}" ${max != null ? `max="${max}"` : ''}` : ''}>`}`; };
  const form = (id, rows) => { $(id).innerHTML = rows.map(cfgRow).join(''); };
  form('#addrs', [['publicUrl', 'Friend URL'], ['duckdnsHost', 'DuckDNS host']]);
  form('#twitchcfg', [['twitch.login', 'Twitch channel']]);
  form('#general', [
    ['disk.warnGB', 'Warn when free GB under', 0], ['wellness.bedtimeHour', 'Bedtime nudge after (hour, 0-4)', 0, 4], ['iron.choresReminderHour', 'Daily chores reminder (hour, 0-23)', 0, 23],
    ['wellness.breakMinutes', 'Break reminder (minutes)', 0], ['wellness.waterMinutes', 'Water reminder (minutes)', 0], ['discord.quietDays', 'Quiet server nudge after (days)', 0]
  ]);
  form('#autoheal', [['autoHeal.enabled', 'Restart things that stay down'], ['autoHeal.afterMinutes', 'After (minutes down)', 1], ['autoHeal.cooldownMinutes', 'Then wait before trying again (minutes)', 1]]);
  $('#autoheal').insertAdjacentHTML('beforeend', `<div class="muted" style="grid-column:1/-1;font-size:12px">Burrow Buddy only auto-restarts when your internet is up, and never touches ${esc(cfg.autoHeal.skip.join(', '))}.</div>`);
  form('#quiet', [['quietHours.enabled', 'Enabled'], ['quietHours.start', 'From (hour, 0-23)', 0, 23], ['quietHours.end', 'Until', 0, 23], ['quietHours.allowOutages', 'Still alert on outages']]);
  $('#restarts').innerHTML = cfg.services.map((s, i) => {
    const r = s.restart || {};
    const hint = r.kind === 'api' ? 'Restarts through its API (needs its key). Launch file if it is fully stopped:' : r.kind === 'none' ? 'No restart yet. Add a .cmd/.exe to enable:' : 'Runs:';
    return `<label>${esc(s.name)}</label><div><div class="muted" style="font-size:12px">${hint}</div><input data-restartcfg="${i}" value="${esc(restartFile(r))}" aria-label="${esc(s.name)} restart file" placeholder="C:\\path\\to\\launch.cmd"></div>`;
  }).join('');
  settingStats();
}
const restartFile = (r) => (r.kind === 'cmd' || r.kind === 'exe' ? r.file : r.kind === 'api' ? r.fallbackExe : '') || '';
// The states on the folded panels that come straight from the settings; the other panels set their own where they paint.
function settingStats() {
  if (!cfg) return;
  const hour = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`, q = cfg.quietHours, br = cfg.wellness?.breakMinutes;
  foldStat('tray', cfg.ui?.trayPopover !== false ? 'Small window' : 'Full panel');
  foldStat('text', $('#ui-text').selectedOptions[0]?.text);
  foldStat('pages', ['#sp-on-ig', '#sp-on-bd', '#ui-banners'].every(x => $(x).checked) ? 'All shown' : 'Some hidden');
  foldStat('quiet', q.enabled ? `${hour(q.start)} to ${hour(q.end)}` : 'Off');
  foldStat('reminders', br ? `Break every ${br} minutes` : '');
  foldStat('restarts', cfg.autoHeal.enabled ? 'Auto-heal on' : 'Auto-heal off', cfg.autoHeal.enabled ? 'ok' : '');
}
// Everything but keys saves as you change it. A number that makes no sense goes back to what it was.
$('#tab-settings').addEventListener('change', async (e) => {
  const i = e.target, path = i.dataset.cfg; let patch;
  if (path) {
    if (!i.validity.valid) { i.value = cfgVal(path) ?? ''; toast(`That needs to be a number${i.max ? ` from ${i.min} to ${i.max}` : ` of ${i.min} or more`}.`); return; }
    patch = cfgPatch(path, i.type === 'checkbox' ? i.checked : i.type === 'number' ? +i.value : i.value.trim());
  } else if (i.dataset.restartcfg) {
    const v = i.value.trim(), n = +i.dataset.restartcfg;
    patch = { services: cfg.services.map((s, k) => {
      if (k !== n) return s; const r = { ...(s.restart || {}) };
      if (r.kind === 'api') r.fallbackExe = v; else if (r.kind === 'cmd' || r.kind === 'exe') r.file = v; else if (v) { r.kind = /\.exe$/i.test(v) ? 'exe' : 'cmd'; r.file = v; r.image = /\.exe$/i.test(v) ? v.split('\\').pop() : undefined; }
      return { ...s, restart: r };
    }) };
  } else { settingStats(); return; } // Spaces save themselves (spaces.js)
  try { await api.invoke('saveConfig', patch); cfg = (await api.invoke('config')).config; } catch { toast('That didn\'t save. Try again.'); return; }
  if (path?.startsWith('ui.')) applyUi(cfg.ui);
  settingStats(); foldSaved(i);
});

api.invoke('config').then(r => { applyUi(r.config.ui); HATS = r.hats; GLASSES = r.glasses; data.cfgSecrets = r.secretsSet; renderLocked(r.locked); setMode(r.mode); renderWear(); });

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
  const OLD_SUB = { overview: 'jf', friends: 'jf', fix: 'health', golive: 'live', stream: 'live' };
  window.showSub = (s) => {
    s = OLD_SUB[s] || s;
    document.querySelectorAll('#burrow-nav button').forEach(x => x.classList.toggle('on', x.dataset.sub === s));
    document.querySelectorAll('#tab-burrow .sub').forEach(x => x.classList.toggle('on', x.id === `sub-${s}`));
    if (s === 'live') api.invoke('preflight').then(() => {});
    fitSubnav($('#burrow-nav'));
  };
  function paint() {
    $('#b-url').innerHTML = esc(G.friendUrl).replace(/\./g, '.<wbr>').replace('//', '//<wbr>');
    $('#b-req').innerHTML = esc(G.requestsUrl).replace(/\./g, '.<wbr>').replace('//', '//<wbr>');
    // The home address comes from the owner's own data, never from this public file.
    const lan = $('#b-lan'); lan.classList.toggle('hidden', !G.lanUrl); lan.querySelector('code').textContent = (G.lanUrl || '').replace(/^https?:\/\//, ''); lan.querySelector('button').dataset.copy = G.lanUrl || '';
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
    const wk = (() => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return d.toLocaleDateString('en-CA'); })(); window.__wk = wk;
    $('#weekly').innerHTML = G.weekly.map(([t, s], i) => `<label class="check"><input type="checkbox" data-weekly="${i}" ${localStorage.getItem(`wk.${wk}.${i}`) === '1' ? 'checked' : ''}> <span><b>${esc(t)}</b><br><span class="muted">${esc(s)}</span></span></label>`).join('');
    $('#theme-steps').innerHTML = G.theme.map(s => `<li>${esc(s)}</li>`).join('');
    $('#scripts').innerHTML = G.scripts.map(([f, d]) => `<div class="listrow"><div><b>${esc(f.replace('.cmd', ''))}</b><div class="muted">${esc(d)}</div></div><button class="small ghost" data-script="${esc(f)}">Run</button></div>`).join('');
    // how it works
    $('#flow').innerHTML = G.flow.map((s, i) => `<div class="step"><div class="ic">${s.icon}</div><b>${i + 1}. ${esc(s.name)}</b><span>${esc(s.text)}</span></div>`).join('');
    $('#apps').innerHTML = G.apps.map(([n, d, u]) => `<div class="listrow"><div><b>${esc(n)}</b><div class="muted">${esc(d)}</div></div>${u ? `<button class="small ghost" data-url="${esc(u)}">Open</button>` : ''}</div>`).join('');
    $('#facts').innerHTML = `<div class="kv">${G.facts.map(([k, v]) => `<div>${esc(k)}</div><div>${esc(v)}</div>`).join('')}</div>`;
    $('#folders').innerHTML = G.folders.map(([n, p]) => `<div class="listrow"><div><b>${esc(n)}</b><div class="muted">${esc(p)}</div></div><button class="small ghost" data-path="${esc(p)}">Open</button></div>`).join('');
  }
  window.paintBurrow = paint; paint();
  $('#b-copy-url').addEventListener('click', (e) => { api.invoke('copy', G.friendUrl); e.target.textContent = 'Copied ✓'; });
  $('#b-open-url').addEventListener('click', () => api.invoke('openUrl', G.friendUrl));
  $('#b-copy-req').addEventListener('click', (e) => { api.invoke('copy', G.requestsUrl); e.target.textContent = 'Copied ✓'; });
  $('#b-open-req').addEventListener('click', () => api.invoke('openUrl', G.requestsUrl));
  document.addEventListener('change', (e) => { if (e.target.dataset.weekly) localStorage.setItem(`wk.${window.__wk}.${e.target.dataset.weekly}`, e.target.checked ? '1' : '0'); });
  // buttons used across the guide
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-url],[data-path],[data-script],[data-refresh]'); if (!t) return;
    if (t.dataset.url) api.invoke('openUrl', { url: t.dataset.url, shift: e.shiftKey });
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
  const fc = (sys.forecast || []).find(x => x.name === 'D'), soon = fc?.daysLeft != null && fc.daysLeft < 28;
  out.push(d ? tile('Space for new stuff (D:)', `${Math.round(d.freeGB)} GB free`, d.freeGB < 100 ? 'Getting full. Time to clean up.' : fc && !fc.learning ? fcText(fc) : 'Plenty of room.', d.freeGB < 100 || soon ? 'bad' : d.freeGB < 250 || (fc?.daysLeft != null && fc.daysLeft < 90) ? 'meh' : 'good') : tile('Space for new stuff (D:)', '—', 'Only shown on Homebase.', ''));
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
  const bad = out.filter(t => t.startsWith('<div class="tile bad"'));
  if (bad.length > 1) {
    const labels = bad.map(t => (t.match(/<div class="label">(.*?)<\/div>/) || [])[1] || '').filter(Boolean);
    const rest = out.filter(t => !bad.includes(t));
    rest.unshift(`<div class="tile bad wide click" data-needgo="burrow|fix" title="Open Fix it"><div class="label">Needs a look</div><div class="value">${bad.length} things wrong</div><div class="hint">${labels.map(esc).join(' · ')}. Open Fix it.</div></div>`);
    out.length = 0; out.push(...rest);
  }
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
  if (!window.CLAN) return;
  const BASE = JSON.parse(JSON.stringify(window.CLAN));
  let G = window.CLAN, hubView = null;
  const img = (p, cls = 'ico') => `<img class="${cls}" src="${G.art}${p}" alt="">`;
  const dimg = (key, p, cls = 'ico') => discordEmoji(G.emoji?.[key], G.art + p, cls);
  const nice = (id) => id.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const norm = (s) => String(s || '').toLowerCase().replace(/-/g, ' ').trim();
  window.showClanSub = (s) => {
    if (s === 'mod') s = 'server';
    document.querySelectorAll('#clan-nav button').forEach(x => x.classList.toggle('on', x.dataset.csub === s));
    document.querySelectorAll('#tab-clan .csub').forEach(x => x.classList.toggle('on', x.id === `csub-${s}`));
    window.paintClanHero?.(s);
    fitSubnav($('#clan-nav'));
  };
  document.querySelectorAll('#clan-nav button').forEach(b => b.addEventListener('click', () => showClanSub(b.dataset.csub)));
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-csubgo]'); if (t) showClanSub(t.dataset.csubgo); });

  // Built-in guide, then your Burrow Buddy edits, then the Notion hub (the source of truth) on top.
  function compose(v) {
    const g = JSON.parse(JSON.stringify(BASE)), o = v?.overrides || {}, c = v?.clan;
    if (c?.facts?.length) g.facts = c.facts; else if (o.facts) g.facts = o.facts;
    g.greeting = c?.greeting || o.greeting || g.greeting;
    g.leave = c?.leave || o.leave || 'Sorry to see you go {user}';
    g.onboarding = o.onboarding || g.onboarding;
    g.ranks = g.ranks.map(r => { const n = c?.ranks?.find(x => norm(x.name) === norm(r.id)), ov = o.ranks?.[r.id] || {}; return { ...r, what: n?.what ?? ov.what ?? r.what, how: ov.how ?? r.how }; });
    g.promoRule = c?.promo || o.promoRule || '';
    g.promoRules = o.promoSteps || g.promoRules;
    g.specialty = g.specialty.map(s => ({ ...s, how: c?.specialty?.find(x => norm(x.name) === norm(s.name))?.how ?? o.specialty?.[s.name] ?? s.how }));
    g.chain = g.chain.map(([i, n, d]) => {
      const nc = c?.chain?.find(x => norm(x.name) === norm(n)), ov = o.chain?.[n] || {};
      const purpose = nc?.purpose ?? ov.purpose, held = nc?.heldBy ?? ov.heldBy ?? '';
      const desc = purpose ? purpose.replace(/\.?$/, '.') + (/tbd/i.test(held) ? ' Nobody yet.' : held && !/^bots$/i.test(held) ? ` Held by ${held}.` : '') : d;
      return [i, n, desc, purpose ?? d, held];
    });
    if (c?.rules?.length) g.rules = c.rules; else if (o.rules) g.rules = o.rules;
    if (c?.roles) for (const k of Object.keys(g.emoji)) { const r = c.roles[norm(k)] || c.roles[norm(k).split(' (')[0]]; if (r?.emojiId) g.emoji[k] = r.emojiId; }
    return g;
  }

  // Listeners that only need setting once.
  $('#c-copy-invite').addEventListener('click', (e) => { api.invoke('copy', G.invite); e.target.textContent = 'Copied ✓'; });
  $('#c-copy-recruit').addEventListener('click', (e) => {
    api.invoke('copy', `🐾 **Your Clan** is recruiting!\nA small, cozy OSRS clan. No requirements, all account types welcome (ironmen get extra respect).\nCC: Your Clan · Home world 322\nWeekly Boss of the Week + Skill of the Week, socials and bingo.\n*Life is good here.*\n${G.invite}`);
    e.target.textContent = 'Copied ✓';
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-pick]'); if (!t) return;
    const [k, v] = t.dataset.pick.split('|'); $('#d-kind').value = k; $('#d-target').value = v; $('#d-target').focus();
  });
  document.addEventListener('change', (e) => { if (e.target.dataset.clantodo) localStorage.setItem('ct.' + e.target.dataset.clantodo, e.target.checked ? '1' : '0'); });

  function paint() {
    window.CLAN = G;
    $('#c-invite').textContent = G.invite.replace('https://', '');
    $('#c-facts').innerHTML = `<div class="kv">${G.facts.map(([k, v]) => `<div>${esc(k)}</div><div>${esc(v)}</div>`).join('')}</div>`;
    $('#c-links').innerHTML = G.links.map(([l, u, i]) => `<button class="small ghost" data-url="${esc(u)}">${img(i, 'hico')} ${esc(l)}</button>`).join('');
    $('#c-onboard').textContent = G.onboarding;
    $('#c-greeting').textContent = '“' + G.greeting + '”';
    $('#c-ranks').innerHTML = G.ranks.map(r => `<div class="gem">${dimg(r.id, `ranks/${r.id}.png`)}<div><b>${esc(r.name)}</b><div class="what">${esc(r.what)}</div><div class="how">${esc(r.how)}</div></div></div>`).join('');
    $('#c-promo').innerHTML = (G.promoRule ? `<p class="why" style="margin-top:0">${esc(G.promoRule)}</p>` : '') + G.promoRules.map(s => `<li>${esc(s)}</li>`).join('');
    $('#c-specialty').innerHTML = G.specialty.map(s => `<div class="irow">${dimg(s.name, s.icon)}<div class="grow"><b>${esc(s.name)}</b><div class="muted">${esc(s.how)}</div></div></div>`).join('')
      + `<div class="note">Champion roles are timed. Use <code>${esc(G.crown)}</code> (or SOTW Champion) so Carl-bot takes them off after a week.</div>`;
    $('#c-chain').innerHTML = G.chain.map(([i, n, d]) => `<div class="irow">${dimg(n, i.includes('/') ? `${i}.png` : `ranks/${i}.png`)}<div class="grow"><b>${esc(n)}</b><div class="muted">${esc(d)}</div></div></div>`).join('');
    $('#c-self').innerHTML = G.selfRoles.map(([grp, roles]) => `<div class="muted" style="margin-top:8px">${esc(grp)}</div>` + roles.map(([n, i]) => `<div class="irow">${dimg(n, i)}<div class="grow">${esc(n)}</div></div>`).join('')).join('');
    $('#c-event-steps').innerHTML = G.eventSteps.map(s => `<li>${esc(s)}</li>`).join('');
    $('#c-crown').textContent = G.crown;
    const pick = (kind, id) => `<button data-pick="${kind}|${esc(nice(id))}">${img(`${kind === 'BOTW' ? 'bosses' : 'skills'}/${id}.png`)}${esc(nice(id))}</button>`;
    $('#c-bosses').innerHTML = G.bossIdeas.map(b => pick('BOTW', b)).join('');
    $('#c-skills').innerHTML = G.skillIdeas.map(s => pick('SOTW', s)).join('');
    $('#c-rules').innerHTML = G.rules.map(r => `<li>${esc(r)}</li>`).join('');
    $('#c-modhelp').innerHTML = G.modHelp.map(p => `<details class="fix"><summary><span>${p.icon}</span>${esc(p.title)}</summary><div class="body">
      <ol class="steps">${p.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>${p.tip ? `<div class="note">💡 ${esc(p.tip)}</div>` : ''}</div></details>`).join('');
    $('#c-automod-how').textContent = G.automodHow;
    $('#c-automod-first').innerHTML = G.automodFirst.map(s => `<li>${esc(s)}</li>`).join('');
    $('#c-automod').innerHTML = `<tr class="muted"><td>Rule</td><td>Now</td><td>Set it to</td><td>Then</td><td>Why</td></tr>` + G.automod.map(([n, at, then, st, why]) =>
      `<tr><td><b>${esc(n)}</b></td><td><span class="pill ${st}">${st === 'on' ? 'Working' : 'Not set'}</span></td><td>${esc(at)}</td><td>${esc(then)}</td><td class="muted">${esc(why)}</td></tr>`).join('');
    $('#c-bots').innerHTML = G.bots.map(b => `<div class="irow">${img(b.icon)}<div class="grow"><b>${esc(b.name)}</b><div class="muted">${esc(b.job)}</div></div>${b.url ? `<button class="small ghost" data-url="${esc(b.url)}">Open</button>` : ''}</div>`).join('');
    paintTodos();
    $('#c-channels').innerHTML = `<div class="kv">${G.channels.map(([k, v]) => `<div>${esc(k)}</div><div>${esc(v)}</div>`).join('')}</div>`;
    $('#c-fun').innerHTML = ['capybara-walk', 'crab-dance', 'bob-cat', 'smooth-dance', 'rat'].map(f => img(`fun/${f}.gif`, '')).join('');
    paintDiscord();
    if (typeof clanTiles === 'function') clanTiles();
  }

  // ---------- server to-dos, live from the Notion database ----------
  const todoRow = (key) => ([t, d], i) => `<label class="check" style="align-items:flex-start"><input type="checkbox" data-clantodo="${key}${i}" ${localStorage.getItem(`ct.${key}${i}`) === '1' ? 'checked' : ''}> <span><b>${esc(t)}</b><br><span class="muted">${esc(d)}</span></span></label>`;
  function paintTodos() {
    const v = hubView, live = v?.todos?.length && v.hasKey;
    $('#c-hubline').innerHTML = !v?.hasKey ? `Showing Burrow Buddy's built-in list. <a class="lnk" data-tab-go="settings">Add a Notion key</a> to sync with your hub.`
      : v.error && v.error !== 'nokey' ? `⚠️ ${esc(v.error)}` : v.at ? `🟢 Synced with Notion ${esc(ago(v.at))}` : 'Reading your hub…';
    if (!live) { $('#c-todo').innerHTML = G.todo.map(todoRow('t')).join(''); $('#c-done').innerHTML = G.done.map(d => `<span class="chip yes">✓ ${esc(d)}</span>`).join(''); }
    else {
      const open = v.todos.filter(t => t.status !== 'Done'), done = v.todos.filter(t => t.status === 'Done').slice(0, 10);
      $('#c-todo').innerHTML = open.length ? open.map(t => `<label class="check" style="align-items:flex-start"><input type="checkbox" data-hubtodo="${esc(t.id)}"> <span><b>${esc(t.title)}</b>
        <span class="chip">${esc(t.status || 'Not started')}</span>${t.type ? ` <span class="chip">${esc(t.type)}</span>` : ''}${t.area.map(a => ` <span class="chip">${esc(a)}</span>`).join('')}
        ${t.notes ? `<br><span class="muted">${esc(t.notes)}</span>` : ''}</span></label>`).join('') : '<div class="muted">Nothing open. The Burrow is tidy. 🎉</div>';
      $('#c-done').innerHTML = done.map(t => `<span class="chip yes click" data-hubundo="${esc(t.id)}" title="Click to reopen">✓ ${esc(t.title)}</span>`).join('');
    }
    $('#c-quick').innerHTML = G.quick.map(todoRow('q')).join('');
  }
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };
  document.addEventListener('change', async (e) => {
    const id = e.target.dataset?.hubtodo; if (!id) return;
    e.target.disabled = true; const r = await api.invoke('hub', { op: 'todo', id, done: e.target.checked });
    if (r && r.ok === false) { e.target.checked = !e.target.checked; e.target.disabled = false; $('#c-hubline').textContent = '⚠️ ' + r.msg; }
  });
  document.addEventListener('click', async (e) => { const t = e.target.closest('[data-hubundo]'); if (t) { t.textContent = '…'; await api.invoke('hub', { op: 'todo', id: t.dataset.hubundo, done: false }); } });
  $('#c-hubrefresh').addEventListener('click', async (e) => { e.target.textContent = 'Reading…'; await api.invoke('hub', { op: 'refresh' }); e.target.textContent = 'Refresh'; });

  // ---------- edit buttons ----------
  const SECTIONS = { basics: ['#c-facts', 'The basics'], newpeople: ['#c-onboard', 'What new people see'], ranks: ['#c-ranks', 'Gem ranks'], promotions: ['#c-promo', 'How promotions work'], specialty: ['#c-specialty', 'Specialty ranks'], chain: ['#c-chain', 'Chain of command'], rules: ['#c-rules', 'The rules'] };
  for (const [k, [sel]] of Object.entries(SECTIONS)) {
    const h = $(sel)?.closest('.card')?.querySelector('h3'); if (!h) continue;
    h.insertAdjacentHTML('beforeend', `<button class="small ghost cedit-btn" data-cedit="${k}" data-owner>📝 Edit</button>`);
  }
  const field = (name, value, ph = '', big = false) => big ? `<textarea data-f="${name}" rows="4" placeholder="${esc(ph)}">${esc(value)}</textarea>` : `<input data-f="${name}" value="${esc(value)}" placeholder="${esc(ph)}">`;
  function form(sec) {
    if (sec === 'basics') return `<div id="ce-rows">${G.facts.map(([k, v]) => `<div class="row ce-row">${field('k', k, 'Label')}${field('v', v, 'Value')}<button class="small ghost" data-ce-del>✕</button></div>`).join('')}</div><button class="small ghost" data-ce-add>+ Add a line</button>`;
    if (sec === 'newpeople') return `<label>Carl-bot welcome message <small class="muted">({user} becomes their name)</small></label>${field('greeting', G.greeting, '', true)}
      <label>Goodbye message</label>${field('leave', G.leave)}<label>What onboarding asks (your notes, shown in Burrow Buddy)</label>${field('onboarding', G.onboarding, '', true)}`;
    if (sec === 'ranks') return G.ranks.map(r => `<div class="ce-row" data-id="${r.id}" data-was="${esc(r.what)}" data-name="${esc(r.name)}"><b>${dimg(r.id, `ranks/${r.id}.png`)} ${esc(r.name)}</b><div class="row">${field('what', r.what, 'What it is (shows in Discord)')}${field('how', r.how, 'How to earn it')}</div></div>`).join('');
    if (sec === 'promotions') return `<label>The rule <small class="muted">(your Notion hub)</small></label>${field('rule', G.promoRule, 'e.g. The months are a minimum, activity decides', true)}
      <label>Steps</label><div id="ce-rows">${G.promoRules.map(s => `<div class="row ce-row">${field('s', s)}<button class="small ghost" data-ce-del>✕</button></div>`).join('')}</div><button class="small ghost" data-ce-add>+ Add a step</button>`;
    if (sec === 'specialty') return G.specialty.map(s => `<div class="ce-row" data-name="${esc(s.name)}" data-was="${esc(s.how)}"><b>${esc(s.name)}</b>${field('how', s.how, 'Requirement (shows in Discord)')}</div>`).join('');
    if (sec === 'rules') return `<div id="ce-rows">${G.rules.map((t, i) => `<div class="row ce-row" data-idx="${hubView?.clan?.rules?.length ? i : ''}" data-was="${esc(t)}"><textarea data-f="s" rows="2">${esc(t)}</textarea><button class="small ghost" data-ce-del>✕</button></div>`).join('')}</div><button class="small ghost" data-ce-add>+ Add a rule</button>`;
    if (sec === 'chain') return G.chain.map(([, n, , p, h]) => `<div class="ce-row" data-name="${esc(n)}" data-was="${esc(p)}"><b>${esc(n)}</b><div class="row">${field('purpose', p, 'What they do (shows in Discord)')}${field('held', h, 'Held by')}</div></div>`).join('');
  }
  function collect(sec, box) {
    const rows = [...box.querySelectorAll('.ce-row')], f = (el, n) => el.querySelector(`[data-f="${n}"]`)?.value ?? '';
    if (sec === 'basics') return { facts: rows.map(r => [f(r, 'k'), f(r, 'v')]) };
    if (sec === 'newpeople') return { greeting: f(box, 'greeting'), leave: f(box, 'leave'), onboarding: f(box, 'onboarding') };
    if (sec === 'ranks') return { ranks: rows.map(r => ({ id: r.dataset.id, name: r.dataset.name, was: r.dataset.was, what: f(r, 'what'), how: f(r, 'how') })) };
    if (sec === 'promotions') return { rule: f(box, 'rule'), steps: rows.map(r => f(r, 's')) };
    if (sec === 'specialty') return { specialty: rows.map(r => ({ name: r.dataset.name, was: r.dataset.was, how: f(r, 'how') })) };
    if (sec === 'rules') return { rules: rows.map(r => ({ idx: r.dataset.idx === '' || r.dataset.idx == null ? null : +r.dataset.idx, was: r.dataset.was || '', text: f(r, 's') })) };
    if (sec === 'chain') return { chain: rows.map(r => ({ name: r.dataset.name, was: r.dataset.was, purpose: f(r, 'purpose'), heldBy: f(r, 'held') })) };
  }
  const DISCORD_NOTE = { ranks: 'Changes to "what it is" go to the Ranking System post in #get-roles.', specialty: 'Requirements go to the Ranking System post in #get-roles.', chain: '"What they do" goes to the Ranking System post in #get-roles.',
    newpeople: 'Carl-bot and Discord Onboarding can\'t be changed by a bot, so after saving Burrow Buddy gives you copy buttons.', basics: 'Saved to the Overview table in your Notion hub.', rules: 'Saved to the Rules list in your Notion hub. Once Burrow Buddy has reposted the rules, changes wait for you to press Update Discord on Rules & mod.', promotions: 'The rule goes to your Notion hub. Steps stay in Burrow Buddy.' };
  let editing = null;
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-cedit]');
    if (b) { editing = b.dataset.cedit; $('#ce-title').textContent = 'Edit: ' + SECTIONS[editing][1]; $('#ce-note').textContent = DISCORD_NOTE[editing] || ''; $('#ce-body').className = ['newpeople', 'promotions'].includes(editing) ? 'form' : ''; $('#ce-body').innerHTML = form(editing); $('#ce-out').innerHTML = ''; $('#cedit').classList.remove('hidden'); return; }
    if (e.target.closest('[data-ce-del]')) { const row = e.target.closest('.ce-row'); if (row.dataset.was) { row.querySelector('[data-f]').value = ''; row.classList.add('hidden'); } else row.remove(); return; }
    if (e.target.closest('[data-ce-add]')) { const rows = $('#ce-rows'); rows.insertAdjacentHTML('beforeend', editing === 'basics' ? `<div class="row ce-row">${field('k', '', 'Label')}${field('v', '', 'Value')}<button class="small ghost" data-ce-del>✕</button></div>` : `<div class="row ce-row">${field('s', '', '', editing === 'rules')}<button class="small ghost" data-ce-del>✕</button></div>`); return; }
    if (e.target.id === 'ce-cancel' || e.target.id === 'cedit') { $('#cedit').classList.add('hidden'); editing = null; }
  });
  $('#ce-save').addEventListener('click', async () => {
    const sec = editing, data = collect(sec, $('#ce-body')); $('#ce-save').disabled = true; $('#ce-out').textContent = 'Saving…';
    const r = await api.invoke('hub', { op: 'edit', section: sec, data }); $('#ce-save').disabled = false;
    const where = { saved: 'Saved to Burrow Buddy and your Notion hub ✓', partly: 'Saved to Burrow Buddy. Notion only took part of it:', offline: 'Saved to Burrow Buddy. Notion couldn\'t be reached, so try Refresh on Bots & setup later.', nokey: 'Saved to Burrow Buddy. Add a Notion key in Settings and edits go to your hub too.' }[r?.notion] || (r?.msg ? '⚠️ ' + r.msg : 'Saved.');
    let html = `<div>${esc(where)}</div>${(r?.notes || []).map(n => `<div class="muted">${esc(n)}</div>`).join('')}`;
    if (r?.rules) html += `<div class="note">${hubView?.rulesPosts?.state === 'done' ? 'Rule changes are waiting in the card at the top of Rules &amp; mod. Press Update Discord there.' : 'Discord still has your original rules post. Use "Let Burrow Buddy edit the rules post" on Rules &amp; mod once, then these changes can go to Discord.'}</div>`;
    if (r?.discord) html += `<div class="note">${r.discord} change${r.discord > 1 ? 's' : ''} ready for Discord. Check them in the card at the top of Ranks &amp; roles, then press Update Discord.</div>`;
    if (sec === 'rules') { /* nothing extra */ }
    if (sec === 'newpeople') html += `<div class="row"><button class="small" data-copytext="${esc(data.greeting)}">Copy welcome message</button><button class="small ghost" data-url="https://carl.gg/dashboard/000000000000000001/welcome">Open Carl-bot welcome</button>
      <button class="small ghost" data-url="https://discord.com/channels/000000000000000001/customize-community">Open Discord Onboarding</button></div><div class="muted">In Carl-bot: Welcome → paste into the join message → Save. Onboarding lives in Server Settings → Onboarding.</div>`;
    $('#ce-out').innerHTML = html;
  });
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-copytext]'); if (t) { api.invoke('copy', t.dataset.copytext); t.textContent = 'Copied ✓'; } });

  // ---------- Discord: Ranking System post ----------
  const roleName = (id) => { for (const [n, r] of Object.entries(hubView?.clan?.roles || {})) if (r.roleId === id) return n; return 'role'; };
  const readable = (s) => esc(s || '').replace(/&lt;:(\w+):(\d+)&gt;/g, (m, n, id) => discordEmoji(id, '', 'ico')).replace(/&lt;@&amp;(\d+)&gt;/g, (m, id) => `<b>@${esc(roleName(id))}</b>`);
  function paintDiscord() {
    const p = hubView?.pending || {}, n = Object.keys(p).length, box = $('#c-discord'); if (!box) return;
    box.classList.toggle('hidden', !n);
    $('#cd-summary').textContent = n ? `${n} change${n > 1 ? 's' : ''} waiting: ${Object.values(p).map(x => x.name).join(', ')}.` : '';
    $('#cd-send').disabled = !hubView?.hasWebhook;
    $('#cd-hint').innerHTML = hubView?.hasWebhook ? '' : 'Add the burrow butler webhook URL in <a class="lnk" data-tab-go="settings">Settings</a> to send. Preview works without it.';
  }
  $('#cd-preview').addEventListener('click', async () => {
    $('#cd-out').textContent = 'Fetching the live post…'; const r = await api.invoke('hub', { op: 'preview' });
    if (!r?.ok) { $('#cd-out').textContent = '⚠️ ' + (r?.msg || 'Could not build the preview.'); return; }
    $('#cd-out').innerHTML = `<div class="muted">From ${r.source === 'discord' ? 'the live post in #get-roles' : 'the copy in your Notion hub'}: <b>${esc(r.title)}</b></div>` +
      (r.changed.length ? r.changed.map(c => `<div class="dline old">− ${readable(c.before)}</div><div class="dline new">+ ${readable(c.after)}</div>`).join('') : '<div>Already matches. Nothing to send.</div>');
  });
  $('#cd-send').addEventListener('click', async (e) => {
    e.target.disabled = true; const pv = await api.invoke('hub', { op: 'preview' }); e.target.disabled = false;
    if (!pv?.ok) { $('#cd-out').textContent = '⚠️ ' + (pv?.msg || 'Could not build the preview.'); return; }
    const ok = await confirmSheet({ where: 'Discord · #get-roles · burrow butler webhook', title: `Edit the "${pv.title || 'Ranking System'}" post`,
      body: pv.changed.length ? pv.changed.map(c => `<div class="dline old">− ${readable(c.before)}</div><div class="dline new">+ ${readable(c.after)}</div>`).join('') : '<div>Already matches. Nothing to send.</div>',
      note: 'The Notion hub copy updates too. Burrow Buddy edits the existing message and never deletes one.', button: 'Post to #get-roles', disabled: !pv.changed.length });
    if (!ok) return;
    e.target.textContent = 'Updating…'; const r = await api.invoke('hub', { op: 'apply' });
    e.target.textContent = 'Review & post'; $('#cd-out').textContent = r?.ok ? '✅ ' + r.msg : '⚠️ ' + (r?.msg || 'Failed.');
  });
  $('#cd-discard').addEventListener('click', async () => { await api.invoke('hub', { op: 'discard' }); $('#cd-out').textContent = ''; });

  // ---------- BOTW / SOTW banners ----------
  // One picture slot above the Clan tabs. Each tab shows its own picture(s); every one can be swapped and reset.
  const B = '../assets/clan/banners/';
  const ORIG = { welcome: B + 'welcome.svg', ranks: B + 'welcome.svg', botw: B + 'heading-1.png', sotw: B + 'heading-4.png', members: B + 'welcome.svg' };
  const NAME = { welcome: 'Welcome to Your Clan', ranks: 'Ranks, roles and what they mean', botw: 'Boss of the Week', sotw: 'Skill of the Week', members: 'Wise Old Man' };
  const HERO = { overview: ['welcome'], ranks: ['ranks'], events: ['botw', 'sotw'], members: ['members'], server: ['welcome'] };
  let custom = {}, heroTab = 'overview';
  window.paintClanHero = (tab) => {
    if (tab) heroTab = tab; const kinds = HERO[heroTab] || ['welcome'], two = kinds.length > 1;
    $('#c-hero').classList.toggle('two', two);
    $('#c-hero-imgs').innerHTML = kinds.map(k => `<img src="${custom[k] || ORIG[k]}" alt="${NAME[k]}">`).join('');
    $('#c-hero-swap').innerHTML = kinds.map(k => `<button class="small" data-banner="pick|${k}">${two ? `Change ${k.toUpperCase()}` : 'Change picture'}</button>${custom[k] ? `<button class="small" data-banner="reset|${k}">${two ? `Original ${k.toUpperCase()}` : 'Use the original'}</button>` : ''}`).join('');
  };
  async function banners(op, kind) {
    const r = await api.invoke('banner', { op, kind }); custom = r?.banners || {};
    window.paintClanHero();
    window.onBanners?.(custom);
    const note = $('#bn-note'); if (note) note.textContent = op === 'copy' ? (r?.ok ? 'Copied. Paste it into Discohook or Discord.' : r?.msg || '') : op === 'pick' && r?.ok !== false ? 'New picture saved' : '';
  }
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-banner]'); if (t) { const [op, kind] = t.dataset.banner.split('|'); banners(op, kind); } });
  banners();

  // ---------- Rules: one-time repost, then in-place edits ----------
  function paintRules() {
    const p = hubView?.rulesPosts, done = p?.state === 'done', pend = hubView?.rulesPending || [];
    $('#c-rulesmove').classList.toggle('hidden', !hubView || !!(done && p.finished));
    $('#rm-steps').classList.toggle('hidden', done); $('#c-rulesmove .why').classList.toggle('hidden', done); $('#rm-scan').classList.toggle('hidden', done); $('#rm-go').classList.toggle('hidden', done);
    if (done && !p.finished && !$('#rm-out').dataset.after) { $('#rm-out').dataset.after = '1'; $('#rm-out').innerHTML = afterSteps({ count: p.items.length, access: p.access, old: p.items.map(x => x.from), accessLink: p.access ? `https://discord.com/channels/000000000000000001/000000000000000002/${p.access}` : null }); }
    $('#rm-hint').innerHTML = hubView?.hasRulesHook ? (p?.state === 'partial' ? `Stopped part way last time (${p.items.length} posted). Repost carries on from there.` : '') : 'No #rules-and-access webhook in Settings yet.';
    $('#c-rulesdiscord').classList.toggle('hidden', !(done && pend.length));
    $('#c-rulesstate').innerHTML = done && p.finished ? `Burrow Buddy manages the rules post now. <button class="small ghost" data-rmreset>Start over</button>` : '';
    $('#rd-summary').textContent = pend.length ? `${pend.length} rule change${pend.length > 1 ? 's' : ''} waiting.` : '';
  }
  let scanned = null;
  $('#rm-scan').addEventListener('click', async () => {
    $('#rm-out').textContent = 'Reading #rules-and-access…'; const r = await api.invoke('hub', { op: 'rulesScan' });
    if (!r?.ok) { $('#rm-out').textContent = '⚠️ ' + (r?.msg || 'Could not read the channel.'); return; }
    scanned = r.messages || [];
    $('#rm-out').innerHTML = `<div class="muted">${scanned.length} message${scanned.length === 1 ? '' : 's'} from you, oldest first. These get reposted in this order.</div>` + scanned.map((m, i) =>
      `<div class="dline">${i + 1}. ${m.images.length ? `🖼️ ${esc(m.images.join(', '))} ` : ''}${esc((m.content || '').slice(0, 160))}${(m.content || '').length > 160 ? '…' : ''}${m.reactions.length ? ` <span class="muted">· reactions: ${m.reactions.map(x => readable(x.emoji) + ' ' + x.count).join(' ')}</span>` : ''}</div>`).join('');
    $('#rm-go').disabled = !scanned.length || !r.hasHook;
    if (r.hookMsg) $('#rm-out').insertAdjacentHTML('afterbegin', `<div class="note">⚠️ ${esc(r.hookMsg)}</div>`);
  });
  $('#rm-go').addEventListener('click', async (e) => {
    const ok = await confirmSheet({ where: 'Discord · #rules-and-access · webhook', title: `Repost ${scanned?.length || ''} messages`, body: $('#rm-out').innerHTML,
      note: 'Burrow Buddy posts copies through the webhook. Your originals stay until you delete them.', button: `Post ${scanned?.length || ''} messages` });
    if (!ok) return;
    e.target.disabled = true; e.target.textContent = 'Posting…';
    const r = await api.invoke('hub', { op: 'rulesRepost' }); e.target.textContent = 'Repost them through the webhook'; e.target.disabled = false;
    if (!r?.ok) { $('#rm-out').innerHTML = `<div>⚠️ ${esc(r?.msg || 'Failed.')}</div>`; return; }
    $('#rm-out').dataset.after = '1'; $('#rm-out').innerHTML = afterSteps(r);
  });
  function afterSteps(r) {
    return `<div>✅ Reposted ${r.count} messages. Three things left, all yours:</div><ol class="steps">
      <li>Carl-bot reaction role: carl.gg → Reaction roles → add the clan emoji → <b>homies</b> on the new access message${r.access ? ` (ID <code>${esc(r.access)}</code> <button class="small ghost" data-copytext="${esc(r.access)}">Copy ID</button>)` : ''}. Remove the old one.</li>
      <li>React to the new access message with the clan emoji so people have something to click.</li>
      <li>Delete your ${r.old.length} old messages in #rules-and-access (Burrow Buddy never deletes). People keep the homies role they already have.</li></ol>
      <div class="row">${r.accessLink ? `<button class="small" data-url="${esc(r.accessLink)}">Open the new access message</button>` : ''}<button class="small ghost" data-url="https://carl.gg/dashboard/000000000000000001/reactionroles">Open Carl-bot reaction roles</button><button class="small ghost" id="rm-finished">I've done these</button></div>
      <details style="margin-top:8px"><summary class="muted">Posted in the wrong place?</summary><p class="muted">Delete the copies Burrow Buddy posted there, fix the webhook's channel (Server Settings → Integrations → Webhooks → set it to #rules-and-access), then start over. Your original messages are still in #rules-and-access, so Burrow Buddy copies those again.</p>
        <button class="small ghost" id="rm-reset">Start over</button></details>`;
  }
  document.addEventListener('click', async (e) => {
    if (e.target.id === 'rm-finished') api.invoke('hub', { op: 'rulesFinished' });
    if (e.target.id === 'rm-reset' || e.target.matches('[data-rmreset]')) {
      if (!await confirmSheet({ where: 'Burrow Buddy only (nothing is posted or deleted)', title: 'Start the rules repost over', body: '<div>Burrow Buddy forgets which messages it posted, so you can repost from your originals.</div>', button: 'Start over' })) return;
      await api.invoke('hub', { op: 'rulesReset' }); delete $('#rm-out').dataset.after; $('#rm-out').innerHTML = '<div class="muted">Reset. Fix the webhook\'s channel if needed, then Check the current posts and Repost.</div>'; scanned = null; $('#rm-go').disabled = true;
    }
  });
  $('#rd-preview').addEventListener('click', async () => {
    $('#rd-out').textContent = 'Fetching the live post…'; const r = await api.invoke('hub', { op: 'rulesPreview' });
    if (!r?.ok) { $('#rd-out').textContent = '⚠️ ' + (r?.msg || 'Could not build the preview.'); return; }
    $('#rd-out').innerHTML = (r.changed.length ? r.changed.map(c => `${c.before ? `<div class="dline old">− ${readable(c.before)}</div>` : ''}${c.after ? `<div class="dline new">+ ${readable(c.after)}</div>` : ''}`).join('') : '<div>Already matches.</div>')
      + (r.missing.length ? `<div class="note">Couldn't find these in the post, so they won't change: ${r.missing.map(esc).join(' · ')}</div>` : '');
  });
  $('#rd-send').addEventListener('click', async (e) => {
    e.target.disabled = true; const pv = await api.invoke('hub', { op: 'rulesPreview' }); e.target.disabled = false;
    if (!pv?.ok) { $('#rd-out').textContent = '⚠️ ' + (pv?.msg || 'Could not build the preview.'); return; }
    const ok = await confirmSheet({ where: 'Discord · #rules-and-access · webhook', title: 'Edit the rules post',
      body: (pv.changed.length ? pv.changed.map(c => `${c.before ? `<div class="dline old">− ${readable(c.before)}</div>` : ''}${c.after ? `<div class="dline new">+ ${readable(c.after)}</div>` : ''}`).join('') : '<div>Already matches.</div>')
        + (pv.missing.length ? `<div class="note">Couldn't find these in the post, so they won't change: ${pv.missing.map(esc).join(' · ')}</div>` : ''),
      button: 'Post to #rules-and-access', disabled: !pv.changed.length });
    if (!ok) return;
    e.target.textContent = 'Updating…'; const r = await api.invoke('hub', { op: 'rulesApply' });
    e.target.textContent = 'Review & post'; $('#rd-out').textContent = r?.ok ? '✅ ' + r.msg : '⚠️ ' + (r?.msg || 'Failed.');
  });
  $('#rd-discard').addEventListener('click', async () => { await api.invoke('hub', { op: 'rulesDiscard' }); $('#rd-out').textContent = ''; });

  R.hub = (v) => { hubView = v; window.__hub = v; setTimeout(renderNeeds); G = compose(v); paint(); paintRules(); };
  paint();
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
    const start = t.variants ? `<select data-tvar="${t.id}">${Object.entries(t.variants).map(([k, m]) => `<option ${k === (t.variant || t.crop) ? 'selected' : ''} value="${k}">${k} (${hm(m * 60e3)})</option>`).join('')}</select><button class="small" data-tstart="${t.id}">${t.endAt ? 'Restart' : 'Start'}</button>`
      : `<button class="small" data-tstart="${t.id}">${t.endAt ? 'Restart' : 'Start'}</button>`;
    return `<div class="timer ${ready ? 'ready' : ''}"><img class="ico" src="${art}${t.icon}"><div class="grow"><b>${esc(t.name)}${t.variant ? ` <span class="muted">${esc(t.variant)}</span>` : ''}</b>
      <div class="muted">${t.source ? `<span class="srcbadge" title="Read from RuneLite's Time Tracking">from ${esc(t.source)}</span> ` : ''}${ready ? '✅ Ready! Go go go' : t.endAt ? `${hm(left)} left · ready ${new Date(t.endAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : `${hm(t.mins * 60e3)} grow time`}</div>
      ${t.endAt ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ''}</div><div class="row" style="margin:0">${start}${t.endAt ? `<button class="small ghost" data-tstop="${t.id}">Clear</button>` : ''}</div></div>`;
  }).join('');
  const chores = (list, kind) => list.map(c => `<label class="check" style="align-items:flex-start"><input type="checkbox" data-chore="${c.id}" data-kind="${kind}" ${c.done ? 'checked' : ''}> <span><b>${esc(c.name)}</b><br><span class="muted">${esc(c.why)}</span></span></label>`).join('');
  $('#daily').innerHTML = chores(v.daily, 'daily') + `<p class="muted">${v.daily.filter(c => c.done).length}/${v.daily.length} done today</p>`;
  $('#weekly-iron').innerHTML = chores(v.weekly, 'weekly');
  const goals = v.clog || [];
  if ($('#clog')) $('#clog').innerHTML = (goals.length ? goals.map((g, i) => `<div class="irow"><span>${g.got ? '🟣' : '⬜'}</span><div class="grow"><b><a class="lnk" data-url="${wikiUrl(g.name)}">${esc(g.name)}</a></b>${g.got ? `<div class="muted">Got it ${ago(g.at)}! GZ</div>` : ''}</div>${g.got ? '' : `<button class="small" data-cloggot="${i}">Got it!</button>`}</div>`).join('') : '<p class="muted">No items yet. What are you hunting?</p>')
    + `<details><summary>${goals.length ? 'Edit the list' : 'Add items'}</summary><p class="muted">One item per line, up to 12. Items you already got stay ticked.</p><textarea id="clog-list" rows="6" placeholder="Dragon warhammer&#10;Tanzanite fang&#10;Pet rock">${esc(goals.map(g => g.name).join('\n'))}</textarea><button class="small" id="clog-save">Save list</button></details>`;
  window.Fe?.hunt();
  $('#clog-save')?.addEventListener('click', async () => R.iron(await api.invoke('iron', { clog: { set: $('#clog-list').value.split('\n') } })));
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
  // 0.16.0: a board of real collection log items (bosses, raids and clues), with the ones your buddy has ticked
  if (mix === 'clog' && window.Buddy?.bingoCells) {
    const cells = window.Buddy.bingoCells(); if (cells) { data.bingo = cells;
      $('#bingo-date').textContent = new Date().toLocaleDateString([], { month: 'long', year: 'numeric' });
      $('#bingo').innerHTML = cells.map(([k, img, t]) => `<div class="cell ${k}"><img class="px" src="${img.startsWith('data:') ? img : `../assets/clan/${img}`}" alt=""><span>${esc(t)}</span></div>`).join(''); return; }
  }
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


// ---------- account: Home card + Ironman tab ----------
const wikiUrl = (n) => `https://oldschool.runescape.wiki/?search=${encodeURIComponent(n)}`;
const num = (n) => n == null ? '?' : Math.round(n).toLocaleString();
const short = (n) => n == null ? '?' : n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : Math.round(n).toLocaleString();
const hrs = (h) => h == null ? '?' : `${Math.round(h).toLocaleString()} h`;
const ICONS = '../assets/clan/';
const skillIcon = (k) => `<img class="sico" src="${ICONS}skills/${k}.png" alt="">`;
const bar = (pct, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, pct)).toFixed(1)}%"></i></div>`;
function etaLine(g) {
  if (g.done || (g.etaHours == null && g.paceWeeks == null)) return '';
  const bits = [];
  if (g.etaHours != null) bits.push(`about ${g.etaHours < 1 ? Math.max(1, Math.round(g.etaHours * 60)) + ' min' : g.etaHours < 10 ? g.etaHours.toFixed(1) + ' h' : Math.round(g.etaHours).toLocaleString() + ' h'} of efficient play`);
  if (g.paceWeeks != null) bits.push(g.paceWeeks < 1 ? 'this week at your current pace' : `${g.paceWeeks < 10 ? g.paceWeeks.toFixed(1) : Math.round(g.paceWeeks)} weeks at this week's pace`);
  return `<div class="muted small goal-eta">⏱ ${esc(bits.join(' · '))}</div>`;
}
function goalRow(g, edit) {
  return `<div class="goal ${g.done ? 'done' : ''}">${g.icon ? `<img class="sico" src="${ICONS}${g.icon}" alt="">` : `<span class="gico">${g.done ? '✅' : '🎯'}</span>`}
    <div class="grow"><div><b>${esc(g.text)}</b>${g.suggested ? ' <span class="muted">(suggested)</span>' : ''}</div>${bar(g.pct, g.done ? 'ok' : '')}${etaLine(g)}</div>
    ${edit ? `<div class="row" style="margin:0">${g.kind === 'custom' ? `<button class="small ghost" data-gtoggle="${g.id}">${g.done ? 'Undo' : 'Done'}</button>` : ''}${g.need != null && g.kind !== 'quest' && g.kind !== 'diary' ? `<input class="tiny" data-gtarget="${g.id}" value="${g.need}" title="Target">` : ''}<button class="small ghost" data-gmove="${g.id}|-1" title="Up">↑</button><button class="small ghost" data-gmove="${g.id}|1" title="Down">↓</button><button class="small ghost" data-gdel="${g.id}" title="Remove">✕</button></div>` : ''}</div>`;
}
R.account = (v) => {
  data.account = v;
  const errs = Object.entries(v.errors || {}).map(([k, e]) => `${k}: ${e}`);
  // Home card
  if (!v.ready) {
    $('#q-iron-body').innerHTML = `<h3>${skillIcon('defence')} ${esc(v.rsn || 'Your account')}</h3><p class="muted">${esc(errs.join(' · ') || 'Loading…')}</p>`;
    const fi = $('#fe2-info'); if (fi) fi.innerHTML = `<p class="muted">${esc(errs.join(' · ') || 'Loading your account…')}</p>`;
    return;
  }
  const wk = v.gains?.week, next = v.goals?.next;
  window.Today?.fe(v);
  $('#ir-name').textContent = v.rsn; $('#nav-iron').textContent = v.rsn;
  $('#ir-sub').innerHTML = `${v.totalRank ? `Rank ${num(v.totalRank)} · ` : ''}WOM updated ${ago(v.womUpdated)}${v.syncAt ? ` · WikiSync ${ago(v.syncAt)}` : ''}
    · <a class="lnk" data-url="${v.links.wom}">Wise Old Man</a> · <a class="lnk" data-url="${v.links.hiscores}">Hiscores</a> · <a class="lnk" data-url="${v.links.temple}">TempleOSRS</a>${errs.length ? `<div class="warnline">⚠️ ${esc(errs.join(' · '))}</div>` : ''}`;
  // The page itself (Overview, Skills, Bosses, Clog, Progress) is drawn by fe.js.
  if (!$('#g-kind')) renderGoalForm();
  $('#ir-rsn').value = v.rsn; $('#ir-type').value = v.type;
  window.Fe?.render(v);
};
function renderGoalForm() {
  const v = data.account || {};
  $('#ir-addgoal').innerHTML = `<select id="g-kind"><option value="skill">Skill level</option><option value="boss">Boss kills</option><option value="clog">Collection log slots</option><option value="total">Total level</option><option value="quest">Quest</option><option value="diary">Diary tier</option><option value="custom">Anything else</option></select>
    <span id="g-fields"></span><input id="g-label" placeholder="Note (optional)"><button class="small" id="g-add">Add goal</button>`;
  const fields = () => {
    const k = $('#g-kind').value, a = data.account || {};
    const opts = (list) => list.map(([val, l]) => `<option value="${esc(val)}">${esc(l)}</option>`).join('');
    $('#g-fields').innerHTML = k === 'skill' ? `<select id="g-key">${opts((a.skills || []).filter(s => s.level < 99).map(s => [s.skill, `${s.name} (${s.level})`]))}</select><input id="g-target" class="tiny" placeholder="Level" value="99">`
      : k === 'boss' ? `<input id="g-key" list="g-bosses" placeholder="Boss (e.g. Zulrah)"><datalist id="g-bosses">${(a.bosses || []).map(b => `<option value="${esc(b.name)}">`).join('')}</datalist><input id="g-target" class="tiny" placeholder="Kills" value="${(a.bosses?.[0]?.kills || 0) + 100}">`
      : k === 'clog' ? `<input id="g-target" class="tiny" placeholder="Slots" value="${(a.clog?.count || 0) + 50}">`
      : k === 'total' ? `<input id="g-target" class="tiny" placeholder="Total" value="${Math.min(a.maxTotal || 2376, (a.total || 0) + 50)}">`
      : k === 'quest' ? `<select id="g-key">${opts([...(a.quests?.started || []), ...(a.quests?.notStarted || [])].map(n => [n, n]))}</select>`
      : k === 'diary' ? `<select id="g-key">${opts((a.diaries || []).flatMap(d => d.tiers.filter(t => !t.done).map(t => [`${d.area}|${t.tier}`, `${d.area} ${t.tier}`])))}</select>`
      : `<input id="g-key" placeholder="e.g. Fire cape, Barrows gloves, 1k Tempoross">`;
  };
  $('#g-kind').addEventListener('change', fields); fields();
  $('#g-add').addEventListener('click', async () => {
    const kind = $('#g-kind').value; let key = $('#g-key')?.value || '';
    if (kind === 'boss') { const b = (data.account?.bosses || []).find(x => x.name.toLowerCase() === key.toLowerCase()); key = b ? b.boss : key.toLowerCase().replace(/[^a-z0-9]+/g, '_'); }
    if (kind === 'custom') { if (!key.trim()) { $('#ir-goal-note').textContent = 'Type what you are going for.'; return; } }
    if (['skill', 'quest', 'diary', 'boss'].includes(kind) && !key) { $('#ir-goal-note').textContent = 'Pick something first.'; return; }
    const label = kind === 'custom' ? key : $('#g-label').value;
    R.account(await api.invoke('account', { goals: { add: { kind, key, target: $('#g-target')?.value, label } } }));
    $('#ir-goal-note').textContent = 'Added ✓'; $('#g-label').value = '';
  });
}
function showIronSub(s) {
  if (s === 'goals') { s = 'overview'; setTimeout(() => $('#goalcard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); }
  document.querySelectorAll('#iron-nav button').forEach(x => x.classList.toggle('on', x.dataset.isub === s));
  document.querySelectorAll('.isub').forEach(x => x.classList.toggle('on', x.id === `isub-${s}`));
  fitSubnav($('#iron-nav'));
  window.onIronSub?.(s); // 0.12.0: In game / In app switch
}
document.querySelectorAll('#iron-nav button').forEach(b => b.addEventListener('click', () => showIronSub(b.dataset.isub)));
$('#q-iron').addEventListener('click', (e) => { if (e.target.closest('button,a')) return; showTab('iron'); showIronSub('overview'); });
$('#ir-refresh').addEventListener('click', async (e) => { e.target.textContent = '…'; R.account(await api.invoke('account', { refresh: true })); e.target.textContent = 'Check now'; });
$('#ir-update').addEventListener('click', async (e) => {
  const b = e.target; b.disabled = true; b.textContent = 'Updating…';
  const r = await api.invoke('account', { updateWom: true });
  b.textContent = r.ok ? 'Updated ✓' : 'Try later'; b.title = r.msg || ''; setTimeout(() => { b.disabled = false; b.textContent = 'Update WOM'; }, 8000);
});
$('#ir-who').addEventListener('click', async () => { R.account(await api.invoke('account', { who: { rsn: $('#ir-rsn').value, type: $('#ir-type').value } })); });
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-gdel],[data-gtoggle],[data-gmove],[data-qgoal],[data-dgoal],[data-isubgo],[data-gotab]'); if (!t) return;
  if (t.dataset.gotab) { showTab(t.dataset.gotab); return; }
  if (t.dataset.isubgo) { showIronSub(t.dataset.isubgo); return; }
  let arg = null;
  if (t.dataset.gdel) arg = { remove: t.dataset.gdel };
  if (t.dataset.gtoggle) arg = { toggle: t.dataset.gtoggle };
  if (t.dataset.gmove) { const [id, d] = t.dataset.gmove.split('|'); arg = { move: { id, dir: +d } }; }
  if (t.dataset.qgoal) arg = { add: { kind: 'quest', key: t.dataset.qgoal } };
  if (t.dataset.dgoal) arg = { add: { kind: 'diary', key: t.dataset.dgoal } };
  if (arg) { R.account(await api.invoke('account', { goals: arg })); if (t.dataset.qgoal || t.dataset.dgoal) t.textContent = 'Added ✓'; }
});
document.addEventListener('change', async (e) => {
  if (e.target.dataset.gtarget) R.account(await api.invoke('account', { goals: { update: { id: e.target.dataset.gtarget, target: e.target.value } } }));
  if (e.target.dataset.grate) R.account(await api.invoke('account', { goals: { update: { id: e.target.dataset.grate, rate: e.target.value.trim() } } }));
});
api.invoke('account', {}).then(R.account);

// ---------- Jellyfin screen messages ----------
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-jfmsg],[data-jfsend],[data-jfquick]'); if (!t) return;
  if (t.dataset.jfmsg) { const r = document.getElementById(`jfm-${t.dataset.jfmsg}`); r.hidden = !r.hidden; if (!r.hidden) r.querySelector('input').focus(); return; }
  if (t.dataset.jfquick) { const [id, q] = t.dataset.jfquick.split('|'); const i = document.querySelector(`[data-jftext="${CSS.escape(id)}"]`); i.value = q; i.focus(); return; }
  const id = t.dataset.jfsend, input = document.querySelector(`[data-jftext="${CSS.escape(id)}"]`), note = document.querySelector(`[data-jfnote="${CSS.escape(id)}"]`);
  t.disabled = true; const r = await api.invoke('jfMessage', { id, text: input.value }); t.disabled = false;
  note.textContent = r.msg; if (r.ok) { input.value = ''; input.blur(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset?.jftext) document.querySelector(`[data-jfsend="${CSS.escape(e.target.dataset.jftext)}"]`)?.click(); });

// ---------- 3D character on the Home card ----------
setTimeout(() => window.TodayAvatar?.remount?.()); // 0.12.0: your character, or your own .glb, or the old model

// ---------- live Server Master Reference (Word file) ----------
(function serverDoc() {
  const G = window.BURROW; if (!G) return;
  const words = (s) => new Set(String(s).toLowerCase().match(/[a-z0-9]{3,}/g) || []);
  const sim = (a, b) => { const A = words(a), B = words(b); let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.max(1, Math.min(A.size, B.size)); };
  const sec = (doc, re) => doc.sections.find(s => re.test(s.title));
  const table = (s) => s?.blocks.find(b => b.type === 'table');
  const items = (s) => (s?.blocks || []).filter(b => b.type === 'item').map(b => b.text);
  const paras = (s) => (s?.blocks || []).filter(b => b.type === 'p').map(b => b.text);
  const sentences = (t) => String(t).split(/(?<=[.!?])\s+(?=[A-Z"(])/).map(x => x.trim()).filter(Boolean);
  const orig = JSON.parse(JSON.stringify({ problems: G.problems, apps: G.apps }));
  function apply(doc) {
    const all = doc.sections.flatMap(s => s.blocks.flatMap(b => b.type === 'table' ? [b.head, ...b.rows].flat() : [b.text])).join('\n');
    const f = all.match(/https:\/\/(?!requests\.)[a-z0-9-]+\.duckdns\.org/i), r = all.match(/https:\/\/requests\.[a-z0-9.-]+/i), l = all.match(/http:\/\/192\.168\.\d+\.\d+:8096\/\w+/);
    if (f) G.friendUrl = f[0]; if (r) G.requestsUrl = r[0].replace(/[.,)]+$/, ''); if (l) G.lanUrl = l[0];
    const ov = sec(doc, /^overview/i), net = sec(doc, /network/i);
    const facts = items(ov).map(t => { const i = t.indexOf(':'); return i > 0 && i < 40 ? [t.slice(0, i), t.slice(i + 1).trim()] : ['Note', t]; }).filter(([k]) => !/^not in this doc/i.test(k));
    for (const row of table(net)?.rows || []) if (row[0]) facts.push([row[0], row.slice(1).join(' · ')]);
    if (facts.length) G.facts = facts;
    const at = table(sec(doc, /apps and ports/i));
    if (at) {
      const lan = ((G.lanUrl || '').match(/http:\/\/[\d.]+/) || ['http://127.0.0.1'])[0];
      G.apps = at.rows.filter(r => r[0]).map(([app, port, job, notes]) => { const old = orig.apps.find(a => sim(a[0], app) >= 0.5); const p = String(port || '').match(/^\d{2,5}$/);
        return [app, [job, notes].filter(Boolean).join(' · '), old?.[2] || (p ? `${lan}:${p[0]}/` : null)]; }).concat(orig.apps.filter(a => /burrow buddy/i.test(a[0])));
    }
    const tt = table(sec(doc, /troubleshoot/i));
    if (tt) G.problems = tt.rows.filter(r => r[0]).map(([symptom, cause, fix]) => {
      const old = orig.problems.map(p => [p, sim(p.title, symptom)]).sort((a, b) => b[1] - a[1])[0];
      const base = old && old[1] >= 0.45 ? old[0] : { icon: '🔧' };
      return { ...base, title: symptom, why: cause || base.why || '', steps: sentences(fix || '').length ? sentences(fix) : base.steps || [] };
    });
    const mt = table(sec(doc, /maintenance/i));
    if (mt) G.weekly = mt.rows.filter(r => r[1] || r[0]).map(([often, check, good]) => [`${check || often}${often && check ? ` (${often.toLowerCase()})` : ''}`, good || '']);
    const fs = items(sec(doc, /add a friend/i)); if (fs.length) G.friendSteps = fs;
    const live = sec(doc, /live tv/i);
    if (live) { const p = paras(live)[0]; if (p) G.live.about = p; const c = items(live).find(t => /^content:/i.test(t)); const m = c && c.match(/\(([^)]+)\)/); if (m) G.live.networks = m[1].split(/,\s*/); }
    const ds = items(sec(doc, /discord stream/i)); if (ds.length) G.live.discordSteps = ds;
    const rw = doc.sections.flatMap(s => paras(s)).find(t => /remote session/i.test(t)); if (rw) G.remoteWarning = rw;
    G.automations = table(sec(doc, /automations/i)) || null;
  }
  function renderDoc(v) {
    const q = ($('#doc-search').value || '').trim().toLowerCase();
    const hit = (t) => !q || String(t).toLowerCase().includes(q);
    const mark = (t) => { const e = esc(t); return q ? e.replace(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), (m) => `<mark>${m}</mark>`) : e; };
    const changed = new Set((v.lastChange && Date.now() - v.lastChange.at < 3 * 864e5) ? v.lastChange.changed : []);
    $('#doc-body').innerHTML = v.sections.filter(s => !q || hit(s.title) || s.blocks.some(b => b.type === 'table' ? [b.head, ...b.rows].flat().some(hit) : hit(b.text))).map(s => `<div class="card docsec${changed.has(s.title) ? ' changed' : ''}"><h3>${mark(s.title || 'Top')}${changed.has(s.title) ? ' <span class="chip yes">changed ' + ago(v.lastChange.at) + '</span>' : ''}</h3>
      ${s.blocks.map(b => b.type === 'table' ? `<table class="doctable"><tr>${b.head.map(h => `<th>${mark(h)}</th>`).join('')}</tr>${b.rows.filter(r => !q || r.some(hit) || hit(s.title)).map(r => `<tr>${r.map(c => `<td>${mark(c).replace(/\n/g, '<br>')}</td>`).join('')}</tr>`).join('')}</table>`
        : b.type === 'item' ? (hit(b.text) || hit(s.title) ? `<div class="docitem">• ${mark(b.text)}</div>` : '') : b.type === 'heading' ? `<h4>${mark(b.text)}</h4>` : (hit(b.text) || hit(s.title) ? `<p>${mark(b.text)}</p>` : '')).join('')}</div>`).join('') || '<p class="muted">Nothing matches.</p>';
  }
  R.serverdoc = (v) => {
    data.serverdoc = v;
    if (!v.ok) { $('#doc-meta').textContent = v.error || ''; $('#b-docline').textContent = v.error ? `⚠️ ${v.error}` : 'Your movie server, explained simply'; return; }
    try { apply(v); window.paintBurrow?.(); } catch (e) { console.warn('serverdoc apply', e); }
    if (G.automations) { $('#automations-card').hidden = false; $('#automations').innerHTML = `<table class="doctable"><tr>${G.automations.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${G.automations.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`; }
    $('#b-docline').textContent = `In step with your Master Reference${v.updatedLine ? ` (${v.updatedLine.replace(/\s*·.*$/, '')})` : ''} · read ${ago(v.readAt)}`;
    $('#doc-meta').textContent = `${v.file} · saved ${ago(v.mtime)}${v.lastChange ? ` · last change ${ago(v.lastChange.at)}: ${v.lastChange.changed.join(', ')}` : ''}`;
    renderDoc(v);
  };
  $('#doc-search').addEventListener('input', () => data.serverdoc?.ok && renderDoc(data.serverdoc));
  $('#doc-refresh').addEventListener('click', async () => R.serverdoc(await api.invoke('serverdoc', { refresh: true })));
  $('#doc-open').addEventListener('click', () => data.serverdoc?.file && api.invoke('openPath', data.serverdoc.file));
  api.invoke('serverdoc', {}).then(v => v && R.serverdoc(v));
})();


// ---------- U1 shell: sidebar shortcuts and sub-tabs that fold into "More" ----------
$('#brand').addEventListener('click', () => showTab('home'));
$('#nav-bell').addEventListener('click', () => showTab('recap'));
$('#nav-health').addEventListener('click', () => { showTab('burrow'); window.showSub?.('fix'); });
function fitSubnav(nav) {
  if (!nav) return;
  let more = nav.querySelector(':scope > .more');
  if (!more) {
    more = document.createElement('button'); more.type = 'button'; more.className = 'more'; more.setAttribute('aria-haspopup', 'menu');
    more.addEventListener('click', (e) => { e.stopPropagation(); toggleMore(nav); });
    nav.appendChild(more);
  }
  const tabs = [...nav.querySelectorAll(':scope > button:not(.more)')].filter(b => getComputedStyle(b).display !== 'none' || b.classList.contains('fit-out'));
  if (document.querySelector('.moremenu')?._nav === nav) closeMore();
  tabs.forEach(b => b.classList.remove('fit-out')); more.classList.add('hidden');
  if (!nav.clientWidth) return;
  const gap = parseFloat(getComputedStyle(nav).columnGap) || 24;
  const overflows = () => nav.scrollWidth > nav.clientWidth + 1;
  if (!overflows()) { closeMore(); return; }
  more.classList.remove('hidden');
  const active = tabs.find(b => b.classList.contains('on'));
  for (let i = tabs.length - 1; i >= 0 && overflows(); i--) if (tabs[i] !== active) tabs[i].classList.add('fit-out');
  const hidden = tabs.filter(b => b.classList.contains('fit-out'));
  more.textContent = `More (${hidden.length}) ▾`;
  more.classList.toggle('on', false);
  nav._hidden = hidden;
}
function closeMore() { document.querySelectorAll('.moremenu').forEach(m => m.remove()); }
function toggleMore(nav) {
  const open = document.querySelector('.moremenu'); closeMore(); if (open && open._nav === nav) return;
  const m = document.createElement('div'); m.className = 'moremenu'; m._nav = nav; m.setAttribute('role', 'menu');
  for (const b of nav._hidden || []) {
    const it = document.createElement('button'); it.type = 'button'; it.setAttribute('role', 'menuitem'); it.textContent = b.textContent;
    it.addEventListener('click', (e) => { e.stopPropagation(); closeMore(); b.click(); });
    m.appendChild(it);
  }
  const r = nav.querySelector(':scope > .more').getBoundingClientRect();
  m.style.top = `${r.bottom + 4}px`; m.style.right = `${Math.max(8, innerWidth - r.right)}px`;
  document.body.appendChild(m); m.querySelector('button')?.focus();
}
document.addEventListener('click', (e) => { if (!e.target.closest('.moremenu')) closeMore(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMore(); });
const fitAll = () => ['#burrow-nav', '#clan-nav', '#iron-nav'].forEach(id => fitSubnav($(id)));
window.addEventListener('resize', fitAll);
document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => setTimeout(fitAll)));
new MutationObserver(() => setTimeout(fitAll)).observe(document.body, { attributes: true, attributeFilter: ['class'] });
setTimeout(fitAll, 50);


// ---------- U2: Today's "Needs you" list ----------
// Built in the main process (core/needs.js) so the PC and the phone show the same list and share snoozes.
const SNOOZE_KEY = 'needs.snooze';
try { const old = JSON.parse(localStorage.getItem(SNOOZE_KEY) || 'null'); if (old) api.invoke('needs', { adopt: old }).then(() => { try { localStorage.removeItem(SNOOZE_KEY); } catch {} renderNeeds(); }); } catch {}
function snooze(key, mins) { api.invoke('needs', { snooze: key, mins }).then(renderNeeds); }
const needBtn = (a) => {
  const cls = `small${a.ghost ? ' ghost' : ''}`;
  const attr = a.kind === 'restartAll' ? `data-restartall="${esc(a.ids.join(','))}"` : a.kind === 'restart' ? `data-restart="${esc(a.id)}"` : a.kind === 'approve' ? `data-approve="${esc(a.id)}"`
    : a.kind === 'decline' ? `data-decline="${esc(a.id)}"` : a.kind === 'act' ? `data-act="${esc(a.id)}"` : a.kind === 'go' ? `data-needgo="${esc(a.tab)}|${esc(a.sub || '')}"` : a.kind === 'research' ? `data-research="${esc(a.app)}:${esc(a.id)}"` : '';
  return `<button class="${cls}" ${attr}>${esc(a.label)}</button>`;
};
let needsSeq = 0;
async function renderNeeds() {
  if (!$('#needs')) return;
  const seq = ++needsSeq, r = await api.invoke('needs').catch(() => null); if (!r || seq !== needsSeq) return;
  const show = r.items.map(i => ({ ...i, sub: `${i.sub}${i.since ? ` · since ${ago(i.since)}` : ''}`, actions: (i.actions || []).map(needBtn).join('') }));
  const known = r.known, owner = r.owner, hiddenN = r.snoozed;
  window.onNeeds?.(show);
  const color = (sev) => sev === 0 ? 'var(--bu-bad)' : sev === 1 ? 'var(--bu-warn)' : sev <= 3 ? 'var(--bu-accent)' : 'var(--bu-ok)';
  $('#needs').innerHTML = show.length ? show.map(i => `<div class="need"><span class="need-bar" style="background:${color(i.sev)}"></span><div class="need-text"><b>${esc(i.title)}</b><span class="muted">${esc(i.sub)}</span></div><div class="need-act">${i.snooze ? `<button class="small ghost" data-snooze="${esc(i.key)}|${i.snooze}" title="Hide this for a while">${i.snooze >= 1440 ? 'Tomorrow' : i.snooze >= 60 ? 'Snooze 1 h' : 'Snooze 30 min'}</button>` : ''}${i.actions}</div></div>`).join('')
    : `<div class="need-empty">${known || !owner ? 'All clear. Burrow Buddy is going back to napping.' : 'Checking everything…'}</div>`;
  $('#needs-sub').textContent = hiddenN ? `${hiddenN} snoozed · ` + 'most urgent first' : 'Most urgent first';
  const n = show.length, cnt = $('#nav-count'); cnt.textContent = n; cnt.classList.toggle('hidden', !n);
  if (known || !owner) $('#today-line').textContent = n ? `${n} thing${n > 1 ? 's' : ''} need${n > 1 ? '' : 's'} you. Everything else is fine.` : 'Nothing needs you. Rare. Enjoy it.';
}
api.onData((topic) => { if (['services', 'problems', 'media', 'iron', 'wom', 'hub', 'needs', 'intake'].includes(topic)) renderNeeds(); });
const _mode = R.mode; R.mode = (m) => { _mode(m); renderNeeds(); };
setInterval(renderNeeds, 60e3); renderNeeds();
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-needgo],[data-snooze],[data-restartall]'); if (!t) return;
  if (t.dataset.needgo && POPOVER) { const [tab, sub] = t.dataset.needgo.split('|'); api.invoke('popover', `tab:${tab === 'burrow' && sub === 'fix' ? 'burrow' : tab}`); return; }
  if (t.dataset.needgo) { const [tab, sub] = t.dataset.needgo.split('|'); showTab(tab); if (tab === 'burrow') window.showSub?.(sub); if (tab === 'clan') window.showClanSub?.(sub); if (tab === 'iron') showIronSub(sub); if (tab === 'home' && sub) $(`#today-${sub}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  if (t.dataset.snooze) { const [k, m] = t.dataset.snooze.split('|'); snooze(k, +m); }
  if (t.dataset.restartall) {
    t.disabled = true; const ids = t.dataset.restartall.split(','); let ok = 0;
    for (const [i, id] of ids.entries()) { t.textContent = `Restarting ${i + 1} of ${ids.length}…`; const r = await api.invoke('restart', id).catch(() => ({})); if (r.ok) ok++; }
    t.textContent = ok === ids.length ? 'Restarted ✓' : `${ok} of ${ids.length} restarted`; setTimeout(() => { t.disabled = false; }, 6000);
  }
});

// ---------- U2: Activity drawer (replaces the Recent card; the bell opens it) ----------
const SEEN_KEY = 'feed.seen'; let feedFilter = 'all';
const feedSeen = () => { try { return +localStorage.getItem(SEEN_KEY) || 0; } catch { return 0; } };
function dayLabel(t) { const d = new Date(t), today = new Date(); const diff = Math.round((new Date(today.toDateString()) - new Date(d.toDateString())) / 864e5); return diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' }); }
function paintFeed() {
  const list = (data.feed || []).filter(f => feedFilter === 'all' || f.level === feedFilter);
  let html = '', last = '';
  for (const f of list.slice(0, 120)) {
    const d = dayLabel(f.t); if (d !== last) { html += `<div class="fday">${esc(d)}</div>`; last = d; }
    html += `<div class="fitem ${esc(f.level || '')}"><span class="fdot"></span><div><b>${esc(f.title)}</b> ${esc(f.message || '')}<div class="muted">${new Date(f.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</div></div></div>`;
  }
  $('#feed').innerHTML = html || '<p class="muted">Nothing yet. Burrow Buddy will jot things down as they happen.</p>';
  const unseen = (data.feed || []).filter(f => f.t > feedSeen()).length, b = $('#bell-count');
  b.textContent = unseen > 99 ? '99+' : unseen; b.classList.toggle('hidden', !unseen);
}
function openDrawer() { $('#drawer').classList.remove('hidden'); try { localStorage.setItem(SEEN_KEY, String(Date.now())); } catch {} paintFeed(); $('#drawer .drawer').focus(); }
function closeDrawer() { $('#drawer').classList.add('hidden'); }
$('#nav-bell').replaceWith($('#nav-bell').cloneNode(true)); // drop the U1 "go to Activity tab" handler
$('#nav-bell').addEventListener('click', openDrawer);
$('#dr-close').addEventListener('click', closeDrawer);
$('#drawer').addEventListener('click', (e) => { if (e.target.id === 'drawer') closeDrawer(); });
$('#dr-recap').addEventListener('click', () => { closeDrawer(); showTab('recap'); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#drawer').classList.contains('hidden')) closeDrawer(); });
$('#dr-filter').addEventListener('click', (e) => { const c = e.target.closest('[data-ff]'); if (!c) return; feedFilter = c.dataset.ff; $('#dr-filter').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c)); paintFeed(); });


// ---------- U3: one confirm sheet for anything that leaves Homebase ----------
function confirmSheet({ where, title, body, note, button, disabled, field }) {
  return new Promise((resolve) => {
    const w = document.createElement('div'); w.className = 'sheet-wrap';
    w.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="eyebrow">${esc(where)}</div><h2>${esc(title)}</h2>
      <div class="sheet-body">${body || ''}${field ? `<label class="sheet-field">${esc(field.label)}<textarea rows="2" maxlength="${field.max || 300}" placeholder="${esc(field.placeholder || '')}"></textarea></label>` : ''}</div>${note ? `<div class="muted sheet-note">${esc(note)}</div>` : ''}
      <div class="sheet-btns"><button class="ghost" data-sh="0">Cancel</button><button data-sh="1" ${disabled ? 'disabled' : ''}>${esc(button || 'Confirm')}</button></div></div>`;
    const done = (v) => { const val = w.querySelector('.sheet-field textarea')?.value; w.remove(); document.removeEventListener('keydown', key, true); resolve(field ? (v ? (val || '').trim() : null) : v); };
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } };
    w.addEventListener('click', (e) => { if (e.target === w) done(false); const b = e.target.closest('[data-sh]'); if (b) done(b.dataset.sh === '1'); });
    document.addEventListener('keydown', key, true);
    document.body.appendChild(w); w.querySelector('[data-sh="1"]:not([disabled])')?.focus() || w.querySelector('[data-sh="0"]').focus();
  });
}
window.confirmSheet = confirmSheet;


// Decline a Jellyseerr request, with an optional reason that comes back as a note to send the friend.
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-decline]'); if (!t) return;
  const r = (data.media?.pending || []).find(x => String(x.id) === t.dataset.decline) || { title: 'this request', who: 'someone' };
  const reason = await confirmSheet({ where: 'Jellyseerr', title: `Decline ${r.title}?`, body: `<p>${esc(r.who)} asked for it${r.at ? ` ${ago(r.at)}` : ''}. Jellyseerr will mark it declined and tell them.</p>`,
    field: { label: 'Reason (optional, only you and your note see it)', placeholder: 'e.g. Already on Netflix, or too big for the drive' }, note: 'Jellyseerr has no reason field, so Burrow Buddy gives you a note to send them.', button: 'Decline' });
  if (reason === null) return;
  t.disabled = true; const res = await api.invoke('decline', { id: t.dataset.decline, reason });
  if (!res.ok) { t.disabled = false; alertNote(t, res.msg); return; }
  t.closest('.req')?.classList.add('done'); t.textContent = 'Declined';
  if (res.note) { api.invoke('copy', res.note); toast('Declined. A note for them is copied, paste it wherever you chat.'); }
});

// ---------- D/E: Moments, sessions, TempleOSRS ----------
const thumbs = new Map();
const MKIND = { level: '⬆️', clog: '🟣', pet: '🐾', ca: '⚔️', quest: '📜', boss: '💀', clue: '🗝️', drop: '💰', death: '🪦', achievement: '🏅' };
function paintMoments() {
  const list = (data.moments || data.runelite?.moments || []).filter(m => !m.quiet).slice(0, 12); const box = $('#ir-moments'); if (!box) return;
  box.innerHTML = list.length ? list.map(m => `<div class="moment" data-mid="${esc(m.id)}">
      ${m.file ? `<img class="m-thumb" data-mfile="${esc(m.file)}" alt="" ${thumbs.get(m.file) ? `src="${thumbs.get(m.file)}"` : ''}>` : `<div class="m-thumb none">${MKIND[m.kind] || '✨'}</div>`}
      <div class="m-title"><b>${esc(m.title)}</b><span class="muted small">${ago(m.at)}${m.source === 'temple' ? ' · Temple' : ''}</span></div>
      <button class="small ghost" data-mshare="${esc(m.id)}">${m.sharedAt ? 'Shared ✓' : 'Share'}</button></div>`).join('') : '<p class="muted">Nothing yet. Go get a level!</p>';
  box.querySelectorAll('img[data-mfile]:not([src])').forEach(async (img) => { const f = img.dataset.mfile; const u = await api.invoke('moments', { thumb: f }); if (u) { thumbs.set(f, u); img.src = u; } else img.replaceWith(Object.assign(document.createElement('div'), { className: 'm-thumb none', textContent: '🖼️' })); });
}
R.moments = (list) => { data.moments = list; paintMoments(); };
R.runelite = (v) => {
  data.runelite = v; if (!data.moments) paintMoments();
  const s = v.sessions || {}, last = v.lastSession, el = $('#ir-session'); if (!el) return;
  const mm = (m) => m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
  el.innerHTML = v.error ? `⚠️ ${esc(v.error)}` : [v.session ? `🟢 Playing now, ${mm(Math.round((Date.now() - v.session.start) / 60e3))} so far` : last ? `Last session ${ago(last.end)}: ${mm(last.mins)}${last.xp ? `, +${short(last.xp)} XP` : ''}${last.levels ? `, ${last.levels} level${last.levels > 1 ? 's' : ''}` : ''}` : '',
    s.weekCount ? `This week: ${s.weekCount} session${s.weekCount > 1 ? 's' : ''}, ${mm(s.weekMins)}` : ''].filter(Boolean).join(' · ');
};
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-mshare]'); if (!t) return;
  const m = (data.moments || data.runelite?.moments || []).find(x => x.id === t.dataset.mshare); if (!m) return;
  const img = m.file && thumbs.get(m.file);
  const note = await confirmSheet({ where: 'Discord · #achievements', title: 'Share this moment?', body: `${img ? `<img class="sheet-img" src="${img}" alt="">` : ''}<p><b>${esc(data.account?.rsn || 'Your account')}</b>: ${esc(m.title)}</p>`,
    field: { label: 'Add a line (optional)', placeholder: 'e.g. Finally!!' }, note: m.sharedAt ? `You already shared this ${ago(m.sharedAt)}.` : 'Posts once, as Burrow Buddy, with the screenshot.', button: 'Post to #achievements' });
  if (note === null) return;
  t.disabled = true; const r = await api.invoke('moments', { share: m.id, note }); t.disabled = false;
  if (r.ok) { t.textContent = 'Shared ✓'; toast(r.msg); } else alertNote(t, r.msg);
});
R.temple = (v) => {
  data.temple = v; const box = $('#tp-clog'); if (!box) return;
  const errs = Object.values(v.errors || {});
  $('#tp-sub').textContent = v.ready ? `${v.got} / ${v.of || '?'} slots · from ${v.source}${v.stats?.ehp != null ? ` · Temple EHP ${Math.round(v.stats.ehp)}, EHB ${Math.round(v.stats.ehb ?? 0)}` : ''}` : '';
  if (!v.ready) { box.innerHTML = `<p class="muted">${esc(v.error || errs.join(' ') || 'Loading…')}</p>`; return; }
  const hunting = new Set((data.iron?.clog || []).map(g => g.name.toLowerCase()));
  box.innerHTML = (errs.length ? `<div class="warnline">⚠️ ${esc(errs.join(' · '))}</div>` : '') + v.tabs.map(t => `<details class="tp-tab"><summary><b>${esc(t.tab)}</b> <span class="muted">${t.got} / ${t.of}</span>${bar(100 * t.got / Math.max(1, t.of))}</summary>
    ${t.pages.map(p => `<details class="tp-page"><summary>${esc(p.page)} <span class="muted">${p.got} / ${p.of}</span>${p.got === p.of ? ' ✅' : ''}</summary>
      ${p.missing.length ? `<div class="chips">${p.missing.map(n => hunting.has(n.toLowerCase()) ? `<span class="chip yes">🎯 ${esc(n)}</span>` : `<span class="chip click" data-clogadd="${esc(n)}" title="Add to Hunting for">+ ${esc(n)}</span>`).join('')}</div>` : '<p class="muted">Page complete. GZ!</p>'}</details>`).join('')}</details>`).join('');
};
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-clogadd]'); if (!t) return;
  if ((data.iron?.clog || []).length >= 12) { toast('Hunting for is full (12 items). Tick or remove one first.'); return; }
  R.iron(await api.invoke('iron', { clog: { add: t.dataset.clogadd } })); t.className = 'chip yes'; t.textContent = `🎯 ${t.dataset.clogadd}`; toast('Added to Hunting for.');
});
$('#tp-refresh').addEventListener('click', async (e) => { e.target.textContent = '…'; R.temple(await api.invoke('temple', { refresh: true })); e.target.textContent = 'Refresh'; });
api.invoke('runelite').then(R.runelite); api.invoke('moments', {}).then(R.moments); api.invoke('temple').then(R.temple);

// ---------- C: Run next week, promotions, quick mod log ----------
const toLocalInput = (t) => { const d = new Date(t); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
let weekPick = null;
function weekArg() {
  const p = weekPick || data.clan?.picks || {}; const v = (id) => $(id)?.value;
  return { boss: p.boss, skill: p.skill, start: v('#wk-start') ? Date.parse(v('#wk-start')) : null, end: v('#wk-end') ? Date.parse(v('#wk-end')) : null, botwN: v('#wk-bn'), sotwN: v('#wk-sn') };
}
async function paintWeek() {
  const box = $('#wk-body'); if (!box) return;
  const p = weekPick || data.clan?.picks; if (!p) { box.innerHTML = '<p class="muted">Loading the picks…</p>'; return; }
  const pv = await api.invoke('week', { op: 'preview', ...weekArg() }); data.weekPreview = pv;
  if (!$('#wk-start').value) { $('#wk-start').value = toLocalInput(pv.plan.start); $('#wk-end').value = toLocalInput(pv.plan.end); }
  if (!$('#wk-bn').value && pv.plan.botw.n) $('#wk-bn').value = pv.plan.botw.n; if (!$('#wk-sn').value && pv.plan.sotw.n) $('#wk-sn').value = pv.plan.sotw.n;
  $('#wk-what').innerHTML = `<b>BOTW:</b> ${esc(p.boss.name)} · <b>SOTW:</b> ${esc(p.skill.name)} <span class="muted">(change them with Use on the suggestions above, or the idea lists)</span>`;
  box.innerHTML = `<ol class="wk-steps">${pv.steps.map(s => `<li class="${pv.done[s.id]?.ok ? 'done' : ''}">${pv.done[s.id]?.ok ? '✅' : s.ready ? '⬜' : '⚠️'} ${esc(s.label)}${!s.ready ? ` <span class="muted">· needs ${esc(s.need)} in <a class="lnk" data-tab-go="settings">Settings</a></span>` : ''}${pv.done[s.id] && !pv.done[s.id].ok ? `<div class="warnline">Last try: ${esc(pv.done[s.id].err)}</div>` : ''}</li>`).join('')}</ol>`;
}
function hookPreview(json) { const e = json.embeds?.[0] || {}; return `<div class="dpost"><div class="muted">${esc(json.content || '')}</div><b>${esc(e.title || '')}</b><div class="dpost-desc">${esc(e.description || '').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>')}</div><div class="muted small">+ banner picture</div></div>`; }
document.addEventListener('click', (e) => { const u = e.target.closest('[data-usepick]'); if (!u) return; const [k, name, metric] = u.dataset.usepick.split('|'); const cur = weekPick || { ...(data.clan?.picks || {}) }; weekPick = { ...cur, [k === 'BOTW' ? 'boss' : 'skill']: { ...(cur[k === 'BOTW' ? 'boss' : 'skill'] || {}), name, metric } }; paintWeek(); });
document.addEventListener('change', (e) => { if (e.target.closest('#wk-card')) paintWeek(); });
$('#wk-go')?.addEventListener('click', async () => {
  await paintWeek(); const pv = data.weekPreview; if (!pv?.ok) { toast('Pick a boss and a skill first.'); return; }
  const when = `${new Date(pv.plan.start).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} to ${new Date(pv.plan.end).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`;
  const ok = await confirmSheet({ where: 'Wise Old Man · Discord #pvm and #skilling · Discord events · Notion', title: 'Run next week?', button: 'Go',
    body: `<p><b>${esc(when)}</b></p><div class="cards2">${hookPreview(pv.messages.botw)}${hookPreview(pv.messages.sotw)}</div><ul class="muted">${pv.steps.map(s => `<li>${pv.done[s.id]?.ok ? 'Done already: ' : ''}${esc(s.label)}</li>`).join('')}</ul>`,
    note: 'The announcements ping @everyone. Steps that already worked are skipped, so pressing Go again only retries what failed.' });
  if (!ok) return;
  $('#wk-go').disabled = true; $('#wk-go').textContent = 'Running…';
  const r = await api.invoke('week', { op: 'run', ...weekArg() }); $('#wk-go').disabled = false; $('#wk-go').textContent = 'Review & go';
  $('#wk-out').innerHTML = (r.steps || []).map(s => `<div class="${s.ok ? '' : 'warnline'}">${s.ok ? '✅' : '⚠️'} ${esc(s.msg)}${s.help ? `<div class="muted">${esc(s.help)}</div>` : ''}</div>`).join('') || esc(r.msg || '');
  paintWeek(); api.invoke('week').then(w => { data.week = w; });
});
api.invoke('week').then(w => { data.week = w; }); setTimeout(paintWeek, 1500);
document.addEventListener('click', (e) => { if (e.target.closest('#clan-nav [data-csub="events"],[data-csubgo="events"]')) paintWeek(); });
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-winners]'); if (!t) return;
  const c = (data.wom?.competitions || []).find(x => String(x.id) === t.dataset.winners); if (!c) return;
  const ok = await confirmSheet({ where: `Discord · ${c.kind === 'BOTW' ? '#pvm' : '#skilling'}`, title: `Post the ${c.kind} winners?`, body: `<div class="dpost">${esc(`🏆 ${c.title} is over!`)}<br>${c.top.slice(0, 3).map((p, i) => `${['🥇', '🥈', '🥉'][i]} <b>${esc(p.name)}</b>: ${p.gained.toLocaleString()}`).join('<br>')}</div>`, note: 'The crown command gets copied for you afterwards.', button: 'Post' });
  if (!ok) return; t.disabled = true; const r = await api.invoke('week', { op: 'winners', id: c.id }); t.disabled = false;
  if (r.ok) { t.outerHTML = '<span class="muted">Winners posted ✓</span>'; toast(r.msg); data.week = await api.invoke('week'); } else alertNote(t, r.msg);
});
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-promote]'); if (!t) return;
  const [name, rank] = t.dataset.promote.split('|'); window.__prRank = rank;
  const ok = await confirmSheet({ where: 'Notion · Mod Log', title: `Promote ${name} to ${rank}?`, body: `<label class="sheet-field">New rank<select id="pr-rank"><option ${rank === 'jade' ? 'selected' : ''}>jade</option><option ${rank === 'red topaz' ? 'selected' : ''}>red topaz</option></select></label>`, note: 'Burrow Buddy logs it and takes them off the list until their next rank. You change the rank in game and in Discord.', button: 'Log the promotion' });
  if (!ok) return;
  const chosen = window.__prRank || rank; t.disabled = true; const r = await api.invoke('promote', { name, rank: chosen });
  if (r.ok) { t.textContent = 'Done ✓'; toast(r.msg); } else { t.disabled = false; alertNote(t, r.msg); }
});
document.addEventListener('change', (e) => { if (e.target.id === 'pr-rank') window.__prRank = e.target.value; });
async function openModLog(pre = {}) {
  window.__ml = { type: pre.type || 'Mod action', who: pre.who || '', area: pre.area || '', note: pre.note || '' };
  const opt = (list, v) => list.map(x => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('');
  const ok = await confirmSheet({ where: 'Notion · Mod Log', title: 'Log it', button: 'Add to Notion',
    body: `<div class="form ml-form"><label class="sheet-field">Type<select data-ml="type">${opt(['Mod action', 'Config change', 'To-do', 'Idea'], window.__ml.type)}</select></label>
      <label class="sheet-field">Who it involved<input data-ml="who" value="${esc(window.__ml.who)}" placeholder="e.g. Sam (optional)"></label>
      <label class="sheet-field">Area<select data-ml="area">${opt(['', 'Roles', 'Channels', 'Bots', 'Rules', 'Events', 'Onboarding', 'Other'], window.__ml.area)}</select></label>
      <label class="sheet-field">Note<textarea data-ml="note" rows="3" maxlength="1500" placeholder="What happened or what to do">${esc(window.__ml.note)}</textarea></label></div>` });
  if (!ok) return;
  const m = window.__ml; if (!m.note.trim() && !m.who.trim()) { toast('Nothing to log. Add a note.'); return; }
  const r = await api.invoke('modlog', { ...m, area: m.area ? [m.area] : [] }); toast(r.ok ? 'Logged in Notion ✓' : `Not logged: ${r.msg}`);
}
window.openModLog = openModLog;
document.addEventListener('input', (e) => { const f = e.target.dataset?.ml; if (f && window.__ml) window.__ml[f] = e.target.value; });
document.addEventListener('change', (e) => { const f = e.target.dataset?.ml; if (f && window.__ml) window.__ml[f] = e.target.value; });
document.addEventListener('click', (e) => {
  if (e.target.closest('#ml-open')) return openModLog();
  const t = e.target.closest('[data-logthis]'); if (!t) return; const [kind, ...rest] = t.dataset.logthis.split('|'); const text = rest.join('|');
  openModLog({ type: kind === 'ticket' ? 'To-do' : 'Mod action', area: kind === 'ticket' ? 'Other' : 'Rules', note: text });
});

// ---------- Self-update ----------
R.update = (u) => {
  data.update = u; const box = $('#upd'); if (!box || !u) return;
  const L = u.latest, avail = u.state === 'available' || (u.state === 'error' && L && L.version !== u.current && L.asset);
  box.classList.toggle('upd-ready', !!avail);
  box.innerHTML = `<div class="upd-head"><div><b>${u.state === 'available' ? `Version ${esc(L.version)} is ready` : u.state === 'uptodate' ? 'Up to date' : u.state === 'downloading' ? 'Downloading…' : u.state === 'installing' ? 'Installing…' : 'Updates'}</b>
      <div class="muted small">${avail ? `Found on GitHub${u.checkedAt ? ` ${ago(u.checkedAt)}` : ''}. Burrow Buddy restarts once to install it. You have ${esc(u.current || '?')}.` : `You have ${esc(u.current || '?')}${u.checkedAt ? ` · checked ${ago(u.checkedAt)}` : ''}`}</div></div>
      <div class="row" style="margin:0">${avail ? `<button class="small" id="upd-install">Install and restart</button>` : ''}</div></div>
    ${u.msg ? `<div class="${u.state === 'error' ? 'warnline' : 'muted'}">${esc(u.msg)}</div>` : ''}
    ${u.progress != null && u.state === 'downloading' ? bar(u.progress) : ''}
    ${L && (u.state === 'available' || u.state === 'downloading') && L.notes ? `<details open><summary>What's new in ${esc(L.version)}</summary><div class="upd-notes">${esc(L.notes.replace(/\bSHA-?256:?\s*[a-f0-9]{64}/ig, '').trim()).replace(/\n/g, '<br>')}</div></details>` : ''}`;
  const go = $('#upd-go'), busy = ['checking', 'downloading', 'installing'].includes(u.state);
  go.disabled = busy; go.classList.toggle('ghost', !avail || busy);
  go.textContent = u.state === 'checking' ? 'Checking…' : u.state === 'downloading' ? `Downloading ${u.progress ?? 0}%` : u.state === 'installing' ? 'Installing…' : avail ? `Install ${L.version}` : 'Check for updates';
  foldStat('updates', avail ? `${L.version} is ready` : { uptodate: 'Up to date', error: 'Couldn\'t check', nokey: 'Needs a token', downloading: 'Downloading…', installing: 'Installing…' }[u.state] || (u.state === 'checking' ? 'Checking…' : u.current), u.state === 'uptodate' ? 'ok' : u.state === 'error' && !avail ? 'bad' : '');
  const n = $('#nav-set-dot'); if (n) n.classList.toggle('hidden', u.state !== 'available');
};
document.addEventListener('click', async (e) => {
  const go = e.target.closest('#upd-go');
  if (go?.classList.contains('ghost')) {
    R.update({ ...(data.update || {}), state: 'checking', msg: 'Checking GitHub…' });
    const u = await api.invoke('update', { op: 'check' }); R.update(u); toast(u.state === 'available' ? `Version ${u.latest.version} is ready.` : u.state === 'uptodate' ? 'You have the newest version.' : u.msg || 'Couldn\'t check.');
  } else if (go || e.target.closest('#upd-install')) {
    const L = data.update?.latest; const ok = await confirmSheet({ where: 'GitHub · app releases', title: `Install ${L.version}?`, body: `<p>Burrow Buddy downloads the installer (${Math.round((L.asset?.size || 0) / 1e6)} MB), checks its SHA-256, then closes and reopens on the new version. Settings and keys stay.</p>`, button: 'Install' });
    if (ok) { const r = await api.invoke('update', { op: 'install' }); if (!r.ok) toast(r.msg); }
  }
});
api.invoke('update').then(R.update);

// ---------- U4: Settings tabs, Connections, Appearance (panels fold: settings-fold.js) ----------
function applyUi(ui = {}) {
  document.body.classList.toggle('nobanners', ui.banners === false);
  document.body.classList.toggle('calm', !!ui.calm);
  const f = ui.font || 'game'; document.body.classList.toggle('osrs', f !== 'off'); document.body.classList.toggle('osrs-fe', f === 'game'); document.body.classList.toggle('osrs-all', f === 'all');
  document.body.classList.remove('text-small', 'text-large'); if (ui.textSize && ui.textSize !== 'normal') document.body.classList.add(`text-${ui.textSize}`);
}
const SET_ALIAS = { account: 'osrs', links: 'general', about: 'general' }; // the names tabs had before the clean-up
function showSet(k) {
  k = SET_ALIAS[k] || k; let btn = document.querySelector(`.setmenu [data-set="${k}"]`);
  if (!btn || (btn.dataset.owner != null && document.body.classList.contains('friend'))) { k = 'general'; btn = document.querySelector('.setmenu [data-set="general"]'); }
  clearSetFind();
  document.querySelectorAll('.setmenu button').forEach(b => b.classList.toggle('on', b === btn));
  document.querySelectorAll('.setsec').forEach(x => x.classList.toggle('on', x.id === `set-${k}`));
  if (k === 'appearance') setTimeout(() => window.onCharSettings?.());
  if (k === 'general') { setTimeout(() => window.onLinksSettings?.()); api.invoke('update').then(R.update); api.invoke('appInfo').then(a => window.onAbout?.(a)); }
  settingStats();
}
document.querySelectorAll('.setmenu button').forEach(b => b.addEventListener('click', () => showSet(b.dataset.set)));

// One row per integration, painted into every [data-conns] list that names it. kind: secret (encrypted key), cfg (a plain setting), auto.
const CONNS = [
  ['jellyfin', 'Jellyfin', 'secret', 'Dashboard → API Keys → +.'],
  ['jellyseerr', 'Jellyseerr', 'secret', 'Settings → General → API Key.'],
  ['sonarr', 'Sonarr', 'secret', 'Settings → General → API Key.'],
  ['radarr', 'Radarr', 'secret', 'Settings → General → API Key.'],
  ['prowlarr', 'Prowlarr', 'secret', 'Settings → General → API Key.'],
  ['bazarr', 'Bazarr', 'secret', 'Settings → General → API Key.'],
  ['qbittorrent', 'qBittorrent', 'secret', 'Your Web UI address, user name and password.'],
  ['uptimerobot', 'UptimeRobot (optional)', 'secret', 'uptimerobot.com → add an HTTPS monitor for your friend URL → My Settings → API Settings → Read-only API key. Shows what friends see from outside.'],
  ['discord', 'Burrow Buddy bot', 'secret', 'discord.com/developers → New Application → Bot → Reset Token. Turn on all 3 Privileged Gateway Intents. Invite with permissions 66560 (view channels and read history only). Restart Burrow Buddy after changing it.'],
  ['butlerWebhook', 'burrow butler webhook', 'secret', 'Server Settings → Integrations → Webhooks → burrow butler → Copy Webhook URL. Its channel must be #get-roles. Only used when you confirm a post.'],
  ['rulesWebhook', '#rules-and-access webhook', 'secret', 'Server Settings → Integrations → Webhooks → New Webhook, channel #rules-and-access, Copy Webhook URL. Only used when you confirm a post.'],
  ['achievementsWebhook', '#achievements webhook', 'secret', 'Same steps, channel #achievements. Only used when you press Share on a Moment.'],
  ['announceWebhook', '#announcements webhook', 'secret', 'Same steps, channel #announcements. Used by the Announcement and Giveaway composers on Clan > Events, only when you press Post.'],
  ['eventsWebhook', '#events webhook', 'secret', 'Same steps, channel #events. Used by the Event composer on Clan > Events, only when you press Post.'],
  ['pvmWebhook', '#pvm webhook', 'secret', 'Same steps, channel #pvm. Used for the weekly BOTW announcement when you press Post.'],
  ['skillingWebhook', '#skilling webhook', 'secret', 'Same steps, channel #skilling. Used for the weekly SOTW announcement when you press Post.'],
  ['notion', 'Discord Hub sync', 'secret', 'notion.so/profile/integrations → New integration (Internal) → copy the secret. Then on the Discord Hub page: ••• → Connections → add it.'],
  ['wom', 'Wise Old Man', 'cfg:owner.rsn', 'Your RSN. Burrow Buddy reads your levels and gains from Wise Old Man.'],
  ['temple', 'TempleOSRS', 'auto', 'Collection log by category, plus Temple\'s EHP and EHB. Uses your RSN. Sync it in game with the TempleOSRS plugin.'],
  ['runelite', 'RuneLite folder', 'cfg:paths.runelite', 'Read only. Farm and birdhouse timers from Time Tracking, and new screenshots become Moments.'],
  ['womCode', 'WOM group verification code', 'secret', 'The code you got when the clan group was made on Wise Old Man. Lets Burrow Buddy create the weekly competitions. Only used when you press Run next week.'],
  ['githubToken', 'Updates (GitHub token)', 'secret', 'Optional: updates work without one. A token only raises GitHub\'s rate limit. github.com → Settings → Developer settings → Fine-grained tokens → Generate, Public repositories (read-only).'],
  ['ntfy', 'Phone alerts (ntfy)', 'secret', 'Install the free ntfy app, subscribe to a long random topic only you know, and paste the same name here. Test sends a real alert.'],
  ['twitchClientId', 'Twitch client ID', 'secret', 'dev.twitch.tv/console → Register Your Application → Client ID.'],
  ['twitchSecret', 'Twitch client secret', 'secret', 'Same app → New Secret.'],
  ['backups', 'Backups folder', 'cfg:paths.backups', 'Where your nightly settings backups land.'],
  ['project', 'Project folder', 'cfg:paths.project', 'Saves here count toward your project streak.'],
  ['wishlist', 'Wishlist file', 'cfg:paths.wishlist', 'server stuff.txt, for the wishlist on The Burrow.']
];
// the address that goes with a key, on the same row
const CONN_ADDR = { jellyfin: [['jellyfin.base', 'Address']], jellyseerr: [['jellyseerr.base', 'Address']], sonarr: [['sonarr.base', 'Address']], radarr: [['radarr.base', 'Address']],
  qbittorrent: [['qbittorrent.base', 'Address'], ['qbittorrent.user', 'User']] };
let connStat = {};
const cfgVal = (path) => path.split('.').reduce((o, p) => o?.[p], cfg);
const cfgPatch = (path, v) => path.split('.').reduceRight((o, k) => ({ [k]: o }), v);
function connState(id, kind) {
  const st = connStat[id], set = kind === 'auto' ? !!cfgVal('owner.rsn') : kind === 'secret' ? (data.cfgSecrets || []).includes(id) : !!cfgVal(kind.slice(4));
  if (!set) return { cls: 'idle', text: 'Not set up' };
  if (!st) return { cls: 'idle', text: 'Saved, not tested yet' };
  if (st.ok) return { cls: 'ok', text: `Worked ${ago(st.at)} · ${st.msg}` };
  if (st.notSet) return { cls: 'idle', text: st.msg };
  return { cls: 'bad', text: `${st.msg}${st.lastOk ? ` · last worked ${ago(st.lastOk)}` : ''}` };
}
function connRow(id) {
  const [, name, kind, help] = CONNS.find(c => c[0] === id), addr = CONN_ADDR[id] || [];
  const named = (t, input) => (addr.length ? `<label class="adr"><span>${t}</span>${input}</label>` : input);
  const field = kind === 'auto' ? '' : kind === 'secret' ? `<input type="password" data-connsecret="${id}" autocomplete="off" aria-label="${esc(name)}">` : `<input data-conncfg="${kind.slice(4)}" aria-label="${esc(name)}" placeholder="${esc(name)}">`;
  return `<div class="conn" data-conn="${id}"><span class="sdot"></span><div class="conn-name"><b>${esc(name)}</b><span class="conn-st"></span></div>
    <div class="conn-field">${addr.map(([k, t]) => named(t, `<input data-cfg="${k}">`)).join('')}${field && named(addr.length > 1 ? 'Password' : 'Key', field)}<div class="conn-help">${esc(help)}</div></div>
    <div class="conn-btns"><button class="small hidden" data-connsave="${id}">Save &amp; test</button><button class="small ghost" data-conntest="${id}">Test</button></div></div>`;
}
// Rows are made once and then only updated, so a repaint never empties a box you are typing in.
function paintConns() {
  if (!cfg) return;
  let ok = 0, bad = 0;
  document.querySelectorAll('[data-conns]').forEach(host => {
    if (!host.firstElementChild) host.innerHTML = host.dataset.conns.split(' ').map(connRow).join('');
    const n = { ok: 0, bad: 0, idle: 0, saved: 0 };
    for (const row of host.children) {
      const id = row.dataset.conn, kind = CONNS.find(c => c[0] === id)[2], st = connState(id, kind), typing = !row.querySelector('[data-connsave]').classList.contains('hidden');
      n[st.text.startsWith('Saved') ? 'saved' : st.cls]++;
      row.querySelector('.sdot').className = `sdot ${st.cls}`;
      const t = row.querySelector('.conn-st'); t.className = `conn-st ${st.cls}`; t.textContent = st.text;
      row.querySelectorAll('input').forEach(i => {
        if (i.dataset.connsecret) i.placeholder = (data.cfgSecrets || []).includes(id) ? '•••••• saved. Type to replace, or CLEAR to remove' : 'Paste it here';
        else if (i !== document.activeElement && !(i.dataset.conncfg && typing)) i.value = cfgVal(i.dataset.cfg || i.dataset.conncfg) ?? '';
      });
    }
    ok += n.ok; bad += n.bad;
    if (host.dataset.stat == null) return;
    foldStat(host.closest('[data-fold]').dataset.fold, n.bad ? `${n.ok} of ${n.ok + n.bad} working` : n.saved ? 'Not tested yet' : n.ok ? (n.ok > 1 ? 'All working' : 'Working') : 'Not set up', n.bad ? 'bad' : n.ok && !n.saved ? 'ok' : '');
  });
  $('#conn-sum').textContent = `${bad ? `${bad} connection${bad > 1 ? 's have' : ' has'} a problem.` : ok ? 'Everything you tested works.' : 'Nothing tested yet.'} Keys are locked with Windows and never shown again.`;
}
async function testConn(id) {
  const t = document.querySelector(`[data-conn="${id}"] .conn-st`); if (t) t.textContent = 'Testing…';
  connStat[id] = await api.invoke('connTest', id); paintConns();
}
document.addEventListener('input', (e) => { const i = e.target.closest('[data-connsecret],[data-conncfg]'); if (i) i.closest('.conn').querySelector('[data-connsave]')?.classList.remove('hidden'); });
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-conntest],[data-connsave],#conn-all'); if (!t) return;
  if (t.id === 'conn-all') { t.disabled = true; t.textContent = 'Testing…'; try { connStat = { ...connStat, ...await api.invoke('connTestAll') }; } finally { t.disabled = false; t.textContent = 'Test everything'; paintConns(); } return; }
  if (t.dataset.conntest) return testConn(t.dataset.conntest);
  const id = t.dataset.connsave, row = t.closest('.conn'), sec = row.querySelector('[data-connsecret]'), c = row.querySelector('[data-conncfg]');
  if (sec) { const v = sec.value.trim(); if (!v) return; const r = await api.invoke('saveSecrets', { [id]: v === 'CLEAR' ? null : v }); data.cfgSecrets = r.secretsSet; sec.value = ''; t.classList.add('hidden'); if (v === 'CLEAR') { delete connStat[id]; paintConns(); return; } }
  if (c) { await api.invoke('saveConfig', cfgPatch(c.dataset.conncfg, c.value.trim())); cfg = (await api.invoke('config')).config; t.classList.add('hidden'); }
  testConn(id);
});
api.invoke('connStatus').then(s => { connStat = s || {}; paintConns(); });
showSet('general');
let connAuto = false;
document.querySelector('nav [data-tab="settings"]').addEventListener('click', () => {
  if (connAuto) return; connAuto = true;
  const stale = Object.values(connStat).every(x => !x?.at || Date.now() - x.at > 3600e3);
  if (stale) api.invoke('connTestAll').then(r => { connStat = { ...connStat, ...r }; paintConns(); });
});


// ---------- U5: tray popover mode ----------
const POPOVER = new URLSearchParams(location.search).has('popover');
if (POPOVER) {
  document.body.classList.add('popover'); showTab('home');
  $('#pop-open').classList.remove('hidden'); $('#pop-open').addEventListener('click', () => api.invoke('popover', 'open-panel'));
  document.addEventListener('click', (e) => { const g = e.target.closest('[data-gotab],#q-iron'); if (g) { e.stopImmediatePropagation(); api.invoke('popover', `tab:${g.dataset.gotab || 'iron'}`); } }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.invoke('popover', 'hide'); });
}

// ---------- U5: command palette (Ctrl+K) and keyboard shortcuts ----------
function paletteCommands(q) {
  const owner = !document.body.classList.contains('friend'), cmds = [];
  const go = (label, where, fn, kw = '') => cmds.push({ label, where, fn, kw });
  go('Today', 'Page', () => showTab('home'), 'home needs');
  if (owner) [['jf', 'Jellyfin'], ['health', 'Health'], ['live', 'Live TV and Stream'], ['care', 'Upkeep'], ['doc', 'Reference']].forEach(([k, l]) => go(`${l}`, 'The Burrow', () => { showTab('burrow'); showSub(k); }, k === 'live' ? 'stream obs twitch preflight going live ersatztv throwbacks' : k === 'doc' ? 'master reference how it works' : k === 'health' ? 'fix it problems services down' : k === 'jf' ? 'requests friends wishlist watching add a friend' : ''));
  [['overview', 'Overview'], ['ranks', 'Ranks'], ['events', 'Events'], ['members', 'Members'], ...(owner ? [['server', 'Server']] : [])].forEach(([k, l]) => go(l, 'Clan', () => { showTab('clan'); showClanSub(k); }, k === 'events' ? 'botw sotw bingo' : k === 'server' ? 'rules bots carl mod automod channels' : k === 'ranks' ? 'promotion discord' : ''));
  [['overview', 'Overview'], ['goals', 'Goals'], ['skills', 'Skills'], ['bosses', 'Bosses'], ['clog', 'Collection log'], ['progress', 'Progress']].forEach(([k, l]) => go(l, $('#nav-iron').textContent, () => { showTab('iron'); showIronSub(k); }, k === 'progress' ? 'gains quests diaries' : k === 'goals' ? 'add a goal' : ''));
  [['overview', 'Overview'], ['skills', 'Skills'], ['gear', 'Equipment'], ['outfits', 'Outfits'], ['clog', 'Collection log'], ['pets', 'Pets'], ['loot', 'Loot'], ['make', 'Make your character'], ['desktop', 'Desktop']].forEach(([k, l]) => go(l, 'Buddy', () => { showTab('buddy'); window.showBuddySub?.(k); }, k === 'loot' ? 'clue casket open' : k === 'gear' ? 'dress wear' : k === 'desktop' ? 'mascot size look' : k === 'make' ? 'creator hair' : ''));
  go('Setup again', 'Settings', () => { showTab('settings'); showSet('general'); setTimeout(() => $('#welcome-again')?.click(), 50); }, 'welcome first run');
  document.querySelectorAll('.setmenu button').forEach(b => { if (owner || b.dataset.owner == null) go(b.textContent, 'Settings', () => { showTab('settings'); showSet(b.dataset.set); }, [...document.querySelectorAll(`#set-${b.dataset.set} [data-fold]`)].map(p => `${p.dataset.name} ${p.dataset.about}`).join(' ')); });
  go('Show activity', 'Activity', () => openDrawer(), 'feed bell notifications');
  go('Weekly recap', 'Activity', () => showTab('recap'));
  window.BBSidebar.hidden().forEach(([id, label]) => go(label, 'Hidden from the sidebar', () => showTab(id)));
  go('Check everything now', 'Action', () => $('#refresh').click(), 'refresh');
  if (owner) {
    go('Copy the friend watch link', 'Action', () => $('#b-copy-url').click(), 'invite');
    go('Copy the request link', 'Action', () => $('#b-copy-req').click());
    go('Test every connection', 'Action', () => { showTab('settings'); showSet('conn'); $('#conn-all').click(); });
    for (const sv of (data.services || []).filter(x => x.restartable)) go(`Restart ${sv.name}`, sv.state === 'down' ? 'Down now' : 'Action', () => api.invoke('restart', sv.id).then(r => toast(r.ok ? `${sv.name} restarted` : r.msg)));
    for (const p of (data.media?.nowPlaying || []).filter(x => x.id)) go(`Message ${p.user}'s screen`, 'Jellyfin', () => { showTab('burrow'); showSub('jf'); setTimeout(() => document.querySelector(`[data-jfmsg="${p.id}"]`)?.click(), 100); });
  }
  const ql = q.trim().toLowerCase();
  let out = !ql ? cmds : cmds.map(c => { const h = `${c.label} ${c.where} ${c.kw}`.toLowerCase(); const i = h.indexOf(ql); const words = ql.split(/\s+/).every(w => h.includes(w)); return { c, score: i === 0 ? 0 : i > 0 ? 1 : words ? 2 : 9 }; }).filter(x => x.score < 9).sort((a, b) => a.score - b.score).map(x => x.c);
  if (ql.length > 1 && owner) out.push({ label: `Search the Master Reference for "${q.trim()}"`, where: 'The Burrow', fn: () => { showTab('burrow'); showSub('doc'); const i = $('#doc-search'); i.value = q.trim(); i.dispatchEvent(new Event('input', { bubbles: true })); } });
  return out.slice(0, 40);
}
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 3500); }
let palSel = 0, palList = [];
function openPalette() {
  if ($('.pal-wrap')) return;
  const w = document.createElement('div'); w.className = 'pal-wrap';
  w.innerHTML = `<div class="pal" role="dialog" aria-label="Command palette"><div class="pal-in">🔍<input id="pal-q" placeholder="Jump to a page or run something: restart, goals, rules, copy link…" autocomplete="off"><kbd>Esc</kbd></div><div class="pal-list" id="pal-list" role="listbox"></div></div>`;
  document.body.appendChild(w);
  const q = $('#pal-q'), paint = () => { palList = paletteCommands(q.value); palSel = Math.min(palSel, Math.max(0, palList.length - 1));
    $('#pal-list').innerHTML = palList.length ? palList.map((c, i) => `<button type="button" role="option" class="pal-item${i === palSel ? ' on' : ''}" data-pal="${i}"><span>${esc(c.label)}</span><small>${esc(c.where)}</small></button>`).join('') : '<div class="muted pal-none">No match. Burrow Buddy looked under every rock.</div>';
    $('#pal-list .on')?.scrollIntoView({ block: 'nearest' }); };
  const run = (i) => { const c = palList[i]; closePalette(); if (c) c.fn(); };
  q.addEventListener('input', () => { palSel = 0; paint(); });
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { palSel = Math.min(palSel + 1, palList.length - 1); paint(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { palSel = Math.max(palSel - 1, 0); paint(); e.preventDefault(); }
    if (e.key === 'Enter') { run(palSel); e.preventDefault(); }
  });
  w.addEventListener('click', (e) => { if (e.target === w) closePalette(); const b = e.target.closest('[data-pal]'); if (b) run(+b.dataset.pal); });
  palSel = 0; paint(); q.focus();
}
function closePalette() { $('.pal-wrap')?.remove(); }
$('#nav-search').addEventListener('click', openPalette);
document.addEventListener('keydown', (e) => {
  if (POPOVER) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('.pal-wrap') ? closePalette() : openPalette(); return; }
  if (e.key === 'Escape' && $('.pal-wrap')) { closePalette(); return; }
  if ((e.ctrlKey || e.metaKey) && /^[1-9]$/.test(e.key)) { e.preventDefault(); const t = window.BBSidebar.order()[e.key - 1]; if (t) showTab(t); }
  if ((e.ctrlKey || e.metaKey) && e.key === ',') { e.preventDefault(); showTab('settings'); }
});

// ---------- 0.10.0: skins ----------
// Swatch previews are painted from the skin's own colours with inline styles, which skins don't touch.
let skinSt = null;
function paintSkin() {
  if (!skinSt || !window.BBSkin) return;
  const S = BBSkin.SKINS, eff = BBSkin.effective(skinSt);
  // 0.17.0: a dropdown instead of a wall of cards. The closed box shows the skin you have; the list shows every skin's colours.
  const row = (k, v) => `<div class="mini" style="background:${v.grad || v.sw[0]}"><i style="background:${v.sw[1]}"></i><u style="background:${v.sw[2]}"></u></div><span class="skt"><b>${esc(v.name)}</b><small>${esc(v.note || (v.grad ? 'Gradient · ' + v.mode : 'Solid ' + v.mode))}</small></span>`;
  const open = $('#skg').classList.contains('open');
  $('#skg').innerHTML = `<button type="button" class="skcur" aria-haspopup="listbox" aria-expanded="${open}">${row(eff, S[eff])}<span class="caret">▾</span></button>
    <div class="sklist" role="listbox">${Object.entries(S).map(([k, v]) => `<button type="button" role="option" aria-selected="${k === eff}" data-skin-pick="${k}" class="${k === eff ? 'on' : ''}">${row(k, v)}</button>`).join('')}
    <button type="button" class="soon" disabled><div class="mini">+</div><span class="skt"><b>Make your own</b><small>Coming later</small></span></button></div>`;
  const opt = m => Object.entries(S).filter(([, v]) => v.mode === m).map(([k, v]) => `<option value="${k}">${esc(v.name)}</option>`).join('');
  if (!$('#sk-lt').options.length) { $('#sk-lt').innerHTML = opt('light'); $('#sk-dk').innerHTML = opt('dark'); }
  $('#sk-lt').value = skinSt.lt; $('#sk-dk').value = skinSt.dk; $('#sk-follow').checked = skinSt.follow;
  $('#sk-pair').classList.toggle('hidden', !skinSt.follow); foldStat('skin', S[eff].name);
}
R.skin = (st) => { skinSt = st; document.documentElement.dataset.buSkin = BBSkin.drawn(st); paintSkin(); };
const setSkin = (p) => api.invoke('setSkin', p).then(R.skin);
$('#skg').addEventListener('click', e => { if (e.target.closest('.skcur')) { $('#skg').classList.toggle('open'); paintSkin(); return; }
  const b = e.target.closest('[data-skin-pick]'); if (b) { $('#skg').classList.remove('open'); setSkin({ skin: b.dataset.skinPick, skinFollow: false }); } });
document.addEventListener('click', e => { if (!e.composedPath().includes($('#skg')) && $('#skg').classList.contains('open')) { $('#skg').classList.remove('open'); paintSkin(); } });
$('#sk-follow').addEventListener('change', e => setSkin({ skinFollow: e.target.checked }));
$('#sk-lt').addEventListener('change', e => setSkin({ skinLight: e.target.value }));
$('#sk-dk').addEventListener('change', e => setSkin({ skinDark: e.target.value }));
api.invoke('skin').then(R.skin);
// 0.11.0: Settings → Appearance → Mascot
let mzV = null;
const mzAgo = (t) => { const m = Math.round((Date.now() - t) / 60e3); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };

function paintMascot(v) {
  if (!v || !v.mascot) return; mzV = v; const m = v.mascot, osrs = m.kind === 'osrs', mine = m.kind === 'char';
  const mine2 = !osrs; // 0.13.0: Burrow Buddy is gone, so My character is the default
  $('#mz-pick').innerHTML = `<button type="button" data-mz-kind="osrs" class="${osrs ? 'on' : ''}"><div class="mini"><img src="../assets/clan/icons/ironman-helm.png" alt=""></div><b>My real look</b><small>${v.built ? esc(v.built.setup || 'No gear') + ' · ' + v.built.anims.length + ' animations' : 'Your body and an Inventory Setup'}</small></button>`
    + `<button type="button" data-mz-kind="char" class="${mine2 ? 'on' : ''}"><div class="mini"><img src="../assets/clan/skills/woodcutting.png" alt=""></div><b>My character</b><small>The one you made, with gear from your play time</small></button>`;
  const b = v.built, st = [];
  if (v.building) st.push('<b>Building your character…</b> a few seconds.');
  else if (!v.runelite) st.push("RuneLite isn't on this PC, so there's nothing to build from yet.");
  else if (!v.cache) st.push("Couldn't find the game files. Open RuneLite once and log in.");
  else if (osrs && b) st.push(`Built ${mzAgo(b.at)}${b.setup ? ' in your <b>' + esc(b.setup) + '</b> setup' : ''}. Body: ${b.body ? 'your own (from Fashionscape)' : 'the default'}; skin and hair colours are the defaults.`);
  if (b?.log?.length) st.push(`<span class="warn">${b.log.length} part${b.log.length > 1 ? 's' : ''} couldn't be read: ${esc(b.log.slice(0, 2).join('; '))}</span>`);
  $('#mz-status').innerHTML = st.join(' ');
  $('#mz-opts').classList.remove('hidden');
  document.querySelectorAll('#mz-opts .mz-osrs').forEach(x => x.classList.toggle('hidden', !osrs));
  document.querySelectorAll('#mz-opts .mz-char').forEach(x => x.classList.toggle('hidden', osrs));
  const RN = { sit: 'Sit on the ground', cup: 'Tea break', doze: 'Doze off', sleep: 'Sleep', rest: 'Rest', lounge: 'Lounge', deeplounge: 'Deep Lounge', relax: 'Relax', leanback: 'Lean Back' }, rest = m.rest || ['sit'];
  if (osrs) { delete RN.cup; delete RN.doze; } // the tea cup and dozing need your own character
  $('#mz-rest').innerHTML = Object.entries(RN).map(([k, n]) => `<label><input type="checkbox" data-mz-rest="${k}" ${rest.includes(k) ? 'checked' : ''}>${n}</label>`).join('');
  $('#mz-restafter').value = String(m.restAfter || 5); $('#mz-restevery').value = m.restEvery || '10';
  if (!osrs) $('#mz-status').innerHTML = "Your own character. He trains what Discord says you're training, in his best gear for it; otherwise he wears the look you picked.";
  const sel = $('#mz-setup'); sel.innerHTML = '<option value="">No gear (just your body)</option>' + v.setups.map(n => `<option>${esc(n)}</option>`).join('');
  sel.value = v.setups.includes(m.setup) ? m.setup : ''; sel.disabled = v.building; $('#mz-build').disabled = v.building || !v.cache;
  document.querySelectorAll('#mz-look button').forEach(x => x.classList.toggle('on', x.dataset.v === m.look));
  document.querySelectorAll('#mz-size button').forEach(x => x.classList.toggle('on', x.dataset.v === m.size));
  $('#mz-face').value = m.face; $('#mz-every').value = m.every;
  const have = new Set(b?.anims || []);
  $('#mz-extras').innerHTML = v.extras.map(([k, n]) => `<label><input type="checkbox" data-mz-extra="${k}" ${m.extras.includes(k) ? 'checked' : ''}>${esc(n)}<button type="button" class="linkish" data-mz-play="${k}" title="Play it now" ${have.has(k) ? '' : 'disabled'}>▶</button></label>`).join('');
  $('#mz-moods').innerHTML = v.moods.map(([mood, k, what]) => `<tr><td>${esc(mood)}</td><td class="muted">${esc(what)}</td><td><button class="small ghost" data-mz-play="${k}" ${have.has(k) ? '' : 'disabled'}>Play</button></td></tr>`).join('');
}
R.mascot = paintMascot;
const setMascot = (p) => api.invoke('setMascot', p).then(r => { if (r?.ok === false) toast(r.msg); paintMascot(r?.view || r); });
$('#mz-pick').addEventListener('click', e => { const b = e.target.closest('[data-mz-kind]'); if (b) setMascot({ kind: b.dataset.mzKind }); });
$('#mz-setup').addEventListener('change', e => setMascot({ setup: e.target.value }));
$('#mz-build').addEventListener('click', () => { paintMascot({ ...mzV, building: true }); api.invoke('buildMascot').then(r => paintMascot(r.view)); });
$('#mz-look').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMascot({ look: b.dataset.v }); });
$('#mz-size').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMascot({ size: b.dataset.v }); });
$('#mz-face').addEventListener('change', e => setMascot({ face: +e.target.value }));
$('#mz-every').addEventListener('change', e => setMascot({ every: e.target.value }));
$('#mz-rest').addEventListener('change', () => { const r = [...document.querySelectorAll('[data-mz-rest]:checked')].map(x => x.dataset.mzRest); if (!r.length) { toast('Pick at least one.'); paintMascot(mzV); return; } setMascot({ rest: r }); });
$('#mz-restafter').addEventListener('change', e => setMascot({ restAfter: +e.target.value }));
$('#mz-restevery').addEventListener('change', e => setMascot({ restEvery: e.target.value }));
$('#mz-extras').addEventListener('change', () => setMascot({ extras: [...document.querySelectorAll('[data-mz-extra]:checked')].map(x => x.dataset.mzExtra) }));
$('#mascotcard').addEventListener('click', e => { const b = e.target.closest('[data-mz-play]'); if (b) { e.preventDefault(); api.invoke('mascotPlay', b.dataset.mzPlay); } });
api.invoke('mascot').then(paintMascot);
// 0.13.0 extras: turn, cape emotes, pets, random events, light beam
function paintExtras(x) {
  if (!x) return; $('#mz-turn').checked = !!x.turn; $('#mz-cape').checked = x.capeEmotes !== false; $('#mz-pets').checked = x.petsOn !== false; $('#mz-events').checked = x.events !== false;
  $('#mz-petn').textContent = x.pets?.length ? `· ${x.pets.length} from your collection log` : '· none in your collection log yet';
  // 0.15.0: one pet hangs out by his side; while it does, the others don't walk past
  $('#mz-hang').checked = !!x.hang; $('#mz-hang').disabled = !x.pets?.length;
  $('#mz-follower').innerHTML = (x.pets || []).map(p => `<option value="${p.id}" ${p.id === x.hangPet ? 'selected' : ''}>${esc(p.name)}</option>`).join('') || '<option value="">No pets yet</option>';
  $('#mz-follower').disabled = !x.pets?.length;
  $('#mz-hangnote').textContent = x.hang ? "Other pets won't walk past while this is on." : '';
  const b = x.beam || {}; $('#mz-beam').value = b.mode || 'big';
  $('#mz-beam [value=white]').disabled = !b.white; $('#mz-beam [value=purple]').disabled = !b.purple;
  $('#mz-beamnote').textContent = !b.white ? 'White unlocks at your first 99, purple with a rare clue find or a new pet.' : !b.purple ? 'Purple unlocks with a rare clue find or a new pet.' : '';
}
R.extras = paintExtras; api.invoke('extras').then(paintExtras);
const setEx = (p) => setMascot(p).then(() => api.invoke('extras').then(paintExtras));
$('#mz-turn').addEventListener('change', e => setEx({ turn: e.target.checked }).then(() => window.TodayAvatar?.remount?.()));
$('#mz-cape').addEventListener('change', e => setEx({ capeEmotes: e.target.checked }));
$('#mz-pets').addEventListener('change', e => setEx({ pets: e.target.checked }));
$('#mz-events').addEventListener('change', e => setEx({ events: e.target.checked }));
$('#mz-follower').addEventListener('change', e => setEx({ follower: +e.target.value, hang: $('#mz-hang').checked || undefined }));
$('#mz-hang').addEventListener('change', e => setEx({ hang: e.target.checked, follower: +$('#mz-follower').value || undefined }));
$('#mz-beam').addEventListener('change', e => setEx({ beam: e.target.value }));
$('#mz-petnow').addEventListener('click', () => api.invoke('extras', { pet: true }));
$('#mz-visit').addEventListener('click', () => api.invoke('extras', { visitor: true }));
