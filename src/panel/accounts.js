// 0.13.0: more than one OSRS account. Settings › OSRS lists them; a switch sits on the account page, Today's Space panel and the tray.
(() => {
  const TN = { regular: 'Main', ironman: 'Ironman', hardcore: 'Hardcore ironman', ultimate: 'Ultimate ironman', group: 'Group ironman' };
  let A = null;
  function paint(v) {
    if (!v?.list) return; A = v;
    repaint($('#acct-list'), v.list.map(a => `<div class="bu-row acct" data-acct="${a.id}">${setUI.mark(a.id === v.active ? true : null)}<div><input class="bu-field" data-af="rsn" value="${esc(a.rsn)}" maxlength="12" aria-label="RSN">
      <select class="bu-field" data-af="type" aria-label="Type">${v.types.map(t => `<option value="${t}" ${t === a.type ? 'selected' : ''}>${TN[t] || t}</option>`).join('')}</select></div>
      <div class="bu-acts">${a.id === v.active ? '<span class="bu-quiet">Playing now</span>' : `<button type="button" class="bu-btn2" data-aswitch="${a.id}">Switch to</button><button type="button" class="bu-btn3" data-aremove="${a.id}">Remove</button>`}</div></div>`).join(''));
    foldStat('accounts', `${v.list.length} account${v.list.length === 1 ? '' : 's'}`, v.list.some(a => a.rsn) ? 'ok' : '');
    $('#acct-now').innerHTML = v.list.map(a => `<option value="${a.id}" ${a.id === v.active ? 'selected' : ''}>${esc(a.rsn || 'No RSN yet')}</option>`).join('');
    $('#acct-auto').checked = v.auto;
    // the switch on the account page and Today (only when there's more than one)
    const opts = v.list.map(a => `<option value="${a.id}" ${a.id === v.active ? 'selected' : ''}>${esc(a.rsn || 'No RSN yet')}</option>`).join('');
    document.querySelectorAll('[data-acctsw]').forEach(sel => { sel.innerHTML = opts; sel.classList.toggle('hidden', v.list.length < 2); });
  }
  const run = async (arg, ok) => { const r = await api.invoke('accounts', arg).catch(() => ({ ok: false, msg: "That didn't save. Try again." })); if (r?.ok === false) { toast(r.msg); if (A && !arg.edit) paint(A); return false; } paint(r?.view || r); if (ok) toast(ok); return true; };
  document.addEventListener('click', async (e) => {
    const s = e.target.closest('[data-aswitch]'); if (s) { working(s, () => run({ switch: s.dataset.aswitch }, 'Switched account.')); return; }
    const r = e.target.closest('[data-aremove]'); if (r) { const a = A?.list.find(x => x.id === r.dataset.aremove); if (a && await sure(`Remove ${a.rsn}? Its character, timers and goals are forgotten.`, 'Remove')) working(r, () => run({ remove: a.id }, 'Removed.')); }
  });
  document.addEventListener('mousedown', (e) => { if (e.target.closest('[data-acctsw]')) e.stopPropagation(); }, true);
  document.addEventListener('click', (e) => { if (e.target.closest('[data-acctsw]')) e.stopPropagation(); }, true);
  document.addEventListener('change', (e) => {
    const sw = e.target.closest('[data-acctsw], #acct-now'); if (sw) { run({ switch: sw.value }, 'Switched account.'); return; }
    if (e.target.id === 'acct-auto') { run({ auto: e.target.checked }); return; }
    const row = e.target.closest('[data-acct]'); if (row) { const f = e.target.dataset.af; run({ edit: { id: row.dataset.acct, [f]: e.target.value } }, 'Saved.'); }
  });
  $('#acct-add').addEventListener('click', (e) => working(e.currentTarget, async () => { const i = $('#acct-rsn'), rsn = i.value.trim(); if (await run({ add: { rsn, type: $('#acct-type').value } }, `${rsn} added. Switch to it any time.`) && i.value.trim() === rsn) i.value = ''; }));
  R.accounts = paint; api.invoke('accounts').then(paint).catch(() => {});
})();
