/* Movement: burrow-ui draws the thread and the magnetic pull; this adds the page changes and Settings › Appearance › The thread and
   Movement. All of it stays still with reduced motion, from Windows or Settings. Styles in look.css. */
(function () {
  const $ = (s) => document.querySelector(s), body = document.body;
  const NAMES = { '': 'Follow the look', '#ff4fd8': 'Pink', '#ffb347': 'Amber', '#7dff6a': 'Lime', '#c78bff': 'Violet', '#ff7a90': 'Rose' };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduce.matches || body.classList.contains('calm');
  let L = { magnetic: false, colour: '', colours: [''] }, wasStill;
  const move = () => BurrowUI.set({ magnetic: !!L.magnetic, colour: L.colour, calm: body.classList.contains('calm') });

  $('#lookcard').innerHTML = setUI.opt('Colour', '', `<span class="bu-swatches" id="lk-colours" role="group" aria-label="The thread's colour"></span>`, 'div');
  function paint() {
    $('#lk-mag').checked = !!L.magnetic;
    $('#lk-colours').innerHTML = L.colours.map(c => `<button type="button" data-c="${c}" aria-pressed="${c === L.colour}" title="${NAMES[c]}" aria-label="${NAMES[c]}" ${c ? `style="background:${c}"` : ''}></button>`).join('');
    foldStat('look', 'The line that marks where you are'); foldStat('move', still() ? 'No movement' : L.magnetic ? 'Magnetic pull on' : 'Magnetic pull off');
  }

  const old = R.skin;
  R.skin = (st) => { old(st); L = st; move(); paint(); };
  api.invoke('skin').then(R.skin); // glass.js asked before this wrapper existed
  const set = (o) => api.invoke('setSkin', o).then(R.skin);
  BBSidebar.onsave = (sidebar) => api.invoke('saveConfig', { ui: { sidebar } }); // localStorage alone can lose the last moves when Windows shuts down
  api.invoke('config').then((r) => BBSidebar.load(r.config.ui?.sidebar));
  $('#lk-mag').addEventListener('change', e => set({ magnetic: e.target.checked }));
  $('#lk-colours').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) set({ colour: b.dataset.c }).then(() => $(`#lk-colours [data-c="${b.dataset.c}"]`).focus()); });

  // page changes: the old page fades out while the new one waits, then rises in. The browser is a native view laid on top, so it doesn't move.
  const show = window.showTab;
  window.showTab = (t) => {
    const was = $('main>.tab.on'); show(t);
    if (!was || was === $('main>.tab.on') || still() || was.id === 'tab-browser') return;
    const r = was.getBoundingClientRect();
    was.classList.add('bb-out'); Object.assign(was.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: Math.min(r.height, innerHeight - r.top) + 'px' });
    setTimeout(() => { was.classList.remove('bb-out'); ['left', 'top', 'width', 'height'].forEach(k => was.style.removeProperty(k)); }, 150);
  };

  const settle = () => { if (wasStill === still()) return; wasStill = still(); body.classList.toggle('bb-still', wasStill); paint(); move(); };
  settle(); reduce.addEventListener('change', settle);
  new MutationObserver(settle).observe(body, { attributes: true, attributeFilter: ['class'] });
  BurrowUI.start({ card: '.card:not(.mod *),.tile', pull: ':is(aside,main>.tab.on) :is(.card:not(.mod *),.tile,.chip,.nfh,nav button[data-tab],.sidefoot button,.pagehead button)' });
  move();
})();
