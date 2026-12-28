// The dock: the sidebar's tabs and folders as round icons on an edge of the window, for whoever prefers that (Settings › Appearance ›
// Sidebar or dock; the sidebar is what you start with). It has no list of its own: what is in it, the order, the folders and the counts are
// sidebar.js's, whose buttons are still there, only not shown. Burrow Owner and Burrow Buddy have the same file: change both.
// Pages drawn on top of this one (data-native) leave room for the icons to grow, move over when a hidden dock slides out, and are gone
// under its menu and while you drag. Only an icon's name lies over them, in a small view of its own (core/docktip.js).
const dockSettings = (v) => { // anything saved, from any version
  v = v && typeof v === 'object' ? v : {}; const num = (n, min, max, usual) => (Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : usual);
  return { on: v.on === true, edge: ['left', 'bottom', 'right', 'top'].includes(v.edge) ? v.edge : 'left', hide: v.hide === true, bare: v.bare === true, pop: num(v.pop, 0, 120, 60), size: num(v.size, 28, 76, 46) };
};
if (typeof module === 'object') module.exports = { dockSettings };
else (() => {
  const B = document.body, side = document.querySelector('body>aside'), bar = window.BBSidebar; if (!bar || new URLSearchParams(location.search).has('popover')) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)'), still = () => reduce.matches || B.classList.contains('calm'), isF = (x) => typeof x === 'object';
  const KEY = 'bb.dock', EDGES = ['left', 'bottom', 'right', 'top'], NAMES = { left: 'Left', bottom: 'Bottom', right: 'Right', top: 'Top' };
  let S = {}; try { S = JSON.parse(localStorage.getItem(KEY)); } catch {} S = dockSettings(S);

  // each page's Feather icon and tone (dock.css says what a tone is in each look). A folder has the icon it has in the sidebar
  const LOOK = { home: [0, 'sunrise'], iron: [7, 'user'], buddy: [3, 'smile'], clan: [1, 'users'], burrow: [2, 'server'], camp: [2, 'cpu'], writer: [4, 'feather'], projects: [6, 'layers'], jellyfin: [1, 'tv'], dlp: [3, 'download'], recap: [6, 'bar-chart-2'], browser: [4, 'globe'], '@search': [8, 'search'], '@up': [8, 'check'], '@bell': [8, 'bell'], '@settings': [8, 'settings'] };
  const FOLDER = { shield: 3, briefcase: 7, home: 0, heart: 1, feather: 4, globe: 4, gift: 1, coffee: 2 };
  const dress = (p) => { const [t, n] = isF(p.it) ? [FOLDER[bar.icon(p.it)] ?? 5, bar.icon(p.it)] : LOOK[p.it] || [7, 'file']; p.ico.style.setProperty('--t', `var(--dt${t})`); p.ico.style.setProperty('--i', `url("../assets/feather/${n}.svg")`); };

  const dock = el('<nav id="dock" aria-label="Main"><div class="plate"><div class="div" title="Drag to move the dock"></div><i class="mark"></i></div></nav>'), plate = dock.firstChild, line = $('.div', plate), mark = $('.mark', plate);
  const edge = el('<div id="dock-edge"></div>'), spots = EDGES.map((e) => el(`<div class="dock-spot" data-edge="${e}"></div>`)), over = el('<i class="floatmenu" hidden></i>'); // over: takes the pages drawn on top away
  side.after(dock, edge, ...spots);
  let parts = [], ptr = null, raf = 0, last = 0, out = false, timer = 0, menu = null, drag = null, held = null, at = null, slid = false, was = null, told = '', follow = 0;
  const flat = () => S.edge === 'bottom' || S.edge === 'top', open = () => bar.items().find((x) => isF(x) && x.open), page = () => $('button.on[data-tab]', side)?.dataset.tab, native = () => B.classList.contains('nativetab');

  // ---- what is in it ----
  function make(it) {
    const b = el(`<button type="button" class="di"><span class="da"><span class="ico"><i></i></span><b class="txt"></b><span class="sig"></span><span class="nm"><span></span><small></small></span></span></button>`);
    return { it, el: b, ico: $('.ico', b), s: 0, o: null, d: 0, a: 0, z: 0 };
  }
  // the sidebar's own marks, read off its buttons: a number waits on you, a dot is good to know (or, red, a problem), a line downloads, bars play
  function signs(ids) {
    const els = ids.map(bar.el), all = (s) => els.flatMap((b) => $$(s, b)), n = all('.ncount:not(.hidden,.quiet,.alert)').reduce((a, e) => a + (parseInt(e.textContent, 10) || 0), 0);
    return { n, dot: all('.alert:not(.hidden)').length ? 'alert' : all('.quiet:not(.hidden),.sdot:not(.hidden)').length ? 'quiet' : '', bar: all('.nbar').length > 0, play: all('.nplay').length > 0, wait: all('.ncount:not(.hidden,.quiet,.alert,.sub)').length > 0 };
  }
  const NONE = { n: 0, dot: '' }, shows = (s) => { const e = $(s, side); return !!e && getComputedStyle(e).display !== 'none'; };
  function words(p) { // its name, the small words behind it, and its marks
    const { it } = p, up = $('#foot', side);
    if (isF(it)) return [it.f, 'folder', it.open ? NONE : signs(it.kids.filter(bar.seen))];
    if (it === '@search') return ['Search or run', 'Ctrl+K', NONE];
    if (it === '@up') { const bad = shows('#nav-health'); return bad ? [$('#nav-health-text', side).textContent, 'Fix', { n: 0, dot: 'alert' }] : ['Check now', up.title, NONE]; }
    if (it === '@bell') return ['Activity', '', { n: 0, dot: shows('#bell-count') ? 'quiet' : '' }];
    if (it === '@settings') { const s = $('.end .sdot:not(.hidden)', side); return ['Settings', s?.title || '', { n: 0, dot: s ? 'quiet' : '' }]; }
    const g = signs([it]), got = g.bar && getComputedStyle(bar.el(it)).getPropertyValue('--got'); return [bar.name(it), g.bar ? got : g.n ? `${g.n} waiting` : g.play ? 'playing' : g.dot === 'alert' ? 'needs a look' : '', g];
  }
  function paint(p) {
    const { it } = p, [n, small, g] = words(p), f = isF(it), nm = $('.nm', p.el), txt = it === '@up' ? $('#foot', side).textContent : '';
    const sig = (g.n ? `<i class="cnt">${g.n}</i>` : g.dot ? `<i class="cnt ${g.dot}"></i>` : '') + (g.bar ? '<i class="dl"><b></b></i>' : '') + (g.play ? '<i class="nplay"><i></i><i></i><i></i></i>' : ''), key = [n, small, sig, txt].join('|');
    if (p.key !== key) { p.key = key; nm.firstChild.textContent = n; nm.lastChild.textContent = small; $('.sig', p.el).innerHTML = sig; $('.txt', p.el).textContent = txt; p.el.setAttribute('aria-label', small ? `${n}, ${small}` : n); }
    dress(p); if (g.bar) p.el.style.setProperty('--got', getComputedStyle(bar.el('dlp')).getPropertyValue('--got')); p.el.classList.toggle('folder', f); p.el.classList.toggle('kid', !!p.kid); p.el.classList.toggle('up', !!txt); p.el.dataset.k = f ? 'f:' + it.f : it;
    if (f) p.el.setAttribute('aria-expanded', !!it.open); else if (it[0] !== '@' || it === '@settings') { if (page() === it.replace('@', '')) p.el.setAttribute('aria-current', 'page'); else p.el.removeAttribute('aria-current'); }
    p.el.tabIndex = p.kid && !p.kid.open ? -1 : 0; return g.wait;
  }
  const spot = (p) => (flat() ? p.el.offsetLeft + p.el.offsetWidth / 2 : p.el.offsetTop + p.el.offsetHeight / 2); // where it lies, without its glide
  // the sidebar's list as it is now; whoever changed place glides there
  function sync() {
    if (!S.on) return; const old = new Map(parts.map((p) => [p.it, p])), lay = new Map(parts.map((p) => [p, spot(p) + p.d])), next = [], add = (it, kid) => { const p = old.get(it) || make(it); p.kid = kid; next.push(p); };
    for (const x of bar.items()) if (isF(x)) { add(x); x.kids.filter(bar.seen).forEach((k) => add(k, x)); } else if (bar.seen(x)) add(x);
    const n = next.length; add('@search'); if (shows('#foot')) add('@up'); if (shows('#nav-bell')) add('@bell'); add('@settings');
    const changed = next.length !== parts.length || next.some((p, i) => p !== parts[i]); parts = next;
    if (changed) { const had = document.activeElement; plate.append(...next.slice(0, n).map((p) => p.el), line, ...next.slice(n).map((p) => p.el), mark); for (const [it, p] of old) if (!next.includes(p)) p.el.remove(); if (had !== document.activeElement && plate.contains(had)) had.focus({ preventScroll: true }); }
    const waits = parts.map(paint).some(Boolean); edge.classList.toggle('waits', waits);
    if (changed && !still()) for (const p of parts) p.d = p === held?.p || !lay.has(p) ? 0 : lay.get(p) - spot(p);
    draw(); wake();
  }
  // how the window looks with the settings of now. --dock: the room it takes from the page; --slip: how far a page drawn on top moves over
  function draw() {
    const away = S.on && S.hide && !out && !drag?.on && !held?.on, grown = 17 + S.size * (1 + S.pop / 100) * 1.05, need = Math.round(Math.max(S.size + 32, native() ? grown + 4 : 0)), top = S.edge === 'top' ? 26 : 0, cls = B.classList;
    cls.toggle('dock', S.on); for (const e of EDGES) cls.toggle('dock-' + e, S.on && e === S.edge); cls.toggle('dock-out', S.on && S.hide && out); cls.toggle('dock-hides', S.on && S.hide);
    B.style.setProperty('--dock', `${S.hide ? (native() && !top ? 10 : 0) : need + top}px`); B.style.setProperty('--slip', `${S.hide ? need + top - (top ? 0 : 10) : 0}px`);
    dock.dataset.edge = edge.dataset.edge = S.edge; spots.forEach((s) => s.classList.toggle('on', s.dataset.edge === S.edge));
    dock.classList.toggle('away', away); dock.classList.toggle('bare', S.bare); edge.hidden = !S.on || !S.hide; edge.classList.toggle('out', out);
    const slip = [S.edge, S.hide, out, need, native()].join(); if (slip !== was) { was = slip; if (native()) follow = performance.now() + 500; }
  }

  // ---- one loop moves everything: growing under the pointer, breathing, folders opening, icons fitting a short edge, the thread ----
  function base() { const n = parts.reduce((a, p) => a + (!p.kid || p.kid.open ? 1 : 0), 0), room = (flat() ? innerWidth : innerHeight) - 80; return Math.max(20, Math.min(S.size, room / n / 1.21)); }
  function wake() { if (!raf && S.on) { last = performance.now(); raf = requestAnimationFrame(step); } }
  function step(t) {
    raf = 0; if (!S.on) return tip(null);
    const calm = still(), k = calm ? 1 : 1 - Math.exp(-Math.min(50, t - last) / 60), b = base(), f = flat(), reach = b * 2.7, quiet = drag?.on || held?.on || menu; last = t; let busy = false, hot = null;
    plate.style.setProperty('--base', b + 'px'); plate.style.setProperty('--gap', b * .21 + 'px'); dock.classList.toggle('small', b < 38);
    const mid = parts.map((p) => { const r = p.el.getBoundingClientRect(); return f ? r.left + r.width / 2 : r.top + r.height / 2; });
    parts.forEach((p, i) => {
      const d = ptr === null || quiet || calm ? 1 : Math.min(1, Math.abs(ptr - mid[i]) / reach), S1 = b * (p.kid ? .8 : 1) * (1 + S.pop / 100 * Math.cos(d * Math.PI / 2) ** 2), O1 = p.kid && !p.kid.open ? 0 : 1, on = !quiet && p.el.matches(':hover');
      p.s ||= S1; p.o ??= O1; p.s += (S1 - p.s) * k; p.o += (O1 - p.o) * k; if (Math.abs(S1 - p.s) > .1 || Math.abs(O1 - p.o) > .004) busy = true; else { p.s = S1; p.o = O1; }
      // breathing: a slow swell of up to 9% that fades in and out with the pointer. Only its size: a glow that comes and goes reads as flashing
      const breathe = on && !calm; if (breathe && !p.a) p.z = t; p.a += ((breathe ? 1 : 0) - p.a) * k * .5; if (!breathe && p.a < .01) p.a = 0; if (breathe || p.a) busy = true;
      if (p.d) { p.d -= p.d * k; if (Math.abs(p.d) < .3) p.d = 0; else busy = true; }
      const st = p.el.style; st.setProperty('--s', p.s.toFixed(2) + 'px'); st.setProperty('--o', p.o.toFixed(4)); st.setProperty('--z', (1 + .045 * p.a * (1 - Math.cos((t - p.z) / 2600 * 2 * Math.PI))).toFixed(4)); st.translate = p.d ? (f ? `${p.d}px 0` : `0 ${p.d}px`) : '';
      p.el.classList.toggle('shut', p.o < .02); if (!quiet && (on || p.el.matches(':focus-visible'))) hot = on || !hot ? p : hot;
    });
    const id = page(), now = parts.find((p) => p.it === id && p.o > .5) || parts.find((p) => isF(p.it) && p.it.kids.includes(id)) || (id === 'settings' && parts.at(-1));
    mark.hidden = !now; if (now) {
      const c = spot(now), L = 20; at ??= c; at += (c - at) * k; if (Math.abs(c - at) > .2) busy = true; else at = c;
      const x = f ? at - L / 2 : S.edge === 'left' ? 2 : plate.clientWidth - 5, y = f ? (S.edge === 'top' ? 2 : plate.clientHeight - 5) : at - L / 2; Object.assign(mark.style, { transform: `translate(${x}px,${y}px)`, width: f ? L + 'px' : '3px', height: f ? '3px' : L + 'px' });
    }
    if (t < follow) { busy = true; dispatchEvent(new Event('bb-slide')); } else if (follow) { follow = 0; dispatchEvent(new Event('bb-slide')); } // a page drawn on top follows its box, the last time with its true place
    tip(native() && !dock.classList.contains('away') ? hot : null); if (busy) raf ||= requestAnimationFrame(step);
  }
  // the name of the icon you point at, over a page drawn on top: the same words in the same place
  function tip(p) {
    let v = null; if (p) { const e = $('.nm', p.el), r = e.getBoundingClientRect(), c = getComputedStyle(e), small = getComputedStyle(e.lastChild); v = { x: r.x, y: r.y, width: r.width, height: r.height, name: e.firstChild.textContent, small: e.lastChild.textContent, look: { color: c.color, background: c.backgroundColor, borderColor: c.borderTopColor, borderRadius: c.borderTopLeftRadius, font: c.font, muted: small.color, smallFont: small.font } }; }
    const now = JSON.stringify(v); if (now !== told) { if (told || v) api.invoke('docktip', v).catch(() => {}); told = now; }
  }

  // ---- hiding: the edge calls it out; leaving lets it go a moment later, so a slip of the hand does not lose it ----
  const show = (on, ms) => { clearTimeout(timer); timer = setTimeout(() => { if (!on && (menu || drag || held || plate.matches(':hover') || edge.matches(':hover') || $(':focus-visible', dock))) return; out = on; if (!on) ptr = null; draw(); wake(); }, ms); };
  edge.addEventListener('pointerenter', () => show(true, 90)); edge.addEventListener('pointerleave', () => { if (out) show(false, 420); else clearTimeout(timer); });
  plate.addEventListener('pointerenter', () => { if (out) clearTimeout(timer); });
  plate.addEventListener('pointermove', (e) => { ptr = flat() ? e.clientX : e.clientY; wake(); });
  plate.addEventListener('pointerleave', () => { ptr = null; wake(); show(false, 420); });
  dock.addEventListener('focusin', (e) => { wake(); if (e.target.matches(':focus-visible')) show(true, 0); }); dock.addEventListener('focusout', () => { wake(); show(false, 420); });
  addEventListener('blur', () => { ptr = null; wake(); show(false, 420); }); // also when you click into a page drawn on top

  // ---- pressing ----
  const DO = { '@search': '#nav-search', '@bell': '#nav-bell', '@settings': '.end' };
  plate.addEventListener('click', (e) => {
    const p = parts.find((x) => x.el === e.target.closest('.di')); if (!p || slid) return; e.stopPropagation(); closeMore(); const { it } = p;
    if (isF(it)) { bar.open(it); return sync(); }
    if (it === '@up') return shows('#nav-health') ? $('#nav-health', side).click() : (toast('Checking everything.'), $('[data-checknow]', side).click());
    if (DO[it]) return $(DO[it], side).click(); showTab(it);
  });
  const STEP = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
  plate.addEventListener('keydown', (e) => {
    const n = STEP[e.key], p = parts.find((x) => x.el === document.activeElement); if (!n || !p || held?.on) return; e.preventDefault(); e.stopPropagation();
    if (!e.altKey) { const l = parts.filter((x) => !x.kid || x.kid.open).map((x) => x.el); return l.at((l.indexOf(p.el) + n) % l.length).focus(); }
    if (!moves(p)) return; const l = row(p.kid), i = l.indexOf(p.it), to = l[i + n]; if (to === undefined) return; // Alt and an arrow: one place along in its own row
    if (n < 0) bar.move(p.it, to, p.kid); else bar.move(p.it, l[i + 2], p.kid); sync();
  });

  // ---- moving the dock: take it by a gap or the dividing line. It goes to whichever edge is nearest, at once ----
  const drags = (on) => { if (on) B.append(over); else over.remove(); B.classList.toggle('dock-grab', on); };
  plate.addEventListener('pointerdown', (e) => {
    slid = false; if (e.button || drag || held) return; const p = parts.find((x) => x.el === e.target.closest('.di'));
    if (!p) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: S.edge, on: false }; else if (moves(p)) held = { p, id: e.pointerId, x: e.clientX, y: e.clientY, on: false, was: bar.state() };
  });
  // on window: a fast hand has left the dock before the first move
  addEventListener('pointermove', (e) => {
    if (drag) {
      if (!drag.on) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return; try { plate.setPointerCapture(drag.id); } catch {} drag.on = slid = true; drags(true); }
      const x = e.clientX / innerWidth, y = e.clientY / innerHeight, d = { left: x, right: 1 - x, top: y, bottom: 1 - y }, to = EDGES.reduce((a, b) => (d[b] < d[a] - .03 ? b : a), S.edge); if (to !== S.edge) set({ edge: to });
    } else if (held) sort(e);
  });
  function drop(back) { if (!drag) return; const { from, on } = drag; drag = null; if (!on) return; drags(false); if (back) set({ edge: from }); draw(); wake(); show(false, 420); }

  // ---- putting icons in order. The list is the sidebar's, so tabs it hides keep their place in it ----
  const row = (f) => (f ? f.kids.filter(bar.seen) : bar.items().filter((x) => isF(x) || bar.seen(x))), moves = (p) => isF(p.it) || p.it[0] !== '@';
  function sort(e) {
    const h = held, p = h.p, b = parseFloat(plate.style.getPropertyValue('--base'));
    if (!h.on) { if (Math.hypot(e.clientX - h.x, e.clientY - h.y) < 6) return; h.on = slid = true; try { plate.setPointerCapture(h.id); } catch {} drags(true); if (isF(p.it) && p.it.open) bar.open(p.it, false); h.lift = el(`<div id="dock-lift" style="--s:${b}px"></div>`); h.lift.classList.toggle('folder', isF(p.it)); h.lift.append(p.ico.cloneNode(true)); B.append(h.lift); p.el.classList.add('held'); sync(); }
    h.lift.style.left = e.clientX - b / 2 + 'px'; h.lift.style.top = e.clientY - b / 2 + 'px';
    const r = plate.getBoundingClientRect(), a = flat() ? e.clientX - r.left : e.clientY - r.top, seen = parts.filter((q) => q !== p && moves(q) && (!q.kid || q.kid.open));
    // over a shut folder: hold still and it opens, let go and the tab drops in
    const into = !isF(p.it) && seen.find((q) => isF(q.it) && !q.it.open && Math.abs(a - spot(q)) < b * .32) || null; parts.forEach((q) => q.el.classList.toggle('into', q === into));
    if (into !== h.into) { clearTimeout(h.wait); h.into = into; if (into) h.wait = setTimeout(() => { h.into = null; into.el.classList.remove('into'); bar.open(into.it, true); bar.move(p.it, undefined, into.it); sync(); }, 480); } if (into) return;
    const i = seen.findIndex((q) => a < spot(q)), q = seen[i], prev = i < 0 ? seen.at(-1) : seen[i - 1]; let before = q?.it, folder = q?.kid;
    if (isF(p.it)) { if (folder) { before = folder; folder = undefined; } }
    else { const F = prev?.kid || (isF(prev?.it) && prev.it.open && prev.it); if (F && !folder && a < (q ? (spot(prev) + spot(q)) / 2 : spot(prev) + b)) { folder = F; before = undefined; } }
    const l = row(folder), n = l.indexOf(p.it); if (n >= 0 && l[n + 1] === before) return; bar.move(p.it, before, folder); sync();
  }
  function letGo(back) {
    if (!held) return; const h = held; clearTimeout(h.wait); parts.forEach((q) => q.el.classList.remove('into')); if (!h.on) { held = null; return; }
    if (back) bar.set(h.was); else if (h.into) bar.move(h.p.it, undefined, h.into.it);
    held = null; drags(false); sync(); show(false, 420); const done = () => { h.lift.remove(); h.p.el.classList.remove('held'); }; if (still()) return done();
    const a = h.lift.getBoundingClientRect(), b = (h.into && !back ? h.into.el : h.p.el).getBoundingClientRect(); h.lift.animate({ transform: ['none', `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px)`] }, { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }).finished.then(done, done);
  }
  const end = (back) => { drop(back); letGo(back); };
  addEventListener('pointerup', () => end()); addEventListener('pointercancel', () => end(true)); addEventListener('blur', () => end(true)); plate.addEventListener('dragstart', (e) => e.preventDefault());

  // ---- right-click: the same choices as in Settings ----
  let before = null; // the order from before Usual order
  const slider = (k, words, min, max, step) => `<label class="dock-num"><span>${words}</span><input type="range" data-dn="${k}" min="${min}" max="${max}" step="${step}" value="${S[k]}" aria-label="${words}"><output>${S[k]}${k === 'pop' ? '%' : ''}</output></label>`;
  const SIZE = () => slider('size', 'Icon size', 28, 76, 2), POP = () => slider('pop', 'Pop out', 0, 120, 1);
  const usual = () => { if (before) { bar.set(before); before = null; } else { before = bar.state(); bar.set({ off: before.off }); } sync(); paintCard(); };
  const shut = () => { if (!menu) return; menu.remove(); menu = null; wake(); show(false, 420); };
  dock.addEventListener('contextmenu', (e) => {
    e.preventDefault(); closeMore(); shut(); const r = plate.getBoundingClientRect(), row = (a, words, on, role = 'menuitemcheckbox') => `<button type="button" role="${role}"${on === undefined ? '' : ` aria-checked="${on}"`} data-dm="${a}">${words}</button>`;
    menu = el(`<div class="bu-menu floatmenu" id="dock-menu" role="menu" aria-label="Dock">${EDGES.map((v) => row('edge:' + v, `${v === 'left' || v === 'right' ? 'On' : 'At'} the ${v}`, S.edge === v, 'menuitemradio')).join('')}<hr>${row('hide', 'Hide until pointed at', S.hide)}${row('bare', 'See-through', S.bare)}<hr>${SIZE()}${POP()}<hr>${row('usual', before ? 'Put my order back' : 'Usual order', undefined, 'menuitem')}${row('off', 'Use the sidebar instead', undefined, 'menuitem')}</div>`);
    B.append(menu); const x = S.edge === 'left' ? r.right + 8 : S.edge === 'right' ? r.left - menu.offsetWidth - 8 : e.clientX || r.left, y = S.edge === 'top' ? r.bottom + 8 : S.edge === 'bottom' ? r.top - menu.offsetHeight - 8 : e.clientY || r.top;
    Object.assign(menu.style, { left: Math.max(6, Math.min(x, innerWidth - menu.offsetWidth - 6)) + 'px', top: Math.max(40, Math.min(y, innerHeight - menu.offsetHeight - 6)) + 'px' }); menu.firstChild.focus({ focusVisible: false }); wake();
    menu.addEventListener('click', (c) => { c.stopPropagation(); const a = c.target.closest('[data-dm]')?.dataset.dm; if (!a) return; shut(); const [k, v] = a.split(':'); if (k === 'usual') usual(); else if (k === 'off') set({ on: false }); else set({ [k]: v || !S[k] }); });
    menu.addEventListener('keydown', (c) => { const n = { ArrowDown: 1, ArrowUp: -1 }[c.key]; if (n) { c.preventDefault(); const l = $$('button,input', menu); l.at((l.indexOf(document.activeElement) + n) % l.length).focus(); } if (c.key === 'Escape' || c.key === 'Tab') { c.preventDefault(); c.stopPropagation(); shut(); } });
  });
  addEventListener('pointerdown', (e) => { if (menu && !menu.contains(e.target)) shut(); }, true);
  addEventListener('keydown', (e) => {
    if (!S.on) return;
    if (e.ctrlKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b') { e.preventDefault(); e.stopImmediatePropagation(); set({ hide: !S.hide }); }
    if (e.key === 'Escape' && (held?.on || drag?.on)) { e.preventDefault(); e.stopImmediatePropagation(); end(true); }
  }, true);

  // ---- choosing ----
  // shortcut: kept in localStorage only, so it is not in a settings backup; move it to the app's settings if someone misses it there
  function set(o) {
    const old = S; S = dockSettings({ ...S, ...o }); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} if ('hide' in o || 'on' in o) out = false;
    if (S.edge !== old.edge) at = null; draw(); if (S.on && !old.on) sync(); if (!S.on && old.on) { end(true); shut(); tip(null); BurrowUI.thread($('nav', side), true); }
    if (S.on && (S.edge !== old.edge || !old.on) && !still()) plate.animate([{ opacity: 0, transform: { left: 'translateX(-70px)', right: 'translateX(70px)', top: 'translateY(-70px)', bottom: 'translateY(70px)' }[S.edge] }, { opacity: 1, transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.22,1,.36,1)' });
    paintCard(); wake();
  }
  document.addEventListener('input', (e) => { const k = e.target.dataset?.dn; if (k) set({ [k]: +e.target.value }); });
  // Settings › Appearance › Sidebar or dock
  let card = null;
  function paintCard() {
    $$('[data-dn]').forEach((i) => { const v = S[i.dataset.dn]; if (+i.value !== v) i.value = v; i.nextElementSibling.textContent = v + (i.dataset.dn === 'pop' ? '%' : ''); }); if (!card) return;
    const pick = (a, v) => $$(`[data-dpick="${a}"] [data-v]`, card).forEach((b) => b.setAttribute('aria-current', b.dataset.v === String(v))); pick('on', S.on); pick('edge', S.edge);
    $('#dock-hide').checked = S.hide; $('#dock-bare').checked = S.bare; $('#dock-opts').hidden = !S.on; $('#dock-usual').textContent = before ? 'Put my order back' : 'Usual order'; foldStat('dock', S.on ? `Dock, ${NAMES[S.edge].toLowerCase()}` : 'Sidebar');
  }
  addEventListener('DOMContentLoaded', () => {
    card = $('#dockcard'); if (!card) return; const { opt, pick, onoff } = setUI;
    card.innerHTML = opt('Get around with', 'The same tabs, folders and order in both', pick('data-dpick="on"', 'Get around with', [['false', 'Sidebar'], ['true', 'Dock']], S.on), 'div')
      + `<div id="dock-opts">${opt('Where it sits', 'Or drag it by a gap or its dividing line', pick('data-dpick="edge"', 'Where the dock sits', EDGES.map((e) => [e, NAMES[e]]), S.edge), 'div')}${opt('Hide until pointed at', 'Touch that edge and it slides out. Ctrl+B does the same as this switch.', onoff('id="dock-hide"', S.hide))}${opt('See-through', 'Only the icons show, with nothing behind them', onoff('id="dock-bare"', S.bare))}`
      + opt('Icon size', 'They shrink to fit a short edge', SIZE(), 'div') + opt('Pop out', 'How much an icon grows when you point at it. At 0 it keeps its size.', POP(), 'div')
      + opt('Order', 'Drag an icon along the dock or into a folder, or use Alt and an arrow key. Folders are made and named, and tabs hidden, with Edit in the sidebar.', '<button type="button" class="bu-btn3" id="dock-usual">Usual order</button>', 'div') + '</div>';
    card.addEventListener('click', (e) => { const b = e.target.closest('[data-dpick] [data-v]'); if (b) { const k = b.closest('[data-dpick]').dataset.dpick; set({ [k]: k === 'on' ? b.dataset.v === 'true' : b.dataset.v }); } if (e.target.id === 'dock-usual') usual(); });
    $('#dock-hide').addEventListener('change', (e) => set({ hide: e.target.checked })); $('#dock-bare').addEventListener('change', (e) => set({ bare: e.target.checked })); paintCard(); sync();
  });

  let due = 0; const soon = () => { if (S.on) due ||= requestAnimationFrame(() => { due = 0; sync(); }); };
  new MutationObserver(soon).observe(side, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'title', 'style'] });
  let bodyWas = ''; new MutationObserver(() => { const now = ['friend', 'nativetab', 'calm'].map((c) => B.classList.contains(c)).join(); if (now !== bodyWas) { bodyWas = now; soon(); } }).observe(B, { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', wake);
  // what it takes from each side of the window, for what floats over the page (Owner's chat bubble)
  window.BBDock = { room: () => { const w = S.on ? S.size + 32 : 0; return { side: S.on ? (S.edge === 'left' ? w : 10) : undefined, right: S.edge === 'right' ? w : 0, bottom: S.edge === 'bottom' ? w : 0, top: S.edge === 'top' ? w : 0 }; } };
  draw(); sync();
})();
