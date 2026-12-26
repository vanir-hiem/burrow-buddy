// Your in-app character: his 3D picture, the Make and Equipment tabs of the Buddy page, and Today's "Your buddy" card. buddy.js draws the other tabs.
// Loads after panel.js, today.js and fe.js and uses their helpers ($, esc, num, data, R, api, showTab, toast, working, setUI, Today).
(() => {
  const SK = (k) => `../assets/clan/skills/${k}.png`;
  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
  const SLOTN = { 0: 'Head', 1: 'Cape', 2: 'Neck', 3: 'Weapon', 4: 'Body', 5: 'Shield', 7: 'Legs', 9: 'Hands', 10: 'Feet', 12: 'Ring', 13: 'Ammo' };
  // Today and the account page are your real account; Buddy is the app's own.
  let V = null, ICONS = {}, CL = null; const { draw } = window.Today;
  const iname = (id) => ICONS[id]?.name || CL?.names?.[id] || ItemNames[id] || `Item ${id}`;
  const src = (id) => (ICONS[id] ? ItemIcon.draw(ICONS[id], id) : '');
  const ic = (id, cls = 'px') => { const u = src(id); return u ? `<img class="${cls}" src="${u}" alt="${esc(iname(id))}">` : ''; };
  // a picture that is not there leaves the item's name in its place, or an empty place (alt '') where the name stands beside it
  const art = (id, alt = iname(id)) => { const u = src(id); return u ? `<img class="px" src="${u}" alt="${esc(alt)}">` : alt === '' ? '<i></i>' : `<span class="ir-art">${esc(iname(id))}</span>`; };
  const bsub = () => document.querySelector('#buddy-nav [aria-current=true]')?.dataset.bsub || 'overview';
  const buddyOn = () => $('#tab-buddy')?.classList.contains('on');

  // what comes from the game files on this PC: the collection log and the item pictures
  R.clog = (v) => { const first = !CL?.ready && v?.ready; CL = v; if (first) api.invoke('charIcons').catch(() => null).then(i => { ICONS = i || ICONS; window.Buddy?.paint(); window.Fe?.render(); }); else if (buddyOn()) window.Buddy?.paint(); };
  api.invoke('clog').then((v) => R.clog(v)).catch(() => {}); // looked up when the answer comes: other files add to R.clog after this one
  document.addEventListener('click', (e) => {
    const clue = e.target.closest('[data-openclue]'); if (clue) working(clue, async () => { const r = await api.invoke('charOpenClue').catch(() => null); if (!r?.ok) return toast(r?.msg || 'Could not open the clue. Try again.');
      window.Buddy.casket(r); });
    if (e.target.closest('[data-cc-go]')) { e.stopPropagation(); openChar('make'); }
  });

  // ---------- Today: the character ----------
  // he stands in the Space panel (and on the account page's Overview, the same stage moves there)
  let feM = null, feTurn = 0, feEmote = 0;
  async function mountFeChar() {
    if (!window.Mascot3D) return false;
    const buf = await api.invoke('realModelData'); if (!buf) return false;
    const el = $('#char3d'); el.querySelectorAll('canvas').forEach(c => c.remove()); el.classList.remove('failed'); el.classList.add('m3');
    unmountFeChar(true);
    const st = $('#fe-stage'), h = Math.max(170, Math.min(320, (st?.clientHeight || 260) - 6)), w = Math.max(150, Math.min(220, st?.clientWidth || 180));
    Mascot3D.SIZES.FE = [w, h];
    try { feM = Mascot3D.create(el, buf, { look: 'smooth', size: 'FE', face: 20 }); feM.play('idle'); } catch { return false; }

    const calm = () => document.body.classList.contains('calm');
    feEmote = setInterval(() => { if (!feM || calm() || document.hidden || $('#fe-stage')?.classList.contains('has-custom')) return; const n = ['wave', 'yes', 'dance', 'yawn', 'flex'].filter(x => feM.has(x)); if (n.length) feM.play(n[Math.floor(Math.random() * n.length)], { repeat: false, done: () => feM?.play('idle') }); }, 14000);
    // 0.13.0: no spinning unless Settings › Mascot › Turn slowly is on; drag him to turn him
    el._face = 20; const slow = (await api.invoke('mascot'))?.mascot?.turn === true;
    if (slow) feTurn = setInterval(() => { if (!feM || calm() || document.hidden || el._drag) return; let f = (el._face + 2 + 540) % 360 - 180; el._face = f; feM.set({ face: f }); }, 90);
    dragTurn(el, () => feM);
    return true;
  }
  function unmountFeChar(keep) { clearInterval(feTurn); clearInterval(feEmote); if (feM) { feM.dispose(); feM = null; } if (!keep) $('#char3d')?.classList.remove('m3'); }
  // drag left / right to turn the character (works on any stage that holds a Mascot3D view)
  function dragTurn(el, get) {
    if (el._dragOn) return; el._dragOn = true; let x0 = null, f0 = 0;
    el.addEventListener('pointerdown', (e) => { if (!get() || e.button !== 0) return; x0 = e.clientX; f0 = el._face || 0; el._drag = false; });
    el.addEventListener('pointermove', (e) => { if (x0 == null) return; const dx = e.clientX - x0; if (!el._drag && Math.abs(dx) < 4) return;
      if (!el._drag) { el._drag = true; try { el.setPointerCapture(e.pointerId); } catch {} el.style.cursor = 'grabbing'; }
      const f = ((f0 + dx * 1.2 + 540) % 360 + 360) % 360 - 180; el._face = f; get()?.set({ face: f }); });
    const up = () => { x0 = null; el.style.cursor = ''; setTimeout(() => { el._drag = false; }, 0); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.title = el.title || 'Drag to turn';
  }
  window.dragTurn = dragTurn;
  // 0.13.0: the app's own picture (top-left, the tray and the window) is your character's head, drawn from the game files
  // 0.17.0: the head is found in the picture instead of cut from a fixed spot, so it's centred whatever he holds or wears,
  // and drawn bigger and sharper (96px). headShot() is also used by the Today buddy card.
  async function headShot(buf, out = 96, face = 15) {
    if (!buf || !window.Mascot3D) return null;
    Mascot3D.SIZES.HEAD = [720, 720];
    const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(host);
    try {
      const h = Mascot3D.create(host, buf, { look: 'smooth', size: 'HEAD', face }); await new Promise(r => setTimeout(r, 300));
      const cv = h.canvas, W = cv.width, H = cv.height, c1 = document.createElement('canvas'); c1.width = W; c1.height = H;
      const g1 = c1.getContext('2d'); g1.drawImage(cv, 0, 0); const px = g1.getImageData(0, 0, W, H).data; h.dispose();
      const on = (x, y) => px[(y * W + x) * 4 + 3] > 40;
      const runAt = (y, x0) => { if (!on(x0, y)) return null; let a = x0, b = x0; while (a > 0 && on(a - 1, y)) a--; while (b < W - 1 && on(b + 1, y)) b++; return [a, b]; };
      // 1. his middle: the widest run of pixels over the lower half of the picture is his body (not a staff, which is thin)
      let cx = W / 2, best = 0;
      for (let y = Math.round(H * 0.3); y < Math.round(H * 0.8); y += 3) for (let x = 0; x < W;) { if (!on(x, y)) { x++; continue; } const a = x; while (x < W && on(x, y)) x++; if (x - a > best) { best = x - a; cx = (a + x) / 2; } }
      cx = Math.round(cx);
      // 2. the top of his head: the first row, from the top, that has pixels right above his middle
      let top = -1; for (let y = 0; y < H && top < 0; y++) for (let x = cx - Math.round(W * 0.02); x <= cx + Math.round(W * 0.02); x++) if (on(x, y)) { top = y; break; }
      if (top < 0) return null;
      // 3. his feet: the last row with pixels under his middle. A head is about a seventh of his height.
      let feet = H - 1; for (let y = H - 1; y > top; y--) { let hit = false; for (let x = cx - Math.round(W * 0.08); x <= cx + Math.round(W * 0.08); x++) if (on(x, y)) { hit = true; break; } if (hit) { feet = y; break; } }
      const tall = feet - top, size = tall * 0.21, sy = top - tall * 0.012;
      let sumX = 0, nX = 0; for (let y = Math.round(top + tall * 0.03); y < top + tall * 0.11; y++) { const r = runAt(y, cx); if (r) { sumX += (r[0] + r[1]) / 2; nX++; } }
      const hx = nX ? sumX / nX : cx;
      const c2 = document.createElement('canvas'); c2.width = c2.height = out; const g2 = c2.getContext('2d'); g2.imageSmoothingQuality = 'high';
      g2.drawImage(c1, hx - size / 2, sy, size, size, 0, 0, out, out);
      return c2.toDataURL();
    } catch { return null; } finally { host.remove(); }
  }
  let headFor = null;
  async function brandHead(buf, key) {
    if (!buf || headFor === key) return; headFor = key;
    const url = await headShot(buf, 96); if (!url) return;
    for (const b of document.querySelectorAll('#brand img,#winbar img')) b.src = url; window.BBHead = url; document.dispatchEvent(new CustomEvent('bb-head', { detail: url })); api.invoke('brandIcon', url);
  }
  window.headShot = headShot;
  window.mountFeChar = mountFeChar; window.unmountFeChar = unmountFeChar; window.brandHead = brandHead;

  // ---------- Today: Your buddy ----------
  function charCard() {
    const box = $('#cc-body'); if (!box || !V) return; const { goal, long } = window.Today, now = V.now?.skill, at = $('#cc-now');
    const cur = now && now !== 'combat' ? now : V.last?.skill && V.last.skill !== 'combat' ? V.last.skill : [...V.skills].sort((a, b) => b.mins - a.mins)[0]?.skill || 'woodcutting';
    const s = V.skills.find(x => x.skill === cur), nx = V.skills.flatMap(x => x.gear.filter(g => !g.ok).map(g => ({ ...g, skill: x.skill, level: x.level, gap: g.req - x.level }))).sort((a, b) => a.gap - b.gap)[0];
    const doing = !now ? 'Not playing right now' : now === 'combat' ? `Fighting${V.now.boss ? ` ${V.now.boss}` : ''}` : `Training ${cap(now)}`;
    if (at.textContent !== doing) at.textContent = doing; at.dataset.s = now ? 'run' : 'off';
    draw(box, `<div class="td-game">${goal(`<img class="px" src="${SK(cur)}" alt="">`, `${cap(cur)} ${s.level}`, s.level < 99 ? `${long(s.next)} to ${s.level + 1}` : 'Maxed', s.level >= 99 ? 100 : (s.mins - s.from) / Math.max(1, s.mins - s.from + s.next) * 100)}
      ${nx ? goal(ic(nx.id), iname(nx.id), `at ${cap(nx.skill)} ${nx.req}`) : ''}</div><p class="bu-quiet">${long(s.mins)} of ${esc(cap(cur))} so far.${nx ? ` The next thing to unlock is ${esc(iname(nx.id))}, ${nx.gap} level${nx.gap === 1 ? '' : 's'} away.` : ''}</p>`);
  }

  // ---------- the Buddy page: him in 3D ----------
  // One view at a time on the page: on Overview (when no Space shows him there), at Worn equipment, or on Make. It goes when its tab or the page
  // is left, stands still without movement, and draws nothing while the window is hidden (Mascot3D). No 3D on this PC: the app's picture of him.
  let view = null, viewAt = null, viewOf = '', viewN = 0;
  const still = () => document.body.classList.contains('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  function unstage() {
    viewN++; view?.dispose(); if (viewAt) { viewAt.innerHTML = ''; for (const a of ['role', 'tabindex', 'aria-label', 'title']) viewAt.removeAttribute(a); }
    view = viewAt = null; viewOf = '';
  }
  async function stage(el, key, get, none = '') { // none: what stands there when there is no model
    if (viewAt === el && viewOf === key) return; if (viewAt !== el) unstage();
    viewAt = el; viewOf = key; const n = ++viewN, buf = await get().catch(() => null); if (n !== viewN) return;
    view?.dispose(); view = null; el.innerHTML = '';
    if (!buf) { el.innerHTML = none && `<p>${esc(none)}</p>`; return; }
    try { Mascot3D.SIZES.BD = [el.clientWidth || 180, el.clientHeight || 180]; view = Mascot3D.create(el, buf, { look: 'smooth', size: 'BD', face: el._face ??= 20 }); if (!still()) view.play('idle'); }
    catch { view = null; el.innerHTML = `<img src="${esc(window.BBHead || $('#brand img').src)}" alt="Your buddy">`; return; }
    el.tabIndex = 0; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Your buddy in 3D. The left and right arrow keys turn him'); el.title = 'Drag to turn'; dragTurn(el, () => (viewAt === el ? view : null));
  }
  // him in what he wears when he is not training. His head is the app's picture, so a change of clothes draws that anew too, once he stands there
  const standing = (el) => { const key = JSON.stringify([V?.idle, V?.look]); let buf = null;
    return stage(el, key, async () => (buf = await api.invoke('charModelData') || await api.invoke('realModelData')), V?.made ? `Could not read ${pr('him')} from the game files. Open this tab again to try once more.` : 'Make your character on the Make tab and he stands here.').then(() => brandHead(buf, key)); };
  document.addEventListener('keydown', (e) => { if (!view || e.target !== viewAt || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); view.set({ face: viewAt._face = ((viewAt._face + (e.key === 'ArrowLeft' ? -15 : 15) + 540) % 360) - 180 }); });
  new MutationObserver(() => { if (!buddyOn()) unstage(); }).observe($('#tab-buddy'), { attributes: true, attributeFilter: ['class'] });
  let calm = still(); const moved = () => { if (still() === calm) return; calm = still(); unstage(); if (buddyOn()) window.showBuddySub?.(bsub()); };
  new MutationObserver(moved).observe(document.body, { attributes: true, attributeFilter: ['class'] }); matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', moved);

  // ---------- Make ----------
  const PARTS = [['hair', 'Hair', 0], ['jaw', 'Beard', 1], ['torso', 'Torso', 2], ['arms', 'Arms', 3], ['hands', 'Hands', 4], ['legs', 'Legs', 5], ['boots', 'Feet', 6]];
  const DEFK = { m: { hair: 5, jaw: 10, torso: 18, arms: 26, hands: 33, legs: 36, boots: 42 }, f: { hair: 45, jaw: -1, torso: 56, arms: 61, hands: 67, legs: 70, boots: 79 } };
  const CNAMES = [['hair', 'Hair'], ['torso', 'Torso'], ['legs', 'Legs'], ['boots', 'Feet'], ['skin', 'Skin']];
  // 0.12.1: colour names, in the order of the game's colour lists (the newer ones as Fashionscape lists them)
  const CLIST = ['Khaki', 'Charcoal', 'Crimson', 'Navy', 'Straw', 'Beige', 'Red', 'Blue', 'Green', 'Yellow', 'Purple', 'Orange', 'Rose', 'Mint', 'Turquoise', 'Jade', 'Black', 'Grey', 'Cream', 'Peach', 'Lavender', 'Bright blue', 'Pink', 'Coral', 'Rust', 'Pale green', 'Teal', 'Violet', 'Light pink'];
  const COLN = {
    hair: ['Dark brown', 'White', 'Light grey', 'Dark grey', 'Apricot', 'Straw', 'Light brown', 'Brown', 'Turquoise', 'Green', 'Ginger', 'Magenta', 'Black', 'Grey', 'Beige', 'Peach', 'Light blue', 'Royal blue', 'Pink', 'Red', 'Dark red', 'Mint', 'Pine', 'Purple', 'Lilac', 'Navy', 'Crimson', 'Yellow', 'Plum', 'Teal'],
    torso: CLIST, legs: ['Jade', ...CLIST.filter(x => x !== 'Jade')],
    boots: ['Brown', 'Khaki', 'Ashen', 'Dark', 'Terracotta', 'Grey'],
    skin: ['Pale', 'Light', 'Tan', 'Olive', 'Brown', 'Dark brown', 'Very dark', 'Fair', 'Green', 'Black', 'White', 'Cyan', 'Purple', 'Red']
  };
  // him / her everywhere the character is mentioned
  const female = () => !!(look || V?.look)?.female;
  const pr = (w) => (female() ? { him: 'her', his: 'her', he: 'she', himself: 'herself' }[w] : w);
  const pronouns = () => document.querySelectorAll('[data-pr]').forEach(e => { e.textContent = pr(e.dataset.pr); });
  let K = null, look = null, saved = null, preT = 0;
  const copy = (x) => JSON.parse(JSON.stringify(x)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const kitsFor = (part, female) => K.kits.filter(([, p]) => p === part + (female ? 7 : 0)).map(([id]) => id);
  async function charTab() {
    firstOf = ''; paintEq(); if (bsub() !== 'make') return;
    if (!K) { const r = await api.invoke('charKits').catch(() => null); if (!r?.ok) { $('#cre-bad').textContent = r?.msg || "Couldn't read the game files."; return; } K = r; $('#cre-bad').textContent = ''; }
    if (!look) { saved = copy(K.look || { female: false, kits: {}, colors: {} }); if (!saved.female && saved.kits?.jaw === -1) saved.kits.jaw = 14; look = copy(saved); }
    paintCre(); preview(0);
  }
  function paintCre() {
    if (!look) return; const f = !!look.female, s = f ? 'f' : 'm', dirty = !same(look, saved);
    document.querySelectorAll('#cre-sex button').forEach(b => b.setAttribute('aria-current', b.dataset.s === s));
    // The game has no names for the styles, so they're Option 1, 2, …
    draw($('#cre-opts'), PARTS.map(([k, n, p]) => { const list = kitsFor(p, f), cur = look.kits[k] ?? DEFK[s][k], none = k === 'jaw';
      if (!list.length && !none) return '';
      // a man with no beard kit shows a hole under the chin; the game's clean-shaven chin is kit 14
      const shave = none && !f, rest = shave ? list.filter(id => id !== 14) : list;
      const opts = (shave ? ['<option value="14">Clean shaven</option>'] : none ? ['<option value="-1">None</option>'] : []).concat(rest.map((id, i) => `<option value="${id}">Option ${i + 1}</option>`));
      if (cur >= 0 && !list.includes(cur)) opts.push(`<option value="${cur}">Yours</option>`);
      return setUI.opt(k === 'jaw' && f ? 'Jaw' : n, '', `<select class="bu-field" data-kitsel="${k}">${opts.join('')}</select>`); }).join(''));
    PARTS.forEach(([k]) => { const el = document.querySelector(`[data-kitsel="${k}"]`); if (el) el.value = String(look.kits[k] ?? DEFK[s][k]); });
    draw($('#cre-cols'), CNAMES.map(([k, n]) => { const all = K.colors[k] || [], i = Math.min(all.length - 1, look.colors[k] | 0), name = (j) => COLN[k]?.[j] || `Colour ${j + 1}`;
      return `<div class="bu-opt"><span>${n}<small>${esc(name(i))}</small></span><div class="bu-swatches" data-rove role="group" aria-label="${n} colour">${all.map((c, j) => `<button type="button" data-col="${k}" data-ci="${j}" aria-pressed="${j === i}" tabindex="${j === i ? 0 : -1}" style="background:${esc(c[1])}" title="${esc(name(j))}" aria-label="${esc(name(j))}"></button>`).join('')}</div></div>`; }).join(''));
    pronouns();
    for (const [id, off] of [['#cre-save', !dirty && V?.made], ['#cre-undo', !dirty]]) off ? $(id).setAttribute('aria-disabled', 'true') : $(id).removeAttribute('aria-disabled');
    $('#cre-note').textContent = V?.made ? (dirty ? 'Not saved yet.' : 'Saved. The desktop uses this look.') : K.real?.source ? 'Starting from your real look (Fashionscape). Change anything, then save.' : 'Pick a look, then save.';
  }
  function preview(wait = 300) {
    clearTimeout(preT); preT = setTimeout(() => { if (!buddyOn() || bsub() !== 'make') return; const want = copy(look);
      stage($('#cre-pv'), JSON.stringify(want), async () => { const r = await api.invoke('charPreview', want).catch(() => null); $('#cre-bad').textContent = r?.ok && r.data ? '' : r?.msg || "Couldn't build the preview."; return r?.ok ? r.data : null; }); }, wait);
  }
  const redo = () => { paintCre(); preview(); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#bsub-make button'); if (!b) return; if (!look) return toast($('#cre-bad').textContent || 'Loading the game files…');
    if (b.dataset.s) { const f = b.dataset.s === 'f'; if (f !== !!look.female) { look.female = f; look.kits = { ...DEFK[b.dataset.s] }; redo(); } return; }
    if (b.dataset.col) { look.colors[b.dataset.col] = +b.dataset.ci; return redo(); }
    if (b.getAttribute('aria-disabled') === 'true') return;
    if (b.id === 'cre-save') { const sent = copy(look); working(b, async () => { const r = await api.invoke('charLook', sent).catch(() => null); if (!r?.ok) return toast(r?.msg || 'Could not save him. Try again.');
      saved = copy(r.look); if (same(look, sent)) look = copy(saved); V = r.view || V; toast('Character saved.'); setTimeout(() => window.TodayAvatar?.remount?.(), 800); }).then(paintCre); }
    if (b.id === 'cre-undo') { look = copy(saved); redo(); }
    if (b.id === 'cre-real') { if (!K.real?.source) return toast('No Fashionscape look found in RuneLite. Turn on the Fashionscape plugin and log in once.'); look = { female: K.real.female, kits: { ...K.real.kits }, colors: { ...K.real.colors } }; redo();
      toast(`Copied your body and colours from the game${K.real.filled?.length ? ' (your helmet hides your hair, so it uses the last hair seen)' : ''}. Gear isn't copied.`); }
  });
  document.addEventListener('change', (e) => { const k = e.target.closest('[data-kitsel]'); if (k && look) { look.kits[k.dataset.kitsel] = +k.value; redo(); } });

  // ---------- Equipment: what he wears when he is not training ----------
  // laid out like the game's Worn Equipment tab, with the game's own slot pictures
  const SLOTS = [null, [0, 'head'], null, [1, 'cape'], [2, 'neck'], [13, 'ammo'], [3, 'weapon'], [4, 'body'], [5, 'shield'], null, [7, 'legs'], null, [9, 'hands'], [10, 'feet'], [12, 'ring']];
  let q = '', kind = 'All', only = null, firstOf = '', firsts = new Set(); // only: the slot whose gear is listed
  const PEND = new Map(); let saves = Promise.resolve(); // slot → what was pressed there and is not saved yet
  const on = (s) => PEND.has(s) ? PEND.get(s) : V.idle?.[s] ?? -1;
  const accIds = () => new Set(['quests', 'diaries', 'ca'].flatMap(k => (V.account?.[k] || []).map(r => r.id)));
  let eqAt = 0; $('#eq-list').addEventListener('focusin', (e) => { eqAt = +e.target.dataset.eqid || eqAt; }); // one stop for Tab: where the keyboard was last
  function paintEq() {
    if (!V || !buddyOn() || bsub() !== 'gear') return; const U = V.unlocks || [];
    draw($('#eq-worn'), SLOTS.map(x => { if (!x) return '<i></i>'; const [s, pic] = x, id = on(s), words = id > 0 ? `${SLOTN[s]}: ${iname(id)}. Take it off` : `${SLOTN[s]}: nothing on. Show what fits`;
      return `<button type="button" class="bd-sl" data-eqslot="${s}" aria-current="${only === s}" tabindex="${s === (only ?? 0) ? 0 : -1}" title="${esc(words)}" aria-label="${esc(words)}">${id > 0 ? art(id) : `<img class="px" src="../assets/osrs/slots/${pic}.png" alt="">`}</button>`; }).join(''));
    draw($('#eq-kinds'), BuddyWords.KINDS.map(k => `<button type="button" class="bu-tab" data-eqkind="${k}" aria-current="${k === kind}">${k}</button>`).join(''));
    const from = { outfits: new Set((V.outfits || []).map(o => o.name)), account: accIds(), pages: new Set((CL?.tabs || []).flatMap(t => t.pages.map(p => p.name))) };
    // worn first, but only as the list opens: a row does not jump away under the mouse as you press it
    const what = JSON.stringify([q, kind, only, U.length]); if (what !== firstOf) { firstOf = what; firsts = new Set(U.filter(u => on(u.slot) === u.id).map(u => u.id)); }
    const list = U.filter(u => (only == null || u.slot === only) && BuddyWords.inKind(kind, u, iname(u.id), from) && BuddyWords.matches(q, u, iname(u.id))).sort((a, b) => firsts.has(b.id) - firsts.has(a.id));
    $('#eq-n').textContent = only != null ? `${SLOTN[only]}: ${list.length} unlocked` : q || kind !== 'All' ? `${list.length} of ${U.length} unlocked` : `${U.length} unlocked`; $('#eq-every').hidden = only == null;
    draw($('#eq-list'), list.map(u => { const has = on(u.slot) === u.id, n = esc(iname(u.id)); return `<div class="ir-row">${art(u.id, '')}<span>${n}<small>${esc([SLOTN[u.slot], u.why].filter(Boolean).join(', '))}</small></span><button type="button" class="${has ? 'bu-btn2' : 'bu-btn3'}" data-eqid="${u.id}" data-eqs="${u.slot}" aria-label="${has ? 'Take off' : 'Wear'} ${n}">${has ? 'Take off' : 'Wear'}</button></div>`; }).join('')
      || `<p>${only != null && !q && kind === 'All' ? 'Nothing unlocked for this slot yet. Play and it fills up.' : U.length ? 'Nothing unlocked matches.' : 'Nothing unlocked yet. Play and it fills up.'}</p>`);
    const rows = [...document.querySelectorAll('#eq-list button')], stop = rows.find(b => +b.dataset.eqid === eqAt) || rows[0]; for (const b of rows) b.tabIndex = b === stop ? 0 : -1;
    pronouns(); standing($('#eq-pic'));
  }
  // one slot at a time, one after the other, each on what is saved by then, so two quick presses on two slots both stay
  function wear(b, slot, id) {
    working(b, () => (PEND.set(slot, id), saves = saves.then(async () => {
      const eq = Array.from({ length: 14 }, (_, i) => V.idle?.[i] ?? -1), was = eq[slot]; eq[slot] = id;
      const r = await api.invoke('charIdle', eq).catch(() => null); if (r?.view) V = r.view; if (PEND.get(slot) === id) PEND.delete(slot);
      if (!r?.view || (V.idle?.[slot] ?? -1) !== id) toast(id > 0 ? `Could not put on ${iname(id)}. Try again.` : `Could not take off ${iname(was)}. Try again.`); else setTimeout(() => window.TodayAvatar?.remount?.(), 1500);
    })).then(paintEq));
    paintEq();
  }
  const every = () => { only = null; q = ''; kind = 'All'; $('#eq-q').value = ''; };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#bsub-gear button'); if (!b || !V || e.detail > 1) return; const d = b.dataset; // the second press of a double one does nothing
    if (d.eqkind) { kind = d.eqkind; only = null; paintEq(); $('#eq-list').scrollTop = 0; }
    else if (b.id === 'eq-every') { every(); paintEq(); $('#eq-q').focus(); }
    else if (d.eqslot && b.getAttribute('aria-disabled') !== 'true') { const s = +d.eqslot; every(); only = s; if (on(s) > 0) wear(b, s, -1); else paintEq(); $('#eq-list').scrollTop = 0; }
    else if (d.eqid && b.getAttribute('aria-disabled') !== 'true') wear(b, +d.eqs, on(+d.eqs) === +d.eqid ? -1 : +d.eqid);
  });
  $('#eq-q').addEventListener('input', (e) => { q = e.target.value; only = null; paintEq(); $('#eq-list').scrollTop = 0; });

  // which one stands on the desktop
  let desk = null;
  const paintDesk = () => document.querySelectorAll('#dk-pick [data-mz-kind]').forEach(b => b.setAttribute('aria-current', b.dataset.mzKind === (desk === 'osrs' ? 'osrs' : 'char')));
  api.invoke('mascot').then(v => { desk = v?.mascot?.kind; paintDesk(); }).catch(() => {});
  const oldMz = R.mascot; R.mascot = (v) => { oldMz?.(v); if (v?.mascot) { desk = v.mascot.kind; paintDesk(); } };
  $('#dk-pick').addEventListener('click', (e) => { const b = e.target.closest('[data-mz-kind]'); if (!b || b.getAttribute('aria-current') === 'true') return; const want = b.dataset.mzKind;
    working(b, async () => { const r = await api.invoke('setMascot', { kind: want }).catch(() => null); if (r?.view) R.mascot(r.view); if (!r || r.ok === false) return toast(r?.msg || 'Could not change who stands on your desktop. Try again.');
      desk = want; paintDesk(); toast(want === 'osrs' ? 'Your real look is on the desktop.' : 'Your character is on the desktop.'); }); });

  const CHMAP = { dress: 'gear' };
  function openChar(k = 'make') { showTab('buddy'); window.showBuddySub?.(CHMAP[k] || k); }
  window.openChar = openChar;
  document.addEventListener('click', (e) => { const g = e.target.closest('[data-chgo]'); if (g) { e.preventDefault(); e.stopPropagation(); openChar(g.dataset.chgo); } }, true);

  // ---------- data ----------
  R.char = (v) => { if (!v) return; V = v; charCard(); paintEq(); window.Buddy?.onChar?.(v); };
  Promise.all([api.invoke('char'), api.invoke('charIcons')]).then(([v, icons]) => { ICONS = icons || {}; R.char(v); window.Buddy?.paint(); window.Fe?.render(); });
  // what the Buddy page (buddy.js) and the account page draw with
  window.BuddyParts = { get V() { return V; }, get CL() { return CL; }, get ICONS() { return ICONS; }, ic, art, iname, SK, pr, charTab, standing, unstage };
  setTimeout(() => window.TodayAvatar?.remount?.(), 50);
})();
