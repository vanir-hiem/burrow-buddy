// Today page (approved mock-up v7): Adventurer strip, Discord and Jellyfin cards, editable farm timers and chores.
// Loads after panel.js and uses its helpers ($, esc, ago, num, short, hrs, data, R, api, showTab, toast).
(() => {
  const T = '../assets/today/';
  const img = (f, cls = 'px', alt = '') => `<img class="${cls}" src="${T}${f}" alt="${esc(alt)}">`;
  const pct = (a, b) => (b ? Math.max(0, Math.min(100, (100 * a) / b)) : 0);
  const pb = (p) => `<div class="pb"><i style="width:${p.toFixed(1)}%"></i></div>`;
  const plus = (n, d = 0) => (n == null ? '?' : `+${(+n).toFixed(d)}`);
  // 0.17.0: 'progress:quests' opens Progress and scrolls to that section (Quests, Achievement diaries)
  const goFe = (sub) => { const [t, at] = String(sub).split(':'); showTab('iron'); window.showIronSub?.(t);
    if (at) setTimeout(() => { const el = document.getElementById(at === 'quests' ? 'fe-quests' : at === 'diaries' ? 'fe-diary' : at === 'ca' ? 'fe-ca' : 'gains')?.closest('.card'); el?.scrollIntoView({ behavior: 'smooth', block: 'start' }); el?.classList.add('flash'); setTimeout(() => el?.classList.remove('flash'), 1400); }, 80); };
  window.goFe = goFe;

  // ---------- Adventurer strip ----------
  let pet = null;
  function fe(v) {
    if (!v?.ready) return;
    const wk = v.gains?.week || null, q = v.quests, sk = wk?.skills || [];
    const goal = (icon, name, right, p, sub) => `<div class="fe-goal${sub ? ' link' : ''}"${sub ? ` data-fego="${sub}" title="Open your account"` : ''}>${img(icon)}<div><div class="t"><b>${name}</b><span>${right}</span></div>${p != null ? pb(p) : ''}</div></div>`;
    const levels = sk.reduce((a, s) => a + (s.levels || 0), 0);
    const topBoss = (wk?.bosses || [])[0];
    const tiles = [
      [wk ? `+${short(wk.xp)}` : '?', 'xp gained', 'g'],
      [plus(wk?.ehp, 1), 'EHP'], [plus(wk?.ehb, 1), 'EHB'], [plus(levels), 'levels'],
      [plus(wk?.clogs), 'clog slots'], topBoss ? [num(topBoss.kills), `${topBoss.name} kc`] : ['0', 'boss kills'],
      [num(v.count99), '99s'], [sk[0] ? sk[0].name : '-', 'top skill']
    ];
    $('#q-iron-body').innerHTML = `
      <div class="fe-a"><div class="fe-name">${img('fe-helm.png', 'px helm', 'Ironman')}<b>${esc(v.rsn)}</b></div>
        <span class="fe-tag">${img('fe-badge.png')}${esc(v.type === 'ironman' ? 'Ironman' : v.type)} · Combat ${v.combat ?? '?'}</span>
        <div class="fe-stats"><div><b>${num(v.total)}</b><span>total</span></div><div><b>${num(v.ehp)}</b><span>EHP</span></div><div><b>${num(v.ehb)}</b><span>EHB</span></div><div><b>${v.ttm == null ? '?' : Math.round(v.ttm).toLocaleString() + 'h'}</b><span>to max</span></div></div></div>
      <div class="fe-b"><div class="sec-h">Goals</div><div class="fe-goals">
        ${goal('g-maxcape.png', 'Max cape', `${v.maxPct.toFixed(1)}%`, v.maxPct, 'skills')}
        ${q ? goal('g-quests.png', 'Quests', `${q.done} / ${q.total}`, pct(q.done, q.total), 'progress:quests') : goal('g-quests.png', 'Quests', 'sync WikiSync', null, 'progress:quests')}
        ${v.diaryOf ? goal('g-diaries.png', 'Achievement diaries', `${v.diaryDone} / ${v.diaryOf} tiers`, pct(v.diaryDone, v.diaryOf), 'progress:diaries') : goal('g-diaries.png', 'Achievement diaries', 'sync WikiSync', null, 'progress:diaries')}
        ${clogGoal(v)}
      </div></div>
      <div class="fe-a2"><div class="fe-wk"><div class="wkh">This week <span>since Wed reset</span></div><div class="wkg">
        ${wk ? tiles.map(([b, s, c]) => `<div><b class="${c || ''}">${esc(String(b))}</b><span>${esc(s)}</span></div>`).join('') : '<p class="muted" style="grid-column:1/-1;margin:0">No gains yet. Hit Update WOM after a session.</p>'}</div></div></div>
      <div class="fe-b2" id="fe-pet">${petHtml()}</div>`;
  }
  // 0.19.1: the collection log gets a bar too, out of the log's total from TempleOSRS (no total known: slots only, like before)
  function clogGoal(v) {
    const goal = (icon, name, right, p, sub) => `<div class="fe-goal${sub ? ' link' : ''}"${sub ? ` data-fego="${sub}" title="Open your account"` : ''}>${img(icon)}<div><div class="t"><b>${name}</b><span>${right}</span></div>${p != null ? pb(p) : ''}</div></div>`;
    const n = v.clog?.count ?? data.temple?.got ?? null, of = data.temple?.of || null;
    return goal('g-clog.png', 'Collection log', n == null ? '? slots' : of ? `${num(n)} / ${num(of)} slots` : `${num(n)} slots`, n != null && of ? pct(n, of) : null, 'clog');
  }
  function petHtml() {
    return '<div class="sec-h">Latest pet</div>' + petBox();
  }
  function petBox() {
    if (!pet) return '<div class="pet"><div class="petinfo"><div class="pt"><b>Latest pet</b></div><div class="psub">No pet screenshots yet. RuneLite saves one in its Pets folder when you get one. Burrow Buddy is manifesting.</div></div></div>';
    const p = pet.pet, wiki = p.name ? `https://oldschool.runescape.wiki/images/${encodeURIComponent(p.name.replace(/ /g, '_'))}_(follower).png` : null;
    const art = wiki ? `<img src="${wiki}" alt="${esc(p.name)}" data-fallback="${p.shot ? 'shot' : 'pet'}">` : p.shot ? `<img class="shot" src="${p.shot}" alt="Pet screenshot">` : img('pet-fallback.png');
    return `<div class="pet"><div class="petstage">${art}</div><div class="petinfo"><div class="pt"><b>Latest pet</b><span>${pet.count} pet${pet.count === 1 ? '' : 's'} logged</span></div>
      <div class="pname">${p.name ? esc(p.name) : '<button class="small ghost" data-petname>Name it</button>'}</div>
      <div class="psub">Got it ${ago(p.at)}</div>
      <div class="psrc">${p.name ? 'Art: OSRS Wiki · ' : ''}from your RuneLite pet screenshot${p.name ? ' · <a class="lnk" data-petname>rename</a>' : ''}</div></div></div>`;
  }
  function loadPet(arg) { api.invoke('pet', arg).then(r => { pet = r?.pet ? r : null; const el = $('#fe-pet'); if (el) el.innerHTML = petHtml(); }); }
  document.addEventListener('error', (e) => {
    const t = e.target; if (t.tagName !== 'IMG' || !t.dataset.fallback) return;
    const fb = t.dataset.fallback; delete t.dataset.fallback;
    t.src = fb === 'shot' && pet?.pet?.shot ? pet.pet.shot : T + 'pet-fallback.png'; if (fb === 'shot') t.classList.add('shot'); else t.classList.add('px');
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

  // ---------- Discord card ----------
  const QA = [['announce', 'qa-announce.png', 'Announcement'], ['botw', 'qa-botw.png', 'Start BOTW'], ['sotw', 'qa-sotw.png', 'Start SOTW'], ['event', 'qa-event.png', 'Event'], ['shout', 'qa-shout.png', 'Shoutout'], ['give', 'qa-give.png', 'Giveaway']];
  function dc(d) {
    d = d || data.discord; if (!d) return;
    $('#q-dc-sub').innerHTML = d.error && !d.connected ? '' : `<span class="pill ${d.connected ? 'on' : ''}">${d.connected ? 'connected' : 'offline'}</span>`;
    if (d.error && !d.connected) { $('#q-dc').innerHTML = `<p class="muted" style="margin:0">Not connected yet. <a class="lnk" data-tab-go="settings">Connect</a></p>`; return; }
    const w = data.wom || {}, now = Date.now();
    const comps = (w.competitions || []).filter(c => !c.ended).map(c => {
      const start = Date.parse(c.startsAt) || 0, end = Date.parse(c.endsAt) || 0, live = c.ongoing;
      return `<div class="li"><span class="ic">${img(c.kind === 'SOTW' ? 'ev-sotw.png' : 'ev-botw.png')}</span><div class="tx">${live ? '<span class="live">LIVE</span> ' : ''}${esc(c.kind)}: ${esc(c.title)}${c.top?.[0] ? `<small>${esc(c.top[0].name)} leads, ${num(c.top[0].gained)}</small>` : ''}${live && end > start ? `<div class="evbar"><i style="width:${pct(now - start, end - start).toFixed(0)}%"></i></div>` : ''}</div><span class="w">${live ? `ends ${until(end)}` : `starts ${until(start)}`}</span></div>`;
    });
    const evs = (d.events || []).filter(e => (e.end || e.start) > now).slice(0, 4).map(e => `<div class="li"><span class="ic">${img('ev-bingo.png')}</span><div class="tx">${e.start <= now ? '<span class="live">LIVE</span> ' : ''}${esc(e.name)}${e.interested ? `<small>${e.interested} interested</small>` : ''}</div><span class="w">${e.start > now ? when(e.start) : `ends ${until(e.end)}`}</span></div>`);
    const ach = (w.achievements || []).slice(0, 2).map(a => `<div class="li"><span class="ic">${img('lt-1.png')}</span><div class="tx">${esc(a.who)} ${esc(a.name)}</div><span class="w">${ago(a.at)}</span></div>`);
    const bots = d.botsOffline || [], mods = (d.modQueue || []).length;
    $('#q-dc').innerHTML = `<div class="stat3"><div><b>${d.online ?? '?'}</b><span>online</span></div><div><b>${d.memberCount ?? '?'}</b><span>members</span></div><div><b>+${(d.joinsWeek || []).length}</b><span>this week</span></div></div>
      <div class="label">Post to the clan</div><div class="qa">${QA.map(([k, i, l]) => `<button data-compose="${k}">${img(i)}${l}</button>`).join('')}</div>
      <div class="label">Events</div>${[...comps, ...evs].join('') || '<div class="li muted">No events scheduled. BOTW and SOTW next?</div>'}
      <div class="label">At a glance</div><div class="glance"><div><span>${img('gl-mod.png')}</span><b>${mods}</b><small>mod reports</small></div><div><span>${img('gl-new.png')}</span><b>${(d.joinsWeek || []).length}</b><small>joined this week</small></div><div><span>${img('gl-bots.png')}</span><b class="${bots.length ? 'bad' : 'ok'}">${bots.length ? bots.length + ' off' : 'all'}</b><small>bots online</small></div></div>
      ${ach.length ? `<div class="label">Latest from the clan</div>${ach.join('')}` : ''}
      <div class="more">Open Clan page ›</div>`;
  }
  const until = (t) => { const m = Math.round((t - Date.now()) / 60e3); if (m < 60) return `in ${Math.max(1, m)} min`; const h = Math.round(m / 60); return h < 48 ? `in ${h} h` : `in ${Math.round(h / 24)} days`; };
  const when = (t) => new Date(t).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });

  // ---------- Jellyfin card ----------
  function jf(m) {
    m = m || data.media; if (!m) return;
    const np = m.nowPlaying || [], pend = m.pending || [], rec = m.recent || [];
    $('#q-jf-sub').innerHTML = `<span class="pill ${np.length ? 'on' : ''}">${np.length} of 2 streams</span>`;
    const sess = np.slice(0, 3).map(p => `<div class="sess"><div class="li"><span class="ic">📺</span><div class="tx">${esc(p.user)} <small>${esc(p.title)}${p.client ? ` · ${esc(p.client)}` : ''}${p.paused ? ' · paused' : ''}</small>${p.pct != null ? `<div class="evbar"><i style="width:${p.pct}%;background:var(--bu-accent)"></i></div>` : ''}</div>
      ${p.id ? `<span class="acts"><button class="small ghost" data-tmsg="${esc(p.id)}">Message</button></span>` : ''}</div>
      <div class="msgbox" id="tm-${esc(p.id)}" hidden><input data-jftext="${esc(p.id)}" maxlength="300" placeholder="Pops up on ${esc(p.user)}'s screen…"><button class="small" data-jfsend="${esc(p.id)}">Send</button><span class="muted" data-jfnote="${esc(p.id)}"></span></div></div>`).join('');
    const reqs = pend.slice(0, 3).map(r => `<div class="li req"><span class="ic"><span class="mini">${esc((r.title || '?')[0])}</span></span><div class="tx">${esc(r.title)} <small>${r.type === 'tv' ? 'series' : 'movie'} · ${esc(r.who || 'someone')}</small></div><span class="acts"><button class="small" data-approve="${r.id}">Approve</button><button class="small ghost" data-decline="${r.id}">Deny</button></span></div>`).join('');
    const top = rec[0];
    const hero = top ? `<div class="jhero">${top.poster ? `<img class="jposter" src="${top.poster}" alt="">` : `<div class="jposter none">${top.type === 'Movie' ? '🎬' : '📺'}</div>`}
      <div><b>${esc(top.series || top.name)}</b><div class="muted" style="font-size:12px">${top.type === 'Movie' ? 'Movie' : `${esc(top.se || '')} ${esc(top.name)}`}${top.year ? ` · ${top.year}` : ''}${top.mins ? ` · ${Math.floor(top.mins / 60)}h ${top.mins % 60}m` : ''}<br>Added ${ago(top.at)}</div></div></div>` : '';
    $('#q-jf').innerHTML = `<div class="label" style="margin-top:0">Watching now</div>${sess || '<div class="li muted">Nobody is watching right now.</div>'}
      <div class="label">Requests ${pend.length ? `<span class="pill">${pend.length} waiting</span>` : ''}</div>${reqs || '<div class="li muted">No requests waiting.</div>'}${pend.length > 3 ? `<div class="li muted">${pend.length - 3} more on The Burrow</div>` : ''}
      <div class="tvline">${liveTvLine()}</div>
      ${top ? `<div class="label">New on The Burrow</div>${hero}${rec.slice(1, 4).map(r => `<div class="li"><span class="ic">${r.type === 'Movie' ? '🎬' : '📺'}</span><div class="tx">${esc(r.series || r.name)} <small>${r.series ? esc(r.se || '') : 'movie'}</small></div><span class="w">${ago(r.at)}</span></div>`).join('')}` : ''}
      <div class="more">Open The Burrow ›</div>`;
  }

  // card clicks: whole card opens its page, buttons inside do their own thing
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-tmsg]')) { const b = $(`#tm-${CSS.escape(t.closest('[data-tmsg]').dataset.tmsg)}`); b.hidden = !b.hidden; if (!b.hidden) b.querySelector('input').focus(); return; }
    if (t.closest('[data-compose]')) { const k = t.closest('[data-compose]').dataset.compose; showTab('clan'); window.showClanSub?.('events'); window.openComposer?.(k); return; }
    if (t.closest('[data-fego]')) { e.stopPropagation(); goFe(t.closest('[data-fego]').dataset.fego); return; }
    if (t.closest('[data-petname]')) { e.stopPropagation(); petPrompt(); return; }
    if (t.closest('button,a,input,select,textarea,.msgbox')) return;
    if (t.closest('#q-dc-card')) { showTab('clan'); window.showClanSub?.('overview'); }
    if (t.closest('#q-jf-card')) { showTab('burrow'); window.showSub?.('overview'); }
  });
  function petPrompt() {
    const el = $('#fe-pet .pname'); if (!el) return;
    el.innerHTML = `<input id="pet-in" maxlength="40" placeholder="e.g. Beaver" value="${esc(pet?.pet?.name || '')}"> <button class="small" id="pet-ok">Save</button>`;
    const go = () => loadPet({ name: $('#pet-in').value });
    $('#pet-ok').onclick = (e) => { e.stopPropagation(); go(); }; $('#pet-in').onkeydown = (e) => { if (e.key === 'Enter') go(); }; $('#pet-in').onclick = (e) => e.stopPropagation(); $('#pet-in').focus();
  }

  // ---------- farm timers and chores, with Edit mode ----------
  const ICON_OPTS = [['skills/farming.png', 'Farming'], ['skills/hunter.png', 'Hunter'], ['skills/herblore.png', 'Herblore'], ['skills/woodcutting.png', 'Woodcutting'], ['skills/crafting.png', 'Crafting'], ['icons/diary.png', 'Diary'], ['icons/event.png', 'Calendar']];
  const editing = (id) => $(`#${id}`)?.classList.contains('editing');
  const hm = (ms) => { const mm = Math.max(0, Math.round(ms / 60e3)); return mm >= 60 ? `${Math.floor(mm / 60)}h ${mm % 60}m` : `${mm}m`; };
  // 0.13.0: condensed rows for the patches you switched on, each with its crop's picture from the game files.
  // Manage lists every patch type: switch it on for Today and pick what's planted there.
  let cropPics = null;
  const pic = (t) => { const id = t.item, g = cropPics?.[id]; return id && g && window.ItemIcon ? `<img class="crop" src="${ItemIcon.draw(g, id)}" alt="">` : `<img src="../assets/clan/${t.icon}" alt="">`; };
  if (window.api) api.invoke('charIcons').then(g => { cropPics = g || {}; if (data.iron) timers(data.iron); }).catch(() => {});
  const dur = (mm) => mm >= 1440 ? `${Math.floor(mm / 1440)}d ${Math.round((mm % 1440) / 60)}h` : mm >= 60 ? `${Math.floor(mm / 60)}h${mm % 60 ? ` ${mm % 60}m` : ''}` : `${mm}m`;
  function timers(v) {
    const art = '../assets/clan/';
    if (editing('timercard')) {
      const P = v.patches || v.timers;
      $('#timers').innerHTML = `<div class="tmgrid">${P.filter(t => !t.custom).map(t => `<label class="tmg ${t.on ? 'on' : ''}" data-pid="${esc(t.id)}"><input type="checkbox" data-pon ${t.on ? 'checked' : ''}><span class="art">${pic(t)}</span><span class="nm"><b>${esc(t.name)}</b>
          ${t.crops?.length > 1 ? `<select data-pcrop aria-label="What's planted">${t.crops.map(([n, mm]) => `<option value="${esc(n)}" ${n === t.crop ? 'selected' : ''}>${esc(n)} (${dur(mm)})</option>`).join('')}</select>` : `<small>${dur(t.mins)}</small>`}</span></label>`).join('')}</div>
        <div class="label" style="margin-top:12px">Your own timers</div>`
        + v.timers.filter(t => t.custom).concat(P.filter(t => t.custom && !v.timers.some(x => x.id === t.id))).map(t => `<div class="tm edit" data-tid="${esc(t.id)}"><div class="top"><div class="art"><img src="${art}${t.icon}" alt=""></div><div class="ed"><input data-tf="name" value="${esc(t.name)}" maxlength="60" aria-label="Name"></div></div>
        <div class="ed two"><input data-tf="h" type="number" min="0" max="168" value="${Math.floor(t.mins / 60)}" aria-label="Hours"> h <input data-tf="m" type="number" min="0" max="59" value="${t.mins % 60}" aria-label="Minutes"> m</div>
        <div class="ed two"><select data-tf="icon" aria-label="Picture">${ICON_OPTS.map(([f, l]) => `<option value="${f}" ${f === t.icon ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="small ghost del" data-tdel title="Remove">Remove</button></div></div>`).join('')
        + `<div class="tm addbox"><button class="small" data-tsave>Save your timers</button><button class="small ghost" data-reset="timers">Back to the defaults</button></div>`;
      return;
    }
    const list = v.timers;
    $('#timers').innerHTML = list.length ? list.map(t => {
      const left = t.endAt ? t.endAt - Date.now() : null, ready = left != null && left <= 0;
      const full = ((t.variant && t.variants ? t.variants[t.variant] : t.mins) || t.mins) * 60e3, p = t.endAt ? Math.min(100, 100 - (left / full) * 100) : 0;
      const crop = t.variant || t.crop;
      return `<div class="tmr ${ready ? 'ready' : t.endAt ? 'run' : ''}"><span class="art">${pic(t)}</span><span class="nm"><b>${esc(t.name)}</b><small>${crop && crop !== t.name ? esc(crop) + ' · ' : ''}${ready ? 'Ready! Go go go' : t.endAt ? `${hm(left)} left · ${new Date(t.endAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : dur(t.mins)}</small></span>
        <span class="pbw">${t.endAt ? pb(p) : ''}</span>${t.source ? `<span class="src" title="Read from RuneLite's Time Tracking">${esc(t.source)}</span>` : ''}
        <span class="bt">${ready ? `<button class="small" data-tstop="${t.id}">Done</button>` : `<button class="small" data-tstart="${t.id}">${t.endAt ? 'Restart' : 'Start'}</button>`}${t.endAt ? `<button class="small ghost" data-tstop="${t.id}" title="Clear">✕</button>` : ''}</span></div>`;
    }).join('') : '<p class="muted">No timers on Today. Press Manage to pick some.</p>';
  }
  function chores(v, kind) {
    const list = v[kind], box = $(kind === 'daily' ? '#daily' : '#weekly-iron'), card = kind === 'daily' ? 'dailycard' : 'weeklycard';
    const done = list.filter(c => c.done).length, p = list.length ? Math.round((100 * done) / list.length) : 0;
    $(`#prog-${kind}`).innerHTML = editing(card) ? '' : `<span class="ring" style="--p:${p}"></span>${done}/${list.length}`;
    if (editing(card)) {
      box.innerHTML = list.map(c => `<div class="chore edit" data-cid="${esc(c.id)}"><span class="grip">⋮⋮</span><input data-cf="name" value="${esc(c.name)}" maxlength="60" aria-label="Chore"><input data-cf="why" value="${esc(c.why)}" maxlength="120" placeholder="Why (optional)" aria-label="Note"><button class="small ghost del" data-cdel title="Remove">Remove</button></div>`).join('')
        + `<div class="row" style="margin-top:8px"><button class="small" data-csave="${kind}">Save list</button><button class="small ghost" data-reset="${kind}">Back to the defaults</button></div>`;
      return;
    }
    box.innerHTML = list.map(c => `<label class="chore ${c.done ? 'done' : ''}"><input type="checkbox" data-chore="${c.id}" data-kind="${kind}" ${c.done ? 'checked' : ''}><span class="bx">${c.done ? '✓' : ''}</span><span><span class="nm">${esc(c.name)}</span>${c.why ? `<span class="why">${esc(c.why)}</span>` : ''}</span></label>`).join('') || '<p class="muted">Nothing here. Press Edit to add some.</p>';
  }
  const paintIron = (v) => { if (!v) return; timers(v); chores(v, 'daily'); chores(v, 'weekly'); };
  document.addEventListener('change', async (e) => { const row = e.target.closest('[data-pid]'); if (!row) return;
    const id = row.dataset.pid, arg = e.target.matches('[data-pon]') ? { id, on: e.target.checked } : e.target.matches('[data-pcrop]') ? { id, crop: e.target.value } : null; if (!arg) return;
    row.classList.toggle('on', row.querySelector('[data-pon]').checked); const v = await api.invoke('iron', { patch: arg }); data.iron = v; R.iron(v); });
  const _iron = R.iron; R.iron = (v) => { _iron(v); paintIron(v); };
  // 0.15.0: Timers, Tasks and Chores share one section with a tab each. Drag a tab to reorder; whichever is first opens by default.
  const TT = { timers: ['Timers', 't-farm'], tasks: ['Tasks', 't-weekly'], chores: ['Chores', 't-daily'] };
  let ttOrder = ['timers', 'tasks', 'chores'], ttCur = null, ttDrag = null;
  try { const o = JSON.parse(localStorage.getItem('bb.ttOrder') || 'null'); if (Array.isArray(o) && o.length === 3 && o.every(k => TT[k])) ttOrder = o; } catch {}
  function ttCounts() {
    const ready = document.querySelectorAll('#timers .tmr.ready').length, tasks = [...document.querySelectorAll('#t-slayer .tk')].filter(x => !x.querySelector(':scope > p.muted')).length;
    const left = (k) => { const t = $(`#prog-${k}`)?.textContent || '', m = /(\d+)\s*\/\s*(\d+)/.exec(t); return m ? +m[2] - +m[1] : null; };
    const d = left('daily');
    return { timers: ready ? `${ready} ready` : '', tasks: tasks ? String(tasks) : '', chores: d != null ? (d ? `${d} left` : 'done') : '' };
  }
  function ttPaint() {
    const box = $('#ttabs'); if (!box) return;
    if (!ttCur) ttCur = ttOrder[0];
    const c = ttCounts();
    box.innerHTML = ttOrder.map((k, i) => `<div class="mtab ${k === ttCur ? 'on' : ''}" draggable="true" role="tab" data-tt="${k}" title="Drag to reorder. The first tab opens by default."><span class="gr">⋮⋮</span><img src="../assets/today/${TT[k][1]}.png" alt="">${TT[k][0]}${c[k] ? ` <span class="small muted">${c[k]}</span>` : ''}${i === 0 ? '<span class="df" title="Opens first">default</span>' : ''}</div>`).join('');
    document.querySelectorAll('[data-tpane]').forEach(p => { p.hidden = p.dataset.tpane !== ttCur; });
    if (ttCur !== 'timers' && editing('timercard')) { $('#timercard').classList.remove('editing'); const b = $('[data-edit=timercard]'); if (b) b.textContent = 'Manage'; paintIron(data.iron); }
    $('#tt-ico').src = `../assets/today/${TT[ttCur][1]}.png`;
  }
  if ($('#ttabs')) {
    const box = $('#ttabs');
    box.addEventListener('click', (e) => { const t = e.target.closest('[data-tt]'); if (t) { e.stopPropagation(); ttCur = t.dataset.tt; ttPaint(); } });
    box.addEventListener('dragstart', (e) => { const t = e.target.closest('[data-tt]'); ttDrag = t?.dataset.tt; t?.classList.add('drag'); e.stopPropagation(); });
    box.addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); box.querySelectorAll('.mtab').forEach(x => x.classList.toggle('over', x === e.target.closest('[data-tt]'))); });
    box.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); const t = e.target.closest('[data-tt]'); if (!t || !ttDrag || t.dataset.tt === ttDrag) { ttDrag = null; return ttPaint(); }
      const first = ttOrder[0]; ttOrder = ttOrder.filter(k => k !== ttDrag); ttOrder.splice(ttOrder.indexOf(t.dataset.tt) + (e.offsetX > t.clientWidth / 2 ? 1 : 0), 0, ttDrag); ttDrag = null;
      try { localStorage.setItem('bb.ttOrder', JSON.stringify(ttOrder)); } catch {}
      if (ttOrder[0] !== first) toast(`${TT[ttOrder[0]][0]} opens first now.`); ttPaint(); });
    box.addEventListener('dragend', () => { ttDrag = null; ttPaint(); });
    const _ir = R.iron; R.iron = (v) => { _ir(v); ttPaint(); };
    ttPaint(); setInterval(() => { if (!document.hidden) ttPaint(); }, 60e3);
  }
  setInterval(() => { if (data.iron && $('#tab-home').classList.contains('on') && !document.querySelector('#tab-home .editing')) timers(data.iron); }, 30e3);

  const readTimers = () => [...document.querySelectorAll('#timers [data-tid]')].map(el => ({ id: el.dataset.tid, name: el.querySelector('[data-tf=name]').value, mins: (+el.querySelector('[data-tf=h]').value || 0) * 60 + (+el.querySelector('[data-tf=m]').value || 0), icon: el.querySelector('[data-tf=icon]').value }));
  const readChores = (kind) => [...document.querySelectorAll(`${kind === 'daily' ? '#daily' : '#weekly-iron'} [data-cid]`)].map(el => ({ id: el.dataset.cid, name: el.querySelector('[data-cf=name]').value, why: el.querySelector('[data-cf=why]').value }));
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-edit],[data-addtimer],[data-tdel],[data-tsave],[data-reset],[data-addchore],[data-cdel],[data-csave]'); if (!t) return;
    if (t.dataset.edit) { const c = $(`#${t.dataset.edit}`), on = c.classList.toggle('editing'); t.textContent = on ? 'Done' : t.dataset.edit === 'timercard' ? 'Manage' : 'Edit'; paintIron(data.iron); return; }
    if (t.dataset.addtimer != null) { data.iron.timers = [...readTimers().map(x => ({ ...data.iron.timers.find(y => y.id === x.id), ...x })), { id: '', name: 'New timer', mins: 60, icon: 'skills/farming.png' }]; timers(data.iron); return; }
    if (t.dataset.tdel != null) { t.closest('[data-tid]').remove(); return; }
    if (t.dataset.tsave != null) { const v = await api.invoke('iron', { edit: { timers: readTimers() } }); $('#timercard').classList.remove('editing'); $('[data-edit=timercard]').textContent = 'Manage'; R.iron(v); toast('Timers saved'); return; }
    if (t.dataset.reset) { const k = t.dataset.reset, card = k === 'timers' ? 'timercard' : `${k}card`; const v = await api.invoke('iron', { edit: { reset: k } }); $(`#${card}`).classList.remove('editing'); $(`[data-edit=${card}]`).textContent = 'Edit'; R.iron(v); toast('Back to the defaults'); return; }
    if (t.dataset.addchore) { const k = t.dataset.addchore; data.iron[k] = [...readChores(k), { id: '', name: '', why: '' }]; chores(data.iron, k); document.querySelector(`${k === 'daily' ? '#daily' : '#weekly-iron'} [data-cid=""] input`)?.focus(); return; }
    if (t.dataset.cdel != null) { t.closest('[data-cid]').remove(); return; }
    if (t.dataset.csave) { const k = t.dataset.csave; const v = await api.invoke('iron', { edit: { [k]: readChores(k).filter(c => c.name.trim()) } }); const card = k === 'daily' ? 'dailycard' : 'weeklycard'; $(`#${card}`).classList.remove('editing'); $(`[data-edit=${card}]`).textContent = 'Edit'; R.iron(v); toast('Saved'); }
  });

  // 0.12.1: Daily and Weekly chores share one card, with a tab each (the tab you used last is remembered)
  function choreTab(k) {
    k = k === 'weekly' ? 'weekly' : 'daily';
    document.querySelectorAll('[data-ctab]').forEach(b => b.classList.toggle('on', b.dataset.ctab === k));
    document.querySelectorAll('[data-cpane]').forEach(p => { p.hidden = p.dataset.cpane !== k; if (p.hidden && p.classList.contains('editing')) { p.classList.remove('editing'); paintIron(data.iron); } });
    const ed = $('#ch-edit'); if (ed) { ed.dataset.edit = `${k}card`; ed.textContent = editing(`${k}card`) ? 'Done' : 'Edit'; }
    if ($('#ch-reset')) $('#ch-reset').textContent = k === 'weekly' ? 'resets Tue 6 PM Central' : 'resets 6 PM Central';
    if ($('#ch-ico')) $('#ch-ico').src = `../assets/today/t-${k}.png`;
    try { localStorage.setItem('bb.choreTab', k); } catch {}
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-ctab]'); if (b) { e.stopPropagation(); choreTab(b.dataset.ctab); } });
  try { choreTab(localStorage.getItem('bb.choreTab')); } catch { choreTab('daily'); }
  window.Today = { fe, dc, jf };
  // the collection log total arrives with TempleOSRS, after the account
  { const o = R.temple; R.temple = (v) => { o?.(v); if (data.account) fe(data.account); }; }
  api.onData((topic) => { if (topic === 'wom') dc(); if (topic === 'moments') loadPet(); });
  loadPet();
  // panel.js may have rendered before this file loaded
  if (data.iron) paintIron(data.iron); if (data.account) fe(data.account); dc(); jf();
})();
