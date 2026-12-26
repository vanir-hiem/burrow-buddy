// 0.14.0 More › Browser (approved mock-up v1) and Settings › General › Where links open.
// The page itself is a native view that main.js lays over #br-view, so this file keeps that box's
// position in sync and hides the view while a menu, sheet or search box is open on top of it.
(() => {
  const view = $('#br-view'); if (!view) return;
  let st = { tabs: [], active: null }, links = {}, onTab = false, covered = false;
  const WIKI_SEARCH = 'https://oldschool.runescape.wiki/?search=';
  const br = (op, x = {}) => api.invoke('browser', { op, ...x });

  // ---- keep the native view on the box ----
  let was = '';
  const slid = () => { const now = JSON.stringify(BBTurn.rect(view)); if (onTab && now !== was) sync(); };
  function sync() {
    const vis = onTab && !covered && document.visibilityState !== 'hidden'; was = vis ? JSON.stringify(BBTurn.rect(view)) : '';
    if (vis) br('show', { rect: BBTurn.rect(view), turn: BBTurn.now() }).then(paint); else br('hide', { turn: BBTurn.now() });
  }
  new ResizeObserver(() => onTab && sync()).observe(view);
  window.addEventListener('resize', () => onTab && sync()); window.addEventListener('bb-slide', slid);
  const OVER = 'dialog[open],.floatmenu,.sheet-wrap,.modal:not(.hidden)';
  new MutationObserver(() => { const c = !!document.querySelector(OVER); if (c !== covered) { covered = c; if (onTab) sync(); } })
    .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'open'] });
  // Follow the tab: watch the section's class instead of patching showTab.
  new MutationObserver(() => { const on = $('#tab-browser').classList.contains('on'); if (on !== onTab) { onTab = on; sync(); } })
    .observe($('#tab-browser'), { attributes: true, attributeFilter: ['class'] });

  // ---- paint ----
  const host = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
  const off = (id, on) => $(id).setAttribute('aria-disabled', on); // not `disabled`: that would throw the keyboard off a button just pressed
  function paint(s) {
    if (s && s.tabs) st = s;
    const t = curTab();
    if (document.activeElement !== $('#br-url')) $('#br-url').value = t ? t.url.replace(/^https?:\/\//, '') : '';
    off('#br-back', !st.canBack); off('#br-fwd', !st.canFwd); off('#br-ext', !t); off('#br-shut', !t);
    $('#br-reload').textContent = t?.loading ? 'Stop' : 'Reload'; $('#br-reload').title = t?.loading ? 'Stop loading' : 'Reload (F5)';
    repaint($('#br-list'), st.tabs.map(x => `<button type="button" class="bu-tab" data-btab="${x.id}" aria-current="${x.id === st.active}" title="${esc(x.url)}">${x.loading ? '<span class="bu-state" data-s="run" title="Loading"></span> ' : ''}${esc(x.title || host(x.url))}</button>`).join(''));
    $('#br-msg').textContent = st.tabs.length ? '' : 'No pages open. Pick a favourite or type above.';
    paintStar();
  }
  // The favourites bar (your old quick links moved over). "Add to favourites" adds or removes the page you're on;
  // drag a favourite to reorder it (Ctrl and an arrow key do the same), right-click to rename or remove it.
  const curTab = () => st.tabs.find(x => x.id === st.active);
  function paintStar() { const t = curTab(), on = !!t && (links.quick || []).some(x => x.url === t.url); $('#br-star').textContent = on ? 'In favourites' : 'Add to favourites'; $('#br-star').title = on ? 'Remove from favourites' : ''; off('#br-star', !t); }
  const putName = (c, inp) => { c.draggable = false; c.replaceChildren(inp); };
  function paintQuick() {
    const q = links.quick || [], name = $('#br-quick input');
    repaint($('#br-quick'), q.map((x, i) => `<span draggable="true" data-q="${i}"><button type="button" class="bu-btn3" data-qopen="${i}" title="${esc(x.url)}">${esc(x.name)}</button><button type="button" class="bu-btn3 bw-x" data-qdel="${i}" title="Remove" aria-label="Remove ${esc(x.name)}">×</button></span>`).join('')
      + `<span class="bu-quiet">${q.length ? 'Drag to reorder. Right-click renames.' : "Add to favourites keeps the page you're on here."}</span>`);
    const at = name && !name.isConnected ? q.findIndex((x) => x.url === name.dataset.url) : -1; if (at >= 0) putName($(`#br-quick [data-q="${at}"]`), name); // a name that did not save is still being typed
    paintStar();
  }
  api.onData((topic, v) => {
    if (topic === 'browser') paint(v);
    if (topic === 'browserFocusUrl') { $('#br-url').focus(); $('#br-url').select(); }
    if (topic === 'browserRestored' && v > 0) toast(`Picked up where you left off: ${v} tab${v > 1 ? 's' : ''}.`);
  });

  // ---- controls ----
  const go = (op, arg) => br(op, arg).then(paint).catch(() => { toast("The browser didn't answer. Try again."); return false; });
  for (const [id, op] of [['#br-back', 'back'], ['#br-fwd', 'fwd'], ['#br-home', 'home'], ['#br-ext', 'external']]) $(id).addEventListener('click', (e) => { if (e.currentTarget.getAttribute('aria-disabled') !== 'true') go(op); });
  $('#br-reload').addEventListener('click', () => go(curTab()?.loading ? 'stop' : 'reload'));
  $('#br-form').addEventListener('submit', async (e) => {
    e.preventDefault(); const v = $('#br-url').value.trim(); if (!v) return;
    const url = /^https?:\/\//i.test(v) ? v : /^[^\s]+\.[a-z]{2,}(\/|$)/i.test(v) ? `https://${v}` : WIKI_SEARCH + encodeURIComponent(v);
    $('#br-url').blur();
    if (await go(st.tabs.length ? 'load' : 'open', { url }) === false) $('#br-url').value = v;
  });
  $('#br-url').addEventListener('focus', () => $('#br-url').select());
  $('#br-list').addEventListener('click', (e) => { const t = e.target.closest('[data-btab]'); if (t) go('select', { id: +t.dataset.btab }); });
  $('#br-list').addEventListener('auxclick', (e) => { const t = e.target.closest('[data-btab]'); if (t && e.button === 1) go('close', { id: +t.dataset.btab }); });
  $('#br-new').addEventListener('click', () => go('open', { url: '' }));
  $('#br-shut').addEventListener('click', () => { if (st.active != null && curTab()) go('close', { id: st.active }); });
  // links holds what is saved: a favourite that did not save is not shown, a switch goes back, and whoever asked stops there
  async function saveLinks(patch) { try { await api.invoke('saveConfig', { links: patch }); } catch (e) { toast("That didn't save. Try again."); window.onLinksSettings(); throw e; } links = { ...links, ...patch }; }
  const saveQuick = (quick) => saveLinks({ quick }).then(() => { paintQuick(); return true; }, () => false);
  $('#br-quick').addEventListener('click', (e) => {
    const q = links.quick || [], d = e.target.closest('[data-qdel]'), o = e.target.closest('[data-qopen]');
    if (d) working(d, () => saveQuick(q.filter((_, i) => i !== +d.dataset.qdel))); else if (o) go('open', { url: q[+o.dataset.qopen].url });
  });
  $('#br-star').addEventListener('click', (e) => {
    const t = curTab(), q = links.quick || []; if (!t) { toast('Open a page first, then add it.'); return; }
    working(e.currentTarget, async () => {
      if (q.some(x => x.url === t.url)) { if (await saveQuick(q.filter(x => x.url !== t.url))) toast('Removed from favourites.'); return; }
      const name = (t.title || host(t.url)).replace(/\s*[-–|]\s*(OSRS Wiki|Old School RuneScape Wiki).*$/i, '').slice(0, 28);
      if (await saveQuick([...q, { name, url: t.url }])) toast(`Added ${name} to favourites.`);
    });
  });
  const move = (from, to) => { const q = [...(links.quick || [])]; if (to < 0 || to >= q.length || to === from) return; const [it] = q.splice(from, 1); q.splice(to, 0, it); return saveQuick(q); };
  let qDrag = null;
  $('#br-quick').addEventListener('dragstart', (e) => { const c = e.target.closest('[data-q]'); qDrag = c ? +c.dataset.q : null; });
  $('#br-quick').addEventListener('dragover', (e) => e.preventDefault());
  $('#br-quick').addEventListener('drop', (e) => { e.preventDefault(); const c = e.target.closest('[data-q]'); if (c && qDrag != null) move(qDrag, +c.dataset.q); qDrag = null; });
  $('#br-quick').addEventListener('keydown', async (e) => {
    const o = e.target.closest('[data-qopen]'), by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!o || !by || !e.ctrlKey) return; e.preventDefault();
    const to = +o.dataset.qopen + by; if (await move(+o.dataset.qopen, to)) $(`#br-quick [data-qopen="${to}"]`)?.focus();
  });
  $('#br-quick').addEventListener('contextmenu', async (e) => {
    const c = e.target.closest('[data-q]'); if (!c || c.querySelector('input')) return; e.preventDefault();
    // rename in place: Enter saves, Esc cancels, empty removes it
    const was = (links.quick || [])[+c.dataset.q], inp = document.createElement('input');
    inp.className = 'bu-field'; inp.setAttribute('aria-label', 'Name of this favourite'); inp.value = was.name; inp.dataset.url = was.url; inp.maxLength = 28; inp.title = 'Enter to save, Esc to cancel. Empty removes it.';
    putName(c, inp); inp.focus(); inp.select(); let done = false;
    // a name that did not save stays in its field
    const fin = async (save) => { if (done) return; done = true; const n = inp.value.trim(); if (!save || n === was.name) { typing = null; inp.remove(); paintQuick(); return; }
      const next = (links.quick || []).flatMap((x) => (x.url !== was.url ? [x] : n ? [{ ...x, name: n }] : [])); typing = null; inp.defaultValue = inp.value; if (!await saveLinks({ quick: next }).then(() => true, () => false)) { done = false; return; } inp.remove(); paintQuick(); };
    inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') fin(true); if (ev.key === 'Escape') fin(false); });
    inp.addEventListener('blur', () => fin(true));
  });

  // ---- Settings › General › Where links open ----
  function applyLinks() {
    const on = links.browser !== false;
    $('#nav-browser').classList.toggle('hidden', !on);
    if (!on && onTab) showTab('home');
  }
  window.onLinksSettings = () => {
    $('#ln-browser').checked = links.browser !== false; $('#ln-shift').checked = links.shift !== false; $('#ln-persist').checked = !!links.persist; $('#ln-reopen').checked = links.reopen !== false;
    document.querySelectorAll('[data-ln]').forEach(g => { const v = links[g.dataset.ln] || (g.dataset.ln === 'wiki' ? 'app' : g.dataset.ln === 'colors' ? 'skin' : 'browser'); g.querySelectorAll('button').forEach(b => b.setAttribute('aria-current', b.dataset.v === v)); });
    document.querySelectorAll('.ln-dep').forEach(r => { r.inert = links.browser === false; });
    foldStat('links', links.browser === false || ['wiki', 'osrs', 'other'].every(k => (links[k] || (k === 'wiki' ? 'app' : 'browser')) === 'browser') ? 'My browser' : 'In the app');
  };
  const setLink = (patch) => saveLinks(patch).then(() => { applyLinks(); window.onLinksSettings(); toast('Saved.'); }, () => {});
  $('#ln-browser').addEventListener('change', (e) => setLink({ browser: e.target.checked }));
  $('#ln-shift').addEventListener('change', (e) => setLink({ shift: e.target.checked }));
  $('#ln-persist').addEventListener('change', (e) => setLink({ persist: e.target.checked }));
  $('#ln-reopen').addEventListener('change', (e) => setLink({ reopen: e.target.checked }));
  document.querySelectorAll('[data-ln]').forEach(g => g.addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (b) setLink({ [g.dataset.ln]: b.dataset.v }); }));

  onTab = $('#tab-browser').classList.contains('on'); if (onTab) sync();
  api.invoke('config').then(r => { links = r.config.links || {}; applyLinks(); paintQuick(); window.onLinksSettings(); });
  br('state').then(paint);
})();
