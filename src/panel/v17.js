// 0.17.0 readability pass. Loads after every other panel script.
// 1. The game's own fonts (Plain 11, Plain 12, Bold 12), made from the RuneLite game files on this PC.
// 2. Game-font text only ever comes out at the font's true size (or exactly twice it) and never fake-bold, because a pixel
//    font drawn at 13, 14 or 15px, or smeared bold by the browser, is what made the labels blurry. Each element that the
//    stylesheets put in the game font gets one of four sizes (data-gf), picked from the size and weight it had before:
//      b32  Bold 12 at 2x  page titles, hero numbers
//      b16  Bold 12        card titles, buttons, tabs, anything that was bold
//      p16  Plain 12       labels and values
//      s12  Plain 11       small print (chips, captions, units)
//    Tiny counters (under 11.5px) switch to the plain app font instead, where pixels can't be read.
(() => {
  const GF = { 'RS Plain 11': 'gfs', 'RS Plain 12': 'gfp', 'RS Bold 12': 'gfb' };
  const b64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  api.invoke('gameFonts').then(async (fonts) => {
    for (const [name, f] of Object.entries(fonts || {})) {
      try { const ff = new FontFace(name, b64(f.ttf)); await ff.load(); document.fonts.add(ff); document.body.classList.add(GF[name] || 'gf'); } catch {}
    }
  }).catch(() => {});

  const isGame = (fam) => /^"?(RuneScape|RS )/i.test(fam.trim());
  function tier(el) {
    const c = getComputedStyle(el); if (!isGame(c.fontFamily)) return null;
    const s = parseFloat(c.fontSize), w = +c.fontWeight || 400;
    if (s < 11.5 && w >= 600) return 'sans';
    if (s >= 21.5) return 'b32';
    if (s >= 16.5) return 'b16';
    if (w >= 600 || el.matches('button,h1,h2,h3,h4,th,.tab,[role=tab]')) return 'b16';
    if (s < 13.5) return 's12';
    return 'p16';
  }
  const hasText = (el) => { for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) return true; return false; };
  function snap(root) {
    if (!root || root.nodeType !== 1 || !document.body.classList.contains('osrs')) return;
    const all = [root, ...root.querySelectorAll('*')];
    for (const el of all) {
      if (el.dataset.gf || el.closest('svg,canvas,.clog,.casketwin,.mascot3d') || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue;
      if (!hasText(el) && !el.matches('button,input,select,textarea')) continue;
      const t = tier(el); if (t) el.dataset.gf = t;
    }
  }
  let queued = new Set(), raf = 0;
  const flush = () => { raf = 0; const q = [...queued]; queued = new Set(); for (const n of q) if (n.isConnected) snap(n); };
  const later = (n) => { queued.add(n); if (!raf) raf = requestAnimationFrame(flush); };
  new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'childList') { for (const n of m.addedNodes) if (n.nodeType === 1) later(n); else if (n.nodeType === 3 && m.target.nodeType === 1) later(m.target); } else if (m.type === 'characterData' && m.target.parentElement) later(m.target.parentElement); } })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  // Changing the skin or the OSRS-font setting changes which fonts the stylesheets ask for: start over.
  const redo = () => { document.querySelectorAll('[data-gf]').forEach(e => delete e.dataset.gf); requestAnimationFrame(() => snap(document.body)); };
  const sig = () => ['osrs', 'osrs-fe', 'osrs-all'].map(c => +document.body.classList.contains(c)).join('');
  let last = sig(); new MutationObserver(() => { const s = sig(); if (s !== last) { last = s; redo(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(redo).observe(document.documentElement, { attributes: true, attributeFilter: ['data-bu-skin'] });
  document.fonts.ready.then(() => snap(document.body));
  setTimeout(() => snap(document.body), 300);
  window.BBReadable = { snap, redo };
})();

// ---------- sidebar: collapse to icons (remembered on this PC), and his head drawn at startup ----------
(() => {
  const KEY = 'bb.navmini', btn = document.getElementById('nav-min');
  const set = (on) => { document.body.classList.toggle('navmini', on); try { localStorage.setItem(KEY, on ? '1' : ''); } catch {}
    btn.title = on ? 'Show the menu labels (Ctrl+B)' : 'Hide the menu labels (Ctrl+B)'; btn.setAttribute('aria-label', on ? 'Expand the menu' : 'Collapse the menu');
    document.querySelectorAll('aside nav button').forEach(b => { const l = b.querySelector('.nlabel'); if (on && l) b.title = l.textContent; else if (!on && b.title === l?.textContent) b.removeAttribute('title'); }); };
  let start = false; try { start = localStorage.getItem(KEY) === '1'; } catch {}
  set(start);
  btn.addEventListener('click', () => set(!document.body.classList.contains('navmini')));
  document.addEventListener('keydown', (e) => { if (e.ctrlKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b') { e.preventDefault(); btn.click(); } });
  // the head used to be drawn only after opening the Buddy page
  setTimeout(async () => { try { const buf = (await api.invoke('charModelData')) || (await api.invoke('realModelData')); if (buf) window.brandHead?.(buf, buf.byteLength); } catch {} }, 1500);
})();

// ---------- Needs you folds to one line when nothing needs you ----------
(() => {
  const card = document.querySelector('.card.needs'), list = document.getElementById('needs'); if (!card || !list) return;
  const check = () => { const empty = !list.querySelector('.need') && !!list.querySelector('.need-empty') && !/Checking/.test(list.textContent);
    card.classList.toggle('calm', empty); card.querySelector('.needs-head').dataset.calm = empty ? 'All clear. Nothing needs you.' : ''; };
  new MutationObserver(check).observe(list, { childList: true, subtree: true }); check();
})();

// ---------- Today: add any part of your account as its own panel ----------
// A skill, a boss (Gauntlet, Corrupted Gauntlet and every raid included), clue scrolls, collection log slots, pets,
// Hunting for, and each Progress section (Gains, Quests, Achievement diaries, Combat achievements). They live in the same
// arrangeable list as the other Today cards (ids start with "p:"), so they move, resize and hide the same way.
(() => {
  const mods = document.getElementById('mods'); if (!mods) return;
  const C = '../assets/clan/', F = '../assets/fe/';
  const sIco = (k) => `${C}skills/${k}.png`;
  const cap = (s) => String(s).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const bar = (p, cls = '') => `<div class="pb${cls ? ' ' + cls : ''}"><i style="width:${Math.max(0, Math.min(100, p)).toFixed(1)}%"></i></div>`;
  const RAIDS = [['thegauntlet', 'The Gauntlet', F + 'gauntletCape.png'], ['thecorruptedgauntlet', 'The Corrupted Gauntlet', F + 'gauntletCape.png'],
    ['chambersofxeric', 'Chambers of Xeric', F + 'olmlet.png'], ['chambersofxericchallengemode', 'Chambers of Xeric: CM', F + 'olmlet.png'],
    ['theatreofblood', 'Theatre of Blood', F + 'lilZik.png'], ['theatreofbloodhardmode', 'Theatre of Blood: HM', F + 'lilZik.png'],
    ['tombsofamascut', 'Tombs of Amascut', F + 'tumekensGuardian.png'], ['tombsofamascutexpertmode', 'Tombs of Amascut: Expert', F + 'tumekensGuardian.png']];
  const bk = (s) => String(s).toLowerCase().replace(/[^a-z]/g, '');
  const ONE = { clues: ['Clue scrolls', F + 'clueScrollMaster.png'], clog: ['Collection log slots', C + 'icons/clog.png'], pets: ['Pets', F + 'beaver.png'], hunt: ['Hunting for', C + 'icons/clog.png'],
    raids: ['All raids', F + 'olmlet.png'], gains: ['Gains', C + 'icons/wom.png'], quests: ['Quests', F + 'questPointCape.png'], diaries: ['Achievement diaries', F + 'achievementDiaryCape.png'], ca: ['Combat achievements', F + 'combatAchievementsIcon.png'] };
  const acct = () => data.account || {};
  function info(id) { // [name, icon]
    const [, kind, key] = id.split(':');
    if (kind === 'sk') return [cap(key), sIco(key)];
    if (kind === 'bo') { const r = RAIDS.find(x => x[0] === bk(key)), b = (acct().bosses || []).find(x => bk(x.boss) === bk(key)); return [r?.[1] || b?.name || cap(key), r?.[2] || C + 'icons/slayer-master.png']; }
    return ONE[kind] || [cap(kind), C + 'icons/clog.png'];
  }
  function body(id) {
    const v = acct(), [, kind, key] = id.split(':'), wk = v.gains?.week;
    if (!v.ready) return '<p class="muted">Loading your account…</p>';
    if (kind === 'sk') { const s = (v.skills || []).find(x => x.skill === key); if (!s) return '<p class="muted">No data for this skill yet.</p>';
      const g = (wk?.skills || []).find(x => x.skill === key); const XT = (l) => { let t = 0; for (let n = 1; n < l; n++) t += Math.floor(n + 300 * Math.pow(2, n / 7)); return Math.floor(t / 4); };
      const p = s.level >= 99 ? 100 : 100 * (s.xp - XT(s.level)) / Math.max(1, XT(s.level + 1) - XT(s.level));
      return `<div class="pp-big"><b>${s.level}</b><span>/ 99</span></div>${bar(p, s.level >= 99 ? 'ok' : '')}
        <div class="pp-kv"><span>XP</span><b>${num(s.xp)}</b><span>${s.level >= 99 ? 'To 200m' : 'To next'}</span><b>${s.level >= 99 ? short(2e8 - s.xp) : short(s.toNext)}</b><span>This week</span><b class="${g ? 'g' : ''}">${g ? '+' + short(g.xp) : '-'}</b><span>Rank</span><b>${s.rank ? '#' + num(s.rank) : '-'}</b></div>`; }
    if (kind === 'bo') { const b = (v.bosses || []).find(x => bk(x.boss) === bk(key) || bk(x.name) === bk(key)), g = (wk?.bosses || []).find(x => bk(x.name) === bk(b?.name || key));
      return `<div class="pp-big"><b>${b ? num(b.kills) : 0}</b><span>kc</span></div><div class="pp-kv"><span>Rank</span><b>${b?.rank ? '#' + num(b.rank) : '-'}</b><span>EHB</span><b>${b?.ehb ? b.ehb.toFixed(1) : '-'}</b><span>This week</span><b class="${g ? 'g' : ''}">${g ? '+' + num(g.kills) : '-'}</b></div>`; }
    if (kind === 'raids') { const rows = RAIDS.map(([k, n, ic]) => { const b = (v.bosses || []).find(x => bk(x.boss) === k || bk(x.name) === k); return `<div class="pp-row"><img class="px" src="${ic}" alt=""><span>${esc(n)}</span><b>${b ? num(b.kills) : 0}</b></div>`; }); return rows.join(''); }
    if (kind === 'clues') { const c = v.clues || [], all = c.find(x => x.name === 'all'); return `<div class="pp-big"><b>${all ? num(all.score) : '?'}</b><span>opened</span></div><div class="pp-tiers">${c.filter(x => x.name !== 'all').map(x => `<div><b>${num(x.score)}</b><span>${cap(x.name)}</span></div>`).join('')}</div>`; }
    if (kind === 'clog') { const t = data.temple; const got = v.clog?.count ?? t?.got, of = t?.of; return `<div class="pp-big"><b>${got != null ? num(got) : '?'}</b><span>${of ? '/ ' + num(of) : 'slots'}</span></div>${of ? bar(100 * got / of) : ''}${t?.tabs ? `<div class="pp-tabs">${t.tabs.map(x => `<div><span>${esc(x.tab)}</span><b>${x.got}/${x.of}</b>${bar(100 * x.got / Math.max(1, x.of))}</div>`).join('')}</div>` : ''}`; }
    if (kind === 'pets') { const p = data.temple?.pets; return p ? `<div class="pp-big"><b>${p.have.length}</b><span>/ ${p.of}</span></div><div class="pp-pets">${p.have.map(n => `<span>${esc(n)}</span>`).join('')}</div>` : '<p class="muted">Pets show up once TempleOSRS has your collection log.</p>'; }
    if (kind === 'hunt') { const L = data.iron?.clog || []; return L.length ? L.map(g => `<div class="pp-row"><img class="px" src="${C}icons/clog.png" alt=""><span>${esc(g.name)}</span><b>${g.got ? 'Got it' : ''}</b></div>`).join('') : '<p class="muted">Nothing on the list. Add items on your account page, Clog.</p>'; }
    if (kind === 'gains') return wk ? `<div class="pp-tiers"><div><b class="g">+${short(wk.xp)}</b><span>XP</span></div><div><b>+${(wk.ehp || 0).toFixed(1)}</b><span>EHP</span></div><div><b>+${(wk.ehb || 0).toFixed(1)}</b><span>EHB</span></div><div><b>+${wk.clogs || 0}</b><span>clog</span></div></div>${(wk.skills || []).slice(0, 4).map(s => `<div class="pp-row"><img class="px" src="${sIco(s.skill)}" alt=""><span>${esc(s.name)}</span><b>+${short(s.xp)}</b></div>`).join('')}` : '<p class="muted">No gains this week yet.</p>';
    if (kind === 'quests') { const q = v.quests; return q ? `<div class="pp-big"><b>${q.done}</b><span>/ ${q.total}</span></div>${bar(100 * q.done / q.total)}${q.started?.length ? `<div class="pp-sub">Started: ${q.started.slice(0, 4).map(esc).join(', ')}${q.started.length > 4 ? ` and ${q.started.length - 4} more` : ''}</div>` : ''}` : '<p class="muted">Sync WikiSync in RuneLite to see quests.</p>'; }
    if (kind === 'diaries') { const d = v.diaries || []; return d.length ? `<div class="pp-big"><b>${v.diaryDone}</b><span>/ ${v.diaryOf} tiers</span></div>${bar(100 * v.diaryDone / v.diaryOf)}<div class="pp-dia">${d.map(a => `<div title="${esc(a.area)}"><span>${esc(a.area.replace(/ & .*| and .*/, ''))}</span>${a.tiers.map(t => `<i class="${t.done ? 'ok' : t.got ? 'part' : ''}" title="${t.tier}: ${t.got}/${t.of}"></i>`).join('')}</div>`).join('')}</div>` : '<p class="muted">Sync WikiSync in RuneLite to see diaries.</p>'; }
    if (kind === 'ca') return v.ca ? `<div class="pp-big"><b>${num(v.ca.count)}</b><span>tasks done</span></div>` : '<p class="muted">Sync WikiSync in RuneLite to see combat achievements.</p>';
    return '';
  }
  const where = (id) => { const [, kind, key] = id.split(':'); return kind === 'sk' ? ['skills', key] : kind === 'bo' || kind === 'raids' ? ['bosses'] : kind === 'clues' ? ['bosses'] : kind === 'clog' || kind === 'pets' || kind === 'hunt' ? ['clog'] : ['progress', kind]; };
  function make(id, w = 1) {
    const [name, icon] = info(id), m = document.createElement('div');
    m.className = 'mod pmod'; m.dataset.id = id; m.dataset.w = w; m.dataset.name = name;
    m.innerHTML = `<div class="modbar"><span class="grip" title="Drag to move">⋮⋮</span><b>${esc(name)}</b><span class="mb-r"><button class="small ghost" data-mup title="Move up">↑</button><button class="small ghost" data-mdn title="Move down">↓</button><button class="small ghost" data-mwide>Width: ${w === 2 ? 'full' : 'half'}</button><button class="small ghost" data-premove title="Take this panel off Today">Remove</button></span></div>
      <section class="card pcard" title="Open on your account page"><h3><img class="hico px" src="${icon}" alt=""> ${esc(name)}<span class="go">›</span></h3><div class="pbody">${body(id)}</div></section>`;
    mods.appendChild(m); window.BBMods?.bindMod(m); return m;
  }
  function ensure(L) { for (const x of L || []) if (x.id.startsWith('p:') && !mods.querySelector(`.mod[data-id="${CSS.escape(x.id)}"]`)) make(x.id, x.w); }
  const paint = () => mods.querySelectorAll('.pmod').forEach(m => { const b = m.querySelector('.pbody'); if (b) b.innerHTML = body(m.dataset.id); });
  for (const k of ['account', 'temple', 'iron']) { const old = R[k]; R[k] = (v) => { old?.(v); paint(); }; }
  function add(id) {
    let m = mods.querySelector(`.mod[data-id="${CSS.escape(id)}"]`);
    if (m) { m.hidden = false; } else m = make(id, 1);
    window.BBMods?.paintHidden?.(); window.BBMods?.save?.(); toast(`${info(id)[0]} is on Today.`);
    return m;
  }
  document.addEventListener('click', (e) => {
    const rm = e.target.closest('[data-premove]'); if (rm) { e.stopPropagation(); rm.closest('.mod')?.remove(); window.BBMods?.save?.(); return; }
    const pc = e.target.closest('.pmod .pcard'); if (pc && !e.target.closest('button,a')) { const [sub, key] = where(pc.closest('.mod').dataset.id); showTab('iron');
      if (sub === 'skills' && key) document.querySelector(`[data-pick="${key}"]`) ? window.Fe?.pick?.(key) ?? window.showIronSub?.('skills') : window.showIronSub?.('skills');
      else window.goFe?.(key ? `${sub}:${key}` : sub); return; }
    const pin = e.target.closest('[data-pin]'); if (pin) { e.stopPropagation(); add(pin.dataset.pin); pin.textContent = 'On Today'; pin.disabled = true; }
  }, true);

  // the picker: every panel you can add, grouped, with a filter box
  function groups() {
    const v = acct(), have = new Set([...mods.children].filter(m => !m.hidden).map(m => m.dataset.id));
    const raidKeys = new Set(RAIDS.map(r => r[0]));
    return [
      ['Progress', ['gains', 'quests', 'diaries', 'ca'].map(k => [`p:${k}`, ...ONE[k]])],
      ['Collection', ['clog', 'pets', 'hunt', 'clues'].map(k => [`p:${k}`, ...ONE[k]])],
      ['Raids and Gauntlet', [['p:raids', ...ONE.raids], ...RAIDS.map(([k, n, ic]) => [`p:bo:${k}`, n, ic])]],
      ['Skills', (v.skills || []).map(s => [`p:sk:${s.skill}`, s.name, sIco(s.skill), String(s.level)])],
      ['Bosses', (v.bosses || []).filter(b => !raidKeys.has(bk(b.boss)) && !raidKeys.has(bk(b.name))).map(b => [`p:bo:${bk(b.boss)}`, b.name, C + 'icons/slayer-master.png', num(b.kills) + ' kc'])]
    ].map(([g, L]) => [g, L.map(([id, n, ic, sub]) => ({ id, n, ic, sub, on: have.has(id) }))]);
  }
  function picker() {
    document.getElementById('pp-sheet')?.remove();
    const d = document.createElement('div'); d.id = 'pp-sheet'; d.className = 'pp-sheet';
    d.innerHTML = `<div class="pp-box" role="dialog" aria-label="Add a panel to Today"><div class="pp-hd"><b>Add a panel to Today</b><input id="pp-q" placeholder="Filter: a skill, a boss, raids, clues…"><button class="small ghost" data-ppclose>Close</button></div><div class="pp-list" id="pp-list"></div></div>`;
    document.body.appendChild(d);
    const draw = () => { const q = d.querySelector('#pp-q').value.toLowerCase();
      d.querySelector('#pp-list').innerHTML = groups().map(([g, L]) => { const M = L.filter(x => !q || x.n.toLowerCase().includes(q)); return M.length ? `<div class="pp-g"><div class="pp-gh">${g}</div><div class="pp-items">${M.map(x => `<button class="pp-it ${x.on ? 'on' : ''}" data-ppadd="${x.id}" ${x.on ? 'disabled' : ''}><img class="px" src="${x.ic}" alt=""><span>${esc(x.n)}</span>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}${x.on ? '<small>on Today</small>' : ''}</button>`).join('')}</div></div>` : ''; }).join('') || '<p class="muted">Nothing matches.</p>'; };
    draw(); d.querySelector('#pp-q').addEventListener('input', draw); d.querySelector('#pp-q').focus();
    d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-ppclose]')) { d.remove(); return; } const b = e.target.closest('[data-ppadd]'); if (b) { const m = add(b.dataset.ppadd); draw(); m.scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
  }
  const r = document.querySelector('.arrbar .r'); if (r) r.insertAdjacentHTML('afterbegin', '<button class="small ghost" id="pp-add">+ Add a panel</button>');
  document.getElementById('pp-add')?.addEventListener('click', picker);

  // "Pin to Today" on the account page: the skill you're looking at, each boss, and each Progress section
  const pinBtn = (id) => { const on = !!mods.querySelector(`.mod[data-id="${CSS.escape(id)}"]:not([hidden])`); return `<button class="small ghost pinbtn" data-pin="${id}" ${on ? 'disabled' : ''}>${on ? 'On Today' : 'Pin to Today'}</button>`; };
  const decorate = () => {
    const det = document.getElementById('skdet'), k = det?.querySelector('.hd b')?.textContent?.toLowerCase(); const btns = det?.querySelector('.btns');
    if (btns && k && !btns.querySelector('[data-pin]')) btns.insertAdjacentHTML('beforeend', pinBtn(`p:sk:${k}`));
    for (const [el, k] of [['fe-quests', 'quests'], ['fe-diary', 'diaries'], ['fe-ca', 'ca'], ['gains', 'gains']]) { const ch = document.getElementById(el)?.closest('.card')?.querySelector('.ch'); if (ch && !ch.querySelector('[data-pin]')) ch.insertAdjacentHTML('beforeend', `<div class="r pinr">${pinBtn(`p:${k}`)}</div>`); }
    document.querySelectorAll('#bogrid .bo').forEach(b => { if (b.querySelector('[data-pin]')) return; const n = b.querySelector('.nm')?.textContent; if (n) b.insertAdjacentHTML('beforeend', `<span class="bopin">${pinBtn(`p:bo:${bk(n)}`)}</span>`); });
  };
  const tabIron = document.getElementById('tab-iron'); if (tabIron) new MutationObserver(() => requestAnimationFrame(decorate)).observe(tabIron, { childList: true, subtree: true });
  window.BBPanels = { ensure, add, picker };
})();

// ---------- Your account › Clog: your real collection log in the game's own log window ----------
(() => {
  const sec = document.querySelector('#isub-clog .clhead')?.closest('.card'); if (!sec) return;
  sec.insertAdjacentHTML('afterend', '<section class="card gclogcard"><div class="ch"><img class="hico px" src="../assets/clan/icons/clog.png" alt=""><h3>Collection log</h3><small>your account, from TempleOSRS · laid out like the game</small></div><div id="fe-gclog"><p class="muted">Loading…</p></div></section>');
  let ids = null;
  const paint = () => { const box = document.getElementById('fe-gclog'); if (!box || !window.BuddyParts?.gameClog) return; box.innerHTML = ids ? window.BuddyParts.gameClog(ids) : '<p class="muted">Loading…</p>'; };
  window.paintGameClog = paint;
  const load = () => api.invoke('realClogIds').then(r => { ids = r?.ids || []; paint(); }).catch(() => {});
  for (const k of ['temple', 'clog']) { const old = R[k]; R[k] = (v) => { old?.(v); load(); }; }
  load(); setTimeout(paint, 4000);
})();
