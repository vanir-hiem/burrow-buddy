/* Glass skin options: the glass effect itself (off = Classic, see BBSkin.drawn) and Clear (a lighter tint). Colours come from
   burrow-ui. On Windows 11 the window is acrylic (main.js), so the desktop shows through; when it can't (Windows 10, or
   "Transparency effects" off) burrow-ui draws its own backdrop behind the glass. */
(function () {
  const $ = (id) => document.getElementById(id), html = document.documentElement;
  const old = R.skin;
  R.skin = (st) => {
    old(st);
    html.toggleAttribute('data-bu-see-through', !st.solid);
    document.body.classList.toggle('glass', html.dataset.buSkin === 'glass'); document.body.classList.toggle('clear', !!st.glassClear);
    const picked = BBSkin.effective(st) === 'glass', fx = st.glassFx !== false;
    $('sk-glass')?.classList.toggle('hidden', !picked); $('sk-glass-opts')?.classList.toggle('hidden', !fx);
    if ($('sk-fx')) $('sk-fx').checked = fx;
    if ($('sk-clear')) $('sk-clear').checked = !!st.glassClear;
    if ($('sk-glass-note')) $('sk-glass-note').textContent = !fx ? 'Glass effect is off.' : st.solid ? 'Windows can\'t show through here (Windows 10, or "Transparency effects" is off), so Glass has its own backdrop.' : 'Your desktop shows through, frosted.';
  };
  api.invoke('skin').then(R.skin); // panel.js asked before this wrapper existed
  const set = (o) => api.invoke('setSkin', o).then(R.skin);
  $('sk-fx')?.addEventListener('change', (e) => set({ glassFx: e.target.checked }));
  $('sk-clear')?.addEventListener('change', (e) => set({ glassClear: e.target.checked }));
})();
