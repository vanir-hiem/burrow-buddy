/* Glass skin options: the glass effect itself (off = Classic, see BBSkin.drawn), the gradient behind it and Clear (a lighter
   tint). Colours come from burrow-ui, the gradients from glass.css. */
(function () {
  const $ = (id) => document.getElementById(id), html = document.documentElement;
  const old = R.skin, set = (o) => api.invoke('setSkin', o).then(R.skin);
  $('sk-back').innerHTML = Object.entries(BBSkin.BACKS).map(([k, name]) => `<button type="button" data-glass="${k}" title="${name}" aria-label="${name}"></button>`).join('');
  R.skin = (st) => {
    html.dataset.glass = st.glassBack; document.body.classList.toggle('clear', !!st.glassClear); // before old(): the thread's colour is fitted to the page there
    old(st);
    document.body.classList.toggle('glass', html.dataset.buSkin === 'glass');
    const picked = BBSkin.effective(st) === 'glass', fx = st.glassFx !== false;
    $('sk-glass').classList.toggle('hidden', !picked); $('sk-glass-opts').classList.toggle('hidden', !fx);
    $('sk-fx').checked = fx; $('sk-clear').checked = !!st.glassClear;
    for (const b of $('sk-back').children) b.setAttribute('aria-pressed', b.dataset.glass === st.glassBack);
    $('sk-back-name').textContent = BBSkin.BACKS[st.glassBack];
  };
  api.invoke('skin').then(R.skin); // panel.js asked before this wrapper existed
  $('sk-back').addEventListener('click', (e) => { const b = e.target.closest('[data-glass]'); if (b) set({ glassBack: b.dataset.glass }); });
  $('sk-fx').addEventListener('change', (e) => set({ glassFx: e.target.checked }));
  $('sk-clear').addEventListener('change', (e) => set({ glassClear: e.target.checked }));
})();
