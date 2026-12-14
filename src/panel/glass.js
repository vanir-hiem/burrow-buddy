/* 0.26.0 Glass skin (Liquid Glass). Turns body.glass on and off with the skin and keeps its options in step: the
   glass effect itself (off = flat, like Classic), Clear, and what the glass reflects: a still of your Space (taken from
   the Space on the page, spaces.js) or your Windows desktop background (read by the app, never leaves the PC).
   The still is kept, so the tray popover and the next start show it straight away. */
(function () {
  const KEYS = { space: 'bb.glassWall', desktop: 'bb.glassDesk' }, popover = new URLSearchParams(location.search).has('popover');
  let st = null, timer = null, deskAt = 0;
  const skinOn = () => document.documentElement.dataset.skin === 'glass' && st && !st.solid && st.glassFx !== false;
  const src = () => (st && st.glassWall === 'desktop' ? 'desktop' : 'space');
  function wall(url) { if (url) document.body.style.setProperty('--lg-wall', `url("${url}")`); else document.body.style.removeProperty('--lg-wall'); }
  function keep(k, url) { try { localStorage.setItem(KEYS[k], url); } catch {} }
  function snap() {
    if (!skinOn() || popover || document.hidden) return;
    if (src() === 'desktop') {
      if (Date.now() - deskAt < 60e3) return; deskAt = Date.now();
      api.invoke('wallpaper').then(r => { if (r && r.ok && skinOn() && src() === 'desktop') { wall(r.url); keep('desktop', r.url); } else if (r && !r.ok) note(r.why); }).catch(() => {});
      return;
    }
    if (!window.BBSpaceSnap) return;
    let url = null; try { url = window.BBSpaceSnap(480, 330); } catch {}
    if (url) { wall(url); keep('space', url); }
  }
  function note(why) {
    const n = document.getElementById('sk-glass-note'); if (!n) return;
    n.textContent = st?.solid ? 'Windows "Transparency effects" is off, so Glass is drawn solid.'
      : st?.glassFx === false ? 'Glass effect is off.' : why || (src() === 'desktop' ? 'Your desktop background shows through the glass.' : 'Your Space shows through the glass.');
  }
  function paint() {
    const g = !!skinOn(); document.body.classList.toggle('glass', g); document.body.classList.toggle('clear', g && !!st.glassClear);
    const box = document.getElementById('sk-glass'); if (box) box.classList.toggle('hidden', document.documentElement.dataset.skin !== 'glass');
    const fx = document.getElementById('sk-fx'); if (fx && st) fx.checked = st.glassFx !== false;
    const cb = document.getElementById('sk-clear'); if (cb && st) cb.checked = !!st.glassClear;
    const sel = document.getElementById('sk-wall'); if (sel && st) sel.value = src();
    const opts = document.getElementById('sk-glass-opts'); if (opts) opts.classList.toggle('hidden', !!(st && st.glassFx === false));
    note();
    clearInterval(timer); timer = null;
    if (g) { try { wall(localStorage.getItem(KEYS[src()])); } catch {} deskAt = 0; setTimeout(snap, 4000); timer = setInterval(snap, src() === 'desktop' ? 10 * 60e3 : 3 * 60e3); }
    else wall(null);
  }
  const old = R.skin; R.skin = (s) => { st = s; old(s); paint(); };
  api.invoke('skin').then(R.skin); // panel.js asked before this wrapper existed
  const set = (o) => api.invoke('setSkin', o).then(R.skin);
  document.getElementById('sk-fx')?.addEventListener('change', (e) => set({ glassFx: e.target.checked }));
  document.getElementById('sk-clear')?.addEventListener('change', (e) => set({ glassClear: e.target.checked }));
  document.getElementById('sk-wall')?.addEventListener('change', (e) => set({ glassWall: e.target.value }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) snap(); });
})();
