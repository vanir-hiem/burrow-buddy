// Today's panels on their grid: dragging, sizing, putting on and taking off. Where they may go is in core/todaygrid.js; this moves them.
// A panel's own element stays where it is in the page, so what is in it (a scroll, a half-typed message, his Space) is never made anew.
// v17.js says how a pinned panel is made (TodayGrid.kinds). Every change is saved at once.
window.TodayGrid = (() => {
  const T = window.TodayRules, page = $('#tab-home'), box = $('#mods'), bar = $('#tg-bar'), main = $('main'), note = $('#tg-note'), POP = new URLSearchParams(location.search).has('popover');
  const HELP = 'Drag a panel to move it. Drag an edge to resize it.', EDGES = ['l', 't', 'r', 'b', 'tl', 'tr', 'bl', 'br'].map((s) => `<i data-ed="${s}"></i>`).join('');
  let S = null, saved = null, edition = 'owner', mode = 'wide', on = false, undo = [], drag = null;
  const NOT = (id) => `${name(id)} doesn't fit there.`;
  const kinds = {}; // 'p' (what an id starts with): { make(id) puts the panel in the page, name(id) }
  const kind = () => (mode === 'wide' ? 'wide' : 'medium'), L = () => T.grid(kind(), edition), lay = () => S[kind()].lay;
  const pan = (id) => box.querySelector(`:scope>.mod[data-id="${CSS.escape(id)}"]`), cover = (id) => box.querySelector(`:scope>.tg-cover[data-id="${CSS.escape(id)}"]`), ghost = () => box.querySelector(':scope>.tg-ghost');
  const name = (id) => pan(id)?.dataset.name || kinds[id[0]]?.name(id) || id, area = (r) => `${r[1] + 1} / ${r[0] + 1} / ${r[3] + 1} / ${r[2] + 1}`;
  const here = (id) => !S.gone.includes(id), has = (id) => !!lay()[id] || (mode === 'stack' && S.away.medium.includes(id) && here(id)); // under each other the ones without a place show too
  const seen = (e) => e?.scrollIntoView({ block: 'nearest', behavior: document.body.classList.contains('bb-still') ? 'auto' : 'smooth' });

  function place(l = lay()) { // the panels, and their covers while arranging, to where the layout says
    const stack = mode === 'stack', ids = T.order(l); if (stack) ids.push(...S.away.medium.filter(here)); // under each other there is room for all
    // the usual layout ends where what is in it ends, and nothing in it scrolls; what someone arranged keeps the sizes they gave it
    const low = !stack && !on && T.same(l, T.usual(kind(), edition)) ? Math.max(...Object.values(l).map((r) => r[1])) : 0; box.style.gridTemplateRows = low ? `repeat(${low},minmax(30px,auto)) auto` : '';
    for (const id of ids) {
      if (!pan(id)) { const k = kinds[id[0]]; k?.make(id); if (!pan(id)) continue; }
      if (on && !cover(id)) box.insertAdjacentHTML('beforeend', `<div class="tg-cover" data-id="${id}" tabindex="0" role="group" aria-label="${esc(name(id))}. Arrow keys move it, Shift and arrow keys resize it, Delete takes it off."><b>${esc(name(id))}</b><button type="button" class="bu-btn3" data-tg="off">Take off</button>${EDGES}</div>`);
    }
    for (const e of box.children) {
      const id = e.dataset.id, r = l[id]; if (!id) continue;
      e.hidden = !ids.includes(id); e.style.gridArea = r && !stack ? area(low && r[1] === low ? [r[0], low, r[2], low + 1] : r) : ''; e.style.order = stack ? ids.indexOf(id) : '';
      e.classList.toggle('tg-left', !r || !r[0]); if (e.matches('.mod')) e.inert = on; // inert: the Tab key skips what is under the covers
    }
  }
  function sort() { // the Tab key goes through the covers as you read them; the one with the focus is not taken out of the page
    const at = box.contains(document.activeElement) ? document.activeElement.closest('.tg-cover') : null; let past = !at;
    for (const id of T.order(lay())) { const c = cover(id); if (!c) continue; if (c === at) past = true; else if (past) box.append(c); else at.before(c); }
  }
  function tell() { // which panels have no room at this width
    const ids = S && mode !== 'stack' ? S.away[kind()].filter((id) => !S.told.includes(id) && here(id)) : [], names = ids.map(name), one = ids.length === 1;
    note.hidden = on || !ids.length; if (note.hidden) return;
    const words = `There is no room at this width for ${one ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`}, so ${one ? 'it is' : 'they are'} put away. Make another panel smaller, and "Add a panel" brings ${one ? 'it' : 'them'} back.`;
    const p = note.querySelector('span'); if (p.textContent !== words) p.textContent = words;
  }
  function say(text = '') {
    $('#tg-say').textContent = text || HELP;
    bar.querySelector('[data-tg=undo]').setAttribute('aria-disabled', !undo.length); bar.querySelector('[data-tg=usual]').setAttribute('aria-disabled', T.KINDS.every((k) => T.same(S[k].lay, T.open(null, edition)[k].lay)));
  }
  async function save(what) {
    saved = what === 'reset' ? null : what; const r = await api.invoke('todayGrid', what).catch(() => null);
    if (!r?.ok) toast("Couldn't save where your panels are. They go back when Burrow Buddy starts again.");
  }
  function show(text, follow, before) { // everything glides to its place
    BurrowUI.glide(box, () => { before?.(); place(); if (on) sort(); if (follow) (cover(follow) || pan(follow))?.scrollIntoView({ block: 'nearest' }); });
    say(text); tell();
  }
  function set(next, text, follow, before) { undo = [...undo.slice(-49), S]; S = next; show(text, follow, before); save(T.pack(S, edition)); }
  const put = (l, was) => T.put(S, kind(), edition, l, was);
  const spot = (id) => { const r = lay()[id]; return `${name(id)}: column ${r[0] + 1}, row ${r[1] + 1}, ${r[2] - r[0]} wide and ${r[3] - r[1]} high.`; };

  function take(id) { // off
    const l = lay(), i = T.order(l).indexOf(id), had = cover(id)?.contains(document.activeElement); if (i < 0) return false;
    if (Object.keys(l).length < 2) { say('Today needs at least one panel.'); return false; }
    set(put(T.hide(L(), l, id), { ...S[kind()].was, [id]: l[id] }), `${name(id)} is off Today. "Add a panel" brings it back.`);
    const left = T.order(lay()); if (had) cover(left[Math.min(i, left.length - 1)])?.focus({ preventScroll: true });
    return true;
  }
  function bring(id) { // on: its last place, its usual one, or the first free one. What came of it in words, '' when there is no room at either width
    if (!S) return ''; let words = `${name(id)} is on Today.`; if (has(id)) return words;
    const add = (k) => { const n = !S[k].lay[id] && T.add(T.grid(k, edition), S[k].lay, id, S[k].was[id]); return n && T.put(S, k, edition, n); }, k = kind(), one = add(k), next = one || add(T.KINDS.find((x) => x !== k)); if (!next) return '';
    if (!one && mode !== 'stack') words = `There is no room for ${name(id)} at this width. It is on Today when the window is ${k === 'wide' ? 'narrower' : 'wider'}.`;
    set(next, words); return words;
  }
  function back() { if (!undo.length || drag) return; const at = document.activeElement?.closest('.tg-cover')?.dataset.id; S = undo.pop(); show('Undone.'); save(T.pack(S, edition)); if (at && !lay()[at]) cover(T.order(lay())[0])?.focus({ preventScroll: true }); }
  function arrange(go) {
    if (go === on || !S || (go && mode === 'stack')) return; if (drag) drop(null, true);
    on = go; undo = []; bar.hidden = !on; page.classList.toggle('tg-on', on); box.toggleAttribute('data-arr', on); box.toggleAttribute('data-bu-still', on);
    if (on) box.insertAdjacentHTML('beforeend', '<div class="tg-ghost" hidden></div>'); else box.querySelectorAll(':scope>:is(.tg-cover,.tg-ghost)').forEach((c) => c.remove());
    place(); if (on) sort(); say(); tell(); main.scrollTop = 0;
    (on ? cover(T.order(lay())[0]) : $('#arrange'))?.focus({ preventScroll: true });
  }
  function fit() { // the window or the side bar changed: the wide layout, the medium one, or all under each other
    if (!S) return; const now = POP || innerWidth < 1100 ? 'stack' : main.offsetWidth - 38 >= 1560 ? 'wide' : 'medium'; if (now === mode) return; // 38: what the page keeps free beside the grid. Not clientWidth: a scroll bar that comes and goes would switch it back and forth
    if (drag) drop(null, true); mode = now; box.dataset.mode = page.dataset.mode = mode; if (on && mode === 'stack') arrange(false);
    place(); if (on) { sort(); say(); } tell();
  }
  async function start() {
    const r = await api.invoke('todayGrid').catch(() => null); edition = r?.edition || (document.body.classList.contains('friend') ? 'buddy' : 'owner'); saved = r?.grid || null;
    S = T.open(saved, edition); mode = ''; fit(); for (const id of T.order(lay())) if (pan(id)) box.append(pan(id)); // once, while they are still empty: the Tab key then goes through them as you read them
    new ResizeObserver(fit).observe(main);
  }

  // ---------- pointer ----------
  const at = (e) => { const r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  box.addEventListener('pointerdown', (e) => {
    const c = on && !drag && e.button === 0 && e.target.closest('.tg-cover'); if (!c || e.target.closest('button')) return;
    e.preventDefault(); c.focus({ preventScroll: true }); try { c.setPointerCapture(e.pointerId); } catch {}
    const w = box.clientWidth / 24, h = parseFloat(getComputedStyle(box).gridAutoRows);
    drag = { id: c.dataset.id, ed: e.target.dataset.ed || '', px: w, py: h, from: at(e), base: lay(), next: null, pid: e.pointerId, last: e, went: false };
    c.classList.add('held'); if (!drag.ed) pan(drag.id).classList.add('tg-lift'); requestAnimationFrame(roll);
  });
  function follow(e) {
    const { id, base, px, py } = drag, c = at(e), dx = c.x - drag.from.x, dy = c.y - drag.from.y, r = base[id]; drag.last = e; drag.went ||= Math.hypot(dx, dy) >= 6;
    if (drag.ed) { // an edge or a corner: the panel follows it, and neighbours give way
      let n = base; for (const [s, side, d] of [['l', 0, dx / px], ['r', 2, dx / px], ['t', 1, dy / py], ['b', 3, dy / py]]) if (drag.ed.includes(s)) n = L().pull(n, id, side, r[side] + Math.round(d));
      drag.next = n; place(n); return;
    }
    const x = Math.max(-r[0] * px, Math.min((24 - r[2]) * px, dx)), y = Math.max(-r[1] * py, Math.min((L().H - r[3]) * py, dy)), g = ghost(); // it stays on the grid, or the page would grow with it
    pan(id).style.transform = cover(id).style.transform = `translate(${x}px,${y}px)`;
    if (Math.hypot(dx, dy) < 6) { drag.next = null; g.hidden = true; return place(base); }
    const cx = Math.floor(c.x / px), cy = Math.floor(c.y / py), over = Object.keys(base).find((k) => { const q = base[k]; return cx >= q[0] && cx < q[2] && cy >= q[1] && cy < q[3]; });
    const tx = r[0] + Math.round(x / px), ty = r[1] + Math.round(y / py), n = drag.next = T.move(L(), base, id, tx, ty, over, px / py), home = tx === r[0] && ty === r[1];
    place({ ...(n || base), [id]: r }); g.hidden = false; g.classList.toggle('no', !n && !home); g.style.gridArea = area((n || base)[id]); // where it will land
    const words = n || home ? HELP : `${NOT(id)} Make something smaller, or drop it somewhere else.`, p = $('#tg-say'); if (p.textContent !== words) p.textContent = words; // a screen reader reads out every write
  }
  function roll() { // held near the top or bottom of the window, the page scrolls along
    if (!drag) return; const r = main.getBoundingClientRect(), y = drag.last.clientY, by = !drag.went ? 0 : y < r.top + 70 ? -10 : y > r.bottom - 40 ? 10 : 0;
    if (by) main.scrollTop += by;
    requestAnimationFrame(roll);
  }
  function drop(e, lost) {
    if (!drag || (e && e.pointerId !== drag.pid)) return; const { id, base, next } = drag, no = ghost().classList.contains('no') && !ghost().hidden; drag = null;
    const still = () => { pan(id).style.transform = cover(id).style.transform = ''; };
    pan(id).classList.remove('tg-lift'); cover(id).classList.remove('held'); ghost().hidden = true;
    if (!lost && next && !T.same(next, base)) { set(put(next), '', null, still); say(spot(id)); } else show(lost ? `${name(id)} is back where it was.` : no ? `${NOT(id)} It is back where it was. Make something smaller first, or try another place.` : '', null, still);
  }
  addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.pid) follow(e); });
  addEventListener('pointerup', (e) => drop(e)); addEventListener('pointercancel', (e) => drop(e, true)); addEventListener('blur', () => drop(null, true));
  box.addEventListener('lostpointercapture', (e) => drop(e, true));

  main.addEventListener('scroll', () => { bar.classList.toggle('over', main.scrollTop > 8); if (drag) follow(drag.last); }, { passive: true }); // the page moved under the pointer: the wheel, or roll()

  // ---------- buttons and keys ----------
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tg]'); if (!b || b.getAttribute('aria-disabled') === 'true') return; const k = b.dataset.tg;
    if (k === 'start') arrange(true);
    if (k === 'done') arrange(false);
    if (k === 'add') window.BBPanels.picker();
    if (k === 'undo') back();
    if (k === 'off') take(b.closest('.tg-cover').dataset.id);
    if (k === 'told') { S = { ...S, told: [...new Set([...S.told, ...S.away[kind()].filter(here)])] }; tell(); save(T.pack(S, edition)); $('#arrange').focus({ preventScroll: true }); }
    if (k === 'usual') { undo.push(S); S = T.open(null, edition); show('Back to the usual layout.'); save('reset'); }
  });
  document.addEventListener('keydown', (e) => {
    if (!on || !box.offsetParent || document.querySelector('dialog[open],.bu-menu')) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return drag ? drop(null, true) : arrange(false); }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.matches?.('input,textarea')) { e.preventDefault(); return back(); }
    const c = e.target; if (!c.matches?.('.tg-cover') || drag) return; const id = c.dataset.id, l = lay(), r = l[id];
    if (e.key === 'Delete') return void take(id);
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || e.ctrlKey || e.altKey || e.metaKey) return; e.preventDefault();
    const i = d[0] ? 0 : 1, way = d[i], done = (n) => { set(put(n), '', id); say(spot(id)); };
    if (e.shiftKey) { // the right or bottom edge, and at the end of the grid the other one
      let n = L().pull(l, id, i + 2, r[i + 2] + way); if (T.same(n, l)) n = L().pull(l, id, i, r[i] - way);
      return T.same(n, l) ? say(`${name(id)} can't get any ${way > 0 ? 'bigger' : 'smaller'} that way.`) : done(n);
    }
    for (let s = 1; s < (i ? L().H : L().W); s++) { // a step, or as many as it takes to get past what is there
      const x = r[0] + d[0] * s, y = r[1] + d[1] * s, n = L().move(l, id, x, y, Object.keys(l).find((k) => k !== id && l[k][0] === x && l[k][1] === y)); if (n && (n[id][i] - r[i]) * way > 0) return done(n);
    }
    say(`${name(id)} can't go further that way.`);
  }, true);

  addEventListener('DOMContentLoaded', start); // the scripts that make the pinned panels have run by then
  return {
    kinds, start, tell: () => S && tell(), show: bring, hide: take, has: (id) => !!S && has(id), name,
    off: () => [...box.querySelectorAll(':scope>.mod')].map((m) => m.dataset.id).filter((id) => !id.startsWith('p:') && !has(id) && !(edition === 'buddy' && pan(id).hasAttribute('data-owner'))), // Today's own that are not showing
    see(id) { if (on) { cover(id)?.focus({ preventScroll: true }); seen(cover(id)); } else seen(pan(id)); },
  };
})();
