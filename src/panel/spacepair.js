// Today shows your account and your buddy in one panel: two tabs, with "Edit Space" beside them. Which one shows first when
// the app opens is picked in Settings, under Today and Clan pages. The pages themselves are drawn by today.js and buddy.js, their Spaces by spaces.js.
(() => {
  if (new URLSearchParams(location.search).get('popover')) return; // the small window shows both, one under the other
  const KEY = 'today.spaceFirst', PAGE = { ig: $('#q-iron'), bd: $('#nowcard') }, SPACE = { ig: 'today-ig', bd: 'now-bd' }, edit = $('#sp-edit'), pick = $('#sp-first');
  const first = () => (localStorage.getItem(KEY) === 'bd' ? 'bd' : 'ig');
  let cur = first();
  const put = (el, k, v) => { if (el.getAttribute(k) !== String(v)) el.setAttribute(k, v); }, hide = (el, v) => { if (el.hidden !== v) el.hidden = v; }; // spaces.js asks every 1.5 s
  function paint() {
    for (const [w, page] of Object.entries(PAGE)) { hide(page, w !== cur); put($(`#sp-who [data-spw=${w}]`), 'aria-current', w === cur); }
    const name = data.account?.rsn || 'Your account', tab = $('#sp-who [data-spw=ig]'); if (tab.textContent !== name) tab.textContent = tab.title = name;
    if (pick) pick.value = first();
    const id = SPACE[cur]; hide(edit, !window.Spaces?.cards.has(id)); put(edit, 'aria-expanded', !!document.getElementById(`sp-ed-${id}`));
  }
  function show(w) { if (w !== cur) { window.Spaces?.close(); cur = w; } paint(); }
  $('#sp-who').addEventListener('click', (e) => { const b = e.target.closest('[data-spw]'); if (b) show(b.dataset.spw); });
  edit.addEventListener('click', () => window.Spaces?.edit(SPACE[cur]));
  pick?.addEventListener('change', () => { localStorage.setItem(KEY, pick.value); cur = pick.value; paint(); });
  const old = R.account; R.account = (v) => { old?.(v); paint(); }; // the name comes in later
  paint(); window.SpacePair = { show, paint };
})();
