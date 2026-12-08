// Settings → Connections → Phone (approved phone mock-up v1): turn the phone app on, PIN, pair a phone with a
// QR code, paired phones, and the Caddy lines for buddy.example.duckdns.org. Loads after panel.js.
(() => {
  const box = $('#phone-card'); if (!box) return;
  const svg = (p) => `<svg class="pc-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const PHONE = svg('<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>');
  let v = null, pinOpen = false, tick = null;
  const when = (t) => { if (!t) return 'never'; const d = new Date(t), now = new Date(); const tm = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return d.toDateString() === now.toDateString() ? `today ${tm}` : d.toDateString() === new Date(Date.now() - 864e5).toDateString() ? `yesterday ${tm}` : d.toLocaleDateString([], { month: 'short', day: 'numeric' }); };
  const left = (t) => { const s = Math.max(0, Math.round((t - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  function paint() {
    if (!v) return;
    const p = v.pairing || {}, c = v.caddy || {};
    const state = v.enabled ? (v.running ? '<span class="pill on">on</span>' : '<span class="pill bad">not running</span>') : '<span class="pill">off</span>';
    box.innerHTML = `<div class="ch">${PHONE}<h3>Phone</h3>${state}<small>Burrow Buddy on your iPhone, from anywhere</small><div class="r"><button class="small${v.enabled ? ' ghost' : ''}" data-ph="toggle">${v.enabled ? 'Turn off' : 'Turn on'}</button></div></div>
      ${v.error ? `<p class="warnline">${esc(v.error)}</p>` : ''}
      <div class="pcgrid"><div>
        <div class="pkv"><span>Address</span><b>${esc(v.address)}</b><button class="small ghost" data-copy="${esc(v.address)}">Copy</button></div>
        <div class="pkv"><span>Reached through</span><b>${c.added ? 'Caddy on Homebase (the same way friends reach Jellyfin)' : c.found ? 'Caddy needs 4 new lines' : 'Caddy file not found'}</b>${c.added ? '' : c.found ? '<button class="small" data-ph="caddy">Set up Caddy</button>' : ''}</div>
        ${!c.added ? `<details class="pdet"><summary>What gets added</summary><pre>${esc(c.block || '')}</pre><p class="muted small">Added to the end of ${esc(c.file || 'the Caddyfile')}, with a backup next to it. Caddy reloads gently: Jellyfin and requests keep running. DuckDNS already answers for any name under example.duckdns.org.</p></details>` : ''}
        <div class="pkv"><span>PIN</span><b>${v.pinSet ? 'Set · asked once a day on each phone' : 'Not set yet. Pick one before pairing.'}</b><button class="small ${v.pinSet ? 'ghost' : ''}" data-ph="pinopen">${v.pinSet ? 'Change' : 'Set PIN'}</button></div>
        ${pinOpen ? `<div class="pkv"><span></span><b class="row" style="margin:0"><input id="ph-pin" type="password" inputmode="numeric" maxlength="8" placeholder="4 to 8 numbers" style="max-width:160px"><input id="ph-pin2" type="password" inputmode="numeric" maxlength="8" placeholder="Again" style="max-width:120px"><button class="small" data-ph="pinsave">Save PIN</button></b></div>` : ''}
        <div class="label">Paired phones</div>
        ${v.devices.length ? v.devices.map(d => `<div class="pdev">${PHONE}<div><b>${esc(d.name)}</b><small>paired ${esc(when(d.created))} · last seen ${esc(when(d.lastSeen))}${d.locked ? ' · locked after wrong PINs' : ''}</small></div>${(v.people || []).length ? `<label class="small muted" style="display:flex;gap:6px;align-items:center;margin-left:auto">Belongs to<select data-phperson="${esc(d.id)}" style="flex:none;width:auto">${v.people.map(p => `<option value="${esc(p.id)}" ${p.id === d.person ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>` : ''}<button class="small ghost" data-ph="remove" data-id="${esc(d.id)}">Remove</button></div>`).join('') : '<p class="muted small" style="margin:4px 0">No phones yet.</p>'}
        <div class="label">What a phone can do</div>
        <div class="pperm"><span class="sdot ok"></span>See every page: Today, your account, Buddy, Clan, The Burrow and Activity</div>
        <div class="pperm"><span class="sdot ok"></span>Restart and fix apps, approve or deny requests, post to the clan, Update WOM (each with a confirm sheet), snooze, tick chores, start timers</div>
        <div class="pperm"><span class="sdot bad"></span>Change Settings or keys, edit Notion, rules or ranks, promote, run BOTW/SOTW (PC only)</div>
        <div class="pperm"><span class="sdot idle"></span>Hub: each phone does what its person may, from Settings › Hub › Who can do what. Without "Server details" a phone sees only the Hub tab.</div>
      </div>
      <div class="qrbox">${p.active ? `<div class="qr">${p.qr}</div><b>Scan with the iPhone camera</b><small>Or type <b class="code">${esc(p.typed)}</b> in the app. Works once, runs out in <span id="ph-left">${left(p.exp)}</span>.</small><button class="small ghost" data-ph="cancel">Cancel</button>`
        : `<div class="qr empty">${PHONE}</div><b>Pair a phone</b><small>${!v.enabled ? 'Turn the phone app on first.' : !v.pinSet ? 'Set a PIN first.' : !c.added ? 'Set up Caddy first so the phone can reach Burrow Buddy.' : 'Shows a one-time code to scan.'}</small><button class="small" data-ph="pair" ${v.enabled && v.running && v.pinSet ? '' : 'disabled'}>Pair a phone</button>`}</div></div>`;
    clearInterval(tick);
    if (p.active) tick = setInterval(() => { const el = $('#ph-left'); if (!el || p.exp < Date.now()) { clearInterval(tick); load(); return; } el.textContent = left(p.exp); }, 1000);
  }
  async function load(arg) { v = await api.invoke('phone', arg); if (v?.msg) toast(v.msg); paint(); return v; }
  box.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-ph]'); if (!t) return;
    const op = t.dataset.ph;
    if (op === 'pinopen') { pinOpen = !pinOpen; paint(); $('#ph-pin')?.focus(); return; }
    if (op === 'pinsave') { const a = $('#ph-pin').value, b = $('#ph-pin2').value; if (a !== b) return toast('The two PINs don\'t match.'); t.disabled = true; const r = await load({ op: 'pin', pin: a }); if (r?.ok !== false) pinOpen = false; paint(); return; }
    if (op === 'remove' && !window.confirm('Remove this phone? It has to be paired again to see Burrow Buddy.')) return;
    if (op === 'caddy' && !window.confirm('Add the phone address to Caddy and reload it? A backup of the Caddyfile is kept next to it.')) return;
    t.disabled = true; const old = t.textContent; if (op === 'caddy') t.textContent = 'Setting up…';
    try { await load(op === 'toggle' ? { op: 'enable', on: !v.enabled } : op === 'remove' ? { op: 'remove', id: t.dataset.id } : { op }); }
    finally { t.disabled = false; t.textContent = old; }
  });
  // 0.25.0: which of the Hub's people a phone belongs to (Who can do what, and the Activity log)
  box.addEventListener('change', (e) => { const t = e.target.closest('[data-phperson]'); if (t) load({ op: 'person', id: t.dataset.phperson, person: t.value }); });
  // other pages and the phone itself change the device list (pairing, last seen)
  setInterval(() => { if ($('#tab-settings')?.classList.contains('on') && !pinOpen && !v?.pairing?.active) load(); }, 20e3);
  api.onData((topic) => { if (topic === 'phone') load(); });
  load();
})();
