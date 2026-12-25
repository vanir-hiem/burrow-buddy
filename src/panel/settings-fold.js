// Settings page (approved mock-up v3): every [data-fold] panel is one line with its state at the right. It opens on a
// click and the app remembers which ones you left open (data-solo = the only one on its tab, always open).
// foldStat() sets the state, openFold() and goSetting() jump to a panel, setUI writes the rows, and the search box
// filters the panels of every tab. Loads before panel.js.
(() => {
  const root = document.getElementById('tab-settings'), KEY = 'bb.folds';
  const get = (id) => root.querySelector(`[data-fold="${id}"]`);
  let open; try { open = new Set(JSON.parse(localStorage.getItem(KEY))); } catch { open = new Set(); }

  function toggle(p, on) {
    if (p.dataset.solo != null) return; const h = p.firstElementChild;
    BurrowUI.fold(h, on); on = h.getAttribute('aria-expanded') === 'true';
    open[on ? 'add' : 'delete'](p.dataset.fold);
    try { localStorage.setItem(KEY, JSON.stringify([...open])); } catch {}
  }
  for (const p of root.querySelectorAll('[data-fold]')) {
    const solo = p.dataset.solo != null, h = document.createElement(solo ? 'h2' : 'button'), b = document.createElement('div'), body = document.createElement('div');
    b.append(...p.childNodes); body.append(b); h.append(p.dataset.name, document.createElement('small')); p.append(h, body); p.classList.add('sfold');
    if (solo) { p.classList.add('bu-sec'); body.className = 'sfsolo'; continue; }
    p.classList.add('bu-fold'); h.type = 'button'; h.className = 'bu-head'; body.className = 'bu-body';
    h.setAttribute('aria-expanded', open.has(p.dataset.fold)); h.addEventListener('click', () => toggle(p));
  }

  // cls: ok, bad or nothing
  window.foldStat = (id, text, cls = '') => {
    const s = get(id)?.firstElementChild.querySelector('small'); if (!s) return;
    s.className = cls && 'bu-state'; if (cls) s.dataset.s = cls; else delete s.dataset.s; s.textContent = text || '';
  };
  window.goSetting = (el) => {
    const p = el?.closest('.sfold'); if (!p) return;
    window.showSet(p.closest('.setsec').id.slice(4)); toggle(p, true);
    setTimeout(() => el.scrollIntoView({ behavior: document.body.classList.contains('bb-still') ? 'auto' : 'smooth', block: el === p ? 'start' : 'center' }), 60);
  };
  // what every tab writes its settings with. small: a line under the words. A control with its own buttons needs a <div>: tag 'div'
  window.setUI = {
    opt: (words, small, control, tag = 'label') => `<${tag} class="bu-opt"><span>${esc(words)}${small ? `<small>${esc(small)}</small>` : ''}</span>${control}</${tag}>`,
    onoff: (attrs, on) => `<input type="checkbox" role="switch" class="bu-switch" ${attrs}${on ? ' checked' : ''}>`,
    pick: (attrs, name, opts, now) => `<span class="bu-tabs bu-in" role="group" aria-label="${esc(name)}" ${attrs}>${opts.map(([k, t]) => `<button type="button" class="bu-tab" data-v="${esc(k)}" aria-current="${String(k) === String(now)}">${esc(t)}</button>`).join('')}</span>`,
    list: (attrs, opts, now) => `<select class="bu-field" ${attrs}>${opts.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(now) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`,
    fld: (words, control) => `<label class="sbox">${esc(words)}${control}</label>`,
    mark: (ok, words = '') => `<span class="bu-state" data-s="${ok === true ? 'ok' : ok === false ? 'bad' : 'off'}">${esc(words)}</span>`,
  };
  window.openFold = (id) => window.goSetting(get(id));

  // ---------- search ----------
  const find = document.getElementById('set-find'), res = document.getElementById('set-res');
  const BUDDY = [ // the buddy's own settings live on the Buddy page
    ['Mascot, rest poses, pets, random events, light beam', 'desktop', 'mascot desktop rest sleep lounge pets hang out random events visitor light beam emotes cape size facing pixel smooth look'],
    ['Make and dress your character', 'make', 'character make dress equipment outfit hair colour skin body']];
  const textOf = (p) => `${p.dataset.name} ${p.dataset.about || ''} ${p.dataset.noindex != null ? '' : `${p.lastElementChild.textContent} ${[...p.querySelectorAll('input')].map(i => i.placeholder).join(' ')}`}`;
  function search() {
    const words = find.value.trim().toLowerCase().split(/\s+/).filter(Boolean), on = words.join('').length > 1, friend = document.body.classList.contains('friend');
    root.querySelector('.settings').classList.toggle('finding', on);
    if (!on) { res.replaceChildren(); return; }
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
    res.innerHTML = more.map(([t, k]) => `<button type="button" class="bu-btn3" data-sbuddy="${k}">${t}<small>Buddy</small></button>`).join('') || (n ? '' : '<p class="bu-quiet">Nothing matches. Try a shorter word.</p>');
  }
  const clear = () => { if (find.value) { find.value = ''; search(); } };
  window.clearSetFind = clear;
  find.addEventListener('input', search);
  find.addEventListener('keydown', (e) => { if (e.key === 'Escape') clear(); });
  res.addEventListener('click', (e) => { const b = e.target.closest('[data-sbuddy]'); if (b) { clear(); window.showTab('buddy'); window.showBuddySub(b.dataset.sbuddy); } });
})();
