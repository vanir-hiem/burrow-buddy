// 0.22.0 Clan > Intake (approved mock-up v1, 2026-12-07): records Burrow Buddy wasn't sure about, with a confidence bar per
// field and Looks right / Fix / Not a record; what saved itself this week (with Undo); Rules; and a paste box.
(() => {
  if (!$('#csub-intake')) return;
  let V = null, shownAt = {};
  const cls = (p) => p >= 85 ? 'hi' : p >= 65 ? 'mid' : 'lo';
  const ago = (t) => { const d = new Date(t), now = new Date(); const sameDay = d.toDateString() === now.toDateString();
    return sameDay ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { weekday: 'short' }); };
  const srcName = (s) => s.kind === 'paste' ? 'Pasted log' : `Discord · #${esc(s.channel || '')}${s.kind === 'picture' ? ' · picture' : ''}`;
  const icon = (f) => f.k === 'item' && f.id && V.icons?.[f.id] ? `<img class="px" src="${V.icons[f.id]}" alt="">` : '';
  function field(f) {
    const opts = f.opts?.length ? `<select class="fx" data-k="${esc(f.k)}">${f.opts.map(o => `<option${o === f.val ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`
      : f.k === 'drop' ? `<select class="fx" data-k="drop"><option>Yes, it's a drop</option></select>` : `<input class="fx" data-k="${esc(f.k)}" value="${esc(f.val)}" maxlength="80">`;
    return `<div class="fld ${cls(f.p)}"><span class="fl">${esc(f.label)}</span><span class="fv">${icon(f)}<b>${esc(f.val)}</b>${opts}</span>
      <span class="fp"><i style="width:${Math.max(3, f.p)}%"></i></span><span class="fn gf">${f.p}%</span>${f.why ? `<span class="fw">${esc(f.why)}</span>` : ''}</div>`;
  }
  function reason(r) {
    const low = [...r.fields].sort((a, b) => a.p - b.p)[0];
    if (!low) return '';
    const n = r.fields.filter(f => f.k === 'item').length;
    return `Least sure: ${low.label.toLowerCase()}.${r.source.how === 'OCR' ? ' Read from the picture on this PC.' : ''}${n > 1 ? ` Found ${n} items in one message.` : ''}`;
  }
  function card(r) {
    const notDrop = r.fields.some(f => f.k === 'drop' && f.p < 50);
    const pic = r.source.kind === 'picture' ? `<div class="shot">${r.source.ocrLine ? `<span class="cv">${esc(r.source.ocrLine)}</span>` : ''}<small>${esc(r.source.file || 'picture')}${r.source.how ? ` · ${esc(r.source.how)}` : ''}</small></div>` : '';
    const btns = notDrop
      ? `<button class="small" data-ci="no">Not a record</button><button class="small ghost" data-ci="ok">It is a drop</button>`
      : `<button class="small" data-ci="ok">Looks right</button><button class="small ghost" data-ci="fix">Fix</button><button class="small ghost" data-ci="no">Not a record</button>`;
    return `<div class="card rv ${cls(r.conf)}" data-id="${esc(r.id)}">
      <div class="rvh"><span class="conf gf">${r.conf}%</span><div><b>${srcName(r.source)}</b><small>${r.source.author ? `posted by <b>${esc(r.source.author)}</b> · ` : ''}${ago(r.source.at || r.at)}</small></div><span class="sp"></span>${r.source.url ? `<a class="lnk" data-ci-open="${esc(r.source.url)}">Open in Discord</a>` : ''}</div>
      <div class="rvb"><div class="raw"><div class="q">${esc(r.source.text || '(no text)')}</div>${pic}<p class="why2">${esc(reason(r))}</p></div><div class="flds">${r.fields.map(field).join('')}</div></div>
      <div class="row rva"><label class="check" style="margin:0"><input type="checkbox" class="ci-rem" checked> Remember this fix</label><span class="sp"></span>${btns}</div></div>`;
  }
  function kpis(v) {
    const w = v.week, auto = v.savedWeek ? Math.round(100 * (w.auto || 0) / Math.max(1, w.read)) : 0, mins = Math.round((w.ms || 0) / 60e3);
    return `<div class="tile"><b>${w.read}</b><span>read this week</span></div><div class="tile"><b>${w.auto}</b><span>saved on their own${w.read ? ` (${auto}%)` : ''}</span></div>
      <div class="tile ${v.queue.length ? 'hot' : ''}"><b>${v.queue.length}</b><span>need you</span></div><div class="tile"><b>${mins < 1 && w.ms ? '<1' : mins} min</b><span>you spent reviewing</span></div>`;
  }
  function hint() {
    const t = +$('#ci-thr').value, n = (V.confs || []).filter(c => c < t).length, all = (V.confs || []).length;
    $('#ci-thr-v').textContent = `${t}%`;
    $('#ci-thr-hint').textContent = all ? `At ${t}%, ${n} of this week's ${all} would come to you.` : 'Nothing read this week yet.';
  }
  function render(v) {
    V = v; if (!v) return;
    const n = v.queue.length, cc = $('#ci-count'); cc.textContent = n; cc.classList.toggle('hidden', !n);
    $('#ci-kpis').innerHTML = kpis(v);
    $('#ci-sub').textContent = n ? "Burrow Buddy wasn't sure about these. Tap what's right; it learns from fixes." : '';
    const now = Date.now(); for (const r of v.queue) shownAt[r.id] = shownAt[r.id] || now;
    $('#ci-queue').innerHTML = n ? v.queue.map(card).join('') : `<div class="card ci-empty"><img class="px" src="../assets/fe/beaver.png" alt="">${v.on ? "All caught up. Burrow Buddy will ask when it's unsure." : 'Intake is off. Turn it on in Rules.'}</div>`;
    $('#ci-saved-sub').textContent = `${v.threshold}% sure or more · last 7 days`;
    $('#ci-saved').innerHTML = v.saved.length ? v.saved.map(r => { const g = (k) => r.fields.find(f => f.k === k);
      const it = g('item'), extra = [g('boss')?.val, g('kc') ? `kc ${g('kc').val}` : '', g('value')?.val].filter(Boolean).join(' · ');
      return `<tr><td>${icon(it || {})}</td><td><b>${esc(g('who')?.val || '?')}</b></td><td>${esc(it?.val || '')}${extra ? `<small class="muted"> · ${esc(extra)}</small>` : ''}</td>
        <td><span class="cpill gf ${cls(r.firstConf ?? r.conf)}">${r.firstConf ?? r.conf}%</span></td><td class="muted">${esc(r.status === 'auto' ? (r.source.how || (r.source.kind === 'paste' ? 'pasted' : `#${r.source.channel}`)) : r.status === 'fixed' ? 'fixed by you' : 'checked by you')}</td>
        <td class="muted">${ago(r.savedAt || r.at)}</td><td>${r.notion === 'done' ? '<span title="In Notion">✓</span>' : ''}</td><td><a class="lnk" data-ci-undo="${esc(r.id)}">Undo</a></td></tr>`; }).join('')
      : '<tr><td class="muted">Nothing saved yet.</td></tr>';
    $('#ci-more').textContent = v.savedWeek > v.saved.length ? `${v.savedWeek - v.saved.length} more this week` : '';
    $('#ci-on').checked = v.on; $('#ci-pics').checked = v.pictures; $('#ci-notion').checked = v.notion;
    if (document.activeElement !== $('#ci-thr')) $('#ci-thr').value = v.threshold; hint();
    const chans = [...new Set([...(v.dcChannels || []), ...v.channels])];
    $('#ci-chans').innerHTML = chans.length ? chans.map(c => `<label class="check"><input type="checkbox" data-ci-ch="${esc(c)}" ${v.channels.includes(c) ? 'checked' : ''}> #${esc(c)}</label>`).join('') : '<p class="muted" style="font-size:12px">Connect the Discord bot to pick channels.</p>';
    $('#ci-notion-st').innerHTML = !v.notion ? '' : !v.notionKey ? 'Add your Notion key in Settings first.' : !v.notionDb ? '<button class="small ghost" id="ci-mk">Make the Drops table in the clan hub</button>'
      : v.notionErr ? `Notion said: ${esc(v.notionErr)}` : v.notionPending ? `${v.notionPending} waiting to go to Notion` : 'Saving to the Drops table.';
    $('#ci-alias').innerHTML = v.aliases.length ? v.aliases.map(a => `<div class="alias"><span>${esc(a.from)} → <b>${esc(a.to)}</b></span><a class="lnk" data-ci-forget="${esc(a.kind)}|${esc(a.key)}">Forget</a></div>`).join('') : '<p class="muted" style="font-size:12px;margin:0">Nothing yet. Fixes you make are remembered here.</p>';
  }
  const old = R.intake; R.intake = (v) => { old?.(v); render(v); };
  if (data.intake) render(data.intake); else api.invoke('intake', {}).catch(() => {});
  const rules = (a) => api.invoke('intake', { op: 'rules', ...a }).then(render);

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ci]');
    if (b) {
      const c = b.closest('.rv'), id = c.dataset.id, ms = Date.now() - (shownAt[id] || Date.now());
      if (b.dataset.ci === 'fix' && !c.classList.contains('fixing')) { c.classList.add('fixing'); b.textContent = 'Save fix'; c.querySelector('.fx')?.focus(); return; }
      const fields = {}; if (c.classList.contains('fixing')) c.querySelectorAll('.fx').forEach(x => { if (x.dataset.k !== 'drop') fields[x.dataset.k] = x.value; });
      c.classList.add('gone');
      const r = await api.invoke('intake', { op: 'review', id, act: c.classList.contains('fixing') ? 'fix' : b.dataset.ci, fields, remember: c.querySelector('.ci-rem')?.checked, ms });
      toast(r?.ok === false ? r.msg : b.dataset.ci === 'no' ? 'Skipped. Not a record.' : c.classList.contains('fixing') ? 'Saved with your fix.' : `Saved to the clan records${V?.notion && V?.notionDb ? ' and Notion' : ''}.`);
      return;
    }
    const u = e.target.closest('[data-ci-undo]'); if (u) { const r = await api.invoke('intake', { op: 'undo', id: u.dataset.ciUndo }); toast(r?.msg || 'Undone.'); return; }
    const f = e.target.closest('[data-ci-forget]'); if (f) { const [kind, ...k] = f.dataset.ciForget.split('|'); api.invoke('intake', { op: 'forget', kind, key: k.join('|') }); return; }
    const o = e.target.closest('[data-ci-open]'); if (o) { api.invoke('openUrl', o.dataset.ciOpen); return; }
    if (e.target.closest('#ci-mk')) { const t = e.target.closest('#ci-mk'); t.disabled = true; t.textContent = 'Making it…'; const r = await api.invoke('intake', { op: 'notionTable' }); if (r?.ok === false) { toast(r.msg); t.disabled = false; t.textContent = 'Try again'; } else toast('Drops table made in the clan hub.'); return; }
    if (e.target.closest('#ci-paste-go')) {
      const t = $('#ci-paste').value.trim(); if (!t) return;
      const r = await api.invoke('intake', { op: 'paste', text: t });
      $('#ci-paste-out').textContent = !r?.found ? 'No drops found in that.' : `Found ${r.found}: ${r.saved} saved, ${r.queued} sent to review.`;
      if (r?.found) $('#ci-paste').value = '';
    }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'ci-on') rules({ on: e.target.checked });
    else if (e.target.id === 'ci-pics') rules({ pictures: e.target.checked });
    else if (e.target.id === 'ci-notion') rules({ notion: e.target.checked });
    else if (e.target.id === 'ci-thr') rules({ threshold: +e.target.value });
    else if (e.target.dataset?.ciCh != null) rules({ channels: [...document.querySelectorAll('[data-ci-ch]:checked')].map(x => x.dataset.ciCh) });
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'ci-thr') hint(); });
})();
