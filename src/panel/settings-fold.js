// Settings page (approved mock-up v3): every [data-fold] panel is one line with its state at the right. It opens on a
// click and the app remembers which ones you left open (data-solo = the only one on its tab, always open).
// foldStat() sets the state, foldSaved() flashes "Saved", openFold() and goSetting() jump to a panel, and the search box
// filters the panels of every tab. Loads before panel.js.
(() => {
  const root = document.getElementById('tab-settings'), KEY = 'bb.folds';
  const get = (id) => root.querySelector(`[data-fold="${id}"]`);
  let open; try { open = new Set(JSON.parse(localStorage.getItem(KEY))); } catch { open = new Set(); }

  function toggle(p, on = !p.classList.contains('open')) {
    if (p.dataset.solo != null) return;
    p.classList.toggle('open', on); p.firstElementChild.setAttribute('aria-expanded', on);
    open[on ? 'add' : 'delete'](p.dataset.fold);
    try { localStorage.setItem(KEY, JSON.stringify([...open])); } catch {}
  }
  for (const p of root.querySelectorAll('[data-fold]')) {
    const h = document.createElement('div'), b = document.createElement('div');
    h.className = 'sfh'; b.className = 'sfb'; b.append(...p.childNodes);
    h.innerHTML = '<h3></h3><span class="sfs"></span>'; h.firstChild.textContent = p.dataset.name;
    p.classList.add('card', 'sfold'); p.append(h, b);
    if (p.dataset.solo != null) { p.classList.add('open'); continue; }
    h.tabIndex = 0; h.setAttribute('role', 'button');
    h.addEventListener('click', () => toggle(p));
    h.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(p); } });
    toggle(p, open.has(p.dataset.fold));
  }

  // cls: ok (green dot), bad (red dot) or nothing
  window.foldStat = (id, text, cls = '') => {
    const s = get(id)?.querySelector('.sfs'); if (!s) return;
    s.className = `sfs ${cls}`; s.textContent = text || '';
  };
  window.foldSaved = (el) => {
    const h = el.closest('.sfold')?.firstElementChild; if (!h) return;
    h.querySelector('.sfsaved')?.remove();
    h.lastElementChild.insertAdjacentHTML('beforebegin', '<span class="sfsaved" role="status">Saved ✓</span>');
    const s = h.querySelector('.sfsaved'); setTimeout(() => s.remove(), 2500);
  };
  window.goSetting = (el) => {
    const p = el?.closest('.sfold'); if (!p) return;
    window.showSet(p.closest('.setsec').id.slice(4)); toggle(p, true);
    setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: el === p ? 'start' : 'center' }), 60);
  };
  window.openFold = (id) => window.goSetting(get(id));

  // ---------- search ----------
  const find = document.getElementById('set-find'), res = document.getElementById('set-res');
  const BUDDY = [ // the buddy's own settings live on the Buddy page
    ['Mascot, rest poses, pets, random events, light beam', 'desktop', 'mascot desktop rest sleep lounge pets hang out random events visitor light beam emotes cape size facing pixel smooth look'],
    ['Make and dress your character', 'make', 'character make dress equipment outfit hair colour skin body']];
  const textOf = (p) => `${p.dataset.name} ${p.dataset.about || ''} ${p.dataset.noindex != null ? '' : `${p.lastElementChild.textContent} ${[...p.querySelectorAll('input')].map(i => i.placeholder).join(' ')}`}`;
  let hubAsked = false;
  function search() {
    const words = find.value.trim().toLowerCase().split(/\s+/).filter(Boolean), on = words.join('').length > 1, friend = document.body.classList.contains('friend');
    root.querySelector('.settings').classList.toggle('finding', on);
    if (!on) { res.replaceChildren(); return; }
    if (!hubAsked && !friend && window.onHubSettings) { hubAsked = true; window.onHubSettings().then(search); } // the Hub's panels fill in when first needed
    let n = 0;
    for (const sec of root.querySelectorAll('.setsec')) {
      const tab = sec.dataset.name; let any = 0;
      for (const p of sec.querySelectorAll('.sfold')) {
        const t = `${tab} ${textOf(p)}`.toLowerCase(), hit = words.every(w => t.includes(w)) && !(friend && p.closest('[data-owner]')) && !p.classList.contains('hidden');
        p.classList.toggle('miss', !hit); any += hit;
      }
      sec.classList.toggle('miss', !any); n += any;
    }
    const more = BUDDY.filter(([t, , k]) => words.every(w => `buddy ${t} ${k}`.toLowerCase().includes(w)));
    res.innerHTML = more.map(([t, k]) => `<button class="sres" data-sbuddy="${k}"><b>${t}</b><small>Buddy</small></button>`).join('') || (n ? '' : '<div class="muted small">Nothing matches. Try a shorter word.</div>');
  }
  const clear = () => { if (find.value) { find.value = ''; search(); } };
  window.clearSetFind = clear;
  find.addEventListener('input', search);
  find.addEventListener('keydown', (e) => { if (e.key === 'Escape') clear(); });
  res.addEventListener('click', (e) => { const b = e.target.closest('[data-sbuddy]'); if (b) { clear(); window.showTab('buddy'); window.showBuddySub(b.dataset.sbuddy); } });
})();
