// 0.14.0 More › Browser (approved mock-up v1) and Settings › Links.
// The page itself is a native view that main.js lays over #br-view, so this file keeps that box's
// position in sync and hides the view while a menu, sheet or search box is open on top of it.
(() => {
  const view = $('#br-view'); if (!view) return;
  let st = { tabs: [], active: null }, links = {}, onTab = false, covered = false;
  const WIKI_SEARCH = 'https://oldschool.runescape.wiki/?search=';
  const br = (op, x = {}) => api.invoke('browser', { op, ...x });

  // ---- keep the native view on the box ----
  function rect() { const r = view.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }
  function sync() {
    const vis = onTab && !covered && document.visibilityState !== 'hidden';
    if (vis) br('show', { rect: rect() }).then(paint); else br('hide');
  }
  new ResizeObserver(() => onTab && sync()).observe(view);
  window.addEventListener('resize', () => onTab && sync());
  const OVER = '.modal:not(.hidden),.drawer-wrap:not(.hidden),.sheet-wrap,.pal-wrap,.moremenu';
  new MutationObserver(() => { const c = !!document.querySelector(OVER); if (c !== covered) { covered = c; if (onTab) sync(); } })
    .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  // Follow the tab: watch the section's class instead of patching showTab.
  new MutationObserver(() => { const on = $('#tab-browser').classList.contains('on'); if (on !== onTab) { onTab = on; sync(); } })
    .observe($('#tab-browser'), { attributes: true, attributeFilter: ['class'] });

  // ---- paint ----
  const host = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
  function paint(s) {
    if (s && s.tabs) st = s;
    const t = st.tabs.find(x => x.id === st.active);
    if (document.activeElement !== $('#br-url')) $('#br-url').value = t ? t.url.replace(/^https?:\/\//, '') : '';
    $('#br-back').disabled = !st.canBack; $('#br-fwd').disabled = !st.canFwd; $('#br-ext').disabled = !t;
    $('#br-reload').textContent = t?.loading ? '✕' : '⟳'; $('#br-reload').title = t?.loading ? 'Stop' : 'Reload (F5)';
    $('#br-tabs').innerHTML = st.tabs.map(x => `<div class="btab ${x.id === st.active ? 'on' : ''}" data-btab="${x.id}" title="${esc(x.url)}"><span>${x.loading ? '⏳ ' : ''}${esc(x.title || host(x.url))}</span><b class="x" data-bclose="${x.id}" title="Close (Ctrl+W)">✕</b></div>`).join('')
      + '<div class="btab add" data-bnew title="New tab">＋</div>';
    $('#br-msg').textContent = st.tabs.length ? '' : 'No pages open. Pick a quick link or type above.';
  }
  function paintQuick() {
    const q = links.quick || [];
    $('#br-quick').innerHTML = q.map((x, i) => `<span class="qchip" data-qopen="${i}" title="${esc(x.url)}">${esc(x.name)}<b class="x" data-qdel="${i}" title="Remove">✕</b></span>`).join('')
      + '<span class="qchip" data-qadd title="Add the page you are on">＋ Add</span>';
  }
  api.onData((topic, v) => {
    if (topic === 'browser') paint(v);
    if (topic === 'browserFocusUrl') { $('#br-url').focus(); $('#br-url').select(); }
  });

  // ---- controls ----
  $('#br-back').addEventListener('click', () => br('back').then(paint));
  $('#br-fwd').addEventListener('click', () => br('fwd').then(paint));
  $('#br-reload').addEventListener('click', () => br(st.tabs.find(x => x.id === st.active)?.loading ? 'stop' : 'reload').then(paint));
  $('#br-home').addEventListener('click', () => br('home').then(paint));
  $('#br-ext').addEventListener('click', () => br('external'));
  $('#br-form').addEventListener('submit', (e) => {
    e.preventDefault(); const v = $('#br-url').value.trim(); if (!v) return;
    const url = /^https?:\/\//i.test(v) ? v : /^[^\s]+\.[a-z]{2,}(\/|$)/i.test(v) ? `https://${v}` : WIKI_SEARCH + encodeURIComponent(v);
    $('#br-url').blur();
    br(st.tabs.length ? 'load' : 'open', { url }).then(paint);
  });
  $('#br-url').addEventListener('focus', () => $('#br-url').select());
  $('#br-tabs').addEventListener('click', (e) => {
    const c = e.target.closest('[data-bclose]'); if (c) { br('close', { id: +c.dataset.bclose }).then(paint); return; }
    if (e.target.closest('[data-bnew]')) { br('open', { url: '' }).then(paint); return; }
    const t = e.target.closest('[data-btab]'); if (t) br('select', { id: +t.dataset.btab }).then(paint);
  });
  $('#br-tabs').addEventListener('auxclick', (e) => { const t = e.target.closest('[data-btab]'); if (t && e.button === 1) br('close', { id: +t.dataset.btab }).then(paint); });
  async function saveLinks(patch) { links = { ...links, ...patch }; await api.invoke('saveConfig', { links: patch }); }
  $('#br-quick').addEventListener('click', async (e) => {
    const q = links.quick || [];
    const d = e.target.closest('[data-qdel]'); if (d) { e.stopPropagation(); await saveLinks({ quick: q.filter((_, i) => i !== +d.dataset.qdel) }); paintQuick(); return; }
    if (e.target.closest('[data-qadd]')) {
      const t = st.tabs.find(x => x.id === st.active); if (!t) { toast('Open a page first, then add it.'); return; }
      if (q.some(x => x.url === t.url)) { toast('Already in your quick links.'); return; }
      const name = (t.title || host(t.url)).replace(/\s*[-–|]\s*(OSRS Wiki|Old School RuneScape Wiki).*$/i, '').slice(0, 28);
      await saveLinks({ quick: [...q, { name, url: t.url }] }); paintQuick(); toast(`Added ${name}.`); return;
    }
    const o = e.target.closest('[data-qopen]'); if (o) br('open', { url: q[+o.dataset.qopen].url }).then(paint);
  });

  // ---- Settings › Links ----
  function applyLinks() {
    const on = links.browser !== false;
    $('#nav-browser').classList.toggle('hidden', !on);
    if (!on && onTab) showTab('home');
  }
  window.onLinksSettings = () => {
    $('#ln-browser').checked = links.browser !== false; $('#ln-shift').checked = links.shift !== false; $('#ln-persist').checked = !!links.persist;
    document.querySelectorAll('.lseg').forEach(g => { const v = links[g.dataset.ln] || (g.dataset.ln === 'wiki' ? 'app' : 'browser'); g.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); });
    document.querySelectorAll('.ln-dep').forEach(r => r.classList.toggle('off', links.browser === false));
  };
  const saved = () => { $('#ln-note').textContent = 'Saved ✓'; setTimeout(() => { $('#ln-note').textContent = 'Changes save straight away.'; }, 2500); };
  $('#ln-browser').addEventListener('change', async (e) => { await saveLinks({ browser: e.target.checked }); applyLinks(); window.onLinksSettings(); saved(); });
  $('#ln-shift').addEventListener('change', async (e) => { await saveLinks({ shift: e.target.checked }); saved(); });
  $('#ln-persist').addEventListener('change', async (e) => { await saveLinks({ persist: e.target.checked }); saved(); });
  document.querySelectorAll('.lseg').forEach(g => g.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-v]'); if (!b) return;
    await saveLinks({ [g.dataset.ln]: b.dataset.v }); window.onLinksSettings(); saved();
  }));

  onTab = $('#tab-browser').classList.contains('on'); if (onTab) sync();
  api.invoke('config').then(r => { links = r.config.links || {}; applyLinks(); paintQuick(); window.onLinksSettings(); });
  br('state').then(paint);
})();
