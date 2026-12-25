// The Buddy page (panel.html holds it, buddy.css its looks; Make and Equipment are in character.js) and what hangs off it: Today's Now playing card,
// the casket window and the share cards, the clan link and buddy board, a bingo board from the collection log, the welcome steps, the
// account-type icon and the Old School skin's pictures from the game files. Loads last; uses panel.js helpers, today.js (Today) and character.js (BuddyParts).
(() => {
  const P = () => window.BuddyParts || {};
  const SK = (k) => `../assets/clan/skills/${k}.png`;
  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
  const hm = (m) => { m = Math.round(m || 0); return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`; };
  const short = (n) => n >= 1e7 ? `${Math.round(n / 1e6)}M` : n >= 1e5 ? `${Math.round(n / 1e3)}K` : (n || 0).toLocaleString();
  const ic = (id, cls) => P().ic ? P().ic(id, cls) : '';
  const iname = (id) => P().iname ? P().iname(id) : `Item ${id}`;
  const CASKET = { easy: 'rewardCasketEasy', medium: 'rewardCasketMedium', hard: 'rewardCasketHard', elite: 'rewardCasketElite', master: 'rewardCasketMaster', beginner: 'rewardCasketBeginner' };
  const rsn = () => data.account?.rsn || '';

  // ---------- game pictures (interface sprites read from the game files on this PC) ----------
  const SPR = {};
  function spriteUrl(sp) {
    const c = document.createElement('canvas'); c.width = sp.w; c.height = sp.h;
    const bin = atob(sp.rgba), arr = new Uint8ClampedArray(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    c.getContext('2d').putImageData(new ImageData(arr, sp.w, sp.h), 0, 0); return c.toDataURL();
  }
  const sprImg = (k) => new Promise((res) => { if (!SPR[k]) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = SPR[k]; });
  // the steel border the game puts round its windows, as one 27 x 27 picture for CSS border-image
  async function borderUrl() {
    const [tl, tr, bl, br, l, t, r, b] = await Promise.all(['913:0', '914:0', '915:0', '916:0', '917:0', '918:0', '919:0', '920:0'].map(sprImg));
    if (!tl || !br) return null;
    const c = document.createElement('canvas'); c.width = c.height = 27; const g = c.getContext('2d');
    g.drawImage(tl, 0, 0); g.drawImage(tr, 18, 0); g.drawImage(bl, 0, 18); g.drawImage(br, 18, 18);
    if (t) for (let x = 9; x < 18; x += t.width) g.drawImage(t, x, 0); if (b) for (let x = 9; x < 18; x += b.width) g.drawImage(b, x, 27 - b.height);
    if (l) for (let y = 9; y < 18; y += l.height) g.drawImage(l, 0, y); if (r) for (let y = 9; y < 18; y += r.height) g.drawImage(r, 27 - r.width, y);
    return c.toDataURL();
  }
  let BORDER = null;
  async function applyOsrs() {
    let st = document.getElementById('osrs-sprites');
    const on = document.documentElement.dataset.buSkin === 'osrs' && SPR['297:0'];
    if (!on) { if (st) st.textContent = ''; document.body.classList.remove('osrs-spr'); return; }
    if (!st) { st = document.createElement('style'); st.id = 'osrs-sprites'; document.head.appendChild(st); }
    BORDER = BORDER || await borderUrl();
    st.textContent = `body.osrs-spr main{background:url(${SPR['297:0']}) repeat}
      body.osrs-spr aside{background:url(${SPR['897:0']}) repeat}
      body.osrs-spr .card,body.osrs-spr .mod>.card{background:url(${SPR['1040:0'] || SPR['297:0']}) repeat;${BORDER ? `border:9px solid transparent;border-image:url(${BORDER}) 9 repeat;padding:8px 10px` : ''}}
      body.osrs-spr .card .card{background:rgba(0,0,0,.18);border:1px solid rgba(0,0,0,.45);border-image:none;padding:10px}
      ${SPR['170:0'] ? `body.osrs-spr .wg .sl{background:url(${SPR['170:0']}) center/100% 100% no-repeat}` : ''}`;
    document.body.classList.add('osrs-spr');
  }
  window.applyOsrsSprites = applyOsrs;
  const oldSkin = R.skin; R.skin = (st) => { oldSkin?.(st); applyOsrs(); };
  // account type: its icon from the game (ironman helms), on the sidebar and the account page
  const TYPE = { regular: ['Regular account', '898:0'], ironman: ['Ironman', '423:2'], hardcore: ['Hardcore ironman', '423:10'], ultimate: ['Ultimate ironman', '423:3'], group: ['Group ironman', '423:41'] };
  // the helm beside the name on the account page: today.js and fe.js draw the ironman's own, the other kinds have theirs in the game files
  window.accountHelm = () => { const t = data.account?.type, src = t !== 'ironman' && SPR[TYPE[t]?.[1]], el = $('#ir-helm'); if (el && src) el.src = src; };
  function accountLook() {
    const t = data.account?.type || 'ironman', [name, k] = TYPE[t] || TYPE.ironman, src = SPR[k] || (t === 'regular' ? '../assets/clan/icons/hiscores.png' : '../assets/clan/icons/ironman-helm.png');
    const el = $('#nav-iron-ico'); if (el) el.src = src; window.accountHelm();
    if (!data.account?.rsn) { $('#nav-iron').textContent = 'Your account'; }
  }
  const oldAcc = R.account; R.account = (v) => { oldAcc?.(v); accountLook(); nowCard(); if (onBuddy()) paint(); };
  api.invoke('sprites').then((raw) => { for (const [k, v] of Object.entries(raw || {})) try { SPR[k] = spriteUrl(v); } catch {} window.BBSprites = SPR; applyOsrs(); accountLook(); }).catch(() => {});

  // ---------- the Buddy page ----------
  // panel.html holds the page; each part is drawn on its own, and only when its words changed, so focus, scroll and a press in hand stay
  const { draw, fig, goal, meter, long } = window.Today, W = window.BuddyWords, n0 = (n) => (n || 0).toLocaleString('en-US');
  const px = (src, alt = '') => `<img class="px" src="../assets/${src}" alt="${esc(alt)}">`, art = (id, alt) => P().art(id, alt), skIco = (k) => `<img class="px" src="${SK(k === 'combat' ? 'attack' : k)}" alt="">`;
  const h3 = (icon, words, more = '') => `<div class="ir-h"><h3>${icon}${esc(words)}</h3>${more}</div>`, He = () => cap(P().pr('he'));
  // an item, its number and whether he has it; pressing it opens the wiki
  // when the pressed button is gone from the new drawing, the keyboard stays with its list
  const keep = (box, html) => { const had = box.contains(document.activeElement); draw(box, html); if (had && !box.contains(document.activeElement)) box.focus({ preventScroll: true }); };
  const wiki = (n) => `https://oldschool.runescape.wiki/?search=${encodeURIComponent(n)}`;
  const item = (id, words, i, { no, n, has } = {}) => `<button type="button" class="ir-it bd-it${no ? ' no' : has ? ' has' : ''}" data-bdit="${id}" data-url="${esc(wiki(iname(id)))}" tabindex="${i ? -1 : 0}" title="${esc(words)}" aria-label="${esc(`${words}. Open on the wiki`)}">${art(id)}${n != null ? `<small>${esc(n)}</small>` : ''}</button>`;
  const items = (name, list) => `<div class="ir-its" data-rove role="group" aria-label="${esc(name)}">${list.join('')}</div>`;
  const pics = (list) => `<span class="bd-pics">${list.map(([id, words = iname(id), off, qty, rare]) => `<span${off || rare ? ` class="${off ? 'no' : 'rare'}"` : ''} title="${esc(words)}">${art(id, words)}${qty > 1 ? `<small>${short(qty)}</small>` : ''}</span>`).join('')}</span>`;
  const stack = (x) => [x.id === 995 ? coinPic(x.qty) : x.id, `${n0(x.qty || 1)} ${iname(x.id)}${x.rare ? ', a rare find' : ''}`, false, x.qty, x.rare];
  const openClue = (V) => (V.clues.held.length ? `<div class="td-new">${art((V.tiers.find(t => t.tier === V.clues.held[0]) || V.tiers[0]).item, '')}<span>${V.clues.held.length} clue${V.clues.held.length > 1 ? 's' : ''} in ${P().pr('his')} bag</span><button type="button" class="bu-btn2" data-openclue>Open one</button></div>` : `<p>No clues in ${P().pr('his')} bag.</p>`);

  const onBuddy = () => $('#tab-buddy')?.classList.contains('on');
  const cur = () => document.querySelector('#buddy-nav [aria-current=true]')?.dataset.bsub || 'overview';
  function showBuddySub(k) {
    if (!$(`#bsub-${k}`)) k = 'overview';
    if (k !== cur()) P().unstage?.();
    document.querySelectorAll('#buddy-nav button').forEach(b => b.setAttribute('aria-current', b.dataset.bsub === k));
    document.querySelectorAll('#tab-buddy .bsub').forEach(x => x.classList.toggle('on', x.id === `bsub-${k}`));
    try { localStorage.setItem('bb.bsub', k); } catch {}
    P().charTab?.(); window.Spaces?.sync(); paint(k);
  }
  window.showBuddySub = showBuddySub;
  document.addEventListener('click', (e) => { const g = e.target.closest('[data-bgo]'); if (g) { e.preventDefault(); showTab('buddy'); showBuddySub(g.dataset.bgo); } });

  const TABS = { overview, skills, outfits, unlocks, clog, pets, loot };
  function paint(k = cur()) {
    const V = P().V; $('#bd-none').hidden = !!V; if (!V) return;
    const held = V.clues?.held?.length || 0, nb = $('#nav-buddy-count'); if (nb) { nb.textContent = held; nb.classList.toggle('hidden', !held); }
    if (onBuddy()) TABS[k]?.(V);
  }
  window.Buddy = { paint: (k) => paint(k), onChar: () => { paint(); nowCard(); } };

  // Overview: him, his numbers, his last session, his latest moments
  const mountStage = () => { if (onBuddy() && cur() === 'overview' && P().V && !window.Spaces?.on('bd') && !$('#bd-band').classList.contains('has-space')) P().standing($('#bd-stage')); };
  new MutationObserver(() => { if (!$('#bd-band').classList.contains('has-space')) mountStage(); else if (cur() === 'overview') P().unstage(); }).observe($('#bd-band'), { attributes: true, attributeFilter: ['class'] });
  const plateHead = (V, live) => { const doing = W.doing(V, long, ago); return `<p class="td-kind"><span class="bu-state" data-s="${live ? 'run' : 'off'}" title="${esc(doing)}">${esc(doing)}</span></p>`; };
  const hrs1 = (m) => { const h = (m || 0) / 60; return `${!h ? 0 : h >= 100 ? n0(Math.round(h)) : h.toFixed(1)} h`; }, seen = (m) => (m < 60 ? long(m) : hrs1(m)); // time played, in hours as the game counts it
  const sum = (o) => Object.values(o || {}).reduce((a, x) => a + x, 0);
  const logPages = () => (P().CL?.ready ? P().CL.tabs.flatMap(t => t.pages) : []), inLog = (id) => !!P().CL?.items?.[id];
  function overview(V) {
    const s = V.session?.live ? V.session : V.lastSession || V.session, live = !!s?.live, held = V.clues.held.length, all = new Set(logPages().flatMap(p => p.items)), petPage = logPages().find(p => p.kind === 'pets')?.items || [];
    draw($('#bd-plate'), `<h2 class="td-name">${px('clan/icons/hiscores.png')}<span>${rsn() ? 'Buddy' : 'Your buddy'}</span></h2>${plateHead(V, live)}
      <div class="td-figs">${fig(n0(V.total), `of ${n0(V.skills.length * 99)} total level`)}${fig(hrs1(V.played), 'played')}${fig(s ? s.levels.length : 0, live ? 'levels this session' : 'levels last session')}${fig(held, `clue${held === 1 ? '' : 's'} to open`)}</div>`);
    const gear = V.skills.flatMap(x => x.gear), six = (icon, n, what) => `<div>${icon}<b title="${esc(n)}">${esc(n)}</b><small title="${esc(what)}">${esc(what)}</small></div>`;
    draw($('#bd-six'), six(skIco('attack'), V.count99, `of ${V.skills.length} skills at 99`) + six(skIco('smithing'), gear.filter(g => g.ok).length, `of ${gear.length} gear`) + six(px('fe/clueScrollMaster.png'), sum(V.clues.opened), 'clues opened')
      + six(skIco('thieving'), sum(V.clues.finds), 'rare finds') + six(px('fe/collectionLog.png'), [...all].filter(inLog).length, all.size ? `of ${n0(all.size)} log slots` : 'log slots') + six(px('fe/beaver.png'), petPage.filter(inLog).length, petPage.length ? `of ${petPage.length} pets` : 'pets'));
    const go = `<div class="bu-acts"><button type="button" class="bu-btn2" data-bgo="gear">Dress ${P().pr('him')}</button><button type="button" class="bu-btn3" data-bgo="make">Make</button><button type="button" class="bu-btn3" data-bgo="desktop">On your desktop</button></div>`;
    draw($('#bd-last'), !s ? `${h3('', 'Last session')}<p>Not seen playing yet. Turn on RuneLite's Discord plugin and ${P().pr('he')} starts levelling.</p>${go}`
      : `${h3('', live ? 'This session' : 'Last session', `<small>${live ? '' : `${ago(s.last)}, `}${long(s.mins)}${s.skills?.[0] ? `, mostly ${esc(cap(s.skills[0].skill))}` : ''}</small>`)}
        <div class="td-figs">${fig(s.levels.length, 'levels')}${fig(s.clues, 'clues')}${fig(s.drops.length, 'drops')}${fig((s.bosses || []).length, 'bosses')}</div>${s.drops.length ? pics(s.drops.slice(-10).map(d => [d.id])) : ''}${go}`);
    const top = V.skills.filter(x => x.mins > 0).sort((a, b) => b.level - a.level || b.mins - a.mins).slice(0, 6);
    draw($('#bd-top'), top.map(x => goal(skIco(x.skill), `${cap(x.skill)} ${x.level}`, `${seen(x.mins)} played`, x.mins / x.to99 * 100, `data-appsk="${x.skill}" aria-label="${esc(`${cap(x.skill)}, level ${x.level}. Show its gear`)}"`)).join('') || `<p>${He()} is level 1 in most skills. Play, and the highest ones stand here.</p>`);
    draw($('#bd-latest'), moments((V.recent || []).slice(0, 5)) || '<p>Nothing yet. Levels, new log slots, outfits and caskets land here.</p>');
    draw($('#bd-every'), `about one per ${V.everyClue} minutes of play`);
    draw($('#bd-clues'), V.tiers.map(t => six(art(t.item, ''), V.clues.opened[t.tier] || 0, `${t.tier} opened`)).join('')); draw($('#bd-held'), openClue(V));
    mountStage();
  }
  const recentText = (r) => { const [what, more] = W.moment(r, iname); return more ? `${what}: ${more}` : what; };
  function recentIcon(r) {
    if (r.type === 'level') return skIco(r.skill);
    if (r.type === 'clog' || (r.type === 'key' && r.id)) return art(r.id, '');
    if (r.type === 'outfit' || r.type === 'holiday') return r.items?.length ? art(r.items[0]?.id ?? r.items[0], '') : '';
    if (r.type === 'casket' || r.type === 'reward') return px(`fe/${CASKET[r.tier] || CASKET.easy}.png`);
    return '';
  }
  const shareBtn = (r) => (cardFor(r) ? `<button type="button" class="bu-btn3" data-share="${esc(r.id)}" title="Share it as a picture" aria-label="Share ${esc(recentText(r))} as a picture">Share</button>` : '<span></span>');
  const moments = (list) => list.map(r => { const [what, more] = W.moment(r, iname); return `<div class="ir-row">${recentIcon(r) || '<i></i>'}<span>${esc(what)}${more ? `: ${esc(more)}` : ''}<small>${ago(r.at)}</small></span>${shareBtn(r)}</div>`; }).join('');

  // Skills: every one with his level, and beside them the one you picked with the gear it gives
  const ORDER = ['attack', 'hitpoints', 'mining', 'strength', 'agility', 'smithing', 'defence', 'herblore', 'fishing', 'ranged', 'thieving', 'cooking', 'prayer', 'crafting', 'firemaking', 'magic', 'fletching', 'woodcutting', 'runecraft', 'slayer', 'farming', 'construction', 'hunter', 'sailing'];
  let sel = 'woodcutting';
  function skills(V) {
    const by = Object.fromEntries(V.skills.map(x => [x.skill, x])), s = by[sel] || V.skills[0], name = cap(s.skill), to99 = Math.min(100, s.mins / s.to99 * 100), nx = s.gear.find(g => !g.ok);
    draw($('#bd-skmain'), `<div class="ir-skg" data-rove role="group" aria-label="Skills">${ORDER.filter(k => by[k]).map(k => { const x = by[k], on = x === s; return `<button type="button" data-appsk="${k}" aria-pressed="${on}" tabindex="${on ? 0 : -1}" title="${cap(k)}" aria-label="${esc(`${cap(k)}, level ${x.level}, ${seen(x.mins)} seen`)}">${skIco(k)}<b>${x.level}</b><small>${x.mins >= 1 ? seen(x.mins) : ''}</small>${meter(x.mins / x.to99 * 100)}</button>`; }).join('')}</div><p>Total level <b class="y">${n0(V.total)}</b>. The time beside a level is what Discord saw.</p>`);
    draw($('#bd-skdet'), `<h2>${skIco(s.skill)}${name}</h2><div class="td-figs">${fig(s.level, `${P().pr('his')} level`, 'y')}${fig(s.real ?? '?', 'your level')}${fig(seen(s.mins), 'seen on Discord')}</div>
      ${s.level >= 99 ? '<p class="g">Maxed</p>' : goal('', `To ${s.level + 1}`, `${long(s.next)} more`, (s.mins - s.from) / Math.max(1, s.mins - s.from + s.next) * 100) + goal('', 'To 99', `${seen(s.mins)} of ${seen(s.to99)}, ${Math.round(to99)}%`, to99)}
      <h3>Gear from ${name}</h3>${s.gear.length ? `${items(`Gear from ${name}`, s.gear.map((g, i) => item(g.id, `${iname(g.id)}: ${name} ${g.req}, ${g.ok ? 'unlocked' : `${P().pr('his')} level is ${s.level}, yours ${s.real ?? 'not known'}`}`, i, { no: !g.ok, has: g.ok, n: g.req })))}
        <p>The number is the level that unlocks it.${nx ? ` Next: ${esc(iname(nx.id))} at ${name} ${nx.req}${s.real != null && s.real < nx.req ? ` (your real level is ${s.real})` : ''}.` : ''}</p>` : '<p>No gear for this skill. Its time still counts toward the total.</p>'}`);
  }

  // Outfits: time in their area; defenders come one at a time
  function outfits(V) {
    const row = (o) => { const done = o.ok || (o.step && o.got >= o.items.length);
      return `<div class="ir-row bd-out${done ? ' done' : ''}">${skIco(o.skill)}<span>${esc(o.name)}<small>${o.step ? `one every ${long(o.step)} in ${esc(o.where)}` : esc(o.where)}</small></span><span class="bd-when">${done ? 'Unlocked<small>every piece can be worn</small>' : o.step && o.got ? `${o.got} of ${o.items.length}<small>next in ${long(o.step - o.have % o.step)}</small>` : `${long(o.have)} of ${long(o.need)}${o.have ? `<small>${long(o.need - o.have)} to go</small>` : ''}`}</span>
        ${pics(o.items.map((x, i) => [x.id, iname(x.id), !(o.ok || (o.step && i < o.got))]))}${meter(o.have / o.need * 100)}</div>`; };
    const G = [['clan/skills/woodcutting.png', 'Skilling outfits', o => o.group === 'old' || o.group === 'skill'], ['clan/icons/minigame.png', 'Minigames and guilds', o => o.group === 'mini'], ['clan/skills/agility.png', 'Graceful colours, after the first Graceful set', o => o.group === 'graceful']];
    draw($('#outfits'), G.map(([icon, t, f]) => { const l = (V.outfits || []).filter(f); return l.length ? `<section class="bd-sec">${h3(px(icon), t, `<small>${l.filter(o => o.ok).length} of ${l.length}</small>`)}<div class="ir-two">${l.map(row).join('')}</div></section>` : ''; }).join(''));
  }

  // Unlocks: loot keys, skill capes, holidays, mega rares, and what your own account gives
  let allMega = false;
  function unlocks(V) {
    const k = V.keys || { n: 0 }, caps = V.capes || [], n99 = caps.filter(c => c.level >= 99).length, M = V.mega || [], A = V.account || {}, his = P().pr('his');
    draw($('#un-keys'), `${h3('', 'Buddy loot keys', '<small>one for every hour at bosses and raids</small>')}<div class="td-figs">${fig(k.n, `key${k.n === 1 ? '' : 's'} to open`)}${fig(long(k.next || 0), 'of bossing to the next')}${fig(k.opened || 0, 'opened')}${fig(k.megas || 0, 'mega rares')}</div>
      <p>${k.mega ? `1 in ${n0(k.mega)} holds a mega rare, the rest a boss or raid unique. ` : ''}Real drops still roll as they do.</p><div class="bu-acts"><button type="button" class="bu-btn2" data-openkey${k.n ? '' : ' aria-disabled="true" title="No keys yet"'}>Open a key</button></div>`);
    const cape = (id, name, what, has) => `<span class="bd-cape${has ? '' : ' no'}" role="img" title="${esc(`${name}: ${what}`)}" aria-label="${esc(`${name}: ${what}`)}">${art(id)}<small${has ? ' class="g"' : ''}>${has && what === '99' ? 99 : esc(what.replace(' of ', '/'))}</small></span>`;
    draw($('#un-capes'), `${h3('', 'Skill capes', `<small>${n99} of ${caps.length}</small>`)}<div class="bd-capes">${caps.map(c => cape(c.level >= 99 && n99 >= 2 ? c.trim : c.cape, `${cap(c.skill)} cape`, String(c.level), c.level >= 99)).join('')}${cape(13280, 'Max cape', `${n99} of ${caps.length}`, n99 > 0 && n99 === caps.length)}</div><p>The number is ${his} level. 99 gives the cape and its hood, a second 99 trims them, and every 99 gives the Max cape.</p>`);
    keep($('#un-hol'), (V.holidays?.list || []).map(h => `<div><section>${h3('', h.name, h.live ? '<span class="bu-state" data-s="run">on now</span>' : `<small>${esc(h.when)}</small>`)}<p>${h.live ? `${long(h.mins)} played this ${/^(December|October)$/.test(h.when) ? 'month' : 'week'}` : 'Comes back every year'}</p>
      ${h.items.map(it => `<div class="ir-row${it.got ? '' : ' no'}">${art(it.ids[0], '')}<span>${esc(it.name)}<small>${esc(it.how)}</small></span><span>${it.got ? '<span class="g">Unlocked</span>' : h.live && it.need ? `${long(Math.max(0, it.need - h.mins))} to go` : 'locked'}</span></div>`).join('')}
      ${h.key === 'xmas' && V.holidays.crackers ? `<div class="ir-row">${art(962, '')}<span>Christmas cracker<small>Pull it for a partyhat, colour picked at random</small></span><button type="button" class="bu-btn2" data-pullcracker>Pull</button></div>` : ''}</section></div>`).join(''));
    const mega = (m) => `<div class="ir-row${m.got ? '' : ' no'}">${art(m.id, '')}<span>${esc(iname(m.id).replace(' (uncharged)', ''))}<small>${esc(m.page || '')}</small></span><span>${m.got ? '<span class="g">Got it</span>' : m.per ? `1 in ${n0(m.per)}${m.mins ? `<small title="Average time Discord needs to see you there for one">about ${n0(Math.round(m.per * m.mins / 60))} h there</small>` : ''}` : ''}</span></div>`;
    const clue = (m) => /Treasure Trails/.test(m.page || ''), bosses = M.filter(m => !clue(m)), clues = M.filter(clue), b = $('#un-all'); b.hidden = M.length <= 9; b.textContent = allMega ? 'Show fewer' : `Show all ${M.length}`; b.setAttribute('aria-expanded', allMega);
    draw($('#un-mega'), !M.length ? '<p>The list comes from the game files on this PC.</p>' : `<div class="ir-two bd-three">${(allMega ? bosses : bosses.slice(0, 9)).map(mega).join('')}</div>${allMega && clues.length ? `<h4>From clue caskets</h4><div class="ir-two bd-three">${clues.map(mega).join('')}</div>` : ''}`);
    $('#un-src').textContent = A.synced ? 'read through WikiSync' : 'turn on the WikiSync plugin in RuneLite so the app can see your quests and diaries';
    const acc = (t, l, from, more = '') => `<div><section>${h3('', t, more || `<small>${l.filter(r => r.ok).length} of ${l.length}</small>`)}${l.map(r => `<div class="ir-row${r.ok ? '' : ' no'}">${art(r.id, '')}<span>${esc(iname(r.id))}<small>${esc(from(r))}</small></span><span>${r.ok ? '<span class="g">Unlocked</span>' : 'not yet'}</span></div>`).join('') || '<p>None yet.</p>'}</section></div>`;
    draw($('#un-acc'), acc('Quests', A.quests || [], r => r.quest) + acc('Achievement diaries', A.diaries || [], r => (r.tier ? `${r.area} ${['', 'easy', 'medium', 'hard', 'elite'][r.tier]}` : r.area)) + acc('Combat achievements', A.ca || [], r => `${r.tier} (${n0(r.need)} points)`, A.caPoints != null ? `<small>${n0(A.caPoints)} points</small>` : ''));
  }

  // Collection log: his own, laid out like the game's (every tab, page and slot from the game files)
  let clTab = 0, clPage = null;
  const rate = (c) => (c == null ? '' : c >= 1 ? 'always' : `1 in ${n0(Math.round(1 / c))}`), tone = (n, all) => (n >= all ? 'g' : n ? 'y' : 'r');
  function earn(p) {
    if (p.kind === 'kc') return `Earning on. When Discord shows you at ${p.name}, your character ${/Wintertodt|Tempoross|Zalcano|Hespori/.test(p.name) ? 'skills' : 'fights'} there; ${p.mins ? `about every ${p.mins >= 1 ? `${p.mins} min` : `${Math.round(p.mins * 60)} s`}` : 'every average kill'} adds a KC and a roll at the in-game drop rates.`;
    return { clue: "Earning on. Every in-app casket rolls its tier's real reward table, so any of these slots can drop.", event: 'Earning on. From the in-app random events.', pets: 'Earning on. Pets you roll anywhere in app land here too.' }[p.kind] || `Not set up yet. All ${p.items.length} slots are here; how they're earned gets decided later.`;
  }
  function clog(V) {
    const CL = P().CL, ready = !!CL?.ready; $('#bdl-none').hidden = ready; $('#bdl').hidden = !ready;
    if (ready) {
      const T = CL.tabs[clTab] || CL.tabs[0], p = T.pages.find(x => x.name === clPage) || T.pages[0], have = (x) => x.items.filter(inLog).length, all = new Set(CL.tabs.flatMap(t => t.pages.flatMap(x => x.items))), got = [...all].filter(inLog).length; clPage = p.name;
      draw($('#bdl-tabs'), CL.tabs.map((t, i) => `<button type="button" class="bu-tab" data-bdtab="${i}" aria-current="${t === T}">${esc(t.name)}</button>`).join(''));
      draw($('#bdl-got'), `Obtained: <b class="y">${n0(got)}/${n0(all.size)}</b>`);
      draw($('#bdl-list'), T.pages.map(x => { const w = `${x.name}, ${have(x)} of ${x.items.length}${x.kind === 'later' ? ', not set up yet' : ''}`; return `<button type="button" data-bdpage="${esc(x.name)}" class="${tone(have(x), x.items.length)}" aria-current="${x === p}" tabindex="${x === p ? 0 : -1}" title="${esc(w)}" aria-label="${esc(w)}">${esc(x.name)}</button>`; }).join(''));
      const rates = (id) => { const r = (CL.rates[id] || []).filter(x => !p.src || x[0] === p.src || p.kind !== 'kc')[0]; return r ? `, ${rate(r[1])}${r[2] > 1 ? ` (${r[2]} rolls)` : ''}` : ''; };
      const kc = p.kind === 'kc' ? [`${p.name.replace(/^The /, '')} kills`, p.kc] : p.kind === 'clue' ? [`${p.name.replace(/ Treasure Trails?.*$/, '').replace(/ \(Rare\)/, '')} clues completed`, V.clues.opened[p.name.split(' ')[0].toLowerCase()]] : null;
      draw($('#bdl-page'), `<h2>${esc(p.name)}</h2><p>Obtained: <span class="${tone(have(p), p.items.length)}">${have(p)}/${p.items.length}</span></p>${kc ? `<p>${esc(kc[0])}: <b class="y">${n0(kc[1])}</b></p>` : ''}
        ${items(p.name, p.items.map((id, i) => { const it = CL.items[id]; return item(id, `${iname(id)}, ${it ? `${n0(it.n)} so far, first on ${new Date(it.at).toLocaleDateString()}` : 'not in the log yet'}${rates(id)}`, i, { no: !it, n: it?.n > 1 ? it.n : null }); }))}<p>${esc(earn(p))}</p>`);
    }
    const G = V.skills.flatMap(s => s.gear.map(g => ({ ...g, skill: s.skill }))); $('#bdl-gn').textContent = `${G.filter(g => g.ok).length} of ${G.length}`;
    draw($('#bdl-gear'), items('Gear', G.map((g, i) => item(g.id, `${iname(g.id)}: ${cap(g.skill)} ${g.req}, ${g.ok ? 'unlocked' : 'not yet'}`, i, { no: !g.ok }))));
  }

  // Pets: his own from the log, and who hangs out by his side on the desktop
  let EX = null; const oldEx = R.extras; R.extras = (x) => { oldEx?.(x); EX = x; if (onBuddy() && cur() === 'pets' && P().V) pets(); };
  api.invoke('extras').then(x => { EX = x; paint(); }).catch(() => {});
  // the pets of the desktop come with the name of who walks there; the item of the same name has the picture
  const petItem = (name) => { const CL = P().CL, I = P().ICONS || {}, page = logPages().find(p => p.kind === 'pets')?.items || []; return page.concat(Object.keys(CL?.names || {})).find(id => (I[id]?.name || CL?.names?.[id] || '').toLowerCase() === name.toLowerCase()); };
  function pets() {
    const page = logPages().find(p => p.kind === 'pets'), list = EX?.pets || [], hangs = EX?.hang ? EX.hangPet : null;
    $('#bd-petn').textContent = page ? `${page.items.filter(inLog).length} of ${page.items.length}` : '';
    draw($('#bd-pets'), page ? items('Pets', [...page.items].sort((a, b) => inLog(b) - inLog(a)).map((id, i) => item(id, `${iname(id)}, ${inLog(id) ? 'rolled in app' : 'not yet'}`, i, { no: !inLog(id) }))) : '<p>The list comes from the game files on this PC.</p>');
    $('#bd-walkn').textContent = list.length ? `${list.length} can walk past` : 'none yet'; $('#bd-petnow').hidden = !list.length;
    keep($('#bd-walk'), list.length ? list.map(p => { const id = petItem(p.name), on = hangs === p.id; return `<div class="ir-row">${id ? art(id, '') : '<i></i>'}<span>${esc(p.name)}</span><button type="button" class="${on ? 'bu-btn2' : 'bu-btn3'}" data-hang="${p.id}" aria-pressed="${on}" aria-label="${esc(p.name)} hangs out by ${P().pr('his')} side">${on ? 'Hanging out' : 'Hang out'}</button></div>`; }).join('') + (EX?.hang ? '<div class="bu-acts"><button type="button" class="bu-btn3" data-hang="0">Nobody hangs out</button></div>' : '')
      : '<p>Get a pet, in game or in app, and it walks past now and then.</p>');
  }

  // Loot: every casket, the clue scrolls in his bag, and the time at bosses
  function loot(V) {
    const list = (V.recent || []).filter(r => r.type === 'casket' || r.type === 'reward').slice(0, 10);
    draw($('#bd-caskets'), list.map(r => { const [what, more] = W.moment(r, iname); return `<div class="ir-row bd-cask">${recentIcon(r)}<span>${esc(what)}<small>${esc(more)}, ${ago(r.at)}</small></span>${shareBtn(r)}${r.items?.length ? pics(r.items.map(stack)) : ''}</div>`; }).join('') || `<p>No caskets yet. A clue turns up about every ${V.everyClue} minutes of play.</p>`);
    draw($('#bd-bag'), `${openClue(V)}<p>About one per ${V.everyClue} minutes of play, plus clan rewards. Opened so far: ${V.tiers.map(t => `${V.clues.opened[t.tier] || 0} ${t.tier}`).join(', ')}.</p>`);
    draw($('#bd-bosses'), V.bosses.length ? `<div class="ir-wide"><table class="bu-table"><thead><tr><th>Boss</th><th data-num>Time</th><th data-num>Clues found there</th></tr></thead><tbody>${V.bosses.map(b => `<tr><td>${esc(b.name)}</td><td data-num class="y">${long(b.mins)}</td><td data-num>${b.clues || ''}</td></tr>`).join('')}</tbody></table></div><p>Discord only says where you are, so this is time and clues, not kills.</p>` : '<p>No boss time yet. When your Discord status shows a boss, the time lands here.</p>');
  }

  const ask = async (channel, arg, bad) => { const r = await api.invoke(channel, arg).catch(() => null); if (!r || r.ok === false) { toast(r?.msg || bad); return null; } return r; };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.bsub) return showBuddySub(d.bsub);
    if (d.appsk) { sel = d.appsk; if (!onBuddy()) showTab('buddy'); return cur() === 'skills' ? paint() : showBuddySub('skills'); }
    if (d.bdtab) { clTab = +d.bdtab; clPage = null; paint(); $('#bdl-list').scrollTop = $('#bdl-page').scrollTop = 0; return; }
    if (d.bdpage) { clPage = d.bdpage; paint(); $('#bdl-page').scrollTop = 0; return; }
    if (b.id === 'un-all') { allMega = !allMega; return paint(); }
    if (d.hang != null) return void working(b, async () => { const id = +d.hang; if (!await ask('setMascot', id ? { follower: id, hang: true } : { hang: false }, 'Could not change who hangs out. Try again.')) return; const x = await ask('extras', undefined, 'Could not read who hangs out.'); if (x) R.extras(x); });
    if (b.id === 'bd-petnow') return void working(b, () => ask('extras', { pet: true }, 'Could not walk one past. Try again.'));
    if (d.openkey != null) return void working(b, async () => { const r = await ask('charOpenKey', undefined, 'Could not open a key. Try again.'); if (!r) return;
      toast(r.mega ? `MEGA RARE! ${iname(r.id)}! Into the log${r.wearable ? ', and unlocked to wear' : ''}.` : r.id ? `${iname(r.id)} from the chest.${r.fresh ? ' New log slot!' : ''}` : 'The chest was empty.'); });
    if (d.pullcracker != null) return void working(b, async () => { const r = await ask('charPullCracker', undefined, 'Could not pull the cracker. Try again.'); if (r) toast(`Bang! A ${iname(r.id)}.`); });
  });

  // ---------- the casket window and share cards ----------
  function pop(cls, label, html) { // a window over the page; it takes itself away as it closes
    const w = overPage(document.createElement('dialog')); w.className = `bu-pop ${cls}`; w.setAttribute('aria-label', label); w.innerHTML = html; w.addEventListener('close', () => w.remove());
    w.addEventListener('click', (e) => { if (e.target.closest('[data-shut]')) w.close(); }); document.body.append(w); w.showModal(); return w;
  }
  // the page's messages lie under an open window, so it says its own; once it is closed the page does
  const SAID = '<p class="bd-said" role="status"></p>', say = (w, words) => { if (w.open) w.querySelector('.bd-said').textContent = words; else toast(words); };
  window.Buddy.casket = (r) => {
    const w = pop('td-game bd-casket', 'Clue scroll reward', `<p>You have completed ${n0(r.count)} ${esc(r.tier)} Treasure Trail${r.count > 1 ? 's' : ''}.</p>
      <div class="bd-loot" data-bu-object>${pics(r.items.map(stack))}</div><p>Your clue is worth <b class="r">${n0(r.worth)}</b> coins.</p>${SAID}
      <div class="bu-acts"><button type="button" class="bu-btn3" data-shut autofocus>Close</button><button type="button" class="bu-btn" data-cw="share">Share</button></div>`);
    w.querySelector('[data-cw]').addEventListener('click', () => { w.close(); share({ type: 'casket', tier: r.tier, items: r.items, worth: r.worth, rares: r.rares || [] }); });
    if (r.rares?.length) say(w, `${r.rares.map(iname).join(', ')}! ${r.wearable ? 'Into the log, and unlocked to wear.' : 'Into the log.'}`);
  };
  const coinPic = (q) => q >= 10000 ? 1004 : q >= 1000 ? 1003 : q >= 250 ? 1002 : q >= 100 ? 1001 : q >= 25 ? 1000 : q >= 5 ? 999 : q >= 4 ? 998 : q >= 3 ? 997 : q >= 2 ? 996 : 995;
  const loadImg = (src) => new Promise((res) => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  const iconSrc = (id) => { const m = /src="([^"]+)"/.exec(ic(id) || ''); return m ? m[1] : null; };
  // the card: the game's stone background and steel border, the game font, orange and yellow text like a game popup
  async function drawCard(c) {
    await document.fonts.load('16px "RuneScape UF"').catch(() => {});
    const W = 560, H = 200, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    const bg = await loadImg(SPR['297:0']), tile = await loadImg(SPR['1040:0']), border = await loadImg(BORDER || await borderUrl());
    if (bg) { for (let x = 0; x < W; x += bg.width) for (let y = 0; y < H; y += bg.height) g.drawImage(bg, x, y); } else { g.fillStyle = '#3e3529'; g.fillRect(0, 0, W, H); }
    if (tile) { g.save(); g.beginPath(); g.rect(14, 14, W - 28, H - 28); g.clip(); for (let x = 14; x < W - 14; x += tile.width) for (let y = 14; y < H - 14; y += tile.height) g.drawImage(tile, x, y); g.restore(); }
    if (border) { g.drawImage(border, 0, 0, 9, 9, 6, 6, 9, 9); g.drawImage(border, 18, 0, 9, 9, W - 15, 6, 9, 9); g.drawImage(border, 0, 18, 9, 9, 6, H - 15, 9, 9); g.drawImage(border, 18, 18, 9, 9, W - 15, H - 15, 9, 9);
      g.drawImage(border, 9, 0, 9, 9, 15, 6, W - 30, 9); g.drawImage(border, 9, 18, 9, 9, 15, H - 15, W - 30, 9); g.drawImage(border, 0, 9, 9, 9, 6, 15, 9, H - 30); g.drawImage(border, 18, 9, 9, 9, W - 15, 15, 9, H - 30); }
    else { g.strokeStyle = '#000'; g.lineWidth = 3; g.strokeRect(8, 8, W - 16, H - 16); }
    const txt = (t, x, y, col, size = 16, align = 'left') => { g.font = `${size}px "RuneScape UF", sans-serif`; g.textAlign = align; g.fillStyle = '#000'; g.fillText(t, x + 1, y + 1); g.fillStyle = col; g.fillText(t, x, y); };
    g.font = '32px "RuneScape UF", sans-serif'; txt(c.title, W / 2, 48, '#ff981f', g.measureText(c.title).width > W - 40 ? 16 : 32, 'center');
    const lines = Array.isArray(c.line) ? c.line : [c.line]; lines.filter(Boolean).forEach((l, i) => txt(l, W / 2, 76 + i * 20, '#ffff00', 16, 'center'));
    const pics = (await Promise.all((c.pics || []).slice(0, 8).map(p => loadImg(p.src).then(img => ({ ...p, img }))))).filter(p => p.img);
    const sz = c.big ? 64 : 48, gap = 10, x0 = W / 2 - (pics.length * (sz + gap) - gap) / 2;
    pics.forEach((p, i) => { const x = x0 + i * (sz + gap), y = H - (c.big ? 28 : 40) - sz; g.drawImage(p.img, x, y, sz, sz * p.img.height / p.img.width); if (p.qty > 1) txt(short(p.qty), x, y + 12, p.qty >= 1e7 ? '#00ff80' : p.qty >= 1e5 ? '#ffffff' : '#ffff00'); });
    txt(`${rsn() || 'My'}${rsn() ? "'s" : ''} buddy, Burrow Buddy`, W - 22, H - 22, '#c8b89a', 16, 'right');
    return cv.toDataURL('image/png');
  }
  function cardFor(r) {
    const who = rsn() ? `${rsn()}'s buddy` : 'My buddy';
    if (r.type === 'level') return { title: 'Congratulations!', line: [`${who} advanced a ${cap(r.skill)} level.`, `${cap(r.skill)} level is now ${r.level}.`], pics: [{ src: SK(r.skill) }, ...(r.items || []).slice(0, 3).map(id => ({ src: iconSrc(id) }))], big: true, text: `${who}: ${cap(r.skill)} level ${r.level}` };
    if (r.type === 'clog' && r.pet) return { title: 'You have a funny feeling like you\'re being followed.', line: `${who} got a pet: ${r.name}`, pics: [{ src: iconSrc(r.id) }], big: true, text: `${who} got a pet: ${r.name}` };
    if (r.type === 'clog') return { title: 'Collection log', line: [`New item:`, r.name], pics: [{ src: iconSrc(r.id) }], big: true, text: `${who}: new collection log item, ${r.name}` };
    if (r.type === 'outfit') return { title: `${r.name} unlocked`, line: `${who} earned it by time in its area.`, pics: (r.items || []).map(id => ({ src: iconSrc(id) })), text: `${who}: ${r.name} unlocked` };
    if (r.type === 'casket') return { title: `${cap(r.tier)} clue scroll reward`, line: `Your clue is worth ${(r.worth || 0).toLocaleString()} coins.`, pics: (r.items || []).map(x => ({ src: iconSrc(x.id === 995 ? coinPic(x.qty) : x.id), qty: x.qty })), text: `${who}: ${cap(r.tier)} casket worth ${(r.worth || 0).toLocaleString()} coins${r.rares?.length ? ` with ${r.rares.map(iname).join(', ')}` : ''}` };
    return null;
  }
  async function share(r) {
    const c = cardFor(r); if (!c) return;
    const png = await drawCard(c), hook = (data.cfgSecrets || []).includes('achievementsWebhook');
    const w = pop('ask bd-share', 'Share card', `<p class="bu-quiet">Share card</p><h2 class="bu-title">${esc(c.text)}</h2><div class="sheet-body"><img class="sheet-img px" src="${png}" alt="The card">
      <label class="sheet-field">Add a note (optional)<textarea class="bu-field" rows="2" maxlength="300"></textarea></label></div>${SAID}
      <div class="bu-acts"><button type="button" class="bu-btn3" data-shut autofocus>Close</button><button type="button" class="bu-btn3" data-sc="save">Save picture</button><button type="button" class="bu-btn3" data-sc="copy">Copy picture</button><button type="button" class="bu-btn" data-sc="post"${hook ? '' : ' aria-disabled="true" title="Add the #achievements webhook in Settings › Connections"'}>Post to #achievements</button></div>`);
    w.addEventListener('click', (e) => { const b = e.target.closest('[data-sc]'); if (!b) return; if (b.title && b.getAttribute('aria-disabled') === 'true') return say(w, b.title);
      working(b, async () => { w.querySelector('.bd-said').textContent = ''; const out = await api.invoke('shareCard', { png, title: c.text, op: b.dataset.sc, note: w.querySelector('textarea').value }).catch(() => null);
        if (out?.ok && b.dataset.sc === 'post') w.close(); say(w, out?.msg || (out?.ok ? 'Done.' : 'That didn\'t work.')); }); });
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-share]'); if (!b) return; const r = (P().V?.recent || []).find(x => String(x.id) === b.dataset.share && cardFor(x)); if (r) working(b, () => share(r)); }); // a loot key can carry the same id as the item it gave
  window.Buddy.share = share;

  // ---------- Today: Now playing ----------
  // The buddy's side of the Space panel: what he is up to beside the scene; Training, his session and Latest below it
  function nowCard() {
    const V = P().V, box = $('#np-body'), plate = $('#np-plate'); if (!box || !plate || !V) return; const held = V.clues?.held || [];
    const s = V.session, live = !!(s && s.live), now = V.now || {}, last = V.lastSession, ss = live ? s : last, h = (V.played || 0) / 60;
    const skill = now.skill && now.skill !== 'combat' ? now.skill : s?.skills?.[0]?.skill || (now.skill === 'combat' ? 'attack' : V.last?.skill) || 'attack', sk = V.skills.find(x => x.skill === skill);
    const timers = (data.iron?.timers || []).filter(t => t.endAt), soon = timers.filter(t => t.endAt > Date.now()).sort((a, b) => a.endAt - b.endAt)[0], ready = timers.filter(t => t.endAt <= Date.now());
    // with no Space showing, his head (the same picture as the app's) stands in its place
    const st = $('#np-stage'), head = window.BBHead ? `<img src="${window.BBHead}" alt="Your buddy">` : '';
    if (st && st.dataset.head !== (window.BBHead || '')) { st.innerHTML = head; st.dataset.head = window.BBHead || ''; }
    draw(plate, `<button type="button" class="td-name" data-tab-go="buddy" title="Open Buddy"><img class="px" src="../assets/clan/icons/hiscores.png" alt=""><span>${data.account?.rsn ? 'Buddy' : 'Your buddy'}</span></button>
      ${plateHead(V, live)}
      <div class="td-figs">${fig(num(V.total), 'total level')}${fig(`${h >= 100 ? Math.round(h).toLocaleString() : h.toFixed(1)} h`, 'played')}${fig(ss ? ss.levels.length : 0, 'levels')}${fig(held.length, `clue${held.length === 1 ? '' : 's'}`)}</div>`);
    const prog = sk ? (sk.level >= 99 ? 100 : (sk.mins - sk.from) / Math.max(1, sk.mins - sk.from + sk.next) * 100) : 0;
    const icon = (x) => x || '<i></i>', drops = ss?.drops || [];
    draw(box, `<div><h3>Training</h3>${sk ? goal(`<img class="px" src="${SK(sk.skill)}" alt="">`, `${cap(sk.skill)} ${sk.level}`, sk.level < 99 ? `${long(sk.next)} to ${sk.level + 1}` : 'Maxed', prog) : ''}
        <p>Farm runs: ${ready.length ? `${esc(ready.map(t => t.name).join(', '))} ready` : soon ? `${esc(soon.name)} ${until(soon.endAt)}` : 'none going'}</p><p>He levels from the time Discord shows you playing.</p></div>
      <div><h3>${live || !ss ? (ss ? 'This session' : 'Last session') : `Last session, ${ago(ss.last)}`}</h3>${ss ? `<div class="td-wk">${fig(long(ss.mins), 'played')}${fig(ss.levels.length, 'levels')}${fig(ss.clues, 'clues')}${fig(drops.length, 'drops')}</div>${drops.length ? `<div class="td-strip">${drops.slice(-8).map(d => `<span title="${esc(iname(d.id))}">${ic(d.id)}</span>`).join('')}</div>` : ''}`
        : "<p>Not seen playing yet. Turn on RuneLite's Discord plugin and play a bit.</p>"}
        ${held.length ? `<div class="td-new"><img class="px" src="../assets/fe/${CASKET[held[0]] || CASKET.easy}.png" alt=""><span>${held.length} clue${held.length > 1 ? 's' : ''} to open</span><button type="button" class="bu-btn2" data-openclue>Open one</button></div>` : ''}</div>
      <div><h3>Latest</h3>${(V.recent || []).slice(0, 3).map(x => `<div class="td-new">${icon(recentIcon(x))}<span title="${esc(recentText(x))}, ${ago(x.at)}">${esc(recentText(x))} <small>${ago(x.at)}</small></span>${shareBtn(x)}</div>`).join('') || '<p>Nothing yet. Levels, new log slots, outfits and caskets land here.</p>'}</div>`);
  }
  document.addEventListener('bb-head', () => nowCard());
  document.addEventListener('click', (e) => { const c = e.target.closest('#nowcard'); if (!c || e.target.closest('button,a,input,select,[data-openclue]')) return; showTab('buddy'); });
  const oldIron = R.iron; R.iron = (v) => { oldIron?.(v); nowCard(); };
  setInterval(nowCard, 60e3);

  // ---------- Clan link (Settings › OSRS) and the buddy board (Clan) ----------
  let CLV = null;
  async function clanLink(op) { CLV = await api.invoke('clanLink', op || {}); paintLink(); paintBoard(CLV.board); return CLV; }
  const tryLink = (op, bad) => clanLink(op).catch(() => { toast(bad); paintLink(); }); // drawn again from what is saved: a switch goes back
  function paintLink() {
    const v = CLV, box = $('#cl-body'); if (!box || !v) return;
    if (v.owner) {
      foldStat('clanlink', v.serve ? 'On' : 'Off', v.serve ? 'ok' : '');
      box.innerHTML = `<p class="bu-quiet">Clanmates' Burrow Buddy can level their buddy from your Discord bot, so they don't need a bot of their own. Their app asks this PC for their RuneLite status (and nothing else) with the clan code, through your phone address.</p>
        ${setUI.opt("Answer clanmates' apps", `${v.phoneOn ? '' : 'Uses the phone address. Set up Caddy under Connections › Phone first. '}Address: ${v.address}`, setUI.onoff('id="cl-serve"', v.serve))}
        ${v.serve ? `<p>Clan code: <code>${esc(v.code || '')}</code></p><div class="bu-acts"><button type="button" class="bu-btn2" id="cl-invite">Copy invite for clanmates</button><button type="button" class="bu-btn3" id="cl-new">New code</button></div><p class="bu-quiet">A new code stops old ones working. Clanmates paste the address and code in their Settings › OSRS › Clan link.</p>` : ''}`;
    } else {
      const c = v.client || {}; foldStat('clanlink', c.linked ? (c.ok ? 'Linked' : 'Not reaching the clan PC') : 'Not linked', c.linked ? (c.ok ? 'ok' : 'bad') : '');
      repaint(box, `<p class="bu-quiet">Link to your clan's Burrow Buddy and the clan's bot watches your RuneLite status in Discord for you. Your clan leader has the address and code.</p>
        ${setUI.opt('Clan address', '', `<input class="bu-field path" id="cl-url" value="${esc(c.url || '')}" placeholder="https://…">`)}${setUI.opt('Clan code', '', `<input class="bu-field path" id="cl-code" placeholder="${c.linked ? 'Saved. Type to change it' : 'From your clan leader'}">`)}${setUI.opt('Your Discord name', '', `<input class="bu-field path" id="cl-dc" value="${esc(c.discord || '')}" placeholder="Your Discord username">`)}
        <div class="bu-acts"><button type="button" class="bu-btn2" id="cl-link">${c.linked ? 'Save and check' : 'Link'}</button>${c.linked ? '<button type="button" class="bu-btn3" id="cl-unlink">Unlink</button>' : ''}<span class="bu-quiet">${c.linked ? (c.ok ? `Last answer ${ago(c.at)}${c.found === false ? '. The clan bot can\'t find that Discord name' : ''}` : esc(c.msg || '')) : ''}</span></div>`);
    }
  }
  document.addEventListener('change', (e) => { if (e.target.id === 'cl-serve') tryLink({ op: 'serve', on: e.target.checked }, "That didn't save. Try again."); });
  document.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.id === 'cl-invite') { const r = await api.invoke('clanLink', { op: 'copyInvite' }).catch(() => null); toast(r?.msg || "Couldn't copy the invite. Try again."); }
    if (t.id === 'cl-new' && await confirmSheet({ where: 'Clan link', title: 'Make a new clan code?', body: '<p>Clanmates using the old code stop levelling from your bot until they paste the new one.</p>', button: 'New code' })) tryLink({ op: 'newCode' }, "Couldn't make a new code. The old one still works.");
    if (t.id === 'cl-link') working(t, async () => { const r = await clanLink({ op: 'link', url: $('#cl-url').value, code: $('#cl-code').value, discord: $('#cl-dc').value }); if (r.client?.linked) document.querySelectorAll('#cl-body input').forEach((i) => { i.value = i.defaultValue; }); toast(r.msg || 'Saved.'); });
    if (t.id === 'cl-unlink') tryLink({ op: 'unlink' }, "Couldn't unlink. You are still linked.");
  });
  function paintBoard(list) {
    const box = $('#c-board'); if (!box) return;
    const friend = CLV?.owner === false;
    window.Today.draw(box, list?.length ? list.map((m, i) => `<div class="ir-row cl-br"><i>${i + 1}</i><span>${esc(m.name)}</span>${m.top ? `<img class="px" src="${SK(m.top)}" alt="Mostly ${esc(cap(m.top))}" title="Mostly ${esc(cap(m.top))}">` : '<i></i>'}<span class="bu-meter"><i style="width:${(m.mins / (list[0].mins || 1) * 100).toFixed(1)}%"></i></span><span>${hm(m.mins)}</span></div>`).join('')
      : friend && !CLV.client?.linked ? `<p>Link to your clan in Settings, OSRS, Clan link, to see the board.</p><button type="button" class="bu-btn3" data-tab-go="settings">Open Settings</button>` : `<p>${!friend && !data.discord?.connected ? 'Nobody knows: the bot is not connected.' : 'Nobody seen playing yet. It counts members whose Discord status shows RuneLite.'}</p>`);
  }
  R.clanBoard = (v) => { if (CLV && !CLV.owner) { CLV.board = v.board; CLV.client = { ...CLV.client, ...v }; paintLink(); } paintBoard(v.board); };
  clanLink(); setInterval(() => { if ($('#tab-clan')?.classList.contains('on')) clanLink(); }, 5 * 60e3);

  // ---------- bingo from the collection log ----------
  window.Buddy.bingoCells = () => {
    const CL = P().CL; if (!CL?.ready) { toast('The collection log is still loading from the game files.'); return null; }
    const pages = CL.tabs.filter(t => /boss|raid|clue/i.test(t.name)).flatMap(t => t.pages).filter(p => p.kind !== 'later' && p.items.length);
    const seen = new Set(), cells = [];
    for (const p of pages.sort(() => Math.random() - .5)) {
      const id = p.items[Math.floor(Math.random() * p.items.length)]; if (seen.has(id) || !iconSrc(id)) continue; seen.add(id);
      cells.push([CL.items?.[id] ? 'got' : 'pvm', iconSrc(id), `${iname(id)} (${p.name.replace(/^The /, '')})`]); if (cells.length === 24) break;
    }
    if (cells.length < 24) return null;
    cells.splice(12, 0, ['free', 'icons/clan-hub.png', 'FREE: Life is good here']); return cells;
  };

  // ---------- welcome steps (first run) ----------
  function wStep(n) { document.querySelectorAll('#w-steps [data-w]').forEach(x => x.setAttribute('aria-current', +x.dataset.w === n ? 'step' : 'false')); document.querySelectorAll('[data-wpane]').forEach(p => { p.hidden = +p.dataset.wpane !== n; }); if (n === 2) wCache(); }
  async function wCache() {
    const box = $('#w-cache'); box.innerHTML = '<p class="bu-quiet">Looking for RuneLite\'s game files…</p>';
    const w = await api.invoke('welcome').catch(() => ({}));
    if (!w.cache) { box.innerHTML = '<p>RuneLite\'s game files aren\'t on this PC yet. Open RuneLite once and log in, then press Check again.</p><button type="button" class="bu-btn2" id="w-recheck">Check again</button>'; return; }
    box.innerHTML = `<p><span class="bu-state" data-s="ok"></span> Found them.</p><div class="wrow"><button type="button" class="bu-btn2" id="w-copylook">Copy my real look</button><button type="button" class="bu-btn3" data-bgo="make">Make one myself</button></div><p class="bu-quiet" id="w-look-note">Copies your body and colours (from RuneLite's Fashionscape plugin) to your buddy. Gear comes from playing.</p>`;
  }
  document.addEventListener('click', async (e) => {
    const t = e.target, go = t.closest('[data-wgo]'); if (go) { wStep(+go.dataset.wgo); return; }
    const say = (id, words) => { $(id).textContent = words; };
    if (t.id === 'w-find') working(t, async () => { say('#w-find-note', 'Looking…'); const r = await api.invoke('detectType', { rsn: $('#w-rsn').value.trim() }).catch((err) => ({ msg: err.message }));
      say('#w-find-note', r.ok ? `Found ${r.rsn}: ${TYPE[r.type]?.[0] || r.type}. Change it below if that's wrong.` : r.msg || "Couldn't look it up."); if (r.ok) $('#w-type').value = r.type; });
    if (t.id === 'w-next1') working(t, async () => { const rsnV = $('#w-rsn').value.trim(); if (rsnV) { const type = ['regular', 'ironman', 'hardcore', 'ultimate'].includes($('#w-type').value) ? $('#w-type').value : 'ironman';
      const v = await api.invoke('account', { who: { rsn: rsnV, type } }).catch(() => null); if (!v) return say('#w-find-note', "That didn't save. Try again."); $('#ir-rsn').value = rsnV; $('#ir-type').value = type; R.account(v); } wStep(2); });
    if (t.id === 'w-recheck') wCache();
    if (t.id === 'w-copylook') working(t, async () => { const k = await api.invoke('charKits').catch(() => null); if (!k?.ok || !k.real?.source) return say('#w-look-note', 'No Fashionscape look found. Turn on RuneLite\'s Fashionscape plugin and log in once, or make one yourself.');
      const r = await api.invoke('charLook', { female: k.real.female, kits: k.real.kits, colors: k.real.colors }).catch(() => null); say('#w-look-note', r?.ok ? 'Done. Your buddy has your look.' : 'That didn\'t work. Make one yourself on the Buddy page.'); });
    if (t.id === 'w-next2') wStep(3);
    if (t.id === 'w-link') { const url = $('#w-cl-url').value.trim(); if (!url) { wStep(4); return; }
      working(t, async () => { const r = await api.invoke('clanLink', { op: 'link', url, code: $('#w-cl-code').value, discord: $('#w-cl-dc').value }).catch((err) => ({ msg: err.message })); say('#w-cl-note', r.msg || (r.ok ? '' : "Couldn't link it.")); if (!r.ok) return; await new Promise((go) => setTimeout(go, 900)); if ($('#w-steps [aria-current=step]').dataset.w === '3') wStep(4); }); }
    const m = t.closest('[data-wmode]'); if (m) working(m, async () => { const r = await api.invoke('welcome', { op: 'done', mode: m.dataset.wmode }).catch(() => null); if (!r) return toast("That didn't save. Try again."); if (r.restarting) return toast('Restarting in the server edition…'); toast('All set. Click him on the desktop for a pep talk.'); showTab('home'); });
    if (t.id === 'welcome-again') { await api.invoke('welcome', { op: 'again' }); showTab('welcome'); wStep(1); }
  });
  api.invoke('welcome').then(w => { if (w?.show) { showTab('welcome'); wStep(1); if (w.rsn) $('#w-rsn').value = w.rsn; } }).catch(() => {});

  // first paint
  setTimeout(() => { nowCard(); accountLook(); }, 300);
})();
