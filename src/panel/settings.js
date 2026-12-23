// Settings extras (approved mock-up v1): Your own pictures on Appearance, and About with backups.
// Loads after panel.js and today.js, and uses their helpers ($, esc, ago, api, toast).
(() => {
  const HELM = '../assets/clan/icons/ironman-helm.png', WELCOME = '../assets/clan/banners/welcome.svg';
  const picStat = () => foldStat('pics', ['#sp-av-reset', '#sp-bn-reset'].some(x => !$(x).classList.contains('hidden')) ? 'Your own' : 'Originals');
  // Today avatar: today.js owns the picker, this card mirrors it.
  window.onAvatar = (r) => {
    const v = $('#sp-av'); if (!v || !r) return;
    v.innerHTML = r.custom && r.kind === 'image' ? `<img src="${r.url}" alt="Your avatar">`
      : r.custom && r.kind === 'video' ? `<video src="${r.url}" autoplay loop muted playsinline></video>`
      : `<img class="helm" src="${HELM}" alt="3D model">`;
    $('#sp-av-which').textContent = r.custom ? (r.kind === 'model' ? 'Showing your own 3D model.' : 'Showing your own picture.') : 'Showing your real look, built from the game files.';
    $('#sp-av-reset').classList.toggle('hidden', !r.custom); picStat();
  };
  api.invoke('avatar').then(window.onAvatar);
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-spic]'); if (t) $('#' + t.dataset.spic)?.click(); });
  // Clan welcome graphic: the banner loader in panel.js calls this after each change.
  const prev = window.onBanners;
  window.onBanners = (b) => {
    prev?.(b);
    if (!$('#sp-bn')) return;
    $('#sp-bn').innerHTML = `<img src="${b.welcome || WELCOME}" alt="Welcome to Your Clan">`;
    $('#sp-bn-which').textContent = b.welcome ? 'Showing your own picture.' : 'Showing the original Welcome to Your Clan strip.';
    $('#sp-bn-reset').classList.toggle('hidden', !b.welcome); picStat();
  };
  if (!$('#sp-bn').innerHTML) window.onBanners({});

  // About and backups
  const when = (t) => { if (!t) return 'Not yet'; const d = new Date(t), today = new Date(); const tm = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return d.toDateString() === today.toDateString() ? `Today, ${tm}` : d.toDateString() === new Date(Date.now() - 864e5).toDateString() ? `Yesterday, ${tm}` : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${tm}`; };
  function backups(b) {
    if (!b) return; $('#bk').dataset.folder = b.folder || ''; foldStat('backups', when(b.last), b.last ? 'ok' : '');
    $('#bk').innerHTML = `<div>Last backup</div><div>${esc(when(b.last))}</div><div>Kept</div><div>${b.count} of the last ${b.keep} days</div><div>Folder</div><div><code>${esc(b.folder || '')}</code></div>`;
  }
  window.onAbout = (a) => {
    if (!a) return; foldStat('about', a.version);
    $('#about').innerHTML = `<div>Version</div><div>${esc(a.version)}</div><div>Electron</div><div>${esc(a.electron)}</div><div>Edition</div><div>${a.owner === false ? 'Clanmate' : 'Owner'} <span class="muted">(Clanmate edition hides the Burrow and Discord settings)</span></div>
      <div>Settings and logs</div><div><code>${esc(a.userData)}</code></div><div>Made for</div><div>Homebase, The Burrow and Your Clan. Life is good here.</div>`;
    $('#about-acts').innerHTML = `<button class="small ghost" data-path="${esc(a.userData)}">Open settings folder</button>`;
    backups(a.backups);
  };
  $('#bk-now').addEventListener('click', async (e) => {
    const b = e.target; b.disabled = true; const r = await api.invoke('backup'); b.disabled = false;
    backups(r); toast(r?.ok ? 'Backed up.' : r?.msg || 'Couldn\'t back up.');
  });
  $('#bk-open').addEventListener('click', () => { const f = $('#bk').dataset.folder; if (f) api.invoke('openPath', f); });
})();
