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
  let V = null, ICONS = {}, mode = 'game';
  try { mode = localStorage.getItem('bb.feMode') === 'app' ? 'app' : 'game'; } catch {}
  const ic = (id, cls = 'px') => ICONS[id] ? `<img class="${cls}" src="${ItemIcon.draw(ICONS[id], id)}" alt="${esc(ICONS[id].name || '')}">` : '';
  const iname = (id) => ICONS[id]?.name || `Item ${id}`;
  const real = () => Object.fromEntries((data.account?.skills || []).map(s => [s.skill, s.level]));

  // ---------- In game / In app switch (Today's Adventurer card and the Adventurer page share it) ----------
  function setMode(m) {
    mode = m; try { localStorage.setItem('bb.feMode', m); } catch {}
    document.querySelectorAll('.modetog button, #fe-mode button').forEach(b => b.classList.toggle('on', (b.dataset.mode || b.dataset.m) === m));
    todayFe(); onIronSub(curSub());
  }
  const curSub = () => document.querySelector('#iron-nav button.on')?.dataset.isub || 'overview';
  document.addEventListener('click', (e) => { const b = e.target.closest('.modetog button, #fe-mode button'); if (!b || b.disabled) return; e.stopPropagation(); setMode(b.dataset.mode || b.dataset.m); }, true);

  // ---------- Adventurer page, In app side ----------
  let sel = 'woodcutting';
  function onIronSub(s) {
    const appable = ['overview', 'skills', 'bosses', 'clog'].includes(s), app = mode === 'app' && appable && !!V;
    const ab = $('#fe-mode [data-m=app]'); if (ab) { ab.disabled = s === 'progress' || s === 'char'; ab.title = s === 'progress' ? 'Quests, diaries and combat achievements only exist in game' : ab.title; }
    $('#fe-mode')?.classList.toggle('hidden', s === 'char');
    document.querySelectorAll('.isub').forEach(x => x.classList.toggle('appmode', app));
    $('#isub-app').classList.toggle('hidden', !app);
    if (s === 'progress') document.querySelectorAll('#fe-mode button').forEach(b => b.classList.toggle('on', b.dataset.m === 'game'));
    else document.querySelectorAll('#fe-mode button').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
    if (s === 'char') charTab();
    if (app) $('#isub-app').innerHTML = s === 'skills' ? appSkills() : s === 'bosses' ? appBosses() : s === 'clog' ? appClog() : appOverview();
  }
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
      <div class="muted small" style="margin-top:8px">${nowLine()}${V.last ? ` · last seen playing ${ago(V.last.at)}` : ''}</div></section>
      <div class="cards2"><section class="card"><div class="ch"><h3>Highest levels</h3><small>click one for its gear</small></div>${top.map(s => `<div class="applv" data-appsk="${s.skill}"><img class="px" src="${SK(s.skill)}" alt=""><b>${cap(s.skill)} ${s.level}</b><span class="muted small">${hm(s.mins)} played</span>${pbar(s.mins / s.to99 * 100)}</div>`).join('')}</section>
      <section class="card"><div class="ch"><h3>Clue scrolls</h3><small>about one per ${V.everyClue} minutes of play</small></div>${clueTiers()}</section></div>`;
  }
  const clueTiers = () => `<div class="tiers5">${V.tiers.map(t => `<div>${ic(t.item)}<b>${cap(t.tier)}</b><span>${V.clues.opened[t.tier] || 0} opened</span></div>`).join('')}</div>${V.clues.held.length ? `<p class="small" style="margin:8px 0 0">You're holding ${V.clues.held.length} clue${V.clues.held.length > 1 ? 's' : ''}. <button class="small" data-openclue>Open one</button></p>` : ''}`;
  function appSkills() {
    const sk = Object.fromEntries(V.skills.map(s => [s.skill, s])), cur = sk[sel] || V.skills[0];
    const grid = ORDER.filter(k => sk[k]).map(k => { const s = sk[k]; return `<div class="skc2 ${k === sel ? 'on' : ''}" data-appsk="${k}"><img class="px" src="${SK(k)}" alt=""><span>${s.level}</span><small>${hm(s.mins)}</small></div>`; }).join('');
    const nx = cur.gear.find(g => !g.ok), rl = cur.real;
    return `<section class="card"><div class="small muted" style="margin-bottom:8px">In app total level <b style="color:var(--ink)">${num(V.total)}</b> · the time under each level is what Discord saw</div>
      <div class="skwrap2"><div class="skg2">${grid}</div><div class="skd2"><h4><img class="px" src="${SK(cur.skill)}" alt="">${cap(cur.skill)} ${cur.level}</h4>
      <div class="kv"><span>Time on Discord</span><b>${hm(cur.mins)} of ${hm(cur.to99)} to 99</b><span>Real level</span><b>${rl ?? '?'}</b><span>Next level</span><b>${cur.level < 99 ? hm(cur.next) + ' more' : 'Maxed'}</b></div>
      ${pbar(cur.mins / cur.to99 * 100)}<div class="small muted">${Math.round(Math.min(100, cur.mins / cur.to99 * 100))}% of the time to 99</div>
      <div class="label" style="margin-top:10px">Gear from ${cap(cur.skill)}</div>
      <div class="strip">${cur.gear.length ? cur.gear.map(g => `<div class="it ${g.ok ? '' : 'lock'} ${nx && nx.id === g.id ? 'next' : ''}" title="${esc(iname(g.id))}: ${cap(cur.skill)} ${g.req} (in app ${cur.level}, in game ${rl ?? '?'})">${ic(g.id)}<span class="h">${g.req}</span></div>`).join('') : '<span class="small muted">No gear for this skill. Its time still counts toward your total.</span>'}</div>
      ${nx ? `<div class="small muted" style="margin-top:6px">Next: <b style="color:var(--ink)">${esc(iname(nx.id))}</b> at ${cap(cur.skill)} ${nx.req}${rl != null && rl < nx.req ? ` (your real level is ${rl})` : ''}</div>` : ''}</div></div></section>`;
  }
  function appBosses() {
    return `<section class="card"><div class="ch"><h3>Time at bosses</h3><small>Discord only says where you are, so this is time and clues, not kills</small></div>
      ${V.bosses.length ? `<table class="sktbl"><tr><th>Boss</th><th>Time</th><th>Clues found there</th></tr>${V.bosses.map(b => `<tr><td>${esc(b.name)}</td><td>${hm(b.mins)}</td><td class="muted">${b.clues || ''}</td></tr>`).join('')}</table>` : '<p class="muted">No boss time yet. When your Discord status shows a boss, the time lands here.</p>'}</section>
      <section class="card"><div class="ch"><h3>Clue scrolls</h3></div>${clueTiers()}</section>`;
  }
  function appClog() {
    const all = V.skills.flatMap(s => s.gear.map(g => ({ ...g, skill: s.skill }))), got = all.filter(g => g.ok).length;
    const rare = [...Object.entries(V.rare).filter(([t]) => t !== 'age').flatMap(([t, l]) => l.map(id => [id, t])), ...V.rare.age.map(id => [id, '3rd age'])];
    return `<section class="card"><div class="ch"><h3>Gear unlocked</h3><small>${got} / ${all.length}</small></div><div class="logg">${all.map(g => `<div class="it ${g.ok ? '' : 'lock'}" title="${esc(iname(g.id))}: ${cap(g.skill)} ${g.req}">${ic(g.id)}</div>`).join('')}</div></section>
      <section class="card"><div class="ch"><h3>Clue scroll finds</h3><small>${V.tiers.map(t => `${cap(t.tier)} ${V.clues.opened[t.tier] || 0}`).join(' · ')}</small></div><div class="logg">${rare.map(([id, t]) => { const n = V.clues.finds[id] || 0; return `<div class="it ${n ? '' : 'lock'}" title="${esc(iname(id))}: ${n ? `found ${n}x` : `not found yet (${t})`}">${ic(id)}</div>`; }).join('')}</div></section>`;
  }
  document.addEventListener('click', async (e) => {
    const s = e.target.closest('[data-appsk]'); if (s) { sel = s.dataset.appsk; if (curSub() !== 'skills') showIronSub('skills'); else onIronSub('skills'); return; }
    if (e.target.closest('[data-openclue]')) { const r = await api.invoke('charOpenClue'); if (r?.ok) toast(r.rare ? `${iname(r.rare)}! ${r.wearable ? 'Unlocked to wear.' : 'Into the log.'}` : `${cap(r.tier)} casket: ${r.worth.toLocaleString()} coins of junk.`); return; }
    if (e.target.closest('[data-cc-go]')) { e.stopPropagation(); showTab('iron'); showIronSub('char'); }
  });

  // ---------- Today: Adventurer card switch and character ----------
  function todayFe() {
    const card = $('#q-iron'); if (!card) return;
    if (!card.querySelector('.modetog')) card.insertAdjacentHTML('afterbegin', `<div class="modetog" role="tablist" aria-label="Which stats"><button data-mode="game" title="Your real OSRS stats, from the hiscores, Wise Old Man and RuneLite">In game</button><button data-mode="app" title="Your character in this app: levels from time seen on Discord, gear you've earned">In app</button></div>`);
    card.querySelectorAll('.modetog button').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
    let app = $('#q-iron-app'); if (!app) { app = document.createElement('div'); app.className = 'fe-info'; app.id = 'q-iron-app'; $('#q-iron-body').after(app); }
    const on = mode === 'app' && !!V;
    // the card keeps at least the size it has with your real stats, and never cuts anything off
    if (on && !$('#q-iron-body').classList.contains('hidden') && $('#q-iron-body .fe-a') && card.offsetHeight) card.style.minHeight = card.offsetHeight + 'px';
    if (!on) card.style.minHeight = '';
    app.classList.toggle('hidden', !on); $('#q-iron-body').classList.toggle('hidden', on);
    if (!on) return;
    const g = gearAll(), sk = [...V.skills].sort((a, b) => b.level - a.level || b.mins - a.mins), last = V.last, lastSk = last?.skill && last.skill !== 'combat' ? last.skill : sk[0]?.skill;
    const maxP = V.skills.reduce((a, s) => a + Math.min(1, s.mins / s.to99), 0) / V.skills.length * 100;
    const outfits = [[10941, 'Lumberjack', 'woodcutting', 44], [12013, 'Prospector', 'mining', 1], [13258, 'Angler', 'fishing', 34]].filter(([id, , k, r]) => V.skills.find(s => s.skill === k)?.gear.find(x => x.id === id)?.ok);
    const lastFind = V.clues.last?.rare ? V.clues.last : null;
    const goal = (icon, name, right, p, sub) => `<div class="fe-goal${sub ? ' link' : ''}"${sub ? ` data-feapp="${sub}" title="Open Adventurer"` : ''}>${icon}<div><div class="t"><b>${name}</b><span>${right}</span></div>${p != null ? pbar(p) : ''}</div></div>`;
    app.innerHTML = `
      <div class="fe-a"><div class="fe-name"><img class="px helm" src="${SK(lastSk || 'attack')}" alt=""><b>${esc(data.account?.rsn || 'Your character')}</b></div>
        <span class="fe-tag">In-app character · ${V.now?.skill ? 'playing now' : last ? 'last played ' + ago(last.at) : 'not seen playing yet'}</span>
        <div class="fe-stats"><div><b>${num(V.total)}</b><span>total</span></div><div><b>${hm(V.played).replace(/ \d+m$/, '')}</b><span>played</span></div><div><b>${V.count99}</b><span>99s</span></div><div><b>${g.got}</b><span>unlocks</span></div></div></div>
      <div class="fe-b">
        ${goal(ic(6568), 'Max cape', `${maxP.toFixed(1)}%`, maxP, 'skills')}
        ${goal(ic(6739), 'Gear unlocked', `${g.got} / ${g.all}`, g.got / Math.max(1, g.all) * 100, 'clog')}
        ${goal(ic(10941), 'Skill outfits', `${outfits.length} / 3${outfits.length ? ' · ' + outfits.map(o => o[1]).join(', ') : ''}`, outfits.length / 3 * 100)}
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
  document.addEventListener('click', (e) => { const g = e.target.closest('[data-feapp]'); if (!g) return; e.stopPropagation(); showTab('iron'); setMode('app'); showIronSub(g.dataset.feapp); }, true);
  // the character stands on the Adventurer card (and on Adventurer's Overview, the same stage moves there)
  let feM = null, feTurn = 0, feEmote = 0;
  async function mountFeChar() {
    if (!window.Mascot3D) return false;
    const buf = await api.invoke('charModelData'); if (!buf) return false;
    const el = $('#char3d'); el.querySelectorAll('canvas').forEach(c => c.remove()); el.classList.remove('failed'); el.classList.add('m3');
    unmountFeChar(true);
    const st = $('#fe-stage'), h = Math.max(200, Math.min(320, (st?.clientHeight || 260) - 6)), w = Math.max(150, Math.min(220, st?.clientWidth || 180));
    Mascot3D.SIZES.FE = [w, h];
    try { feM = Mascot3D.create(el, buf, { look: 'smooth', size: 'FE', face: 20 }); feM.play('idle'); } catch { return false; }
    const calm = () => document.body.classList.contains('calm');
    feEmote = setInterval(() => { if (!feM || calm() || document.hidden || $('#fe-stage')?.classList.contains('has-custom')) return; const n = ['wave', 'yes', 'dance', 'yawn', 'flex'].filter(x => feM.has(x)); if (n.length) feM.play(n[Math.floor(Math.random() * n.length)], { repeat: false, done: () => feM?.play('idle') }); }, 14000);
    let f = 20; feTurn = setInterval(() => { if (!feM || calm() || document.hidden) return; f = (f + 2) % 360; feM.set({ face: f > 180 ? f - 360 : f }); }, 90);
    return true;
  }
  function unmountFeChar(keep) { clearInterval(feTurn); clearInterval(feEmote); if (feM) { feM.dispose(); feM = null; } if (!keep) $('#char3d')?.classList.remove('m3'); }
  window.mountFeChar = mountFeChar; window.unmountFeChar = unmountFeChar;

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
    for (const x of L || DEF) { const m = mods.querySelector(`.mod[data-id="${x.id}"]`); if (!m) continue; m.dataset.w = x.w; m.hidden = !!x.hidden; m.querySelector('[data-mwide]').textContent = x.w === 2 ? 'Width: full' : 'Width: half'; mods.appendChild(m); }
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
    [...mods.children].forEach(m => {
      const g = m.querySelector('.grip'); g.draggable = true;
      g.addEventListener('dragstart', (e) => { dragEl = m; m.classList.add('drag'); e.dataTransfer.setData('text/plain', m.dataset.id); });
      g.addEventListener('dragend', () => { m.classList.remove('drag'); dragEl = null; });
      m.addEventListener('dragover', (e) => { if (!dragEl || dragEl === m) return; e.preventDefault(); m.classList.add('over'); });
      m.addEventListener('dragleave', () => m.classList.remove('over'));
      m.addEventListener('drop', (e) => { e.preventDefault(); m.classList.remove('over'); if (!dragEl || dragEl === m) return; const r = m.getBoundingClientRect();
        const after = (e.clientY - r.top) > r.height / 2 || (e.clientX - r.left) > r.width / 2; mods.insertBefore(dragEl, after ? m.nextSibling : m); saveLayout(); });
    });
  }

  // ---------- Character tab: make him ----------
  const PARTS = [['hair', 'Hair', 0], ['jaw', 'Jaw', 1], ['torso', 'Torso', 2], ['arms', 'Arms', 3], ['hands', 'Hands', 4], ['legs', 'Legs', 5], ['boots', 'Feet', 6]];
  const DEFK = { m: { hair: 5, jaw: 10, torso: 18, arms: 26, hands: 33, legs: 36, boots: 42 }, f: { hair: 45, jaw: -1, torso: 56, arms: 61, hands: 67, legs: 70, boots: 79 } };
  const CNAMES = [['hair', 'Hair'], ['torso', 'Torso'], ['legs', 'Legs'], ['boots', 'Feet'], ['skin', 'Skin']];
  let K = null, look = null, saved = null, preM = null, preT = 0, preSpin = 0, preN = 0;
  const kitsFor = (part, female) => K.kits.filter(([, p]) => p === part + (female ? 7 : 0)).map(([id]) => id);
  async function charTab() {
    if (!K) { const r = await api.invoke('charKits'); if (!r?.ok) { $('#cre-pv').innerHTML = `<p class="muted small">${esc(r?.msg || "Couldn't read the game files.")}</p>`; return; } K = r; }
    if (!look) { saved = JSON.parse(JSON.stringify(K.look || { female: false, kits: {}, colors: {} })); look = JSON.parse(JSON.stringify(saved)); }
    paintCre(); paintEq(); preview();
  }
  function paintCre() {
    const f = !!look.female, s = f ? 'f' : 'm';
    document.querySelectorAll('#cre-sex button').forEach(b => b.classList.toggle('on', b.dataset.s === s));
    $('#cre-opts').innerHTML = PARTS.map(([k, n, p]) => { const list = kitsFor(p, f), cur = look.kits[k] ?? DEFK[s][k], i = list.indexOf(cur), none = k === 'jaw';
      const lab = cur < 0 ? 'None' : i >= 0 ? `${i + 1} of ${list.length}` : 'Yours';
      return list.length || none ? `<div class="opt"><span class="lb">${n}</span><button class="ar" data-kit="${k}" data-d="-1" title="Previous">◀</button><span>${lab}</span><button class="ar" data-kit="${k}" data-d="1" title="Next">▶</button></div>` : ''; }).join('');
    $('#cre-cols').innerHTML = CNAMES.map(([k, n]) => `<div class="opt sw"><span class="lb">${n}</span><div>${(K.colors[k] || []).map((c, i) => `<i data-col="${k}" data-i="${i}" style="background:${c[1]}" class="${(look.colors[k] | 0) === i ? 'on' : ''}" title="${n} colour ${i + 1}"></i>`).join('')}</div></div>`).join('');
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
      let f = 0; preSpin = setInterval(() => { if (!document.body.classList.contains('calm')) { f = (f + 3) % 360; preM?.set({ face: f }); } }, 80);
    }, 300);
  }
  document.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-kit]');
    if (a) { const k = a.dataset.kit, f = !!look.female, s = f ? 'f' : 'm', p = PARTS.find(x => x[0] === k)[2], list = (k === 'jaw' ? [-1] : []).concat(kitsFor(p, f));
      const cur = look.kits[k] ?? DEFK[s][k]; let i = list.indexOf(cur); i = (i + (+a.dataset.d) + list.length) % list.length; look.kits[k] = list[i]; paintCre(); preview(); return; }
    const c = e.target.closest('[data-col]'); if (c) { look.colors[c.dataset.col] = +c.dataset.i; paintCre(); preview(); return; }
    const sx = e.target.closest('#cre-sex button'); if (sx) { const f = sx.dataset.s === 'f'; if (f !== !!look.female) { look.female = f; look.kits = { ...DEFK[sx.dataset.s] }; paintCre(); preview(); } return; }
    if (e.target.closest('#cre-save')) { const r = await api.invoke('charLook', look); if (r?.ok) { saved = JSON.parse(JSON.stringify(r.look)); look = JSON.parse(JSON.stringify(r.look)); V = r.view; paintCre(); toast('Character saved.'); setTimeout(() => window.TodayAvatar?.remount?.(), 800); } return; }
    if (e.target.closest('#cre-undo')) { look = JSON.parse(JSON.stringify(saved)); paintCre(); preview(); return; }
    if (e.target.closest('#cre-real')) { if (!K.real?.source) { toast('No Fashionscape look found in RuneLite. Turn on the Fashionscape plugin and log in once.'); return; } look = { female: K.real.female, kits: { ...K.real.kits }, colors: { ...K.real.colors } }; paintCre(); preview(); }
  });

  // ---------- Character tab: dress him (his idle look), with search ----------
  const SLOTS = [['Head', 0, 78, 8], ['Cape', 1, 32, 54], ['Neck', 2, 78, 54], ['Ammo', 13, 124, 54], ['Weapon', 3, 18, 100], ['Body', 4, 78, 100], ['Shield', 5, 138, 100], ['Legs', 7, 78, 146], ['Hands', 9, 18, 192], ['Feet', 10, 78, 192], ['Ring', 12, 138, 192]];
  const CH = ['All', 'Weapons', 'Armour', 'Skilling', 'Capes and jewellery', 'Clue finds'];
  const SKILLING = /axe|pickaxe|lumberjack|prospector|angler|harpoon|net|chef|cooking/i;
  let wsel = 3, q = '', chip = 'All', worn = null, eqT = 0;
  const inChip = (u) => { const n = iname(u.id); return chip === 'All' || (chip === 'Weapons' && u.slot === 3 && !SKILLING.test(n)) || (chip === 'Armour' && [0, 4, 5, 7, 9, 10].includes(u.slot) && !SKILLING.test(n) && !/clue/.test(u.why))
    || (chip === 'Skilling' && SKILLING.test(n)) || (chip === 'Capes and jewellery' && [1, 2, 12].includes(u.slot)) || (chip === 'Clue finds' && /clue/.test(u.why)); };
  function paintEq() {
    if (!V || !$('#eq-worn')) return;
    if (!worn) worn = (V.idle || Array(14).fill(-1)).slice();
    $('#eq-chips').innerHTML = CH.map(c => `<button class="${c === chip ? 'on' : ''}" data-eqchip="${c}">${c}</button>`).join('');
    $('#eq-worn').innerHTML = SLOTS.map(([n, id, x, y]) => `<div class="sl ${worn[id] > 0 ? '' : 'empty'} ${id === wsel && !q && chip === 'All' ? 'sel' : ''}" data-eqslot="${id}" title="${n}${worn[id] > 0 ? ': ' + esc(iname(worn[id])) : ''}" style="left:${x}px;top:${y}px">${worn[id] > 0 ? ic(worn[id]) : `<span>${n}</span>`}</div>`).join('');
    const L = V.unlocks.filter(u => q ? (iname(u.id) + ' ' + u.why).toLowerCase().includes(q) : chip !== 'All' ? true : u.slot === wsel).filter(inChip);
    $('#eq-slname').textContent = q ? `${L.length} unlocked match "${q}"` : chip !== 'All' ? `${chip}: ${L.length}` : SLOTN[wsel] || 'Slot';
    $('#eq-list').innerHTML = L.length ? L.map(u => `<div class="eqi ${worn[u.slot] === u.id ? 'on' : ''}" data-eqid="${u.id}" data-eqs="${u.slot}">${ic(u.id)}<div>${esc(iname(u.id))}<small>${SLOTN[u.slot] || ''} · ${esc(u.why)}</small></div><span class="st">${worn[u.slot] === u.id ? 'Take off' : 'Wear'}</span></div>`).join('')
      : `<div class="muted small">${q || chip !== 'All' ? 'Nothing unlocked matches.' : 'Nothing unlocked for this slot yet. Play and it fills up.'}</div>`;
  }
  document.addEventListener('click', (e) => {
    const c = e.target.closest('[data-eqchip]'); if (c) { chip = c.dataset.eqchip; paintEq(); return; }
    const s = e.target.closest('[data-eqslot]'); if (s) { wsel = +s.dataset.eqslot; q = ''; $('#eq-q').value = ''; chip = 'All'; paintEq(); return; }
    const it = e.target.closest('[data-eqid]'); if (it) { const id = +it.dataset.eqid, sl = +it.dataset.eqs; worn[sl] = worn[sl] === id ? -1 : id; paintEq();
      clearTimeout(eqT); eqT = setTimeout(async () => { const r = await api.invoke('charIdle', worn); if (r?.view) V = r.view; setTimeout(() => window.TodayAvatar?.remount?.(), 1500); }, 600); }
  });
  $('#eq-q')?.addEventListener('input', (e) => { q = e.target.value.trim().toLowerCase(); paintEq(); });

  // ---------- data ----------
  R.char = (v) => { if (!v) return; V = v; todayFe(); charCard(); const s = curSub(); if ($('#tab-iron').classList.contains('on') && (mode === 'app' || s === 'char')) { if (s === 'char') paintEq(); else onIronSub(s); } };
  Promise.all([api.invoke('char'), api.invoke('charIcons')]).then(([v, icons]) => { ICONS = icons || {}; R.char(v); onIronSub(curSub()); });
  const oldAcc = R.account; R.account = (v) => { oldAcc?.(v); todayFe(); };
  todayFe();
  setTimeout(() => window.TodayAvatar?.remount?.(), 50);
})();
