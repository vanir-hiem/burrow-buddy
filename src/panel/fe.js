// Adventurer page (approved mock-up v2): Overview (with goals), Skills grid, Bosses with pet art, Clog with
// pets and Hunting for, Progress. Loads after panel.js and uses its helpers ($, esc, ago, num, short, hrs, data, R, api).
(() => {
  const C = '../assets/clan/', F = '../assets/fe/', T = '../assets/today/';
  const WIKI = 'https://oldschool.runescape.wiki/images/';
  const wikiImg = (name) => WIKI + encodeURIComponent(String(name).replace(/ /g, '_')).replace(/%2F/g, '/') + '.png';
  const wikiPage = (n) => `https://oldschool.runescape.wiki/?search=${encodeURIComponent(n)}`;
  const px = (src, alt = '', fb = C + 'icons/clog.png') => `<img class="px" src="${src}" alt="${esc(alt)}" data-fefb="${fb}">`;
  const pb = (p, cls = '') => `<div class="pb${cls ? ' ' + cls : ''}"><i style="width:${Math.max(0, Math.min(100, p)).toFixed(1)}%"></i></div>`;
  const skb = (p) => `<div class="skb"><i style="width:${Math.max(0, Math.min(100, p)).toFixed(1)}%"></i></div>`;
  const CAP = 13034431;
  const XT = [0]; { let s = 0; for (let n = 1; n < 127; n++) { s += Math.floor(n + 300 * Math.pow(2, n / 7)); XT.push(Math.floor(s / 4)); } }
  const xpAt = (l) => XT[l - 1];
  const ORDER = ['attack', 'hitpoints', 'mining', 'strength', 'agility', 'smithing', 'defence', 'herblore', 'fishing', 'ranged', 'thieving', 'cooking', 'prayer', 'crafting', 'firemaking', 'magic', 'fletching', 'woodcutting', 'runecraft', 'slayer', 'farming', 'construction', 'hunter', 'sailing'];
  const sIco = (k) => `${C}skills/${k}.png`;
  // Missing images (an odd wiki name, offline) fall back quietly.
  document.addEventListener('error', (e) => { const t = e.target; if (t.tagName === 'IMG' && t.dataset.fefb) { const f = t.dataset.fefb; delete t.dataset.fefb; t.src = f; } }, true);

  // ---------- bosses: pet art and type ----------
  // Key is the boss name with only letters. [pet name, local icon or null, type]
  const BOSS = {
    abyssalsire: ['Abyssal orphan', null, 'Slayer'], alchemicalhydra: ['Ikkle hydra', 'ikkleHydraSerpentine', 'Slayer'], amoxliatl: ['Moxi', null, 'Other'], araxxor: ['Nid', null, 'Slayer'],
    artio: ['Callisto cub', 'callistoCub', 'Wilderness'], barrowschests: ['', 'b:barrows-brothers', 'Other'], barrows: ['', 'b:barrows-brothers', 'Other'], bryophyta: ['', null, 'Other'],
    callisto: ['Callisto cub', 'callistoCub', 'Wilderness'], calvarion: ["Vet'ion jr.", null, 'Wilderness'], cerberus: ['Hellpuppy', 'hellpuppy', 'Slayer'],
    chambersofxeric: ['Olmlet', 'olmlet', 'Raids'], chambersofxericchallengemode: ['Olmlet', 'olmlet', 'Raids'], chaoselemental: ['Pet chaos elemental', null, 'Wilderness'],
    chaosfanatic: ['Pet chaos elemental', null, 'Wilderness'], commanderzilyana: ['Pet zilyana', 'petZilyana', 'Other'], corporealbeast: ['Pet dark core', null, 'Other'],
    crazyarchaeologist: ['', null, 'Wilderness'], dagannothprime: ['Pet dagannoth prime', 'petDagannothPrime', 'Other'], dagannothrex: ['Pet dagannoth rex', 'petDagannothRex', 'Other'],
    dagannothsupreme: ['Pet dagannoth supreme', 'petDagannothSupreme', 'Other'], derangedarchaeologist: ['', null, 'Other'], dukesucellus: ['Baron', null, 'Other'],
    generalgraardor: ['Pet general graardor', 'petGeneralGraardor', 'Other'], giantmole: ['Baby mole', 'babyMole', 'Other'], grotesqueguardians: ['Noon', 'noon', 'Slayer'],
    hespori: ['', 'b:hespori', 'Skilling'], kalphitequeen: ['Kalphite princess', 'kalphitePrincess', 'Other'], kingblackdragon: ['Prince black dragon', null, 'Wilderness'],
    kraken: ['Pet kraken', 'petKraken', 'Slayer'], kreearra: ["Pet kree'arra", 'petKreearra', 'Other'], kriltsutsaroth: ["Pet k'ril tsutsaroth", 'petKrilTsutsaroth', 'Other'],
    lunarchests: ['', null, 'Other'], mimic: ['', null, 'Other'], nex: ['Nexling', 'nexling', 'Other'], nightmare: ['Little nightmare', null, 'Other'], phosanisnightmare: ['Little nightmare', null, 'Other'],
    obor: ['', null, 'Other'], phantommuspah: ['Muphin', null, 'Slayer'], sarachnis: ['Sraracha', 'sraracha', 'Other'], scorpia: ["Scorpia's offspring", null, 'Wilderness'],
    scurrius: ['Scurry', 'scurry', 'Other'], skotizo: ['Skotos', null, 'Other'], solheredit: ['Smol heredit', null, 'Other'], spindel: ['Venenatis spiderling', null, 'Wilderness'],
    tempoross: ['Tiny tempor', 'tinyTempor', 'Skilling'], thegauntlet: ['Youngllef', 'gauntletCape', 'Raids'], thecorruptedgauntlet: ['Youngllef', 'gauntletCape', 'Raids'],
    thehueycoatl: ['Huberte', null, 'Other'], theleviathan: ["Lil'viathan", null, 'Other'], theroyaltitans: ['Bran', null, 'Other'], thewhisperer: ['Wisp', null, 'Other'],
    theatreofblood: ["Lil' zik", 'lilZik', 'Raids'], theatreofbloodhardmode: ["Lil' zik", 'lilZik', 'Raids'], thermonuclearsmokedevil: ['Pet smoke devil', null, 'Slayer'],
    tombsofamascut: ["Tumeken's guardian", 'tumekensGuardian', 'Raids'], tombsofamascutexpertmode: ["Tumeken's guardian", 'tumekensGuardian', 'Raids'], tzkalzuk: ['Jal-nib-rek', null, 'Other'],
    tztokjad: ['Tzrek-jad', 'tzrekJad', 'Other'], vardorvis: ['Butch', null, 'Other'], venenatis: ['Venenatis spiderling', null, 'Wilderness'], vetion: ["Vet'ion jr.", null, 'Wilderness'],
    vorkath: ['Vorki', 'vorki', 'Other'], wintertodt: ['Phoenix', 'phoenix', 'Skilling'], zalcano: ['Smolcano', 'smolcano', 'Skilling'], zulrah: ['Pet snakeling', 'petSnakeling', 'Other'],
    herbiboar: ['Herbi', 'herbi', 'Skilling']
  };
  const bkey = (b) => String(b.name || b.boss).toLowerCase().replace(/[^a-z]/g, '');
  const bossInfo = (b) => BOSS[bkey(b)] || BOSS[String(b.boss || '').replace(/[^a-z]/g, '')] || ['', null, 'Other'];
  const bossArt = (b) => {
    const [pet, ic] = bossInfo(b);
    const fb = C + 'icons/slayer-master.png';
    if (ic?.startsWith('b:')) return px(`${C}bosses/${ic.slice(2)}.png`, b.name, fb);
    if (ic) return px(`${F}${ic}.png`, pet, fb);
    return pet ? px(wikiImg(pet), pet, fb) : px(fb, b.name);
  };
  const petsHave = () => new Set((data.temple?.pets?.have || []).map(n => n.toLowerCase()));

  // ---------- Overview ----------
  function overview(v) {
    const tiles = [['Total level', `${num(v.total)}<small>/${num(v.maxTotal)}</small>`, C + 'icons/hiscores.png'], ['Combat', v.combat ?? '?', sIco('attack')], ['Total XP', short(v.totalXp), C + 'icons/hiscores.png'],
      ['EHP', num(v.ehp) + (v.ehpRank ? `<small>#${short(v.ehpRank)}</small>` : ''), C + 'icons/wom.png'], ['EHB', num(v.ehb), C + 'icons/wom.png'], ['Time to max', hrs(v.ttm), C + 'icons/wom.png'],
      ['99s', `${v.count99}<small>/${v.skills.length}</small>`, C + 'icons/thieving-cape.png'], ['Clog slots', `${v.clog?.count ?? '?'}${data.temple?.of ? `<small>/${num(data.temple.of)}</small>` : ''}`, C + 'icons/clog.png'],
      ['Quests', v.quests ? `${v.quests.done}<small>/${v.quests.total}</small>` : '?', C + 'icons/compass.png'], ['Diaries', v.diaryDone != null ? `${v.diaryDone}<small>/${v.diaryOf}</small>` : '?', C + 'icons/diary.png']];
    // 0.20.0: the Space card layout (band + plate, the ten numbers and the max cape below)
    $('#fe2-plate').innerHTML = `<div class="sc-nm">${px(T + 'fe-helm.png', 'Ironman')}<b>${esc(v.rsn)}</b></div>
      <div class="sc-pill">${px(T + 'fe-badge.png')}${esc(v.type === 'ironman' ? 'Ironman' : v.type)} · Combat ${v.combat ?? '?'}</div>
      <div class="sc-four"><div><b>${num(v.total)}</b><span>total</span></div><div><b>${num(v.ehp)}</b><span>EHP</span></div><div><b>${num(v.ehb)}</b><span>EHB</span></div><div><b>${v.ttm == null ? '?' : Math.round(v.ttm).toLocaleString() + 'h'}</b><span>to max</span></div></div>`;
    const upd = v.womUpdated ? `from Wise Old Man, updated ${ago(v.womUpdated)}` : 'from Wise Old Man';
    $('#fe2-info').innerHTML = `<div class="sc-blk"><div class="sc-sh">Your account</div><div class="sc-tiles ten">${tiles.map(([l, x, i]) => `<div><span class="ti"><img class="px" src="${i}" alt=""></span><b>${x}</b>${l}</div>`).join('')}</div></div>
      <div class="sc-blk"><div class="sc-sh">Max cape <span>${v.maxPct.toFixed(1)}%</span></div><div class="sc-rows">
        <div class="sc-row link" data-feskill="" title="Open Skills"><span class="ic">${px(C + 'icons/thieving-cape.png')}</span><span class="t">Max cape ›</span><span class="v">${v.maxPct.toFixed(1)}%</span><div class="sc-bar"><i style="width:${Math.max(0, Math.min(100, v.maxPct)).toFixed(1)}%"></i></div></div>
        <div class="sc-t2">${short(v.xpToMax)} XP to go · about ${hrs(v.ttm)} of efficient play</div>
        <div class="sc-row"><span class="ic">${px(C + 'icons/wom.png')}</span><span class="t">EHP rank</span><span class="v">${v.ehpRank ? '#' + short(v.ehpRank) : '?'}</span></div>
        <div class="sc-t2">${esc(upd)}</div></div></div>`;
    goals(v);
    const wk = v.gains?.week, sk = wk?.skills || [], levels = sk.reduce((a, s) => a + (s.levels || 0), 0), tb = wk?.bosses?.[0];
    $('#fe-week').innerHTML = wk ? `<div class="wkg"><div><b class="g">+${short(wk.xp)}</b><span>xp gained</span></div><div><b>+${(wk.ehp || 0).toFixed(1)}</b><span>EHP</span></div><div><b>+${(wk.ehb || 0).toFixed(1)}</b><span>EHB</span></div><div><b>+${levels}</b><span>levels</span></div>
      <div><b>+${wk.clogs}</b><span>clog slots</span></div><div><b>${tb ? num(tb.kills) : 0}</b><span>${tb ? esc(tb.name) + ' kc' : 'boss kills'}</span></div><div><b>${wk.bosses.reduce((a, b) => a + b.kills, 0)}</b><span>kills in all</span></div><div><b>${sk[0] ? esc(sk[0].name) : '-'}</b><span>top skill</span></div></div>`
      : '<p class="muted">No gains yet. Press Update WOM after a session.</p>';
    $('#fe-wkskills').innerHTML = sk.slice(0, 4).map(s => `<div class="qrow">${px(sIco(s.skill))}<div class="grow">${esc(s.name)}</div><span class="r">+${short(s.xp)} XP${s.levels ? ` · +${s.levels} lvl` : ''}</span></div>`).join('') || '<p class="muted small">Nothing yet this week.</p>';
    const close = v.skills.filter(s => s.level < 99).sort((a, b) => a.to99 - b.to99).slice(0, 4);
    $('#fe-closest').innerHTML = close.map(s => `<div class="qrow click" data-feskill="${s.skill}">${px(sIco(s.skill))}<div class="grow"><b>${esc(s.name)} ${s.level}</b>${skb(100 * s.xp / CAP)}</div><span class="r">${short(s.to99)} XP to 99</span></div>`).join('') || '<p class="muted">You\'re maxed. Go touch grass. Then come back.</p>';
    $('#fe-lowest').innerHTML = [...v.skills].sort((a, b) => a.xp - b.xp).slice(0, 3).map(s => `<div class="qrow click" data-feskill="${s.skill}">${px(sIco(s.skill))}<div class="grow"><b>${esc(s.name)} ${s.level}</b></div><span class="r">${short(s.xp)} XP</span></div>`).join('');
    $('#fe-topbosses').innerHTML = v.bosses.slice(0, 4).map(b => `<div class="qrow">${bossArt(b)}<div class="grow">${esc(b.name)}</div><b>${num(b.kills)}</b></div>`).join('') || '<p class="muted">No kc yet.</p>';
  }
  const RATE_LABEL = { clog: 'slots/h', boss: 'kills/h', custom: 'hours' };
  function goals(v) {
    const gl = v.goals?.list || [], next = v.goals?.next;
    const cur = (g) => g.kind === 'diary' || g.kind === 'quest' ? '' : g.have != null ? `${num(g.have)}${g.need != null ? ` → ${num(g.need)}` : ''}` : '';
    const eta = (g) => { if (g.done) return ''; const b = []; if (g.etaHours != null) b.push(`about ${g.etaHours < 1 ? Math.max(1, Math.round(g.etaHours * 60)) + ' min' : g.etaHours < 10 ? g.etaHours.toFixed(1) + ' h' : Math.round(g.etaHours).toLocaleString() + ' h'} ${g.ownRate ? ' at your rate' : ' of efficient play'}`); if (g.paceWeeks != null) b.push(g.paceWeeks < 1 ? 'this week at your current pace' : `${g.paceWeeks < 10 ? g.paceWeeks.toFixed(1) : Math.round(g.paceWeeks)} weeks at this week's pace`); return b.join(' · '); };
    $('#ir-goals').innerHTML = gl.length ? gl.map(g => `<div class="grw ${g.done ? 'done' : ''}">${g.icon ? `<img class="ic px" src="${C}${g.icon}" alt="">` : `<span class="gdot">${g.done ? '✓' : '•'}</span>`}
      <div><div class="t"><b>${esc(g.text)}</b><span>${g.done ? 'done' : esc(cur(g))}</span></div>${pb(g.pct, g.done ? 'ok' : '')}${eta(g) ? `<div class="e">${esc(eta(g))}</div>` : ''}</div>
      <div class="acts">${g.kind === 'custom' ? `<button class="small ghost" data-gtoggle="${g.id}">${g.done ? 'Undo' : 'Done'}</button>` : ''}${g.need != null && g.kind !== 'quest' && g.kind !== 'diary' ? `<input class="dtinput" data-gtarget="${g.id}" value="${g.need}" title="Target">` : ''}${RATE_LABEL[g.kind] && !g.done ? `<input class="dtinput" data-grate="${g.id}" value="${g.rate?.n ?? ''}" placeholder="${RATE_LABEL[g.kind]}" title="Your own rate (${RATE_LABEL[g.kind]}). Leave empty to use Burrow Buddy's.">` : ''}<button class="small ghost" data-gmove="${g.id}|-1" title="Up">↑</button><button class="small ghost" data-gmove="${g.id}|1" title="Down">↓</button><button class="small ghost" data-gdel="${g.id}" title="Remove">✕</button></div></div>`).join('')
      : `<p class="muted">No goals yet. Press Edit to add one${next ? `, or Burrow Buddy will keep suggesting <b>${esc(next.text)}</b>` : ''}.</p>`;
    const open = gl.filter(g => !g.done), est = open.filter(g => g.etaHours != null), sum = est.reduce((a, g) => a + g.etaHours, 0);
    $('#goaleta').textContent = est.length ? `About ${Math.round(sum).toLocaleString()} hours${est.some(g => g.ownRate) ? '' : ' of efficient play'} to finish ${est.length === open.length ? 'every goal' : `the ${est.length} goals Burrow Buddy can estimate`}.` : '';
    $('#goaleta').classList.toggle('hidden', !est.length);
  }

  // ---------- Skills ----------
  let sel = null, view = 'table', sort = 'game'; // 0.17.0: the table is the default
  function skills(v) {
    const L = [...v.skills].sort(sort === 'level' ? (a, b) => a.xp - b.xp : sort === 'to99' ? (a, b) => (a.level >= 99) - (b.level >= 99) || a.to99 - b.to99 : sort === 'xp' ? (a, b) => b.xp - a.xp : sort === 'rank' ? (a, b) => (a.rank || 9e9) - (b.rank || 9e9) : (a, b) => ORDER.indexOf(a.skill) - ORDER.indexOf(b.skill));
    if (!sel || !v.skills.some(s => s.skill === sel)) sel = (v.gains?.week?.skills?.[0]?.skill) || L.find(s => s.level < 99)?.skill || L[0]?.skill;
    $('#fe-skhead').innerHTML = `<div class="sk-total">${px(C + 'icons/hiscores.png')}<div><b>${num(v.total)}</b><span> / ${num(v.maxTotal)} total level</span><div class="bsub"><b>${v.count99}</b> × 99 · ${short(v.xpToMax)} XP to max · about ${hrs(v.ttm)} of efficient play</div></div></div>
      <div class="sk-bar"><div class="t"><b>Max cape</b><span>${v.maxPct.toFixed(1)}%</span></div>${pb(v.maxPct, 'big')}</div>
      <div class="sk-ctl"><div class="seg" id="skview"><button class="${view === 'grid' ? 'on' : ''}" data-v="grid">Grid</button><button class="${view === 'table' ? 'on' : ''}" data-v="table">Table</button></div>
        <select id="sksort">${[['game', 'Game order'], ['level', 'Lowest level first'], ['to99', 'Closest to 99'], ['xp', 'Most XP'], ['rank', 'Best rank']].map(([k, l]) => `<option value="${k}" ${k === sort ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`;
    $('#skmain').innerHTML = view === 'grid'
      ? `<div class="skgrid">${L.map(s => `<div class="sc ${s.level >= 99 ? 'm99' : ''} ${s.skill === sel ? 'sel' : ''}" data-pick="${s.skill}">${px(sIco(s.skill))}<div><div class="nm">${esc(s.name)}</div><div class="lv">${s.level}<small> / 99</small></div></div>${skb(100 * s.xp / CAP)}</div>`).join('')}</div>`
      : `<div class="card"><table class="sktbl"><tr><th>Skill</th><th>Lvl</th><th>XP</th><th>Iron rank</th><th>To next</th><th>To 99</th><th class="bc"></th></tr>${L.map(s => `<tr class="r ${s.skill === sel ? 'sel' : ''}" data-pick="${s.skill}"><td><img class="px" src="${sIco(s.skill)}" alt="">${esc(s.name)}</td><td><b>${s.level}</b></td><td>${num(s.xp)}</td><td class="muted">${s.rank ? num(s.rank) : '-'}</td><td class="muted">${s.level >= 99 ? '-' : short(s.toNext)}</td><td>${s.level >= 99 ? 'Maxed' : short(s.to99)}</td><td>${pb(100 * s.xp / CAP, s.level >= 99 ? 'ok' : '')}</td></tr>`).join('')}</table></div>`;
    const s = v.skills.find(x => x.skill === sel); if (!s) { $('#skdet').innerHTML = ''; return; }
    const lv = Math.min(s.level, 99), nl = s.level >= 99 ? null : s.level + 1, p = nl ? (100 * (s.xp - xpAt(lv))) / (xpAt(nl) - xpAt(lv)) : 100;
    const wk = (v.gains?.week?.skills || []).find(x => x.skill === s.skill);
    $('#skdet').innerHTML = `<div class="hd">${px(sIco(s.skill))}<div><b>${esc(s.name)}</b><span>Level ${s.level} of 99</span></div></div>
      ${nl ? `<div class="t" style="display:flex;justify-content:space-between;font-size:12.5px"><span class="muted">Level ${nl}</span><span>${Math.floor(p)}%</span></div>${pb(p, 'big')}` : pb(100, 'big ok')}
      <div class="kv2"><span>XP</span><b>${num(s.xp)}</b><span>To next level</span><b>${nl ? num(s.toNext) : '-'}</b><span>To 99</span><b>${s.level >= 99 ? 'Maxed' : num(s.to99)}</b><span>Iron rank</span><b>${s.rank ? '#' + num(s.rank) : '-'}</b><span>This week</span><b>${wk ? '+' + short(wk.xp) : '-'}</b></div>
      <div class="btns">${s.level < 99 ? `<button class="small" data-skgoal="${s.skill}">Make it a goal</button>` : ''}<button class="small ghost" data-url="${s.wiki}">Wiki guide</button></div>`;
  }

  // ---------- Bosses ----------
  let bfilter = 'All';
  function bosses(v) {
    const have = petsHave(), L0 = v.bosses || [];
    const tk = L0.reduce((a, b) => a + b.kills, 0);
    $('#bostat').innerHTML = `<div><b>${L0.length}</b><span>bosses with 5+ kc</span></div><div><b>${num(tk)}</b><span>total kills</span></div><div><b>${num(v.ehb)}</b><span>EHB</span></div><div><b>${L0[0] ? esc(L0[0].name) : '-'}</b><span>most kc</span></div>`;
    $('#bochips').innerHTML = ['All', 'Raids', 'Slayer', 'Skilling', 'Wilderness', 'Other', 'Pets I have'].map(c => `<span class="chip ${c === bfilter ? 'on' : ''}" data-bf="${c}">${c}</span>`).join('');
    const q = $('#bosearch').value.toLowerCase(), o = $('#bosort').value;
    const gotPet = (b) => { const p = bossInfo(b)[0]; return !!p && have.has(p.toLowerCase()); };
    const L = L0.filter(b => (!q || b.name.toLowerCase().includes(q)) && (bfilter === 'All' || (bfilter === 'Pets I have' ? gotPet(b) : bossInfo(b)[2] === bfilter)))
      .sort(o === 'az' ? (a, b) => a.name.localeCompare(b.name) : o === 'rank' ? (a, b) => (a.rank || 9e9) - (b.rank || 9e9) : o === 'ehb' ? (a, b) => (b.ehb || 0) - (a.ehb || 0) : (a, b) => b.kills - a.kills);
    $('#bogrid').innerHTML = L.map(b => `<div class="bo" data-url="${b.wiki}" title="Open ${esc(b.name)} on the wiki">${gotPet(b) ? '<span class="ptag">PET</span>' : ''}<div class="art">${bossArt(b)}</div><div style="min-width:0"><div class="nm">${esc(b.name)}</div><div class="kc">${num(b.kills)}<small>kc</small></div><div class="bsub">${b.rank ? `rank #${num(b.rank)}` : 'unranked'}${b.ehb ? ` · ${b.ehb.toFixed(1)} EHB` : ''}</div></div></div>`).join('')
      || `<p class="muted">${L0.length ? 'No bosses match.' : 'No boss kills on the hiscores yet (you need 5+ kc to show).'}</p>`;
    const CL = { beginner: 'rewardCasketBeginner', easy: 'rewardCasketEasy', medium: 'rewardCasketMedium', hard: 'rewardCasketHard', elite: 'rewardCasketElite', master: 'rewardCasketMaster' };
    const clues = (v.clues || []).filter(c => CL[c.name.toLowerCase()]), all = (v.clues || []).find(c => c.name === 'all');
    $('#clue-sub').textContent = `${all ? num(all.score) + ' done · ' : ''}caskets opened, from the hiscores`;
    $('#clues').innerHTML = clues.map(c => `<div class="clue">${px(`${F}${CL[c.name.toLowerCase()]}.png`)}<b>${num(c.score)}</b><span>${esc(c.name[0].toUpperCase() + c.name.slice(1))}</span><span class="dim">${c.rank ? `rank #${short(c.rank)}` : 'unranked'}</span></div>`).join('') || '<p class="muted">No clue data.</p>';
  }

  // ---------- Clog ----------
  function clogHead(v) {
    const t = data.temple, of = t?.of || null, n = v?.clog?.count ?? t?.got ?? null, p = of && n != null ? (100 * n) / of : 0;
    $('#clhead').innerHTML = `${px(F + 'collectionLog.png')}<div class="grow"><div class="t" style="display:flex;justify-content:space-between;align-items:baseline"><div><b class="big">${n ?? '?'}</b><span class="muted"> / ${of ? num(of) : '?'} slots</span></div><span class="muted">${of ? Math.round(p) + '%' : ''}</span></div>${pb(p, 'big')}
      <div class="muted small" style="margin-top:6px">${v?.clog?.rank ? `Iron rank <b>#${num(v.clog.rank)}</b> · ` : ''}${v?.gains?.week ? `<b class="okc">+${v.gains.week.clogs}</b> this week · ` : ''}${v?.gains?.month ? `<b class="okc">+${v.gains.month.clogs}</b> this month · ` : ''}Slot count comes from the hiscores, so open your log in game once after you get something.${v?.links?.clog ? ` <a class="lnk" data-url="${v.links.clog}">Full log on TempleOSRS</a>` : ''}</div></div>`;
  }
  function pets() {
    const P = data.temple?.pets, have = P?.have || [];
    $('#pets-sub').textContent = P ? `${have.length} of ${P.of}` : '';
    $('#pets').innerHTML = have.length ? have.map(n => `<div title="${esc(n)}"><img class="px" src="${wikiImg(n)}" alt="" data-fefb="${C}icons/clog.png"><span>${esc(n)}</span></div>`).join('')
      : `<p class="muted small" style="grid-column:1/-1">${P ? 'No pets yet. The grind continues.' : 'Burrow Buddy reads your pets from TempleOSRS once your collection log syncs.'}</p>`;
  }
  function hunt() {
    const L = data.iron?.clog || []; const box = $('#hunt'); if (!box) return;
    box.innerHTML = L.map((h, i) => `<div class="hu ${h.got ? 'got' : ''}"><div class="art"><img class="px" src="${wikiImg(h.name)}" alt="" data-fefb="${C}icons/clog.png"></div><div style="min-width:0"><b><a class="lnk" data-url="${wikiPage(h.name)}">${esc(h.name)}</a></b><div class="s">${h.got ? `Got it ${ago(h.at)}! GZ` : 'Tap the name for drop rates on the wiki'}</div></div>
      <div><span class="view-only">${h.got ? '' : `<button class="small" data-cloggot="${i}">Got it!</button>`}</span><span class="edit-only"><button class="small ghost" data-hmv="${i}|-1">↑</button><button class="small ghost" data-hmv="${i}|1">↓</button><button class="small ghost" data-hdel="${i}">✕</button></span></div></div>`).join('')
      || '<p class="muted">No items yet. What are you hunting? Press Edit to add some.</p>';
    cats();
  }
  const TABI = { Bosses: C + 'icons/clog.png', Raids: C + 'icons/raids.png', Clues: F + 'rewardCasketElite.png', Minigames: C + 'icons/minigame.png', Other: C + 'icons/compass.png' };
  let openCats = new Set(['Bosses']);
  function cats() {
    const v = data.temple, box = $('#tp-clog'); if (!box || !v) return;
    const errs = Object.values(v.errors || {});
    $('#tp-sub').textContent = v.ready ? `from ${v.source}${v.at ? ` · updated ${ago(v.at)}` : ''}` : '';
    if (!v.ready) { box.innerHTML = `<p class="muted">${esc(v.error || errs.join(' ') || 'Loading…')}</p>`; return; }
    const hunting = new Set((data.iron?.clog || []).map(g => g.name.toLowerCase()));
    box.innerHTML = (errs.length ? `<div class="warnline">${esc(errs.join(' · '))}</div>` : '') + v.tabs.map(t => `<details class="cat" data-cat="${esc(t.tab)}" ${openCats.has(t.tab) ? 'open' : ''}><summary><img class="px" src="${TABI[t.tab] || C + 'icons/clog.png'}" alt=""><span class="n">${esc(t.tab)}</span>${pb(100 * t.got / Math.max(1, t.of))}<span class="c">${t.got} / ${t.of}</span><span class="ar">›</span></summary>
      <div class="inner">${t.pages.map(p => `<div class="sub2"><div class="h"><b>${esc(p.page)}</b><span>${p.got} / ${p.of}</span></div>${pb(100 * p.got / Math.max(1, p.of))}${p.missing.length ? `<div class="miss">${p.missing.map(m => { const on = hunting.has(m.toLowerCase()); return `<span class="mi ${on ? 'on' : ''}"><img class="px" src="${wikiImg(m)}" alt="" data-fefb="${C}icons/clog.png">${esc(m)}${on ? ' · hunting' : `<button data-clogadd="${esc(m)}">+ Hunt</button>`}</span>`; }).join('')}</div>` : '<div class="muted small" style="margin-top:4px">Page complete. GZ!</div>'}</div>`).join('')}</div></details>`).join('');
  }

  // ---------- Progress ----------
  let gp = 'week';
  function gains(v) {
    document.querySelectorAll('#gseg button').forEach(b => b.classList.toggle('on', b.dataset.g === gp));
    const g = v.gains?.[gp];
    $('#gains').innerHTML = !g ? '<p class="muted">No gains data yet.</p>' : `<div class="minis3"><div><b class="okc">+${short(g.xp)}</b><span>XP</span></div><div><b>+${(g.ehp || 0).toFixed(2)}</b><span>EHP</span></div><div><b>+${(g.ehb || 0).toFixed(2)}</b><span>EHB</span></div><div><b>+${g.clogs}</b><span>clog slots</span></div></div>
      <div class="gcols"><div><div class="qh">Skills</div>${g.skills.map(s => `<div class="gl">${px(sIco(s.skill))}<span class="grow">${esc(s.name)}</span><b>+${short(s.xp)}</b><span class="lv">${s.levels ? `+${s.levels} lvl` : ''}</span></div>`).join('') || '<p class="muted small">No XP gained.</p>'}</div>
      <div><div class="qh">Bosses</div>${g.bosses.length ? g.bosses.map(b => `<div class="gl">${bossArt(b)}<span class="grow">${esc(b.name)}</span><b>+${num(b.kills)}</b><span class="lv">kc</span></div>`).join('') : '<p class="muted small">No kills yet. The bosses can wait.</p>'}</div></div>`;
  }
  const DI = { ardougne: 'ardougneCloak1', desert: 'desertAmulet1', falador: 'faladorShield1', fremennik: 'fremennikSeaBoots1', kandarin: 'kandarinHeadgear1', karamja: 'karamjaGloves1', kourend: 'radasBlessing1', lumbridge: 'explorersRing1', morytania: 'morytaniaLegs1', varrock: 'varrockArmour1', western: 'westernBanner1', wilderness: 'wildernessSword1' };
  function progress(v) {
    gains(v);
    const q = v.quests;
    const qrow = (n, goal) => `<div class="ql">${px(C + 'icons/compass.png')}<span class="grow"><a class="lnk" data-url="${wikiPage(n)}">${esc(n)}</a></span>${goal ? `<button class="small ghost" data-qgoal="${esc(n)}">Make it a goal</button>` : ''}</div>`;
    $('#q-sub').textContent = q ? (q.total - q.done ? `${q.total - q.done} to go for the quest cape` : 'Quest cape material!') : '';
    $('#fe-quests').innerHTML = q ? `<div class="minis3"><div><b>${q.done}</b><span>done</span></div><div><b>${q.started.length}</b><span>started</span></div><div><b>${q.notStarted.length}</b><span>not started</span></div><div><b>${q.total}</b><span>in all</span></div></div>
      ${pb(100 * q.done / Math.max(1, q.total), 'big')}
      ${q.started.length ? `<div class="label">In progress</div>${q.started.map(n => qrow(n, true)).join('')}` : ''}
      ${q.notStarted.length ? `<details class="fold"><summary>Not started (${q.notStarted.length})</summary>${q.notStarted.map(n => qrow(n, true)).join('')}</details>` : ''}`
      : `<p class="muted">${esc(v.errors?.wikisync || 'No WikiSync data yet.')} Log in with RuneLite (WikiSync plugin on) and open your quest list once.</p>`;
    const d = v.diaries, elite = d ? d.filter(a => a.tiers[3]?.done).length : 0;
    $('#d-sub').textContent = d ? `${v.diaryDone} of ${v.diaryOf} tiers · ${elite} elite` : '';
    $('#fe-diary').innerHTML = d ? `<table class="diary"><tr><th></th><th>Easy</th><th>Medium</th><th>Hard</th><th>Elite</th></tr>${d.map(a => { const ic = DI[Object.keys(DI).find(k => a.area.toLowerCase().startsWith(k))]; return `<tr><td class="ar">${ic ? px(F + ic + '.png') : ''}<a class="lnk" data-url="${wikiPage(a.area + ' Diary')}">${esc(a.area)}</a></td>${a.tiers.map(t => t.done ? '<td class="ok">✓</td>' : `<td class="${t.got ? 'part' : 'none'}" title="${t.got}/${t.of} tasks">${t.of ? `${t.got}/${t.of}` : '-'}<span class="plus" data-dgoal="${esc(a.area)}|${t.tier}" title="Make it a goal">+</span></td>`).join('')}</tr>`; }).join('')}</table>
      <p class="muted small" style="margin:8px 0 0">Green is done, a number is tasks so far. Press + on a tier to make it a goal.</p>`
      : `<p class="muted">${esc(v.errors?.wikisync || 'No WikiSync data yet.')}</p>`;
    $('#fe-ca').innerHTML = v.ca ? `<div class="minis3"><div><b>${num(v.ca.count)}</b><span>tasks done</span></div></div><p class="muted small" style="margin:8px 0 0">WikiSync gives Burrow Buddy which tasks are done but not your points, so the tier isn't shown yet. <a class="lnk" data-url="${wikiPage('Combat Achievements')}">Points on the wiki</a></p>`
      : '<p class="muted">No combat achievement data from WikiSync yet.</p>';
  }

  // ---------- 3D model: one model, shown on Today or here ----------
  function moveStage(on) {
    const st = $('#fe-stage'); if (!st) return;
    const to = on ? $('#fe2-slot') : $('#q-iron'); if (!to || st.parentElement === to) return; // 0.20.0: the slot sits in the Account card's band
    if (on) to.appendChild(st); else to.insertBefore(st, $('#q-iron-body'));
  }
  new MutationObserver(() => moveStage($('#tab-iron').classList.contains('on'))).observe($('#tab-iron'), { attributes: true, attributeFilter: ['class'] });

  // ---------- render + events ----------
  function render(v) {
    v = v || data.account; if (!v?.ready) return;
    for (const f of [overview, skills, bosses, clogHead, progress]) { try { f(v); } catch (e) { console.error(e); } }
    pets(); hunt();
  }
  window.Fe = { render, hunt };
  const wrap = (k, f) => { const o = R[k]; R[k] = (v) => { o?.(v); try { f(); } catch (e) { console.error(e); } }; };
  wrap('temple', () => { cats(); pets(); clogHead(data.account); if (data.account?.ready) { bosses(data.account); overview(data.account); } });
  const pick = (k) => { sel = k; showIronSub('skills'); skills(data.account); };
  document.addEventListener('click', async (e) => {
    const t = e.target;
    const fs = t.closest('[data-feskill]'); if (fs) { if (fs.dataset.feskill) sel = fs.dataset.feskill; pick(sel); return; }
    const pk = t.closest('[data-pick]'); if (pk) { sel = pk.dataset.pick; skills(data.account); return; }
    const sv = t.closest('#skview button'); if (sv) { view = sv.dataset.v; skills(data.account); return; }
    const ed = t.closest('.edbtn'); if (ed) { const c = $('#' + ed.dataset.for); const on = c.classList.toggle('editing'); ed.textContent = on ? 'Done' : 'Edit'; return; }
    const bf = t.closest('[data-bf]'); if (bf) { bfilter = bf.dataset.bf; bosses(data.account); return; }
    const g = t.closest('#gseg button'); if (g) { gp = g.dataset.g; gains(data.account); return; }
    const sg = t.closest('[data-skgoal]'); if (sg) { R.account(await api.invoke('account', { goals: { add: { kind: 'skill', key: sg.dataset.skgoal, target: 99 } } })); toast('Goal added.'); return; }
    const hm = t.closest('[data-hmv],[data-hdel]');
    if (hm) {
      const names = (data.iron?.clog || []).map(x => x.name);
      if (hm.dataset.hdel) names.splice(+hm.dataset.hdel, 1);
      else { const [i, d] = hm.dataset.hmv.split('|').map(Number), j = i + d; if (j < 0 || j >= names.length) return; [names[i], names[j]] = [names[j], names[i]]; }
      R.iron(await api.invoke('iron', { clog: { set: names } })); return;
    }
    if (t.closest('#huntgo')) {
      const n = $('#huntadd').value.trim(); if (!n) return;
      if ((data.iron?.clog || []).length >= 12) { toast('Hunting for is full (12 items). Tick or remove one first.'); return; }
      R.iron(await api.invoke('iron', { clog: { add: n } })); $('#huntadd').value = ''; return;
    }
  });
  document.addEventListener('toggle', (e) => { const d = e.target; if (d.classList?.contains('cat')) d.open ? openCats.add(d.dataset.cat) : openCats.delete(d.dataset.cat); }, true);
  document.addEventListener('change', (e) => { if (e.target.id === 'sksort') { sort = e.target.value; skills(data.account); } if (e.target.id === 'bosort') bosses(data.account); });
  document.addEventListener('input', (e) => { if (e.target.id === 'bosearch') bosses(data.account); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'huntadd') $('#huntgo').click(); });
  // panel.js may have drawn the account before this file loaded.
  if (data.account?.ready) render(data.account);
  if (data.temple) { cats(); pets(); }
  moveStage($('#tab-iron').classList.contains('on'));
})();
