// 0.18.0 Spaces: the character boxes open up into a little 3D scene (floor, sky, decorations, pets walking about).
// Today: your account card (to the divider in a full window, over the top row in a half window) and the buddy's Now playing card.
// Buddy page: the top card. One Space per character, the same wherever it shows. Everything is drawn from this PC's game files.
(() => {
  if (new URLSearchParams(location.search).get('popover') || !window.Space3D) return;
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = () => document.body.classList.contains('calm');
  const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e8 ? 0 : 1) + 'M' : Math.floor(n).toLocaleString();
  let V = null, ART = null; const PREV = { ig: null, bd: null };
  const byId = id => V?.catalogue.find(x => x.id === id);
  const who = w => (w === 'ig' ? (data.account?.rsn || 'Your account') : 'Your buddy');

  // ---- art: floor textures, sky pictures, models (asked for once, kept)
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function art() { if (!ART) ART = await api.invoke('spaceArt').catch(() => null) || { textures: {} }; return ART; }
  const TEX = {}; function tex(id) { const t = ART?.textures?.[id]; if (!t) return null; return TEX[id] || (TEX[id] = { w: t.w, h: t.h, dir: t.dir, speed: t.speed, rgba: b64(t.rgba) }); }
  const PIC = {}; function texUrl(id) { if (PIC[id]) return PIC[id]; const t = tex(id); if (!t) return '';
    const c = document.createElement('canvas'); c.width = t.w; c.height = t.h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(t.rgba), t.w, t.h), 0, 0); return (PIC[id] = c.toDataURL()); }
  const titleUrl = () => (ART?.title ? `data:image/jpeg;base64,${ART.title}` : '');
  const BUF = new Map();
  function model(key, ch, arg) { if (!BUF.has(key)) BUF.set(key, api.invoke(ch, arg).then(b => { if (!b) BUF.delete(key); return b; }).catch(() => { BUF.delete(key); return null; })); return BUF.get(key); }
  const objBuf = id => model('o:' + id, 'spaceObj', id), petBuf = npc => model('p:' + npc, 'spacePet', npc);
  // still pictures for the Edit Space lists (kept between runs)
  const THUMB = (() => { try { return JSON.parse(localStorage.getItem('space.thumbs') || '{}'); } catch { return {}; } })();
  let thumbSave = 0; const saveThumbs = () => { clearTimeout(thumbSave); thumbSave = setTimeout(() => { try { localStorage.setItem('space.thumbs', JSON.stringify(THUMB)); } catch {} }, 1500); };
  let thumbQ = Promise.resolve();
  function thumb(key, get) { if (THUMB[key]) return Promise.resolve(THUMB[key]);
    return (thumbQ = thumbQ.then(async () => { if (THUMB[key]) return THUMB[key]; const b = await get(); if (!b) return null; try { THUMB[key] = Space3D.thumb(b, 120, 96); saveThumbs(); } catch {} return THUMB[key]; })); }

  // ---- the cards that hold a Space
  // region(host) -> { l, t, w, h, kind } in the host's own pixels; stage() is where the character stands
  const SLOTS = { full: [[0.45, 0.60], [0.62, 0.58], [0.79, 0.60], [0.31, 0.62], [0.95, 0.62]], half: [[0.50, 0.62], [0.65, 0.60], [0.80, 0.62], [0.36, 0.64], [0.94, 0.64]],
    bud: [[0.50, 0.62], [0.66, 0.60], [0.82, 0.62], [0.36, 0.64], [0.95, 0.64]] };
  // pets that fly keep a little gap over the floor so their wings don't clip (everything else stands on its lowest point)
  const HOVER = { Heron: 16 };
  const ROAM = { full: [0.22, 0.70, 0.98, 0.97], half: [0.28, 0.72, 0.98, 0.97], bud: [0.26, 0.72, 0.98, 0.97] };
  // 0.19.1: the Today card's Space is a 230px band across the top; he stands 130px in, the plate takes the right.
  // 0.20.0: the Account page's top card and both buddy cards use the same band (bandcard.css)
  const PLATE = '.fe-a, .sc-plate';
  const band = (o) => ({ band: 230, cx: 130,
    region(h) { if (!h.querySelector(PLATE)) return null; const W = h.getBoundingClientRect().width; return { l: 0, t: 0, w: W, h: this.band, kind: W >= 1100 ? 'full' : W >= 720 ? 'half' : 'narrow' }; },
    // the open floor between him and the plate: decorations, pets and animals keep to it, so nothing walks behind a number
    zone(h) { const W = Math.max(1, h.getBoundingClientRect().width), pw = h.querySelector(PLATE)?.offsetWidth || W * 0.45;
      return [Math.min(0.6, (this.cx + 70) / W), Math.max(0.3, (W - pw + 10) / W)]; },
    fit: { full: [5, 6], half: [3, 3], narrow: [2, 2] }, after: h => h.closest('.scard') || h, ...o });
  const DEF = [
    band({ id: 'today-ig', w: 'ig', main: 'realModelData', find: () => $('#tab-today #q-iron') || $('#q-iron'), stage: h => h.querySelector(':scope > #fe-stage'), after: h => h }),
    band({ id: 'acct-ig', w: 'ig', main: 'realModelData', find: () => $('#fe2-band'), stage: h => h.querySelector('#fe-stage') }),
    band({ id: 'now-bd', w: 'bd', main: 'charModelData', find: () => $('#np-band'), stage: h => h.querySelector('.np-stage') }),
    band({ id: 'page-bd', w: 'bd', main: 'charModelData', find: () => $('#bd-band'), stage: h => h.querySelector('.bd-stage') })
  ];
  const CARDS = new Map();
  // 0.28.0: a still of the first Space on the page, for the Glass skin's backdrop (glass.js)
  window.BBSpaceSnap = (w, h) => { for (const c of CARDS.values()) { try { if (c.host?.isConnected) return c.sp.snap(w, h); } catch {} } return null; };
  const picks = w => { const p = V?.picks?.[w] || {}; const prev = PREV[w]; if (!prev) return p;
    return prev.kind === 'decor' ? { ...p, decor: [prev.id, ...(p.decor || []).filter(d => d !== prev.id)].slice(0, V.max.decor) } : { ...p, [prev.kind]: prev.id }; };
  const isOn = w => V && V.picks?.[w]?.on !== false;

  function attach(d, host) {
    const layer = document.createElement('div'); layer.className = 'space-l'; layer.innerHTML = '<div class="sky"></div>';
    host.prepend(layer); host.classList.add('has-space');
    const btn = document.createElement('button'); btn.className = 'sp-edit small'; btn.type = 'button'; btn.textContent = 'Edit Space'; btn.title = 'Floors, skies, decorations and pets';
    host.append(btn); btn.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); toggleEditor(c); });
    const pv = document.createElement('div'); pv.className = 'sp-pv'; host.append(pv);
    const sp = Space3D.create(layer, { fog: '#b9d6ff', pitch: 4, height: 0.6, calm });
    const c = { d, w: d.w, host, layer, sp, btn, pv, me: null, meKey: null, decor: [], pets: [], life: [], dkey: '', pkey: '', kind: 'full', face: 20 };
    const ro = new ResizeObserver(() => place(c)); ro.observe(host); c.ro = ro;
    host.addEventListener('contextmenu', (e) => { if (e.target.closest('input,textarea,select')) return; e.preventDefault(); menu(e, c); });
    turnable(c); CARDS.set(d.id, c); place(c); paint(c); mountMain(c);
    return c;
  }
  function detach(c) { c.ro?.disconnect(); try { c.sp.dispose(); } catch {} c.layer.remove(); c.btn.remove(); c.pv.remove(); c.host.classList.remove('has-space'); clearInterval(c.emote); CARDS.delete(c.d.id); }
  // keep each card's Space in step with the page (cards get redrawn, the Adventurer stage moves to the Adventurer tab and back)
  function sync() {
    for (const d of DEF) {
      const host = V && isOn(d.w) ? d.find() : null, c = CARDS.get(d.id);
      if (c && (c.host !== host || !host?.isConnected)) detach(c);
      if (host && !CARDS.has(d.id) && d.region(host)) attach(d, host);
    }
  }
  // size and place the scene: where the region is, where he stands, how tall he is
  function place(c) {
    const R = c.d.region(c.host); if (!R) return; const L = c.layer.style;
    L.left = R.l + 'px'; L.top = R.t + 'px'; L.width = Math.max(50, R.w) + 'px'; L.height = Math.max(50, R.h) + 'px';
    const kind = R.kind, changed = kind !== c.kind; c.kind = kind; c.host.dataset.space = kind;
    const st = c.d.stage(c.host), lr = c.layer.getBoundingClientRect();
    if (c.d.cx != null) { // straight-on camera at his spot, same size and place at every width, room above him for emotes
      if (c.me) { c.me.o.sx = c.d.cx / Math.max(1, lr.width); c.me.o.sy = 0.88; }
      const z = c.d.zone(c.host); c.decor.forEach(a => { a.o.sx = z[0] + (z[1] - z[0]) * a.slotAt; });
      c.sp.set({ height: c.isMap ? 0.46 : 0.66, cx: c.d.cx }); // 0.20.0: a real place shows more of itself round him
      const zk = kind + Math.round(lr.width / 60); if (zk !== c.zk) { c.zk = zk; c.dkey = ''; c.pkey = ''; paint(c); }
      return;
    }
    if (st && c.me) { const r = st.getBoundingClientRect(); c.me.o.sx = Math.min(0.5, Math.max(0.04, (r.left + r.width / 2 - lr.left) / lr.width)); c.me.o.sy = Math.min(0.97, Math.max(0.86, (r.bottom - lr.top - Math.min(16, r.height * 0.06)) / lr.height)); }
    c.sp.set({ height: kind === 'full' ? 0.6 : kind === 'half' ? 0.7 : 0.64 });
    if (changed) { c.dkey = ''; c.pkey = ''; paint(c); }
  }
  async function mountMain(c, fresh) {
    const has = c.d.stage(c.host)?.classList.contains('has-custom');
    if (has) { if (c.me) { c.sp.remove(c.me); c.me = null; } return; }
    if (fresh) BUF.delete('m:' + c.d.main);
    const buf = await model('m:' + c.d.main, c.d.main); if (!buf || !CARDS.has(c.d.id)) return;
    if (c.me && c.meKey === buf) return;
    if (c.me) c.sp.remove(c.me);
    c.me = c.sp.add(buf, { main: true, sx: c.d.cx != null ? c.d.cx / Math.max(1, c.layer.getBoundingClientRect().width) : 0.12, sy: c.d.cx != null ? 0.88 : 0.9, face: c.face }); c.meKey = buf; place(c);
    if (c.isMap) { c.sitting = false; paint(c); } // 0.20.0: he sits down again where the place has him sit
    clearInterval(c.emote);
    c.emote = setInterval(() => { const m = c.me; if (!m || calm() || document.hidden || c.sitting) return; const n = ['wave', 'yes', 'dance', 'yawn', 'flex'].filter(x => m.has(x));
      if (n.length && Math.random() < 0.6) m.play(n[Math.floor(Math.random() * n.length)], { repeat: false, done: () => m.play('idle') }); }, 14000 + Math.random() * 4000);
  }
  // drag him left and right to turn him, like the old box
  function turnable(c) {
    let x0 = null, f0 = 0, moved = false;
    c.host.addEventListener('pointerdown', (e) => { const st = c.d.stage(c.host); if (!c.me || e.button !== 0 || !st || !st.contains(e.target) || e.target.closest('button,a,input,select')) return; x0 = e.clientX; f0 = c.face; moved = false; });
    window.addEventListener('pointermove', (e) => { if (x0 == null) return; const dx = e.clientX - x0; if (!moved && Math.abs(dx) < 4) return; moved = true;
      c.face = ((f0 + dx * 1.2 + 540) % 360 + 360) % 360 - 180; c.sp.face(c.me, c.face); });
    window.addEventListener('pointerup', () => { if (x0 == null) return; x0 = null; if (moved) { c.host.addEventListener('click', (e) => { e.stopImmediatePropagation(); e.preventDefault(); }, { capture: true, once: true }); } });
  }

  // ---- draw a Space from its picks
  function sky(c, s) {
    const el = c.layer.querySelector('.sky'); el.innerHTML = '';
    el.style.background = s.over === 'title' ? (titleUrl() ? `center/cover url(${titleUrl()})` : `linear-gradient(${s.top}, ${s.bot} 75%)`) : `linear-gradient(${s.top}, ${s.bot} 75%)`;
    if (s.over && s.over !== 'title') { const u = texUrl(s.over); if (!u) return; const o = document.createElement('div'); o.className = 'ov' + (s.anim ? ' a' + s.anim : '');
      o.style.backgroundImage = `url(${u})`; o.style.backgroundSize = s.over === 17 ? '61px 61px' : '120px 120px'; o.style.mixBlendMode = 'screen'; if (s.over === 34 || s.over === 17) o.style.opacity = 0.55; el.append(o); }
  }
  // ---- 0.20.0 real places (mock-up v8): each place's light, weather, animals, birds or bats and the loot by his feet.
  // life: [model, how, how many, options]. roam = wanders the open floor, swim = on the water, shore = at the water's edge
  // (fishing spots), fly = crosses the sky now and then, still = stands. n<id> = an NPC, i<id> = a ground item.
  const DAYBIRD = ['n2069', 'fly', 2, { y: 640, every: 11000 }], NIGHTBAT = ['n2827', 'fly', 2, { y: 520, every: 9000, dur: 11000 }];
  const BUTTERFLY = (n) => ['n234', 'roam', n, { speed: 0.4, ground: false }];
  const LAVA = { tint: 0xffcfae, sky: 0xff9a60, ground: 0x4a0c00, hi: 2.1, key: 0xff8a40, ki: 1.9 };
  const FX = {
    varlamore: { p: 'leaves', L: { tint: 0xfff3e0, key: 0xffe6bf }, life: [['n14809', 'roam', 1, { speed: 0.7 }], BUTTERFLY(2), DAYBIRD], loot: 'i995' },
    lovakengj: { p: 'snow', L: { tint: 0xeef2fa, key: 0xdfe8ff, ki: 1.4 }, fire: true, life: [['n1347', 'roam', 1, { speed: 0.8 }], DAYBIRD], loot: 'i995' },
    jungle: { p: 'fireflies', L: { tint: 0xf6ffec, key: 0xfff4c8 }, life: [['n1469', 'roam', 1, {}], ['n1827', 'still', 1, { sx: 0.62, sy: 0.78 }], ['n14809', 'roam', 1, { speed: 0.7 }], BUTTERFLY(2)], night: [NIGHTBAT], loot: 'i995' },
    fossil: { p: 'spores', L: { tint: 0xe8ecff, sky: 0xdcecff, key: 0xd6ffe0 }, life: [['n7785', 'still', 1, { sx: 0.55, sy: 0.8, face: -40 }], BUTTERFLY(1), NIGHTBAT], loot: 'i995' },
    lumbridge: { p: 'leaves', life: [['n1838', 'swim', 2, {}], ['n2001', 'swim', 1, {}], ['n1527', 'shore', 2, {}], ['n2790', 'roam', 1, { speed: 0.6 }], ['n2792', 'roam', 1, { speed: 0.6 }], BUTTERFLY(2), DAYBIRD], loot: 'i995' },
    falador: { p: 'petals', sit: true, life: [['n1831', 'swim', 1, { speed: 0.6 }], ['n1838', 'swim', 2, {}], ['n2001', 'swim', 2, {}], ['n1416', 'roam', 1, { speed: 1.2 }], BUTTERFLY(3), DAYBIRD], loot: 'i995' },
    fightcaves: { p: 'embers', L: LAVA, glow: 'rgba(255,90,10,.55)', pitch: 9, boss: { m: 'boss3127', sx: 0.55, sy: 0.36, face: -20, s: 0.9 },
      life: [['n2191', 'roam', 1, { speed: 0.5 }], ['n2189', 'fly', 2, { y: 260, every: 7000, dur: 9000, z0: 6 }]], loot: 'i6529' },
    poh: { p: 'leaves', sit: true, life: [BUTTERFLY(2), DAYBIRD], night: [NIGHTBAT] }
  };
  const OUTDOOR = new Set(['varlamore', 'lovakengj', 'jungle', 'fossil', 'lumbridge', 'falador', 'poh']);
  const NIGHT = { tint: 0x8a96c0, sky: 0x9aa8d8, ground: 0x14142a, hi: 1.2, key: 0xb8c4ff, ki: 0.7, night: true };
  const isNight = () => { const h = new Date().getHours(); return h >= 19 || h < 6; };
  const lifeBuf = k => model('l:' + k, 'spaceModel', k);
  // a place is built from the game files the first time (a few seconds), then read from disk
  const PL = {}, PLD = {};
  function placeData(id) { if (!PL[id]) PL[id] = api.invoke('spacePlace', id).then(r => { if (!r?.map) { delete PL[id]; return r || null; }
    for (const [t, d] of Object.entries(r.map.texs || {})) if (!Space3D.TEX?.[t]) { Space3D.TEX = Space3D.TEX || {}; Space3D.TEX[t] = { w: d.w, h: d.h, dir: d.dir, speed: d.speed, rgba: b64(d.rgba) }; }
    const add = it => ({ ...it, buf: r.models[it.m] || null });
    return (PLD[id] = { ...r.map, texs: null, scenery: (r.map.scenery || []).map(add), props: (r.map.props || []).map(add), fireBuf: r.models[r.map.fire] || null }); }).catch(() => { delete PL[id]; return null; });
    return PL[id]; }
  function clearPlace(c) { c.sp.setMap(null); c.sp.clearLife(); c.sp.glint(null); c.sp.setLight({}); c.sp.setParticles(null); c.life.forEach(a => c.sp.remove(a)); c.life = [];
    if (c.boss) { c.sp.remove(c.boss); c.boss = null; } c.layer.querySelector('.fxg')?.remove(); c.mapId = null; c.lk = ''; c.isMap = false; c.sitting = false; c.sp.set({ pitchDeg: undefined }); }
  async function paintPlace(c, f, night) {
    const id = f.place, fx = FX[id] || {}, tok = c.tok;
    if (c.mapId !== id) {
      if (!PLD[id]) { c.pv.innerHTML = `Building <b>${esc(f.name)}</b> from your game files…`; c.pv.classList.add('on'); c.building = true; }
      const m = await placeData(id); c.building = false; if (tok !== c.tok || !CARDS.has(c.d.id)) return;
      if (!m?.grid) { c.pv.classList.remove('on'); c.sp.setFloor(tex(129)); toast(`Couldn't build ${f.name}${m?.error ? ': ' + m.error : ''}. Showing grass for now.`); return; }
      // a campfire beside you where it's cold (the game's own animated Fire)
      const sg = m.turn === 2 ? -1 : 1, sc = fx.fire && m.fireBuf ? [...m.scenery, { m: m.fire, buf: m.fireBuf, x: 190 * sg, y: 0, z: -40 * sg, ry: 0, fl: 1 }] : m.scenery;
      c.life.forEach(a => c.sp.remove(a)); c.life = []; if (c.boss) { c.sp.remove(c.boss); c.boss = null; }
      c.sp.setMap({ ...m, scenery: sc }); c.mapId = id; c.isMap = true; c.lk = ''; c.pv.classList.remove('on'); place(c);
      setTimeout(() => { if (c.mapId === id && CARDS.has(c.d.id)) try { THUMB['pl:' + id] = c.sp.snap(200, 80); saveThumbs(); } catch {} }, 2500);
    }
    c.sp.set({ pitchDeg: fx.pitch || 14 });
    const z = c.d.zone(c.host), W = c.layer.getBoundingClientRect().width || 1000, lk = [id, night, c.kind, Math.round(W / 60)].join(':');
    if (c.lk !== lk) { c.lk = lk; const m = PLD[id];
      c.sp.clearLife(); c.life.forEach(a => c.sp.remove(a)); c.life = []; if (c.boss) { c.sp.remove(c.boss); c.boss = null; }
      const L = [...(fx.life || []), ...((night && fx.night) || [])].filter(l => !(night && l === DAYBIRD));
      for (const [k, how, n, o] of L) for (let i = 0; i < n; i++) { const buf = await lifeBuf(k); if (c.lk !== lk || !CARDS.has(c.d.id)) return; if (!buf) continue;
        try {
          if (how === 'roam') { const a = c.sp.roam(buf, [z[0], 0.7, z[1] - 0.02, 0.95], { speed: o.speed, ground: o.ground ?? true, shadow: o.ground === false ? 0 : 0.6 }); if (o.ground === false) a.group.children[1].visible = false; c.life.push(a); }
          else if (how === 'still') c.life.push(c.sp.add(buf, { sx: z[0] + (z[1] - z[0]) * (o.sx ?? 0.5) + i * 0.03, sy: o.sy ?? 0.8, face: o.face ?? 0, ground: true, shadow: 0.6 }));
          else if (how === 'swim' && m.water?.length) c.sp.addLife(buf, { mode: 'swim', tiles: m.water, jit: true, speed: o.speed || 0.5, r: 4 });
          else if (how === 'shore' && m.shore?.length) c.sp.addLife(buf, { mode: 'still', tiles: m.shore, dy: 2 });
          else if (how === 'fly') c.sp.addLife(buf, { mode: 'fly', ...o, delay: 1500 + i * 2500 });
        } catch {} }
      for (const q of m.smoke || []) c.sp.addSmoke(q[0], q[1], q[2], { k: 1.2 });
      // the boss at the back of its room
      if (fx.boss) { const b = fx.boss, buf = await lifeBuf(b.m); if (c.lk !== lk) return; if (buf) try { c.boss = c.sp.add(buf, { sx: z[0] + (z[1] - z[0]) * b.sx, sy: b.sy, face: b.face, shadow: 0.6, ground: true }); c.boss.group.scale.setScalar(b.s || 1); } catch {} }
      // a dropped item right by his feet that glints now and then
      const lb = fx.loot ? await lifeBuf(fx.loot) : null; if (c.lk !== lk) return; try { c.sp.glint(lb, { sx: (c.d.cx + 46) / W, sy: 0.93, face: 30 }); } catch {}
    }
    c.sp.setLight(night ? NIGHT : fx.L || {}); c.sp.setParticles(night && fx.p === 'leaves' ? 'fireflies' : fx.p || null);
    let g = c.layer.querySelector('.fxg'); if (fx.glow) { if (!g) { g = document.createElement('div'); g.className = 'fxg'; c.layer.append(g); } g.style.background = `radial-gradient(120% 70% at 45% 115%, ${fx.glow}, transparent 70%)`; } else g?.remove();
    // what he does here: sits on the bench or the grass in a park or garden
    const m0 = c.me; if (m0) { if (fx.sit && m0.has('sit')) { if (!c.sitting) { c.sitting = true; m0.has('sitDown') ? m0.play('sitDown', { repeat: false, done: () => m0.play('sit') }) : m0.play('sit'); } }
      else if (c.sitting) { c.sitting = false; m0.play('idle'); } }
  }
  async function paint(c) {
    if (!V) return; await art(); if (!CARDS.has(c.d.id)) return;
    const tok = c.tok = (c.tok || 0) + 1;
    const p = picks(c.w), f = byId(p.floor) || byId('lumbridge') || byId('grass'), isPlace = !!f.place, night = isPlace && OUTDOOR.has(f.place) && isNight();
    // a real place brings its own sky (and night after 7 PM outside); the Skies list is for the texture floors
    const s = isPlace ? byId(night ? 'night' : f.sky) || byId('day') : byId(p.sky) || byId('day');
    sky(c, s); c.sp.setFog(s.fog); c.night = night;
    if (isPlace) await paintPlace(c, f, night); else { if (c.mapId || c.isMap) { clearPlace(c); place(c); } c.sp.setFloor(tex(f.tex)); }
    if (tok !== c.tok || !CARDS.has(c.d.id)) return;
    const fit = c.d.fit?.[c.kind], z = c.d.zone?.(c.host), nd = isPlace ? 0 : fit ? Math.min(fit[0], V.max.decor) : V.max.decor;   // decorations: texture floors only (on hold for places)
    const ids = (p.decor || []).slice(0, nd).filter(id => byId(id));
    const slots = z ? ids.map((_, i) => [z[0] + (z[1] - z[0]) * (ids.length === 1 ? 0.5 : (i + 0.5) / ids.length), 0.6, ids.length === 1 ? 0.5 : (i + 0.5) / ids.length]) : (SLOTS[c.kind] || SLOTS.full);
    const want = ids.map((id, i) => ({ id, slot: slots[i] }));
    const key = JSON.stringify(want) + c.kind;
    if (c.dkey !== key) { c.dkey = key; c.decor.forEach(a => c.sp.remove(a)); c.decor = [];
      for (const x of want) { const it = byId(x.id), b = await objBuf(x.id); if (!b || c.dkey !== key || !CARDS.has(c.d.id)) continue;
        try { const a = c.sp.add(b, { sx: x.slot[0], sy: x.slot[1], face: z ? 0 : x.slot[0] > 0.7 ? -25 : x.slot[0] < 0.4 ? 25 : 0, shadow: 0.6, scale: (it.scale || 1) * (z ? 0.85 : 1), ground: true }); a.slotAt = x.slot[2]; c.decor.push(a); } catch {} } }
    // your real pets walk about your Space; the buddy's cards keep to the place's own animals there
    const pets = (c.w === 'bd' && isPlace ? [] : V.pets?.[c.w] || []).filter(x => p.pets == null || p.pets.includes(x.name)).slice(0, fit ? Math.min(fit[1], V.max.pets) : V.max.pets), pk = JSON.stringify(pets.map(x => x.id)) + c.kind + (c.mapId || '');
    if (c.pkey !== pk) { c.pkey = pk; c.pets.forEach(a => c.sp.remove(a)); c.pets = [];
      for (const x of pets) { const b = await petBuf(x.id); if (!b || c.pkey !== pk || !CARDS.has(c.d.id)) continue; const box = z ? [z[0], 0.74, z[1] - 0.02, 0.96] : ROAM[c.kind] || ROAM.full;
        try { c.pets.push(c.sp.roam(b, box, { hover: HOVER[x.name] || 0 })); } catch {} } }
    const P = PREV[c.w];
    if (P) { const it = byId(P.id), r = V.unlock[c.w][P.id];
      c.pv.innerHTML = `Preview: <b>${esc(it.name)}</b> · unlocks at ${esc(r.t)} (${c.w === 'ig' ? 'you' : 'buddy'}: ${fmt(Math.min(r.have, r.need))})<button type="button" class="small">End preview</button>`; c.pv.classList.add('on');
      c.pv.querySelector('button').onclick = (e) => { e.stopPropagation(); PREV[c.w] = null; repaint(c.w); }; }
    else if (!c.building) c.pv.classList.remove('on');
  }
  // night falls (7 PM) and lifts (6 AM) on the places outside
  setInterval(() => { for (const c of CARDS.values()) if (c.mapId && OUTDOOR.has(c.mapId) && c.night !== isNight()) paint(c); }, 60e3);
  function repaint(w) { for (const c of CARDS.values()) if (!w || c.w === w) paint(c); for (const ed of $$('.sp-ed')) if (!w || ed.dataset.for === w) editor(ed); }

  // ---- right-click menu on a Space card
  function menu(e, c) {
    $('.sp-menu')?.remove(); const m = document.createElement('div'); m.className = 'sp-menu';
    m.innerHTML = `<button type="button" data-a="edit">Edit Space</button><button type="button" data-a="off">Hide this Space</button>`;
    m.style.left = Math.min(e.clientX, innerWidth - 170) + 'px'; m.style.top = Math.min(e.clientY, innerHeight - 80) + 'px'; document.body.append(m);
    m.addEventListener('click', async (ev) => { ev.stopPropagation(); const a = ev.target.closest('[data-a]')?.dataset.a; m.remove();
      if (a === 'edit') toggleEditor(c, true); if (a === 'off') { await save(c.w, { on: false }); toast(`${who(c.w)}'s Space is hidden. Turn it back on in Settings › Appearance.`); } });
    setTimeout(() => document.addEventListener('click', () => m.remove(), { once: true }), 0);
  }

  // ---- the Edit Space panel (opens under the card)
  function toggleEditor(c, force) {
    const id = 'sp-ed-' + c.d.id; let ed = document.getElementById(id);
    if (ed && !force) { closeEditor(ed); return; }
    $$('.sp-ed').forEach(closeEditor);
    ed = document.createElement('div'); ed.className = 'sp-ed card'; ed.id = id; ed.dataset.for = c.w; ed.dataset.tab = 'floor'; ed.dataset.card = c.d.id;
    (c.d.after?.(c.host) || c.host).after(ed); c.btn.classList.add('on'); editor(ed); ed.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function closeEditor(ed) { const w = ed.dataset.for; ed.remove(); for (const c of CARDS.values()) c.btn.classList.remove('on'); if (PREV[w]) { PREV[w] = null; repaint(w); } }
  const req = (r, w) => { if (r.ok) return ''; const pc = Math.min(100, 100 * r.have / Math.max(1, r.need));
    return `<div class="sp-r">${esc(r.t)}<br>${w === 'ig' ? 'You' : 'Buddy'}: ${fmt(Math.min(r.have, r.need))} / ${fmt(r.need)}</div><div class="sp-pb"><i style="width:${pc}%"></i></div>`; };
  function editor(ed) {
    if (!V) return; const w = ed.dataset.for, tab = ed.dataset.tab, s = V.picks[w], U = V.unlock[w];
    const list = k => V.catalogue.filter(x => x.kind === k), n = l => l.filter(x => U[x.id]?.ok).length;
    const F = list('floor'), S = list('sky'), D = list('decor'), pets = V.pets?.[w] || [];
    const tile = (x, on, pic, num) => `<div class="sp-it${on ? ' on' : ''}${U[x.id].ok ? '' : ' lock'}" data-id="${x.id}" tabindex="0">${on ? `<span class="sp-tick">${num || '✓'}</span>` : ''}${U[x.id].ok ? '' : '<span class="sp-lk">locked</span>'}${pic}<div class="sp-n">${esc(x.name)}</div>${req(U[x.id], w)}</div>`;
    let body = '';
    if (tab === 'floor') { const pl = F.filter(x => x.place), tx = F.filter(x => !x.place);
      // 0.20.0: real places first. Their picture is taken from the card the first time each one shows
      const ppic = x => `<div class="sp-pic sp-place">${THUMB['pl:' + x.id] ? `<img src="${THUMB['pl:' + x.id]}" alt="">` : '<span class="muted small">picture after first look</span>'}</div>`;
      body = `<div class="sp-gh">Real places <small>${n(pl)} / ${pl.length}</small></div><div class="sp-grid sp-wide">${pl.map(x => tile(x, s.floor === x.id, ppic(x))).join('')}</div>
        <div class="sp-gh">Textures <small>${n(tx)} / ${tx.length}</small></div><div class="sp-grid">${tx.map(x => tile(x, s.floor === x.id, `<div class="sp-sw" style="background-image:url(${texUrl(x.tex)})"></div>`)).join('')}</div>`; }
    else if (tab === 'sky') body = `<div class="sp-grid">${S.map(x => tile(x, s.sky === x.id, `<div class="sp-sw" style="background:${x.over === 'title' && titleUrl() ? `center/cover url(${titleUrl()})` : `${x.over && x.over !== 'title' && texUrl(x.over) ? `url(${texUrl(x.over)}) 0 0/40px 40px, ` : ''}linear-gradient(${x.top},${x.bot})`};background-blend-mode:screen"></div>`)).join('')}</div>`;
    else if (tab === 'decor') {
      const grp = (t, l) => `<div class="sp-gh">${t} <small>${n(l)} / ${l.length}</small></div><div class="sp-grid">${l.map(x => tile(x, (s.decor || []).includes(x.id), `<div class="sp-pic" data-thumb="o:${x.id}">${THUMB['o:' + x.id] ? `<img src="${THUMB['o:' + x.id]}" alt="">` : '<span class="sp-ld"></span>'}</div>`, (s.decor || []).indexOf(x.id) + 1)).join('')}</div>`;
      body = grp('Trophies and capes', D.filter(x => x.group === 'trophy')) + grp('House garden', D.filter(x => x.group === 'garden'));
    } else body = pets.length ? `<div class="sp-grid">${pets.map(p => { const on = s.pets == null || s.pets.includes(p.name);
      return `<div class="sp-it${on ? ' on' : ''}" data-pet="${esc(p.name)}" tabindex="0">${on ? '<span class="sp-tick">✓</span>' : ''}<div class="sp-pic" data-thumb="p:${p.id}">${THUMB['p:' + p.id] ? `<img src="${THUMB['p:' + p.id]}" alt="">` : '<span class="sp-ld"></span>'}</div><div class="sp-n">${esc(p.name)}</div></div>`; }).join('')}</div>`
      : `<p class="sp-hint">${w === 'bd' ? "Your buddy hasn't got a pet on his log yet. Any pet he rolls walks here right away." : 'No pets on your collection log yet (from TempleOSRS). Any pet you get walks here.'}</p>`;
    const hint = { floor: 'Pick a floor. Real places come from your own game files: the first time you pick one it takes a few seconds to build. Click a locked one to preview it on the card.',
      sky: 'Pick a sky for the texture floors. Real places bring their own sky (and night after 7 PM outside). Locked ones preview too.',
      decor: `Decorations show on the texture floors (real places have their own scenery). Up to ${V.max.decor}, along the back of the floor. The number is its spot (1 to 3 in the middle, 4 on the left, 5 on the right). Click again to take one away.`,
      pets: `Pets from ${w === 'ig' ? 'your' : "his"} collection log. Up to ${V.max.pets} walk about.` }[tab];
    const all = F.length + S.length + D.length;
    ed.innerHTML = `<div class="sp-eh"><b>${esc(who(w))}'s Space</b><span class="muted small">${n(F) + n(S) + n(D)} of ${all} unlocked${w === 'bd' ? ' · his kill-count goals are half of yours' : ''}</span>
      <div class="sp-tabs">${[['floor', `Floors ${n(F)}/${F.length}`], ['sky', `Skies ${n(S)}/${S.length}`], ['decor', `Decorations ${n(D)}/${D.length}`], ['pets', `Pets ${pets.length}`]].map(([k, t]) => `<button type="button" data-tab="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('')}</div>
      <button type="button" class="small ghost" data-off>Hide Space</button><button type="button" class="small" data-x>Done</button></div><p class="sp-hint">${hint}</p>${body}`;
    ed.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { ed.dataset.tab = b.dataset.tab; editor(ed); });
    ed.querySelector('[data-x]').onclick = () => closeEditor(ed);
    ed.querySelector('[data-off]').onclick = async () => { closeEditor(ed); await save(w, { on: false }); toast(`${who(w)}'s Space is hidden. Turn it back on in Settings › Appearance.`); };
    ed.querySelectorAll('.sp-it[data-id]').forEach(el => el.onclick = () => pick(w, tab, el.dataset.id));
    ed.querySelectorAll('.sp-it[data-pet]').forEach(el => el.onclick = () => { const name = el.dataset.pet, cur = s.pets == null ? pets.map(p => p.name) : s.pets;
      save(w, { pets: cur.includes(name) ? cur.filter(x => x !== name) : [...cur, name].slice(-V.max.pets) }); });
    // fill the pictures that aren't made yet, one at a time
    ed.querySelectorAll('[data-thumb] .sp-ld').forEach(sp => { const box = sp.parentElement, k = box.dataset.thumb, [t, id] = [k[0], k.slice(2)];
      thumb(k, () => (t === 'o' ? objBuf(id) : petBuf(+id))).then(u => { if (u && box.isConnected) box.innerHTML = `<img src="${u}" alt="">`; else if (box.isConnected) box.innerHTML = '<span class="muted small">no picture</span>'; }); });
  }
  async function pick(w, tab, id) {
    const x = byId(id); if (!x) return;
    if (!V.unlock[w][id]?.ok) { PREV[w] = PREV[w]?.id === id ? null : { kind: tab, id }; repaint(w); return; }
    PREV[w] = null; const s = V.picks[w];
    if (tab === 'decor') await save(w, { decor: (s.decor || []).includes(id) ? s.decor.filter(d => d !== id) : [...(s.decor || []), id].slice(-V.max.decor) });
    else await save(w, { [tab]: id });
  }
  async function save(w, p) { const v = await api.invoke('spacesSet', { who: w, ...p }); if (v) { V = v; sync(); repaint(w); } }

  // ---- "Space unlocked!" like the game's collection log popup
  function popup(f) {
    const box = document.createElement('div'); box.className = 'sp-pop';
    box.innerHTML = `<div class="t">Space unlocked!</div><div class="b">${esc(f.name)}</div><div class="s">${f.who === 'bd' ? "For your buddy's Space" : 'For your Space'} · ${esc(f.t)}</div>`;
    box.onclick = () => { box.remove(); const c = [...CARDS.values()].find(x => x.w === f.who); if (c) { showTab(c.d.id === 'page-bd' ? 'buddy' : 'today'); toggleEditor(c, true); } };
    const n = $$('.sp-pop').length; box.style.top = (16 + n * 74) + 'px'; document.body.append(box); setTimeout(() => box.classList.add('go'), 6500); setTimeout(() => box.remove(), 7200);
  }

  // ---- data from the app
  api.onData((topic, payload) => {
    if (topic === 'spaces') { V = payload; sync(); repaint(); }
    if (topic === 'spaceUnlock') popup(payload);
    if (topic === 'char' && V) { const c = CARDS.get('now-bd') || CARDS.get('page-bd'); if (c && Date.now() - (c.mainAt || 0) > 300e3) { c.mainAt = Date.now(); BUF.delete('m:charModelData'); for (const x of CARDS.values()) if (x.w === 'bd') mountMain(x); } }
  });
  // your look changed (gear, Make, avatar): stand the new one in the Space too
  const orig = window.mountFeChar; if (orig) window.mountFeChar = async (...a) => { const r = await orig(...a); BUF.delete('m:realModelData'); const c = CARDS.get('today-ig'); if (c) mountMain(c); return r; };
  document.addEventListener('bb-head', () => { BUF.delete('m:charModelData'); for (const x of CARDS.values()) if (x.w === 'bd') mountMain(x); });
  new MutationObserver(() => { const c = CARDS.get('today-ig'); if (c) mountMain(c); }).observe($('#fe-stage') || document.body, { attributes: true, attributeFilter: ['class'] });
  setInterval(sync, 1500);
  for (const w of ['ig', 'bd']) { const box = document.getElementById('sp-on-' + w); if (box) box.addEventListener('change', () => save(w, { on: box.checked })); }
  const ticks = () => { for (const w of ['ig', 'bd']) { const box = document.getElementById('sp-on-' + w); if (box && V) box.checked = isOn(w); } };
  api.onData((t) => { if (t === 'spaces') ticks(); });
  window.Spaces = { show: async (w, on = true) => save(w, { on }), view: () => V, cards: CARDS, repaint, popup };
  api.invoke('spaces').then(v => { if (v) { V = v; sync(); repaint(); ticks(); } });
})();
