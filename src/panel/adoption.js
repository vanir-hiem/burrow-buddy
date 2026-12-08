// 0.24.0 Recap > Adoption (approved adoption mock-up v1, 2026-12-07): active clanmates, weekly use, time saved per task.
// Owner edition only. Counts come from the app; the minutes per task are X's estimates and can be changed here.
(() => {
  const box = $('#adoption'); if (!box) return;
  const I = '../assets/clan/icons/';
  const hm = (m) => { m = Math.round(m || 0); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`; };
  const short = (k) => new Date(k + 'T12:00').toLocaleDateString([], { month: 'short', day: 'numeric' });
  const ago = (t) => { const s = (Date.now() - t) / 1e3; if (s < 120) return 'now'; if (s < 3600) return `${Math.round(s / 60)} min ago`; const d = new Date(t), n = new Date();
    if (d.toDateString() === n.toDateString()) return `${Math.round(s / 3600)} h ago`; if (s < 2 * 864e2 * 1e3 && new Date(n - 864e5).toDateString() === d.toDateString()) return 'yesterday';
    return s < 6 * 864e2 ? d.toLocaleDateString([], { weekday: 'short' }) : `${Math.round(s / 864e2)} days ago`; };
  const delta = (a, b, f = String) => a === b ? '<span class="down">same as last week</span>' : `<span class="${a > b ? 'up' : 'down'}">${a > b ? '+' : '−'}${f(Math.abs(a - b))} vs last week</span>`;
  // one series per chart, one hue; this week solid, earlier weeks lighter; hover shows the week
  function bars(weeks, val, fmt, unit) {
    const W = 520, H = 150, pad = 8, bw = 38, mx = Math.max(1, ...weeks.map(val)) * 1.15, step = (W - pad) / weeks.length;
    let g = [0.5, 1].map(f => `<line x1="${pad}" x2="${W}" y1="${H - 20 - (H - 30) * f}" y2="${H - 20 - (H - 30) * f}" class="gl"/>`).join('');
    weeks.forEach((w, i) => {
      const v = val(w), h = Math.max(v ? 4 : 0, (H - 30) * v / mx), x = pad + i * step + (step - bw) / 2, y = H - 20 - h, last = i === weeks.length - 1;
      g += `<g class="b" data-t="Week of ${short(w.start)}: ${fmt(v)} ${unit}"><rect class="hit" x="${x - 6}" y="0" width="${bw + 12}" height="${H - 20}"/>`
        + (h ? `<path class="bar${last ? ' now' : ''}" d="M${x},${H - 20} V${y + 4} q0,-4 4,-4 h${bw - 8} q4,0 4,4 V${H - 20} Z"/>` : '')
        + (last || i === 0 ? `<text x="${x + bw / 2}" y="${y - 5}" class="vl">${fmt(v)}</text>` : '')
        + `<text x="${x + bw / 2}" y="${H - 5}" class="xl">${short(w.start)}</text></g>`;
    });
    return `<svg class="adch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${unit} per week">${g}<line x1="${pad}" x2="${W}" y1="${H - 20}" y2="${H - 20}" class="ax"/></svg>`;
  }
  let all = false;
  function paint(v) {
    if (!v || v.ok === false) { box.innerHTML = ''; return; }
    $('#ad-copy')?.classList.remove('hidden'); $('#ad-csv')?.classList.remove('hidden');
    const w8 = v.weeks.slice(-8), mates = all ? v.mates : v.mates.slice(0, 8);
    const none = !v.linked ? `<p class="adempty">${v.serving ? 'No clanmate has checked in yet. They show up here once their app is linked (Settings › Connections › Clan link, Copy invite).' : 'Turn on the clan link (Settings › Connections › Clan link) to count clanmates using the app.'}</p>` : '';
    box.innerHTML = `<div class="kpis">
      <div class="kpi hot adk"><span>Active clanmates</span><b>${v.active}</b><small>of ${v.linked} linked · ${delta(v.active, v.activePrev)}</small></div>
      <div class="kpi adk"><span>Weekly use</span><b>${v.avgDays} days</b><small>average days active out of 7</small></div>
      <div class="kpi hot adk"><span>Time saved</span><b>${esc(hm(v.savedMin))}</b><small>this week · ${delta(v.savedMin, v.savedPrev, hm)}</small></div>
      <div class="kpi adk"><span>Tasks done for you</span><b>${v.done}</b><small>counted by the app</small></div></div>
    <div class="ad2">
      <section class="card"><h3><img class="hico" src="${I}member.png" alt=""> Active clanmates <small>per week, last 8 weeks</small></h3>${bars(w8, w => w.active, String, 'active clanmates')}</section>
      <section class="card"><h3><img class="hico" src="${I}hiscores.png" alt=""> Hours saved <small>per week, last 8 weeks</small></h3>${bars(w8, w => Math.round(w.savedMin / 6) / 10, x => x.toFixed(1), 'hours saved')}</section>
    </div>
    <div class="ad2">
      <section class="card"><h3><img class="hico" src="${I}poll.png" alt=""> Time saved per task <small>this week</small></h3>
        <table class="adt"><thead><tr><th>Task</th><th class="num">Done</th><th class="num">Saves each</th><th class="num">Saved</th></tr></thead>
        <tbody>${v.tasks.map(t => `<tr><td>${esc(t.label)}<small class="adsrc">${esc(t.src)}</small></td><td class="num">${t.n}</td><td class="num"><input type="number" min="0" max="240" value="${t.min}" data-admin="${esc(t.key)}" aria-label="Minutes saved each: ${esc(t.label)}"> min</td><td class="num">${esc(hm(t.n * t.min))}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td>Total</td><td class="num">${v.done}</td><td></td><td class="num">${esc(hm(v.savedMin))}</td></tr></tfoot></table>
        <p class="adest">The app counts each task. The minutes are your estimate of how long it took by hand; change any of them and every week is recounted.</p></section>
      <section class="card"><h3><img class="hico" src="${I}clan-hub.png" alt=""> Clanmates using the app <small>this week, from the clan link</small></h3>
        ${none || `<table class="adt"><thead><tr><th>Clanmate</th><th>Days active</th><th>Last seen</th><th>Version</th></tr></thead><tbody>
        ${mates.map(m => `<tr><td><b>${esc(m.name)}</b></td><td><span class="addts">${m.days.map((on, i) => `<i class="${on ? 'on' : ''}" title="${'MTWTFSS'[i]}"></i>`).join('')}</span><small class="muted">${m.n} of 7</small></td><td class="muted">${esc(ago(m.at))}</td><td>${m.v ? `<code>${esc(m.v)}</code>${m.old ? '<span class="adold">old</span>' : ''}` : '<span class="muted">before 0.24</span>'}</td></tr>`).join('')}
        ${v.mates.length > 8 ? `<tr><td colspan="4" class="muted">${all ? '' : `+ ${v.mates.length - 8} more · `}<a class="lnk" data-adall>${all ? 'show fewer' : `show all ${v.mates.length}`}</a></td></tr>` : ''}</tbody></table>`}
        <p class="adest">Active means their app checked in through the clan link that day. Only you see this list.</p></section>
    </div>`;
  }
  const old = R.adoption; R.adoption = (v) => { old?.(v); paint(v); };
  const tip = document.createElement('div'); tip.className = 'adtip'; document.body.appendChild(tip);
  box.addEventListener('mousemove', (e) => { const b = e.target.closest('g.b'); if (!b) { tip.style.opacity = 0; return; } tip.textContent = b.dataset.t; tip.style.left = e.clientX + 12 + 'px'; tip.style.top = e.clientY - 28 + 'px'; tip.style.opacity = 1; });
  box.addEventListener('mouseleave', () => { tip.style.opacity = 0; });
  box.addEventListener('change', (e) => { const k = e.target.dataset.admin; if (k) api.invoke('adoption', { op: 'minutes', key: k, min: +e.target.value }).then(paint); });
  box.addEventListener('click', (e) => { if (e.target.closest('[data-adall]')) { all = !all; api.invoke('adoption', {}).then(paint); } });
  $('#ad-copy')?.addEventListener('click', async () => { const r = await api.invoke('adoption', { op: 'copy' }); toast(r?.msg || 'Copied.'); });
  $('#ad-csv')?.addEventListener('click', async () => { const r = await api.invoke('adoption', { op: 'csv' }); toast(r?.msg || 'Saved.'); });
  api.invoke('adoption', {}).then(paint);
})();
