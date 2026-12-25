// Clan, Intake: records Burrow Buddy wasn't sure about, with how sure it was of every part and Looks right, Fix or Not a record; what saved itself
// this week, with Undo; the rules; and a paste box. Nothing here goes to Discord.
(() => {
  if (!$('#csub-intake')) return;
  let V = null; const { draw } = window.Today, A = '../assets/clan/', shownAt = {}, CARDS = new Map(), GOING = new Set(); // a card's id → what was done to it and not sent yet
  const cs = (id) => { if (!CARDS.has(id)) CARDS.set(id, { fixing: false, remember: true, typed: {} }); return CARDS.get(id); };
  const at = (t) => { const d = new Date(t); return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { weekday: 'short' }); };
  const call = (a) => api.invoke('intake', a).then((r) => r || { ok: true }, () => ({ ok: false, msg: 'That did not work. Try again.' }));
  const act = (cls, attr, words) => `<button type="button" class="bu-${cls}" ${attr}>${words}</button>`;
  const from = (s) => (s.kind === 'paste' ? 'Pasted log' : `Discord, #${esc(s.channel || 'unknown')}${s.kind === 'picture' ? ', a picture' : ''}`);
  const icon = (f) => (f?.k === 'item' && f.id && V.icons?.[f.id] ? `<img class="px" src="${esc(V.icons[f.id])}" alt="">` : '');
  const sure = (p) => (p >= 85 ? 'ok' : p >= 65 ? 'warn' : 'bad');
  function part(f, s) {
    const val = s.typed[f.k] ?? f.val, name = `aria-label="${esc(f.label)}"`;
    const edit = !s.fixing || f.k === 'drop' ? `<b>${icon(f)}${esc(f.val)}</b>` : f.opts?.length ? `<select class="bu-field" data-k="${f.k}" ${name}>${f.opts.map((o) => `<option${o === val ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>` : `<input class="bu-field" data-k="${f.k}" ${name} value="${esc(f.val)}" maxlength="80">`;
    return `<div class="ci-part"><span>${esc(f.label)}</span><div>${edit}${f.why ? `<small>${esc(f.why)}</small>` : ''}</div><span class="bu-state" data-s="${sure(f.p)}">${f.p}%</span></div>`;
  }
  function why(r) {
    const low = [...r.fields].sort((a, b) => a.p - b.p)[0], n = r.fields.filter((f) => f.k === 'item').length; if (!low) return '';
    return `Least sure: ${low.label.toLowerCase().replace(/\?$/, '')}.${r.source.how === 'OCR' ? ' Read from the picture on this PC.' : ''}${n > 1 ? ` Found ${n} items in one message.` : ''}`;
  }
  function card(r, i) {
    const s = cs(r.id), q = r.source, notDrop = r.fields.some((f) => f.k === 'drop' && f.p < 50), first = i ? 'btn2' : 'btn';
    const btns = notDrop ? act(first, 'data-ci="no"', 'Not a record') + act('btn3', 'data-ci="ok"', 'It is a drop') : s.fixing ? act(first, 'data-ci="fix"', 'Save fix') + act('btn3', 'data-ci="stop"', "Don't fix") : act(first, 'data-ci="ok"', 'Looks right') + act('btn2', 'data-ci="fix"', 'Fix') + act('btn3', 'data-ci="no"', 'Not a record');
    return `<article class="ci-card" data-id="${esc(r.id)}" aria-label="${from(q)}, ${r.conf}% sure"><p class="cl-line"><b>${r.conf}% sure</b><span>${from(q)}${q.author ? `, posted by ${esc(q.author)}` : ''}, ${at(q.at || r.at)}</span>${q.url ? act('btn3', `data-ci-open="${esc(q.url)}"`, 'Open in Discord') : ''}</p>
      <p class="cl-quote noicon">${esc(q.text || 'No text.')}</p>${q.kind === 'picture' ? `<p>${q.ocrLine ? `It reads: <span class="noicon">${esc(q.ocrLine)}</span><br>` : ''}${esc(q.file || 'picture')}${q.how ? `, read by ${esc(q.how)}` : ''}</p>` : ''}
      <p>${esc(why(r))}</p>${r.fields.map((f) => part(f, s)).join('')}
      <div class="bu-acts">${btns}${s.fixing ? `<label class="bu-check"><input type="checkbox" data-ci-rem ${s.remember ? 'checked' : ''}><span>Remember this fix</span></label>` : ''}</div></article>`;
  }
  const queue = () => draw($('#ci-queue'), V.queue.length ? V.queue.map(card).join('') : `<p>${V.on ? "All caught up. Burrow Buddy will ask when it's unsure." : 'Intake is off. Turn it on in Rules.'}</p>`);
  function hint() {
    const t = +$('#ci-thr').value, all = V?.confs || []; $('#ci-thr-v').textContent = `${t}%`; $('#ci-thr').setAttribute('aria-valuetext', `${t}%`);
    $('#ci-thr-hint').textContent = all.length ? `At ${t}%, ${all.filter((c) => c < t).length} of this week's ${all.length} would come to you.` : 'Nothing read this week yet.';
  }
  function saved(r) {
    const g = (k) => r.fields.find((f) => f.k === k), it = g('item'), more = [g('boss')?.val, g('kc') && `kc ${g('kc').val}`, g('value')?.val].filter(Boolean).join(', ');
    const how = r.status === 'auto' ? r.source.how || (r.source.kind === 'paste' ? 'pasted' : `#${r.source.channel}`) : r.status === 'fixed' ? 'fixed by you' : 'checked by you';
    return `<tr data-id="${esc(r.id)}"><td>${icon(it)}<b>${esc(it?.val || 'No item')}</b>${more ? `<small>${esc(more)}</small>` : ''}</td><td>${esc(g('who')?.val || 'Nobody named')}</td><td data-num>${r.firstConf ?? r.conf}%</td><td>${esc(how)}<small>${at(r.savedAt || r.at)}${r.notion === 'done' ? ', in Notion' : ''}</small></td><td>${act('btn3', `data-ci-undo aria-label="Undo: ${esc(it?.val || 'this record')}"`, 'Undo')}</td></tr>`;
  }
  function render(v) {
    V = v; const n = v.queue.length, w = v.week, now = Date.now(), mins = Math.round((w.ms || 0) / 60e3), count = $('#ci-count'); count.textContent = n; count.hidden = !n;
    for (const id of [...CARDS.keys()]) if (!v.queue.some((r) => r.id === id)) CARDS.delete(id); for (const r of v.queue) shownAt[r.id] ||= now;
    const auto = v.savedWeek ? Math.round(100 * (w.auto || 0) / Math.max(1, w.read)) : 0;
    draw($('#ci-kpis'), [['compass', w.read, 'read this week'], ['clog', w.auto, `saved on their own${w.read ? ` (${auto}%)` : ''}`], ['poll', n, n === 1 ? 'needs you' : 'need you'], ['event', `${mins < 1 && w.ms ? 'under 1' : mins} min`, 'you spent reviewing']].map(([p, b, s]) => `<div><img class="px" src="${A}icons/${p}.png" alt=""><b>${b}</b><small>${s}</small></div>`).join(''));
    $('#ci-sub').textContent = n ? "Burrow Buddy wasn't sure about these. Press what's right; it learns from fixes." : ''; queue();
    $('#ci-saved-sub').textContent = `${v.threshold}% sure or more, last 7 days`;
    draw($('#ci-saved'), v.saved.length ? `<table class="bu-table"><thead><tr><th>Item</th><th>Who</th><th data-num>Sure</th><th>How</th><th></th></tr></thead><tbody>${v.saved.map(saved).join('')}</tbody></table>` : '<p>Nothing saved yet.</p>');
    $('#ci-more').textContent = v.savedWeek > v.saved.length ? `${v.savedWeek - v.saved.length} more this week` : '';
    rules(); draw($('#ci-alias'), v.aliases.length ? v.aliases.map((a) => `<p class="cl-line"><span class="noicon">${esc(a.from)} is <b>${esc(a.to)}</b></span>${act('btn3', `data-ci-forget="${esc(a.kind)}|${esc(a.key)}" aria-label="Forget ${esc(a.from)}"`, 'Forget')}</p>`).join('') : '<p>Nothing yet. Fixes you make are remembered here.</p>');
  }
  function rules() {
    const v = V, chans = [...new Set([...(v.dcChannels || []), ...v.channels])]; $('#ci-on').checked = v.on; $('#ci-pics').checked = v.pictures; $('#ci-notion').checked = v.notion;
    if (document.activeElement !== $('#ci-thr')) $('#ci-thr').value = v.threshold; hint();
    draw($('#ci-chans'), chans.length ? chans.map((c) => `<label class="bu-check"><input type="checkbox" data-ci-ch="${esc(c)}" ${v.channels.includes(c) ? 'checked' : ''}><span>#${esc(c)}</span></label>`).join('') : '<p>Connect the Discord bot to pick channels.</p>');
    for (const x of document.querySelectorAll('[data-ci-ch]')) x.checked = v.channels.includes(x.dataset.ciCh);
    const st = (s, words) => `<p><span class="bu-state" data-s="${s}">${esc(words)}</span></p>`;
    draw($('#ci-notion-st'), !v.notion ? '' : !v.notionKey ? `<p>Add your Notion key first. ${act('btn3', 'data-tab-go="settings"', 'Open Settings')}</p>` : !v.notionDb ? act('btn2', 'id="ci-mk"', 'Make the Drops table in the clan hub') : v.notionErr ? st('bad', `Notion said: ${v.notionErr}`) : v.notionPending ? st('run', `${v.notionPending} waiting to go to Notion`) : st('ok', 'Saving to the Drops table'));
  }
  const was = R.intake; R.intake = (v) => { was?.(v); if (v?.queue) { data.intake = v; render(v); } };
  forLeaders(() => { if (data.intake?.queue) render(data.intake); else api.invoke('intake', {}).catch(() => {}); });

  async function review(b, id, a) {
    const s = cs(id); if (GOING.has(id)) return;
    if (a === 'stop' || (a === 'fix' && !s.fixing)) { s.fixing = a === 'fix'; s.typed = {}; queue(); setTimeout(() => document.querySelector(`.ci-card[data-id="${CSS.escape(id)}"] ${s.fixing ? '[data-k]' : '[data-ci=fix]'}`)?.focus()); return; } // drawn when the mouse is up again
    const fields = {}; if (a === 'fix') for (const x of b.closest('.ci-card').querySelectorAll('[data-k]')) fields[x.dataset.k] = x.value;
    const i = V.queue.findIndex((r) => r.id === id); GOING.add(id);
    await working(b, async () => {
      const r = await call({ op: 'review', id, act: a, fields, remember: s.remember, ms: Date.now() - (shownAt[id] || Date.now()) });
      toast(r.ok === false ? r.msg : a === 'no' ? 'Skipped. Not a record.' : a === 'fix' ? 'Saved with your fix.' : `Saved to the clan records${V.notion && V.notionDb ? ' and Notion' : ''}.`);
    }, 'Saving…');
    GOING.delete(id); if (document.activeElement === document.body) (document.querySelectorAll('.ci-card')[i] || document.querySelector('.ci-card:last-child'))?.querySelector('[data-ci]')?.focus({ preventScroll: true }); // on to the next one
  }
  document.addEventListener('click', (e) => {
    const on = (s) => e.target.closest(s), b = on('#ci-queue [data-ci]'); if (b) return review(b, b.closest('.ci-card').dataset.id, b.dataset.ci);
    const u = on('[data-ci-undo]'); if (u) return working(u, async () => { const r = await call({ op: 'undo', id: u.closest('[data-id]').dataset.id }); toast(r.msg || 'Undone.'); }, 'Undoing…');
    const f = on('[data-ci-forget]'); if (f) return working(f, async () => { const [kind, ...k] = f.dataset.ciForget.split('|'), r = await call({ op: 'forget', kind, key: k.join('|') }); if (r.ok === false) toast(r.msg); });
    const o = on('[data-ci-open]'); if (o) return void api.invoke('openUrl', o.dataset.ciOpen);
    const m = on('#ci-mk'); if (m) return working(m, async () => { const r = await call({ op: 'notionTable' }); toast(r.ok === false ? r.msg : 'Drops table made in the clan hub.'); }, 'Making it…');
    const p = on('#ci-paste-go'); if (p) working(p, async () => {
      const text = $('#ci-paste').value; if (!text.trim()) { $('#ci-paste-out').textContent = 'Paste something first.'; return $('#ci-paste').focus(); }
      const r = await call({ op: 'paste', text: text.trim() }); $('#ci-paste-out').textContent = r.ok === false ? r.msg : !r.found ? 'No drops found in that.' : `Found ${r.found}: ${r.saved} saved, ${r.queued} sent to review.`;
      if (r.found && $('#ci-paste').value === text) $('#ci-paste').value = '';
    }, 'Reading…');
  });
  let sent = Promise.resolve(); // one change of the rules after the other, so an old answer can't undo a new choice
  const set = (a) => { sent = sent.then(() => call({ op: 'rules', ...a })).then((r) => { if (r.queue) render(r); else if (r.ok === false) { toast(r.msg); $('#ci-thr').value = V.threshold; rules(); } }); };
  document.addEventListener('change', (e) => {
    const t = e.target, on = t.checked; if (!V) return;
    if (t.id === 'ci-on') set({ on }); else if (t.id === 'ci-pics') set({ pictures: on }); else if (t.id === 'ci-notion') set({ notion: on }); else if (t.id === 'ci-thr') set({ threshold: +t.value });
    else if (t.dataset?.ciCh != null) set({ channels: [...document.querySelectorAll('[data-ci-ch]:checked')].map((x) => x.dataset.ciCh) });
    else if (t.matches('[data-ci-rem]')) cs(t.closest('.ci-card').dataset.id).remember = on;
    else if (t.matches('.ci-card select[data-k]')) cs(t.closest('.ci-card').dataset.id).typed[t.dataset.k] = t.value;
  });
  $('#ci-thr').addEventListener('input', hint);
})();
