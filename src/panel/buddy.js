// 0.16.0: the Buddy page and what hangs off it. Your buddy's own page (laid out like the game's side panel), Today's
// Now playing card, game-style share cards, the clan link and buddy board, a bingo board from the collection log,
// the welcome steps, Settings search, the account-type icon and the Old School skin's pictures from the game files.
// Loads last; uses panel.js helpers ($, esc, ago, num, data, R, api, showTab, toast, confirmSheet) and character.js (BuddyParts).
(() => {
  const P = () => window.BuddyParts || {};
  const SK = (k) => `../assets/clan/skills/${k}.png`;
  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
  const hm = (m) => { m = Math.round(m || 0); return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`; };
  const short = (n) => n >= 1e7 ? `${Math.round(n / 1e6)}M` : n >= 1e5 ? `${Math.round(n / 1e3)}K` : (n || 0).toLocaleString();
  const ic = (id, cls) => P().ic ? P().ic(id, cls) : '';
  const iname = (id) => P().iname ? P().iname(id) : `Item ${id}`;
  const CASKET = { easy: 'rewardCasketEasy', medium: 'rewardCasketMedium', hard: 'rewardCasketHard', elite: 'rewardCasketElite', master: 'rewardCasketMaster', beginner: 'rewardCasketBeginner' };
  const rsn = () => data.account?.rsn || '';

  // ---------- game pictures (interface sprites read from the game files on this PC) ----------
  const SPR = {};
  function spriteUrl(sp) {
    const c = document.createElement('canvas'); c.width = sp.w; c.height = sp.h;
    const bin = atob(sp.rgba), arr = new Uint8ClampedArray(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    c.getContext('2d').putImageData(new ImageData(arr, sp.w, sp.h), 0, 0); return c.toDataURL();
  }
  const sprImg = (k) => new Promise((res) => { if (!SPR[k]) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = SPR[k]; });
  // the steel border the game puts round its windows, as one 27 x 27 picture for CSS border-image
  async function borderUrl() {
    const [tl, tr, bl, br, l, t, r, b] = await Promise.all(['913:0', '914:0', '915:0', '916:0', '917:0', '918:0', '919:0', '920:0'].map(sprImg));
    if (!tl || !br) return null;
    const c = document.createElement('canvas'); c.width = c.height = 27; const g = c.getContext('2d');
    g.drawImage(tl, 0, 0); g.drawImage(tr, 18, 0); g.drawImage(bl, 0, 18); g.drawImage(br, 18, 18);
    if (t) for (let x = 9; x < 18; x += t.width) g.drawImage(t, x, 0); if (b) for (let x = 9; x < 18; x += b.width) g.drawImage(b, x, 27 - b.height);
    if (l) for (let y = 9; y < 18; y += l.height) g.drawImage(l, 0, y); if (r) for (let y = 9; y < 18; y += r.height) g.drawImage(r, 27 - r.width, y);
    return c.toDataURL();
  }
  let BORDER = null;
  async function applyOsrs() {
    let st = document.getElementById('osrs-sprites');
    const on = document.documentElement.dataset.skin === 'osrs' && SPR['297:0'];
    if (!on) { if (st) st.textContent = ''; document.body.classList.remove('osrs-spr'); return; }
    if (!st) { st = document.createElement('style'); st.id = 'osrs-sprites'; st.setAttribute('data-skin', 'sprites'); document.head.appendChild(st); }
    BORDER = BORDER || await borderUrl();
    st.textContent = `body.osrs-spr main{background:url(${SPR['297:0']}) repeat}
      body.osrs-spr aside{background:url(${SPR['897:0']}) repeat}
      body.osrs-spr .card,body.osrs-spr .mod>.card{background:url(${SPR['1040:0'] || SPR['297:0']}) repeat;${BORDER ? `border:9px solid transparent;border-image:url(${BORDER}) 9 repeat;padding:8px 10px` : ''}}
      body.osrs-spr .card .card{background:rgba(0,0,0,.18);border:1px solid rgba(0,0,0,.45);border-image:none;padding:10px}
      ${SPR['170:0'] ? `body.osrs-spr .wg .sl{background:url(${SPR['170:0']}) center/100% 100% no-repeat}` : ''}`;
    document.body.classList.add('osrs-spr');
  }
  window.applyOsrsSprites = applyOsrs;
  const oldSkin = R.skin; R.skin = (st) => { oldSkin?.(st); applyOsrs(); };
  // account type: its icon from the game (ironman helms), on the sidebar and the account page
  const TYPE = { regular: ['Regular account', '898:0'], ironman: ['Ironman', '423:2'], hardcore: ['Hardcore ironman', '423:10'], ultimate: ['Ultimate ironman', '423:3'], group: ['Group ironman', '423:41'] };
  function accountLook() {
    const t = data.account?.type || 'ironman', [name, k] = TYPE[t] || TYPE.ironman, src = SPR[k] || (t === 'regular' ? '../assets/clan/icons/hiscores.png' : '../assets/clan/icons/ironman-helm.png');
    for (const id of ['#nav-iron-ico', '#ir-eyebrow-ico']) { const el = $(id); if (el) el.src = src; }
    const e = $('#ir-type-name'); if (e) e.textContent = name;
    const sub = $('#ir-sub'); if (sub && !data.account?.ready) sub.textContent = t === 'regular' ? 'From the hiscores, Wise Old Man, WikiSync and RuneLite' : 'No GE. No trades. All you.';
    if (!data.account?.rsn) { $('#nav-iron').textContent = 'Your account'; $('#ir-name').textContent = 'Your account'; }
  }
  const oldAcc = R.account; R.account = (v) => { oldAcc?.(v); accountLook(); nowCard(); if (onBuddy()) paint(); };
  api.invoke('sprites').then((raw) => { for (const [k, v] of Object.entries(raw || {})) try { SPR[k] = spriteUrl(v); } catch {} window.BBSprites = SPR; applyOsrs(); accountLook(); }).catch(() => {});

  // ---------- the Buddy page ----------
  const onBuddy = () => $('#tab-buddy')?.classList.contains('on');
  const cur = () => document.querySelector('#buddy-nav button.on')?.dataset.bsub || 'overview';
  function showBuddySub(k) {
    if (!$(`#bsub-${k}`)) k = 'overview';
    document.querySelectorAll('#buddy-nav button').forEach(b => b.classList.toggle('on', b.dataset.bsub === k));
    document.querySelectorAll('#tab-buddy .bsub').forEach(x => x.classList.toggle('on', x.id === `bsub-${k}`));
    try { localStorage.setItem('bb.bsub', k); } catch {}
    if (['make', 'gear', 'outfits'].includes(k)) P().charTab?.();
    paint(k);
  }
  window.showBuddySub = showBuddySub;
  document.querySelectorAll('#buddy-nav button').forEach(b => b.addEventListener('click', () => showBuddySub(b.dataset.bsub)));
  document.addEventListener('click', (e) => { const g = e.target.closest('[data-bgo]'); if (g) { e.preventDefault(); showTab('buddy'); showBuddySub(g.dataset.bgo); } });
  // the page opens on the tab you were on last
  // (showTab('buddy') opens the last one)

  function paint(k = cur()) {
    const V = P().V; if (!V) return;
    $('#bd-name').textContent = rsn() ? `${rsn()}'s buddy` : 'Your buddy';
    $('#bd-sub').innerHTML = `Total level <b>${(V.total || 0).toLocaleString()}</b> · ${hm(V.played)} played · ${V.count99} at 99 · ${P().nowLine?.() || ''}`;
    const held = V.clues?.held?.length || 0, nb = $('#nav-buddy-count'); if (nb) { nb.textContent = held; nb.classList.toggle('hidden', !held); }
    if (!onBuddy()) return;
    if (k === 'overview') overview(V);
    if (k === 'skills') $('#bd-skills').innerHTML = P().appSkills();
    if (k === 'clog') $('#bd-clog').innerHTML = P().appClog();
    if (k === 'pets') pets(V);
    if (k === 'loot') loot(V);
    if (k === 'unlocks') $('#bd-unlocks').innerHTML = P().appUnlocks(); // 0.21.0
  }
  window.Buddy = { paint: (k) => paint(k), onChar: () => { paint(); nowCard(); } };

  // Overview: him (3D), his numbers, this session, his latest moments
  let stageM = null, stageKey = null;
  async function mountStage() {
    const el = $('#bd-stage'); if (!el || !window.Mascot3D) return;
    const buf = (await api.invoke('charModelData')) || (await api.invoke('realModelData')); if (!buf) { el.innerHTML = '<p class="muted small">Make your character on the Make tab and he stands here.</p>'; return; }
    const key = buf.byteLength; if (stageM && stageKey === key && el.querySelector('canvas')) return;
    stageM?.dispose(); el.querySelectorAll('canvas').forEach(c => c.remove()); stageKey = key;
    Mascot3D.SIZES.BD = [180, 226]; // 0.20.0: fits the 230px band
    try { stageM = Mascot3D.create(el, buf, { look: 'smooth', size: 'BD', face: 20 }); stageM.play('idle'); el._face = 20; window.dragTurn?.(el, () => stageM); } catch { return; }
    setTimeout(() => window.brandHead?.(buf, key), 1200); // the app's picture is his head
  }
  // 0.20.0: the Buddy page's top card in the Space card layout (band + plate, last session and latest below).
  // The band is made once and kept, so the Space in it isn't rebuilt every time the numbers change.
  function overview(V) {
    if (!$('#bd-band')) $('#bd-overview').innerHTML = `<section class="card bdhero scard"><div class="sc-band" id="bd-band"><div class="sc-stage bd-stage" id="bd-stage" title="Drag to turn"></div><div class="sc-plate" id="bd-plate"></div></div><div class="sc-body acc" id="bd-body"></div></section><div id="bd-app"></div>`;
    const s = V.session || V.lastSession, live = !!s?.live;
    $('#bd-plate').innerHTML = budPlate(V);
    $('#bd-body').innerHTML = `<div class="sc-blk">${s ? `<div class="sc-sh">${live ? 'This session' : 'Last session'} <span>${live ? '' : ago(s.last) + ' · '}${hm(s.mins)}${s.skills?.[0] ? ` · mostly ${cap(s.skills[0].skill)}` : ''}</span></div>
        <div class="sc-tiles fix"><div><b>${s.levels.length}</b>levels</div><div><b>${s.clues}</b>clues</div><div><b>${s.drops.length}</b>drops</div><div><b>${(s.bosses || []).length}</b>bosses</div></div>
        ${s.drops.length ? `<div class="strip">${s.drops.slice(-10).map(d => `<span title="${esc(iname(d.id))}">${ic(d.id)}</span>`).join('')}</div>` : ''}`
      : '<div class="sc-sh">Last session</div><div class="sc-ln">Not seen playing yet. Turn on RuneLite\'s Discord plugin and he starts levelling.</div>'}
        <div class="sc-btns"><button class="small" data-bgo="gear">Dress ${P().female?.() ? 'her' : 'him'}</button><button class="small ghost" data-bgo="make">Make</button>${V.clues?.held?.length ? '<button class="small ghost" data-openclue>Open a clue</button>' : ''}<button class="small ghost" data-bgo="desktop">On your desktop</button></div></div>
      <div class="sc-blk"><div class="sc-sh">Latest <span>share any of these as a picture</span></div>${latestList(V.recent || [], 5)}</div>`;
    $('#bd-app').innerHTML = P().appOverview();
    mountStage();
  }
  // the plate on both buddy cards: his name, what he's up to, and four numbers
  function budPlate(V) {
    const s = V.session, live = !!(s && s.live), now = V.now || {}, last = V.lastSession, held = V.clues?.held?.length || 0, ss = live ? s : last;
    const doing = now.boss ? `Fighting at ${now.boss}` : now.skill === 'combat' ? 'Fighting' : now.skill ? `Training ${cap(now.skill)}` : 'Playing';
    const pill = live ? `<div class="sc-pill live"><span class="dot"></span>${esc(doing)} · ${hm((Date.now() - s.start) / 60e3)}</div>`
      : `<div class="sc-pill">${last ? 'resting · played ' + ago(last.last) : 'waiting for you to play'}</div>`;
    const h = (V.played || 0) / 60;
    return `<div class="sc-nm"><img class="px" src="../assets/clan/icons/hiscores.png" alt=""><b>${esc(data.account?.rsn ? 'Buddy' : 'Your buddy')}</b></div>${pill}
      <div class="sc-four"><div><b>${num(V.total)}</b><span>total level</span></div><div><b>${h >= 100 ? Math.round(h).toLocaleString() : h.toFixed(1)}h</b><span>played</span></div>
        <div><b>${ss ? ss.levels.length : 0}</b><span>levels</span></div><div><b>${held}</b><span>clue${held === 1 ? '' : 's'}</span></div></div>`;
  }
  function latestList(list, n) {
    if (!list.length) return '<div class="sc-ln">Nothing yet. Levels, new log slots, outfits and caskets land here.</div>';
    return `<div class="sc-lat">${list.slice(0, n).map(r => `<div class="r"><span class="i">${recentIcon(r)}</span><span>${esc(recentText(r))}<small>${ago(r.at)}</small></span>${r.type === 'reward' ? '<span></span>' : `<button class="small ghost" data-share="${esc(r.id)}">Share</button>`}</div>`).join('')}</div>`;
  }
  function sessionBlock(V, s) {
    if (!s) return `<div class="bd-sess muted small">Not seen playing yet. Turn on RuneLite's Discord plugin and he starts levelling.</div>`;
    const live = !!s.live;
    return `<div class="bd-sess"><div class="t">${live ? '<span class="live">LIVE</span> This session' : `Last session · ${ago(s.last)}`} <span class="muted">${hm(s.mins)}${s.skills?.[0] ? ` · mostly ${cap(s.skills[0].skill)}` : ''}</span></div>
      <div class="g"><div><b>${s.levels.length}</b><span>levels</span></div><div><b>${s.clues}</b><span>clues</span></div><div><b>${s.drops.length}</b><span>drops</span></div><div><b>${(s.bosses || []).length}</b><span>bosses</span></div></div>
      ${s.drops.length ? `<div class="strip">${s.drops.slice(-10).map(d => `<span title="${esc(iname(d.id))}">${ic(d.id)}</span>`).join('')}</div>` : ''}</div>`;
  }
  function recentText(r) {
    return r.type === 'level' ? `${cap(r.skill)} level ${r.level}` : r.type === 'clog' ? (r.pet ? `New pet: ${r.name}` : `New collection log item: ${r.name}`) : r.type === 'outfit' ? `${r.name} unlocked`
      : r.type === 'casket' ? `${cap(r.tier)} casket: ${short(r.worth)} coins${r.rares?.length ? ` and ${r.rares.map(iname).join(', ')}` : ''}` : r.type === 'reward' ? `${cap(r.tier)} clue for ${r.why || 'a clan event'}` : '';
  }
  function recentIcon(r) {
    if (r.type === 'level') return `<img class="px" src="${SK(r.skill)}" alt="">`;
    if (r.type === 'clog') return ic(r.id);
    if (r.type === 'outfit') return ic(r.items?.[0]);
    if (r.type === 'casket' || r.type === 'reward') return `<img class="px" src="../assets/fe/${CASKET[r.tier] || CASKET.easy}.png" alt="">`;
    return '';
  }
  function recentList(list, n) {
    if (!list.length) return '<p class="muted">Nothing yet. Levels, new log slots, outfits and caskets land here.</p>';
    return `<div class="bd-recent">${list.slice(0, n).map(r => `<div class="r"><span class="i">${recentIcon(r)}</span><span class="t">${esc(recentText(r))}<small>${ago(r.at)}</small></span>${r.type === 'reward' ? '' : `<button class="small ghost" data-share="${esc(r.id)}">Share</button>`}</div>`).join('')}</div>`;
  }
  // Pets: in-app pets from the log, and who hangs out by his side on the desktop
  let EX = null; const oldEx = R.extras; R.extras = (x) => { oldEx?.(x); EX = x; if (onBuddy() && cur() === 'pets') pets(P().V); };
  api.invoke('extras').then(x => { EX = x; });
  function pets(V) {
    const CL = P().CL, page = CL?.ready ? CL.tabs.flatMap(t => t.pages).find(p => p.kind === 'pets') : null;
    const mine = page ? page.items.filter(id => CL.items?.[id]) : [];
    const list = EX?.pets || [];
    $('#bd-pets').innerHTML = `<section class="card"><div class="ch"><img class="hico px" src="../assets/fe/beaver.png" alt=""><h3>Pets</h3><small>${mine.length} rolled in app${page ? ` of ${page.items.length}` : ''}</small></div>
        ${page ? `<div class="logg">${page.items.map(id => `<div class="it ${CL.items?.[id] ? '' : 'lock'}" title="${esc(iname(id))}">${ic(id)}</div>`).join('')}</div>` : '<p class="muted">Reading the collection log from the game files…</p>'}
        <p class="muted small">Pets roll at their real drop rates while Discord shows you at a boss or skilling there. Your real pets (from your collection log) join in too.</p></section>
      <section class="card"><div class="ch"><h3>On your desktop</h3><small>${list.length ? `${list.length} can walk past` : 'none yet'}</small></div>
        ${list.length ? `<div class="bd-pets">${list.map(p => `<div class="p ${EX?.hang && EX.hangPet === p.id ? 'on' : ''}"><b>${esc(p.name)}</b><button class="small ${EX?.hang && EX.hangPet === p.id ? '' : 'ghost'}" data-hang="${p.id}">${EX?.hang && EX.hangPet === p.id ? 'Hanging out' : 'Hang out'}</button></div>`).join('')}</div>
          <div class="row"><button class="small ghost" id="bd-petnow">Walk one past now</button>${EX?.hang ? '<button class="small ghost" data-hang="0">Nobody hangs out</button>' : ''}</div>` : '<p class="muted">Get a pet (in game or in app) and it walks past now and then.</p>'}</section>`;
  }
  document.addEventListener('click', async (e) => {
    const h = e.target.closest('[data-hang]'); if (h) { const id = +h.dataset.hang; await api.invoke('setMascot', id ? { follower: id, hang: true } : { hang: false }); EX = await api.invoke('extras'); R.extras?.(EX); pets(P().V); return; }
    if (e.target.closest('#bd-petnow')) api.invoke('extras', { pet: true });
  });
  // Loot: clue scrolls (open them here), time at bosses, every casket and find
  function loot(V) {
    const caskets = (V.recent || []).filter(r => r.type === 'casket' || r.type === 'reward');
    $('#bd-loot').innerHTML = `<section class="card"><div class="ch"><img class="hico px" src="../assets/fe/clueScrollMaster.png" alt=""><h3>Clue scrolls</h3><small>about one per ${V.everyClue} minutes of play, plus clan rewards</small></div>${P().clueTiers()}
        <p class="muted small" style="margin:8px 0 0">Clan rewards: take part in a BOTW or SOTW and he gets a hard clue when it ends (elite for the top 3, master for the winner).</p></section>
      <div class="cards2"><section class="card"><div class="ch"><h3>Caskets</h3><small>latest first</small></div>${recentList(caskets, 10)}</section>
      ${P().appBosses().replace(/<section class="card"><div class="ch"><h3>Clue scrolls<\/h3><\/div>[\s\S]*$/, '')}</div>`;
  }

  // ---------- the casket window and share cards ----------
  window.Buddy.casket = (r) => {
    const w = document.createElement('div'); w.className = 'sheet-wrap';
    w.innerHTML = `<div class="casketwin" role="dialog" aria-label="Clue scroll reward"><div class="hd">You have completed ${r.count} ${esc(r.tier)} Treasure Trail${r.count > 1 ? 's' : ''}.</div>
      <div class="cw-items">${r.items.map(x => `<div class="s ${x.rare ? 'rare' : ''}" title="${esc(iname(x.id))}">${ic(x.id === 995 ? coinPic(x.qty) : x.id)}${x.qty > 1 ? `<b>${short(x.qty)}</b>` : ''}</div>`).join('')}</div>
      <div class="ft">Your clue is worth <span>${(r.worth || 0).toLocaleString()}</span> coins.</div>
      <div class="sheet-btns"><button class="ghost" data-cw="0">Close</button><button data-cw="share">Share</button></div></div>`;
    w.addEventListener('click', (e) => { const b = e.target.closest('[data-cw]'); if (e.target === w || b?.dataset.cw === '0') w.remove(); if (b?.dataset.cw === 'share') { w.remove(); share({ type: 'casket', tier: r.tier, items: r.items, worth: r.worth, rares: r.rares || [] }); } });
    document.body.appendChild(w);
  };
  const coinPic = (q) => q >= 10000 ? 1004 : q >= 1000 ? 1003 : q >= 250 ? 1002 : q >= 100 ? 1001 : q >= 25 ? 1000 : q >= 5 ? 999 : q >= 4 ? 998 : q >= 3 ? 997 : q >= 2 ? 996 : 995;
  const loadImg = (src) => new Promise((res) => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  const iconSrc = (id) => { const m = /src="([^"]+)"/.exec(ic(id) || ''); return m ? m[1] : null; };
  // the card: the game's stone background and steel border, the game font, orange and yellow text like a game popup
  async function drawCard(c) {
    await document.fonts.load('16px "RuneScape UF"').catch(() => {});
    const W = 560, H = 200, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    const bg = await loadImg(SPR['297:0']), tile = await loadImg(SPR['1040:0']), border = await loadImg(BORDER || await borderUrl());
    if (bg) { for (let x = 0; x < W; x += bg.width) for (let y = 0; y < H; y += bg.height) g.drawImage(bg, x, y); } else { g.fillStyle = '#3e3529'; g.fillRect(0, 0, W, H); }
    if (tile) { g.save(); g.beginPath(); g.rect(14, 14, W - 28, H - 28); g.clip(); for (let x = 14; x < W - 14; x += tile.width) for (let y = 14; y < H - 14; y += tile.height) g.drawImage(tile, x, y); g.restore(); }
    if (border) { g.drawImage(border, 0, 0, 9, 9, 6, 6, 9, 9); g.drawImage(border, 18, 0, 9, 9, W - 15, 6, 9, 9); g.drawImage(border, 0, 18, 9, 9, 6, H - 15, 9, 9); g.drawImage(border, 18, 18, 9, 9, W - 15, H - 15, 9, 9);
      g.drawImage(border, 9, 0, 9, 9, 15, 6, W - 30, 9); g.drawImage(border, 9, 18, 9, 9, 15, H - 15, W - 30, 9); g.drawImage(border, 0, 9, 9, 9, 6, 15, 9, H - 30); g.drawImage(border, 18, 9, 9, 9, W - 15, 15, 9, H - 30); }
    else { g.strokeStyle = '#000'; g.lineWidth = 3; g.strokeRect(8, 8, W - 16, H - 16); }
    const txt = (t, x, y, col, size = 16, align = 'left') => { g.font = `${size}px "RuneScape UF", sans-serif`; g.textAlign = align; g.fillStyle = '#000'; g.fillText(t, x + 1, y + 1); g.fillStyle = col; g.fillText(t, x, y); };
    txt(c.title, W / 2, 46, '#ff981f', 22, 'center');
    const lines = Array.isArray(c.line) ? c.line : [c.line]; lines.filter(Boolean).forEach((l, i) => txt(l, W / 2, 76 + i * 20, '#ffff00', 16, 'center'));
    const pics = (await Promise.all((c.pics || []).slice(0, 8).map(p => loadImg(p.src).then(img => ({ ...p, img }))))).filter(p => p.img);
    const sz = c.big ? 64 : 48, gap = 10, x0 = W / 2 - (pics.length * (sz + gap) - gap) / 2;
    pics.forEach((p, i) => { const x = x0 + i * (sz + gap), y = H - 40 - sz; g.drawImage(p.img, x, y, sz, sz * p.img.height / p.img.width); if (p.qty > 1) txt(short(p.qty), x, y + 12, p.qty >= 1e7 ? '#00ff80' : p.qty >= 1e5 ? '#ffffff' : '#ffff00', 14); });
    txt(`${rsn() || 'My'}${rsn() ? "'s" : ''} buddy · Burrow Buddy`, W - 22, H - 22, '#c8b89a', 13, 'right');
    return cv.toDataURL('image/png');
  }
  function cardFor(r) {
    const who = rsn() ? `${rsn()}'s buddy` : 'My buddy';
    if (r.type === 'level') return { title: 'Congratulations!', line: [`${who} advanced a ${cap(r.skill)} level.`, `${cap(r.skill)} level is now ${r.level}.`], pics: [{ src: SK(r.skill) }, ...(r.items || []).slice(0, 3).map(id => ({ src: iconSrc(id) }))], big: true, text: `${who}: ${cap(r.skill)} level ${r.level}` };
    if (r.type === 'clog' && r.pet) return { title: 'You have a funny feeling like you\'re being followed.', line: `${who} got a pet: ${r.name}`, pics: [{ src: iconSrc(r.id) }], big: true, text: `${who} got a pet: ${r.name}` };
    if (r.type === 'clog') return { title: 'Collection log', line: [`New item:`, r.name], pics: [{ src: iconSrc(r.id) }], big: true, text: `${who}: new collection log item, ${r.name}` };
    if (r.type === 'outfit') return { title: `${r.name} unlocked`, line: `${who} earned it by time in its area.`, pics: (r.items || []).map(id => ({ src: iconSrc(id) })), text: `${who}: ${r.name} unlocked` };
    if (r.type === 'casket') return { title: `${cap(r.tier)} clue scroll reward`, line: `Your clue is worth ${(r.worth || 0).toLocaleString()} coins.`, pics: (r.items || []).map(x => ({ src: iconSrc(x.id === 995 ? coinPic(x.qty) : x.id), qty: x.qty })), text: `${who}: ${cap(r.tier)} casket worth ${(r.worth || 0).toLocaleString()} coins${r.rares?.length ? ` with ${r.rares.map(iname).join(', ')}` : ''}` };
    return null;
  }
  async function share(r) {
    const c = cardFor(r); if (!c) return;
    const png = await drawCard(c), hook = (data.cfgSecrets || []).includes('achievementsWebhook');
    const w = document.createElement('div'); w.className = 'sheet-wrap';
    w.innerHTML = `<div class="sheet" role="dialog" aria-label="Share"><div class="eyebrow">Share card</div><h2>${esc(c.text)}</h2><div class="sheet-body"><img class="sheet-img px" src="${png}" alt="">
      <label class="sheet-field">Add a note (optional)<textarea rows="2" maxlength="300"></textarea></label></div>
      <div class="sheet-btns"><button class="ghost" data-sc="0">Close</button><button class="ghost" data-sc="save">Save picture</button><button class="ghost" data-sc="copy">Copy picture</button><button data-sc="post" ${hook ? '' : 'disabled title="Add the #achievements webhook in Settings › Connections"'}>Post to #achievements</button></div></div>`;
    w.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-sc]'); if (e.target === w || b?.dataset.sc === '0') { w.remove(); return; } if (!b) return;
      b.disabled = true; const out = await api.invoke('shareCard', { png, title: c.text, op: b.dataset.sc, note: w.querySelector('textarea').value }); b.disabled = false;
      toast(out?.msg || (out?.ok ? 'Done.' : 'That didn\'t work.')); if (out?.ok && b.dataset.sc === 'post') w.remove();
    });
    document.body.appendChild(w);
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-share]'); if (!b) return; const r = (P().V?.recent || []).find(x => x.id === b.dataset.share); if (r) share(r); });
  window.Buddy.share = share;

  // ---------- Today: Now playing ----------
  // 0.20.0: the Space card layout. Band + plate (him, what he's up to, four numbers); Training, Last session and Latest below.
  function nowCard() {
    const V = P().V, box = $('#np-body'), plate = $('#np-plate'); if (!box || !plate || !V) return;
    const s = V.session, live = !!(s && s.live), now = V.now || {}, last = V.lastSession;
    const skill = now.skill && now.skill !== 'combat' ? now.skill : s?.skills?.[0]?.skill || (now.skill === 'combat' ? 'attack' : V.last?.skill) || 'attack';
    const sk = V.skills.find(x => x.skill === skill);
    const timers = (data.iron?.timers || []).filter(t => t.endAt), soon = timers.filter(t => t.endAt > Date.now()).sort((a, b) => a.endAt - b.endAt)[0], ready = timers.filter(t => t.endAt <= Date.now());
    const farm = ready.length ? `<b class="ok">${esc(ready.map(t => t.name).join(', '))} ready</b>` : soon ? `<b>${esc(soon.name)}</b> ${until(soon.endAt)}` : 'no farm runs going';
    const ss = live ? s : last;
    // with no Space showing, his head (the same picture as the app's) stands in the band
    const st = $('#np-stage'), head = window.BBHead ? `<img src="${window.BBHead}" alt="Your buddy">` : '';
    if (st && st.dataset.head !== (window.BBHead || '')) { st.innerHTML = head; st.dataset.head = window.BBHead || ''; }
    const prog = sk ? (sk.level >= 99 ? 100 : (sk.mins - sk.from) / Math.max(1, sk.mins - sk.from + sk.next) * 100) : 0;
    plate.innerHTML = budPlate(V);
    box.innerHTML = `<div class="sc-blk"><div class="sc-sh">Training</div><div class="sc-rows">
        ${sk ? `<div class="sc-row"><span class="ic"><img class="px" src="${SK(sk.skill)}" alt=""></span><span class="t">${cap(sk.skill)} ${sk.level}</span><span class="v">${sk.level < 99 ? `${hm(sk.next)} to ${sk.level + 1}` : 'Maxed'}</span><div class="sc-bar"><i style="width:${Math.max(0, Math.min(100, prog)).toFixed(1)}%"></i></div></div>` : ''}
        <div class="sc-ln">Farm runs: ${farm}</div><div class="sc-ln">He levels from the time Discord shows you playing.</div></div></div>
      <div class="sc-blk">${ss ? `<div class="sc-sh">${live ? 'This session' : 'Last session'} <span>${live ? 'now' : ago(ss.last)}</span></div>
        <div class="sc-tiles fix"><div><b>${hm(ss.mins)}</b>played</div><div><b>${ss.levels.length}</b>levels</div><div><b>${ss.clues}</b>clues</div><div><b>${ss.drops.length}</b>drops</div></div>
        ${ss.drops.length ? `<div class="strip">${ss.drops.slice(-8).map(d => `<span title="${esc(iname(d.id))}">${ic(d.id)}</span>`).join('')}</div>` : ''}`
        : '<div class="sc-sh">Last session</div><div class="sc-ln">He levels up from the time Discord shows you playing. Turn on RuneLite\'s Discord plugin and play a bit.</div>'}
        ${V.clues?.held?.length ? `<div class="sc-lat" style="margin-top:10px"><div class="r"><img class="px" src="../assets/fe/${CASKET[V.clues.held[0]] || CASKET.easy}.png" alt=""><span>${V.clues.held.length} clue${V.clues.held.length > 1 ? 's' : ''} to open</span><button class="small" data-openclue>Open one</button></div></div>` : ''}</div>
      <div class="sc-blk"><div class="sc-sh">Latest</div>${latestList(V.recent || [], 3)}</div>`;
  }
  document.addEventListener('bb-head', () => nowCard());
  document.addEventListener('click', (e) => { const c = e.target.closest('#nowcard'); if (!c || e.target.closest('button,a,input,select,[data-openclue]')) return; showTab('buddy'); });
  const oldIron = R.iron; R.iron = (v) => { oldIron?.(v); nowCard(); };
  setInterval(nowCard, 60e3);

  // ---------- Clan link (Settings › Connections) and the buddy board (Clan) ----------
  let CLV = null;
  async function clanLink(op) { CLV = await api.invoke('clanLink', op || {}); paintLink(); paintBoard(CLV.board); return CLV; }
  function paintLink() {
    const v = CLV, box = $('#cl-body'); if (!box || !v) return;
    if (v.owner) {
      $('#cl-sub').textContent = v.serve ? 'on' : 'off';
      box.innerHTML = `<p class="muted small" style="margin:0 0 8px">Clanmates' Burrow Buddy can level their buddy from your Discord bot, so they don't need a bot of their own. Their app asks this PC for their RuneLite status (and nothing else) with the clan code, through your phone address.</p>
        <div class="lopt"><div><b>Answer clanmates' apps</b><small>${v.phoneOn ? '' : 'Uses the phone address. Set up Caddy in the Phone card above first. '}Address: ${esc(v.address)}</small></div><label class="sw"><input type="checkbox" id="cl-serve" ${v.serve ? 'checked' : ''}><i></i></label></div>
        ${v.serve ? `<div class="row"><span class="muted small">Clan code:</span> <code>${esc(v.code || '')}</code><button class="small" id="cl-invite">Copy invite for clanmates</button><button class="small ghost" id="cl-new">New code</button></div><p class="muted small">A new code stops old ones working. Clanmates paste the address and code in their Settings › Connections › Clan link.</p>` : ''}`;
    } else {
      const c = v.client || {}; $('#cl-sub').textContent = c.linked ? (c.ok ? 'linked' : 'not reaching the clan PC') : 'not linked';
      box.innerHTML = `<p class="muted small" style="margin:0 0 8px">Link to your clan's Burrow Buddy and the clan's bot watches your RuneLite status in Discord for you. Your clan leader has the address and code.</p>
        <div class="form"><label>Clan address</label><input id="cl-url" value="${esc(c.url || '')}" placeholder="https://…"><label>Clan code</label><input id="cl-code" placeholder="${c.linked ? 'saved (type to change)' : 'from your clan leader'}"><label>Your Discord name</label><input id="cl-dc" value="${esc(c.discord || '')}" placeholder="your Discord username"></div>
        <div class="row"><button class="small" id="cl-link">${c.linked ? 'Save and check' : 'Link'}</button>${c.linked ? '<button class="small ghost" id="cl-unlink">Unlink</button>' : ''}<span class="muted small">${c.linked ? (c.ok ? `Last answer ${ago(c.at)}${c.found === false ? ' · the clan bot can\'t find that Discord name' : ''}` : esc(c.msg || '')) : ''}</span></div>`;
    }
  }
  document.addEventListener('change', (e) => { if (e.target.id === 'cl-serve') clanLink({ op: 'serve', on: e.target.checked }); });
  document.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.id === 'cl-invite') { const r = await api.invoke('clanLink', { op: 'copyInvite' }); toast(r.msg); }
    if (t.id === 'cl-new' && await confirmSheet({ where: 'Clan link', title: 'Make a new clan code?', body: '<p>Clanmates using the old code stop levelling from your bot until they paste the new one.</p>', button: 'New code' })) clanLink({ op: 'newCode' });
    if (t.id === 'cl-link') { t.disabled = true; const r = await clanLink({ op: 'link', url: $('#cl-url').value, code: $('#cl-code').value, discord: $('#cl-dc').value }); t.disabled = false; toast(r.msg || 'Saved.'); }
    if (t.id === 'cl-unlink') clanLink({ op: 'unlink' });
  });
  function paintBoard(list) {
    const box = $('#c-board'); if (!box) return;
    if (!list?.length) { box.innerHTML = `<p class="muted">${CLV?.owner === false && !CLV?.client?.linked ? 'Link to your clan in Settings › Connections › Clan link to see the board.' : 'Nobody seen playing yet. It counts members whose Discord status shows RuneLite.'}</p>`; return; }
    const top = list[0].mins || 1;
    box.innerHTML = `<div class="board">${list.map((m, i) => `<div class="br"><span class="n">${i + 1}</span><b>${esc(m.name)}</b>${m.top ? `<img class="px" src="${SK(m.top)}" alt="" title="Mostly ${cap(m.top)}">` : '<span></span>'}<div class="pb"><i style="width:${(m.mins / top * 100).toFixed(1)}%"></i></div><span class="muted">${hm(m.mins)}</span></div>`).join('')}</div>`;
  }
  R.clanBoard = (v) => { if (CLV && !CLV.owner) { CLV.board = v.board; CLV.client = { ...CLV.client, ...v }; paintLink(); } paintBoard(v.board); };
  clanLink(); setInterval(() => { if ($('#tab-clan')?.classList.contains('on')) clanLink(); }, 5 * 60e3);

  // ---------- bingo from the collection log ----------
  window.Buddy.bingoCells = () => {
    const CL = P().CL; if (!CL?.ready) { toast('The collection log is still loading from the game files.'); return null; }
    const pages = CL.tabs.filter(t => /boss|raid|clue/i.test(t.name)).flatMap(t => t.pages).filter(p => p.kind !== 'later' && p.items.length);
    const seen = new Set(), cells = [];
    for (const p of pages.sort(() => Math.random() - .5)) {
      const id = p.items[Math.floor(Math.random() * p.items.length)]; if (seen.has(id) || !iconSrc(id)) continue; seen.add(id);
      cells.push([CL.items?.[id] ? 'got' : 'pvm', iconSrc(id), `${iname(id)} (${p.name.replace(/^The /, '')})`]); if (cells.length === 24) break;
    }
    if (cells.length < 24) return null;
    cells.splice(12, 0, ['free', 'icons/clan-hub.png', 'FREE: Life is good here']); return cells;
  };

  // ---------- Settings search ----------
  const findBox = $('#set-find');
  function settingsIndex() {
    const out = [];
    document.querySelectorAll('#tab-settings .setsec').forEach(sec => {
      const k = sec.id.replace('set-', ''), secName = document.querySelector(`.setmenu [data-set="${k}"]`)?.textContent.trim() || k;
      sec.querySelectorAll('.card, details.card').forEach(card => {
        if (card.closest('[data-owner]') && document.body.classList.contains('friend')) return;
        const title = (card.querySelector('h3, summary b')?.textContent || '').trim(); if (!title) return;
        const labels = [...card.querySelectorAll('label, b, .lopt b, small, .muted')].map(x => x.textContent.trim()).filter(x => x && x.length < 140);
        out.push({ k, secName, title, card, text: `${title} ${labels.join(' ')}`.toLowerCase() });
      });
    });
    // the conns list rows (each key) and the moved buddy settings
    document.querySelectorAll('#conns .conn, #conns [data-conn]').forEach(r => out.push({ k: 'conn', secName: 'Connections', title: (r.querySelector('b')?.textContent || '').trim(), card: r, text: r.textContent.toLowerCase() }));
    out.push({ k: 'buddy', secName: 'Buddy', title: 'Mascot, rest poses, pets, random events, light beam', card: null, text: 'mascot desktop rest sleep lounge pets hang out random events visitor light beam emotes cape size facing pixel smooth look', go: () => { showTab('buddy'); showBuddySub('desktop'); } });
    out.push({ k: 'buddy', secName: 'Buddy', title: 'Make and dress your character', card: null, text: 'character make dress equipment outfit hair colour skin body', go: () => { showTab('buddy'); showBuddySub('make'); } });
    return out;
  }
  findBox?.addEventListener('input', () => {
    const q = findBox.value.trim().toLowerCase(), res = $('#set-res');
    document.querySelectorAll('#tab-settings .card.hit').forEach(c => c.classList.remove('hit'));
    if (q.length < 2) { res.classList.add('hidden'); return; }
    const words = q.split(/\s+/), hits = settingsIndex().filter(x => words.every(w => x.text.includes(w) || x.secName.toLowerCase().includes(w))).slice(0, 12);
    res.classList.remove('hidden');
    res.innerHTML = hits.length ? hits.map((h, i) => `<button class="sres" data-sres="${i}"><b>${esc(h.title || h.secName)}</b><small>${esc(h.secName)}</small></button>`).join('') : '<div class="muted small">Nothing matches. Try a shorter word.</div>';
    res._hits = hits;
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sres]'); if (!b) return; const h = $('#set-res')._hits?.[+b.dataset.sres]; if (!h) return;
    if (h.go) { h.go(); return; }
    window.showSet?.(h.k); $('#set-res').classList.add('hidden'); findBox.value = '';
    setTimeout(() => { h.card?.scrollIntoView({ behavior: 'smooth', block: 'start' }); h.card?.classList.add('hit'); setTimeout(() => h.card?.classList.remove('hit'), 2400); }, 60);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.activeElement === findBox) { findBox.value = ''; findBox.dispatchEvent(new Event('input')); } });

  // ---------- welcome steps (first run) ----------
  function wStep(n) { document.querySelectorAll('#w-steps [data-w]').forEach(x => x.classList.toggle('on', +x.dataset.w === n)); document.querySelectorAll('[data-wpane]').forEach(p => { p.hidden = +p.dataset.wpane !== n; }); if (n === 2) wCache(); }
  async function wCache() {
    const box = $('#w-cache'); box.innerHTML = '<p class="muted small">Looking for RuneLite\'s game files…</p>';
    const w = await api.invoke('welcome');
    if (!w.cache) { box.innerHTML = '<p>RuneLite\'s game files aren\'t on this PC yet. Open RuneLite once and log in, then press Check again.</p><button class="small ghost" id="w-recheck">Check again</button>'; return; }
    box.innerHTML = `<p class="ok">Found them.</p><div class="row"><button class="small" id="w-copylook">Copy my real look</button><button class="small ghost" data-bgo="make">Make one myself</button></div><p class="muted small" id="w-look-note">Copies your body and colours (from RuneLite's Fashionscape plugin) to your buddy. Gear comes from playing.</p>`;
  }
  document.addEventListener('click', async (e) => {
    const t = e.target, go = t.closest('[data-wgo]'); if (go) { wStep(+go.dataset.wgo); return; }
    if (t.id === 'w-find') { const rsnV = $('#w-rsn').value.trim(); t.disabled = true; $('#w-find-note').textContent = 'Looking…'; const r = await api.invoke('detectType', { rsn: rsnV }); t.disabled = false;
      $('#w-find-note').textContent = r.ok ? `Found ${r.rsn}: ${TYPE[r.type]?.[0] || r.type}. Change it below if that's wrong.` : r.msg; if (r.ok) $('#w-type').value = r.type; }
    if (t.id === 'w-next1') { const rsnV = $('#w-rsn').value.trim(); if (rsnV) { $('#ir-rsn').value = rsnV; $('#ir-type').value = ['regular', 'ironman', 'hardcore', 'ultimate'].includes($('#w-type').value) ? $('#w-type').value : 'ironman'; R.account(await api.invoke('account', { who: { rsn: rsnV, type: $('#ir-type').value } })); } wStep(2); }
    if (t.id === 'w-recheck') wCache();
    if (t.id === 'w-copylook') { const k = await api.invoke('charKits'); if (!k?.ok || !k.real?.source) { $('#w-look-note').textContent = 'No Fashionscape look found. Turn on RuneLite\'s Fashionscape plugin and log in once, or make one yourself.'; return; }
      const r = await api.invoke('charLook', { female: k.real.female, kits: k.real.kits, colors: k.real.colors }); $('#w-look-note').textContent = r?.ok ? 'Done. Your buddy has your look.' : 'That didn\'t work. Make one yourself on the Buddy page.'; }
    if (t.id === 'w-next2') wStep(3);
    if (t.id === 'w-link') { const url = $('#w-cl-url').value.trim(); if (!url) { wStep(4); return; } t.disabled = true; const r = await api.invoke('clanLink', { op: 'link', url, code: $('#w-cl-code').value, discord: $('#w-cl-dc').value }); t.disabled = false;
      $('#w-cl-note').textContent = r.msg || ''; if (r.ok) setTimeout(() => wStep(4), 900); }
    const m = t.closest('[data-wmode]'); if (m) { const r = await api.invoke('welcome', { op: 'done', mode: m.dataset.wmode }); if (r.restarting) { toast('Restarting in the server edition…'); return; } toast('All set. Click him on the desktop for a pep talk.'); showTab('home'); }
    if (t.id === 'welcome-again') { await api.invoke('welcome', { op: 'again' }); showTab('welcome'); wStep(1); }
  });
  api.invoke('welcome').then(w => { if (w?.show) { showTab('welcome'); wStep(1); if (w.rsn) $('#w-rsn').value = w.rsn; } }).catch(() => {});

  // first paint
  setTimeout(() => { nowCard(); accountLook(); }, 300);
})();
