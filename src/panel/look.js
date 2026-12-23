/* Movement: burrow-ui draws the wave outline and the magnetic pull; this adds the page changes and the Look card's switches.
   All of it stays still with reduced motion, from Windows or Settings → Appearance. Styles in look.css. */
(function () {
  const $ = (s) => document.querySelector(s), html = document.documentElement, body = document.body;
  const COLOURS = { '#3ef0ff': 'Cyan', '#ff4fd8': 'Pink', '#ffb347': 'Amber', '#7dff6a': 'Lime', '#000000': 'Black' };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => reduce.matches || body.classList.contains('calm');
  let L = { wave: true, ripple: true, magnetic: true, waveColor: '#3ef0ff' }, wasCalm;
  const move = () => BurrowUI.set({ wave: L.wave, ripple: L.ripple, magnetic: L.magnetic, colour: L.waveColor, calm: body.classList.contains('calm') });

  const old = R.skin;
  R.skin = (st) => {
    old(st); L = st;
    html.classList.toggle('ink', st.waveColor === '#000000');
    $('#lk-wave').checked = st.wave; $('#lk-ripple').checked = st.ripple; $('#lk-ripple').disabled = !st.wave; $('#lk-mag').checked = st.magnetic; foldStat('look', st.wave ? 'Outline on' : 'Outline off');
    $('#lk-colors').innerHTML = Object.entries(COLOURS).map(([c, n]) => `<button type="button" role="radio" data-c="${c}" aria-checked="${c === st.waveColor}" aria-label="${n}" title="${n}" style="background:${c}"></button>`).join('');
    move();
  };
  api.invoke('skin').then(R.skin); // glass.js asked before this wrapper existed
  const set = (o) => api.invoke('setSkin', o).then(R.skin);
  BBSidebar.onsave = (sidebar) => api.invoke('saveConfig', { ui: { sidebar } }); // localStorage alone can lose the last moves when Windows shuts down
  api.invoke('config').then((r) => BBSidebar.load(r.config.ui?.sidebar));
  $('#lk-wave').addEventListener('change', e => set({ wave: e.target.checked }));
  $('#lk-ripple').addEventListener('change', e => set({ ripple: e.target.checked }));
  $('#lk-mag').addEventListener('change', e => set({ magnetic: e.target.checked }));
  $('#lk-colors').addEventListener('click', e => { const c = e.target.dataset.c; if (c) set({ waveColor: c }).then(() => $(`#lk-colors [data-c="${c}"]`).focus()); });

  // page changes: the old page fades out while the new one waits, then rises in. The browser is a native view laid on top, so it doesn't move.
  const show = window.showTab;
  window.showTab = (t) => {
    const was = $('main>.tab.on'); show(t);
    if (!was || was === $('main>.tab.on') || calm() || was.id === 'tab-browser') return;
    const r = was.getBoundingClientRect();
    was.classList.add('bb-out'); Object.assign(was.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: Math.min(r.height, innerHeight - r.top) + 'px' });
    setTimeout(() => { was.classList.remove('bb-out'); ['left', 'top', 'width', 'height'].forEach(k => was.style.removeProperty(k)); }, 150);
  };

  const settle = () => { if (wasCalm === calm()) return; wasCalm = calm(); body.classList.toggle('bb-still', wasCalm); move(); };
  settle(); reduce.addEventListener('change', settle);
  new MutationObserver(settle).observe(body, { attributes: true, attributeFilter: ['class'] });
  BurrowUI.start({ parts: '.card,.tile,.chip,button:not(#brand),.nfh', card: '.card,.tile', pull: ':is(aside,main>.tab.on) :is(.card,.tile,.chip,.nfh,nav button,.sidefoot button,.pagehead button)' });
  move();
})();
