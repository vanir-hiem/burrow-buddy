// The sidebar: one list of tabs and folders. Folders glide open one at a time, rows are dragged into place, tabs can be hidden,
// and a hidden sidebar slides out when you point at it. Burrow Owner and Burrow Buddy have the same file: change both.
// The tab buttons are the ones in panel.html, only ever moved, so everything that writes into them keeps working.
// The state { items: [tab id or { f: name, i: icon, open, kids: [tab ids] }], off: [hidden tab ids], asked } lives in localStorage, so it is
// in place on the first frame; BBSidebar.onsave can keep it somewhere else too.
(() => {
  const B = document.body, side = document.querySelector('body>aside'), list = side?.querySelector('nav[aria-label="Main"]'); if (!list) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const KEY = 'bb.sidebar', MINI = 'bb.navmini', FIRST = 'home', isF = (x) => typeof x === 'object';
  const svg = (d, n = 14) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const PEN = svg('<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>');
  const EYE = svg('<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>', 15), SHUT = svg('<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>', 15);
  const GRIP = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)'), still = () => reduce.matches || B.classList.contains('calm');
  const time = () => (still() ? 1 : 260), glide = () => (still() ? 1 : 340), EASE = 'cubic-bezier(.22,1,.36,1)';

  // ---- the tabs, and the state ----
  const by = {}, DEFAULT = [];
  const span = (cls, html) => Object.assign(document.createElement('span'), { className: cls, innerHTML: html });
  function extras(row) { // the drag handle, the Ctrl number, and the eye (a tab) or pencil (a folder)
    const grip = span('grip', GRIP), num = span('num', ''), eye = span('eye', PEN); grip.setAttribute('aria-hidden', 'true'); num.setAttribute('aria-hidden', 'true'); eye.setAttribute('role', 'button');
    row.prepend(grip); row.append(num); if (row.dataset.tab !== FIRST) row.append(eye);
  }
  // a folder's picture: the one you picked, or the one that goes with its name
  const ICONS = 'folder briefcase film shield home star heart book-open music tool compass globe camera coffee feather gift map zap'.split(' '), GUESS = { work: 'briefcase', media: 'film', runescape: 'shield', osrs: 'shield', games: 'zap', home: 'home', music: 'music', writing: 'feather' };
  const icon = (x) => x.i || (Object.hasOwn(GUESS, x.f.toLowerCase()) ? GUESS[x.f.toLowerCase()] : 'folder'), wear = (el, n) => el.style.setProperty('--i', `url("../assets/feather/${n}.svg")`);
  const last = $('.end', list); // Settings: always at the bottom, never moved or hidden
  $$('button[data-tab]:not(.end)', list).forEach((b) => { by[b.dataset.tab] = b; DEFAULT.push(b.dataset.tab); b.dataset.k = b.dataset.tab; extras(b); });
  const name = (id) => $('.nlabel', by[id]).textContent;
  let items = [], off = [], asked = false, edit = false, held = null, menu = null, undo = null, undoT = 0, offer = null, nk = 0;
  function take(s) { // anything saved, from any version, becomes: every tab exactly once, one level of folders
    const v = Array.isArray(s) ? { items: s } : s || {}, used = new Set(), ok = (id) => typeof id === 'string' && Object.hasOwn(by, id) && !used.has(id) && !!used.add(id);
    items = (Array.isArray(v.items) ? v.items : DEFAULT).map((x) => (typeof x === 'string' ? ok(x) && x : x && Array.isArray(x.kids) ? { f: String(x.f || 'Folder').slice(0, 40), ...(ICONS.includes(x.i) && { i: x.i }), open: x.open !== false, kids: x.kids.filter(ok) } : null)).filter(Boolean);
    items.push(...DEFAULT.filter(ok)); // tabs added in a later version land at the end
    let one = false; for (const x of items) if (isF(x) && x.open) { x.open = !one; one = true; }
    off = [...new Set(Array.isArray(v.off) ? v.off : [])].filter((id) => id !== FIRST && Object.hasOwn(by, id)); asked = !!v.asked;
  }
  const state = () => JSON.parse(JSON.stringify({ items: items.map((x) => (isF(x) ? { f: x.f, ...(x.i && { i: x.i }), open: !!x.open, kids: x.kids } : x)), off, asked }));
  let saveT = 0, touched = false;
  function save() { touched = true; const s = state(); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} clearTimeout(saveT); saveT = setTimeout(() => window.BBSidebar.onsave?.(state()), 300); }
  const there = (id) => getComputedStyle(by[id]).display !== 'none'; // some tabs belong to one edition or are switched off in Settings
  const order = () => items.flatMap((x) => (isF(x) ? x.kids : [x])).filter((id) => !off.includes(id) && there(id)).slice(0, 9); // Ctrl+1 to 9, top to bottom

  // ---- on the page ----
  const under = Object.assign(document.createElement('div'), { id: 'side-under' }), note = Object.assign(document.createElement('div'), { id: 'side-note', hidden: true }), total = span('ncount hidden', ''); note.setAttribute('role', 'status'); total.id = 'side-total';
  last.before(note, under); side.append(total);
  const elOf = (it) => (isF(it) ? it.el.firstChild : by[it]), boxOf = (it) => (isF(it) ? it.el : by[it]); // the row itself; the whole block
  function folderEl(x) {
    const f = document.createElement('div'), k = 'f' + ++nk; f.className = 'nfold bu-fold'; f.item = x; x.el = f;
    f.innerHTML = `<div class="nfh bu-head" role="button" tabindex="0" data-k="${k}"><span class="nlabel"><span class="fic" aria-hidden="true"></span><span class="fname"></span></span><span class="fsum"></span></div><div class="nfa bu-body"><div class="nfk"></div></div>`;
    extras(f.firstChild); $('.eye', f).title = 'Rename'; $('.eye', f).setAttribute('aria-label', 'Rename folder'); return f;
  }
  const place = (box, els) => { let at = box.firstElementChild; for (const e of els) { if (e === at) at = at.nextElementSibling; else box.insertBefore(e, at); } };
  function draw() {
    const had = document.activeElement;
    items.forEach((x) => { if (isF(x) && !x.el) folderEl(x); });
    place(list, items.map(boxOf));
    for (const x of items) if (isF(x)) { const f = x.el, h = f.firstChild; $('.fname', f).textContent = x.f; const p = $('.fic', f); wear(p, icon(x)); p.title = edit ? 'Pick an icon' : ''; for (const [k, v] of [['role', 'button'], ['tabindex', 0], ['aria-label', `Icon for ${x.f}`]]) if (edit) p.setAttribute(k, v); else p.removeAttribute(k); p.setAttribute('aria-hidden', !edit); f.classList.toggle('open', !!x.open); h.setAttribute('aria-expanded', !!x.open); $('.nfa', f).inert = !x.open; h.classList.toggle('hole', held?.it === x); place($('.nfk', f), x.kids.map((id) => by[id])); }
    $$('.nfold', list).forEach((f) => { if (!items.includes(f.item)) { f.remove(); } });
    for (const id in by) { const b = by[id], o = off.includes(id), e = $('.eye', b); b.classList.toggle('off', o); b.classList.toggle('hole', held?.it === id); if (e && e.dataset.o !== String(o)) { e.dataset.o = o; e.innerHTML = o ? SHUT : EYE; e.title = o ? 'Show' : 'Hide'; e.setAttribute('aria-label', `${e.title} ${name(id)}`); } }
    $$('.eye', list).forEach((e) => { e.tabIndex = edit ? 0 : -1; });
    B.classList.toggle('sideedit', edit);
    if (under.dataset.e !== String(edit)) { under.dataset.e = edit; under.innerHTML = edit ? '<button type="button" data-u="folder">+ Folder</button><button type="button" data-u="reset">Reset</button><button type="button" data-u="done"><b>Done</b></button>' : '<button type="button" data-u="edit">Edit</button>'; }
    if (had !== document.activeElement && list.contains(had)) had.focus({ preventScroll: true });
    notes(); sum(); fade();
  }
  function notes() {
    const show = undo || (offer && !asked && !edit && offer.folders.every(([, kids]) => kids.every((id) => items.includes(id) && !off.includes(id) && there(id))));
    note.hidden = !show; note.classList.toggle('ask', !undo); if (!show) return;
    note.replaceChildren(Object.assign(document.createElement('span'), { textContent: undo ? undo.text : offer.text }), ...(undo ? [['undo', 'Undo']] : [['tidy', 'Do it'], ['no', 'No thanks']]).map(([n, t]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.n = n; b.textContent = t; return b; }));
  }
  const undoable = (text) => { undo = { text, was: state() }; clearTimeout(undoT); undoT = setTimeout(() => { undo = null; notes(); fade(); }, 12e3); };
  const fade = () => { list.style.setProperty('--foot', `${Math.round(innerHeight - list.getBoundingClientRect().bottom)}px`); list.classList.toggle('longer', list.scrollTop + list.clientHeight < list.scrollHeight - 4); };

  // What is on the tabs, added up on their folder (seen while it is shut) and on the picture (seen while the sidebar is hidden).
  // .ncount = waits on you; .quiet = a dot, good to know; .alert = a red dot, a problem.
  const count = (els) => els.reduce((n, e) => n + (parseInt(e.textContent, 10) || 0), 0), NUM = '.ncount:not(.hidden,.quiet,.alert)';
  let cur = null;
  function sum() {
    for (const x of items) if (isF(x)) {
      const on = x.kids.filter((id) => !off.includes(id) && there(id)).map((id) => by[id]), has = (s) => on.some((b) => $(s, b)), n = count(on.flatMap((b) => $$(NUM, b)));
      const html = (has('.nbar') ? '<i class="nbar"><b></b></i>' : '') + (n ? `<span class="ncount" title="${n} waiting on you">${n}</span>` : has('.alert:not(.hidden)') ? '<span class="ncount alert"></span>' : has('.nplay') ? '<span class="nplay"><i></i><i></i><i></i></span>' : has('.quiet:not(.hidden)') ? '<span class="ncount quiet"></span>' : '');
      const s = $('.fsum', x.el); if (s.dataset.h !== html) { s.dataset.h = html; s.innerHTML = html; }
      x.el.classList.toggle('here', x.kids.some((id) => by[id].classList.contains('on')));
    }
    const all = count($$(NUM + ':not(.sub)', list).filter((e) => !e.closest('.fsum') && !e.closest('.off'))); total.textContent = all; total.classList.toggle('hidden', !all);
    for (const b of [...Object.values(by), last]) if (b.classList.contains('on')) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    const now = $('button.on[data-tab]', side)?.dataset.tab || null; B.classList.toggle('nativetab', !!by[now]?.hasAttribute('data-native'));
    if (now !== cur) { cur = now; if (B.classList.contains('float') && !edit) peek(false); }
  }
  let sumT = 0; new MutationObserver(() => { if (!sumT) sumT = requestAnimationFrame(() => { sumT = 0; sum(); }); }).observe(list, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
  // mark('id', { bar: 0 to 100 or null, play: true, dot: 'quiet' or 'alert', title }) shows what a page is doing
  function mark(id, m = {}) {
    const b = by[id]; if (!b) return; let s = $('.nmark', b); if (!s) { s = span('nmark', ''); b.append(s); }
    const html = (m.bar !== undefined ? '<i class="nbar"><b></b></i>' : '') + (m.play ? '<span class="nplay"><i></i><i></i><i></i></span>' : m.dot ? `<span class="ncount ${m.dot}"></span>` : ''); if (s.dataset.h !== html) { s.dataset.h = html; s.innerHTML = html; }
    b.title = m.title || ''; if (m.bar !== undefined) list.style.setProperty('--got', (m.bar || 0) + '%');
  }

  // ---- movement: everything slides from where it was to where it now belongs ----
  function slide(change) {
    const was = new Map($$('[data-k]', list).filter((e) => e.offsetParent && e.offsetHeight).map((e) => [e.dataset.k, e.getBoundingClientRect()])); const line = $('.bu-thread', list), at = line?.getBoundingClientRect().top; change(); draw(); BurrowUI.thread(list, true); if (still()) return;
    if (at !== undefined && !line.hidden) line.animate([{ translate: `0 ${Math.round(at - line.getBoundingClientRect().top)}px` }, { translate: '0 0' }], { duration: time(), easing: EASE });
    for (const e of $$('[data-k]', list)) {
      const a = was.get(e.dataset.k), b = e.getBoundingClientRect(); if (!b.height || e.closest('.nfold:not(.open)>.nfa')) continue;
      if (!a) { e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: time() }); continue; }
      const dy = Math.round(a.top - b.top), dx = Math.round(a.left - b.left);
      if (dy || dx) e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: time(), easing: EASE });
    }
  }
  function open(x, on = !x.open) { // the accordion: opening one shuts the rest
    for (const o of items.filter(isF)) { const want = o === x ? on : on && !held ? false : !!o.open; if (!!o.open === want) continue; o.open = want; const f = o.el; f.classList.add('moving'); f.classList.toggle('open', want); f.firstChild.setAttribute('aria-expanded', want); $('.nfa', f).inert = !want; clearTimeout(f.t); f.t = setTimeout(() => { f.classList.remove('moving'); fade(); }, glide() + 60); }
    if (!held) save();
  }
  const where = (it) => { for (const a of [items, ...items.filter(isF).map((f) => f.kids)]) { const i = a.indexOf(it); if (i >= 0) return [a, i]; } };
  const put = (it, a, i) => { const [b, j] = where(it); b.splice(j, 1); a.splice(b === a && j < i ? i - 1 : i, 0, it); };
  const parent = (a) => items.find((x) => isF(x) && x.kids === a);
  const itemOf = (el) => { const b = el?.closest?.('button[data-tab]:not(.end)'); return b ? b.dataset.tab : el?.closest?.('.nfold')?.item; };
  const hide = (id) => { slide(() => { const i = off.indexOf(id); if (i < 0) off.push(id); else off.splice(i, 1); }); if (off.includes(id) && by[id].classList.contains('on')) showTab(FIRST); save(); };
  function folder(withTab) {
    const f = { f: 'New folder', open: true, kids: [] };
    slide(() => { items.filter(isF).forEach((o) => (o.open = false)); if (withTab) { const [a, i] = where(withTab); items.splice(a === items ? i : items.indexOf(parent(a)) + 1, 0, f); put(withTab, f.kids, 0); } else items.push(f); });
    save(); f.el.scrollIntoView({ block: 'nearest' }); rename(f);
  }
  const naming = () => $('[contenteditable=true]', list);
  function rename(x) {
    const n = $('.fname', x.el); n.contentEditable = true; n.focus(); getSelection().selectAllChildren(n); let done = false;
    const end = (keep) => { if (done) return; done = true; n.contentEditable = false; if (keep) x.f = n.textContent.trim().slice(0, 40) || x.f; n.textContent = x.f; save(); leave(); };
    n.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); end(true); } if (e.key === 'Escape') end(false); }; n.onblur = () => end(true);
  }
  const press = (it) => (isF(it) ? rename(it) : hide(it));
  function pick(x) { // one of the icons, in a small grid under the one it has
    shut(); const at = $('.fic', x.el), r = at.getBoundingClientRect(), m = document.createElement('div'); m.className = 'bu-menu nmenu nicons'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', `Icon for ${x.f}`);
    for (const n of ICONS) { const b = document.createElement('button'), i = span('fic', ''); b.type = 'button'; b.title = n.replace('-', ' '); b.setAttribute('aria-label', b.title); b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', n === icon(x)); wear(i, n); b.append(i); b.onclick = () => { x.i = n; draw(); save(); shut(); $('.fic', x.el).focus(); }; m.append(b); }
    m.addEventListener('keydown', (e) => { const all = [...m.children], i = all.indexOf(document.activeElement), d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 6, ArrowUp: -6 }[e.key]; if (d) { e.preventDefault(); all[(i + d + all.length) % all.length].focus(); } if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); shut(); at.focus(); } });
    menu = m; B.append(m); const wide = B.classList.contains('nativetab') ? side.offsetWidth + 60 : innerWidth; m.style.left = `${Math.max(4, Math.min(r.left - 8, wide - m.offsetWidth - 6))}px`; m.style.top = `${Math.min(r.bottom + 8, innerHeight - m.offsetHeight - 8)}px`; $('[aria-checked=true]', m).focus();
  }

  // ---- clicks and keys. Capturing: while editing, or right after a drag, a click must not reach the tab's own handler ----
  let dragged = false;
  list.addEventListener('click', (e) => {
    const it = itemOf(e.target); if (dragged || naming()?.contains(e.target)) return e.stopPropagation(); if (!it) return;
    if (edit && e.target.closest('.eye')) { e.stopPropagation(); return press(it); }
    if (edit && e.target.closest('.fic')) { e.stopPropagation(); return pick(it); }
    if (isF(it)) { if (e.detail < 2 && e.target.closest('.nfh')) open(it); } else if (edit) e.stopPropagation();
  }, true);
  list.addEventListener('dblclick', (e) => { const it = itemOf(e.target); if (isF(it) && !e.target.closest('.eye') && !naming()) { open(it, true); rename(it); } });
  list.addEventListener('scroll', () => { fade(); BurrowUI.thread(list, true); }); addEventListener('resize', fade);
  list.addEventListener('keydown', (e) => {
    const it = itemOf(e.target); if (!it) return; const go = e.key === 'Enter' || e.key === ' ';
    if (go && e.target.closest('.eye')) { e.preventDefault(); return press(it); }
    if (go && edit && e.target.closest('.fic')) { e.preventDefault(); return pick(it); }
    if (go && isF(it)) { e.preventDefault(); return open(it); }
    if (e.key === 'F2' && isF(it)) return rename(it);
    if (!e.altKey) return; const [a, i] = where(it); let to; // Alt+Up or Down moves it, Alt+Right files it in the folder above, Alt+Left takes it out
    if (e.key === 'ArrowUp' && i) to = [a, i - 1]; else if (e.key === 'ArrowDown' && i < a.length - 1) to = [a, i + 2];
    else if (e.key === 'ArrowRight' && a === items && !isF(it) && isF(a[i - 1])) { open(a[i - 1], true); to = [a[i - 1].kids, 1e3]; } else if (e.key === 'ArrowLeft' && a !== items) to = [items, items.indexOf(parent(a)) + 1]; else return;
    e.preventDefault(); e.stopPropagation(); slide(() => put(it, ...to)); elOf(it).focus(); save();
  });

  // ---- drag: the row lifts and follows the pointer, the others make room, and it settles where you let go ----
  const rest = (el) => { let y = 0; for (let e = el; e && e !== list; e = e.offsetParent) y += e.offsetTop; return y; }; // where it belongs, whatever it is animating
  function aim() {
    held.sprung = null; const { it, y } = held, at = y - list.getBoundingClientRect().top + list.scrollTop, hole = rest(elOf(it)), half = (t, h) => t + h * (hole > t ? .7 : .3); // rows give way early, so the gap sits under the row you hold
    const shown = items.filter((x) => boxOf(x).offsetHeight); let into = null, to = null;
    if (isF(it)) { let i = 0; for (const x of shown) { if (x === it) continue; if (at > half(rest(boxOf(x)), boxOf(x).offsetHeight)) i = items.indexOf(x) + 1; else break; } to = [items, i]; }
    else for (const x of shown) {
      const el = boxOf(x), h = el.offsetHeight, t = rest(el), i = items.indexOf(x);
      if (at > t + h) { if (x !== shown.at(-1)) continue; to = [items, i + 1]; break; }
      if (x === it) return hover(null);
      if (!isF(x)) { to = [items, at < half(t, h) ? i : i + 1]; break; }
      const k = (at - t) / el.firstChild.offsetHeight;
      if (k <= 1) { if (k < .3) to = [items, i]; else if (x.open) to = [x.kids, 0]; else into = x; break; }
      to = [x.kids, x.kids.length]; for (const id of x.kids) if (by[id].offsetHeight && at < half(rest(by[id]), by[id].offsetHeight)) { to = [x.kids, x.kids.indexOf(id)]; break; }
      break;
    }
    hover(into); if (!to) return; const [a, i] = where(it); if (to[0] === a && (to[1] === i || to[1] === i + 1)) return; slide(() => put(it, ...to));
  }
  function hover(x) { // over a shut folder: hold still and it opens, let go and the tab drops in
    if (held.into === x) return; clearTimeout(held.t); held.into?.el.classList.remove('into'); held.into = x; held.lift.classList.toggle('over', !!x); if (!x) return;
    x.el.classList.add('into'); held.t = setTimeout(() => { if (held?.into !== x) return; open(x, true); hover(null); held.sprung = x; setTimeout(() => held && !held.done && aim(), glide() + 40); }, 420);
  }
  const follow = () => { held.lift.style.transform = `translate(${Math.round(held.x - held.dx)}px,${Math.round(held.y - held.dy)}px)`; };
  function roll() { if (!held || held.done) return; const r = list.getBoundingClientRect(), v = held.y < r.top + 28 ? -5 : held.y > r.bottom - 28 ? 5 : 0; if (v) { const b = list.scrollTop; list.scrollTop += v; if (list.scrollTop !== b) aim(); } requestAnimationFrame(roll); }
  function lift(it, e) {
    const row = elOf(it), r = row.getBoundingClientRect(), g = row.cloneNode(true), box = document.createElement('div'); g.style.transform = ''; g.removeAttribute('id'); $$('[id]', g).forEach((n) => n.removeAttribute('id')); g.removeAttribute('data-k'); g.removeAttribute('data-tab'); g.dataset.lift = ''; g.removeAttribute('aria-current');
    box.className = 'nlift'; box.style.width = r.width + 'px'; box.append(g); B.append(box);
    held = { it, lift: box, dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY, back: state(), was: isF(it) && it.open }; B.classList.add('sidedrag');
    if (held.was) open(it, false); follow(); row.classList.add('hole'); requestAnimationFrame(roll);
  }
  function restore(s) { const els = new Map(items.filter(isF).map((x) => [x.f, x.el])); take(s); for (const x of items) if (isF(x) && els.get(x.f)) { x.el = els.get(x.f); x.el.item = x; els.delete(x.f); } }
  function drop(cancel) {
    // let go while the folder it opened still glides: it goes in there
    const h = held; clearTimeout(h.t); h.into ||= h.sprung; h.into?.el.classList.remove('into');
    const end = () => { if (held !== h) return; held = null; h.lift.remove(); B.classList.remove('sidedrag'); draw(); if (h.was && !cancel) open(h.it, true); if (!cancel) save(); leave(); };
    if (cancel) { slide(() => restore(h.back)); return end(); }
    slide(() => { if (h.into) put(h.it, h.into.kids, h.into.kids.length); });
    const dest = h.into ? h.into.el.firstChild : elOf(h.it), r = list.getBoundingClientRect(), x = dest.getBoundingClientRect().left, y = r.top + rest(dest) - list.scrollTop, ms = Math.min(time(), 200); h.done = true;
    h.lift.animate([{ transform: h.lift.style.transform, opacity: 1 }, { transform: `translate(${Math.round(x)}px,${Math.round(y)}px)`, opacity: h.into ? 0 : 1 }], { duration: ms, easing: EASE, fill: 'forwards' }); setTimeout(end, ms);
  }
  list.addEventListener('pointerdown', (e) => {
    dragged = false; const row = e.target.closest('button[data-tab]:not(.end),.nfh'), it = itemOf(row); if (e.button || held || !it || naming() || (edit && e.target.closest('.eye,.fic'))) return; const sx = e.clientX, sy = e.clientY;
    const move = (m) => { if (held?.done) return; if (!held) { if (Math.hypot(m.clientX - sx, m.clientY - sy) < 5) return; dragged = true; lift(it, e); } held.x = m.clientX; held.y = m.clientY; follow(); aim(); };
    const stop = (u) => { for (const [n, f, c] of on) removeEventListener(n, f, c); if (held && !held.done) drop(u === true || u.type !== 'pointerup'); setTimeout(() => (dragged = false)); };
    const esc = (k) => { if (k.key === 'Escape' && held) { k.stopPropagation(); k.preventDefault(); stop(true); } };
    const on = [['pointermove', move], ['pointerup', stop], ['pointercancel', stop], ['blur', stop], ['keydown', esc, true]]; for (const [n, f, c] of on) addEventListener(n, f, c);
  });

  // ---- right-click ----
  const shut = () => { if (!menu) return; menu.remove(); menu = null; leave(); };
  list.addEventListener('contextmenu', (e) => {
    e.preventDefault(); shut(); const it = itemOf(e.target), rows = [];
    if (it && !isF(it)) {
      const [a] = where(it); items.filter((x) => isF(x) && x.kids !== a).forEach((f) => rows.push(['Move to ' + f.f, () => { open(f, true); slide(() => put(it, f.kids, 1e3)); save(); }]));
      if (a !== items) rows.push(['Take out of folder', () => { slide(() => put(it, items, items.indexOf(parent(a)) + 1)); save(); }]);
      rows.push(['New folder with this tab', () => folder(it)]); if (it !== FIRST) rows.push([off.includes(it) ? 'Show this tab' : 'Hide this tab', () => hide(it)]);
    }
    if (isF(it)) rows.push(['Rename folder', () => rename(it)], ['Remove folder', () => { undoable('Folder removed'); slide(() => items.splice(items.indexOf(it), 1, ...it.kids)); save(); }, 'Its tabs stay in the sidebar']);
    if (rows.length) rows.push(null); rows.push(['Edit sidebar', () => slide(() => (edit = true))]);
    menu = document.createElement('div'); menu.className = 'bu-menu nmenu'; menu.setAttribute('role', 'menu');
    for (const r of rows) { if (!r) { menu.append(document.createElement('hr')); continue; } const d = document.createElement('button'); d.type = 'button'; d.setAttribute('role', 'menuitem'); d.textContent = r[0]; if (r[2]) d.append(Object.assign(document.createElement('small'), { textContent: r[2] })); const run = () => { r[1](); shut(); }; d.onclick = run; menu.append(d); }
    B.append(menu); const wide = B.classList.contains('nativetab') ? side.offsetWidth : innerWidth; // a page drawn on top would cover the menu
    Object.assign(menu.style, { left: Math.max(4, Math.min(e.clientX, wide - menu.offsetWidth - 6)) + 'px', top: Math.max(8, Math.min(e.clientY, innerHeight - menu.offsetHeight - 8)) + 'px' });
  });
  document.addEventListener('click', (e) => { if (menu && !menu.contains(e.target)) shut(); });

  // ---- Edit, Reset, Undo, and folders the app suggests ----
  under.addEventListener('click', (e) => { const u = e.target.closest('[data-u]')?.dataset.u; if (!u) return; if (u === 'folder') return folder(); if (u === 'reset') undoable('Sidebar reset'); slide(() => { if (u === 'reset') take({ items: DEFAULT, asked }); else edit = u === 'edit'; }); if (u === 'reset') save(); else $('[data-u]', under).focus({ preventScroll: true }); });
  note.addEventListener('click', (e) => {
    const n = e.target.closest('[data-n]')?.dataset.n; if (!n) return;
    if (n === 'undo') { const { was } = undo; undo = null; slide(() => { restore({ ...was, asked }); }); return save(); }
    asked = true; if (n === 'no') { notes(); fade(); return save(); }
    undoable('Tidied into folders'); slide(() => { for (const [f, kids] of offer.folders) { items[items.indexOf(kids[0])] = { f, open: false, kids: [...kids] }; items = items.filter((i) => !kids.includes(i)); } }); save();
  });

  // ---- hidden: a slim strip. Point at it and the sidebar slides out over the page; a page drawn on top (data-native) moves over instead ----
  const btn = $('#nav-min'); let away = false, t = 0; try { away = localStorage.getItem(MINI) === '1'; } catch {}
  function peek(on) { clearTimeout(t); B.classList.toggle('float', on && away); B.classList.toggle('navmini', !on && away); btn.title = away ? 'Keep the sidebar open (Ctrl+B)' : 'Hide the sidebar (Ctrl+B)'; btn.setAttribute('aria-label', away ? 'Keep the sidebar open' : 'Hide the sidebar'); if (!on && away && edit) { edit = false; draw(); } fade(); }
  const busy = () => held || menu || naming();
  function leave() { clearTimeout(t); if (away && !busy() && !side.matches(':hover')) t = setTimeout(() => busy() || peek(false), 300); }
  btn.addEventListener('click', () => { away = !away; try { localStorage.setItem(MINI, away ? '1' : ''); } catch {} peek(false); });
  side.addEventListener('mouseenter', () => { clearTimeout(t); if (away) t = setTimeout(() => peek(true), 150); });
  side.addEventListener('focusin', (e) => { if (away && e.target.matches(':focus-visible')) { clearTimeout(t); peek(true); } }); // the Tab key
  side.addEventListener('focusout', (e) => { if (!side.contains(e.relatedTarget)) leave(); });
  side.addEventListener('mouseleave', () => { clearTimeout(t); if (away && !busy()) t = setTimeout(() => busy() || peek(false), 300); });
  addEventListener('blur', () => { keys(false); if (away && !busy()) peek(false); }); // also when you click into a page drawn on top

  // ---- keys: hold Ctrl to see each tab's number (panel.js opens them) ----
  let ctrlT = 0; function keys(on) {
    clearTimeout(ctrlT); if (on) { const o = order(), txt = (ids) => { const n = ids.map((id) => o.indexOf(id) + 1).filter(Boolean); return n.length > 1 ? `${n[0]}-${n.at(-1)}` : n[0] || ''; }; for (const id in by) $('.num', by[id]).textContent = txt([id]); for (const x of items) if (isF(x)) $('.num', x.el.firstChild).textContent = txt(x.kids); }
    B.classList.toggle('sidekeys', on);
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Control') { if (!e.repeat) { clearTimeout(ctrlT); ctrlT = setTimeout(() => keys(true), 250); } return; }
    if (!/^[1-9]$/.test(e.key)) keys(false);
    if (e.ctrlKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b') { e.preventDefault(); btn.click(); }
    if (e.key === 'Escape') { shut(); if (edit) slide(() => (edit = false)); }
  });
  document.addEventListener('keyup', (e) => { if (e.key === 'Control') keys(false); });

  let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
  take(saved); peek(false); draw();
  window.BBSidebar = {
    onsave: null, order, mark,
    load: (s) => { if (s && !touched && JSON.stringify(s) !== JSON.stringify(state())) { take(s); draw(); try { localStorage.setItem(KEY, JSON.stringify(state())); } catch {} } touched = true; }, // the copy kept elsewhere, once
    // the dock (dock.js) shows this same list
    items: () => items, el: (id) => by[id], name, icon, open, state, seen: (id) => !off.includes(id) && there(id),
    move(it, before, folder) { const a = folder ? folder.kids : items; slide(() => put(it, a, before === undefined ? a.length : a.indexOf(before))); save(); },
    set(s) { slide(() => restore({ ...s, asked })); save(); },
    offer: (text, folders) => { offer = { text, folders }; notes(); fade(); },
    hidden: () => off.filter((id) => { const c = by[id].classList; c.remove('off'); const ok = there(id); c.add('off'); return ok; }).map((id) => [id, name(id)])
  };
})();
