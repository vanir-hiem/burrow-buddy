// Recap: the week in review, and Adoption under it (owner edition only): active clanmates, weekly use, time saved per task.
// The words are in core/burrowwords.js. Counts come from the app; the minutes per task are the owner's estimates and can be changed here.
(() => {
  const W = window.BurrowWords, quiet = (t) => `<p class="bu-quiet">${esc(t)}</p>`, fig = (n, words) => `<div><b>${esc(n)}</b><small>${words}</small></div>`;
  const many = (n, one, rest = '') => fig(n, `${one}${n === 1 ? '' : 's'}${rest}`), owner = () => !document.body.classList.contains('friend'), day = (t) => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

  // ---------- the week ----------
  R.recap = (r) => {
    $('#rc-say').textContent = W.recap(r, owner()); if (!r) return;
    $('#rc-when').textContent = `${day(r.from)} to ${day(r.to)}.`;
    const j = r.jellyfin, h = r.health, f = r.fe, gb = h.dFreeChangeGB == null ? null : Math.round(h.dFreeChangeGB);
    const some = (l, none) => (l.length ? esc(l.slice(0, 6).join(', ')) + (l.length > 6 ? ` and ${l.length - 6} more` : '') : none), name = (id) => (data.services || []).find((s) => s.id === id)?.name || id;
    const dl = (list) => `<dl class="bw-dl">${list.filter(Boolean).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
    $('#recap').innerHTML = `<div class="bw-cols">
      <div data-owner><h3>The Burrow</h3><div class="bu-figs">${fig(`${j.hours} h`, 'watched')}${many(j.movies, 'movie', ' added')}${many(j.episodes, 'episode', ' added')}${many(j.requests, 'request')}</div>
        ${j.topWatcher || j.topTitle ? `<p>${esc([j.topWatcher && `Top watcher: ${j.topWatcher.who}, ${j.topWatcher.hrs} h.`, j.topTitle && `Most watched: ${j.topTitle}.`].filter(Boolean).join(' '))}</p>` : ''}${j.newShows.length ? quiet(`New shows: ${j.newShows.join(', ')}.`) : ''}</div>
      <div data-owner><section><h3>Health</h3><div class="bu-figs">${many(h.outages, 'outage')}${fig(gb == null ? 'not known' : `${Math.abs(gb)} GB`, gb == null ? 'free space change on D:' : `${gb < 0 ? 'less' : 'more'} free on D:`)}</div>
        ${h.worst.length ? quiet(`Lowest uptime: ${h.worst.map((w) => `${name(w.id)} ${w.pct}%`).join(', ')}.`) : ''}</section>
        <section><h3>Discord and stream</h3>${quiet(W.around(r))}</section></div>
      <div><h3>${esc(f?.rsn || 'Your account')}</h3>${f ? dl([['Played', f.sessions ? `${esc(W.time(f.playMin))} over ${f.sessions} session${f.sessions === 1 ? '' : 's'}` : 'No RuneLite sessions logged'], ['Levels', some(f.levels, 'None this week')], ['Collection log', some(f.clogs, 'No new slots')],
        f.pets.length && ['Pets', esc(f.pets.join(', '))], f.slayer && ['Slayer', `${f.slayer} task${f.slayer === 1 ? '' : 's'} finished`]]) : quiet('Not counted in this recap.')}
        ${f?.best ? `<div class="bw-new"><span id="rc-shot"></span><div><small>Moment of the week</small><b>${esc(f.best.title)}</b></div></div>` : ''}</div></div>`;
    if (f?.best?.file) api.invoke('moments', { thumb: f.best.file }).then((u) => { if (u && $('#rc-shot')) $('#rc-shot').innerHTML = `<img src="${esc(u)}" alt="">`; }).catch(() => {});
  };
  $('#recap-now').addEventListener('click', (e) => working(e.currentTarget, () => api.invoke('recap').then(R.recap).catch(() => toast("Couldn't build the recap.")), 'Building…'));

  // ---------- Adoption ----------
  const box = $('#adoption'), short = (k) => new Date(k + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const hm = (m) => { m = Math.round(m || 0); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`; };
  const against = (a, b, f = String) => (a === b ? 'same as last week' : `${f(Math.abs(a - b))} ${a > b ? 'more' : 'less'} than last week`);
  const bars = (weeks, val, unit) => { const top = Math.max(1, ...weeks.map(val));
    return `<div class="bw-bars" role="img" aria-label="${unit}: ${weeks.map((w) => `week of ${short(w.start)} ${val(w)}`).join(', ')}">${weeks.map((w, i) => `<div title="Week of ${short(w.start)}: ${val(w)}"><b>${val(w)}</b><i style="height:${Math.round(70 * val(w) / top)}px"></i><small>${i % 7 ? '' : short(w.start)}</small></div>`).join('')}</div>`; };
  let all = false, last = null;
  function paint(v) {
    if (!v || v.ok === false) { box.innerHTML = ''; return; }
    last = v; $('#ad-copy').hidden = $('#ad-csv').hidden = false;
    const w8 = v.weeks.slice(-8), mates = all ? v.mates : v.mates.slice(0, 8);
    repaint(box, `<h2>Adoption <small>only you see this</small></h2><div class="bw-cols">
      <div><div class="bu-figs">${fig(v.active, `active clanmates, of ${v.linked} linked<br>${against(v.active, v.activePrev)}`)}${fig(hm(v.savedMin), `saved this week<br>${against(v.savedMin, v.savedPrev, hm)}`)}${many(v.done, 'task', ' done for you')}${fig(v.active ? v.avgDays : 'none yet', 'days active a week, on average')}</div>
        <h4>Hours saved <small>last 8 weeks</small></h4>${bars(w8, (w) => Math.round(w.savedMin / 6) / 10, 'Hours saved')}
        <h4>Active clanmates <small>last 8 weeks</small></h4>${bars(w8, (w) => w.active, 'Active clanmates')}</div>
      <div><h3>Time saved per task <small>your estimate, in minutes</small></h3>
        <table class="bu-table"><thead><tr><th>Task</th><th data-num>Done</th><th data-num>Minutes</th><th data-num>Saved</th></tr></thead>
          <tbody>${v.tasks.map((t) => `<tr><td>${esc(t.label)}<small>${esc(t.src)}</small></td><td data-num>${t.n}</td><td data-num><input class="bu-field" type="number" min="0" max="240" required value="${t.min}" data-admin="${esc(t.key)}" aria-label="Minutes saved each: ${esc(t.label)}"></td><td data-num>${esc(hm(t.n * t.min))}</td></tr>`).join('')}
          <tr><td><b>Total</b></td><td data-num>${v.done}</td><td></td><td data-num>${esc(hm(v.savedMin))}</td></tr></tbody></table>
        ${quiet('The app counts each task. Change a number and every week is recounted.')}</div>
      <div><h3>Clanmates using the app <small>this week</small></h3>
        ${!v.linked ? `${quiet(v.serving ? 'No clanmate has checked in yet. They show up here once their app is linked.' : 'Turn on the clan link to count clanmates using the app.')}<p><button type="button" class="bu-btn3" data-setgo="clanlink">Open the clan link in Settings</button></p>`
          : `<ul class="bu-rows">${mates.map((m) => `<li class="bu-row"><div><b>${esc(m.name)}</b><small>${m.n} of 7 days, seen ${esc(ago(m.at))}</small></div><div class="bw-mate"><span class="bw-days" aria-hidden="true">${m.days.map((on, i) => `<i${on ? ' data-on' : ''} title="${'MTWTFSS'[i]}"></i>`).join('')}</span><small>${m.v ? `${esc(m.v)}${m.old ? ', old' : ''}` : 'before 0.24'}</small></div></li>`).join('')}</ul>
            ${v.mates.length > 8 ? `<p><button type="button" class="bu-btn3" data-adall>${all ? 'Show fewer' : `Show all ${v.mates.length}`}</button></p>` : ''}`}
        ${quiet('Active means their app checked in through the clan link that day. Only you see this list.')}</div></div>`);
  }
  R.adoption = paint;
  box.addEventListener('change', (e) => {
    const t = e.target, key = t.dataset.admin; if (!key) return;
    if (!t.validity.valid) { t.value = t.defaultValue; toast('That needs to be a number from 0 to 240.'); return; }
    api.invoke('adoption', { op: 'minutes', key, min: +t.value }).then(paint).catch(() => toast("That didn't save. Try again."));
  });
  box.addEventListener('click', (e) => { if (e.target.closest('[data-adall]')) { all = !all; paint(last); } });
  for (const [id, op, bad] of [['#ad-copy', 'copy', "Couldn't copy it."], ['#ad-csv', 'csv', "Couldn't save it."]]) $(id).addEventListener('click', (e) => working(e.currentTarget, async () => { const r = await api.invoke('adoption', { op }).catch(() => null); toast(r?.msg || bad); }));
  api.invoke('adoption', {}).then(paint).catch(() => {});
  if (data.recap) R.recap(data.recap);
})();
