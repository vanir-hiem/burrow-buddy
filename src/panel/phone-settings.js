// Settings → Connections → Phone (approved phone mock-up v1): turn the phone app on, PIN, pair a phone with a
// QR code, paired phones, and the Caddy lines for buddy.example.duckdns.org. Loads after panel.js.
(() => {
  const box = $('#phone-card'); if (!box) return;
  let v = null, pinOpen = false, tick = null;
  const when = (t) => { if (!t) return 'never'; const d = new Date(t), now = new Date(); const tm = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return d.toDateString() === now.toDateString() ? `today ${tm}` : d.toDateString() === new Date(Date.now() - 864e5).toDateString() ? `yesterday ${tm}` : d.toLocaleDateString([], { month: 'short', day: 'numeric' }); };
  const left = (t) => { const s = Math.max(0, Math.round((t - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  function paint() {
    if (!v) return;
    const p = v.pairing || {}, c = v.caddy || {};
    foldStat('phone', !v.enabled ? 'Off' : !v.running ? 'Not running' : `On, ${v.devices.length} phone${v.devices.length === 1 ? '' : 's'}`, !v.enabled ? '' : v.running ? 'ok' : 'bad');
    const words = (name, small, end = '') => setUI.opt(name, small, end, 'div'), can = (s, t) => `<div class="bu-row"><span class="bu-state" data-s="${s}"></span><div>${t}</div></div>`;
    repaint(box, `${setUI.opt('Phone app', v.error ? '' : !v.enabled ? 'Off' : v.running ? 'On' : 'Not running', setUI.onoff('data-phon', v.enabled))}
      ${v.error ? `<p>${setUI.mark(false, v.error)}</p>` : ''}
      ${words('Address', v.address, `<button type="button" class="bu-btn3" data-copy="${esc(v.address)}">Copy</button>`)}
      ${words('Reached through', c.added ? 'Caddy on this PC, the same way friends reach Jellyfin' : c.found ? 'Caddy needs 4 new lines' : 'Caddy file not found', !c.added && c.found ? '<button type="button" class="bu-btn2" data-ph="caddy">Set up Caddy</button>' : '')}
      ${!c.added ? `<details id="ph-lines" ${$('#ph-lines')?.open ? 'open' : ''}><summary>What gets added</summary><pre>${esc(c.block || '')}</pre><p class="bu-quiet">Added to the end of ${esc(c.file || 'the Caddyfile')}, with a backup next to it. Caddy reloads gently: Jellyfin and requests keep running. DuckDNS already answers for any name under example.duckdns.org.</p></details>` : ''}
      ${words('PIN', v.pinSet ? 'Set. Each phone asks for it once a day.' : 'Not set yet. Pick one before pairing.', `<button type="button" class="${v.pinSet ? 'bu-btn3' : 'bu-btn2'}" data-ph="pinopen" aria-expanded="${pinOpen}">${v.pinSet ? 'Change' : 'Set a PIN'}</button>`)}
      ${pinOpen ? `<div class="bu-acts"><input class="bu-field" id="ph-pin" type="password" inputmode="numeric" maxlength="8" placeholder="4 to 8 numbers" aria-label="New PIN"><input class="bu-field" id="ph-pin2" type="password" inputmode="numeric" maxlength="8" placeholder="Again" aria-label="New PIN again"><button type="button" class="bu-btn2" data-ph="pinsave">Save PIN</button></div>` : ''}
      <h4>Pair a phone</h4>
      ${p.active ? `<div class="pairing"><div class="qr" data-bu-object>${p.qr}</div><div><b>Scan with the iPhone camera</b><p>Or type <code>${esc(p.typed)}</code> in the app. Works once, runs out in <span id="ph-left">${left(p.exp)}</span>.</p><button type="button" class="bu-btn3" data-ph="cancel">Cancel</button></div></div>`
        : words('A one-time code to scan', !v.enabled ? 'Turn the phone app on first.' : !v.pinSet ? 'Set a PIN first.' : !c.added ? 'Set up Caddy first so the phone can reach Burrow Buddy.' : '', `<button type="button" class="bu-btn2" data-ph="pair" ${v.enabled && v.running && v.pinSet ? '' : 'disabled'}>Pair a phone</button>`)}
      <h4>Paired phones</h4>
      ${v.devices.length ? `<div class="bu-rows">${v.devices.map(d => `<div class="bu-row"><span class="bu-state" data-s="${d.locked ? 'bad' : 'ok'}"></span><div><b>${esc(d.name)}</b><small>Paired ${esc(when(d.created))}, last seen ${esc(when(d.lastSeen))}${d.locked ? ', locked after wrong PINs' : ''}</small></div><div class="bu-acts">${(v.people || []).length ? setUI.list(`data-phperson="${esc(d.id)}" aria-label="Whose phone"`, v.people.map(x => [x.id, x.name]), d.person) : ''}<button type="button" class="bu-btn3" data-ph="remove" data-id="${esc(d.id)}">Remove</button></div></div>`).join('')}</div>` : '<p class="bu-quiet">No phones yet.</p>'}
      <h4>What a phone can do</h4>
      <div class="bu-rows">${can('ok', 'See every page: Today, your account, Buddy, Clan, The Burrow and Activity')}${can('ok', 'Restart and fix apps, approve or deny requests, post to the clan, Update WOM, snooze, tick chores and start timers. Each asks you to confirm.')}
      ${can('bad', 'Change Settings or keys, edit Notion, rules or ranks, promote, run BOTW or SOTW: only on this PC')}</div>`);
    clearInterval(tick);
    if (p.active) tick = setInterval(() => { const el = $('#ph-left'); if (!el || p.exp < Date.now()) { clearInterval(tick); load(); return; } el.textContent = left(p.exp); }, 1000);
  }
  async function load(arg) { v = await api.invoke('phone', arg); if (arg && v?.msg) toast(v.msg); paint(); return v; }
  box.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-ph]'); if (!t) return;
    const op = t.dataset.ph;
    if (op === 'pinopen') { pinOpen = !pinOpen; paint(); $('#ph-pin')?.focus(); return; }
    if (op === 'pinsave') return working(t, async () => { const a = $('#ph-pin'), b = $('#ph-pin2'); if (a.value !== b.value) return toast('The two PINs don\'t match.'); const r = await load({ op: 'pin', pin: a.value }); if (r?.ok !== false) { pinOpen = false; paint(); } });
    if (op === 'remove' && !await sure('Remove this phone? It has to be paired again to see Burrow Buddy.', 'Remove')) return;
    if (op === 'caddy' && !await sure('Add the phone address to Caddy and reload it? A backup of the Caddyfile is kept next to it.', 'Set up Caddy')) return;
    working(t, () => load(op === 'remove' ? { op: 'remove', id: t.dataset.id } : { op }), op === 'caddy' ? 'Setting up…' : '');
  });
  // 0.25.0: which of the Hub's people a phone belongs to (Who can do what, and the Activity log)
  box.addEventListener('change', (e) => { const t = e.target.closest('[data-phperson]'); if (t) load({ op: 'person', id: t.dataset.phperson, person: t.value }); if (e.target.dataset.phon != null) load({ op: 'enable', on: e.target.checked }); });
  // other pages and the phone itself change the device list (pairing, last seen)
  setInterval(() => { if (isLeader() && $('#tab-settings')?.classList.contains('on') && !pinOpen && !v?.pairing?.active) load(); }, 20e3);
  api.onData((topic) => { if (topic === 'phone' && isLeader()) load(); });
  forLeaders(() => load());
})();
