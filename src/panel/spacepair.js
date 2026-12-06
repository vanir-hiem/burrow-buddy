// 0.21.1: Today shows your account and your buddy in one card. The switch at the top left of the Space flips between them;
// the star marks which one shows first when the app opens (also in Settings › Spaces). Your account is first unless you change it.
(() => {
  if (new URLSearchParams(location.search).get('popover')) return;
  const pair = document.getElementById('sp-pair'); if (!pair) return;
  const KEY = 'today.spaceFirst';
  const first = () => (localStorage.getItem(KEY) === 'bd' ? 'bd' : 'ig');
  let cur = first();
  const CARD = { ig: () => document.getElementById('q-iron'), bd: () => document.getElementById('nowcard') };
  const helm = '../assets/clan/icons/ironman-helm.png', beaver = '../assets/fe/beaver.png';
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const name = () => (typeof data !== 'undefined' && data.account?.rsn) || 'Your account';
  function html() {
    const f = first(), b = (w, img, label) => `<button type="button" data-spw="${w}" class="${cur === w ? 'on' : ''}" title="${w === 'ig' ? 'Your real account' : 'Your buddy, the character in this app'}"><img class="px" src="${img}" alt="">${esc(label)}${f === w ? '<i class="spf" title="Shows first">★</i>' : ''}</button>`;
    return b('ig', helm, name()) + b('bd', beaver, 'Buddy') + (cur !== f ? `<button type="button" class="sp-mkfirst" data-spfirst title="Show this one first when Burrow Buddy opens">☆ Show first</button>` : '');
  }
  function paint(fit = true) {
    pair.dataset.show = cur;
    for (const w of ['ig', 'bd']) {
      const c = CARD[w](); if (!c) continue;
      c.classList.toggle('sp-off', w !== cur);
      // the switch sits in the band of each card, so it stays put when you flip
      const host = w === 'bd' ? c.querySelector('.sc-band') || c : c;
      let sw = host.querySelector(':scope > .sp-switch');
      if (!sw) { sw = document.createElement('div'); sw.className = 'sp-switch'; sw.setAttribute('role', 'tablist'); sw.setAttribute('aria-label', 'Which Space'); host.append(sw); }
      sw.innerHTML = html();
    }
    const sel = document.getElementById('sp-first'); if (sel) sel.value = first();
    if (fit) window.dispatchEvent(new Event('resize')); // the shown Space sizes itself to the card
  }
  function show(w) { if (w === cur) return; cur = w; paint(); }
  function setFirst(w) { localStorage.setItem(KEY, w); paint(); }
  pair.addEventListener('click', (e) => {
    const b = e.target.closest('[data-spw],[data-spfirst]'); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    if (b.dataset.spfirst != null) setFirst(cur); else show(b.dataset.spw);
  }, true);
  pair.addEventListener('pointerdown', (e) => { if (e.target.closest('.sp-switch')) e.stopPropagation(); }, true);
  document.getElementById('sp-first')?.addEventListener('change', (e) => setFirst(e.target.value));
  // the account name comes in later; redraw the labels when it does
  if (typeof R !== 'undefined') { const oldAcc = R.account; R.account = (v) => { oldAcc?.(v); paint(false); }; }
  paint();
  window.SpacePair = { show, setFirst, get current() { return cur; } };
})();
