/* 0.28.0 Glass skin (Liquid Glass). Turns body.glass on and off with the skin, keeps the Clear option in step, and
   puts a still of your Space behind the glass. The still is taken from the Space on the page (spaces.js) every few
   minutes and kept, so the tray popover and the next start show it straight away. */
(function () {
  const KEY = 'bb.glassWall', popover = new URLSearchParams(location.search).has('popover');
  let st = null, timer = null;
  const on = () => document.documentElement.dataset.skin === 'glass' && st && !st.solid;
  function wall(url) { if (url) document.body.style.setProperty('--lg-wall', `url("${url}")`); }
  function snap() {
    if (!on() || popover || document.hidden || !window.BBSpaceSnap) return;
    let url = null; try { url = window.BBSpaceSnap(480, 330); } catch {}
    if (!url) return; wall(url); try { localStorage.setItem(KEY, url); } catch {}
  }
  function paint() {
    const g = on(); document.body.classList.toggle('glass', g); document.body.classList.toggle('clear', g && !!st.glassClear);
    const box = document.getElementById('sk-glass'); if (box) box.classList.toggle('hidden', document.documentElement.dataset.skin !== 'glass');
    const cb = document.getElementById('sk-clear'); if (cb && st) cb.checked = !!st.glassClear;
    const note = document.getElementById('sk-glass-note');
    if (note) note.textContent = st?.solid ? 'Windows "Transparency effects" is off, so Glass is drawn solid.' : 'Your Space shows through the glass.';
    clearInterval(timer); timer = null;
    if (g) { try { wall(localStorage.getItem(KEY)); } catch {} setTimeout(snap, 4000); timer = setInterval(snap, 3 * 60e3); }
  }
  const old = R.skin; R.skin = (s) => { st = s; old(s); paint(); };
  api.invoke('skin').then(R.skin); // panel.js asked before this wrapper existed
  document.getElementById('sk-clear')?.addEventListener('change', (e) => api.invoke('setSkin', { glassClear: e.target.checked }).then(R.skin));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) snap(); });
})();
