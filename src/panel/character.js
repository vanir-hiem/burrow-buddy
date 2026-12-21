// 0.12.0 (approved full mock-up): your in-app character. In game / In app switches on Today's Adventurer card and the
// Adventurer page, the character standing on the Adventurer card, the Character tab (make him, dress him), the
// "My character" card, and Today's cards you can arrange. Loads after panel.js, today.js and fe.js and uses
// their helpers ($, esc, ago, num, data, R, api, showTab, showIronSub, toast).
(() => {
  const SK = (k) => `../assets/clan/skills/${k}.png`;
  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
  const hm = (m) => { m = Math.round(m || 0); return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`; };
  const pbar = (p) => `<div class="pb"><i style="width:${Math.max(0, Math.min(100, p)).toFixed(1)}%"></i></div>`;
  const ORDER = ['attack', 'hitpoints', 'mining', 'strength', 'agility', 'smithing', 'defence', 'herblore', 'fishing', 'ranged', 'thieving', 'cooking', 'prayer', 'crafting', 'firemaking', 'magic', 'fletching', 'woodcutting', 'runecraft', 'slayer', 'farming', 'construction', 'hunter', 'sailing'];
  const SLOTN = { 0: 'Head', 1: 'Cape', 2: 'Neck', 3: 'Weapon', 4: 'Body', 5: 'Shield', 7: 'Legs', 9: 'Hands', 10: 'Feet', 12: 'Ring', 13: 'Ammo' };
  // 0.16.0: no more In game / In app switch. Today and the account page are your real account; Buddy is the app's own.
  let V = null, ICONS = {}; const mode = 'game';
  const ic = (id, cls = 'px') => ICONS[id] ? `<img class="${cls}" src="${ItemIcon.draw(ICONS[id], id)}" alt="${esc(ICONS[id].name || '')}">` : '';
  const iname = (id) => ICONS[id]?.name || `Item ${id}`;
  const real = () => Object.fromEntries((data.account?.skills || []).map(s => [s.skill, s.level]));

  // ---------- In game / In app switch (Today's Adventurer card and the Adventurer page share it) ----------
  // old links that asked for the In app side now open Buddy
  function setMode(m) { if (m === 'app') { showTab('buddy'); window.showBuddySub?.('overview'); } }
  const curSub = () => document.querySelector('#iron-nav button.on')?.dataset.isub || 'overview';
  const bsub = () => document.querySelector('#buddy-nav button.on')?.dataset.bsub || 'overview';
  const buddyOn = () => $('#tab-buddy')?.classList.contains('on');

  // ---------- Adventurer page, In app side ----------
  let sel = 'woodcutting';
  function onIronSub() { document.querySelectorAll('.isub').forEach(x => x.classList.remove('appmode')); $('#isub-app')?.classList.add('hidden'); }
  window.onIronSub = onIronSub;
  const gearAll = () => { let got = 0, all = 0; for (const s of V.skills) for (const g of s.gear) { all++; if (g.ok) got++; } return { got, all }; };
  const findsN = () => Object.values(V.clues.finds || {}).reduce((a, x) => a + x, 0);
  const opened = () => Object.values(V.clues.opened || {}).reduce((a, x) => a + x, 0);
  const nowLine = () => V.now?.skill ? `<span class="live">LIVE</span> ${V.now.skill === 'combat' ? `Fighting${V.now.boss ? ': ' + esc(V.now.boss) : ''}` : 'Training: ' + cap(V.now.skill)}` : '<span class="muted">Not playing right now</span>';
  function appOverview() {
    const g = gearAll(), top = [...V.skills].sort((a, b) => b.level - a.level || b.mins - a.mins).slice(0, 6);
    const tiles = [['Total level', `${num(V.total)}<small>/${V.skills.length * 99}</small>`, '../assets/clan/icons/hiscores.png'], ['Time played', hm(V.played), SK('agility')], ['99s', `${V.count99}<small>/${V.skills.length}</small>`, SK('attack')],
      ['Gear unlocked', `${g.got}<small>/${g.all}</small>`, SK('smithing')], ['Clues opened', opened(), SK('hunter')], ['Rare finds', findsN(), SK('thieving')]];
    return `<section class="card"><div class="ch"><h3>In app</h3><small>what this app tracks itself, from time seen on your Discord status</small></div>
      <div class="apptiles">${tiles.map(([n, v, i]) => `<div><img class="px" src="${i}" alt=""><b>${v}</b><span>${n}</span></div>`).join('')}</div>
      <div class="muted small" style="margin-top:8px">${nowLine()}${V.last ? ` · last seen playing ${ago(V.last.at)}` : ''} · <button class="linkish" data-chgo="make">Make your character</button> · <button class="linkish" data-chgo="dress">Dress ${female() ? 'her' : 'him'}</button></div></section>
      <div class="cards2"><section class="card"><div class="ch"><h3>Highest levels</h3><small>click one for its gear</small></div>${top.map(s => `<div class="applv" data-appsk="${s.skill}"><img class="px" src="${SK(s.skill)}" alt=""><b>${cap(s.skill)} ${s.level}</b><span class="muted small">${hm(s.mins)} played</span>${pbar(s.mins / s.to99 * 100)}</div>`).join('')}</section>
      <section class="card"><div class="ch"><h3>Clue scrolls</h3><small>about one per ${V.everyClue} minutes of play</small></div>${clueTiers()}</section></div>`;
  }
  const clueTiers = () => `<div class="tiers5">${V.tiers.map(t => `<div>${ic(t.item)}<b>${cap(t.tier)}</b><span>${V.clues.opened[t.tier] || 0} opened</span></div>`).join('')}</div>${V.clues.held.length ? `<p class="small" style="margin:8px 0 0">You're holding ${V.clues.held.length} clue${V.clues.held.length > 1 ? 's' : ''}. <button class="small" data-openclue>Open one</button></p>` : ''}`;
  function appSkills() {
    const sk = Object.fromEntries(V.skills.map(s => [s.skill, s])), cur = sk[sel] || V.skills[0];
    const grid = ORDER.filter(k => sk[k]).map(k => { const s = sk[k]; return `<div class="skc2 ${k === sel ? 'on' : ''}" data-appsk="${k}"><img class="px" src="${SK(k)}" alt=""><span>${s.level}</span><small>${hm(s.mins)}</small></div>`; }).join('');
    const nx = cur.gear.find(g => !g.ok), rl = cur.real;
    return `<section class="card"><div class="small muted" style="margin-bottom:8px">In app total level <b style="color:var(--bu-ink)">${num(V.total)}</b> · the time under each level is what Discord saw</div>
      <div class="skwrap2"><div class="skg2">${grid}</div><div class="skd2"><h4><img class="px" src="${SK(cur.skill)}" alt="">${cap(cur.skill)} ${cur.level}</h4>
      <div class="kv"><span>Time on Discord</span><b>${hm(cur.mins)} of ${hm(cur.to99)} to 99</b><span>Real level</span><b>${rl ?? '?'}</b><span>Next level</span><b>${cur.level < 99 ? hm(cur.next) + ' more' : 'Maxed'}</b></div>
      ${pbar(cur.mins / cur.to99 * 100)}<div class="small muted">${Math.round(Math.min(100, cur.mins / cur.to99 * 100))}% of the time to 99</div>
      <div class="label" style="margin-top:10px">Gear from ${cap(cur.skill)}</div>
      <div class="strip">${cur.gear.length ? cur.gear.map(g => `<div class="it ${g.ok ? '' : 'lock'} ${nx && nx.id === g.id ? 'next' : ''}" title="${esc(iname(g.id))}: ${cap(cur.skill)} ${g.req} (in app ${cur.level}, in game ${rl ?? '?'})">${ic(g.id)}<span class="h">${g.req}</span></div>`).join('') : '<span class="small muted">No gear for this skill. Its time still counts toward your total.</span>'}</div>
      ${nx ? `<div class="small muted" style="margin-top:6px">Next: <b style="color:var(--bu-ink)">${esc(iname(nx.id))}</b> at ${cap(cur.skill)} ${nx.req}${rl != null && rl < nx.req ? ` (your real level is ${rl})` : ''}</div>` : ''}</div></div></section>`;
  }
  function appBosses() {
    return `<section class="card"><div class="ch"><h3>Time at bosses</h3><small>Discord only says where you are, so this is time and clues, not kills</small></div>
      ${V.bosses.length ? `<table class="sktbl"><tr><th>Boss</th><th>Time</th><th>Clues found there</th></tr>${V.bosses.map(b => `<tr><td>${esc(b.name)}</td><td>${hm(b.mins)}</td><td class="muted">${b.clues || ''}</td></tr>`).join('')}</table>` : '<p class="muted">No boss time yet. When your Discord status shows a boss, the time lands here.</p>'}</section>
      <section class="card"><div class="ch"><h3>Clue scrolls</h3></div>${clueTiers()}</section>`;
  }
  // 0.15.0: the in-app collection log, laid out like the game's (every tab, page and slot from the game files)
  let CL = null, clTab = 0, clPage = null;
  const clGot = (id) => !!CL?.items?.[id];
  const pct = (c) => c == null ? '' : c >= 1 ? 'always' : `1/${Math.round(1 / c).toLocaleString()}`;
  const KCN = { kc: (p) => `${p.name.replace(/^The /, '')} kills`, clue: (p) => `${p.name.replace(/ Treasure Trails?.*$/, '').replace(/ \(Rare\)/, '')} clues completed` };
  function clogEarn(p) {
    const t = p.mins ? `about every ${p.mins >= 1 ? p.mins + ' min' : Math.round(p.mins * 60) + ' s'}` : 'every average kill';
    if (p.kind === 'kc') return `<span class="tagok">Earning on.</span> When Discord shows you at <b>${esc(p.name)}</b>, your character ${/Wintertodt|Tempoross|Zalcano|Hespori/.test(p.name) ? 'skills' : 'fights'} there; ${t} adds a KC and a roll at the in-game drop rates.`;
    if (p.kind === 'clue') return '<span class="tagok">Earning on.</span> Every in-app casket rolls its tier\'s real reward table, so any of these slots can drop.';
    if (p.kind === 'event') return '<span class="tagok">Earning on.</span> From the in-app random events.';
    if (p.kind === 'pets') return '<span class="tagok">Earning on.</span> Pets you roll anywhere in app land here too.';
    return `<span class="taglater">Not set up yet.</span> All ${p.items.length} slots are here; how they're earned gets decided later.`;
  }
  function appClog() {
    if (!CL?.ready) return '<section class="card"><p class="muted">Reading the collection log from the game files… Open RuneLite once and log in if this stays here.</p></section>';
    const T = CL.tabs[clTab] || CL.tabs[0], pages = T.pages, p = pages.find(x => x.name === clPage) || pages[0]; clPage = p.name;
    const uniq = new Set(CL.tabs.flatMap(t => t.pages.flatMap(x => x.items))), have = [...uniq].filter(clGot).length;
    const nm = (id) => ICONS[id]?.name || CL.names?.[id] || `Item ${id}`;
    const g = p.items.filter(clGot).length, col = g === p.items.length ? '#0dc10d' : g ? '#ffff00' : '#ff0000';
    const rateT = (id) => { const r = (CL.rates[id] || []).filter(x => !p.src || x[0] === p.src || p.kind !== 'kc'); return r.length ? ` · ${pct(r[0][1])}${r[0][2] > 1 ? ` (${r[0][2]} rolls)` : ''}` : ''; };
    return `<div class="clog">
      <div class="hd"><span class="t">Collection Log</span><span class="cnt">Obtained: ${have}/${uniq.size}</span></div>
      <div class="tabs2">${CL.tabs.map((t, i) => `<button class="${t === T ? 'on' : ''}" data-clt="${i}">${esc(t.name)}</button>`).join('')}</div>
      <div class="body"><div class="list">${pages.map(x => { const n = x.items.filter(clGot).length; return `<div class="${n === x.items.length ? 'done' : n ? 'part' : ''} ${x === p ? 'on' : ''} ${x.kind === 'later' ? 'later' : ''}" data-clp="${esc(x.name)}">${esc(x.name)}</div>`; }).join('')}</div>
      <div class="ent"><div class="nm">${esc(p.name)}</div><div class="ln">Obtained: <span style="color:${col}">${g}/${p.items.length}</span></div>
        ${KCN[p.kind] ? `<div class="ln">${esc(KCN[p.kind](p))}: <span>${(p.kind === 'clue' ? (V.clues.opened[p.name.split(' ')[0].toLowerCase()] || 0) : p.kc).toLocaleString()}</span></div>` : ''}
        <div class="items">${p.items.map(id => { const it = CL.items[id]; return `<div class="s ${it ? 'got' : ''}" title="${esc(nm(id))}${it ? `: ${it.n}x, first ${new Date(it.at).toLocaleDateString()}` : ''}${esc(rateT(id))}">${it && it.n > 1 ? `<b>${it.n}</b>` : ''}${ic(id)}</div>`; }).join('')}</div>
        <div class="earn">${clogEarn(p)}</div></div></div></div>
      ${appClogOld()}`;
  }
  // 0.17.0: the same log window for your real account. Which slots you have comes from TempleOSRS (what the account
  // page already reads); the tabs, pages, order and pictures come from the game files, like the buddy's log.
  let gTab = 0, gPage = null;
  function gameClog(ids) {
    if (!CL?.ready) return '<p class="muted">Reading the collection log from the game files…</p>';
    const have = new Set(ids || []), got = (id) => have.has(id);
    const T = CL.tabs[gTab] || CL.tabs[0], pages = T.pages, p = pages.find(x => x.name === gPage) || pages[0]; gPage = p.name;
    const uniq = new Set(CL.tabs.flatMap(t => t.pages.flatMap(x => x.items))), n = [...uniq].filter(got).length;
    const nm = (id) => ICONS[id]?.name || CL.names?.[id] || `Item ${id}`;
    const g = p.items.filter(got).length, col = g === p.items.length ? '#0dc10d' : g ? '#ffff00' : '#ff0000';
    const k = (data.account?.bosses || []).find(b => b.name.toLowerCase().replace(/[^a-z]/g, '') === p.name.toLowerCase().replace(/^the /, '').replace(/[^a-z]/g, '') || b.name.toLowerCase().replace(/[^a-z]/g, '') === p.name.toLowerCase().replace(/[^a-z]/g, ''));
    const clue = p.kind === 'clue' ? (data.account?.clues || []).find(c => p.name.toLowerCase().startsWith(c.name)) : null;
    return `<div class="clog">
      <div class="hd"><span class="t">Collection Log</span><span class="cnt">Obtained: ${n}/${uniq.size}</span></div>
      <div class="tabs2">${CL.tabs.map((t, i) => `<button class="${t === T ? 'on' : ''}" data-gclt="${i}">${esc(t.name)}</button>`).join('')}</div>
      <div class="body"><div class="list">${pages.map(x => { const c = x.items.filter(got).length; return `<div class="${c === x.items.length ? 'done' : c ? 'part' : ''} ${x === p ? 'on' : ''}" data-gclp="${esc(x.name)}">${esc(x.name)}</div>`; }).join('')}</div>
      <div class="ent"><div class="nm">${esc(p.name)}</div><div class="ln">Obtained: <span style="color:${col}">${g}/${p.items.length}</span></div>
        ${k ? `<div class="ln">${esc(k.name)} kills: <span>${k.kills.toLocaleString()}</span></div>` : clue ? `<div class="ln">${esc(p.name.replace(/ Treasure Trails?.*$/, ''))} clues completed: <span>${clue.score.toLocaleString()}</span></div>` : ''}
        <div class="items">${p.items.map(id => `<div class="s ${got(id) ? 'got' : ''}" title="${esc(nm(id))}">${ic(id)}</div>`).join('')}</div></div></div></div>`;
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-gclt]'), pg = e.target.closest('[data-gclp]'); if (!t && !pg) return;
    if (t) { gTab = +t.dataset.gclt; gPage = null; } else gPage = pg.dataset.gclp;
    const l = document.querySelector('#fe-gclog .clog .list'), sc = l?.scrollTop || 0; window.paintGameClog?.(); if (pg) { const l2 = document.querySelector('#fe-gclog .clog .list'); if (l2) l2.scrollTop = sc; }
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-clt]'), pg = e.target.closest('[data-clp]'); if (!t && !pg) return;
    if (t) { clTab = +t.dataset.clt; clPage = null; } else clPage = pg.dataset.clp;
    const sc = $('#bd-clog .clog .list')?.scrollTop || 0; window.Buddy?.paint('clog'); if (pg) { const l = $('#bd-clog .clog .list'); if (l) l.scrollTop = sc; }
  });
  R.clog = (v) => { const first = !CL?.ready && v?.ready; CL = v; if (first) api.invoke('charIcons').then(i => { ICONS = i || ICONS; window.Buddy?.paint(); }); else if (buddyOn()) window.Buddy?.paint(); };
  api.invoke('clog').then(R.clog).catch(() => {});
  function appClogOld() {
    const all = V.skills.flatMap(s => s.gear.map(g => ({ ...g, skill: s.skill }))), got = all.filter(g => g.ok).length;
    return `<section class="card"><div class="ch"><h3>Gear unlocked</h3><small>${got} / ${all.length}</small></div><div class="logg">${all.map(g => `<div class="it ${g.ok ? '' : 'lock'}" title="${esc(iname(g.id))}: ${cap(g.skill)} ${g.req}">${ic(g.id)}</div>`).join('')}</div></section>
`;
  }
  document.addEventListener('click', async (e) => {
    const s = e.target.closest('[data-appsk]'); if (s) { sel = s.dataset.appsk; if (!buddyOn()) showTab('buddy'); window.showBuddySub?.('skills'); return; }
    if (e.target.closest('[data-openclue]')) { const r = await api.invoke('charOpenClue'); if (r?.ok) window.Buddy?.casket?.(r); if (r?.ok) toast(r.rare ? `${(r.rares || [r.rare]).map(iname).join(', ')}! ${r.wearable ? 'Into the log, and unlocked to wear.' : 'Into the log.'}` : `${cap(r.tier)} casket: ${r.worth.toLocaleString()} coins.`); return; }
    if (e.target.closest('[data-cc-go]')) { e.stopPropagation(); openChar('make'); }
  });

  // ---------- Today: Adventurer card switch and character ----------
  function todayFe() {
    const card = $('#q-iron'); if (!card) return;
    card.querySelector('.modetog')?.remove(); $('#q-iron-app')?.classList.add('hidden'); $('#q-iron-body')?.classList.remove('hidden');
    if (mode === 'game') return; // 0.16.0: the In app side of this card lives on Buddy now
    if (!card.querySelector('.modetog')) card.insertAdjacentHTML('afterbegin', `<div class="modetog" role="tablist" aria-label="Which stats"><button data-mode="game" title="Your real OSRS stats, from the hiscores, Wise Old Man and RuneLite">In game</button><button data-mode="app" title="Your character in this app: levels from time seen on Discord, gear you've earned">In app</button></div>`);
    card.querySelectorAll('.modetog button').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
    let app = $('#q-iron-app'); if (!app) { app = document.createElement('div'); app.className = 'fe-info'; app.id = 'q-iron-app'; $('#q-iron-body').after(app); }
    const on = mode === 'app' && !!V;
    // 0.12.1: both sides sit in the same spot on the card (CSS), so switching never changes its size
    app.classList.toggle('hidden', !on); $('#q-iron-body').classList.toggle('hidden', on);
    if (!V) return; // filled in even while hidden, so the card is the same size on both sides
    const g = gearAll(), sk = [...V.skills].sort((a, b) => b.level - a.level || b.mins - a.mins), last = V.last, lastSk = last?.skill && last.skill !== 'combat' ? last.skill : sk[0]?.skill;
    const maxP = V.skills.reduce((a, s) => a + Math.min(1, s.mins / s.to99), 0) / V.skills.length * 100;
    const outfits = (V.outfits || []).filter(o => o.ok), nOut = (V.outfits || []).length || 1;
    const lastFind = V.clues.last?.rare ? V.clues.last : null;
    const goal = (icon, name, right, p, sub) => `<div class="fe-goal${sub ? ' link' : ''}"${sub ? ` data-feapp="${sub}" title="Open Buddy"` : ''}>${icon}<div><div class="t"><b>${name}</b><span>${right}</span></div>${p != null ? pbar(p) : ''}</div></div>`;
    app.innerHTML = `
      <div class="fe-a"><div class="fe-name"><img class="px helm" src="${SK(lastSk || 'attack')}" alt=""><b>${esc(data.account?.rsn || 'Your character')}</b></div>
        <span class="fe-tag">In-app character · ${V.now?.skill ? 'playing now' : last ? 'last played ' + ago(last.at) : 'not seen playing yet'}</span>
        <div class="fe-stats"><div><b>${num(V.total)}</b><span>total</span></div><div><b>${hm(V.played).replace(/ \d+m$/, '')}</b><span>played</span></div><div><b>${V.count99}</b><span>99s</span></div><div><b>${g.got}</b><span>unlocks</span></div></div></div>
      <div class="fe-b">
        ${goal(ic(6568), 'Max cape', `${maxP.toFixed(1)}%`, maxP, 'skills')}
        ${goal(ic(6739), 'Gear unlocked', `${g.got} / ${g.all}`, g.got / Math.max(1, g.all) * 100, 'clog')}
        ${goal(ic(outfits[0]?.items[0].id || 12013), 'Skill outfits', `${outfits.length} / ${nOut}${outfits.length ? ' · ' + outfits.map(o => o.name.split(' ')[0]).join(', ') : ''}`, outfits.length / nOut * 100, 'outfits')}
        ${goal(ic(2801), 'Clue finds', `${opened()} opened · ${findsN()} rare`, null, 'clog')}
      </div>
      <div class="fe-a2"><div class="fe-wk"><div class="wkh">${V.now?.skill ? nowLine() : 'Highest levels'} <span>${V.now?.skill && V.now.since ? 'for ' + hm((Date.now() - V.now.since) / 60e3) : 'from your Discord status'}</span></div><div class="wkg">
        ${sk.slice(0, 4).map(s => `<div><b>${s.level}</b><span>${cap(s.skill).slice(0, 9)}</span></div>`).join('')}
        <div><b>${V.clues.held.length}</b><span>clues held</span></div><div><b>${opened()}</b><span>opened</span></div><div><b>${V.bosses.length}</b><span>bosses</span></div><div><b>${hm(V.bosses.reduce((a, b) => a + b.mins, 0)).replace(/ \d+m$/, '')}</b><span>bossing</span></div></div></div></div>
      <div class="fe-b2"><div class="pet"><div class="petstage">${lastFind ? ic(lastFind.rare, 'px big') : ic(V.clues.held.length ? V.tiers.find(t => t.tier === V.clues.held[0])?.item : 20545, 'px big')}</div>
        <div class="petinfo"><div class="pt"><b>${lastFind ? 'Latest find' : 'Clue scrolls'}</b><span>${findsN()} rare · ${opened()} opened</span></div>
        <div class="pname">${lastFind ? esc(iname(lastFind.rare)) : V.clues.held.length ? `${V.clues.held.length} to open` : 'None yet'}</div>
        <div class="psub">${lastFind ? `${cap(lastFind.tier)} clue · ${ago(lastFind.at)}` : V.clues.held.length ? '<button class="small" data-openclue>Open one</button> or click the scroll on the desktop' : `About one every ${V.everyClue} minutes of play`}</div></div></div></div>`;
  }
  document.addEventListener('click', (e) => { const g = e.target.closest('[data-feapp]'); if (!g) return; e.stopPropagation(); showTab('buddy'); window.showBuddySub?.(g.dataset.feapp); }, true);
  // the character stands on the Adventurer card (and on Adventurer's Overview, the same stage moves there)
  let feM = null, feTurn = 0, feEmote = 0;
  async function mountFeChar() {
    if (!window.Mascot3D) return false;
    const want = mode === 'app' ? 'charModelData' : 'realModelData', buf = await api.invoke(want); if (!buf || want !== (mode === 'app' ? 'charModelData' : 'realModelData')) return !!buf;
    const el = $('#char3d'); el.querySelectorAll('canvas').forEach(c => c.remove()); el.classList.remove('failed'); el.classList.add('m3');
    unmountFeChar(true);
    const st = $('#fe-stage'), h = Math.max(200, Math.min(320, (st?.clientHeight || 260) - 6)), w = Math.max(150, Math.min(220, st?.clientWidth || 180));
    Mascot3D.SIZES.FE = [w, h];
    try { feM = Mascot3D.create(el, buf, { look: 'smooth', size: 'FE', face: 20 }); feM.play('idle'); } catch { return false; }

    const calm = () => document.body.classList.contains('calm');
    feEmote = setInterval(() => { if (!feM || calm() || document.hidden || $('#fe-stage')?.classList.contains('has-custom')) return; const n = ['wave', 'yes', 'dance', 'yawn', 'flex'].filter(x => feM.has(x)); if (n.length) feM.play(n[Math.floor(Math.random() * n.length)], { repeat: false, done: () => feM?.play('idle') }); }, 14000);
    // 0.13.0: no spinning unless Settings › Mascot › Turn slowly is on; drag him to turn him
    el._face = 20; const slow = (await api.invoke('mascot'))?.mascot?.turn === true;
    if (slow) feTurn = setInterval(() => { if (!feM || calm() || document.hidden || el._drag) return; let f = (el._face + 2 + 540) % 360 - 180; el._face = f; feM.set({ face: f }); }, 90);
    dragTurn(el, () => feM);
    return true;
  }
  function unmountFeChar(keep) { clearInterval(feTurn); clearInterval(feEmote); if (feM) { feM.dispose(); feM = null; } if (!keep) $('#char3d')?.classList.remove('m3'); }
  // drag left / right to turn the character (works on any stage that holds a Mascot3D view)
  function dragTurn(el, get) {
    if (el._dragOn) return; el._dragOn = true; let x0 = null, f0 = 0;
    el.addEventListener('pointerdown', (e) => { if (!get() || e.button !== 0) return; x0 = e.clientX; f0 = el._face || 0; el._drag = false; });
    el.addEventListener('pointermove', (e) => { if (x0 == null) return; const dx = e.clientX - x0; if (!el._drag && Math.abs(dx) < 4) return;
      if (!el._drag) { el._drag = true; try { el.setPointerCapture(e.pointerId); } catch {} el.style.cursor = 'grabbing'; }
      const f = ((f0 + dx * 1.2 + 540) % 360 + 360) % 360 - 180; el._face = f; get()?.set({ face: f }); });
    const up = () => { x0 = null; el.style.cursor = ''; setTimeout(() => { el._drag = false; }, 0); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.title = el.title || 'Drag to turn';
  }
  window.dragTurn = dragTurn;
  // 0.13.0: the app's own picture (top-left, the tray and the window) is your character's head, drawn from the game files
  // 0.17.0: the head is found in the picture instead of cut from a fixed spot, so it's centred whatever he holds or wears,
  // and drawn bigger and sharper (96px). headShot() is also used by the Today buddy card.
  async function headShot(buf, out = 96, face = 15) {
    if (!buf || !window.Mascot3D) return null;
    Mascot3D.SIZES.HEAD = [720, 720];
    const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(host);
    try {
      const h = Mascot3D.create(host, buf, { look: 'smooth', size: 'HEAD', face }); await new Promise(r => setTimeout(r, 300));
      const cv = h.canvas, W = cv.width, H = cv.height, c1 = document.createElement('canvas'); c1.width = W; c1.height = H;
      const g1 = c1.getContext('2d'); g1.drawImage(cv, 0, 0); const px = g1.getImageData(0, 0, W, H).data; h.dispose();
      const on = (x, y) => px[(y * W + x) * 4 + 3] > 40;
      const runAt = (y, x0) => { if (!on(x0, y)) return null; let a = x0, b = x0; while (a > 0 && on(a - 1, y)) a--; while (b < W - 1 && on(b + 1, y)) b++; return [a, b]; };
      // 1. his middle: the widest run of pixels over the lower half of the picture is his body (not a staff, which is thin)
      let cx = W / 2, best = 0;
      for (let y = Math.round(H * 0.3); y < Math.round(H * 0.8); y += 3) for (let x = 0; x < W;) { if (!on(x, y)) { x++; continue; } const a = x; while (x < W && on(x, y)) x++; if (x - a > best) { best = x - a; cx = (a + x) / 2; } }
      cx = Math.round(cx);
      // 2. the top of his head: the first row, from the top, that has pixels right above his middle
      let top = -1; for (let y = 0; y < H && top < 0; y++) for (let x = cx - Math.round(W * 0.02); x <= cx + Math.round(W * 0.02); x++) if (on(x, y)) { top = y; break; }
      if (top < 0) return null;
      // 3. his feet: the last row with pixels under his middle. A head is about a seventh of his height.
      let feet = H - 1; for (let y = H - 1; y > top; y--) { let hit = false; for (let x = cx - Math.round(W * 0.08); x <= cx + Math.round(W * 0.08); x++) if (on(x, y)) { hit = true; break; } if (hit) { feet = y; break; } }
      const tall = feet - top, size = tall * 0.21, sy = top - tall * 0.012;
      let sumX = 0, nX = 0; for (let y = Math.round(top + tall * 0.03); y < top + tall * 0.11; y++) { const r = runAt(y, cx); if (r) { sumX += (r[0] + r[1]) / 2; nX++; } }
      const hx = nX ? sumX / nX : cx;
      const c2 = document.createElement('canvas'); c2.width = c2.height = out; const g2 = c2.getContext('2d'); g2.imageSmoothingQuality = 'high';
      g2.drawImage(c1, hx - size / 2, sy, size, size, 0, 0, out, out);
      return c2.toDataURL();
    } catch { return null; } finally { host.remove(); }
  }
  let headFor = null;
  async function brandHead(buf, key) {
    if (!buf || headFor === key) return; headFor = key;
    const url = await headShot(buf, 96); if (!url) return;
    const b = $('#brand img'); if (b) b.src = url; window.BBHead = url; document.dispatchEvent(new CustomEvent('bb-head', { detail: url })); api.invoke('brandIcon', url);
  }
  window.headShot = headShot;
  window.mountFeChar = mountFeChar; window.unmountFeChar = unmountFeChar; window.brandHead = brandHead;

  // ---------- Today: My character card ----------
  function charCard() {
    const box = $('#cc-body'); if (!box || !V) return;
    const cur = V.now?.skill && V.now.skill !== 'combat' ? V.now.skill : V.last?.skill && V.last.skill !== 'combat' ? V.last.skill : [...V.skills].sort((a, b) => b.mins - a.mins)[0]?.skill || 'woodcutting';
    const s = V.skills.find(x => x.skill === cur), nx = V.skills.flatMap(x => x.gear.filter(g => !g.ok).map(g => ({ ...g, skill: x.skill, level: x.level, gap: g.req - x.level }))).sort((a, b) => a.gap - b.gap)[0];
    $('#cc-ico').src = SK(cur);
    box.innerHTML = `<div class="cc"><div class="ccs"><b>${cap(cur)} ${s.level}</b>${pbar(s.level >= 99 ? 100 : (s.mins - s.from) / Math.max(1, s.mins - s.from + s.next) * 100)}<small>${s.level < 99 ? `${hm(s.next)} of play to ${s.level + 1}` : 'Maxed'} · ${hm(s.mins)} so far</small></div>
      ${nx ? `<div class="ccs"><b>Next unlock</b><span>${ic(nx.id)} ${esc(iname(nx.id))} at ${cap(nx.skill)} ${nx.req} (you're ${nx.level})</span></div>` : ''}
      <div class="ccs"><b>Now</b><span>${nowLine()}</span></div></div>`;
  }

  // ---------- Today: cards you can arrange ----------
  const mods = $('#mods'), DEF = mods ? [...mods.children].map(m => ({ id: m.dataset.id, w: +m.dataset.w, hidden: m.hasAttribute('hidden') })) : [];
  const layoutNow = () => [...mods.children].map(m => ({ id: m.dataset.id, w: +m.dataset.w, hidden: m.hidden }));
  function applyLayout(L) {
    if (!mods) return;
    const seen = new Set(); L = (L || DEF).map(x => (x.id === 'daily' || x.id === 'weekly' || x.id === 'chores') ? { ...x, id: 'timers' } : x) // 0.15.0: chores live in the Timers card now.filter(x => !seen.has(x.id) && seen.add(x.id));
    window.BBPanels?.ensure(L); // 0.17.0: panels you added (a skill, a boss, raids, clues...) are made before they're placed
    for (const x of L) { const m = mods.querySelector(`.mod[data-id="${x.id}"]`); if (!m) continue; m.dataset.w = x.w; m.hidden = !!x.hidden; m.querySelector('[data-mwide]').textContent = x.w === 2 ? 'Width: full' : 'Width: half'; mods.appendChild(m); }
    paintHidden();
  }
  function paintHidden() {
    const h = [...mods.children].filter(m => m.hidden && !(document.body.classList.contains('friend') && m.hasAttribute('data-owner')));
    $('#hiddenlist').innerHTML = h.map(m => `<button class="small ghost" data-mshow="${m.dataset.id}">+ ${esc(m.dataset.name)}</button>`).join('');
    $('#hiddenlist').classList.toggle('arr-only', true);
  }
  const saveLayout = () => api.invoke('todayLayout', layoutNow());
  if (mods) {
    api.invoke('todayLayout').then(applyLayout);
    $('#arrange').addEventListener('click', () => { const on = document.body.classList.toggle('arr'); $('#arrange').textContent = on ? 'Done' : 'Arrange'; $('#arr-reset').classList.toggle('hidden', !on); });
    $('#arr-reset').addEventListener('click', async () => { await api.invoke('todayLayout', 'reset'); applyLayout(DEF); toast('Back to the default layout.'); });
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-mshow],[data-mhide],[data-mup],[data-mdn],[data-mwide]'); if (!b) return;
      e.stopPropagation();
      if (b.dataset.mshow) { const m = mods.querySelector(`.mod[data-id="${b.dataset.mshow}"]`); m.hidden = false; paintHidden(); saveLayout(); m.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (m.dataset.id === 'char') charCard(); return; }
      const m = b.closest('.mod'); if (!m) return;
      if ('mhide' in b.dataset) { m.hidden = true; paintHidden(); }
      if ('mup' in b.dataset) { let p = m.previousElementSibling; while (p && p.hidden) p = p.previousElementSibling; if (p) mods.insertBefore(m, p); }
      if ('mdn' in b.dataset) { let n = m.nextElementSibling; while (n && n.hidden) n = n.nextElementSibling; if (n) mods.insertBefore(n, m); }
      if ('mwide' in b.dataset) { m.dataset.w = m.dataset.w === '2' ? '1' : '2'; b.textContent = m.dataset.w === '2' ? 'Width: full' : 'Width: half'; }
      saveLayout();
    }, true);
    let dragEl = null;
    const bindMod = (m) => {
      const g = m.querySelector('.grip'); if (!g || g.draggable) return; g.draggable = true;
      g.addEventListener('dragstart', (e) => { dragEl = m; m.classList.add('drag'); e.dataTransfer.setData('text/plain', m.dataset.id); });
      g.addEventListener('dragend', () => { m.classList.remove('drag'); dragEl = null; });
      m.addEventListener('dragover', (e) => { if (!dragEl || dragEl === m) return; e.preventDefault(); m.classList.add('over'); });
      m.addEventListener('dragleave', () => m.classList.remove('over'));
      m.addEventListener('drop', (e) => { e.preventDefault(); m.classList.remove('over'); if (!dragEl || dragEl === m) return; const r = m.getBoundingClientRect();
        const after = (e.clientY - r.top) > r.height / 2 || (e.clientX - r.left) > r.width / 2; mods.insertBefore(dragEl, after ? m.nextSibling : m); saveLayout(); });
    };
    [...mods.children].forEach(bindMod);
    window.BBMods = { bindMod, save: saveLayout, paintHidden };
  }

  // ---------- Character tab: make him ----------
  const PARTS = [['hair', 'Hair', 0], ['jaw', 'Beard', 1], ['torso', 'Torso', 2], ['arms', 'Arms', 3], ['hands', 'Hands', 4], ['legs', 'Legs', 5], ['boots', 'Feet', 6]];
  const DEFK = { m: { hair: 5, jaw: 10, torso: 18, arms: 26, hands: 33, legs: 36, boots: 42 }, f: { hair: 45, jaw: -1, torso: 56, arms: 61, hands: 67, legs: 70, boots: 79 } };
  const CNAMES = [['hair', 'Hair'], ['torso', 'Torso'], ['legs', 'Legs'], ['boots', 'Feet'], ['skin', 'Skin']];
  // 0.12.1: colour names, in the order of the game's colour lists (the newer ones as Fashionscape lists them)
  const CLIST = ['Khaki', 'Charcoal', 'Crimson', 'Navy', 'Straw', 'Beige', 'Red', 'Blue', 'Green', 'Yellow', 'Purple', 'Orange', 'Rose', 'Mint', 'Turquoise', 'Jade', 'Black', 'Grey', 'Cream', 'Peach', 'Lavender', 'Bright blue', 'Pink', 'Coral', 'Rust', 'Pale green', 'Teal', 'Violet', 'Light pink'];
  const COLN = {
    hair: ['Dark brown', 'White', 'Light grey', 'Dark grey', 'Apricot', 'Straw', 'Light brown', 'Brown', 'Turquoise', 'Green', 'Ginger', 'Magenta', 'Black', 'Grey', 'Beige', 'Peach', 'Light blue', 'Royal blue', 'Pink', 'Red', 'Dark red', 'Mint', 'Pine', 'Purple', 'Lilac', 'Navy', 'Crimson', 'Yellow', 'Plum', 'Teal'],
    torso: CLIST, legs: ['Jade', ...CLIST.filter(x => x !== 'Jade')],
    boots: ['Brown', 'Khaki', 'Ashen', 'Dark', 'Terracotta', 'Grey'],
    skin: ['Pale', 'Light', 'Tan', 'Olive', 'Brown', 'Dark brown', 'Very dark', 'Fair', 'Green', 'Black', 'White', 'Cyan', 'Purple', 'Red']
  };
  const female = () => !!(look || V?.look)?.female;
  // him / her everywhere the character is mentioned
  function pronouns() { const f = female(), w = { him: f ? 'her' : 'him', his: f ? 'her' : 'his', he: f ? 'she' : 'he' };
    document.querySelectorAll('[data-pr]').forEach(e => { e.textContent = w[e.dataset.pr] || e.textContent; }); }
  let K = null, look = null, saved = null, preM = null, preT = 0, preSpin = 0, preN = 0;
  const kitsFor = (part, female) => K.kits.filter(([, p]) => p === part + (female ? 7 : 0)).map(([id]) => id);
  async function charTab() {
    if (!K) { const r = await api.invoke('charKits'); if (!r?.ok) { $('#cre-pv').innerHTML = `<p class="muted small">${esc(r?.msg || "Couldn't read the game files.")}</p>`; return; } K = r; }
    if (!look) { saved = JSON.parse(JSON.stringify(K.look || { female: false, kits: {}, colors: {} })); if (!saved.female && saved.kits?.jaw === -1) saved.kits.jaw = 14; look = JSON.parse(JSON.stringify(saved)); }
    paintCre(); paintEq(); preview();
  }
  function paintCre() {
    const f = !!look.female, s = f ? 'f' : 'm';
    document.querySelectorAll('#cre-sex button').forEach(b => b.classList.toggle('on', b.dataset.s === s));
    // 0.12.1: dropdowns instead of arrows. The game has no names for the styles, so they're Option 1, 2, …
    $('#cre-opts').innerHTML = PARTS.map(([k, n, p]) => { const list = kitsFor(p, f), cur = look.kits[k] ?? DEFK[s][k], none = k === 'jaw';
      if (!list.length && !none) return '';
      // 0.13.0: a man with no beard kit shows a hole under the chin; the game's clean-shaven chin is kit 14
      const shave = none && !f, rest = shave ? list.filter(id => id !== 14) : list;
      const opts = (shave ? [`<option value="14">Clean shaven</option>`] : none ? [`<option value="-1">None</option>`] : []).concat(rest.map((id, i) => `<option value="${id}">Option ${i + 1}</option>`));
      if (cur >= 0 && !list.includes(cur)) opts.push(`<option value="${cur}">Yours</option>`);
      return `<span class="lb">${k === 'jaw' && f ? 'Jaw' : n}</span><select data-kitsel="${k}" aria-label="${n}">${opts.join('')}</select>`; }).join('');
    PARTS.forEach(([k]) => { const el = document.querySelector(`[data-kitsel="${k}"]`); if (el) el.value = String(look.kits[k] ?? DEFK[s][k]); });
    $('#cre-cols').innerHTML = CNAMES.map(([k, n]) => { const L = K.colors[k] || [], i = Math.min(L.length - 1, look.colors[k] | 0);
      return `<span class="lb">${n}</span><span class="cs"><i style="background:${L[i]?.[1] || '#000'}"></i><select data-colsel="${k}" aria-label="${n} colour">${L.map((c, j) => `<option value="${j}" ${j === i ? 'selected' : ''}>${esc(COLN[k]?.[j] || `Colour ${j + 1}`)}</option>`).join('')}</select></span>`; }).join('');
    pronouns();
    const dirty = JSON.stringify(look) !== JSON.stringify(saved);
    $('#cre-save').disabled = !dirty && V?.made; $('#cre-undo').disabled = !dirty;
    $('#cre-note').textContent = V?.made ? (dirty ? 'Not saved yet.' : 'Saved. The desktop and the Adventurer card use this look.') : K.real?.source ? 'Starting from your real look (Fashionscape). Change anything, then save.' : 'Pick a look, then save.';
  }
  function preview() {
    clearTimeout(preT); const n = ++preN;
    $('#cre-pv').classList.add('busy');
    preT = setTimeout(async () => {
      const r = await api.invoke('charPreview', look); if (n !== preN) return; $('#cre-pv').classList.remove('busy');
      if (!r?.ok || !r.data) { $('#cre-pv').innerHTML = `<p class="muted small">${esc(r?.msg || "Couldn't build the preview.")}</p>`; return; }
      $('#cre-pv').querySelectorAll('p').forEach(p => p.remove());
      clearInterval(preSpin); if (preM) preM.dispose();
      try { preM = Mascot3D.create($('#cre-pv'), r.data, { look: 'smooth', size: 'L', face: 0 }); preM.play('idle'); } catch { return; }
      const pv = $('#cre-pv'); pv._face = 0; dragTurn(pv, () => preM);
    }, 300);
  }
  document.addEventListener('click', async (e) => {
    const sx = e.target.closest('#cre-sex button'); if (sx) { const f = sx.dataset.s === 'f'; if (f !== !!look.female) { look.female = f; look.kits = { ...DEFK[sx.dataset.s] }; paintCre(); preview(); } return; }
    if (e.target.closest('#cre-save')) { const r = await api.invoke('charLook', look); if (r?.ok) { saved = JSON.parse(JSON.stringify(r.look)); look = JSON.parse(JSON.stringify(r.look)); V = r.view; paintCre(); toast('Character saved.'); setTimeout(() => window.TodayAvatar?.remount?.(), 800); } return; }
    if (e.target.closest('#cre-undo')) { look = JSON.parse(JSON.stringify(saved)); paintCre(); preview(); return; }
    if (e.target.closest('#cre-real')) { if (!K.real?.source) { toast('No Fashionscape look found in RuneLite. Turn on the Fashionscape plugin and log in once.'); return; } look = { female: K.real.female, kits: { ...K.real.kits }, colors: { ...K.real.colors } }; paintCre(); preview();
      toast(`Copied your body and colours from the game${K.real.filled?.length ? ' (your helmet hides your hair, so it uses the last hair seen)' : ''}. Gear isn't copied.`); }
  });

  document.addEventListener('change', (e) => {
    const k = e.target.closest('[data-kitsel]'); if (k && look) { look.kits[k.dataset.kitsel] = +k.value; paintCre(); preview(); return; }
    const c = e.target.closest('[data-colsel]'); if (c && look) { look.colors[c.dataset.colsel] = +c.value; paintCre(); preview(); }
  });

  // ---------- Character tab: dress him / her (the idle look), with search ----------
  // 0.12.1: laid out like the game's Worn Equipment tab, with the game's own slot pictures
  const SLOTS = [null, ['Head', 0, 'head'], null, ['Cape', 1, 'cape'], ['Neck', 2, 'neck'], ['Ammo', 13, 'ammo'], ['Weapon', 3, 'weapon'], ['Body', 4, 'body'], ['Shield', 5, 'shield'],
    null, ['Legs', 7, 'legs'], null, ['Hands', 9, 'hands'], ['Feet', 10, 'feet'], ['Ring', 12, 'ring']];
  const SPR = (n) => `../assets/osrs/slots/${n}.png`;
  const CH = ['All', 'Weapons', 'Armour', 'Skilling', 'Outfits', 'Capes and jewellery', 'Skill capes', 'Quests and diaries', 'Holidays', 'Clue finds', 'Collection log'];
  const SKILLING = /axe|pickaxe|lumberjack|prospector|angler|harpoon|net|chef|cooking/i;
  let wsel = 3, q = '', chip = 'All', worn = null, eqT = 0;
  const inChip = (u) => { const n = iname(u.id); return chip === 'All' || (chip === 'Weapons' && u.slot === 3 && !SKILLING.test(n)) || (chip === 'Armour' && [0, 4, 5, 7, 9, 10].includes(u.slot) && !SKILLING.test(n) && !/clue/.test(u.why))
    || (chip === 'Skilling' && SKILLING.test(n)) || (chip === 'Capes and jewellery' && [1, 2, 12].includes(u.slot)) || (chip === 'Clue finds' && /clue/.test(u.why))
    || (chip === 'Outfits' && (V.outfits || []).some(o => o.name === u.why)) || (chip === 'Skill capes' && / 99$/.test(u.why)) || (chip === 'Holidays' && u.why === 'Holiday')
    || (chip === 'Quests and diaries' && accIds().has(u.id)) || (chip === 'Collection log' && !!CL?.tabs?.some(t => t.pages.some(p => p.name === u.why))); };
  const accIds = () => new Set(['quests', 'diaries', 'ca'].flatMap(k => (V.account?.[k] || []).map(r => r.id)));
  function paintEq() {
    if (!V || !$('#eq-worn')) return;
    if (!worn) worn = (V.idle || Array(14).fill(-1)).slice();
    $('#eq-chips').innerHTML = CH.map(c => `<button class="${c === chip ? 'on' : ''}" data-eqchip="${c}">${c}</button>`).join('');
    $('#eq-worn').innerHTML = SLOTS.map(x => { if (!x) return '<span></span>'; const [n, id, spr] = x;
      return `<button type="button" class="sl ${worn[id] > 0 ? '' : 'empty'} ${id === wsel && !q && chip === 'All' ? 'sel' : ''}" data-eqslot="${id}" title="${n}${worn[id] > 0 ? ': ' + esc(iname(worn[id])) : ''}" aria-label="${n}">${worn[id] > 0 ? ic(worn[id]) : `<img class="spr" src="${SPR(spr)}" alt="">`}</button>`; }).join('');
    $('#eq-sum').innerHTML = `${SLOTN[wsel] || 'Slot'}: <b>${worn[wsel] > 0 ? esc(iname(worn[wsel])) : 'Nothing'}</b>`;
    const L = V.unlocks.filter(u => q ? (iname(u.id) + ' ' + u.why).toLowerCase().includes(q) : chip !== 'All' ? true : u.slot === wsel).filter(inChip);
    $('#eq-slname').textContent = q ? `${L.length} unlocked match "${q}"` : chip !== 'All' ? `${chip}: ${L.length}` : SLOTN[wsel] || 'Slot';
    $('#eq-list').innerHTML = L.length ? L.map(u => `<div class="eqi ${worn[u.slot] === u.id ? 'on' : ''}" data-eqid="${u.id}" data-eqs="${u.slot}">${ic(u.id)}<div>${esc(iname(u.id))}<small>${SLOTN[u.slot] || ''} · ${esc(u.why)}</small></div><span class="st">${worn[u.slot] === u.id ? 'Take off' : 'Wear'}</span></div>`).join('')
      : `<div class="muted small">${q || chip !== 'All' ? 'Nothing unlocked matches.' : 'Nothing unlocked for this slot yet. Play and it fills up.'}</div>`;
    paintOutfits(); paintDesk(); pronouns();
  }
  // skilling outfits: time in their area
  function paintOutfits() {
    const box = $('#outfits'); if (!box || !V?.outfits) return;
    // 0.21.0: grouped (skilling, minigames and guilds, Graceful colours); defenders come one at a time
    const card = (o) => { const p = Math.min(100, o.have / o.need * 100);
      return `<div class="oc ${o.ok || o.got ? '' : 'lock'}"><div class="nm"><img class="px" src="${SK(o.skill === 'combat' ? 'attack' : o.skill)}" alt="">${esc(o.name)}</div><div class="r">${o.items.map((x, i) => `<span title="${esc(iname(x.id))}" class="${o.step && i >= o.got ? 'off' : ''}">${ic(x.id)}</span>`).join('')}</div>
        <div class="why">${o.step ? `one every ${o.step} min in ${esc(o.where)}` : `${hm(o.need)} of ${esc(o.where)}`}</div>${pbar(p)}
        ${o.ok ? '<span class="ok">Unlocked</span> <span class="small muted">· every piece can be worn</span>' : o.step && o.got ? `<span class="small muted">${o.got} of ${o.items.length} · next in ${hm(o.step - o.have % o.step)}</span>` : `<span class="small muted">${hm(o.have)} so far · ${hm(o.need - o.have)} to go</span>`}</div>`; };
    const G = [['Skilling outfits', o => o.group === 'old' || o.group === 'skill'], ['Minigames and guilds', o => o.group === 'mini'], ['Graceful colours, after the first Graceful set', o => o.group === 'graceful']];
    box.innerHTML = G.map(([t, f]) => { const L = V.outfits.filter(f); return L.length ? `<div class="ogh">${t} <small>${L.filter(o => o.ok).length} / ${L.length}</small></div>${L.map(card).join('')}` : ''; }).join('');
  }
  // which one stands on the desktop (the same setting as Settings › Appearance › Mascot)
  let desk = null;
  function paintDesk() { document.querySelectorAll('#dk-pick [data-mz-kind]').forEach(b => b.classList.toggle('on', b.dataset.mzKind === desk)); }
  api.invoke('mascot').then(v => { desk = v?.mascot?.kind || 'char'; paintDesk(); }).catch(() => {});
  const oldMz = R.mascot; R.mascot = (v) => { oldMz?.(v); if (v?.mascot) { desk = v.mascot.kind || 'char'; paintDesk(); } };
  document.addEventListener('click', async (e) => { const b = e.target.closest('#dk-pick [data-mz-kind]'); if (!b) return; e.stopPropagation(); desk = b.dataset.mzKind; paintDesk();
    const r = await api.invoke('setMascot', { kind: desk }); if (r?.view) R.mascot(r.view); if (r?.ok === false && r.msg) toast(r.msg); else toast(desk === 'osrs' ? 'Your real look is on the desktop.' : 'Your character is on the desktop.'); }, true);
  document.addEventListener('click', (e) => {
    const c = e.target.closest('[data-eqchip]'); if (c) { chip = c.dataset.eqchip; paintEq(); return; }
    const s = e.target.closest('[data-eqslot]'); if (s) { wsel = +s.dataset.eqslot; q = ''; $('#eq-q').value = ''; chip = 'All'; paintEq(); return; }
    const it = e.target.closest('[data-eqid]'); if (it) { const id = +it.dataset.eqid, sl = +it.dataset.eqs; if (e.detail > 1) return; worn[sl] = worn[sl] === id ? -1 : id; paintEq(); saveIdle(); }
  });
  $('#eq-q')?.addEventListener('input', (e) => { q = e.target.value.trim().toLowerCase(); paintEq(); });

  // 0.16.0: Make, Equipment (dress) and Outfits are tabs of the Buddy page
  const CHMAP = { make: 'make', dress: 'gear', outfits: 'outfits' };
  function openChar(k = 'make') { showTab('buddy'); window.showBuddySub?.(CHMAP[k] || k); }
  const charOpen = () => buddyOn() && ['make', 'gear', 'outfits'].includes(bsub());
  window.openChar = openChar; window.onCharSettings = () => { if (charOpen()) charTab(); }; window.charTab = charTab;
  document.addEventListener('click', (e) => { const g = e.target.closest('[data-chgo]'); if (g) { e.preventDefault(); e.stopPropagation(); openChar(g.dataset.chgo); } }, true);
  // double-click a worn item (or a worn one in the list) to take it off
  document.addEventListener('dblclick', (e) => {
    const sl = e.target.closest('#eq-worn [data-eqslot]'), it = e.target.closest('#eq-list [data-eqid]');
    const slot = sl ? +sl.dataset.eqslot : it && worn?.[+it.dataset.eqs] === +it.dataset.eqid ? +it.dataset.eqs : null;
    if (slot == null || !worn || !(worn[slot] > 0)) return;
    const was = worn[slot]; worn[slot] = -1; paintEq(); saveIdle(); toast(`Took off ${iname(was)}.`);
  });
  function saveIdle() { clearTimeout(eqT); eqT = setTimeout(async () => { const r = await api.invoke('charIdle', worn); if (r?.view) V = r.view; setTimeout(() => window.TodayAvatar?.remount?.(), 1500); }, 600); }

  // ---------- data ----------
  R.char = (v) => { if (!v) return; V = v; todayFe(); charCard(); if (charOpen()) paintEq(); window.Buddy?.onChar?.(v); };
  Promise.all([api.invoke('char'), api.invoke('charIcons')]).then(([v, icons]) => { ICONS = icons || {}; R.char(v); onIronSub(curSub()); window.Buddy?.paint(); });
  // 0.16.0: what the Buddy page (buddy.js) draws with
  // ---------- 0.21.0: Buddy › Unlocks (loot keys, mega rares, skill capes, holidays, quests and diaries) ----------
  function appUnlocks() {
    const k = V.keys || { n: 0 }, H = V.holidays || { list: [] }, A = V.account || {};
    const megaRow = (m) => `<div class="mg ${m.got ? 'got' : ''}" title="${esc(iname(m.id))}">${ic(m.id)}<div><div>${esc(iname(m.id).replace(' (uncharged)', ''))}</div><small>${esc(m.page || '')}</small></div><span class="r">${m.got ? '<b class="ok">Got it</b>' : m.per ? `1 in ${num(m.per)}${m.mins ? `<br>~${num(Math.round(m.per * m.mins / 60))} h there` : ''}` : ''}</span></div>`;
    const clue = (m) => /Treasure Trails/.test(m.page || '');
    const keys = `<section class="card"><div class="ch"><h3>Buddy loot keys</h3><small>one for every hour at bosses and raids · ${k.mega ? `1 in ${k.mega}` : ''} for a mega rare, else a boss or raid unique</small></div>
      <div class="keyrow"><div class="keyb">🗝️<b>${k.n}</b></div><div class="small muted">${k.n ? `You have ${k.n} key${k.n > 1 ? 's' : ''} to open.` : 'No keys yet.'} Next key in ${hm(k.next)} of bossing. Opened ${k.opened || 0}${k.megas ? ` · ${k.megas} mega rare${k.megas > 1 ? 's' : ''}` : ''}. Real drops still roll as they do.</div>
      <button data-openkey ${k.n ? '' : 'disabled'}>Open a key</button></div></section>`;
    const mega = `<section class="card"><div class="ch"><h3>Mega rares</h3><small>the chase list, at real rates · hours = average time Discord needs to see you there for one</small></div>
      <div class="mega">${(V.mega || []).filter(m => !clue(m)).map(megaRow).join('')}</div><div class="ogh">From clue caskets</div><div class="mega">${(V.mega || []).filter(clue).map(megaRow).join('')}</div></section>`;
    const n99 = (V.capes || []).filter(c => c.level >= 99).length;
    const capes = `<section class="card"><div class="ch"><h3>Skill capes</h3><small>99 in app gives the cape and its hood · trimmed once you have a second 99 · every 99 gives the Max cape</small></div>
      <div class="capeg">${(V.capes || []).map(c => `<div class="cc ${c.level >= 99 ? '' : 'lock'}">${ic(c.level >= 99 && n99 >= 2 ? c.trim : c.cape)}<span>${cap(c.skill)}</span><small>${c.level >= 99 ? '99 ✓' : c.level}</small></div>`).join('')}
      <div class="cc ${n99 && n99 === (V.capes || []).length ? '' : 'lock'}">${ic(13280)}<span>Max cape</span><small>${n99} / ${(V.capes || []).length}</small></div></div></section>`;
    const hol = `<div class="holg">${H.list.map(h => `<section class="card holc ${h.live ? 'hon' : ''}"><div class="ch"><h3>${esc(h.name)}</h3><span class="pill ${h.live ? '' : 'off'}">${h.live ? 'ON NOW' : esc(h.when)}</span></div>
      <div class="small muted">${h.live ? `${hm(h.mins)} played this ${esc(h.when === 'December' ? 'month' : h.when === 'October' ? 'month' : 'week')}` : `Comes back every year · ${esc(h.when)}`}</div>
      ${h.items.map(it => `<div class="hi">${ic(it.ids[0])}<div><div>${esc(it.name)}</div><small>${esc(it.how)}</small></div>${it.got ? '<span class="ok">Unlocked</span>' : h.live && it.need ? `<span class="to">${hm(Math.max(0, it.need - h.mins))} to go</span>` : '<span class="to">locked</span>'}</div>`).join('')}
      ${h.key === 'xmas' && H.crackers ? `<div class="cracker">${ic(962)}<div><b>Christmas cracker</b><div class="small muted">Pull it for a partyhat, colour picked at random.</div></div><button data-pullcracker>Pull</button></div>` : ''}</section>`).join('')}</div>
      <p class="small muted">Holiday items are handed out during the holiday, by this PC's date. Missed one? It comes back next year. Unlocked items stay.</p>`;
    const row = (r, name, src) => `<tr class="${r.ok ? '' : 'lk'}"><td>${ic(r.id)}</td><td>${esc(name)}</td><td class="muted">${esc(src)}</td><td>${r.ok ? '<span class="ok">Unlocked</span>' : 'not yet'}</td></tr>`;
    const acc = `<section class="card"><div class="ch"><h3>Quest, diary and combat achievement rewards</h3><small>${A.synced ? 'from your real account, read through WikiSync' : 'turn on the WikiSync plugin in RuneLite so the app can see your quests and diaries'}</small></div>
      <div class="cards2"><div><div class="ogh">Quests</div><table class="qt">${(A.quests || []).map(r => row(r, iname(r.id), r.quest)).join('')}</table></div>
      <div><div class="ogh">Achievement diaries</div><table class="qt">${(A.diaries || []).map(r => row(r, iname(r.id), r.tier ? `${r.area} ${['', 'easy', 'medium', 'hard', 'elite'][r.tier]}` : r.area)).join('')}</table>
      <div class="ogh">Combat achievements${A.caPoints != null ? ` <small>${num(A.caPoints)} points</small>` : ''}</div><table class="qt">${(A.ca || []).map(r => row(r, iname(r.id), `${r.tier} (${num(r.need)} points)`)).join('')}</table></div></div></section>`;
    return keys + mega + capes + `<section class="card"><div class="ch"><h3>Holidays</h3></div>${hol}</section>` + acc;
  }
  document.addEventListener('click', async (e) => {
    if (e.target.closest('[data-openkey]')) { const r = await api.invoke('charOpenKey'); if (!r?.ok) return toast(r?.msg || 'No key.');
      toast(r.mega ? `MEGA RARE! ${iname(r.id)}! Into the log${r.wearable ? ', and unlocked to wear' : ''}.` : r.id ? `${iname(r.id)} from the chest.${r.fresh ? ' New log slot!' : ''}` : 'The chest was empty.'); window.Buddy?.paint('unlocks'); }
    if (e.target.closest('[data-pullcracker]')) { const r = await api.invoke('charPullCracker'); if (r?.ok) { toast(`Bang! A ${iname(r.id)}.`); window.Buddy?.paint('unlocks'); } }
  });
  window.BuddyParts = { appUnlocks, gameClog, get V() { return V; }, get CL() { return CL; }, get ICONS() { return ICONS; }, appOverview, appSkills, appBosses, appClog, clueTiers, ic, iname, hm, cap, SK, pbar, female, gearAll, opened, findsN, nowLine, charTab, paintEq, paintOutfits };
  const oldAcc = R.account; R.account = (v) => { oldAcc?.(v); todayFe(); };
  todayFe();
  setTimeout(() => window.TodayAvatar?.remount?.(), 50);
})();
