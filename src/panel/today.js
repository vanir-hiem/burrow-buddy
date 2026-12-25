// Today: your account's side of the Space, Discord, and the timers, tasks and chores. The look is in today.css.
// Loads after panel.js and uses its helpers ($, esc, ago, num, short, hrs, data, R, api, showTab, toast, repaint).
(() => {
  const T = '../assets/today/', long = TodayWords.long, SEE = 'title="Open your account"';
  const img = (f, cls = 'px', alt = '') => `<img class="${cls}" src="${T}${f}" alt="${esc(alt)}">`;
  const pct = (a, b) => (b ? Math.max(0, Math.min(100, (100 * a) / b)) : 0);
  const meter = (p) => `<span class="bu-meter"><i style="width:${Math.max(0, Math.min(100, p)).toFixed(1)}%"></i></span>`;
  const plus = (n, d = 0) => (n == null ? '?' : `+${(+n).toFixed(d)}`);
  const NOW = new WeakMap(); // the same words again draw nothing: a selection, a hover and a picture stay as they are
  function draw(box, html) {
    if (!box || NOW.get(box) === html) return; NOW.set(box, html); repaint(box, html);
  }
  const act = (cls, attr, words) => `<button type="button" class="${cls}" ${attr}>${words}</button>`;
  // one figure over what it is, and one goal with how far it is
  const fig = (n, what, cls = '') => `<div><b${cls && ` class="${cls}"`} title="${esc(n)}">${esc(n)}</b><small title="${esc(what)}">${esc(what)}</small></div>`;
  const goal = (icon, name, right, p, attr = '') => `<${attr ? 'button type="button"' : 'div'} class="td-goal" ${attr}>${icon}<b title="${esc(name)}">${esc(name)}</b><span title="${esc(right)}">${esc(right)}</span>${p != null ? meter(p) : ''}</${attr ? 'button' : 'div'}>`;
  // 0.17.0: 'progress:quests' opens Progress and scrolls to that section (Quests, Achievement diaries)
  const goFe = (sub) => { const [t, at] = String(sub).split(':'); showTab('iron'); window.showIronSub?.(t);
    if (at) setTimeout(() => { const el = document.getElementById(at === 'quests' ? 'fe-quests' : at === 'diaries' ? 'fe-diary' : at === 'ca' ? 'fe-ca' : 'gains')?.closest('section'); el?.scrollIntoView({ behavior: 'smooth', block: 'start' }); el?.classList.add('flash'); setTimeout(() => el?.classList.remove('flash'), 1400); }, 80); };
  window.goFe = goFe;

  // ---------- your account ----------
  let pet = null, naming = false;
  function fe(v) {
    if (!v) return; const kind = v.type || 'ironman', helm = kind === 'regular' ? '<img class="px" src="../assets/clan/icons/hiscores.png" alt="">' : img('fe-helm.png', 'px', kind === 'ironman' ? 'Ironman' : '');
    if (!v.ready) {
      const why = Object.entries(v.errors || {}).map(([k, e]) => (k === 'setup' ? '' : `${k}: ${e}`)).filter(Boolean).join('. ');
      draw($('#q-iron-plate'), v.rsn ? `<button type="button" class="td-name" data-fego="overview" ${SEE}>${helm}<span title="${esc(v.rsn)}">${esc(v.rsn)}</span></button><p class="td-kind"><span>${why ? 'Not here yet' : 'Loading your account…'}</span></p>` : `<p class="td-kind"><span>No account yet.</span></p><div class="bu-acts">${act('bu-btn2', 'data-setacct', 'Add your account')}</div>`);
      draw($('#q-iron-body'), `<div>${why ? `<p>${esc(why)}</p>` : v.rsn ? '' : `<p>Your levels, goals and gains show here once Burrow Buddy knows your name in the game.</p>`}</div>`);
      return;
    }
    const wk = v.gains?.week || null, q = v.quests, sk = wk?.skills || [], boss = (wk?.bosses || [])[0], n = v.clog?.count ?? data.temple?.got ?? null, of = data.temple?.of || null, go = (sub) => `data-fego="${sub}" ${SEE}`;
    draw($('#q-iron-plate'), `<button type="button" class="td-name" data-fego="overview" ${SEE}>${helm}<span title="${esc(v.rsn)}">${esc(v.rsn)}</span></button>
      <p class="td-kind">${kind === 'ironman' ? img('fe-badge.png') : ''}<span title="${esc(TodayWords.account({ ...v, type: kind }))}">${esc(TodayWords.account({ ...v, type: kind }))}</span></p>
      <div class="td-figs">${fig(num(v.total), 'total level')}${fig(num(v.ehp), 'EHP')}${fig(num(v.ehb), 'EHB')}${fig(hrs(v.ttm), 'to max')}</div>`);
    draw($('#q-iron-body'), `<div><h3>Goals</h3><div class="td-goals">
        ${goal(img('g-maxcape.png'), 'Max cape', `${v.maxPct.toFixed(1)}%`, v.maxPct, go('skills'))}
        ${goal(img('g-quests.png'), 'Quests', q ? `${q.done} of ${q.total}` : 'Sync WikiSync', q ? pct(q.done, q.total) : null, go('progress:quests'))}
        ${goal(img('g-diaries.png'), 'Achievement diaries', v.diaryOf ? `${v.diaryDone} of ${v.diaryOf}` : 'Sync WikiSync', v.diaryOf ? pct(v.diaryDone, v.diaryOf) : null, go('progress:diaries'))}
        ${goal(img('g-clog.png'), 'Collection log', n == null ? 'Not known yet' : of ? `${num(n)} of ${num(of)}` : `${num(n)} slots`, n != null && of ? pct(n, of) : null, go('clog'))}</div></div>
      <div><div class="td-h"><h3>This week</h3>${act('bu-btn3', 'data-womup title="Ask Wise Old Man to check your account now"', 'Update Wise Old Man')}</div>${wk ? `<div class="td-wk">${fig(`+${short(wk.xp)}`, 'xp gained', 'g')}${fig(plus(wk.ehp, 1), 'EHP')}${fig(plus(wk.ehb, 1), 'EHB')}${fig(plus(sk.reduce((a, s) => a + (s.levels || 0), 0)), 'levels')}
        ${fig(plus(wk.clogs), 'clog slots')}${boss ? fig(`${num(boss.kills)} kc`, boss.name.replace(/^The /, '')) : fig('0', 'boss kills')}${fig(num(v.count99), '99s')}${fig(sk[0]?.name || '-', 'top skill')}</div>` : '<p>No gains yet. Press Update Wise Old Man after a session.</p>'}</div>
      <div>${petHtml()}</div>`);
  }
  function petHtml(name = true) { // name: where it can be named. The account page only shows it
    if (!pet) return '<h3>Latest pet</h3><p>No pet screenshots yet. RuneLite saves one in its Pets folder when you get one.</p>';
    const p = pet.pet, wiki = p.name ? `https://oldschool.runescape.wiki/images/${encodeURIComponent(p.name.replace(/ /g, '_'))}_(follower).png` : null;
    const art = wiki ? `<img src="${wiki}" alt="${esc(p.name)}" data-fallback="${p.shot ? 'shot' : 'pet'}">` : p.shot ? `<img class="shot" src="${p.shot}" alt="Pet screenshot">` : img('pet-fallback.png');
    return `<div class="td-h"><h3>Latest pet</h3>${!name || naming ? '' : act('bu-btn3', 'data-petname', p.name ? 'Rename' : 'Name it')}</div><div class="td-pet"><span title="${p.name ? 'Art from the OSRS Wiki, for your RuneLite pet screenshot' : 'Your RuneLite pet screenshot'}">${art}</span><div>
      ${name && naming ? `<form id="pet-form"><input class="bu-field" id="pet-in" maxlength="40" placeholder="For example Beaver" aria-label="The pet's name" value="${esc(p.name || '')}"><button type="submit" class="bu-btn2">Save</button></form>` : `${p.name ? `<b title="${esc(p.name)}">${esc(p.name)}</b>` : ''}<p>Got it ${ago(p.at)}</p><p>${pet.count} pet${pet.count === 1 ? '' : 's'} logged</p>`}</div></div>`;
  }
  const again = () => { if (data.account) fe(data.account); };
  function loadPet(arg) { return api.invoke('pet', arg).then(r => { pet = r?.pet ? r : null; again(); window.Fe?.render(); }); }
  function name(on) { naming = on; if (!on) $('#pet-in')?.blur(); again(); (on ? $('#pet-in') : $('[data-petname]'))?.focus(); if (on) $('#pet-in')?.select(); }
  document.addEventListener('submit', async (e) => { if (e.target.id !== 'pet-form') return; e.preventDefault(); const r = await api.invoke('pet', { name: $('#pet-in').value }).catch(() => null); if (!r) return toast("Couldn't save that."); pet = r.pet ? r : null; name(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && e.target.id === 'pet-in') { e.stopPropagation(); name(false); } });
  document.addEventListener('error', (e) => {
    const t = e.target; if (t.tagName !== 'IMG' || !t.dataset.fallback) return;
    const fb = t.dataset.fallback; delete t.dataset.fallback;
    t.src = fb === 'shot' && pet?.pet?.shot ? pet.pet.shot : T + 'pet-fallback.png'; t.classList.add(fb === 'shot' ? 'shot' : 'px');
  }, true);

  // ---------- Today avatar (own picture, GIF, video or .glb) ----------
  function avatar(r) {
    if (!r) return;
    const box = $('#fe-custom'), stage = $('#fe-stage');
    if (r.custom && r.kind === 'image') box.innerHTML = `<img src="${r.url}" alt="Your avatar">`;
    else if (r.custom && r.kind === 'video') box.innerHTML = `<video src="${r.url}" autoplay loop muted playsinline></video>`;
    else box.innerHTML = '';
    stage.classList.toggle('has-custom', !!box.innerHTML);
    $('#av-reset').classList.toggle('hidden', !r.custom);
    window.onAvatar?.(r);
  }
  async function remountModel(r) {
    // 0.12.0: your character stands here instead of the Blender model (unless you picked your own .glb)
    const av = r || await api.invoke('avatar'); if (!(av?.custom && av.kind === 'model') && window.mountFeChar && await window.mountFeChar()) return;
    window.unmountFeChar?.();
    const buf = await api.invoke('charModel'); const el = $('#char3d');
    el.querySelectorAll('canvas').forEach(c => c.remove()); el.classList.remove('failed');
    if (buf && window.mountCharacter) { try { window.mountCharacter(el, buf, { speed: document.body.classList.contains('calm') ? 0 : 0.4 }); } catch { el.classList.add('failed'); } } else el.classList.add('failed');
  }
  $('#av-pick').addEventListener('click', async (e) => {
    e.stopPropagation(); const r = await api.invoke('avatar', { op: 'pick' });
    if (r?.msg) toast(r.msg); if (!r?.ok) return; avatar(r); if (r.kind === 'model') remountModel(r);
  });
  $('#av-reset').addEventListener('click', async (e) => { e.stopPropagation(); const r = await api.invoke('avatar', { op: 'reset' }); avatar(r); remountModel(r); });
  api.invoke('avatar').then(avatar);
  window.TodayAvatar = { pick: () => $('#av-pick').click(), reset: () => $('#av-reset').click(), remount: remountModel };

  // ---------- Discord ----------
  const QA = [['announce', 'qa-announce.png', 'Announcement'], ['botw', 'qa-botw.png', 'Start BOTW'], ['sotw', 'qa-sotw.png', 'Start SOTW'], ['event', 'qa-event.png', 'Event'], ['shout', 'qa-shout.png', 'Shoutout'], ['give', 'qa-give.png', 'Giveaway']];
  const line = (pic, what, more, end, under = '') => `<div class="bu-row">${pic}<div title="${esc(what)}${more ? `, ${esc(more)}` : ''}"><span>${esc(what)}</span>${more ? ` <small>${esc(more)}</small>` : ''}${under}</div>${end ? `<span class="bu-quiet">${esc(end)}</span>` : ''}</div>`;
  const list = (rows) => `<div class="bu-rows td-list">${rows.join('')}</div>`, label = (words) => `<h4>${words}</h4>`;
  function dc(d) {
    d = d || data.discord; if (!d) return; const state = ClanWords.facts(d).discord, off = $('#q-dc-off'), open = $('#q-dc-open'), words = `Discord: ${state}. Open Clan`;
    off.hidden = state === 'Connected'; off.textContent = state; off.dataset.s = d.connected ? 'warn' : 'off'; open.title = state; if (open.getAttribute('aria-label') !== words) open.setAttribute('aria-label', words); // connected is only said when you point at it
    if (d.error && !d.connected) return draw($('#q-dc'), `<p class="bu-quiet">Not connected yet.</p><div class="bu-acts">${act('bu-btn2', 'data-tab-go="settings"', 'Connect')}</div>`);
    const w = data.wom || {}, now = Date.now();
    const comps = (w.competitions || []).filter(ClanWords.coming).map(c => {
      const start = Date.parse(c.startsAt) || 0, end = Date.parse(c.endsAt) || 0, live = ClanWords.live(c), top = c.top?.[0];
      return line(img(c.kind === 'SOTW' ? 'ev-sotw.png' : 'ev-botw.png'), `${c.kind}: ${c.title}`, [live && 'on now', top && `${top.name} leads with ${num(top.gained)}`].filter(Boolean).join(', '), live ? `ends ${until(end)}` : `starts ${until(start)}`, live && end > start ? meter(pct(now - start, end - start)) : '');
    });
    const evs = (d.events || []).filter(e => (e.end || e.start) > now).slice(0, 4).map(e => line(img('ev-bingo.png'), e.name, [e.start <= now && 'on now', e.interested && `${e.interested} interested`].filter(Boolean).join(', '), e.start > now ? when(e.start) : `ends ${until(e.end)}`));
    const ach = (w.achievements || []).slice(0, 2).map(a => line(img('lt-1.png'), a.who, a.name, ago(a.at)));
    const [bots, botWords, well] = ClanWords.bots(d), away = d.botsOffline || [], joined = ClanWords.count(d, 'joinsWeek'), look = (pic, n, what, cls = '', all = '') => `<div${all && ` title="${esc(all)}"`}>${img(pic)}${`<b${cls && ` class="${cls}"`}>${n}</b><small title="${esc(all || what)}">${what}</small>`}</div>`;
    draw($('#q-dc'), `<div class="td-figs td-game">${fig(d.online ?? '?', 'online')}${fig(d.memberCount ?? '?', 'members')}${fig(joined === '?' ? joined : `+${joined}`, 'this week')}</div>
      ${label('Post to the clan')}<div class="td-post">${QA.map(([k, i, l]) => act('bu-btn2', `data-compose="${k}"`, img(i) + l)).join('')}</div>
      ${label('Events')}${comps.length + evs.length ? list([...comps, ...evs]) : `<p class="bu-quiet">${ClanWords.noComps(w) || 'None scheduled. Boss and Skill of the Week next?'}</p>`}
      ${label('At a glance')}<div class="td-glance td-game">${look('gl-mod.png', ClanWords.count(d, 'modQueue'), 'mod reports')}${look('gl-new.png', joined, 'joined this week')}${look('gl-bots.png', bots, botWords, well ? 'g' : '', away.length ? `Offline: ${away.join(', ')}` : '')}</div>
      ${ach.length ? label('Latest from the clan') + list(ach) : ''}`);
  }
  const when = (t) => new Date(t).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });

  const Up = (s) => s.replace(/^./, c => c.toUpperCase());

  // a press on a panel opens its page, the buttons in it do their own thing
  document.addEventListener('click', (e) => {
    const t = e.target, b = t.closest('[data-compose],[data-fego],[data-petname],[data-womup],[data-setacct],#q-dc-open');
    if (b?.dataset.compose) { showTab('clan'); window.showClanSub?.('events'); window.openComposer?.(b.dataset.compose); return; }
    if (b?.dataset.fego) return goFe(b.dataset.fego);
    if (b?.dataset.petname != null) return name(true);
    if (b?.dataset.setacct != null) { showTab('settings'); showSet('osrs'); return; }
    if (b?.dataset.womup != null) { working(b, async () => { const r = await api.invoke('account', { updateWom: true }).catch(() => null); toast(r?.msg || (r?.ok ? 'Wise Old Man is up to date.' : "Couldn't reach Wise Old Man. Try again later.")); }, 'Updating…'); return; }
    if (!b && t.closest('button,a,input,select,textarea')) return;
    if (t.closest('#q-dc-card')) { showTab('clan'); window.showClanSub?.('overview'); }
  });

  // ---------- timers, tasks and chores ----------
  const ICON_OPTS = [['skills/farming.png', 'Farming'], ['skills/hunter.png', 'Hunter'], ['skills/herblore.png', 'Herblore'], ['skills/woodcutting.png', 'Woodcutting'], ['skills/crafting.png', 'Crafting'], ['icons/diary.png', 'Diary'], ['icons/event.png', 'Calendar']];
  let cropPics = null, mine = null, lists = null; // mine: your own timers while Manage is open. lists: the chores while Edit is
  const pic = (t) => { const id = t.item, g = cropPics?.[id]; return id && g && window.ItemIcon ? `<img src="${ItemIcon.draw(g, id)}" alt="">` : `<img src="../assets/clan/${esc(t.icon)}" alt="">`; };
  if (window.api) api.invoke('charIcons').then(g => { cropPics = g || {}; if (data.iron) timers(data.iron); }).catch(() => {});
  const ready = (t) => t.endAt && t.endAt <= Date.now(), field = (attr, rest) => `<input class="bu-field" ${attr} ${rest}>`;
  function timers(v) {
    if (mine) {
      for (const s of document.querySelectorAll('#timers [data-tf=icon]')) { const i = s.closest('[data-i]').dataset.i; mine[i] = { ...mine[i], icon: s.value }; } // repaint keeps typed words, not a picked picture
      const all = (v.patches || v.timers).filter(t => !t.custom);
      return draw($('#timers'), `<div class="bu-rows td-list">${all.map(t => `<div class="bu-row" data-id="${esc(t.id)}">${pic(t)}<label class="bu-check"><input type="checkbox" data-pon ${t.on ? 'checked' : ''}><span title="${esc(t.name)}">${esc(t.name)}</span></label>
          ${t.crops?.length > 1 ? `<select class="bu-field" data-pcrop aria-label="What is planted, ${esc(t.name)}">${t.crops.map(([n, mm]) => `<option value="${esc(n)}" ${n === t.crop ? 'selected' : ''}>${esc(n)}, ${long(mm)}</option>`).join('')}</select>` : `<span class="bu-quiet">${long(t.mins)}</span>`}</div>`).join('')}</div>
        ${label('Your own timers')}<div class="td-edit">${mine.map((t, i) => `<div data-i="${i}">${field('data-tf="name"', `value="${esc(t.name)}" maxlength="60" aria-label="Name"`)}<span>${field('data-tf="h" type="number"', `min="0" max="168" value="${Math.floor(t.mins / 60)}" aria-label="Hours"`)} h ${field('data-tf="m" type="number"', `min="0" max="59" value="${t.mins % 60}" aria-label="Minutes"`)} min</span>
          <select class="bu-field" data-tf="icon" aria-label="Picture">${ICON_OPTS.map(([f, l]) => `<option value="${f}" ${f === t.icon ? 'selected' : ''}>${l}</option>`).join('')}</select>${act('bu-btn3', 'data-tdel', 'Remove')}</div>`).join('')}</div>
        <div class="bu-acts">${act('bu-btn2', 'data-tsave', 'Save your timers')}${act('bu-btn3', 'data-addtimer', 'Add your own')}${act('bu-btn3', 'data-reset="timers"', 'Back to the defaults')}</div>`);
    }
    draw($('#timers'), v.timers.length ? list(v.timers.map(t => {
      const left = t.endAt ? t.endAt - Date.now() : null, done = ready(t), full = ((t.variant && t.variants ? t.variants[t.variant] : t.mins) || t.mins) * 60e3, crop = t.variant || t.crop;
      const words = [crop && crop !== t.name && crop, done ? 'ready' : t.endAt ? `${long(left / 60e3)} left, at ${new Date(t.endAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : long(t.mins), t.source && t.endAt && `from ${t.source}`].filter(Boolean).join(', ');
      return `<div class="bu-row" data-id="${esc(t.id)}">${pic(t)}<div title="${esc(`${t.name}, ${words}`)}"><b>${esc(t.name)}</b> <small${done ? ' class="bu-state" data-s="ok"' : ''}>${esc(Up(words))}</small>${t.endAt && !done ? meter(100 - (left / full) * 100) : ''}</div>
        <div class="bu-acts">${done ? act('bu-btn2', `data-tstop="${esc(t.id)}"`, 'Done') : `${t.endAt ? act('bu-btn3', `data-tstop="${esc(t.id)}"`, 'Clear') : ''}${act('bu-btn2', `data-tstart="${esc(t.id)}"`, t.endAt ? 'Restart' : 'Start')}`}</div></div>`;
    })) : '<p class="bu-quiet">No timers on Today. Press Manage to pick some.</p>');
  }
  const KINDS = [['daily', 'Daily', 'resets at 6 PM Central'], ['weekly', 'Weekly', 'resets Tuesday at 6 PM Central']], left = (v) => (v.daily || []).filter(c => !c.done).length;
  function chores(v) {
    const box = $('#chores'); if (!box.children.length) box.innerHTML = KINDS.map(() => '<div></div>').join(''); // a box for each list. An open editor is only drawn when its box is empty: new data has nothing for it
    KINDS.forEach(([k, name, resets], at) => { const part = box.children[at]; if (!lists || !part.children.length) draw(part, chore(v, k, name, resets)); });
  }
  function chore(v, k, name, resets) {
    if (lists) return `${label(name)}<div class="td-edit">${lists[k].map((c, i) => `<div data-i="${k}${i}">${field('data-cf="name"', `value="${esc(c.name)}" maxlength="60" aria-label="Chore"`)}${field('data-cf="why"', `value="${esc(c.why || '')}" maxlength="120" placeholder="Why (optional)" aria-label="Note"`)}${act('bu-btn3', 'data-cdel', 'Remove')}</div>`).join('')}</div>
      <div class="bu-acts">${act('bu-btn2', `data-csave="${k}"`, 'Save list')}${act('bu-btn3', `data-addchore="${k}"`, 'Add a chore')}${act('bu-btn3', `data-reset="${k}"`, 'Back to the defaults')}</div>`;
    const all = v[k] || [], done = all.filter(c => c.done).length;
    return `${label(`${name}, ${all.length ? `${done} of ${all.length} done, ` : ''}${resets}`)}${all.map(c => `<label class="bu-check"><input type="checkbox" data-chore="${esc(c.id)}" data-kind="${k}" ${c.done ? 'checked' : ''}><span>${esc(c.name)}${c.why ? ` <small>${esc(c.why)}</small>` : ''}</span></label>`).join('') || '<p class="bu-quiet">Nothing here. Press Edit to add some.</p>'}`;
  }
  document.addEventListener('change', async (e) => { const id = e.target.closest('#timers [data-id]')?.dataset.id; if (!id) return;
    const patch = e.target.matches('[data-pon]') ? { id, on: e.target.checked } : e.target.matches('[data-pcrop]') ? { id, crop: e.target.value } : null; if (patch) R.iron(data.iron = await api.invoke('iron', { patch })); });
  // Whichever tab is first opens by default
  const TT = { timers: 'Timers', tasks: 'Tasks', chores: 'Chores' }, box = $('#ttabs'), hand = $('#tt-edit');
  let order = Object.keys(TT), cur = null, drag = null;
  try { const o = JSON.parse(localStorage.getItem('bb.ttOrder') || 'null'); if (Array.isArray(o) && o.length === 3 && o.every(k => TT[k])) order = o; } catch {}
  function tabs() {
    cur ||= order[0]; const v = data.iron, n = (v?.timers || []).filter(ready).length, c = { timers: n ? `${n} ready` : '', tasks: data.runelite?.slayer?.task ? '1' : '', chores: !v?.daily ? '' : left(v) ? `${left(v)} left` : 'done' };
    for (const [i, k] of order.entries()) {
      const b = box.querySelector(`[data-tt="${k}"]`) || Object.assign(document.createElement('button'), { type: 'button', className: 'bu-tab', draggable: true }); b.dataset.tt = k;
      const words = TT[k] + (c[k] ? ` ${c[k]}` : ''); if (b.textContent !== words) b.textContent = words; b.setAttribute('aria-current', k === cur); b.title = i ? 'Drag to reorder. The first tab opens by default.' : 'Opens first. Drag to reorder.';
      if (box.querySelectorAll('[data-tt]')[i] !== b) box.insertBefore(b, box.querySelectorAll('[data-tt]')[i] || null); // kept: the thread and the focus stay on it
    }
    document.querySelectorAll('[data-tpane]').forEach(p => { p.hidden = p.dataset.tpane !== cur; });
    const on = !!(mine || lists); hand.hidden = cur === 'tasks'; hand.textContent = on ? 'Done' : cur === 'timers' ? 'Manage' : 'Edit'; hand.setAttribute('aria-pressed', on);
  }
  const paint = (v) => { if (!v?.timers) return; timers(v); chores(v); tabs(); };
  const own = () => data.iron.timers.filter(t => t.custom).concat((data.iron.patches || []).filter(t => t.custom && !data.iron.timers.some(x => x.id === t.id))), saved = () => ({ daily: [...data.iron.daily], weekly: [...data.iron.weekly] });
  const edit = (on) => {
    mine = on && cur === 'timers' ? own() : null; lists = on && cur === 'chores' ? saved() : null;
    document.activeElement?.closest('#timers,#chores') && hand.focus(); $('#timers').innerHTML = $('#chores').innerHTML = ''; NOW.delete($('#timers')); NOW.delete($('#chores')); paint(data.iron);
  };
  // Out of Manage or Edit: words that are not saved are asked about first
  const words = (m, l) => JSON.stringify(m ? m.map((t) => [t.name, t.mins, t.icon]) : KINDS.map(([k]) => l[k].filter((c) => c.name.trim()).map((c) => [c.name, c.why || ''])));
  const unsaved = () => { if (mine) readTimers(); else if (lists) readChores(); else return false; return words(mine, lists) !== words(mine && own(), saved()); }, sureToLeave = () => sure('Leave without saving? What you changed here is lost.', 'Leave');
  const tab = async (k) => { if (k === cur || (unsaved() && !await sureToLeave())) return; cur = k; if (mine || lists) edit(false); tabs(); };
  function put(k, before) { const first = order[0]; order = order.filter(x => x !== k); order.splice(before, 0, k); try { localStorage.setItem('bb.ttOrder', JSON.stringify(order)); } catch {} if (order[0] !== first) toast(`${TT[order[0]]} opens first now.`); tabs(); }
  box.addEventListener('click', (e) => { const t = e.target.closest('[data-tt]'); if (t) tab(t.dataset.tt); });
  box.addEventListener('contextmenu', (e) => { const k = e.target.closest('[data-tt]')?.dataset.tt; if (!k || k === order[0]) return; e.preventDefault(); const r = e.target.getBoundingClientRect(); floatMenu([[`Open ${TT[k]} first`, () => put(k, 0)]], e.clientX || r.left, e.clientY || r.bottom); });
  box.addEventListener('dragstart', (e) => { drag = e.target.closest?.('[data-tt]')?.dataset.tt; e.stopPropagation(); });
  box.addEventListener('dragover', (e) => { if (!drag) return; e.preventDefault(); e.stopPropagation(); const t = e.target.closest('[data-tt]'); box.querySelectorAll('[data-tt]').forEach(x => x.classList.toggle('over', x === t && x.dataset.tt !== drag)); });
  const clear = () => { drag = null; box.querySelectorAll('.over').forEach(x => x.classList.remove('over')); };
  box.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); const t = e.target.closest('[data-tt]'), k = drag; clear(); if (!t || !k || t.dataset.tt === k) return; put(k, order.filter(x => x !== k).indexOf(t.dataset.tt) + (e.offsetX > t.clientWidth / 2 ? 1 : 0)); });
  box.addEventListener('dragend', clear);
  { const o = R.iron; R.iron = (v) => { o(v); paint(v); }; }
  { const o = R.runelite; R.runelite = (v) => { o?.(v); tabs(); }; }
  tabs(); setInterval(() => { if (data.iron && $('#tab-home').classList.contains('on') && !document.hidden) { if (!mine) timers(data.iron); tabs(); } }, 30e3);

  const typed = (row, f) => row.querySelector(`[data-${f}]`).value;
  const readTimers = () => { mine = [...document.querySelectorAll('#timers [data-i]')].map(r => ({ ...mine[r.dataset.i], name: typed(r, 'tf=name'), mins: (+typed(r, 'tf=h') || 0) * 60 + (+typed(r, 'tf=m') || 0), icon: typed(r, 'tf=icon') })); };
  const readChores = () => { for (const [k] of KINDS) lists[k] = [...document.querySelectorAll(`#chores [data-i^="${k}"]`)].map(r => ({ ...lists[k][r.dataset.i.slice(k.length)], name: typed(r, 'cf=name'), why: typed(r, 'cf=why') })); };
  const redo = (box, fn) => { NOW.delete(box); box.innerHTML = ''; fn(data.iron); }; // from what was just read: nothing typed is lost
  // k: the chore list that was saved or put back. Only that one is drawn anew, and the editor stays open
  async function send(b, what, said, k) {
    const sent = k && JSON.stringify(lists[k]), v = await working(b, () => api.invoke('iron', { edit: what }).catch(() => null)); if (!v?.timers) return toast("Couldn't save that.");
    data.iron = v;
    if (!k) { if (mine) edit(false); } else if (lists) {
      readChores(); // you may have typed on while it saved: those words stay
      if (what.reset || JSON.stringify(lists[k]) === sent) {
        lists[k] = [...v[k]]; const part = $('#chores').children[KINDS.findIndex(([x]) => x === k)], at = document.activeElement, was = part.contains(at) && markOf(at);
        redo(part, chores); was && [...part.querySelectorAll('input,button')].find((x) => markOf(x) === was)?.focus({ preventScroll: true });
      }
    }
    R.iron(v); toast(said);
  }
  hand.addEventListener('click', async () => { if (data.iron && !(unsaved() && !await sureToLeave())) edit(!(mine || lists)); });
  $('#timercard').addEventListener('click', async (e) => {
    const t = e.target.closest('[data-addtimer],[data-tdel],[data-tsave],[data-reset],[data-addchore],[data-cdel],[data-csave]'); if (!t || t.getAttribute('aria-disabled') === 'true') return; const d = t.dataset, row = t.closest('[data-i]'); if (mine) readTimers(); if (lists) readChores();
    if (d.addtimer != null) { mine.push({ id: '', name: 'New timer', mins: 60, icon: 'skills/farming.png' }); redo($('#timers'), timers); const f = [...document.querySelectorAll('#timers [data-tf=name]')].at(-1); f.focus(); f.select(); }
    if (d.tdel != null) { mine.splice(row.dataset.i, 1); redo($('#timers'), timers); $('[data-addtimer]').focus(); }
    if (d.tsave != null) send(t, { timers: mine.map(({ id, name, mins, icon }) => ({ id, name, mins, icon })) }, 'Timers saved');
    if (d.reset) { if (!await sure(`Back to the default ${d.reset === 'timers' ? 'timers' : `${d.reset} chores`}? Your own ones are taken off the list.`, 'Back to the defaults')) return; send(t, { reset: d.reset }, 'Back to the defaults', lists && d.reset); }
    if (d.addchore) { lists[d.addchore].push({ id: '', name: '', why: '' }); redo($('#chores'), chores); [...document.querySelectorAll(`#chores [data-i^="${d.addchore}"] [data-cf=name]`)].at(-1).focus(); }
    if (d.cdel != null) { const k = row.dataset.i.replace(/\d+$/, ''); lists[k].splice(row.dataset.i.slice(k.length), 1); redo($('#chores'), chores); $(`[data-addchore=${k}]`).focus(); }
    if (d.csave) send(t, { [d.csave]: lists[d.csave].filter(c => c.name.trim()).map(({ id, name, why }) => ({ id, name, why })) }, 'Saved', d.csave);
  });
  // "Open timers" in the list of what needs you
  async function openTimers() { if (!TodayGrid.has('timers')) return toast('Timers are not on Today. "Add a panel" brings them back.'); await tab('timers'); if (cur !== 'timers') return; TodayGrid.see('timers'); $('#timers button')?.focus({ preventScroll: true }); }

  window.Today = { fe, dc, draw, meter, fig, goal, long, openTimers, pet: () => petHtml(false) };
  // the collection log total arrives with TempleOSRS, after the account
  { const o = R.temple; R.temple = (v) => { o?.(v); again(); }; }
  api.onData((topic) => { if (topic === 'wom') dc(); if (topic === 'moments') loadPet(); });
  loadPet();
  setInterval(() => { if ($('#tab-home').classList.contains('on') && !document.hidden) dc(); }, 60e3); // "in 3 h" and "20 h ago" move along
  // panel.js may have rendered before this file loaded
  paint(data.iron); again(); dc();
})();
