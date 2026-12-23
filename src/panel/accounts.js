// 0.13.0: more than one OSRS account. Settings › OSRS lists them; a switch sits on the account page, the Today card and the tray.
(() => {
  const TN = { regular: 'Main', ironman: 'Ironman', hardcore: 'Hardcore ironman', ultimate: 'Ultimate ironman', group: 'Group ironman' };
  let A = null;
  function paint(v) {
    if (!v?.list) return; A = v;
    $('#acct-list').innerHTML = v.list.map(a => `<div class="acct ${a.id === v.active ? 'on' : ''}" data-acct="${a.id}"><input data-af="rsn" value="${esc(a.rsn)}" maxlength="12" aria-label="RSN">
      <select data-af="type">${v.types.map(t => `<option value="${t}" ${t === a.type ? 'selected' : ''}>${TN[t] || t}</option>`).join('')}</select>
      ${a.id === v.active ? '<span class="pill">Playing now</span>' : `<button class="small ghost" data-aswitch="${a.id}">Switch to</button><button class="small ghost" data-aremove="${a.id}">Remove</button>`}</div>`).join('');
    foldStat('accounts', `${v.list.length} account${v.list.length === 1 ? '' : 's'}`, v.list.some(a => a.rsn) ? 'ok' : '');
    $('#acct-now').innerHTML = v.list.map(a => `<option value="${a.id}" ${a.id === v.active ? 'selected' : ''}>${esc(a.rsn || 'No RSN yet')}</option>`).join('');
    $('#acct-auto').checked = v.auto;
    // the switch on the account page and the Today card (only when there's more than one)
    const opts = v.list.map(a => `<option value="${a.id}" ${a.id === v.active ? 'selected' : ''}>${esc(a.rsn || 'No RSN yet')}</option>`).join('');
    const card = $('#q-iron'); if (card && !card.querySelector('[data-acctsw]')) card.insertAdjacentHTML('afterbegin', '<select class="acctsw" data-acctsw aria-label="Account"></select>');
    document.querySelectorAll('[data-acctsw]').forEach(sel => { sel.innerHTML = opts; sel.classList.toggle('hidden', v.list.length < 2); });
  }
  const run = async (arg, ok) => { const r = await api.invoke('accounts', arg); if (r?.ok === false) { toast(r.msg); return; } paint(r?.view || r); if (ok) toast(ok); };
  document.addEventListener('click', (e) => {
    const s = e.target.closest('[data-aswitch]'); if (s) { run({ switch: s.dataset.aswitch }, 'Switched account.'); return; }
    const r = e.target.closest('[data-aremove]'); if (r) { const a = A?.list.find(x => x.id === r.dataset.aremove); if (a && confirm(`Remove ${a.rsn}? Its character, timers and goals are forgotten.`)) run({ remove: a.id }, 'Removed.'); }
  });
  document.addEventListener('mousedown', (e) => { if (e.target.closest('[data-acctsw]')) e.stopPropagation(); }, true);
  document.addEventListener('click', (e) => { if (e.target.closest('[data-acctsw]')) e.stopPropagation(); }, true);
  document.addEventListener('change', (e) => {
    const sw = e.target.closest('[data-acctsw], #acct-now'); if (sw) { run({ switch: sw.value }, 'Switched account.'); return; }
    if (e.target.id === 'acct-auto') { run({ auto: e.target.checked }); return; }
    const row = e.target.closest('[data-acct]'); if (row) { const f = e.target.dataset.af; run({ edit: { id: row.dataset.acct, [f]: e.target.value } }, 'Saved.'); }
  });
  $('#acct-add').addEventListener('click', () => { const rsn = $('#acct-rsn').value.trim(); run({ add: { rsn, type: $('#acct-type').value } }, `${rsn} added. Switch to it any time.`).then(() => { $('#acct-rsn').value = ''; }); });
  R.accounts = paint; api.invoke('accounts').then(paint);
})();
