// 0.9 additions: first-run setup card, Copy diagnostics and Recent problems (Settings), Slayer task (Today and
// Adventurer), Adventurer in the weekly recap, and stuck downloads (The Burrow). Loads last, after settings.js.
// Uses panel.js globals: $, esc, ago, api, toast, data, cfg, R, connStat, connState, cfgVal, paintConns, confirmSheet.
(() => {
  const wrap = (k, f) => { const o = R[k]; R[k] = (v) => { o?.(v); f(v); }; };
  const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const owner = () => !document.body.classList.contains('friend');

  // ---------- F1. Set up Burrow Buddy ----------
  // Each step points at the rows that already exist on Connections, so there's one place to paste things.
  const set = (id, kind) => connState(id, kind).text !== 'Not set up';
  const STEPS = [
    { id: 'rsn', name: 'Your RSN', rows: ['wom'], done: () => !!cfgVal('owner.rsn'), gives: 'Levels, gains, goal ETAs, collection log and clan ranks.' },
    { id: 'runelite', name: 'RuneLite', rows: ['runelite'], done: () => !!(data.runelite?.profile || cfgVal('paths.runelite')), gives: 'Farm and birdhouse timers, Slayer task, play sessions and screenshot Moments.' },
    { id: 'github', name: 'Updates', rows: ['githubToken'], done: () => set('githubToken', 'secret'), gives: 'Burrow Buddy tells you when a new version is out and installs it when you press Install.' },
    { id: 'burrow', name: 'The Burrow apps', rows: ['jellyfin', 'jellyseerr', 'sonarr', 'radarr'], own: true, done: () => ['jellyfin', 'jellyseerr', 'sonarr', 'radarr'].every(i => set(i, 'secret')), gives: 'Who\'s watching, requests to approve, the download queue and stuck downloads.' },
    { id: 'discord', name: 'Discord bot', rows: ['discord'], own: true, done: () => set('discord', 'secret'), gives: 'Server health, new members and mod notes. Read only.' },
    { id: 'notion', name: 'Notion', rows: ['notion'], own: true, done: () => set('notion', 'secret'), gives: 'Keeps the Discord Hub page and its weekly line up to date.' },
    { id: 'hooks', name: 'Discord webhooks', rows: ['achievementsWebhook', 'pvmWebhook', 'skillingWebhook'], own: true, done: () => ['achievementsWebhook', 'pvmWebhook', 'skillingWebhook'].every(i => set(i, 'secret')), gives: 'Share Moments, and post BOTW, SOTW and winners when you press the button.' },
    { id: 'ntfy', name: 'Phone alerts', rows: ['ntfy'], own: true, done: () => set('ntfy', 'secret'), gives: 'A ping on your phone when something stays down for a few minutes.' }
  ];
  const steps = () => STEPS.filter(s => owner() || !s.own);
  function paintSetup() {
    const el = $('#setup-card'); if (!el || !cfg) return;
    const skip = LS.get('setup.skip', []), list = steps();
    const st = list.map(s => ({ ...s, ok: s.done(), skipped: skip.includes(s.id) }));
    const left = st.filter(s => !s.ok && !s.skipped);
    if (LS.get('setup.hidden', false)) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    const n = st.filter(s => s.ok).length;
    if (!left.length) {
      el.innerHTML = `<div class="setup-h"><h3>You're set up 🐾</h3><button class="small ghost" data-setup-hide>Hide this</button></div>
        <p class="muted">Here's what each connection turned on.</p>
        <ul class="setup-sum">${st.map(s => `<li><span class="sdot ${s.ok ? 'ok' : 'idle'}"></span><b>${esc(s.name)}</b>${s.ok ? esc(s.gives) : `<span class="muted">Skipped, so this stays off: ${esc(s.gives)}</span> <button class="linkish" data-setup-go="${s.id}">Set it up</button>`}</li>`).join('')}</ul>`;
      return;
    }
    const next = left[0];
    el.innerHTML = `<div class="setup-h"><h3>Set up Burrow Buddy <small>${n} of ${list.length} done</small></h3><button class="small ghost" data-setup-hide>Hide this</button></div>
      <div class="setup-bar"><i style="width:${Math.round(100 * n / list.length)}%"></i></div>
      <ol class="setup-steps">${st.map(s => `<li class="${s.ok ? 'done' : s.skipped ? 'skipped' : s === next ? 'next' : ''}"><span class="sdot ${s.ok ? 'ok' : 'idle'}"></span>
        <div><b>${esc(s.name)}</b><span class="muted">${esc(s.gives)}</span></div>
        <div class="setup-btns">${s.ok ? '<span class="muted small">Done</span>' : `<button class="small${s === next ? '' : ' ghost'}" data-setup-go="${s.id}">Set up</button>${s.skipped ? '<span class="muted small">Skipped</span>' : `<button class="small ghost" data-setup-skip="${s.id}">Skip</button>`}`}</div></li>`).join('')}</ol>`;
  }
  function goStep(id) {
    const s = STEPS.find(x => x.id === id); if (!s) return;
    const rowId = s.rows.find(r => !set(r, r === 'wom' ? 'cfg:owner.rsn' : r === 'runelite' ? 'cfg:paths.runelite' : 'secret')) || s.rows[0];
    const row = document.querySelector(`[data-conn="${rowId}"]`); if (!row) return;
    row.scrollIntoView({ behavior: 'smooth', block: 'center' }); row.classList.add('flash'); setTimeout(() => row.classList.remove('flash'), 2200);
    row.querySelector('input')?.focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-setup-go],[data-setup-skip],[data-setup-hide]'); if (!t) return;
    if (t.dataset.setupGo) return goStep(t.dataset.setupGo);
    if (t.dataset.setupSkip) { LS.set('setup.skip', [...new Set([...LS.get('setup.skip', []), t.dataset.setupSkip])]); return paintSetup(); }
    LS.set('setup.hidden', true); paintSetup(); toast('Hidden. Settings → About → Show the setup card brings it back.');
  });
  const oldPaint = window.paintConns;
  window.paintConns = function () { oldPaint(); paintSetup(); };
  wrap('runelite', paintSetup);
  paintSetup();

  // ---------- F2 + F3. About: Recent problems and Copy diagnostics ----------
  const when = (t) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  function paintErrs(list = data.errs || []) {
    const el = $('#errs'); if (!el) return;
    $('#errs-n').textContent = list.length ? `${list.length}` : '';
    el.innerHTML = list.length ? list.slice(0, 30).map(e => `<li><div><b>${esc(e.where)}</b><span class="muted small">${esc(when(e.last))}${e.count > 1 ? ` · ${e.count} times` : ''}</span></div><div class="errmsg">${esc(e.msg)}</div></li>`).join('')
      : '<li class="muted">Nothing has gone wrong lately. Burrow Buddy is suspicious but pleased.</li>';
    $('#errs-clear').classList.toggle('hidden', !list.length);
  }
  R.errs = (l) => { data.errs = l; paintErrs(l); };
  api.invoke('errs').then(R.errs);
  async function copyDiag(b) {
    const was = b.textContent; b.disabled = true; b.textContent = 'Copying…';
    try { const r = await api.invoke('diagnostics'); toast(r?.msg || 'Copied.'); } catch { toast('Couldn\'t build the report.'); }
    b.disabled = false; b.textContent = was;
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-diag],#errs-clear,#setup-show'); if (!t) return;
    if (t.dataset.diag != null) return copyDiag(t);
    if (t.id === 'errs-clear') return api.invoke('errs', { op: 'clear' }).then(() => R.errs([]));
    LS.set('setup.hidden', false); LS.set('setup.skip', []); showSet('conn'); paintSetup(); $('#setup-card')?.scrollIntoView({ block: 'start' });
  });

  // ---------- G4. Slayer task ----------
  // 0.12.1: boss tasks (Konar, Duradel and the rest can hand out bosses) get their own label and the boss picture
  const BOSS_TASK = /^(abyssal sire|alchemical hydra|araxxor|artio|barrows|callisto|calvar.?ion|cerberus|chaos elemental|chaos fanatic|commander zilyana|crazy archaeologist|dagannoth kings|duke sucellus|general graardor|giant mole|grotesque guardians|kalphite queen|king black dragon|kraken|kree.?arra|k.?ril tsutsaroth|phantom muspah|sarachnis|scorpia|scurrius|spindel|thermonuclear smoke devil|the leviathan|the whisperer|vardorvis|venenatis|vet.?ion|vorkath|zulrah)/i;
  const BOSS_ART = { vorkath: 'vorkath', 'alchemical hydra': 'hydra', "kree'arra": 'kree-arra', barrows: 'barrows-brothers' };
  const isBossTask = (t) => BOSS_TASK.test(t || '');
  window.isBossTask = isBossTask;
  function slayerHtml(s) {
    if (!s?.task) return '';
    const pct = s.initial ? Math.round(100 * (s.initial - s.left) / s.initial) : null, k = Object.keys(BOSS_ART).find(x => s.task.toLowerCase().startsWith(x));
    return `<div class="slayer"><img src="../assets/clan/${k ? 'bosses/' + BOSS_ART[k] : 'skills/slayer'}.png" alt=""><div><b>${esc(s.task)}</b><span class="muted">${s.left > 0 ? `${s.left} left${s.initial ? ` of ${s.initial}` : ''}` : 'Done! Back to the master.'}${s.streak != null ? ` · streak ${s.streak}` : ''}${s.points != null ? ` · ${s.points} points` : ''}</span>
      ${pct != null ? `<div class="setup-bar"><i style="width:${pct}%"></i></div>` : ''}</div></div>`;
  }
  function paintSlayer() {
    const s = data.runelite?.slayer;
    const head = isBossTask(s?.task) ? 'Boss task' : 'Slayer task';
    const el = $('#ir-slayer'); if (el) { el.innerHTML = s?.task ? `<h3>${head}</h3>${slayerHtml(s)}` : ''; el.classList.toggle('hidden', !s?.task); }
    // Today's Timers and Tasks card always shows the task row
    const t = $('#t-slayer'); if (t) t.innerHTML = `<div class="tk"><span class="lbl">${s?.task ? head : 'Slayer and boss task'}</span>${s?.task ? slayerHtml(s) : '<p class="muted small" style="margin:0">No task right now. Get one from a Slayer master and it shows up here (RuneLite\'s Slayer plugin).</p>'}</div>`;
  }
  wrap('runelite', paintSlayer); paintSlayer();

  // ---------- G6. Adventurer in the weekly recap ----------
  wrap('recap', (r) => {
    const box = $('#recap'); if (!box || !r?.fe) return;
    box.querySelector('.recap-fe')?.remove();
    const f = r.fe, best = f.best;
    const c = document.createElement('div'); c.className = 'card recap-fe';
    const hrs = f.playMin ? `${Math.floor(f.playMin / 60)}h ${f.playMin % 60}m` : null;
    c.innerHTML = `<h3>${esc(f.rsn || 'Your account')}</h3><div class="kv">
      <div>Played</div><div>${hrs ? `${hrs} over ${f.sessions} session${f.sessions === 1 ? '' : 's'}` : 'No RuneLite sessions logged'}</div>
      <div>Levels</div><div>${f.levels.length ? esc(f.levels.slice(0, 6).join(', ')) + (f.levels.length > 6 ? ` and ${f.levels.length - 6} more` : '') : 'None this week'}</div>
      <div>Collection log</div><div>${f.clogs.length ? esc(f.clogs.slice(0, 6).join(', ')) + (f.clogs.length > 6 ? ` and ${f.clogs.length - 6} more` : '') : 'No new slots'}</div>
      ${f.pets.length ? `<div>Pets</div><div>${esc(f.pets.join(', '))} 🎉</div>` : ''}
      ${f.slayer ? `<div>Slayer</div><div>${f.slayer} task${f.slayer === 1 ? '' : 's'} finished</div>` : ''}</div>
      ${best ? `<div class="recap-best"><span class="thumbslot"></span><div><span class="muted small">Moment of the week</span><b>${esc(best.title)}</b></div></div>` : ''}`;
    box.appendChild(c);
    if (best?.file) api.invoke('moments', { thumb: best.file }).then(u => { const slot = c.querySelector('.thumbslot'); if (u && slot) slot.outerHTML = `<img src="${u}" alt="">`; });
  });
  if (data.recap) R.recap(data.recap);

  // ---------- H8. Stuck downloads ----------
  function paintStuck() {
    const el = $('#b-stuck'); if (!el) return;
    const st = (data.media?.queue || []).filter(q => q.stuck);
    el.classList.toggle('hidden', !st.length);
    el.innerHTML = st.length ? `<h3>Stuck downloads <small>${st.length}</small></h3><p class="muted">These haven't moved in a while. Search again removes the stuck copy from qBittorrent, blocks that release, and has ${st.some(q => q.app === 'sonarr') ? 'Sonarr' : 'Radarr'} look for another.</p>
      ${st.map(q => `<div class="stuck"><div><b>${esc(q.title)}</b><span class="muted small">${esc(q.app === 'sonarr' ? 'Sonarr' : 'Radarr')} · ${esc(q.why || q.status || 'stuck')}</span></div><button class="small" data-research="${esc(q.app)}:${q.id}">Search again</button></div>`).join('')}` : '';
  }
  async function research(key, btn) {
    const [app, id] = key.split(':'); const q = (data.media?.queue || []).find(x => x.app === app && String(x.id) === id); if (!q) return toast('That download is gone already.');
    const ok = await confirmSheet({ where: `${app === 'sonarr' ? 'Sonarr' : 'Radarr'} · download queue`, title: `Search again for ${q.title}`,
      body: `<div>Burrow Buddy will remove this download from qBittorrent (the half-downloaded files go too), block this release so it isn't picked again, and ask ${app === 'sonarr' ? 'Sonarr' : 'Radarr'} to search for another copy.</div><div class="muted">${esc(q.why || q.status || '')}</div>`, button: 'Remove and search again' });
    if (!ok) return;
    if (btn) { btn.disabled = true; btn.textContent = 'Working…'; }
    const r = await api.invoke('research', { app, id: +id });
    toast(r?.msg || (r?.ok ? 'Done.' : 'Couldn\'t do it.'));
    if (btn && !r?.ok) { btn.disabled = false; btn.textContent = 'Search again'; }
  }
  window.bidoofResearch = research;
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-research]'); if (t) research(t.dataset.research, t); });
  wrap('media', paintStuck); paintStuck();
})();
