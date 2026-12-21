// Clan page (approved mock-up v2): Needs you on Overview, composers with a Discord preview on Events,
// Posted lately. Nothing posts until X presses Post on the confirm step.
(() => {
  const I = '../assets/today/';
  // ---------- Needs you (clan items from the shared list, plus next week's competitions) ----------
  const CLAN_KEYS = /^(rank|rules|promo|intake):/;
  function needs(list) {
    const box = $('#c-needs'); if (!box) return;
    const items = (list || []).filter(i => CLAN_KEYS.test(i.key));
    const comps = data.wom?.competitions || [];
    if (data.wom && !comps.some(c => !c.ended && !c.ongoing)) items.push({ key: 'week', sev: 2, title: "Next week's BOTW and SOTW aren't set", sub: 'Weeks start Sunday 8 PM Central. Burrow Buddy has picks ready.', actions: '<button class="small" data-csubgo="events" data-scrollto="wk-card">Set them up</button>' });
    const color = (sev) => sev <= 1 ? 'var(--bu-warn)' : sev <= 3 ? 'var(--bu-accent)' : 'var(--bu-ok)';
    box.innerHTML = items.length ? items.map(i => `<div class="need"><span class="need-bar" style="background:${color(i.sev)}"></span><div class="need-text"><b>${esc(i.title)}</b><span class="muted">${esc(i.sub || '')}</span></div><div class="need-act">${i.actions || ''}</div></div>`).join('')
      : '<div class="need-empty">Nothing in the clan needs you. Go get some kills.</div>';
    $('#c-needs-sub').textContent = items.length ? `${items.length} thing${items.length > 1 ? 's' : ''}` : '';
    const n = items.length, cc = $('#nav-ccount'); if (cc) { cc.textContent = n; cc.classList.toggle('hidden', !n || document.body.classList.contains('friend')); }
  }
  window.onNeeds = needs;
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-scrollto]'); if (t) setTimeout(() => document.getElementById(t.dataset.scrollto)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); });

  // ---------- composers ----------
  const TYPES = {
    announce: { label: 'Announcement', icon: 'qa-announce.png', sub: 'news for everyone', hook: 'announceWebhook', fields: ['title', 'text', 'everyone'] },
    event: { label: 'Event', icon: 'qa-event.png', sub: 'a time to show up', hook: 'eventsWebhook', fields: ['title', 'when', 'where', 'text', 'everyone'] },
    shout: { label: 'Shoutout', icon: 'qa-shout.png', sub: 'cheer someone on', hook: 'achievementsWebhook', fields: ['who', 'title', 'text'] },
    give: { label: 'Giveaway', icon: 'qa-give.png', sub: 'prizes and entries', hook: 'announceWebhook', fields: ['title', 'prize', 'ends', 'how', 'text', 'everyone'] },
    comp: { label: 'Competition', icon: 'qa-botw.png', sub: 'BOTW and SOTW', hook: null, fields: [] }
  };
  const LABELS = { title: 'Title', text: 'Message', when: 'When', where: 'Where', who: 'Who', prize: 'Prize', ends: 'Ends', how: 'How to enter' };
  const HINT = { title: '', text: 'Plain words work best. Discord markdown is fine.', when: 'e.g. Sat 7 PM Central', where: 'e.g. Clan Corp world 444', who: 'Their RSN or Discord name', prize: 'e.g. 10M of supplies', ends: 'e.g. Sunday 8 PM', how: 'React below to enter.' };
  let kind = 'announce', chans = [], draft = {};
  function types() {
    $('#cmp-types').innerHTML = Object.entries(TYPES).map(([k, t]) => `<button data-ctype="${k}" class="${k === kind ? 'on' : ''}"><img src="${I}${t.icon}" alt="">${t.label}<small>${t.sub}</small></button>`).join('');
  }
  function form() {
    const t = TYPES[kind];
    if (kind === 'comp') {
      $('#cmp-form').innerHTML = '<p class="muted" style="margin:0">Boss and Skill of the Week run through <b>Run next week</b> below: it makes the Wise Old Man competitions, posts the announcements with the banners and schedules the Discord events in one go.</p><button class="small" data-scrollto="wk-card">Go to Run next week</button>';
      $('#cmp-prev').innerHTML = ''; $('#cmp-post').classList.add('hidden'); $('#cmp-note').textContent = ''; return;
    }
    $('#cmp-post').classList.remove('hidden');
    const ch = chans.filter(c => c.hook === t.hook || (kind !== 'shout' && ['announceWebhook', 'eventsWebhook'].includes(c.hook)) || (kind === 'shout' && c.hook === 'achievementsWebhook'));
    const sel = draft.hook && ch.some(c => c.hook === draft.hook) ? draft.hook : t.hook;
    $('#cmp-form').innerHTML = t.fields.filter(f => f !== 'everyone').map(f => f === 'text'
      ? `<label>${LABELS[f]}<textarea data-cf="${f}" maxlength="3500" placeholder="${esc(HINT[f])}">${esc(draft[f] || '')}</textarea></label>`
      : `<label>${LABELS[f]}<input data-cf="${f}" maxlength="200" value="${esc(draft[f] || '')}" placeholder="${esc(HINT[f])}"></label>`).join('')
      + `<div class="two"><label>Channel<select data-cf="hook">${ch.map(c => `<option value="${c.hook}" ${c.hook === sel ? 'selected' : ''}>${esc(c.name)}${c.ready ? '' : ' (add its webhook first)'}</option>`).join('')}</select></label>
        ${t.fields.includes('everyone') ? `<label class="ck"><input type="checkbox" data-cf="everyone" ${draft.everyone ? 'checked' : ''}> Ping @everyone</label>` : ''}</div>`;
    draft.hook = sel; preview();
  }
  const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/\n/g, '<br>');
  function preview() {
    const d = draft, t = TYPES[kind], color = { announce: '#e0a35a', event: '#6fcf6f', shout: '#d1338f', give: '#ffd34d' }[kind];
    const fields = [kind === 'event' && d.when && ['When', d.when], kind === 'event' && d.where && ['Where', d.where], kind === 'give' && d.prize && ['Prize', d.prize], kind === 'give' && d.ends && ['Ends', d.ends], kind === 'give' && ['How to enter', d.how || 'React below to enter.']].filter(Boolean);
    const top = [d.everyone ? '<span class="ment">@everyone</span>' : '', kind === 'shout' && d.who ? `Shoutout to <b>${esc(d.who)}</b>!` : ''].filter(Boolean).join(' ');
    const chan = chans.find(c => c.hook === d.hook);
    $('#cmp-prev').innerHTML = `<span class="chn">${esc(chan?.name || '')}</span><div class="who"><img src="../assets/tray/tray32.png" alt=""><div><b>Burrow Buddy</b><span class="bot">APP</span><span class="dtime">Today at ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span></div></div>
      ${top ? `<div>${top}</div>` : ''}<div class="emb" style="--c:${color}">${d.title ? `<h5>${esc(d.title)}</h5>` : ''}${d.text ? `<p>${md(d.text)}</p>` : (!d.title ? '<p class="muted">Start typing on the left.</p>' : '')}
      ${fields.length ? `<div class="f">${fields.map(([k, v]) => `<div><b>${esc(k)}</b><br>${esc(v)}</div>`).join('')}</div>` : ''}</div>`;
    $('#cmp-note').textContent = chan && !chan.ready ? `Add the ${chan.name} webhook in Settings > Connections to post.` : '';
    $('#cmp-confirm').hidden = true;
  }
  function log(list) {
    const L = list || [];
    $('#cmp-log').innerHTML = L.length ? L.map(p => `<div class="lr"><img class="ic20" src="${I}${TYPES[p.kind]?.icon || 'qa-announce.png'}" alt=""><div>${esc(p.title)}<small>${esc(TYPES[p.kind]?.label || p.kind)} in ${esc(p.channel)}</small></div><span class="muted">${ago(p.at)}</span></div>`).join('') : '<p class="muted">Nothing yet. Posts you send from here show up in this list.</p>';
  }
  async function load() { const v = await api.invoke('clanPost'); chans = v?.channels || []; log(v?.posted); form(); }
  document.addEventListener('click', async (e) => {
    const ty = e.target.closest('[data-ctype]'); if (ty) { kind = ty.dataset.ctype; types(); form(); return; }
    if (e.target.closest('#cmp-post')) {
      const chan = chans.find(c => c.hook === draft.hook);
      if (!chan?.ready) { toast(`Add the ${chan?.name || 'channel'} webhook in Settings > Connections first.`); return; }
      if (!String(draft.title || draft.text || '').trim()) { toast('Write something first.'); return; }
      const c = $('#cmp-confirm'); c.hidden = false;
      c.innerHTML = `<b>Post this ${esc(TYPES[kind].label.toLowerCase())} in ${esc(chan.name)}${draft.everyone ? ' and ping @everyone' : ''}?</b> <span class="muted">It goes out right away.</span><div class="row" style="margin:8px 0 0"><button class="small" id="cmp-yes">Post it</button><button class="small ghost" id="cmp-no">Not yet</button></div>`;
      return;
    }
    if (e.target.closest('#cmp-no')) { $('#cmp-confirm').hidden = true; return; }
    if (e.target.closest('#cmp-yes')) {
      const b = e.target.closest('#cmp-yes'); b.disabled = true; b.textContent = 'Posting…';
      const r = await api.invoke('clanPost', { op: 'post', kind, ...draft });
      $('#cmp-confirm').innerHTML = `<span class="${r.ok ? '' : 'warnline'}">${esc(r.msg)}</span>`;
      if (r.ok) { log(r.posted); draft = { hook: draft.hook }; form(); $('#cmp-confirm').hidden = false; $('#cmp-confirm').innerHTML = `<span>${esc(r.msg)}</span>`; }
    }
  });
  document.addEventListener('input', (e) => {
    const f = e.target.closest('#cmp-form [data-cf]'); if (!f) return;
    draft[f.dataset.cf] = f.type === 'checkbox' ? f.checked : f.value; preview();
  });
  document.addEventListener('change', (e) => { const f = e.target.closest('#cmp-form [data-cf]'); if (f) { draft[f.dataset.cf] = f.type === 'checkbox' ? f.checked : f.value; preview(); } });
  // Today's "Post to the clan" shortcuts land here.
  window.openComposer = (k) => {
    const map = { announce: 'announce', event: 'event', shout: 'shout', give: 'give', botw: 'comp', sotw: 'comp' };
    kind = map[k] || 'announce'; types(); form();
    setTimeout(() => (kind === 'comp' ? $('#wk-card') : $('#cmp-card'))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };
  // 0.23.0 a draft Claude wrote (draft_clan_post) lands here, once. It is never posted from here without X pressing Post.
  const applyDraft = (d) => {
    if (!d?.id) return; let seen = ''; try { seen = localStorage.getItem('clan.claudeDraft') || ''; } catch {}
    if (seen === d.id || Date.now() - (d.at || 0) > 24 * 3600e3) return; try { localStorage.setItem('clan.claudeDraft', d.id); } catch {}
    kind = ['announce', 'event', 'shout', 'give'].includes(d.kind) ? d.kind : 'announce'; draft = { ...(d.draft || {}) }; types(); form();
    window.showClanSub?.('events'); toast('Claude wrote a draft. Read it over; nothing posts until you press Post.');
  };
  { const old = R.clanDraft; R.clanDraft = (d) => { old?.(d); applyDraft(d); }; }
  types(); load();
  if (data.clanDraft) setTimeout(() => applyDraft(data.clanDraft), 300);
  api.onData((topic) => { if (topic === 'wom') needs(window.__lastNeeds); });
  const on = window.onNeeds; window.onNeeds = (l) => { window.__lastNeeds = l; on(l); };
  if (typeof renderNeeds === 'function') renderNeeds();
})();
