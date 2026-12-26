// Burrow Buddy on your phone (approved phone mock-up v1). Talks only to Burrow Buddy on Homebase through /api.
// Same pages, words and look as the desktop app: Today, your account, Buddy, Clan, The Burrow, plus Activity.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n) => (n == null ? '?' : Math.round(n).toLocaleString('en-US'));
  const short = (n) => (n == null ? '?' : n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}m` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(Math.round(n)));
  const plus = (n, d = 0) => (n == null ? '?' : `+${(+n).toFixed(d)}`);
  const pct = (a, b) => (b ? Math.max(0, Math.min(100, (100 * a) / b)) : 0);
  const ago = (t) => { if (!t) return 'never'; const m = Math.round((Date.now() - t) / 60e3); if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`; };
  const agoS = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 60e3)); return m < 60 ? `${Math.max(1, m)}m` : m < 2880 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`; };
  const until = (t) => { const m = Math.round((t - Date.now()) / 60e3); if (m < 60) return `in ${Math.max(1, m)} min`; const h = Math.round(m / 60); return h < 48 ? `in ${h} h` : `in ${Math.round(h / 24)} days`; };
  const when = (t) => new Date(t).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  const hm = (ms) => { const mm = Math.max(0, Math.round(ms / 60e3)); return mm >= 60 ? `${Math.floor(mm / 60)}h ${mm % 60}m` : `${mm}m`; };
  const A = '/assets/';
  const img = (f, cls = 'px', alt = '') => `<img class="${cls}" src="${A}${f}" alt="${esc(alt)}">`;
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

  // feather line icons (same set as the desktop app)
  const F = {
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    burrow: '<rect x="2" y="2" width="20" height="20" rx="2.2"/><path d="M7 2v20M17 2v20M2 12h20M2 7h5M2 17h5M17 17h5M17 7h5"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    chev: '<polyline points="9 18 15 12 9 6"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
    wifioff: '<line x1="1" y1="1" x2="23" y2="23"/><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/><path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/><path d="M10.71 5.05A16 16 0 0 1 22.58 9"/><path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/>',
    tv: '<rect x="2" y="7" width="20" height="15" rx="2"/><polyline points="17 2 12 7 7 2"/>',
    radio: '<circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/>',
    drive: '<line x1="22" y1="12" x2="2" y2="12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" y1="16" x2="6.01" y2="16"/>',
    globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    phone: '<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    film: '<rect x="2" y="2" width="20" height="20" rx="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    ok: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    rotate: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>'
  };
  const ic = (k, cls = 'fi') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${F[k]}</svg>`;
  const JF = '<svg class="jf" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .002C8.826.002-1.398 18.537.16 21.666c1.56 3.129 22.14 3.094 23.682 0C25.384 18.573 15.177 0 12 0zm7.76 18.949c-1.008 2.028-14.493 2.05-15.514 0C3.224 16.9 9.92 4.755 12.003 4.755c2.081 0 8.77 12.166 7.759 14.196zM12 9.198c-1.054 0-4.446 6.15-3.93 7.189.518 1.04 7.348 1.027 7.86 0 .511-1.027-2.874-7.19-3.93-7.19z"/></svg>';

  // ---------- talking to Burrow Buddy ----------
  async function api(path, body) {
    const opt = body === undefined ? { credentials: 'same-origin', cache: 'no-store' } : { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-Burrow': '1' }, body: JSON.stringify(body) };
    const r = await fetch(path, opt);
    let j = null; try { j = await r.json(); } catch {}
    if (r.status === 401 && j?.needPin) { gate('pin'); throw new Error('pin'); }
    if (r.status === 401) { gate('pair'); throw new Error('pair'); }
    if (r.status === 429) throw new Error(j?.msg || 'Slow down a little.');
    if (!r.ok && !j) throw new Error(`Burrow Buddy said ${r.status}`);
    return j || {};
  }
  let toastT = null;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3200); }
  async function act(op, args = {}, quiet) {
    try { const r = await api('/api/do', { op, ...args }); if (r.state) { S = r.state; offline = false; render(); } if (!quiet || !r.ok) toast(r.msg || (r.ok ? 'Done.' : 'That didn\'t work.')); return r; }
    catch (e) { if (e.message !== 'pin' && e.message !== 'pair') toast(e.message === 'Failed to fetch' ? 'Can\'t reach Burrow Buddy right now.' : e.message); return { ok: false }; }
  }

  // ---------- state ----------
  let S = null, offline = false, view = store.get('bb.view', { tab: 'today' }), actFilter = 'all', pollT = null;
  const subs = store.get('bb.subs', { burrow: 'health', clan: 'overview', fe: 'overview' });
  const standalone = () => window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);

  // ---------- gate screens: pairing, PIN, locked ----------
  let pairCode = null;
  function gate(kind, extra = {}) {
    clearInterval(pollT); $('#screen').hidden = true; $('#tabbar').hidden = true; closeSheet();
    const g = $('#gate'), head = `<img class="bid" src="/head.png" alt=""><h1>Burrow Buddy</h1><div class="sum">Life is good here.</div>`;
    if (kind === 'pair') {
      g.innerHTML = `${head}<div class="card"><div class="ch">${ic('lock', 'hico2')}<h3>Pair this phone</h3></div>
        <p class="muted">On your PC, open <b>Settings → Connections → Phone</b> and press <b>Pair a phone</b>. Scan the code with your camera. It works once and runs out in 5 minutes.</p>
        <div class="steps"><div class="${pairCode ? '' : 'on'}"><i>1</i>Scan the code on your PC</div><div class="${pairCode ? 'on' : ''}"><i>2</i>Type the PIN you picked</div><div><i>3</i>Share → Add to Home Screen</div></div>
        ${pairCode ? '' : `<label for="g-code">Or type the code from your PC</label><input id="g-code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD-EFGH">`}
        <label for="g-pin">PIN</label><input id="g-pin" class="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="••••">
        <label for="g-name">Name this phone</label><input id="g-name" maxlength="40" value="${esc(store.get('bb.name', isIOS ? 'My iPhone' : 'My phone'))}">
        <button class="big" id="g-go">Pair</button><div class="err" id="g-err"></div></div>
        <p class="foot2">Burrow Buddy only answers phones you paired. Keys and passwords never leave your PC.</p>`;
      $('#g-go').onclick = async () => {
        const code = pairCode || ($('#g-code').value || '').trim(), pin = $('#g-pin').value.trim(), name = $('#g-name').value.trim();
        if (!code) return ($('#g-err').textContent = 'Scan the code on your PC, or type it here.');
        if (!/^\d{4,8}$/.test(pin)) return ($('#g-err').textContent = 'The PIN is 4 to 8 numbers.');
        $('#g-go').disabled = true; store.set('bb.name', name);
        try {
          const r = await api('/api/pair', { code, pin, name });
          if (!r.ok) { $('#g-err').textContent = r.msg || 'That didn\'t work.'; $('#g-go').disabled = false; return; }
          pairCode = null;
          // The Home Screen app keeps its own cookies on iPhone, so the link it starts from carries a one-time handoff.
          if (r.h) history.replaceState(null, '', `/?h=${r.h}`);
          if (!standalone()) return gate('install', { name: r.name });
          boot();
        } catch (e) { $('#g-err').textContent = e.message === 'Failed to fetch' ? 'Can\'t reach Burrow Buddy. Is Homebase on?' : e.message; $('#g-go').disabled = false; }
      };
      $(pairCode ? '#g-pin' : '#g-code').focus?.();
    } else if (kind === 'install') {
      g.innerHTML = `${head}<div class="card"><div class="ch">${ic('ok', 'hico2')}<h3>Paired: ${esc(extra.name || 'this phone')}</h3></div>
        <div class="steps"><div><i>${ic('check')}</i>Scanned the code</div><div><i>${ic('check')}</i>PIN checked</div><div class="on"><i>3</i><span>Now press <b>Share</b> below, then <b>Add to Home Screen</b></span></div></div>
        <p class="muted" style="margin-top:10px">Open Burrow Buddy from the new icon from now on. It opens like an app and stays signed in. The link works once, within the hour.</p>
        <button class="big g" id="g-here">Use it here in Safari instead</button></div>`;
      $('#g-here').onclick = () => boot();
    } else if (kind === 'pin') {
      g.innerHTML = `${head}<div class="card"><div class="ch">${ic('lock', 'hico2')}<h3>Your PIN</h3></div><p class="muted">Burrow Buddy asks once a day on this phone.</p>
        <input id="g-pin" class="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="••••"><button class="big" id="g-go">Unlock</button><div class="err" id="g-err"></div></div>
        <p class="foot2">Forgot it? Set a new PIN on your PC in Settings → Connections → Phone.</p>`;
      const go = async () => {
        const pin = $('#g-pin').value.trim(); if (!pin) return;
        $('#g-go').disabled = true;
        try { const r = await api('/api/pin', { pin }); if (r.ok) return boot(); $('#g-err').textContent = r.msg; $('#g-pin').value = ''; if (r.locked) return gate('locked', { until: r.locked }); }
        catch (e) { $('#g-err').textContent = e.message === 'Failed to fetch' ? 'Can\'t reach Burrow Buddy. Is Homebase on?' : e.message; }
        $('#g-go').disabled = false;
      };
      $('#g-go').onclick = go; $('#g-pin').onkeydown = (e) => { if (e.key === 'Enter') go(); }; $('#g-pin').focus();
    } else if (kind === 'locked') {
      g.innerHTML = `${head}<div class="card"><div class="ch">${ic('lock', 'hico2')}<h3>Locked for a bit</h3></div><p class="muted">5 wrong PINs in a row. Try again ${until(extra.until || Date.now() + 9e5)}.</p><button class="big g" id="g-go">Try again</button></div>`;
      $('#g-go').onclick = () => boot();
    } else if (kind === 'down') {
      g.innerHTML = `${head}<div class="card"><div class="ch">${ic('wifioff', 'hico2')}<h3>Can't reach Burrow Buddy</h3></div><p class="muted">Homebase might be off or asleep, or Burrow Buddy isn't running. Phone alerts from ntfy still come through.</p><button class="big g" id="g-go">Try again</button></div>`;
      $('#g-go').onclick = () => boot();
    }
  }

  // ---------- boot ----------
  async function boot() {
    const hash = location.hash.match(/pair=([\w-]+)/); if (hash) { pairCode = hash[1]; history.replaceState(null, '', location.pathname + location.search); }
    const h = new URLSearchParams(location.search).get('h');
    let me;
    try { me = await api('/api/me'); } catch (e) { if (e.message === 'pin' || e.message === 'pair') return; return gate('down'); }
    if (!me.paired && h && standalone()) {
      try { const r = await api('/api/handoff', { h }); history.replaceState(null, '', '/'); if (r.ok) return boot(); } catch {}
    }
    if (me.paired && h && standalone()) history.replaceState(null, '', '/');
    if (pairCode || !me.paired) return gate('pair');
    if (me.locked) return gate('locked', { until: me.locked });
    if (me.needPin) return gate('pin');
    $('#gate').innerHTML = ''; $('#screen').hidden = false; $('#tabbar').hidden = false;
    await load(); clearInterval(pollT); pollT = setInterval(() => { if (!document.hidden) load(); }, 15000);
  }
  async function load() {
    try { const r = await api('/api/state'); S = r; offline = false; }
    catch (e) { if (e.message === 'pin' || e.message === 'pair') return; offline = true; if (!S) return gate('down'); }
    render();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S) load(); });

  // ---------- shared bits ----------
  const needsN = () => (S?.needs?.items || []).length;
  const CLAN_KEYS = /^(rank|rules|promo):/;
  function header(eyebrow, title, summary, { button = ['Check now', 'check'], back } = {}) {
    const last = Math.max(0, ...(S.burrow?.services || []).map(s => s.checkedAt || 0)) || S.at;
    return `<div class="ph-head"><div class="ph-top">${back ? `<a class="back" data-go="${back[1]}">‹ ${esc(back[0])}</a>` : `<div class="eyebrow">${eyebrow}</div>`}${back ? '' : `<a class="bell" data-go="activity" aria-label="Activity">${ic('bell')}${(S.activity || []).some(a => a.t > store.get('bb.seen', 0)) ? '<i></i>' : ''}</a>`}</div>
      <h1>${esc(title)}</h1><div class="sum">${summary}</div>
      ${button ? `<div class="chk"><span>Checked ${esc(ago(last))}</span><button class="g sm" data-op="${button[1]}">${esc(button[0])}</button></div>` : ''}</div>${offline ? `<div class="offline">${ic('wifioff')}Can't reach Burrow Buddy right now. Showing what it last said.</div>` : ''}`;
  }
  const needSummary = (n) => (n ? `<b>${n} thing${n > 1 ? 's' : ''} need${n > 1 ? '' : 's'} you.</b>${S.health.total && S.health.known === S.health.total ? ' Everything else is fine.' : ''}` : esc(S.needs.say) || 'Nothing needs you. Rare. Enjoy it.');
  const NEED_ICON = { down: ic('alert', 'ni bad'), problem: ic('alert', 'ni'), rank: img('today/need-rank.png'), rules: img('clan/icons/flag.png'), request: ic('film', 'ni acc'), promo: img('today/need-rank.png'), week: img('today/ev-botw.png') };
  function needIcon(i) { if (i.kind === 'timers') return img(i.icon ? `clan/${i.icon}` : 'today/need-herb.png'); return NEED_ICON[i.kind] || ic('alert', 'ni'); }
  function needBtn(a, i) {
    const cls = `sm${a.ghost ? ' g' : ''}`;
    if (a.kind === 'pc') return `<button class="sm g" disabled>${ic('monitor')} On your PC</button>`;
    return `<button class="${cls}" data-need="${esc(i.key)}" data-a="${esc(JSON.stringify(a))}">${esc(a.label)}</button>`;
  }
  function needRow(i) {
    const sn = i.snooze ? `<button class="sm g" data-snooze="${esc(i.key)}|${i.snooze}">${i.snooze >= 1440 ? 'Tomorrow' : i.snooze >= 60 ? 'Snooze 1 h' : 'Snooze 30 min'}</button>` : '';
    return `<div class="need s${i.sev}"><div class="ic">${needIcon(i)}</div><div class="nt"><b>${esc(i.title)}</b><div class="s">${esc(i.sub)}${i.since ? ` · since ${esc(ago(i.since))}` : ''}</div><div class="acts">${sn}${(i.actions || []).map(a => needBtn(a, i)).join('')}</div></div></div>`;
  }
  function needsCard(items, title = 'Needs you', empty = 'All clear. Burrow Buddy is going back to napping.') {
    return `<section class="card"><div class="ch"><h3>${esc(title)}</h3>${S.needs.snoozed && title === 'Needs you' ? `<small class="r">${S.needs.snoozed} snoozed</small>` : ''}</div>${items.length ? items.map(needRow).join('') : `<div class="allclear">${esc(empty)}</div>`}</section>`;
  }

  // ---------- Today ----------
  function feStrip() {
    const f = S.fe; if (!f?.ready) return f?.rsn ? `<section class="card"><div class="fe-n rs">${img('today/fe-helm.png')}<b>${esc(f.rsn)}</b></div><p class="muted" style="margin:6px 0 0">${esc(f.note || 'Loading your account…')}</p></section>` : '';
    const w = f.week;
    return `<section class="card rs" data-go="fe"><div class="fe-n">${img('today/fe-badge.png')}<b>${esc(f.rsn)}</b><span>${esc(TYPEN[f.type] || f.type || '')} · Combat ${f.combat ?? '?'}</span></div>
      <div class="stats4"><div><b>${num(f.total)}</b><span>total</span></div><div><b>${num(f.ehp)}</b><span>EHP</span></div><div><b>${num(f.ehb)}</b><span>EHB</span></div><div><b>${f.ttm == null ? '?' : num(f.ttm) + 'h'}</b><span>to max</span></div></div>
      ${w ? `<div class="wk"><span>This week</span><b class="gn">+${short(w.xp)} xp</b><b>+${w.levels} levels</b><b>+${w.clogs ?? 0} clog</b></div>` : '<div class="wk"><span>No gains yet this week.</span></div>'}</section>`;
  }
  function eventsRows(d, limit = 4) {
    const now = Date.now();
    const comps = (d.comps || []).map(c => `<div class="row">${img(c.kind === 'SOTW' ? 'today/ev-sotw.png' : 'today/ev-botw.png', 'px ri')}<div class="tx"><b>${c.live ? '<span class="bu-state" data-s="run">LIVE</span> ' : ''}${esc(c.kind)}: ${esc(c.title)}</b>${c.leader ? `<small>${esc(c.leader.name)} leads, ${num(c.leader.gained)}</small>` : ''}${c.live && c.end > c.start ? `<div class="evbar"><i style="width:${pct(now - c.start, c.end - c.start).toFixed(0)}%"></i></div>` : ''}</div><span class="w">${c.live ? `ends ${until(c.end)}` : `starts ${until(c.start)}`}</span></div>`);
    const evs = (d.events || []).map(e => `<div class="row">${img('today/ev-bingo.png', 'px ri')}<div class="tx"><b>${e.live ? '<span class="bu-state" data-s="run">LIVE</span> ' : ''}${esc(e.name)}</b>${e.interested ? `<small>${e.interested} interested</small>` : ''}</div><span class="w">${e.live ? `ends ${until(e.end)}` : when(e.start)}</span></div>`);
    const all = [...comps, ...evs].slice(0, limit);
    return all.join('') || `<div class="empty">${d.noComps || 'No events scheduled. BOTW and SOTW next?'}</div>`;
  }
  const dcState = (d) => `<span class="bu-state" data-s="${d.state === 'Connected' ? 'ok' : d.connected ? 'warn' : 'off'}">${d.state}</span>`;
  function discordCard() {
    const d = S.discord;
    if (!d.connected && d.note) return `<section class="card"><div class="ch">${img('today/dc-logo.png', 'hico px')}<h3>Discord</h3>${dcState(d)}</div><div class="empty">${esc(d.note)}</div></section>`;
    return `<section class="card" data-go="clan"><div class="ch">${img('today/dc-logo.png', 'hico px')}<h3>Discord</h3>${dcState(d)}${ic('chev', 'chev')}</div>
      <div class="stat3 rs"><div><b>${d.online ?? '?'}</b><span>online</span></div><div><b>${d.members ?? '?'}</b><span>members</span></div><div><b>${d.joins === '?' ? '' : '+'}${d.joins}</b><span>this week</span></div></div>
      <div class="label">Events</div>${eventsRows(d, 3)}
      ${d.achievements.length ? `<div class="label">Latest from the clan</div>${d.achievements.slice(0, 2).map(a => `<div class="row">${img('today/lt-1.png', 'px ri')}<div class="tx"><b>${esc(a.who)} ${esc(a.name)}</b></div><span class="w">${agoS(a.at)}</span></div>`).join('')}` : ''}</section>`;
  }
  function reqRows(list, posters) {
    return list.map(r => `<div class="row">${posters && r.poster ? `<img class="pst" src="${esc(r.poster)}" alt="">` : `<span class="pst">${esc((r.title || '?')[0])}</span>`}<div class="tx"><b>${esc(r.title)}${r.year ? ` <span class="muted">${esc(r.year)}</span>` : ''}</b><small>${r.type === 'tv' ? `series${r.seasons?.length ? ` · S${r.seasons.join(', S')}` : ''}` : 'movie'} · ${esc(r.who || 'someone')}</small></div>
      <span class="acts"><button class="sm" data-req="approve|${esc(r.id)}">Approve</button><button class="sm g" data-req="decline|${esc(r.id)}">Deny</button></span></div>`).join('');
  }
  function watchRows(list, known) {
    return list.map(p => `<div class="row">${ic('tv', 'li')}<div class="tx"><b>${esc(p.user)}</b><small>${esc(p.title)}${p.client ? ` · ${esc(p.client)}` : ''}${p.paused ? ' · paused' : ''}${p.transcoding ? ' · transcoding' : ''}</small>${p.pct != null ? `<div class="evbar"><i style="width:${p.pct}%;background:var(--bu-accent)"></i></div>` : ''}</div></div>`).join('') || `<div class="empty">${known ? 'Nobody is watching right now.' : 'Not known yet.'}</div>`;
  }
  function liveLine(j) {
    const l = j.live; if (!l) return '';
    return `<div class="row">${ic('radio', 'li')}<div class="tx"><b>Live TV · ${esc(l.name)}</b></div>${l.state === 'up' ? '<span class="bu-state" data-s="ok">on air</span>' : l.state === 'down' ? `<span class="acts"><span class="bu-state" data-s="bad">off air</span>${l.id ? `<button class="sm" data-restart="${esc(l.id)}" data-label="Fix the channel">Fix the channel</button>` : ''}</span>` : '<span class="bu-state">checking</span>'}</div>`;
  }
  // a list that was not read is not known, never empty
  const noRequests = (j) => `<div class="empty">${j.known?.requests ? 'No requests waiting.' : 'Not known yet.'}</div>`;
  const streams = (j) => (j.known?.watching ? `<span class="bu-state" data-s="${j.watching.length ? 'ok' : 'off'}">${j.watching.length} of 2 streams</span>` : '<span class="bu-state" data-s="off">not known yet</span>');
  function jellyfinCard() {
    const j = S.jellyfin;
    return `<section class="card" data-go="burrow:jellyfin"><div class="ch">${JF}<h3>Jellyfin</h3>${streams(j)}${ic('chev', 'chev')}</div>
      <div class="label">Watching now</div>${watchRows(j.watching.slice(0, 3), j.known?.watching)}
      <div class="label">Requests ${j.requests.length ? `<b>${j.requests.length} waiting</b>` : ''}</div>${reqRows(j.requests.slice(0, 3)) || noRequests(j)}
      ${liveLine(j)}
      ${j.recent.length ? `<div class="label">New on The Burrow</div>${j.recent.slice(0, 3).map(r => `<div class="row">${ic(r.movie ? 'film' : 'tv', 'li')}<div class="tx"><b>${esc(r.title)}</b><small>${esc(r.sub)}</small></div><span class="w">${agoS(r.at)}</span></div>`).join('')}` : ''}</section>`;
  }
  function timerRows() {
    const t = S.iron?.timers || [];
    return t.map(x => {
      const left = x.endAt ? x.endAt - Date.now() : null, ready = left != null && left <= 0;
      return `<div class="row tm">${img(`clan/${x.icon || 'skills/farming.png'}`, 'px ri')}<div class="tx"><b>${esc(x.name)}${x.variant ? ` <span class="muted">${esc(x.variant)}</span>` : ''}</b><small>${ready ? 'Ready · go go go' : x.endAt ? `${new Date(x.endAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${x.source ? ` · ${esc(x.source)}` : ''}` : `${hm(x.mins * 60e3)} to grow`}</small></div>
        <span class="st rs">${ready ? '<span class="gr">Ready</span>' : x.endAt ? `<span class="o">${hm(left)}</span>` : ''}</span>
        <span class="acts">${x.endAt ? `<button class="sm g" data-timer="${esc(x.id)}" data-stop="1">Clear</button>` : ''}<button class="sm${x.endAt && !ready ? ' g' : ''}" data-timer="${esc(x.id)}">${x.endAt ? (ready ? 'Replant' : 'Restart') : 'Start'}</button></span></div>`;
    }).join('') || '<div class="empty">No farm timers yet. Add them on your PC.</div>';
  }
  function choreRows(kind) {
    return (S.iron?.[kind] || []).map(c => `<div class="chore ${c.done ? 'done' : ''}" data-chore="${kind}|${esc(c.id)}|${c.done ? 0 : 1}" role="checkbox" aria-checked="${c.done}"><i>${c.done ? ic('check') : ''}</i><span><span class="nm">${esc(c.name)}</span>${c.why ? `<small>${esc(c.why)}</small>` : ''}</span></div>`).join('') || '<div class="empty">Nothing here. Add some on your PC.</div>';
  }
  const choreCount = (kind) => { const l = S.iron?.[kind] || []; return `${l.filter(c => c.done).length}/${l.length}`; };
  function today() {
    const d = new Date(), h = d.getHours();
    const hello = h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    return header(esc(d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })), hello, needSummary(needsN()))
      + needsCard(S.needs.items, 'Needs you', S.needs.known ? undefined : 'Not known yet.')
      + feStrip()
      + (S.owner ? discordCard() + jellyfinCard() : '')
      + `<section class="card" id="today-farm"><div class="ch">${img('today/t-farm.png', 'hico px')}<h3>Farm runs</h3><small>he taps his foot when they're ready</small></div>${timerRows()}</section>`
      + `<section class="card"><div class="ch">${img('today/t-daily.png', 'hico px')}<h3>Daily chores</h3><small>resets 6 PM</small><span class="r rs o">${choreCount('daily')}</span></div>${choreRows('daily')}</section>`;
  }

  // ---------- The Burrow ----------
  function subnav(tab, list) { const on = subs[tab]; return `<div class="subnav">${list.map(([k, l]) => `<a class="${on === k ? 'on' : ''}" data-sub="${tab}|${k}">${esc(l)}</a>`).join('')}</div>`; }
  function burrow() {
    const b = S.burrow, h = S.health, items = S.needs.items.filter(i => ['down', 'problem', 'request'].includes(i.kind));
    const n = items.length, friends = b.friends;
    const none = !h.total, things = `<b>${n} thing${n > 1 ? 's' : ''} need${n > 1 ? '' : 's'} you.</b>`; // none: no service is watched here, so nothing is said about them
    const sum = none ? (n ? things : '') : !n && !b.fine ? esc(b.say || 'Checking every service.') : `${n ? things : '<b>Everything is fine.</b>'} ${friends == null ? 'Nobody knows yet whether friends can connect.' : friends ? 'Friends can connect.' : 'Friends may not be able to connect.'}`;
    let body = '';
    const sub = subs.burrow;
    if (sub === 'health') {
      const svc = [...b.services].sort((x, y) => (x.state === 'down' ? 0 : x.state === 'unknown' ? 1 : 2) - (y.state === 'down' ? 0 : y.state === 'unknown' ? 1 : 2));
      body = needsCard(items, n ? `${n} thing${n > 1 ? 's' : ''} need${n > 1 ? '' : 's'} you` : 'Needs you', none ? 'Nothing found so far.' : h.known === h.total ? 'Nothing here needs you.' : 'Nothing found so far. Not every service is known yet.')
        + (none ? '' : `<section class="card"><div class="ch"><h3>Every service</h3><small>${h.known ? `${h.up} up` : 'not known yet'}${h.down.length ? ` · ${h.down.length} need a look` : ''}</small></div><div class="svgrid">${svc.map(s => `<div class="sv"><i class="dot ${s.state === 'up' ? 'up' : s.state === 'down' ? 'down' : ''}"></i><b>${esc(s.name.replace(/\s*\(.*\)$/, ''))}</b><small>${esc(s.detail || s.state)}</small>${s.state === 'down' && s.restartable ? `<button class="sm" data-restart="${esc(s.id)}">Restart</button>` : ''}</div>`).join('')}</div></section>`)
        + (none && !b.net.state ? '' : `<section class="card"><div class="ch">${ic('globe', 'hico2')}<h3>Internet</h3><span class="bu-state" data-s="${b.net.state === 'online' ? 'ok' : ['router', 'isp'].includes(b.net.state) ? 'bad' : ''}">${b.net.state === 'online' ? 'up' : b.net.state === 'router' ? 'router down' : b.net.state === 'isp' ? 'ISP down' : 'checking'}</span></div>
          ${none ? '' : `<div class="kv"><span>Friends watch</span><b>${esc((b.urls.friends || '').replace(/^https:\/\//, ''))}</b></div><div class="kv"><span>Requests</span><b>${esc((b.urls.requests || '').replace(/^https:\/\//, ''))}</b></div>`}
          ${b.cert ? `<div class="kv"><span>HTTPS certificate</span><b>${b.cert.ok ? `fine, ${b.cert.days} days left` : 'has a problem'}</b></div>` : ''}
          ${b.net.outages.length ? `<div class="kv"><span>Last outage</span><b>${esc(b.net.outages[0].start ? new Date(b.net.outages[0].start).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : '?')}${b.net.outages[0].end && b.net.outages[0].start ? ` · ${hm(b.net.outages[0].end - b.net.outages[0].start)}` : ''}${b.net.outages[0].kind ? ` · ${esc(b.net.outages[0].kind === 'isp' ? 'ISP' : b.net.outages[0].kind)}` : ''}</b></div>` : ''}</section>`)
        + (none && !b.disks.length && !b.backup ? '' : `<section class="card"><div class="ch">${ic('drive', 'hico2')}<h3>Disks and backups</h3></div>${b.disks.map(d => `<div class="disk"><span>${esc(d.name)}: ${num(d.freeGB)} GB free</span><div class="pb"><i style="width:${d.pct ?? 0}%"></i></div><b class="rs">${d.pct ?? '?'}%</b></div>`).join('') || (none ? '' : '<div class="empty">Checking disks…</div>')}
          ${none && !b.backup ? '' : `<div class="kv"><span>Last backup</span><b>${b.backup ? (b.backup.error ? esc(b.backup.error) : esc(ago(b.backup.at))) : 'checking…'}</b></div>`}</section>`);
    } else if (sub === 'jellyfin') {
      const j = S.jellyfin;
      body = `<section class="card"><div class="ch">${JF}<h3>Watching right now</h3>${streams(j)}</div>${watchRows(j.watching, j.known?.watching)}</section>
        <section class="card"><div class="ch"><h3>Requests waiting for you</h3><small>from Jellyseerr</small></div>${reqRows(j.requests, true) || noRequests(j)}</section>
        <section class="card"><div class="ch"><h3>New on The Burrow</h3><small>newest first</small></div>${j.recent.map(r => `<div class="row">${r.poster ? `<img class="pst" src="${esc(r.poster)}" alt="">` : `<span class="pst">${esc((r.title || '?')[0])}</span>`}<div class="tx"><b>${esc(r.title)}</b><small>${esc(r.sub)}</small></div><span class="w">${agoS(r.at)}</span></div>`).join('') || `<div class="empty">${j.known?.recent ? 'Nothing new yet.' : 'Not known yet.'}</div>`}</section>
        ${j.note ? `<div class="note">${ic('alert', 'ni')}<span>${esc(j.note)}</span></div>` : ''}`;
    } else {
      const vlc = b.services.find(s => s.id === 'vlcstream'), ers = b.services.find(s => /ersatz/i.test(s.id));
      const line = (s, label, fix) => s ? `<div class="row">${ic(s.id === 'vlcstream' ? 'monitor' : 'radio', 'li')}<div class="tx"><b>${esc(label)}</b><small>${esc(s.detail || '')}</small></div>${s.state === 'up' ? '<span class="bu-state" data-s="ok">on air</span>' : s.state === 'down' ? `<span class="acts"><span class="bu-state" data-s="bad">off air</span>${s.restartable ? `<button class="sm" data-restart="${esc(s.id)}" data-label="${esc(fix)}">${esc(fix)}</button>` : ''}</span>` : '<span class="bu-state">checking</span>'}</div>` : '';
      body = `<section class="card"><div class="ch">${ic('radio', 'hico2')}<h3>Live TV and stream</h3></div>${line(ers, '24/7 Throwbacks', 'Fix the channel')}${line(vlc, 'Discord stream (VLC)', 'Restart the stream')}</section>
        <div class="note">${ic('monitor', 'ni')}<span>After a restart the Discord stream still needs "Go Live" pressed by hand on the PC.</span></div>`;
    }
    return header('Homebase · Jellyfin, live TV, upkeep', 'The Burrow', sum) + subnav('burrow', [['health', 'Health'], ['jellyfin', 'Jellyfin'], ['livetv', 'Live TV']]) + body;
  }

  // ---------- Clan ----------
  const POST_TYPES = {
    announce: { label: 'Announcement', icon: 'today/qa-announce.png', sub: 'news for everyone', hook: 'announceWebhook', fields: ['title', 'text', 'everyone'] },
    event: { label: 'Event', icon: 'today/qa-event.png', sub: 'a time to show up', hook: 'eventsWebhook', fields: ['title', 'when', 'where', 'text', 'everyone'] },
    shout: { label: 'Shoutout', icon: 'today/qa-shout.png', sub: 'cheer someone on', hook: 'achievementsWebhook', fields: ['who', 'title', 'text'] },
    give: { label: 'Giveaway', icon: 'today/qa-give.png', sub: 'prizes and entries', hook: 'announceWebhook', fields: ['title', 'prize', 'ends', 'how', 'text', 'everyone'] }
  };
  const LABELS = { title: 'Title', text: 'Message', when: 'When', where: 'Where', who: 'Who', prize: 'Prize', ends: 'Ends', how: 'How to enter' };
  const HINT = { text: 'Plain words work best. Discord markdown is fine.', when: 'e.g. Sat 7 PM Central', where: 'e.g. Clan Corp world 444', who: 'Their RSN or Discord name', prize: 'e.g. 10M of supplies', ends: 'e.g. Sunday 8 PM', how: 'React below to enter.' };
  function clanNeeds() {
    const items = S.needs.items.filter(i => CLAN_KEYS.test(i.key)).map(i => i.kind === 'promo' ? { ...i, actions: [{ label: 'See who', kind: 'go', tab: 'clan', sub: 'members' }] } : i);
    if (S.owner && !S.clan.weekSet) items.push({ key: 'week', sev: 2, kind: 'week', title: 'Next week\'s BOTW and SOTW aren\'t set', sub: 'Weeks start Sunday 8 PM Central. Burrow Buddy has picks ready.', actions: [{ kind: 'pc' }] });
    return items;
  }
  function clan() {
    const d = S.discord, c = S.clan, items = clanNeeds(), n = items.length, sub = subs.clan;
    let body = '';
    if (sub === 'overview') {
      body = needsCard(items, 'Needs you', 'Nothing in the clan needs you. Go get some kills.')
        + `<section class="card"><div class="ch">${img('today/dc-logo.png', 'hico px')}<h3>Discord</h3>${dcState(d)}</div>
          <div class="stat3 rs"><div><b>${d.online ?? '?'}</b><span>online</span></div><div><b>${d.members ?? '?'}</b><span>members</span></div><div><b>${d.joins === '?' ? '' : '+'}${d.joins}</b><span>this week</span></div></div>
          <div class="label">At a glance</div><div class="stat3 rs"><div><b>${d.mod}</b><span>mod reports</span></div><div><b>${d.joins}</b><span>joined this week</span></div><div><b class="${d.bots[2] ? 'gn' : ''}">${d.bots[0]}</b><span>${d.bots[1]}</span></div></div></section>`
        + `<section class="card"><div class="ch"><h3>Events</h3></div>${eventsRows(d, 6)}</section>`
        + (d.achievements.length ? `<section class="card"><div class="ch"><h3>Latest from the clan</h3></div>${d.achievements.map(a => `<div class="row">${img('today/lt-1.png', 'px ri')}<div class="tx"><b>${esc(a.who)} ${esc(a.name)}</b><small>#achievements</small></div><span class="w">${agoS(a.at)}</span></div>`).join('')}</section>` : '');
    } else if (sub === 'post') {
      body = `<section class="card"><div class="ch">${img('today/qa-announce.png', 'hico px')}<h3>Post to the clan</h3><small>write it, preview it, then confirm</small></div>
          <div class="qa">${Object.entries(POST_TYPES).map(([k, t]) => `<button data-compose="${k}">${img(t.icon)}<span>${esc(t.label)}<small>${esc(t.sub)}</small></span></button>`).join('')}</div>
          <p class="muted" style="font-size:12.5px;margin:10px 0 0">Nothing posts before you press Post on the last step. BOTW and SOTW competitions are set up on your PC.</p></section>
        <section class="card"><div class="ch"><h3>Posted lately</h3></div>${c.post.posted.map(p => `<div class="row">${img(POST_TYPES[p.kind]?.icon || 'today/qa-announce.png', 'px ri')}<div class="tx"><b>${esc(p.title)}</b><small>${esc(p.channel)}</small></div><span class="w">${agoS(p.at)}</span></div>`).join('') || '<div class="empty">Nothing posted from Burrow Buddy yet.</div>'}</section>`;
    } else {
      body = `<section class="card"><div class="ch">${img('today/need-rank.png', 'hico px')}<h3>Promotions</h3><small>months are a minimum; activity decides</small></div>
          ${c.members.map(m => `<div class="row"><div class="tx"><b>${esc(m.name)}</b><small>${m.days != null ? `${m.days} days in the clan · ` : ''}ready for ${esc(m.suggested)}</small></div></div>`).join('') || '<div class="empty">Nobody is due a rank-up right now.</div>'}</section>
        <div class="note">${ic('monitor', 'ni')}<span>Promote people on your PC (Clan → Members). It logs to Notion and tells you the in-game and Discord steps.</span></div>`;
    }
    const sum = `${n ? `<b>${n} thing${n > 1 ? 's' : ''} need${n > 1 ? '' : 's'} you.</b>` : ''} Life is good here.`;
    return header(`Your Clan · ${d.members ?? '?'} members`, 'Clan', sum) + subnav('clan', [['overview', 'Overview'], ['post', 'Post'], ['members', 'Members']]) + body;
  }

  // ---------- Account ----------
  const TYPEN = { regular: 'Regular account', ironman: 'Ironman', hardcore: 'Hardcore ironman', ultimate: 'Ultimate ironman', group: 'Group ironman' };
  function fe() {
    const f = S.fe, sub = subs.fe;
    if (!f?.ready) return header('Account', f?.rsn || 'Your account', esc(f?.note || 'Loading your account…'), { button: ['Update WOM', 'updateWom'] });
    const w = f.week;
    const goal = (icon, name, right, p) => `<div class="goal">${img(icon)}<div><div class="t"><b>${esc(name)}</b><span>${esc(right)}</span></div>${p != null ? `<div class="pb"><i style="width:${p.toFixed(1)}%"></i></div>` : ''}</div></div>`;
    let body = '';
    if (sub === 'overview') {
      body = `<section class="card fe-all"><div class="stats4"><div><b>${num(f.total)}</b><span>total</span></div><div><b>${num(f.ehp)}</b><span>EHP</span></div><div><b>${num(f.ehb)}</b><span>EHB</span></div><div><b>${f.maxPct == null ? '?' : f.maxPct.toFixed(1) + '%'}</b><span>max cape</span></div></div>
          ${goal('today/g-maxcape.png', 'Max cape', `${(f.maxPct || 0).toFixed(1)}%`, f.maxPct || 0)}
          ${f.quests ? goal('today/g-quests.png', 'Quests', `${f.quests.done} / ${f.quests.total}`, pct(f.quests.done, f.quests.total)) : goal('today/g-quests.png', 'Quests', 'sync WikiSync', null)}
          ${f.diaryOf ? goal('today/g-diaries.png', 'Achievement diaries', `${f.diaryDone} / ${f.diaryOf}`, pct(f.diaryDone, f.diaryOf)) : ''}
          ${goal('today/g-clog.png', 'Collection log', f.clog?.count != null ? `${num(f.clog.count)}${f.clog.of ? ` / ${num(f.clog.of)}` : ''}` : '?', f.clog?.of ? pct(f.clog.count, f.clog.of) : null)}
          <div class="wkh">This week <span>since Wed reset</span></div>
          ${w ? `<div class="wkg"><div><b class="gn">+${short(w.xp)}</b><span>xp gained</span></div><div><b>${plus(w.ehp, 1)}</b><span>EHP</span></div><div><b>${plus(w.levels)}</b><span>levels</span></div><div><b>${w.topBoss ? num(w.topBoss.kills) : plus(w.clogs)}</b><span>${w.topBoss ? `${esc(w.topBoss.name)} kc` : 'clog slots'}</span></div></div>` : '<p class="muted" style="margin:0">No gains yet. Hit Update WOM after a session.</p>'}</section>
        ${f.goals.length ? `<section class="card fe-all"><div class="ch"><h3>Your goals</h3></div>${f.goals.map(g => goal(g.icon ? `fe/${g.icon}` : 'today/g-maxcape.png', g.text, g.done ? 'done' : `${Math.round(g.pct || 0)}%`, g.pct || 0)).join('')}</section>` : ''}`;
    } else if (sub === 'skills') {
      body = `<section class="card fe-all"><div class="ch"><h3>Skills</h3><small>${f.count99} at 99</small></div><div class="skills">${f.skills.map(s => `<div title="${esc(s.name)}" aria-label="${esc(s.name)} ${s.level ?? '?'}">${img(`clan/skills/${s.skill}.png`, 'px', s.name)}<b>${s.level ?? '?'}<small>/99</small></b></div>`).join('')}</div></section>`;
    } else {
      body = `<section class="card"><div class="ch">${img('today/t-farm.png', 'hico px')}<h3>Farm timers</h3><small>synced from RuneLite</small></div>${timerRows()}</section>
        <section class="card"><div class="ch">${img('today/t-daily.png', 'hico px')}<h3>Daily chores</h3><small>resets 6 PM</small><span class="r rs o">${choreCount('daily')}</span></div>${choreRows('daily')}</section>
        <section class="card"><div class="ch">${img('today/t-weekly.png', 'hico px')}<h3>Weekly resets</h3><small>Tue 6 PM</small><span class="r rs o">${choreCount('weekly')}</span></div>${choreRows('weekly')}</section>`;
    }
    const eyebrow = `${img('today/fe-badge.png')} ${esc(TYPEN[f.type] || f.type || '')} · Combat ${f.combat ?? '?'}`;
    const sum = `${f.ttm == null ? '' : `${num(f.ttm)} hours to max.`} ${f.next ? `Next goal: ${esc(f.next)}.` : ''}`.trim();
    return `<div class="fe-wrap">${header(eyebrow, f.rsn, sum, { button: ['Update WOM', 'updateWom'] })}</div>` + subnav('fe', [['overview', 'Overview'], ['skills', 'Skills'], ['chores', 'Farm and chores']]) + body;
  }

  // ---------- Buddy (0.16.0) ----------
  const hmS = (m) => { m = Math.round(m || 0); return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`; };
  const capS = (x) => (x ? x[0].toUpperCase() + x.slice(1) : '');
  const CASKET = { easy: 'fe/rewardCasketEasy.png', medium: 'fe/rewardCasketMedium.png', hard: 'fe/rewardCasketHard.png', elite: 'fe/rewardCasketElite.png', master: 'fe/rewardCasketMaster.png', beginner: 'fe/rewardCasketBeginner.png' };
  function buddy() {
    const b = S.buddy;
    if (!b) return header('Your buddy', 'Buddy', 'Your buddy levels up from the time Discord shows you playing. Nothing yet.', { button: null });
    const live = b.session?.live ? b.session : null, last = !live ? b.lastSession : null;
    const sessCard = live ? `<section class="card"><div class="ch">${img(`clan/skills/${b.now?.skill || live.top || 'attack'}.png`, 'hico px')}<h3>Now playing</h3><small>${esc(b.now?.boss || (b.now?.skill ? 'Training ' + capS(b.now.skill) : ''))}${b.now?.place ? ' · ' + esc(b.now.place) : ''}</small></div>
        <div class="stats4"><div><b>${hmS(live.mins)}</b><span>this session</span></div><div><b>${live.levels.length}</b><span>levels</span></div><div><b>${live.clues}</b><span>clues</span></div><div><b>${live.drops}</b><span>drops</span></div></div></section>`
      : last ? `<section class="card"><div class="ch"><h3>Last session</h3><small>${esc(agoS(last.last))}</small></div><div class="stats4"><div><b>${hmS(last.mins)}</b><span>${esc(capS(last.top || ''))}</span></div><div><b>${last.levels.length}</b><span>levels</span></div><div><b>${last.clues}</b><span>clues</span></div><div><b>${last.drops}</b><span>drops</span></div></div></section>` : '';
    const held = b.held.length ? `<div class="row">${img(CASKET[b.held[0]] || CASKET.easy, 'px ri')}<div class="tx"><b>${b.held.length} clue scroll${b.held.length > 1 ? 's' : ''} to open</b><small>${b.held.map(capS).join(', ')}</small></div><button class="sm" data-op="openClue">Open one</button></div>` : `<div class="empty">No clue scrolls right now. About one every 45 minutes of play.</div>`;
    const top = [...b.skills].sort((x, y) => y.level - x.level || y.mins - x.mins);
    return header(`${esc(b.name || 'Your')}${b.name ? '\'s' : ''} buddy · levelled by playing`, 'Buddy', `Total level ${num(b.total)} · ${hmS(b.played)} played · ${b.count99} at 99.`, { button: null })
      + sessCard
      + `<section class="card"><div class="ch">${img('fe/clueScrollMaster.png', 'hico px')}<h3>Clue scrolls</h3><small>${b.opened} opened</small></div>${held}</section>`
      + `<section class="card"><div class="ch"><h3>Skills</h3><small>time Discord saw you training</small></div><div class="skills">${top.map(x => `<div aria-label="${esc(capS(x.skill))} ${x.level}">${img(`clan/skills/${x.skill}.png`, 'px', capS(x.skill))}<b>${x.level}<small>/99</small></b></div>`).join('')}</div></section>`
      + `<section class="card"><div class="ch"><h3>Skilling outfits</h3><small>time in their area</small></div>${b.outfits.map(o => `<div class="row">${img(`clan/skills/${o.skill}.png`, 'px ri')}<div class="tx"><b>${esc(o.name)}</b><small>${o.ok ? 'Unlocked' : `${hmS(o.have)} of ${hmS(o.need)}`}</small><div class="pb"><i style="width:${Math.min(100, (o.have || 0) / Math.max(1, o.need) * 100).toFixed(1)}%"></i></div></div></div>`).join('')}</section>`
      + `<section class="card"><div class="ch"><h3>Latest</h3></div>${b.recent.map(r => `<div class="row"><div class="tx"><b>${esc(r.text)}</b></div><span class="w">${agoS(r.at)}</span></div>`).join('') || '<div class="empty">Nothing yet. Go get a level!</div>'}</section>`;
  }

  // ---------- Hub (0.19.0): the smart home screen, sized for one thumb ----------
  const SCN = [['movie', 'Movie night'], ['raid', 'Raid night'], ['bedtime', 'Bedtime'], ['leaving', 'Leaving']];
  function hubTab() {
    const h = S.hub; if (!h) return header('Smart home', 'Hub', 'Turn the Hub on in Settings › Hub on your PC.', { button: null });
    const tm = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), who = (id) => (h.people.find(p => p.id === id) || {}).name || '';
    const scenes = `<section class="card hubsc">${SCN.map(([id, n]) => `<button class="${h.scene?.id === id && Date.now() - h.scene.at < 6 * 3600e3 ? '' : 'g'}" data-hub='${esc(JSON.stringify({ op: 'scene', id }))}'>${esc(n)}</button>`).join('')}</section>`;
    const rooms = h.rooms.map(r => `<section class="card"><div class="ch"><h3>${esc(r.name)}</h3></div>
      ${r.lights.map(l => `<div class="row"><div class="tx"><b>${esc(l.name)}</b><small>${l.on ? `${l.bri}%` : 'Off'}</small></div><span class="acts">${l.on ? [15, 40, 100].map(b => `<button class="sm g" data-hub='${esc(JSON.stringify({ op: 'light', id: l.id, on: true, bri: b }))}'>${b}%</button>`).join('') : ''}<button class="sm ${l.on ? '' : 'g'}" data-hub='${esc(JSON.stringify({ op: 'light', id: l.id, on: !l.on }))}'>${l.on ? 'Off' : 'On'}</button></span></div>`).join('')}
      ${r.chips.length ? `<div class="hubchips">${r.chips.map(([k, t]) => `<span class="bu-state" data-s="${k === 'ok' ? 'ok' : k === 'bad' ? 'bad' : ''}">${esc(t)}</span>`).join('')}</div>` : ''}</section>`).join('');
    const tvs = h.tvs.length ? `<section class="card"><div class="ch"><h3>TVs</h3></div>${h.tvs.map(t => `<div class="row"><div class="tx"><b>${esc(t.name)}</b><small>${t.on ? (t.playing ? `${t.playing.paused ? 'Paused' : 'Playing'} ${esc(t.playing.title)}` : 'On') : 'Standby'}</small></div><span class="acts">${t.playing ? `<button class="sm g" data-hub='${esc(JSON.stringify({ op: 'tvMedia', id: t.id, cmd: 'pause' }))}'>${t.playing.paused ? 'Play' : 'Pause'}</button>` : ''}<button class="sm ${t.on ? '' : 'g'}" data-hub='${esc(JSON.stringify({ op: 'tv', id: t.id, power: !t.on }))}'>${t.on ? 'Turn off' : 'Turn on'}</button></span></div>`).join('')}</section>` : '';
    const c = h.cameras, cams = c.signedIn ? `<section class="card"><div class="ch"><h3>Cameras</h3><small>${c.armed ? 'armed' : 'disarmed'}</small><div class="r"><button class="sm ${c.armed ? 'g' : ''}" data-hub='${esc(JSON.stringify({ op: 'arm', on: !c.armed }))}'>${c.armed ? 'Disarm' : 'Arm'}</button></div></div>
      ${c.list[0]?.img ? `<img class="hubshot" src="${esc(c.list[0].img)}" alt="">` : ''}
      ${c.list.map(x => `<div class="row"><div class="tx"><b>${esc(x.name)}</b><small>${x.lastMotion ? `motion ${tm(x.lastMotion)}` : 'quiet'} · ${x.armed ? 'armed' : 'off'}</small></div><button class="sm g" data-hub='${esc(JSON.stringify({ op: 'snap', id: x.id }))}'>Snapshot</button></div>`).join('')}
      <p class="foot2">${h.can?.arm === 'no' ? 'Arming and disarming are off for this phone.' : h.can?.arm === 'pin' ? 'Arm and disarm ask for your PIN.' : ''}</p></section>` : '';
    const list = `<section class="card"><div class="ch"><h3>Shared list</h3><div class="r"><button class="sm" data-hubadd="list">Add</button></div></div>${h.list.map(x => `<div class="row" data-hub='${esc(JSON.stringify({ op: 'list', toggle: x.id }))}'><div class="tx"><b style="${x.done ? 'text-decoration:line-through;opacity:.5' : ''}">${esc(x.text)}</b>${x.who ? `<small>${esc(who(x.who))}</small>` : ''}</div><span class="w">${x.done ? '✓' : ''}</span></div>`).join('') || '<div class="empty">Nothing on the list.</div>'}</section>`;
    const chores = `<section class="card"><div class="ch"><h3>Chores &amp; timers</h3><div class="r"><button class="sm" data-hubadd="chore">Add</button></div></div>
      ${h.timers.map(t => `<div class="row"><div class="tx"><b>${esc(t.name)}</b><small>${t.endAt <= Date.now() ? 'done' : `done at ${tm(t.endAt)}`}</small></div><button class="sm g" data-hub='${esc(JSON.stringify({ op: 'timer', stop: t.id }))}'>Stop</button></div>`).join('')}
      ${h.chores.map(x => `<div class="row" data-hub='${esc(JSON.stringify({ op: 'chore', toggle: x.id }))}'><div class="tx"><b style="${x.done ? 'text-decoration:line-through;opacity:.5' : ''}">${esc(x.text)}</b>${x.who ? `<small>${esc(who(x.who))}</small>` : ''}</div><span class="w">${x.done ? '✓' : ''}</span></div>`).join('') || (h.timers.length ? '' : '<div class="empty">All done.</div>')}</section>`;
    const home = h.people.map(p => `${esc(p.name)} ${p.home === true ? 'home' : p.home === false ? 'out' : ''}`).join(' · ');
    return header(`Hub${h.weather ? ` · ${h.weather.temp}° ${esc(h.weather.text.toLowerCase())}` : ''}`, 'Hub', home, { button: null }) + scenes + rooms + tvs + cams + list + chores;
  }
  // 0.25.0: what this phone may do (Settings › Hub › Who can do what on the PC): 'yes', 'pin' or 'no'
  const HUB_ACT = { light: 'lights', room: 'lights', allOff: 'lights', tv: 'media', tvMedia: 'media', ps4: 'media', snap: 'snap', arm: 'arm', list: 'lists', chore: 'lists', timer: 'lists' };
  const hubCan = (a) => (S.hub?.can || {})[a.op === 'scene' ? (a.id === 'leaving' ? 'leaving' : 'scenes') : HUB_ACT[a.op]] || 'yes';
  async function askPin(a) {
    const what = a.op === 'arm' ? (a.on ? 'Arming the cameras' : 'Disarming the cameras') : a.op === 'scene' && a.id === 'leaving' ? 'Leaving' : 'This';
    const r = await confirmSheet({ title: 'Type your PIN', text: `${what} needs your PIN.`, extra: '<input class="pin" type="password" inputmode="numeric" maxlength="8" data-val autocomplete="off">', button: 'OK' });
    return r && r.value ? r.value : null;
  }
  async function hubDo(a) {
    const can = hubCan(a);
    if (can === 'no') return toast('Not allowed from this phone. Ask the owner to change it in Settings › Hub.');
    if (a.op === 'scene' && a.id === 'leaving') { const ok = await confirmSheet({ title: 'Leaving?', text: 'Turns off every light, both TVs and the PS4, and arms the cameras.', button: 'Next' }); if (!ok) return; }
    if (can === 'pin') { const pin = await askPin(a); if (!pin) return; return act('home', { a, pin }); }
    const r = await act('home', { a }, a.op === 'list' || a.op === 'chore');
    if (r && r.needPin) { const pin = await askPin(a); if (pin) return act('home', { a, pin }); }
    return r;
  }
  async function hubAdd(kind) {
    const el = sheet(`<h3>${kind === 'list' ? 'Add to the list' : 'Add a chore or a timer'}</h3><input id="ha-t" maxlength="80" placeholder="${kind === 'list' ? 'Milk, batteries…' : 'Trash out, laundry…'}">
      ${kind === 'chore' ? '<label for="ha-m">Minutes (for a timer, leave empty for a chore)</label><input id="ha-m" inputmode="numeric" maxlength="4">' : ''}
      <label for="ha-w">Who</label><select id="ha-w"><option value="">Anyone</option>${(S.hub?.people || []).map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select>
      <button class="big" data-yes>Add</button><button class="big g" data-no>Cancel</button>`);
    el.querySelector('#ha-t').focus();
    el.querySelector('[data-no]').onclick = closeSheet; $('#sheet-root [data-close]').onclick = closeSheet;
    el.querySelector('[data-yes]').onclick = () => { const text = $('#ha-t').value.trim(), who = $('#ha-w').value || null, mins = +($('#ha-m')?.value || 0); if (!text) return; closeSheet();
      act('home', { a: kind === 'list' ? { op: 'list', add: text, who } : mins > 0 ? { op: 'timer', add: text, mins, who } : { op: 'chore', add: text, who, repeat: 'once' } }); };
  }

  // ---------- Activity ----------
  const CAT = { health: 'burrow', jellyseerr: 'burrow', media: 'burrow', jellyfin: 'burrow', stream: 'burrow', system: 'burrow', clan: 'clan', discord: 'clan', wom: 'clan', iron: 'fe', account: 'fe', fe: 'fe', phone: 'phone' };
  function feedIcon(a) {
    if (a.category === 'phone') return ic('phone', 'ni acc');
    if (a.level === 'warn') return ic('alert', 'ni bad');
    if (a.level === 'ok') return ic('ok', 'ni ok');
    const c = CAT[a.category]; return c === 'clan' ? img('today/lt-1.png') : c === 'fe' ? img('today/fe-helm.png') : c === 'burrow' ? JF : ic('bell', 'ni');
  }
  function activity() {
    const list = (S.activity || []).filter(a => actFilter === 'all' || CAT[a.category] === actFilter);
    let day = '', out = '';
    const dayName = (t) => { const d = new Date(t), now = new Date(); if (d.toDateString() === now.toDateString()) return 'Today'; if (d.toDateString() === new Date(Date.now() - 864e5).toDateString()) return 'Yesterday'; return d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' }); };
    for (const a of list) {
      const dn = dayName(a.t); if (dn !== day) { day = dn; out += `<div class="day">${esc(dn)}</div>`; }
      out += `<div class="fd"><div class="ic">${feedIcon(a)}</div><div><b>${esc(a.title)}</b><small>${esc(a.message || '')}</small></div><span class="w">${dn === 'Today' ? agoS(a.t) : new Date(a.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span></div>`;
    }
    store.set('bb.seen', Date.now());
    return header('', 'Activity', 'Everything Burrow Buddy noticed, newest first.', { button: null, back: [view.from === 'activity' ? 'Today' : ({ today: 'Today', burrow: 'The Burrow', clan: 'Clan', fe: S.fe?.rsn || 'Account', buddy: 'Buddy' }[view.from] || 'Today'), view.from || 'today'] })
      + `<div class="chips">${[['all', 'All'], ['burrow', 'Burrow'], ['clan', 'Clan'], ['fe', 'Adventurer'], ['phone', 'From phone']].map(([k, l]) => `<a class="${actFilter === k ? 'on' : ''}" data-filter="${k}">${l}</a>`).join('')}</div>`
      + (out || '<div class="empty" style="padding:12px 2px">Nothing here since Burrow Buddy started.</div>')
      + `<p class="foot2">Burrow Buddy keeps the newest 60 here. The weekly recap is on your PC.</p>
      <p style="text-align:center;margin-top:24px"><button class="sm g" data-forget>${ic('out')} Remove this phone</button></p>`;
  }

  // ---------- render ----------
  function render() {
    if (!S) return;
    const f = S.font || 'game';
    document.documentElement.dataset.buSkin = S.skin || 'classic'; // 0.10.0: same skin as the PC
    document.documentElement.dataset.buGlass = S.glassBack || 'aurora'; document.documentElement.toggleAttribute('data-bu-clear', !!S.glassClear);
    document.body.classList.toggle('glass', S.skin === 'glass'); // 0.27.0 Glass look, when the PC uses it
    document.body.classList.toggle('osrs', f !== 'off'); document.body.classList.toggle('osrs-fe', f === 'game'); document.body.classList.toggle('osrs-all', f === 'all');
    const tabs = S.hubOnly ? ['hub'] : S.owner ? ['today', 'fe', 'buddy', 'clan', 'burrow', ...(S.hub ? ['hub'] : [])] : ['today', 'fe', 'buddy', 'clan'];
    if ((S.hubOnly || view.tab !== 'activity') && !tabs.includes(view.tab)) view.tab = tabs[0]; // 0.25.0: a Hub-only phone
    $('#tabbar').style.display = S.hubOnly ? 'none' : '';
    const sc = $('#screen'), keep = window.scrollY;
    if (document.activeElement?.matches?.('#screen input, #screen textarea, #screen select')) return; // don't redraw while typing
    const html = { today, burrow, clan, fe, buddy, activity, hub: hubTab }[view.tab]();
    sc.innerHTML = html; window.scrollTo(0, keep);
    const clanN = clanNeeds().length;
    // 0.16.0: the game first. Today, your account, your buddy, the clan, then The Burrow (owner only)
    const tb = [['today', 'Today', ic('home'), needsN() ? `<i class="tb-n">${needsN()}</i>` : ''], ['fe', S.fe?.rsn || 'Account', img(S.fe?.type === 'regular' ? 'clan/icons/hiscores.png' : 'clan/icons/ironman-helm.png'), ''],
      ['buddy', 'Buddy', img('fe/beaver.png'), S.buddy?.held?.length ? `<i class="tb-n">${S.buddy.held.length}</i>` : ''],
      ['clan', 'Clan', img('clan/icons/clan-hub.png'), clanN && S.owner ? `<i class="tb-n">${clanN}</i>` : ''], ['burrow', 'The Burrow', ic('burrow'), S.health.down.length ? '<i class="tb-d"></i>' : ''], ['hub', 'Hub', ic('home'), '']].filter(([k]) => tabs.includes(k));
    $('#tabbar').innerHTML = tb.map(([k, l, i, b]) => `<a class="${view.tab === k ? 'on' : ''}" data-tab="${k}">${i}${b}<span>${esc(l)}</span></a>`).join('');
  }
  function go(where) {
    const [tab, sub] = where.split(':');
    if (tab === 'activity') { view = { tab: 'activity', from: view.tab === 'activity' ? view.from : view.tab }; }
    else { view = { tab }; if (sub && subs[tab]) subs[tab] = sub; }
    store.set('bb.view', view.tab === 'activity' ? { tab: 'today' } : view); store.set('bb.subs', subs);
    $('#screen').innerHTML = ''; window.scrollTo(0, 0); render(); window.scrollTo(0, 0);
  }

  // ---------- sheets ----------
  function closeSheet() { $('#sheet-root').innerHTML = ''; document.body.style.overflow = ''; }
  function sheet(html) {
    $('#sheet-root').innerHTML = `<div class="dimbg" data-close></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
    document.body.style.overflow = 'hidden'; return $('#sheet-root .sheet');
  }
  // Every button that changes something: what, where, how long, who notices. Resolves true on the big button.
  function confirmSheet({ title, text, rows = [], button, foot, extra = '' }) {
    return new Promise((resolve) => {
      const el = sheet(`<h3>${esc(title)}</h3>${text ? `<p class="muted">${esc(text)}</p>` : ''}${rows.length ? `<div class="what">${rows.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>` : ''}${extra}
        <button class="big" data-yes>${esc(button)}</button><button class="big g" data-no>Cancel</button>${foot ? `<p class="foot2">${esc(foot)}</p>` : ''}`);
      el.querySelector('[data-yes]').onclick = () => { const v = el.querySelector('[data-val]')?.value; closeSheet(); resolve(v != null ? { value: v } : true); };
      el.querySelector('[data-no]').onclick = () => { closeSheet(); resolve(false); };
      $('#sheet-root [data-close]').onclick = () => { closeSheet(); resolve(false); };
    });
  }
  const watchers = () => (S.jellyfin?.watching || []).length;
  async function restart(id, label) {
    const s = (S.burrow?.services || []).find(x => x.id === id); const name = s?.name || id;
    const jf = /jellyfin/i.test(id), tv = /ersatz/i.test(id);
    const ok = await confirmSheet({ title: `${label || `Restart ${name}`}?`, text: `Burrow Buddy restarts ${name} on Homebase, the same as pressing ${label || 'Restart'} on your PC.`,
      rows: [['What', `Restart ${name.replace(/\s*\(.*\)$/, '')}`], ['Where', 'Homebase'], ['Takes', 'about 30 seconds'], ['Who notices', jf && watchers() ? `${watchers()} watching Jellyfin right now` : tv ? 'Anyone on live TV' : 'Nobody should notice']],
      button: label || `Restart ${name.replace(/\s*\(.*\)$/, '')}`, foot: `Logged in Activity as "Restarted ${name} from your phone".` });
    if (ok) act('restart', { id });
  }
  async function restartAll(a) {
    const ok = await confirmSheet({ title: `Restart ${a.ids.length} apps?`, text: 'Burrow Buddy restarts each one on Homebase, one after the other.', rows: [['What', (a.names || a.ids).join(', ')], ['Where', 'Homebase'], ['Takes', 'about a minute'], ['Who notices', watchers() ? `${watchers()} watching Jellyfin right now` : 'Nobody should notice']],
      button: 'Restart all', foot: 'Logged in Activity as "Restarted apps from your phone".' });
    if (ok) act('restartAll', { ids: a.ids });
  }
  async function request(kind, id) {
    const r = (S.jellyfin?.requests || []).find(x => String(x.id) === String(id)) || { title: 'this request', who: 'someone' };
    if (kind === 'approve') {
      const ok = await confirmSheet({ title: `Approve ${r.title}?`, rows: [['What', `${r.title}${r.type === 'tv' ? ' (series)' : ' (movie)'}`], ['Asked by', r.who || 'someone'], ['Then', r.type === 'tv' ? 'Sonarr starts finding it' : 'Radarr starts finding it']], button: 'Approve', foot: `Logged in Activity as "Approved ${r.title} from your phone".` });
      if (ok) act('approve', { id });
    } else {
      const res = await confirmSheet({ title: `Deny ${r.title}?`, text: `${r.who || 'They'} won't get it. Add a reason if you like; Burrow Buddy keeps it so you can tell them.`, rows: [['Asked by', r.who || 'someone']],
        extra: '<label for="dn-r">Reason (optional)</label><textarea id="dn-r" data-val maxlength="300" placeholder="e.g. Already on the server as another name"></textarea>', button: 'Deny', foot: 'Jellyseerr has no reason field, so the reason stays in Burrow Buddy.' });
      if (res) act('decline', { id, reason: res.value || '' });
    }
  }
  async function needAction(a) {
    if (a.kind === 'restart') return restart(a.id);
    if (a.kind === 'restartAll') return restartAll(a);
    if (a.kind === 'approve' || a.kind === 'decline') return request(a.kind, a.id);
    if (a.kind === 'go') { const tab = { home: 'today', iron: 'fe' }[a.tab] || a.tab, sub = { fix: 'health', overview: 'jellyfin', farm: null, members: 'members' }[a.sub] ?? a.sub;
      if (tab === 'today' && a.sub === 'farm') { go('today'); setTimeout(() => $('#today-farm')?.scrollIntoView({ behavior: 'smooth' }), 50); return; }
      go(sub ? `${tab}:${sub}` : tab); }
  }
  async function timer(id, stop) {
    const t = (S.iron?.timers || []).find(x => x.id === id); if (!t) return;
    if (stop || !t.variants) return act('timer', { id, stop: !!stop });
    const keys = Object.keys(t.variants);
    const el = sheet(`<h3>${esc(t.name)}</h3><p class="muted">What did you plant?</p><div class="kinds">${keys.map((k, i) => `<a class="${k === (t.variant || keys[0]) ? 'on' : ''}" data-v="${esc(k)}">${esc(k)}${new Set(Object.values(t.variants)).size > 1 ? ` · ${hm(t.variants[k] * 60e3)}` : ''}</a>`).join('')}</div><button class="big" data-yes>Start</button><button class="big g" data-no>Cancel</button>`);
    let v = t.variant || keys[0];
    el.querySelectorAll('[data-v]').forEach(x => { x.onclick = () => { v = x.dataset.v; el.querySelectorAll('[data-v]').forEach(y => y.classList.toggle('on', y === x)); }; });
    el.querySelector('[data-yes]').onclick = () => { closeSheet(); act('timer', { id, variant: v }); };
    el.querySelector('[data-no]').onclick = closeSheet; $('#sheet-root [data-close]').onclick = closeSheet;
  }

  // ---------- clan composer ----------
  function composer(kind, draft) {
    const t = POST_TYPES[kind]; draft = draft || store.get(`bb.draft.${kind}`, {});
    const ch = (S.clan.post.channels || []).find(c => c.hook === t.hook);
    const el = sheet(`<h3>Post to the clan</h3><div class="kinds">${Object.entries(POST_TYPES).map(([k, x]) => `<a class="${k === kind ? 'on' : ''}" data-kind="${k}">${esc(x.label)}</a>`).join('')}</div>
      <p class="muted" style="margin-top:6px">Goes to <b>${esc(ch?.name || '?')}</b>${ch && !ch.ready ? ' · paste that webhook in Settings on your PC first' : ''}</p>
      ${t.fields.filter(f => f !== 'everyone').map(f => `<label for="cf-${f}">${LABELS[f]}</label>${f === 'text' ? `<textarea id="cf-${f}" data-f="${f}" maxlength="3500" placeholder="${esc(HINT[f] || '')}">${esc(draft[f] || '')}</textarea>` : `<input id="cf-${f}" data-f="${f}" maxlength="${f === 'title' ? 200 : 100}" placeholder="${esc(HINT[f] || '')}" value="${esc(draft[f] || '')}">`}`).join('')}
      ${t.fields.includes('everyone') ? `<label class="check"><input type="checkbox" data-f="everyone" ${draft.everyone ? 'checked' : ''}> Ping @everyone</label>` : ''}
      <button class="big" data-prev ${ch && !ch.ready ? 'disabled' : ''}>Preview</button><button class="big g" data-no>Close</button><p class="foot2">Your draft is kept on this phone until you post it.</p>`);
    const read = () => { const o = {}; el.querySelectorAll('[data-f]').forEach(i => { o[i.dataset.f] = i.type === 'checkbox' ? i.checked : i.value; }); return o; };
    el.addEventListener('input', () => store.set(`bb.draft.${kind}`, read()));
    el.querySelectorAll('[data-kind]').forEach(x => { x.onclick = () => composer(x.dataset.kind); });
    el.querySelector('[data-no]').onclick = closeSheet; $('#sheet-root [data-close]').onclick = closeSheet;
    el.querySelector('[data-prev]').onclick = async () => {
      const d = read(); if (!String(d.title || d.text || '').trim()) return toast('Write something first.');
      const r = await act('preview', { kind, hook: t.hook, ...d }, true); if (!r.ok) return;
      const ok = await confirmSheet({ title: `Post this in ${ch?.name || 'Discord'}?`, rows: [['Where', ch?.name || '?'], ['Pings', d.everyone ? '@everyone' : 'Nobody'], ['As', 'Burrow Buddy (webhook)']], extra: preview(r.body), button: 'Post', foot: 'This is exactly what Discord will show. Logged in Activity.' });
      if (!ok) return composer(kind, d);
      const p = await act('post', { kind, hook: t.hook, ...d });
      if (p.ok) { store.set(`bb.draft.${kind}`, {}); } else composer(kind, d);
    };
  }
  function preview(b) {
    if (!b) return '';
    const e = b.embeds?.[0] || {}, col = e.color != null ? `#${e.color.toString(16).padStart(6, '0')}` : 'var(--bu-accent)';
    const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    return `<div class="dpv"><div class="who">${esc(b.username || 'Burrow Buddy')}<small>APP</small></div>${b.content ? `<div>${md(b.content)}</div>` : ''}
      <div class="emb" style="border-color:${col}">${e.title ? `<b>${esc(e.title)}</b>` : ''}${e.description ? `<div>${md(e.description)}</div>` : ''}${e.fields?.length ? `<div class="flds">${e.fields.map(f => `<div><span>${esc(f.name)}</span>${esc(f.value)}</div>`).join('')}</div>` : ''}</div></div>`;
  }

  // ---------- taps ----------
  document.addEventListener('click', async (e) => {
    const h = e.target.closest('[data-hub],[data-hubadd]');
    if (h) { if (h.dataset.hubadd) return hubAdd(h.dataset.hubadd); try { return hubDo(JSON.parse(h.dataset.hub)); } catch { return; } }
    const t = e.target.closest('[data-tab],[data-go],[data-sub],[data-op],[data-need],[data-snooze],[data-restart],[data-req],[data-timer],[data-chore],[data-compose],[data-filter],[data-forget]');
    if (!t || t.disabled) return;
    if (t.dataset.tab) return go(t.dataset.tab);
    if (t.dataset.sub) { const [tab, sub] = t.dataset.sub.split('|'); subs[tab] = sub; store.set('bb.subs', subs); return render(); }
    if (t.dataset.filter) { actFilter = t.dataset.filter; return render(); }
    if (t.dataset.op) { t.disabled = true; await act(t.dataset.op); t.disabled = false; return; }
    if (t.dataset.need) return needAction(JSON.parse(t.dataset.a));
    if (t.dataset.snooze) { const [k, m] = t.dataset.snooze.split('|'); return act('snooze', { key: k, mins: +m }); }
    if (t.dataset.restart) { e.stopPropagation(); return restart(t.dataset.restart, t.dataset.label); }
    if (t.dataset.req) { e.stopPropagation(); const [k, id] = t.dataset.req.split('|'); return request(k, id); }
    if (t.dataset.timer) { e.stopPropagation(); return timer(t.dataset.timer, !!t.dataset.stop); }
    if (t.dataset.chore) { e.stopPropagation(); const [kind, id, done] = t.dataset.chore.split('|'); const c = (S.iron?.[kind] || []).find(x => x.id === id); if (c) { c.done = done === '1'; render(); } return act('chore', { kind, id, done: done === '1' }, true); }
    if (t.dataset.compose) return composer(t.dataset.compose);
    if (t.dataset.forget != null) {
      const ok = await confirmSheet({ title: 'Remove this phone?', text: 'It stops seeing Burrow Buddy until you pair it again from your PC.', button: 'Remove this phone' });
      if (ok) { try { await api('/api/forget', {}); } catch {} S = null; gate('pair'); }
      return;
    }
    if (t.dataset.go && !e.target.closest('button,input,textarea,select,.row .acts')) return go(t.dataset.go);
  });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  boot();
})();
