// 0.17.0 readability pass. Loads after every other panel script.
// 1. The game's own fonts (Plain 12, Bold 12), made from the RuneLite game files on this PC.
// 2. Game-font text only ever comes out at the font's true size (or exactly twice it) and never fake-bold, because a pixel
//    font drawn at 13, 14 or 15px, or smeared bold by the browser, is what made the labels blurry. Each element that the
//    stylesheets put in the game font gets one of three (data-gf), picked from the size and weight it had before:
//      b32  Bold 12 at 2x  page titles, hero numbers
//      b16  Bold 12        card titles, buttons, tabs, anything that was bold
//      p16  Plain 12       labels, values and small print
//    Tiny counters (under 11.5px) switch to the plain app font instead, where pixels can't be read.
(() => {
  const GF = { 'RS Plain 12': 'gfp', 'RS Bold 12': 'gfb' };
  const b64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  api.invoke('gameFonts').then(async (fonts) => {
    for (const name in GF) { const f = (fonts || {})[name]; if (!f) continue;
      try { const ff = new FontFace(name.replace(/^RS /, 'RuneScape '), b64(f.ttf)); await ff.load(); document.fonts.add(ff); document.body.classList.add(GF[name]); } catch {}
    }
  }).catch(() => {});

  const isGame = (fam) => /^"?RuneScape/i.test(fam.trim());
  function tier(el) {
    const c = getComputedStyle(el); if (!isGame(c.fontFamily)) return null;
    const s = parseFloat(c.fontSize), w = +c.fontWeight || 400;
    if (s < 11.5 && w >= 600) return 'sans';
    return s >= 21.5 ? 'b32' : w >= 600 ? 'b16' : 'p16';
  }
  const hasText = (el) => { for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) return true; return false; };
  function snap(root) {
    if (!root || root.nodeType !== 1 || !document.body.classList.contains('osrs')) return;
    const all = [root, ...root.querySelectorAll('*')];
    for (const el of all) {
      if (el.dataset.gf || el.closest('body>aside,#dock,#dock-lift,#dock-menu,.nlift,.nmenu,svg,canvas,.mascot3d') || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue;
      if (!hasText(el) && !el.matches('button,input,select,textarea')) continue;
      const t = tier(el); if (t) el.dataset.gf = t;
    }
  }
  let queued = new Set(), raf = 0;
  const flush = () => { raf = 0; const q = [...queued]; queued = new Set(); for (const n of q) if (n.isConnected) snap(n); };
  const later = (n) => { queued.add(n); if (!raf) raf = requestAnimationFrame(flush); };
  new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'attributes') { for (const e of [m.target, ...m.target.querySelectorAll('[data-gf]')]) delete e.dataset.gf; snap(m.target); } else if (m.type === 'childList') { for (const n of m.addedNodes) if (n.nodeType === 1) later(n); else if (n.nodeType === 3 && m.target.nodeType === 1) later(m.target); } else if (m.type === 'characterData' && m.target.parentElement) later(m.target.parentElement); } })
    .observe(document.body, { childList: true, subtree: true, characterData: true, attributeFilter: ['aria-current'] }); // the current one is bold, so its font is picked again
  // Changing the skin or the OSRS-font setting changes which fonts the stylesheets ask for: start over.
  const redo = () => { document.querySelectorAll('[data-gf]').forEach(e => delete e.dataset.gf); requestAnimationFrame(() => snap(document.body)); };
  const sig = () => ['osrs', 'osrs-fe', 'osrs-all'].map(c => +document.body.classList.contains(c)).join('');
  let last = sig(); new MutationObserver(() => { const s = sig(); if (s !== last) { last = s; redo(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(redo).observe(document.documentElement, { attributes: true, attributeFilter: ['data-bu-skin'] });
  document.fonts.ready.then(() => snap(document.body));
  setTimeout(() => snap(document.body), 300);
  window.BBReadable = { snap, redo };
})();

// ---------- his head is drawn at startup (it used to wait for the Buddy page) ----------
setTimeout(async () => { try { const buf = (await api.invoke('charModelData')) || (await api.invoke('realModelData')); if (buf) window.brandHead?.(buf, buf.byteLength); } catch {} }, 1500);

// ---------- Today: add any part of your account as its own panel ----------
// A skill, a boss (Gauntlet, Corrupted Gauntlet and every raid included), clue scrolls, collection log slots, pets,
// Hunting for, and each Progress section (Gains, Quests, Achievement diaries, Combat achievements). They sit on Today's grid
// (today-grid.js; their ids start with "p:"), so they move, resize and come off like the others.
(() => {
  const mods = document.getElementById('mods'); if (!mods) return;
  const C = '../assets/clan/', F = '../assets/fe/';
  const sIco = (k) => `${C}skills/${k}.png`;
  const cap = (s) => String(s).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const { draw, meter: bar, fig, goal } = window.Today;
  const RAIDS = [['thegauntlet', 'The Gauntlet', F + 'gauntletCape.png'], ['thecorruptedgauntlet', 'The Corrupted Gauntlet', F + 'gauntletCape.png'],
    ['chambersofxeric', 'Chambers of Xeric', F + 'olmlet.png'], ['chambersofxericchallengemode', 'Chambers of Xeric: CM', F + 'olmlet.png'],
    ['theatreofblood', 'Theatre of Blood', F + 'lilZik.png'], ['theatreofbloodhardmode', 'Theatre of Blood: HM', F + 'lilZik.png'],
    ['tombsofamascut', 'Tombs of Amascut', F + 'tumekensGuardian.png'], ['tombsofamascutexpertmode', 'Tombs of Amascut: Expert', F + 'tumekensGuardian.png']];
  const { bossKey, findBoss } = window.AccountRows;
  // an older version may have pinned a boss under another spelling: what is on Today, by whichever id
  const same = (id) => (id.startsWith('p:bo:') ? bossKey(id.slice(5)) : id), pinned = (id) => TodayGrid.has(id) || (id.startsWith('p:bo:') && [...mods.querySelectorAll('.pmod[data-id^="p:bo:"]')].some((m) => same(m.dataset.id) === same(id) && TodayGrid.has(m.dataset.id)));
  const ONE = { clues: ['Clue scrolls', F + 'clueScrollMaster.png'], clog: ['Collection log slots', C + 'icons/clog.png'], pets: ['Pets', F + 'beaver.png'], hunt: ['Hunting for', C + 'icons/clog.png'],
    raids: ['All raids', F + 'olmlet.png'], gains: ['Gains', C + 'icons/wom.png'], quests: ['Quests', F + 'questPointCape.png'], diaries: ['Achievement diaries', F + 'achievementDiaryCape.png'], ca: ['Combat achievements', F + 'combatAchievementsIcon.png'] };
  const acct = () => data.account || {};
  function info(id) { // [name, icon]
    const [, kind, key] = id.split(':');
    if (kind === 'sk') return [cap(key), sIco(key)];
    if (kind === 'bo') { const r = RAIDS.find(x => x[0] === bossKey(key)), b = findBoss(acct().bosses, key); return [r?.[1] || b?.name || cap(key), r?.[2] || C + 'icons/slayer-master.png']; }
    return ONE[kind] || [cap(kind), C + 'icons/clog.png'];
  }
  function body(id) {
    const v = acct(), [, kind, key] = id.split(':'), wk = v.gains?.week;
    const big = (n, what) => `<div class="td-big"><b>${n}</b><span>${what}</span></div>`, none = (words) => `<p>${words}</p>`, pic = (src) => `<img class="px" src="${src}" alt="">`;
    const kv = (rows) => `<dl class="td-kv">${rows.map(([k, x, g]) => `<div><dt>${k}</dt><dd${g ? ' class="g"' : ''}>${x}</dd></div>`).join('')}</dl>`;
    if (!v.ready) return none(v.rsn ? 'Loading your account…' : 'No account yet. Add yours in Settings, OSRS.');
    if (kind === 'sk') { const s = (v.skills || []).find(x => x.skill === key); if (!s) return none('Nothing known about this skill yet.');
      const g = (wk?.skills || []).find(x => x.skill === key); const XT = (l) => { let t = 0; for (let n = 1; n < l; n++) t += Math.floor(n + 300 * Math.pow(2, n / 7)); return Math.floor(t / 4); };
      return big(s.level, 'of 99') + bar(s.level >= 99 ? 100 : 100 * (s.xp - XT(s.level)) / Math.max(1, XT(s.level + 1) - XT(s.level)))
        + kv([['XP', num(s.xp)], s.level >= 99 ? ['To 200M', short(2e8 - s.xp)] : ['To next', short(s.toNext)], ['This week', g ? '+' + short(g.xp) : '-', !!g], ['Rank', s.rank ? num(s.rank) : '-']]); }
    const ranked = !v.errors?.hiscores; // the hiscores leave out low counts, so a boss that is missing is not one without kills
    if (kind === 'bo') { const b = findBoss(v.bosses, key), g = findBoss(wk?.bosses, key);
      return (b ? big(num(b.kills), 'kc') : none(ranked ? 'Not ranked. The hiscores leave out low counts.' : 'Not known: the hiscores could not be read.')) + kv([['Rank', b?.rank ? num(b.rank) : '-'], ['EHB', b?.ehb ? b.ehb.toFixed(1) : '-'], ['This week', g ? '+' + num(g.kills) : '-', !!g]]); }
    if (kind === 'raids') return RAIDS.map(([k, n, ic]) => { const b = findBoss(v.bosses, k); return goal(pic(ic), n, b ? num(b.kills) : ranked ? 'not ranked' : 'not known'); }).join('');
    if (kind === 'clues') { const c = v.clues || [], all = c.find(x => x.name === 'all'); return big(all ? num(all.score) : '?', 'opened') + `<div class="td-wk">${c.filter(x => x.name !== 'all').map(x => fig(num(x.score), cap(x.name))).join('')}</div>`; }
    if (kind === 'clog') { const t = data.temple, got = v.clog?.count ?? t?.got, of = t?.of; return big(got != null ? num(got) : '?', of ? `of ${num(of)}` : 'slots') + (of ? bar(100 * got / of) : '') + (t?.tabs || []).map(x => goal('<i></i>', x.tab, `${x.got} of ${x.of}`, 100 * x.got / Math.max(1, x.of))).join(''); }
    if (kind === 'pets') { const p = data.temple?.pets; return p ? big(p.have.length, `of ${p.of}`) + none(esc(p.have.join(', '))) : none('Pets show up once TempleOSRS has your collection log.'); }
    if (kind === 'hunt') { const L = data.iron?.clog || []; return L.length ? L.map(g => goal(pic(`${C}icons/clog.png`), g.name, g.got ? 'Got it' : '')).join('') : none('Nothing on the list. Add items on your account page, under Clog.'); }
    if (kind === 'gains') return wk ? `<div class="td-wk">${fig('+' + short(wk.xp), 'xp', 'g')}${fig('+' + (wk.ehp || 0).toFixed(1), 'EHP')}${fig('+' + (wk.ehb || 0).toFixed(1), 'EHB')}${fig('+' + (wk.clogs || 0), 'clog slots')}</div>${(wk.skills || []).slice(0, 4).map(s => goal(pic(sIco(s.skill)), s.name, '+' + short(s.xp))).join('')}` : none('No gains this week yet.');
    if (kind === 'quests') { const q = v.quests; return q ? big(q.done, `of ${q.total}`) + bar(100 * q.done / q.total) + (q.started?.length ? none(`Started: ${q.started.slice(0, 4).map(esc).join(', ')}${q.started.length > 4 ? ` and ${q.started.length - 4} more` : ''}`) : '') : none('Sync WikiSync in RuneLite to see quests.'); }
    if (kind === 'diaries') { const d = v.diaries || []; return d.length ? big(v.diaryDone, `of ${v.diaryOf} tiers`) + bar(100 * v.diaryDone / v.diaryOf) + `<div class="td-dia">${d.map(a => { const t = a.tiers.map(x => `${x.tier} ${x.done ? 'done' : `${x.got} of ${x.of}`}`).join(', '); return `<div title="${esc(`${a.area}: ${t}`)}"><span>${esc(a.area)}</span><span role="img" aria-label="${esc(t)}">${a.tiers.map(x => `<i${x.done ? ' class="ok"' : x.got ? ' class="part"' : ''}></i>`).join('')}</span></div>`; }).join('')}</div>` : none('Sync WikiSync in RuneLite to see diaries.'); }
    if (kind === 'ca') return v.ca ? big(num(v.ca.count), 'tasks done') : none('Sync WikiSync in RuneLite to see combat achievements.');
    return '';
  }
  const where = (id) => { const [, kind, key] = id.split(':'); return kind === 'sk' ? ['skills', key] : kind === 'bo' || kind === 'raids' ? ['bosses'] : kind === 'clues' ? ['bosses'] : kind === 'clog' || kind === 'pets' || kind === 'hunt' ? ['clog'] : ['progress', kind]; };
  function make(id) {
    const [name, icon] = info(id), m = document.createElement('div'); m.className = 'mod pmod'; m.dataset.id = id; m.dataset.name = name;
    m.innerHTML = `<section class="pcard td-go" title="Open on your account page"><div class="td-head"><h2><img class="px" src="${icon}" alt=""><button type="button" class="td-link">${esc(name)}</button></h2></div><div class="pbody td-game"></div></section>`; draw(m.querySelector('.pbody'), body(id));
    mods.appendChild(m);
  }
  TodayGrid.kinds.p = { make, name: (id) => info(id)[0] };
  const paint = () => { mods.querySelectorAll('.pmod').forEach(m => { const t = m.querySelector('.td-link'), n = info(m.dataset.id)[0]; draw(m.querySelector('.pbody'), body(m.dataset.id)); if (t.textContent !== n) t.textContent = n; m.dataset.name = n; }); TodayGrid.tell(); };
  for (const k of ['account', 'temple', 'iron']) { const old = R[k]; R[k] = (v) => { old?.(v); paint(); }; }
  const NOROOM = (id) => `No room for ${TodayGrid.name(id)}. Make another panel smaller first.`;
  document.addEventListener('click', (e) => {
    const pc = e.target.closest('.pmod .pcard'); if (pc && !e.target.closest('button:not(.td-link),a')) { const [sub, key] = where(pc.closest('.mod').dataset.id); showTab('iron');
      if (sub === 'skills' && key) window.Fe.pick(key);
      else window.goFe?.(key ? `${sub}:${key}` : sub); return; }
    const pin = e.target.closest('[data-pin]'); if (!pin) return; e.stopPropagation(); if (pin.getAttribute('aria-disabled') === 'true') return; const id = pin.dataset.pin;
    const words = TodayGrid.show(id); toast(words || NOROOM(id)); if (!words) return; pin.textContent = 'On Today'; pin.setAttribute('aria-disabled', 'true');
  }, true);

  // Add a panel: Today's own that are off, and every part of your account, with a field to find one
  function groups() {
    const v = acct(), raidKeys = new Set(RAIDS.map(r => r[0]));
    return [
      ['Today', TodayGrid.off().map(id => [id, TodayGrid.name(id)])],
      ['Progress', ['gains', 'quests', 'diaries', 'ca'].map(k => [`p:${k}`, ...ONE[k]])],
      ['Collection', ['clog', 'pets', 'hunt', 'clues'].map(k => [`p:${k}`, ...ONE[k]])],
      ['Raids and Gauntlet', [['p:raids', ...ONE.raids], ...RAIDS.map(([k, n, ic]) => [`p:bo:${k}`, n, ic])]],
      ['Skills', (v.skills || []).map(s => [`p:sk:${s.skill}`, s.name, sIco(s.skill), String(s.level)])],
      ['Bosses', (v.bosses || []).filter(b => !raidKeys.has(bossKey(b.boss)) && !raidKeys.has(bossKey(b.name))).map(b => [`p:bo:${bossKey(b.boss)}`, b.name, C + 'icons/slayer-master.png', num(b.kills) + ' kc'])]
    ];
  }
  function picker() {
    const d = overPage(document.createElement('dialog')); let last = null; d.id = 'pp-sheet'; d.className = 'bu-pop tg-pick'; d.setAttribute('aria-label', 'Add a panel');
    d.innerHTML = `<div><h2 class="bu-title">Add a panel</h2><button type="button" class="bu-btn3" data-ppclose>Close</button></div><input class="bu-field" id="pp-q" type="search" placeholder="A skill, a boss, raids, clues" aria-label="Find a panel"><div class="tg-list"></div><p role="status"></p>`;
    const list = d.querySelector('.tg-list'), said = d.querySelector('[role=status]');
    const item = ([id, n, ic, sub]) => { const on = pinned(id); return `<button type="button" data-ppadd="${esc(id)}" ${on ? 'aria-disabled="true"' : ''}>${ic ? `<img class="px" src="${esc(ic)}" alt="">` : '<i></i>'}<span>${esc(n)}</span><small>${on ? 'On Today' : esc(sub || '')}</small></button>`; };
    const draw = () => { const q = d.querySelector('#pp-q').value.trim().toLowerCase();
      list.innerHTML = groups().map(([g, L]) => { const M = L.filter(x => x[1].toLowerCase().includes(q)); return M.length ? `<section><h3>${esc(g)}</h3><div>${M.map(item).join('')}</div></section>` : ''; }).join('') || '<p>Nothing matches. Try a shorter word.</p>'; };
    d.addEventListener('click', (e) => {
      if (e.target.closest('[data-ppclose]')) return d.close();
      const b = e.target.closest('[data-ppadd]'); if (!b || b.getAttribute('aria-disabled') === 'true') return; const id = b.dataset.ppadd;
      const words = TodayGrid.show(id); said.textContent = words || NOROOM(id); if (!words) return;
      last = id; b.setAttribute('aria-disabled', 'true'); b.querySelector('small').textContent = 'On Today';
    });
    d.addEventListener('close', () => { d.remove(); if (last) TodayGrid.see(last); });
    draw(); d.querySelector('#pp-q').addEventListener('input', draw); document.body.append(d); d.showModal(); d.querySelector('#pp-q').focus();
  }

  // "Pin to Today" on the account page (fe.js): the skill you're looking at, each boss, and each Progress section
  const pin = (id, name) => { const on = pinned(id); return `<button type="button" class="bu-btn3" data-pin="${esc(id)}" ${on ? 'aria-disabled="true"' : `aria-label="Pin to Today: ${esc(name)}"`}>${on ? 'On Today' : 'Pin to Today'}</button>`; };
  window.BBPanels = { picker, pin }; window.Fe?.render();
})();

