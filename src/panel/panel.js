const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ago = (t) => { if (!t) return 'never'; const m = Math.round((Date.now() - (typeof t === 'number' ? t : Date.parse(t))) / 60000); if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); if (h < 48) return `${h} h ago`; return `${Math.round(h / 24)} days ago`; };
const until = (t) => { const m = Math.round((t - Date.now()) / 60000); if (m < 1) return 'in a moment'; if (m < 60) return `in ${m} min`; const h = Math.round(m / 60); if (h < 48) return `in ${h} h`; return `in ${Math.round(h / 24)} days`; };
const when = (t) => new Date(t).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const data = {};
function todayHeader() {
  const d = new Date(), h = d.getHours();
  $('#today-date').textContent = d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  $('#today-hello').textContent = h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
todayHeader(); setInterval(todayHeader, 60000);

// tabs
// Old tab names still work (tray menu, --tab, links).
const TAB_ALIAS = { update: ['settings'], modlog: ['clan', 'mod', 'modlog'], ironman: ['iron'], today: ['home'], activity: ['recap'], intake: ['clan', 'intake'] };
function showTab(t) {
  const asked = t;
  const al = TAB_ALIAS[t]; if (al) { t = al[0]; if (al[1]) setTimeout(() => window.showClanSub?.(al[1])); if (al[2] === 'modlog') setTimeout(() => window.openModLog?.(), 50); }
  if (!document.getElementById(`tab-${t}`)) t = 'home'; // an old link to a page this app does not have
  document.querySelectorAll('nav button[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('.tab').forEach(s => s.classList.toggle('on', s.id === `tab-${t}`));
  if (t === 'settings') loadSettings();
  if (t === 'buddy') setTimeout(() => { let k = 'overview'; try { k = localStorage.getItem('bb.bsub') || k; } catch {} window.showBuddySub?.(k); }); // read by then: a link to one of his tabs has just chosen it
  if (asked === 'update') setTimeout(() => window.openFold?.('updates'));
}
document.querySelectorAll('nav button[data-tab]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
api.onTab((t) => showTab(t)); // pageturn.js wraps it later
navigation.addEventListener('navigate', (e) => { if (e.destination.url.startsWith('about:')) e.preventDefault(); }); // an empty page would pass the window's own guard (main.js)
document.addEventListener('click', (e) => { const t = e.target.closest('[data-tab-go]'); if (t) showTab(t.dataset.tabGo); });

// ---------- renderers ----------
const R = {
  services(list) {
    const up = list.filter(s => s.state === 'up').length, known = list.filter(s => s.state !== 'unknown').length;
    $('#foot').textContent = known ? `${up}/${known}` : ''; $('#foot').title = `${up} of ${known} services up`;
    const last = Math.max(0, ...list.map(s => s.checkedAt || 0)); if (last) { const words = `Checked ${ago(last)}`; document.querySelectorAll('.checked').forEach(e => e.textContent = words); $('aside [data-checknow]').title = words; }
  },
  problems(list) { data.problemsList = list; }, // Today shows them as rows (core/needs.js)
  feed(list) { data.feed = list; paintFeed(); },
  discord(d) {
    window.Today?.dc(d);
  },
  wom(w) {
    const p = w.player;
    $('#iron-sub').textContent = p ? `from your lowest skills` : '';
    $('#iron').innerHTML = (w.tips || []).length ? `<ul>${w.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : `<p>${esc(w.error || 'Loading…')}</p>`;
  },
  wellness(w) {
    $('#project-saves').textContent = w.savesToday ? `💾 ${w.savesToday} project save${w.savesToday > 1 ? 's' : ''} today` : 'No project saves yet today.';
    $('#care').innerHTML = `<div class="stat"><b>${w.happiness}%</b><span>happiness</span></div><div class="stat"><b>${w.streak}</b><span>day project streak</span></div><div class="stat"><b>${w.projectToday}</b><span>project minutes today</span></div><div class="stat"><b>${w.activeMins}</b><span>minutes active</span></div>`;
  },
  wear(w) { data.wear = w; renderWear(); }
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
const ANSWERED = new Map(); // requests answered here: a list that still holds one shows the answer, not the buttons
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-restart],[data-open],[data-act],[data-approve],[data-copy],[data-hat],[data-glasses]'); if (!t) return;
  if (t.dataset.restart) working(t, async () => { const r = await api.invoke('restart', t.dataset.restart).catch((e) => ({ msg: `Couldn't restart it: ${e.message}` })); if (r.ok) toast(r.msg || 'Restarted.'); else toast(r.msg || "Couldn't restart it."); }, 'Restarting…');
  if (t.dataset.open) api.invoke('action', `open:${t.dataset.open}`).catch((e) => toast(`Couldn't open it: ${e.message}`));
  if (t.dataset.act) working(t, async () => { const r = await api.invoke('action', t.dataset.act).catch((e) => ({ ok: false, msg: `Couldn't do it: ${e.message}` })); if (r?.ok === false) toast(r.msg || "Couldn't do it."); }, 'Working…');
  if (t.dataset.approve) { const r = await working(t, () => api.invoke('approve', t.dataset.approve).catch((e) => ({ msg: `Couldn't approve it: ${e.message}` })), 'Approving…'); if (r?.ok) { ANSWERED.set(t.dataset.approve, 'Approved'); t.textContent = 'Approved'; t.setAttribute('aria-disabled', 'true'); } else if (r) toast(r.msg || "Couldn't approve it."); }
  if (t.dataset.copy) { api.invoke('copy', t.dataset.copy).then(() => { t.textContent = 'Copied'; }, () => toast("Couldn't copy it.")); }
  if (t.dataset.hat) api.invoke('wear', { hat: t.dataset.hat === 'none' ? null : t.dataset.hat });
  if (t.dataset.glasses) api.invoke('wear', { glasses: t.dataset.glasses === 'none' ? null : t.dataset.glasses });
});
$('#refresh').addEventListener('click', () => api.invoke('refresh'));
document.addEventListener('click', (e) => { const t = e.target.closest('[data-checknow]'); if (t) working(t, () => api.invoke('refresh').catch(() => toast("Couldn't check."))); });
$('#do-feed').addEventListener('click', () => api.invoke('do', 'feed'));
$('#pet').addEventListener('click', () => api.invoke('do', 'pet'));
$('#cheer').addEventListener('click', () => api.invoke('do', 'cheer'));

// ---------- settings ----------
const LABELS = { ntfy: 'ntfy topic (phone alerts)', uptimerobot: 'UptimeRobot API key (optional)', jellyfin: 'Jellyfin API key', jellyseerr: 'Jellyseerr API key', sonarr: 'Sonarr API key', radarr: 'Radarr API key', prowlarr: 'Prowlarr API key', bazarr: 'Bazarr API key', qbittorrent: 'qBittorrent Web UI password', discord: 'Discord bot token', twitchClientId: 'Twitch client ID', twitchSecret: 'Twitch client secret', notion: 'Notion integration key (Discord Hub sync)', rulesWebhook: '#rules-and-access webhook URL (rules repost and edits)', butlerWebhook: 'burrow butler webhook URL (edits the Ranking System post)' };
let cfg = null;
async function loadSettings() {
  const r = await api.invoke('config'); cfg = r.config; data.cfgSecrets = r.secretsSet;
  paintConns();
  $('#ui-banners').checked = cfg.ui?.banners !== false; $('#ui-calm').checked = !!cfg.ui?.calm; $('#ui-text').value = cfg.ui?.textSize || 'normal'; $('#ui-font').value = cfg.ui?.font || 'game'; $('#ui-popover').checked = cfg.ui?.trayPopover !== false;
  // [setting, words, a line under them, least, most]: numbers have a range, the rest is text or a switch
  const cfgRow = ([k, words, small, min, max]) => { const v = cfgVal(k); return setUI.opt(words, small, typeof v === 'boolean' ? setUI.onoff(`data-cfg="${k}"`, v)
    : `<input class="bu-field${min != null ? ' nbox" type="number" required' : ' path"'} data-cfg="${k}" value="${esc(v ?? '')}" ${min != null ? `min="${min}" ${max != null ? `max="${max}"` : ''}` : ''}>`); };
  const form = (id, rows) => repaint($(id), rows.map(cfgRow).join(''));
  form('#addrs', [['publicUrl', 'Friend URL'], ['duckdnsHost', 'DuckDNS host']]);
  form('#twitchcfg', [['twitch.login', 'Twitch channel']]);
  form('#general', [
    ['disk.warnGB', 'Warn when free space is under', 'GB', 0], ['wellness.bedtimeHour', 'Bedtime nudge after', 'The hour, 0 to 4', 0, 4], ['iron.choresReminderHour', 'Daily chores reminder', 'The hour, 0 to 23', 0, 23],
    ['wellness.breakMinutes', 'Break reminder', 'Minutes', 0], ['wellness.waterMinutes', 'Water reminder', 'Minutes', 0], ['discord.quietDays', 'Quiet server nudge after', 'Days', 0]
  ]);
  form('#autoheal', [['autoHeal.enabled', 'Restart things that stay down', `Only when your internet is up. Never touches ${cfg.autoHeal.skip.join(', ')}.`], ['autoHeal.afterMinutes', 'After', 'Minutes down', 1], ['autoHeal.cooldownMinutes', 'Then wait before trying again', 'Minutes', 1]]);
  form('#quiet', [['quietHours.enabled', 'Quiet hours'], ['quietHours.start', 'From', 'The hour, 0 to 23', 0, 23], ['quietHours.end', 'Until', 'The hour, 0 to 23', 0, 23], ['quietHours.allowOutages', 'Still alert on outages']]);
  repaint($('#restarts'), cfg.services.map((s, i) => {
    const r = s.restart || {}, hint = r.kind === 'api' ? 'Restarts through its API (needs its key). This file is for when it is fully stopped.' : r.kind === 'none' ? 'No restart yet. Add a .cmd or .exe to turn it on.' : 'Runs this file';
    return setUI.opt(s.name, hint, `<input class="bu-field path" data-restartcfg="${i}" value="${esc(restartFile(r))}" placeholder="C:\\path\\to\\launch.cmd">`);
  }).join(''));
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
  try { await api.invoke('saveConfig', patch); await loadSettings(); } catch { toast('That didn\'t save. Try again.'); return; }
  if (path?.startsWith('ui.')) applyUi(cfg.ui);
  toast('Saved.');
});

api.invoke('config').then(r => { applyUi(r.config.ui); HATS = r.hats; GLASSES = r.glasses; data.cfgSecrets = r.secretsSet; renderLocked(r.locked); setMode(r.mode); renderWear(); });

// ---------- mode (owner vs clanmate edition) ----------
// forLeaders: what main only answers a leader, asked once it is known that this copy is one (and again when it becomes one)
let edition = null; const LEADERS = [], isLeader = () => edition === 'owner', forLeaders = (fn) => { LEADERS.push(fn); if (isLeader()) fn(); };
function setMode(m) { const was = edition; edition = m === 'friend' ? 'friend' : 'owner'; document.body.classList.toggle('friend', edition === 'friend'); if (isLeader() && was !== edition) for (const fn of LEADERS) fn(); }
R.mode = setMode;
R.wardrobe = (w) => { HATS = w.hats; renderLocked(w.locked); renderWear(); };
function renderLocked(list) {
  if (!$('#locked')) return;
  $('#locked').innerHTML = (list || []).length ? list.map(l => `<div class="irow"><img class="ico" src="../assets/wear/hats-${l.id}.png" style="filter:grayscale(1) brightness(.6)"><div class="grow"><b>${esc(l.label)}</b> 🔒<small>${esc(l.how)}</small></div></div>`).join('') : '<p>🎉 You\'ve unlocked every milestone hat!</p>';
}

// ---------- ironman ----------
R.iron = (v) => {
  data.iron = v;
  if (!v?.timers) return; // Today's part is in today.js
  const goals = v.clog || [];
  window.Fe?.hunt();
};
setInterval(() => { if (data.iron && $('#tab-iron').classList.contains('on')) R.iron(data.iron); }, 30e3);
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-tstart],[data-tstop],[data-cloggot]'); if (!t) return;
  if (t.dataset.tstart) R.iron(await api.invoke('iron', { timer: t.dataset.tstart, variant: $(`[data-tvar="${t.dataset.tstart}"]`)?.value }));
  if (t.dataset.tstop) { R.iron(await api.invoke('iron', { timer: t.dataset.tstop, stop: true })); if (document.activeElement === document.body) $(`#timers [data-tstart="${CSS.escape(t.dataset.tstop)}"]`)?.focus({ preventScroll: true }); }
  if (t.dataset.cloggot) working(t, async () => { const v = await api.invoke('iron', { clog: { got: +t.dataset.cloggot } }).catch(() => null); if (v) R.iron(v); else toast("Couldn't save that."); });
});
document.addEventListener('change', async (e) => { if (e.target.dataset.chore) R.iron(await api.invoke('iron', { chore: e.target.dataset.chore, kind: e.target.dataset.kind, done: e.target.checked })); });
api.invoke('iron', {}).then(R.iron);



// ---------- account: Home card + Ironman tab ----------
const num = (n) => n == null ? '?' : Math.round(n).toLocaleString();
const short = (n) => n == null ? '?' : n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : Math.round(n).toLocaleString();
const hrs = (h) => h == null ? '?' : `${Math.round(h).toLocaleString()} h`;
const ICONS = '../assets/clan/';
R.account = (v) => {
  data.account = v; window.Today?.fe(v);
  if (v.ready) { $('#nav-iron').textContent = v.rsn; $('#ir-rsn').value = v.rsn; $('#ir-type').value = v.type; }
  window.Fe?.render(); // the page itself is fe.js
};
function renderGoalForm() {
  delete $('#ir-addgoal').dataset.begun; $('#ir-addgoal').innerHTML = `<select class="bu-field" id="g-kind" aria-label="What kind of goal"><option value="skill">Skill level</option><option value="boss">Boss kills</option><option value="clog">Collection log slots</option><option value="total">Total level</option><option value="quest">Quest</option><option value="diary">Diary tier</option><option value="custom">Anything else</option></select>
    <span id="g-fields"></span><input class="bu-field" id="g-label" placeholder="Note (optional)" aria-label="Note (optional)"><button type="button" class="bu-btn2" id="g-add">Add goal</button>`; $('#ir-goal-note').textContent = '';
  const fields = () => {
    const k = $('#g-kind').value, a = data.account || {};
    const opts = (list) => list.map(([val, l]) => `<option value="${esc(val)}">${esc(l)}</option>`).join('');
    $('#g-fields').innerHTML = k === 'skill' ? `<select class="bu-field" id="g-key" aria-label="Skill">${opts((a.skills || []).filter(s => s.level < 99).map(s => [s.skill, `${s.name} (${s.level})`]))}</select><input class="bu-field" id="g-target" placeholder="Level" aria-label="Level" value="99">`
      : k === 'boss' ? `<input class="bu-field" id="g-key" list="g-bosses" placeholder="Boss, such as Zulrah" aria-label="Boss"><datalist id="g-bosses">${(a.bosses || []).map(b => `<option value="${esc(b.name)}">`).join('')}</datalist><input class="bu-field" id="g-target" placeholder="Kills" aria-label="Kills" value="${(a.bosses?.[0]?.kills || 0) + 100}">`
      : k === 'clog' ? `<input class="bu-field" id="g-target" placeholder="Slots" aria-label="Slots" value="${(a.clog?.count || 0) + 50}">`
      : k === 'total' ? `<input class="bu-field" id="g-target" placeholder="Total" aria-label="Total level" value="${Math.min(a.maxTotal || 2376, (a.total || 0) + 50)}">`
      : k === 'quest' ? `<select class="bu-field" id="g-key" aria-label="Quest">${opts([...(a.quests?.started || []), ...(a.quests?.notStarted || [])].map(n => [n, n]))}</select>`
      : k === 'diary' ? `<select class="bu-field" id="g-key" aria-label="Diary tier">${opts((a.diaries || []).flatMap(d => d.tiers.filter(t => !t.done).map(t => [`${d.area}|${t.tier}`, `${d.area} ${t.tier}`])))}</select>`
      : `<input class="bu-field" id="g-key" placeholder="Such as Fire cape, or 1k Tempoross" aria-label="What you are going for">`;
  };
  $('#g-kind').addEventListener('change', fields); fields();
  $('#g-add').addEventListener('click', async () => {
    const kind = $('#g-kind').value; let key = $('#g-key')?.value || '';
    if (kind === 'boss') { const b = (data.account?.bosses || []).find(x => AccountRows.bossKey(x.name) === AccountRows.bossKey(key)); key = b ? b.boss : key.toLowerCase().replace(/[^a-z0-9]+/g, '_'); }
    if (kind === 'custom') { if (!key.trim()) { $('#ir-goal-note').textContent = 'Type what you are going for.'; return; } }
    if (['skill', 'quest', 'diary', 'boss'].includes(kind) && !key) { $('#ir-goal-note').textContent = 'Pick something first.'; return; }
    const label = kind === 'custom' ? key : $('#g-label').value;
    await working($('#g-add'), async () => {
      const v = await api.invoke('account', { goals: { add: { kind, key, target: $('#g-target')?.value, label } } }).catch(() => null); if (!v) { $('#ir-goal-note').textContent = "Couldn't save that. Your words are still there."; return; }
      R.account(v); $('#ir-goal-note').textContent = 'Added.'; $('#g-label').value = ''; delete $('#ir-addgoal').dataset.begun;
    });
  });
}
function showIronSub(s) {
  if (s === 'goals') { s = 'overview'; setTimeout(() => $('#goalcard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); }
  document.querySelectorAll('#iron-nav>button').forEach(x => x.setAttribute('aria-current', x.dataset.isub === s));
  const lost = document.activeElement?.closest?.('.isub'); document.querySelectorAll('.isub').forEach(x => x.classList.toggle('on', x.id === `isub-${s}`));
  if (lost && !lost.classList.contains('on')) $('#iron-nav>[aria-current=true]')?.focus({ preventScroll: true }); // what was pressed is on the tab that closed
  window.Fe?.render();
}
document.querySelectorAll('#iron-nav>button').forEach(b => b.addEventListener('click', () => showIronSub(b.dataset.isub)));
$('#q-iron').addEventListener('click', (e) => { if (e.target.closest('button,a,input')) return; showTab('iron'); showIronSub('overview'); });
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
  if (arg) working(t, async () => { const v = await api.invoke('account', { goals: arg }).catch(() => null); if (!v) return toast("Couldn't save that."); R.account(v); if (arg.add) toast('Goal added.'); if (document.activeElement === document.body) $('#ir-gedit')?.focus({ preventScroll: true }); });
});
document.addEventListener('change', async (e) => {
  if (e.target.dataset.gtarget) R.account(await api.invoke('account', { goals: { update: { id: e.target.dataset.gtarget, target: e.target.value } } }));
  if (e.target.dataset.grate) R.account(await api.invoke('account', { goals: { update: { id: e.target.dataset.grate, rate: e.target.value.trim() } } }));
});
api.invoke('account', {}).then(R.account);

// ---------- 3D character on the Home card ----------
setTimeout(() => window.TodayAvatar?.remount?.()); // 0.12.0: your character, or your own .glb, or the old model

// ---------- U1 shell: sidebar shortcuts ----------
$('#brand').addEventListener('click', () => showTab('home'));
$('#nav-bell').addEventListener('click', () => showTab('recap'));
// A menu over the page, at a place in the window. rows: [words, what it does, a line under them]; null draws a rule. Arrow keys walk it.
function floatMenu(rows, x, y) {
  closeMore(); const m = document.createElement('div'), back = document.activeElement; m.className = 'bu-menu floatmenu'; m.setAttribute('role', 'menu');
  m.fill = (list) => { const n = [...m.children].indexOf(document.activeElement); m.replaceChildren(...list.map((r) => {
    if (!r) return document.createElement('hr'); const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = r[0]; if (r[2]) b.append(Object.assign(document.createElement('small'), { textContent: r[2] }));
    b.addEventListener('click', (e) => { e.stopPropagation(); if (r[1]) { closeMore(); r[1](); } }); return b; })); if (n >= 0) m.children[Math.min(n, m.children.length - 1)].focus(); };
  m.addEventListener('keydown', (e) => {
    const all = [...m.querySelectorAll('button')], i = all.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); all.at((i + (e.key === 'ArrowDown' ? 1 : -1)) % all.length).focus(); }
    if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); closeMore(); back?.focus(); }
  });
  m.fill(rows); document.body.append(m); m.style.left = `${Math.max(8, Math.min(x, innerWidth - m.offsetWidth - 8))}px`; m.style.top = `${Math.max(8, Math.min(y, innerHeight - m.offsetHeight - 8))}px`;
  m.querySelector('button')?.focus(); return m;
}
function closeMore() { document.querySelectorAll('.floatmenu').forEach(m => m.remove()); }
document.addEventListener('click', (e) => { if (!e.target.closest('.floatmenu')) closeMore(); });


// ---------- U2: Today's "Needs you" list ----------
// Built in the main process (core/needs.js) so the PC and the phone show the same list and share snoozes.
const SNOOZE_KEY = 'needs.snooze';
try { const old = JSON.parse(localStorage.getItem(SNOOZE_KEY) || 'null'); if (old) api.invoke('needs', { adopt: old }).then(() => { try { localStorage.removeItem(SNOOZE_KEY); } catch {} renderNeeds(); }); } catch {}
const needBtn = (a, cls) => {
  const attr = a.kind === 'restartAll' ? `data-restartall="${esc(a.ids.join(','))}"` : a.kind === 'restart' ? `data-restart="${esc(a.id)}"` : a.kind === 'approve' ? `data-approve="${esc(a.id)}"`
    : a.kind === 'decline' ? `data-decline="${esc(a.id)}"` : a.kind === 'act' ? `data-act="${esc(a.id)}"` : a.kind === 'go' ? `data-needgo="${esc(a.tab)}|${esc(a.sub || '')}"` : a.kind === 'research' ? `data-research="${esc(a.app)}:${esc(a.id)}"` : '';
  return `<button type="button" class="${cls}" ${attr}>${esc(a.label)}</button>`;
};
let needsSeq = 0, needsNow = null;
async function renderNeeds() {
  const seq = ++needsSeq, r = await api.invoke('needs').catch(() => null); if (!r || seq !== needsSeq) return;
  newNeeds(r);
}
function newNeeds(r) { needsNow = r; window.onNeeds?.(r.items.map(i => ({ ...i, sub: needSub(i) }))); paintNeeds(); }
const needSub = (i) => `${i.sub || ''}${i.since ? `${/[.!?]$/.test(i.sub || '') ? ' Since' : ', since'} ${ago(i.since)}` : ''}`;
// The first row's main button is the filled one: quiet ones first, the main one last.
function paintNeeds() {
  const r = needsNow || { items: [], asleep: [] }, art = { timers: 'need-herb', promo: 'need-rank' };
  const mark = (i) => (art[i.kind] ? `<img class="px" src="../assets/today/${art[i.kind]}.png" alt="">` : `<span class="bu-state" data-s="${['bad', 'warn', 'run', 'run'][i.sev] || 'ok'}"></span>`);
  const row = (i, acts, words = needSub(i)) => `<div class="bu-row" data-id="${esc(i.key)}">${mark(i)}<div title="${esc(`${i.title}. ${words}`)}"><b>${esc(i.title)}</b> <small>${esc(words)}</small></div><div class="bu-acts">${acts}</div></div>`;
  let first = true; const main = () => (first ? (first = false, 'bu-btn') : 'bu-btn2');
  const later = (m) => (m >= 1440 ? 'Tomorrow' : m >= 60 ? `Snooze ${Math.round(m / 60)} h` : `Snooze ${m} min`);
  const rows = [];
  for (const i of r.items) {
    const acts = i.actions || [], top = acts.find(a => !a.ghost) || acts[0];
    rows.push(row(i, `${i.snooze ? `<button type="button" class="bu-btn3" data-snooze="${i.snooze}" title="Put it off for a while">${later(i.snooze)}</button>` : ''}${acts.filter(a => a !== top).map(a => needBtn(a, 'bu-btn3')).join('')}${top ? needBtn(top, main()) : ''}`));
  }
  const asleep = r.asleep || [], n = rows.length, cnt = $('#nav-count'), head = $('#snoozed');
  repaint($('#needs'), rows.join('')); $('#needs').hidden = !n;
  repaint($('#asleep'), asleep.map(i => row(i, '<button type="button" class="bu-btn2" data-wake>Wake</button>', `${needSub(i)}${/[.!?]$/.test(needSub(i)) ? '' : '.'} ${TodayWords.asleep(i.until)}`)).join(''));
  head.hidden = !asleep.length; head.textContent = `${asleep.length} snoozed`; if (!asleep.length) head.setAttribute('aria-expanded', 'false');
  cnt.textContent = n; cnt.classList.toggle('hidden', !n);
  const words = TodayWords.count(n) || r.say || ''; if (needsNow && $('#today-line').textContent !== words) $('#today-line').textContent = words;
}
// after a row went, the focus stands on the one that took its place
async function putOff(t, arg) {
  const row = t.closest('.bu-row'), box = row.parentElement, at = [...box.children].indexOf(row), r = await api.invoke('needs', { ...arg, ...(arg.snooze ? { snooze: row.dataset.id } : { wake: row.dataset.id }) }).catch(() => null); if (!r) return toast(`Couldn't ${arg.snooze ? 'snooze' : 'wake'} that.`);
  needsSeq++; newNeeds(r);
  if (document.activeElement === document.body) (box.children[Math.min(at, box.children.length - 1)]?.querySelector('button') || ($('#snoozed').hidden ? $('#arrange') : $('#snoozed'))).focus({ preventScroll: true });
}
$('#snoozed').addEventListener('click', (e) => BurrowUI.fold(e.currentTarget));
api.onData((topic) => { if (['services', 'problems', 'media', 'iron', 'wom', 'hub', 'needs', 'intake'].includes(topic)) renderNeeds(); });
const _mode = R.mode; R.mode = (m) => { _mode(m); renderNeeds(); };
setInterval(renderNeeds, 60e3); renderNeeds();
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-needgo],[data-snooze],[data-wake],[data-restartall]'); if (!t) return;
  if (t.dataset.needgo && POPOVER) { const [tab] = t.dataset.needgo.split('|'); api.invoke('popover', `tab:${tab}`); return; }
  if (t.dataset.needgo) { const [tab, sub] = t.dataset.needgo.split('|'); showTab(tab); if (tab === 'clan') window.showClanSub?.(sub); if (tab === 'iron') showIronSub(sub); if (tab === 'home') window.Today.openTimers(); }
  if (t.dataset.snooze) putOff(t, { snooze: true, mins: +t.dataset.snooze });
  if (t.dataset.wake != null) putOff(t, { wake: true });
  if (t.dataset.restartall) {
    const ids = t.dataset.restartall.split(','); let ok = 0;
    await working(t, async () => { for (const [i, id] of ids.entries()) { t.textContent = `Restarting ${i + 1} of ${ids.length}…`; const r = await api.invoke('restart', id).catch(() => ({})); if (r.ok) ok++; } toast(ok === ids.length ? 'All restarted.' : `${ok} of ${ids.length} restarted.`); }, 'Restarting…');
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
    html += `<div class="fitem"><span class="${f.level === 'warn' || f.level === 'cheer' ? `bu-state" data-s="${f.level === 'warn' ? 'bad' : 'ok'}` : ''}"><b>${esc(f.title)}</b></span><small>${new Date(f.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small>${f.message ? `<p>${esc(f.message)}</p>` : ''}</div>`;
  }
  $('#feed').innerHTML = html || '<p class="bu-quiet">Nothing yet. Burrow Buddy will jot things down as they happen.</p>';
  const unseen = (data.feed || []).filter(f => f.t > feedSeen()).length, b = $('#bell-count');
  b.textContent = unseen > 99 ? '99+' : unseen; b.classList.toggle('hidden', !unseen);
  const bell = $('#nav-bell'); bell.title = unseen ? `Activity, ${b.textContent} new` : 'Activity'; bell.setAttribute('aria-label', bell.title);
}
// A <dialog> over the page. Esc and a press beside it close it, and no key pressed in it reaches the page under it.
function overPage(d) {
  d.addEventListener('keydown', (e) => e.stopPropagation());
  d.addEventListener('mousedown', (e) => { const r = d.getBoundingClientRect(); if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) { e.preventDefault(); d.close(); } });
  return d;
}
function openDrawer() { const d = $('#drawer'); if (!d.open) d.showModal(); try { localStorage.setItem(SEEN_KEY, String(Date.now())); } catch {} paintFeed(); }
function closeDrawer() { $('#drawer').close(); }
overPage($('#drawer'));
$('#nav-bell').replaceWith($('#nav-bell').cloneNode(true)); // drop the U1 "go to Activity tab" handler
$('#nav-bell').addEventListener('click', openDrawer);
$('#dr-close').addEventListener('click', closeDrawer);
$('#dr-recap').addEventListener('click', () => { closeDrawer(); showTab('recap'); });
$('#dr-filter').addEventListener('click', (e) => { const c = e.target.closest('[data-ff]'); if (!c) return; feedFilter = c.dataset.ff; $('#dr-filter').querySelectorAll('[data-ff]').forEach(x => x.setAttribute('aria-current', x === c)); paintFeed(); });


// ---------- U3: one confirm sheet for anything that leaves Homebase ----------
// safe: it turns something off or deletes, so the cursor waits on Cancel. With a field it gives back the words typed (null on Cancel).
function confirmSheet({ where, title, body, note, button, disabled, field, safe }) {
  return new Promise((resolve) => {
    const d = overPage(document.createElement('dialog')); let yes = false; d.className = 'bu-pop ask'; d.setAttribute('aria-label', title);
    d.innerHTML = `${where ? `<p class="bu-quiet">${esc(where)}</p>` : ''}<h2 class="bu-title">${esc(title)}</h2>
      <div class="sheet-body">${body || ''}${field ? `<label class="sheet-field">${esc(field.label)}<textarea class="bu-field" rows="2" maxlength="${field.max || 300}" placeholder="${esc(field.placeholder || '')}">${esc(field.value || '')}</textarea></label>` : ''}</div>${note ? `<p class="bu-quiet">${esc(note)}</p>` : ''}
      <div class="bu-acts"><button type="button" class="bu-btn3" data-sh="0">Cancel</button><button type="button" class="bu-btn" data-sh="1" ${disabled ? 'disabled' : ''}>${esc(button || 'Confirm')}</button></div>`;
    d.addEventListener('keydown', (e) => { if (e.repeat && e.key === 'Enter') e.preventDefault(); }); // the key that opened it, still held down
    d.addEventListener('click', (e) => { const b = e.target.closest('[data-sh]'); if (b) { yes = b.dataset.sh === '1'; d.close(); } });
    d.addEventListener('close', () => { const typed = d.querySelector('.sheet-field textarea')?.value; d.remove(); resolve(field ? (yes ? (typed || '').trim() : null) : yes); });
    document.body.append(d); d.showModal(); d.querySelector(`[data-sh="${safe || disabled ? 0 : 1}"]`).focus();
  });
}
window.confirmSheet = confirmSheet;
// The question before something that cannot be undone: the question itself on top, the rest of the words under it.
function sure(words, button) { const [q, ...rest] = words.split(/(?<=\?)\s+/); return confirmSheet({ title: q, body: rest.length ? `<p>${esc(rest.join(' '))}</p>` : '', button, safe: true }); }
// What a field or button is, so the one that takes its place in a redraw can be found.
const markOf = (e) => e.id || Object.entries(e.closest('[data-id],[data-i],[data-acct]')?.dataset || {}).filter(([k]) => ['id', 'i', 'acct'].includes(k)).concat(Object.entries(e.dataset).filter(([k]) => k !== 'gf' && k !== 'v')).join();
// A pressed button stays where the keyboard is while its request runs; a second press does nothing, also after a redraw.
const RUNNING = new Map(); // markOf(button) → { words, was }
const BUSY = new WeakSet(); // a button that was drawn as done or not possible keeps its aria-disabled
function busy(b, r) { if (b.getAttribute('aria-disabled') === 'true') return; BUSY.add(b); r.was = b.textContent; b.setAttribute('aria-disabled', 'true'); if (r.words) b.textContent = r.words; }
async function working(b, run, words) {
  const mark = markOf(b) || b; if (b.getAttribute('aria-disabled') === 'true' || RUNNING.has(mark)) return;
  const r = { words }; RUNNING.set(mark, r); busy(b, r);
  try { return await run(); } finally {
    RUNNING.delete(mark);
    for (const x of new Set([b, ...document.querySelectorAll('button[aria-disabled=true]')])) if (BUSY.has(x) && (x === b || markOf(x) === mark)) { BUSY.delete(x); x.removeAttribute('aria-disabled'); if (words) x.textContent = r.was; }
  }
}
// The same words set again count as a change since Electron 45's Chromium, and a screen reader would read them out loud again.
const setText = (e, words) => { if (e.textContent !== String(words)) e.textContent = words; };
// Draws a box anew and puts back what was typed there but not saved, and the cursor. Kept in memory only. SAVES: boxes that save as you leave them.
// While you type in it, or the mouse is down on it, the box is left alone: a field taken away saves half a value, a button taken away loses its press.
// The newest drawing waits in LATER until you leave the field.
const SAVES = '[data-gtarget],[data-grate],[data-f],[data-c],[data-af],[data-mins],[data-admin],[data-cfg],[data-restartcfg]';
const TYPED = 'input:not([type=checkbox],[type=radio],[type=color],[type=range]),textarea', LATER = new Map();
let typing = null, held = null, sent = null; // the field a key was pressed in, what the mouse is down on, the field that saved last
const inUse = (box) => { const at = document.activeElement; return box.contains(held) || (box.contains(at) && at.matches(TYPED) && (at === typing || at.value !== at.defaultValue || /^(number|time)$/.test(at.type))); }; // a number or time box cannot get its cursor back
function repaint(box, html, left) {
  if (!left && box.contains(sent)) sent = null; // this drawing knows what was sent
  if (inUse(box)) { LATER.set(box, html); return; }
  LATER.delete(box);
  const at = document.activeElement, was = box.contains(at) ? markOf(at) : '', caret = was && /^(text|search|password|tel|url)$/.test(at.type) ? [at.selectionStart, at.selectionEnd] : null, typed = new Map();
  for (const i of box.querySelectorAll(TYPED)) if (markOf(i) && i.value !== i.defaultValue && (i === left || !i.matches(SAVES))) typed.set(markOf(i), i.value);
  box.innerHTML = html;
  for (const i of box.querySelectorAll(TYPED)) if (typed.has(markOf(i))) i.value = typed.get(markOf(i));
  for (const b of box.querySelectorAll('button')) { const r = RUNNING.get(markOf(b)); if (r) busy(b, r); }
  const now = was && [...box.querySelectorAll('input,select,textarea,button,[tabindex]')].find((e) => markOf(e) === was); if (!now) return;
  now.focus({ preventScroll: true }); if (caret) now.setSelectionRange(...caret);
}
// after the leaving is done and the focus is on its new place. What was just sent stays in its field until the answer draws it
const release = () => { held = null; for (const [box, html] of [...LATER]) repaint(box, html, sent); }, catchUp = () => setTimeout(release);
// A button's press is over once its click was handled. Not left to the timer: since Electron 45 the app's answer can be here first
window.addEventListener('click', (e) => { if (held && e.target.closest?.('button[type=button]')) release(); });
document.addEventListener('keydown', (e) => { if (e.target.matches?.(TYPED)) typing = e.target; }, true);
document.addEventListener('change', (e) => { sent = e.target; }, true);
document.addEventListener('focusout', () => { if (!held) catchUp(); });
document.addEventListener('pointerdown', (e) => { held = e.target; }, true);
for (const up of ['pointerup', 'pointercancel']) document.addEventListener(up, catchUp, true);
// The window goes (its close button, the app quitting) with the cursor still in a box that saves when it is left: it is left now. An empty or
// impossible number, time or address is not saved. A box with a button of its own is not in SAVES. Nothing here can hold the closing up.
window.addEventListener('beforeunload', () => {
  const at = document.activeElement; if (!at?.matches(TYPED) || !at.matches(SAVES) || (at !== typing && at.value === at.defaultValue)) return;
  if (at.validity.valid && (at.value || !/^(number|time)$/.test(at.type))) at.dispatchEvent(new Event('change', { bubbles: true }));
});


const REASONS = new Map(); // a reason that did not get through is there when Decline is pressed again
// Decline a Jellyseerr request, with an optional reason that comes back as a note to send the friend.
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-decline]'); if (!t) return;
  const r = (data.media?.pending || []).find(x => String(x.id) === t.dataset.decline) || { title: 'this request', who: 'someone' };
  const reason = await confirmSheet({ where: 'Jellyseerr', title: `Decline ${r.title}?`, body: `<p>${esc(r.who)} asked for it${r.at ? ` ${ago(r.at)}` : ''}. Jellyseerr will mark it declined and tell them.</p>`,
    field: { label: 'Reason (optional, only you and your note see it)', placeholder: 'e.g. Already on Netflix, or too big for the drive', value: REASONS.get(t.dataset.decline) }, note: 'Jellyseerr has no reason field, so Burrow Buddy gives you a note to send them.', button: 'Decline' });
  if (reason === null) return;
  const res = await working(t, () => api.invoke('decline', { id: t.dataset.decline, reason }).catch((e) => ({ msg: `Couldn't decline it: ${e.message}` })), 'Declining…'); if (!res) return;
  if (!res.ok) { REASONS.set(t.dataset.decline, reason); toast(res.msg || "Couldn't decline it."); return; }
  ANSWERED.set(t.dataset.decline, 'Declined'); t.textContent = 'Declined'; t.setAttribute('aria-disabled', 'true');
  if (res.note) { api.invoke('copy', res.note); toast('Declined. A note for them is copied, paste it wherever you chat.'); }
});

// ---------- D/E: Moments, sessions, TempleOSRS ----------
const thumbs = new Map();
// what a moment is about, as a picture: its skill, or its kind
const MPIC = { clog: 'clan/icons/clog', pet: 'fe/beaver', ca: 'fe/combatAchievementsIcon', quest: 'clan/icons/compass', boss: 'clan/icons/slayer-master', clue: 'fe/clueScrollMaster', achievement: 'clan/icons/wom' }, MFROM = { temple: 'TempleOSRS', wom: 'Wise Old Man' };
function paintMoments() {
  const list = (data.moments || data.runelite?.moments || []).filter(m => !m.quiet).slice(0, 12), box = $('#ir-moments'); if (!window.Today || !box?.closest('#tab-iron.on .isub.on')) return;
  const skill = (m) => (data.account?.skills || []).find(s => m.title.toLowerCase().startsWith(s.name.toLowerCase() + ' '))?.skill, pic = (m) => { const f = m.kind === 'pet' || m.kind === 'boss' ? MPIC[m.kind] : skill(m) ? `clan/skills/${skill(m)}` : MPIC[m.kind]; return f ? `<img class="px" src="../assets/${f}.png" alt="">` : '<i></i>'; };
  Today.draw(box, list.map(m => `<div class="ir-row" data-id="${esc(m.id)}">${thumbs.get(m.file) ? `<img class="ir-shot" src="${thumbs.get(m.file)}" alt="">` : pic(m)}<span><b title="${esc(m.title)}">${esc(m.title)}</b> <small>${ago(m.at)}${MFROM[m.source] ? `, ${MFROM[m.source]}` : ''}</small></span><button type="button" class="bu-btn3" data-mshare="${esc(m.id)}" aria-label="${m.sharedAt ? 'Shared, share again' : 'Share'}: ${esc(m.title)}">${m.sharedAt ? 'Shared' : 'Share'}</button></div>`).join('') || '<p>Nothing yet. Go get a level!</p>');
  for (const { file: f } of list) if (f && !thumbs.has(f)) { thumbs.set(f, ''); api.invoke('moments', { thumb: f }).catch(() => null).then(u => { if (u) { thumbs.set(f, u); paintMoments(); } else thumbs.delete(f); }); } // one that failed is asked for again at the next drawing
}
R.moments = (list) => { data.moments = list; paintMoments(); };
R.runelite = (v) => {
  data.runelite = v; if (!data.moments) paintMoments();
  const s = v.sessions || {}, last = v.lastSession, el = $('#ir-session'); if (!el) return; el.dataset.s = v.error ? 'warn' : 'run'; el.className = v.error || v.session ? 'bu-state' : '';
  const mm = (m) => m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
  const words = v.error ? v.error : [v.session ? `Playing now, ${mm(Math.round((Date.now() - v.session.start) / 60e3))} so far` : last ? `Last session ${ago(last.end)}: ${mm(last.mins)}${last.xp ? `, +${short(last.xp)} XP` : ''}${last.levels ? `, ${last.levels} level${last.levels > 1 ? 's' : ''}` : ''}` : '',
    s.weekCount ? `This week: ${s.weekCount} session${s.weekCount > 1 ? 's' : ''}, ${mm(s.weekMins)}` : ''].filter(Boolean).join('. '); if (el.textContent !== words) el.textContent = words;
};
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-mshare]'); if (!t) return;
  const m = (data.moments || data.runelite?.moments || []).find(x => x.id === t.dataset.mshare); if (!m) return;
  const img = m.file && thumbs.get(m.file);
  const note = await confirmSheet({ where: 'Discord · #achievements', title: 'Share this moment?', body: `${img ? `<img class="sheet-img" src="${img}" alt="">` : ''}<p><b>${esc(data.account?.rsn || 'Your account')}</b>: ${esc(m.title)}</p>`,
    field: { label: 'Add a line (optional)', placeholder: 'e.g. Finally!!' }, note: m.sharedAt ? `You already shared this ${ago(m.sharedAt)}.` : 'Posts once, as Burrow Buddy, with the screenshot.', button: 'Post to #achievements' });
  if (note === null) return;
  await working(t, async () => { const r = await api.invoke('moments', { share: m.id, note }).catch(() => null); toast(r?.msg || (r?.ok ? 'Posted.' : "Couldn't post it. Try again later.")); });
});
R.temple = (v) => { data.temple = v; };
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-clogadd]'); if (!t || t.getAttribute('aria-disabled') === 'true') return;
  if ((data.iron?.clog || []).length >= 12) { toast('Hunting for is full (12 items). Tick or remove one first.'); return; }
  working(t, async () => { const v = await api.invoke('iron', { clog: { add: t.dataset.clogadd } }).catch(() => null); if (!v) return toast("Couldn't save that."); R.iron(v); toast('Added to Hunting for.'); });
});
$('#tp-refresh').addEventListener('click', (e) => working(e.currentTarget, async () => { const v = await api.invoke('temple', { refresh: true }).catch(() => null); if (v) R.temple(v); else toast('TempleOSRS could not be read. What you see stays as it was.'); }, 'Reading…'));
api.invoke('runelite').then(R.runelite); api.invoke('moments', {}).then(R.moments); api.invoke('temple').then(R.temple);

// ---------- Self-update ----------
R.update = (u) => {
  data.update = u; const box = $('#upd'); if (!box || !u) return;
  const L = u.latest, avail = u.state === 'available' || (u.state === 'error' && L && L.version !== u.current && L.asset);
  box.classList.toggle('upd-ready', !!avail);
  const state = { available: `Version ${L?.version} is ready`, uptodate: 'Up to date', downloading: 'Downloading', installing: 'Installing', checking: 'Checking' }[u.state] || 'Updates';
  box.innerHTML = `${setUI.opt(state, avail ? `Found on GitHub${u.checkedAt ? ` ${ago(u.checkedAt)}` : ''}. Burrow Buddy restarts once to install it. You have ${u.current || '?'}.` : `You have ${u.current || '?'}${u.checkedAt ? `, checked ${ago(u.checkedAt)}` : ''}`, avail ? '<button type="button" class="bu-btn2" id="upd-install">Install and restart</button>' : '', 'div')}
    ${u.msg ? `<p>${u.state === 'error' ? setUI.mark(false, u.msg) : esc(u.msg)}</p>` : ''}
    ${u.progress != null && u.state === 'downloading' ? `<div class="bu-meter"><i style="width:${+u.progress || 0}%"></i></div>` : ''}
    ${L && (u.state === 'available' || u.state === 'downloading') && L.notes ? `<details open><summary>What's new in ${esc(L.version)}</summary><div class="upd-notes">${esc(L.notes.replace(/\bSHA-?256:?\s*[a-f0-9]{64}/ig, '').trim()).replace(/\n/g, '<br>')}</div></details>` : ''}`;
  const go = $('#upd-go'), busy = ['checking', 'downloading', 'installing'].includes(u.state);
  go.setAttribute('aria-disabled', busy); go.className = avail && !busy ? 'bu-btn' : 'bu-btn2';
  go.textContent = u.state === 'checking' ? 'Checking…' : u.state === 'downloading' ? `Downloading ${u.progress ?? 0}%` : u.state === 'installing' ? 'Installing…' : avail ? `Install ${L.version}` : 'Check for updates';
  foldStat('updates', avail ? `${L.version} is ready` : { uptodate: 'Up to date', error: 'Couldn\'t check', nokey: 'Needs a token', downloading: 'Downloading…', installing: 'Installing…' }[u.state] || (u.state === 'checking' ? 'Checking…' : u.current), u.state === 'uptodate' ? 'ok' : u.state === 'error' && !avail ? 'bad' : '');
  const n = $('#nav-set-dot'); if (n) n.classList.toggle('hidden', u.state !== 'available');
};
document.addEventListener('click', async (e) => {
  const go = e.target.closest('#upd-go');
  if (go && !go.classList.contains('bu-btn')) {
    if (go.getAttribute('aria-disabled') === 'true') return;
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
  document.querySelectorAll('.setmenu button').forEach(b => b.setAttribute('aria-current', b === btn));
  document.querySelectorAll('.setsec').forEach(x => x.classList.toggle('on', x.id === `set-${k}`));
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
  const box = (t, attrs) => setUI.fld(t, `<input class="bu-field" ${attrs}>`);
  const field = kind === 'auto' ? '' : kind === 'secret' ? box(addr.length > 1 ? 'Password' : 'Key', `type="password" data-connsecret="${id}" autocomplete="off"`) : box(name, `data-conncfg="${kind.slice(4)}"`);
  return `<div class="bu-row conn" data-conn="${id}"><span class="bu-state"></span><div><b>${esc(name)}</b><small class="conn-st"></small></div>
    <div class="bu-acts"><button type="button" class="bu-btn3" data-conntest="${id}">Test</button><button type="button" class="bu-btn2" data-connedit aria-expanded="false" aria-controls="conn-${id}"></button></div>
    <div class="conn-more" id="conn-${id}" hidden>${addr.map(([k, t]) => box(t, `data-cfg="${k}"`)).join('')}${field}<p class="bu-quiet">${esc(help)}</p><button type="button" class="bu-btn2 hidden" data-connsave="${id}">Save and test</button></div></div>`;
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
      row.firstElementChild.dataset.s = st.cls === 'idle' ? 'off' : st.cls; row.querySelector('.conn-st').textContent = st.text;
      const b = row.querySelector('[data-connedit]'), words = kind === 'auto' ? 'How it works' : st.text !== 'Not set up' ? 'Change' : kind === 'secret' ? 'Paste a key' : 'Set it up'; if (b.textContent !== words) b.textContent = words;
      row.querySelectorAll('input').forEach(i => {
        if (i.dataset.connsecret) i.placeholder = (data.cfgSecrets || []).includes(id) ? 'Saved. Type to replace, or CLEAR to remove' : 'Paste it here';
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
  const t = e.target.closest('[data-conntest],[data-connsave],[data-connedit],#conn-all'); if (!t) return;
  if (t.dataset.connedit != null) return openConn(t.closest('.conn'), t.getAttribute('aria-expanded') !== 'true');
  if (t.id === 'conn-all') return working(t, async () => { connStat = { ...connStat, ...await api.invoke('connTestAll') }; paintConns(); }, 'Testing…');
  if (t.dataset.conntest) return working(t, () => testConn(t.dataset.conntest));
  return working(t, async () => {
  const id = t.dataset.connsave, row = t.closest('.conn'), sec = row.querySelector('[data-connsecret]'), c = row.querySelector('[data-conncfg]');
  if (sec) { const v = sec.value.trim(); if (!v) return; const r = await api.invoke('saveSecrets', { [id]: v === 'CLEAR' ? null : v }); data.cfgSecrets = r.secretsSet; sec.value = ''; t.classList.add('hidden'); if (v === 'CLEAR') { delete connStat[id]; paintConns(); return; } }
  if (c) { await api.invoke('saveConfig', cfgPatch(c.dataset.conncfg, c.value.trim())); cfg = (await api.invoke('config')).config; t.classList.add('hidden'); }
  await testConn(id);
  });
});
function openConn(row, on = true) { row.querySelector('.conn-more').hidden = !on; row.querySelector('[data-connedit]').setAttribute('aria-expanded', on); if (on) row.querySelector('.conn-more input')?.focus({ preventScroll: true }); }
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
  [['overview', 'Overview'], ['ranks', 'Ranks'], ['events', 'Events'], ['members', 'Members'], ...(owner ? [['server', 'Server']] : [])].forEach(([k, l]) => go(l, 'Clan', () => { showTab('clan'); showClanSub(k); }, k === 'events' ? 'botw sotw bingo' : k === 'server' ? 'rules bots carl mod automod channels' : k === 'ranks' ? 'promotion discord' : ''));
  [['overview', 'Overview'], ['goals', 'Goals'], ['skills', 'Skills'], ['bosses', 'Bosses'], ['clog', 'Collection log'], ['progress', 'Progress']].forEach(([k, l]) => go(l, $('#nav-iron').textContent, () => { showTab('iron'); showIronSub(k); }, k === 'progress' ? 'gains quests diaries' : k === 'goals' ? 'add a goal' : ''));
  [['overview', 'Overview'], ['skills', 'Skills'], ['gear', 'Equipment'], ['outfits', 'Outfits'], ['unlocks', 'Unlocks'], ['clog', 'Collection log'], ['pets', 'Pets'], ['loot', 'Loot'], ['make', 'Make your character'], ['desktop', 'Desktop']].forEach(([k, l]) => go(l, 'Buddy', () => { showTab('buddy'); window.showBuddySub?.(k); }, k === 'loot' ? 'clue casket open' : k === 'gear' ? 'dress wear' : k === 'unlocks' ? 'keys capes holidays mega rares' : k === 'desktop' ? 'mascot size look' : k === 'make' ? 'creator hair' : ''));
  go('Setup again', 'Settings', () => { showTab('settings'); showSet('general'); setTimeout(() => $('#welcome-again')?.click(), 50); }, 'welcome first run');
  document.querySelectorAll('.setmenu button').forEach(b => { if (owner || b.dataset.owner == null) go(b.textContent, 'Settings', () => { showTab('settings'); showSet(b.dataset.set); }, [...document.querySelectorAll(`#set-${b.dataset.set} [data-fold]`)].map(p => `${p.dataset.name} ${p.dataset.about}`).join(' ')); });
  go('Show activity', 'Activity', () => openDrawer(), 'feed bell notifications');
  go('Weekly recap', 'Activity', () => showTab('recap'));
  window.BBSidebar.hidden().forEach(([id, label]) => go(label, 'Hidden from the sidebar', () => showTab(id)));
  go('Check everything now', 'Action', () => $('#refresh').click(), 'refresh');
  if (owner) {
    go('Test every connection', 'Action', () => { showTab('settings'); showSet('conn'); $('#conn-all').click(); });
    for (const sv of (data.services || []).filter(x => x.restartable)) go(`Restart ${sv.name}`, sv.state === 'down' ? 'Down now' : 'Action', () => api.invoke('restart', sv.id).then(r => toast(r.ok ? `${sv.name} restarted` : r.msg)));
  }
  const ql = q.trim().toLowerCase();
  let out = !ql ? cmds : cmds.map(c => { const h = `${c.label} ${c.where} ${c.kw}`.toLowerCase(); const i = h.indexOf(ql); const words = ql.split(/\s+/).every(w => h.includes(w)); return { c, score: i === 0 ? 0 : i > 0 ? 1 : words ? 2 : 9 }; }).filter(x => x.score < 9).sort((a, b) => a.score - b.score).map(x => x.c);
  return out.slice(0, 40);
}
const toast = (msg) => BurrowUI.message(String(msg)); window.toast = toast;
// Search or run (Ctrl K): the field in the side bar opens, with a list under it. The arrows move the choice, Enter runs it.
function openPalette() {
  if (POPOVER || $('.pal[open]')) return; $('.pal')?.remove(); // closed a moment ago: its close event is still to come
  const d = overPage(document.createElement('dialog')); let list = [], at = 0; d.className = 'bu-pop pal'; d.setAttribute('aria-label', 'Search or run');
  d.innerHTML = `<input class="bu-field" id="pal-q" placeholder="Search or run" autocomplete="off" role="combobox" aria-label="Search or run" aria-expanded="true" aria-controls="pal-list"><div id="pal-list" role="listbox" aria-label="Pages and actions"></div>`;
  document.body.append(d); const b = $('#nav-search').getBoundingClientRect(); if (b.width) { d.style.left = `${b.left - 7}px`; d.style.top = `${b.top - 7}px`; }
  const q = $('#pal-q'), paint = () => {
    list = paletteCommands(q.value); at = Math.max(0, Math.min(at, list.length - 1)); q.setAttribute('aria-activedescendant', list.length ? `pal-${at}` : '');
    $('#pal-list').innerHTML = list.length ? list.map((c, i) => `<button type="button" role="option" tabindex="-1" id="pal-${i}" aria-selected="${i === at}" data-pal="${i}">${esc(c.label)}<small>${esc(c.where)}</small></button>`).join('') : '<p class="bu-quiet">Nothing by that name.</p>';
    $(`#pal-${at}`)?.scrollIntoView({ block: 'nearest' }); };
  const run = (i) => { const c = list[i]; d.close(); if (c) c.fn(); };
  q.addEventListener('input', () => { at = 0; paint(); });
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { at += e.key === 'ArrowDown' ? 1 : -1; paint(); e.preventDefault(); }
    if (e.key === 'Enter') { e.preventDefault(); run(at); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); d.close(); }
  });
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-pal]'); if (b) run(+b.dataset.pal); }); d.addEventListener('close', () => d.remove());
  d.showModal(); paint(); q.focus();
}
$('#nav-search').addEventListener('click', openPalette);
document.addEventListener('keydown', (e) => {
  if (POPOVER) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!$('dialog[open]')) openPalette(); return; }
  if ((e.ctrlKey || e.metaKey) && /^[1-9]$/.test(e.key)) { e.preventDefault(); const t = window.BBSidebar.order()[e.key - 1]; if (t) showTab(t); }
  if ((e.ctrlKey || e.metaKey) && e.key === ',') { e.preventDefault(); showTab('settings'); }
});

// ---------- 0.10.0: skins ----------
let skinSt = null;
function paintSkin() {
  if (!skinSt || !window.BBSkin) return;
  const S = BBSkin.SKINS, eff = BBSkin.effective(skinSt);
  if (!$('#skg').children.length) $('#skg').innerHTML = Object.entries(S).map(([k, v]) => `<label class="bu-check"><input type="radio" name="skin" value="${k}"><span>${esc(v.name)}</span></label>`).join('');
  $(`#skg [value="${eff}"]`).checked = true;
  const opt = m => Object.entries(S).filter(([, v]) => v.mode === m).map(([k, v]) => `<option value="${k}">${esc(v.name)}</option>`).join('');
  if (!$('#sk-lt').options.length) { $('#sk-lt').innerHTML = opt('light'); $('#sk-dk').innerHTML = opt('dark'); }
  $('#sk-lt').value = skinSt.lt; $('#sk-dk').value = skinSt.dk; $('#sk-follow').checked = skinSt.follow;
  $('#sk-pair').classList.toggle('hidden', !skinSt.follow); foldStat('skin', S[eff].name);
}
R.skin = (st) => { skinSt = st; document.documentElement.dataset.buSkin = BBSkin.drawn(st); paintSkin(); };
const setSkin = (p) => api.invoke('setSkin', p).then(R.skin);
$('#skg').addEventListener('change', e => setSkin({ skin: e.target.value, skinFollow: false }));
$('#sk-follow').addEventListener('change', e => setSkin({ skinFollow: e.target.checked }));
$('#sk-lt').addEventListener('change', e => setSkin({ skinLight: e.target.value }));
$('#sk-dk').addEventListener('change', e => setSkin({ skinDark: e.target.value }));
api.invoke('skin').then(R.skin);
// The buddy on your desktop: Buddy, Desktop. What is on stands in the HTML too: a drawing that was put off (repaint) brings it along.
let mzV = null, mzBusy = 0; const mzWas = new Map();
const mzAgo = (t) => { const m = Math.round((Date.now() - t) / 60e3); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };
const mzDraw = (id, html) => { if (mzWas.get(id) !== html) { mzWas.set(id, html); repaint($(id), html); } };
const mzPick = (id, v) => document.querySelectorAll(`${id} button`).forEach((b) => b.setAttribute('aria-current', b.dataset.v === v));

function paintMascot(v) {
  if (!v || !v.mascot) return; mzV = v; const m = v.mascot, osrs = m.kind === 'osrs', b = v.built, st = [];
  if (v.building) st.push('Building your character, a few seconds.');
  else if (!v.runelite) st.push("RuneLite isn't on this PC, so there's nothing to build from yet.");
  else if (!v.cache) st.push("Couldn't find the game files. Open RuneLite once and log in.");
  else if (osrs && b) st.push(`Built ${mzAgo(b.at)}${b.setup ? ` in your ${b.setup} setup` : ', no gear'}, ${b.anims.length} animations. Body: ${b.body ? 'your own (from Fashionscape)' : 'the default'}; skin and hair colours are the defaults.`);
  else if (osrs) st.push('Your own body, in one of your Inventory Setups.');
  else st.push("Your own character. He trains what Discord says you're training, in his best gear for it; otherwise he wears the look you picked.");
  if (b?.log?.length) st.push(`${b.log.length} part${b.log.length > 1 ? 's' : ''} couldn't be read: ${b.log.slice(0, 2).join('; ')}`);
  setText($('#mz-status'), st.join(' '));
  document.querySelectorAll('#mz-opts .mz-osrs').forEach(x => x.classList.toggle('hidden', !osrs));
  document.querySelectorAll('#mz-opts .mz-char').forEach(x => x.classList.toggle('hidden', osrs));
  const RN = { sit: 'Sit on the ground', cup: 'Tea break', doze: 'Doze off', sleep: 'Sleep', rest: 'Rest', lounge: 'Lounge', deeplounge: 'Deep Lounge', relax: 'Relax', leanback: 'Lean Back' }, rest = m.rest || ['sit'];
  if (osrs) { delete RN.cup; delete RN.doze; } // the tea cup and dozing need your own character
  const check = (attr, k, n, on) => `<label class="bu-check"><input type="checkbox" data-${attr}="${k}"${on ? ' checked' : ''}><span>${esc(n)}</span></label>`;
  mzDraw('#mz-rest', Object.entries(RN).map(([k, n]) => check('mz-rest', k, n, rest.includes(k))).join('')); document.querySelectorAll('[data-mz-rest]').forEach((x) => { x.checked = rest.includes(x.dataset.mzRest); });
  $('#mz-restafter').value = String(m.restAfter || 5); $('#mz-restevery').value = m.restEvery || '10';
  mzDraw('#mz-setup', '<option value="">No gear (just your body)</option>' + v.setups.map(n => `<option${n === m.setup ? ' selected' : ''}>${esc(n)}</option>`).join(''));
  $('#mz-setup').value = v.setups.includes(m.setup) ? m.setup : ''; $('#mz-setup').disabled = !!v.building;
  mzPick('#mz-look', m.look); mzPick('#mz-size', m.size); $('#mz-face').value = m.face; $('#mz-every').value = m.every;
  // an animation he does not have yet cannot be shown: built with the next Rebuild
  const have = new Set(b?.anims || []), play = (k, words, what) => `<button type="button" class="bu-btn3" data-mz-play="${k}" title="${esc(have.has(k) ? what : 'Not built yet')}" aria-label="${esc(what)}"${have.has(k) ? '' : ' aria-disabled="true"'}>${esc(words)}</button>`;
  mzDraw('#mz-extras', v.extras.map(([k, n]) => `<div>${check('mz-extra', k, n, m.extras.includes(k))}${play(k, 'Play', `Play ${n} now`)}</div>`).join('')); document.querySelectorAll('[data-mz-extra]').forEach((x) => { x.checked = m.extras.includes(x.dataset.mzExtra); });
  mzDraw('#mz-moods', v.moods.map(([mood, k, what]) => play(k, mood, `${mood}: ${what}`)).join(''));
}
R.mascot = paintMascot;
// what the page shows goes back to what is saved when a change fails, and an old answer does not undo a newer press
const setMascot = async (p) => { mzBusy++; const r = await api.invoke('setMascot', p).catch(() => null); mzBusy--; if (!r || r.ok === false) toast(r?.msg || 'Could not save that. Try again.'); if (!mzBusy) R.mascot(r?.view || (r?.mascot ? r : mzV)); return r; };
$('#mz-setup').addEventListener('change', e => setMascot({ setup: e.target.value }));
$('#mz-build').addEventListener('click', e => working(e.currentTarget, async () => { if (!mzV?.cache) return toast("Couldn't find the game files. Open RuneLite once and log in."); paintMascot({ ...mzV, building: true }); const r = await api.invoke('buildMascot').catch(() => null); if (!r || r.ok === false) toast(r?.msg || 'Could not build your character. Try again.'); R.mascot(r?.view || { ...mzV, building: false }); }, 'Building…'));
for (const k of ['look', 'size']) $(`#mz-${k}`).addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.getAttribute('aria-current') !== 'true') { mzPick(`#mz-${k}`, b.dataset.v); setMascot({ [k]: b.dataset.v }); } });
$('#mz-face').addEventListener('change', e => setMascot({ face: +e.target.value }));
$('#mz-every').addEventListener('change', e => setMascot({ every: e.target.value }));
$('#mz-rest').addEventListener('change', () => { const r = [...document.querySelectorAll('[data-mz-rest]:checked')].map(x => x.dataset.mzRest); if (!r.length) { toast('Pick at least one.'); paintMascot(mzV); return; } setMascot({ rest: r }); });
$('#mz-restafter').addEventListener('change', e => setMascot({ restAfter: +e.target.value }));
$('#mz-restevery').addEventListener('change', e => setMascot({ restEvery: e.target.value }));
$('#mz-extras').addEventListener('change', () => setMascot({ extras: [...document.querySelectorAll('[data-mz-extra]:checked')].map(x => x.dataset.mzExtra) }));
const mzAsk = (b, channel, arg, bad) => working(b, async () => { const r = await api.invoke(channel, arg).catch(() => ({ ok: false })); if (r?.ok === false) toast(r.msg || bad); });
$('#mascotcard').addEventListener('click', e => { const b = e.target.closest('[data-mz-play]'); if (b) mzAsk(b, 'mascotPlay', b.dataset.mzPlay, 'Could not play it. Try again.'); });
api.invoke('mascot').then(R.mascot).catch(() => {});
// turn, cape emotes, pets, random events, light beam
function paintExtras(x) {
  if (!x) return; $('#mz-turn').checked = !!x.turn; $('#mz-cape').checked = x.capeEmotes !== false; $('#mz-pets').checked = x.petsOn !== false; $('#mz-events').checked = x.events !== false;
  const pets = x.pets || [], b = x.beam || {}; $('#mz-petn').textContent = pets.length ? `${pets.length} from your collection log walk past now and then` : 'None in your collection log yet';
  // one pet hangs out by his side; while it does, the others don't walk past
  $('#mz-hang').checked = !!x.hang; $('#mz-hang').disabled = $('#mz-follower').disabled = !pets.length;
  mzDraw('#mz-follower', pets.map(p => `<option value="${p.id}"${p.id === x.hangPet ? ' selected' : ''}>${esc(p.name)}</option>`).join('') || '<option value="">No pets yet</option>'); if (pets.some((p) => p.id === x.hangPet)) $('#mz-follower').value = x.hangPet;
  $('#mz-hangnote').textContent = x.hang ? "Other pets won't walk past while this is on" : 'One pet stays by his side';
  $('#mz-beam').value = b.mode || 'big'; $('#mz-beam [value=white]').disabled = !b.white; $('#mz-beam [value=purple]').disabled = !b.purple;
  $('#mz-beamnote').textContent = !b.white ? 'White unlocks at your first 99, purple with a rare clue find or a new pet' : !b.purple ? 'Purple unlocks with a rare clue find or a new pet' : '';
}
R.extras = paintExtras; api.invoke('extras').then((x) => R.extras(x)).catch(() => {});
const setEx = (p) => setMascot(p).then(() => api.invoke('extras').then((x) => R.extras(x)).catch(() => {}));
$('#mz-turn').addEventListener('change', e => setEx({ turn: e.target.checked }).then(() => window.TodayAvatar?.remount?.()));
$('#mz-cape').addEventListener('change', e => setEx({ capeEmotes: e.target.checked }));
$('#mz-pets').addEventListener('change', e => setEx({ pets: e.target.checked }));
$('#mz-events').addEventListener('change', e => setEx({ events: e.target.checked }));
$('#mz-follower').addEventListener('change', e => setEx({ follower: +e.target.value, hang: $('#mz-hang').checked || undefined }));
$('#mz-hang').addEventListener('change', e => setEx({ hang: e.target.checked, follower: +$('#mz-follower').value || undefined }));
$('#mz-beam').addEventListener('change', e => setEx({ beam: e.target.value }));
$('#mz-petnow').addEventListener('click', (e) => mzAsk(e.currentTarget, 'extras', { pet: true }, 'Could not walk one past. Try again.'));
$('#mz-visit').addEventListener('click', (e) => mzAsk(e.currentTarget, 'extras', { visitor: true }, 'No visitor right now. He stays away while you play or stream.'));
