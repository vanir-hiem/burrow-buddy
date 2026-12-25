// 0.9 additions: first-run setup card, Copy diagnostics and Recent problems (Settings), Slayer task (Today and
// Adventurer), and Search again for a stuck download. Loads last, after settings.js.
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
    { id: 'burrow', name: 'The Burrow apps', rows: ['jellyfin', 'jellyseerr', 'sonarr', 'radarr'], own: true, done: () => ['jellyfin', 'jellyseerr', 'sonarr', 'radarr'].every(i => set(i, 'secret')), gives: 'Who\'s watching, requests to approve, the download queue and stuck downloads.' },
    { id: 'discord', name: 'Discord bot', rows: ['discord'], own: true, done: () => set('discord', 'secret'), gives: 'Server health, new members and mod notes. Read only.' },
    { id: 'notion', name: 'Notion', rows: ['notion'], own: true, done: () => set('notion', 'secret'), gives: 'Keeps the Discord Hub page and its weekly line up to date.' },
    { id: 'hooks', name: 'Discord webhooks', rows: ['achievementsWebhook', 'pvmWebhook', 'skillingWebhook'], own: true, done: () => ['achievementsWebhook', 'pvmWebhook', 'skillingWebhook'].every(i => set(i, 'secret')), gives: 'Share Moments, and post BOTW, SOTW and winners when you press the button.' },
    { id: 'ntfy', name: 'Phone alerts', rows: ['ntfy'], own: true, done: () => set('ntfy', 'secret'), gives: 'A ping on your phone when something stays down for a few minutes.' }
  ];
  const steps = () => STEPS.filter(s => owner() || !s.own);
  let again = false; // "Show the setup list again" brings it back even when everything is done
  function paintSetup() {
    const el = $('#setup-card'); if (!el || !cfg) return; const fold = el.closest('[data-fold]');
    const skip = LS.get('setup.skip', []), list = steps();
    const st = list.map(s => ({ ...s, ok: s.done(), skipped: skip.includes(s.id) }));
    const left = st.filter(s => !s.ok && !s.skipped);
    const n = st.filter(s => s.ok).length, off = LS.get('setup.hidden', false) || (!left.length && !again); // done: it leaves the page by itself
    fold.classList.toggle('hidden', off); if (off) return;
    foldStat('setup', `${n} of ${list.length} done`);
    if (!left.length) {
      el.innerHTML = `<div class="bu-opt"><b>You're set up</b><button type="button" class="bu-btn3" data-setup-hide>Hide this</button></div>
        <p class="bu-quiet">Here's what each connection turned on.</p>
        <ul class="bu-rows">${st.map(s => `<li class="bu-row">${setUI.mark(s.ok || null)}<div><b>${esc(s.name)}</b><small>${s.ok ? '' : 'Skipped, so this stays off: '}${esc(s.gives)}</small></div>${s.ok ? '' : `<button type="button" class="bu-btn3" data-setup-go="${s.id}">Set it up</button>`}</li>`).join('')}</ul>`;
      return;
    }
    const next = left[0];
    el.innerHTML = `<div class="bu-opt"><b>Next: ${esc(next.name)}</b><button type="button" class="bu-btn3" data-setup-hide>Hide this</button></div>
      <div class="bu-meter"><i style="width:${Math.round(100 * n / list.length)}%"></i></div>
      <ol class="bu-rows">${st.map(s => `<li class="bu-row">${setUI.mark(s.ok || null)}<div><b>${esc(s.name)}</b><small>${esc(s.gives)}</small></div>
        <div class="bu-acts">${s.ok ? '<span class="bu-quiet">Done</span>' : `${s.skipped ? '<span class="bu-quiet">Skipped</span>' : `<button type="button" class="bu-btn3" data-setup-skip="${s.id}">Skip</button>`}<button type="button" class="bu-btn2" data-setup-go="${s.id}">Set up</button>`}</div></li>`).join('')}</ol>`;
  }
  function goStep(id) {
    const s = STEPS.find(x => x.id === id); if (!s) return;
    const rowId = s.rows.find(r => !set(r, r === 'wom' ? 'cfg:owner.rsn' : r === 'runelite' ? 'cfg:paths.runelite' : 'secret')) || s.rows[0];
    const row = document.querySelector(`[data-conn="${rowId}"]`); if (!row) return;
    goSetting(row); openConn(row);
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-setup-go],[data-setup-skip],[data-setup-hide]'); if (!t) return;
    if (t.dataset.setupGo) return goStep(t.dataset.setupGo);
    if (t.dataset.setupSkip) { LS.set('setup.skip', [...new Set([...LS.get('setup.skip', []), t.dataset.setupSkip])]); return paintSetup(); }
    again = false; LS.set('setup.hidden', true); paintSetup(); toast('Hidden. Settings › General › About › Show the setup list again brings it back.');
  });
  const oldPaint = window.paintConns;
  window.paintConns = function () { oldPaint(); paintSetup(); };
  wrap('runelite', paintSetup);
  paintSetup();

  // ---------- F2 + F3. About: Recent problems and Copy diagnostics ----------
  const when = (t) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  function paintErrs(list = data.errs || []) {
    const el = $('#errs'); if (!el) return;
    foldStat('errs', list.length ? `${list.length} problem${list.length === 1 ? '' : 's'}` : 'All good', list.length ? 'bad' : 'ok');
    el.innerHTML = list.length ? list.slice(0, 30).map(e => `<li class="bu-row">${setUI.mark(false)}<div><b>${esc(e.where)}</b><small>${esc(when(e.last))}${e.count > 1 ? `, ${e.count} times` : ''}</small><p>${esc(e.msg)}</p></div></li>`).join('')
      : '<li class="bu-row"><span class="bu-state" data-s="ok"></span><div>Nothing has gone wrong lately. Burrow Buddy is suspicious but pleased.</div></li>';
    $('#errs-clear').classList.toggle('hidden', !list.length);
  }
  R.errs = (l) => { data.errs = l; paintErrs(l); };
  api.invoke('errs').then(R.errs);
  const copyDiag = (b) => working(b, async () => {
    try { const r = await api.invoke('diagnostics'); toast(r?.msg || 'Copied.'); } catch { toast('Couldn\'t build the report.'); }
  }, 'Copying…');
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-diag],#errs-clear,#setup-show'); if (!t) return;
    if (t.dataset.diag != null) return copyDiag(t);
    if (t.id === 'errs-clear') return api.invoke('errs', { op: 'clear' }).then(() => R.errs([]));
    LS.set('setup.hidden', false); LS.set('setup.skip', []); again = true; paintSetup(); openFold('setup');
  });

  // ---------- G4. Slayer task ----------
  // 0.12.1: boss tasks (Konar, Duradel and the rest can hand out bosses) get their own label and the boss picture
  const BOSS_TASK = /^(abyssal sire|alchemical hydra|araxxor|artio|barrows|callisto|calvar.?ion|cerberus|chaos elemental|chaos fanatic|commander zilyana|crazy archaeologist|dagannoth kings|duke sucellus|general graardor|giant mole|grotesque guardians|kalphite queen|king black dragon|kraken|kree.?arra|k.?ril tsutsaroth|phantom muspah|sarachnis|scorpia|scurrius|spindel|thermonuclear smoke devil|the leviathan|the whisperer|vardorvis|venenatis|vet.?ion|vorkath|zulrah)/i;
  const BOSS_ART = { vorkath: 'vorkath', 'alchemical hydra': 'hydra', "kree'arra": 'kree-arra', barrows: 'barrows-brothers' };
  const isBossTask = (t) => BOSS_TASK.test(t || '');
  window.isBossTask = isBossTask;
  function paintSlayer() {
    const s = data.runelite?.slayer;
    const head = isBossTask(s?.task) ? 'Boss task' : 'Slayer task';
    // Today's Tasks always say something
    const t = $('#t-slayer'), k = Object.keys(BOSS_ART).find(x => s?.task?.toLowerCase().startsWith(x)); if (!t || !window.Today) return;
    const more = s?.task && [s.streak != null && `streak ${s.streak}`, s.points != null && `${s.points} points`].filter(Boolean).join(', '), el = $('#ir-slayer'); el?.classList.toggle('hidden', !s?.task);
    Today.draw(el, s?.task ? `<div class="ir-h"><h3><img class="px" src="../assets/clan/${k ? 'bosses/' + BOSS_ART[k] : 'icons/slayer-master'}.png" alt="">${head}</h3><small>${esc(more)}</small></div><p><span class="y">${esc(s.task)}</span> ${s.left > 0 ? `${s.left} left${s.initial ? ` of ${s.initial}` : ''}` : 'Done, back to the master'}</p>${s.initial ? Today.meter(100 * (s.initial - s.left) / s.initial) : ''}` : '');
    const words = s?.task && [s.left > 0 ? `${s.left} left${s.initial ? ` of ${s.initial}` : ''}` : 'Done, back to the master', s.streak != null && `streak ${s.streak}`, s.points != null && `${s.points} points`].filter(Boolean).join(', ');
    Today.draw(t, s?.task ? `<h4>${head}</h4><div class="bu-rows td-list"><div class="bu-row"><img class="px" src="../assets/clan/${k ? 'bosses/' + BOSS_ART[k] : 'skills/slayer'}.png" alt=""><div title="${esc(`${s.task}, ${words}`)}"><b>${esc(s.task)}</b> <small>${esc(words)}</small>${s.initial ? Today.meter(100 * (s.initial - s.left) / s.initial) : ''}</div></div></div>`
      : '<p class="bu-quiet">No task right now. Get one from a Slayer master and it shows up here, from RuneLite\'s Slayer plugin.</p>');
  }
  wrap('runelite', paintSlayer); paintSlayer();

  // ---------- H8. Stuck downloads: Search again, on a problem that names one ----------
  async function research(key, btn) {
    const [app, id] = key.split(':'); const q = (data.media?.queue || []).find(x => x.app === app && String(x.id) === id); if (!q) return toast('That download is gone already.');
    const ok = await confirmSheet({ where: `${app === 'sonarr' ? 'Sonarr' : 'Radarr'}, download queue`, title: `Search again for ${q.title}`,
      body: `<div>Burrow Buddy will remove this download from qBittorrent (the half-downloaded files go too), block this release so it isn't picked again, and ask ${app === 'sonarr' ? 'Sonarr' : 'Radarr'} to search for another copy.</div><div class="bu-quiet">${esc(q.why || q.status || '')}</div>`, button: 'Remove and search again' });
    if (!ok) return;
    const ask = async () => { const r = await api.invoke('research', { app, id: +id }).catch((e) => ({ msg: e.message })); toast(r?.msg || (r?.ok ? 'Done.' : 'Couldn\'t do it.')); };
    return btn ? working(btn, ask, 'Working…') : ask();
  }
  window.buddyResearch = research;
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-research]'); if (t) research(t.dataset.research, t); });
})();
