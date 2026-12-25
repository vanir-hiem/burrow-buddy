// Your account: Overview (with goals), Skills, Bosses, the collection log with pets and Hunting for, Progress. The page is in
// panel.html, its looks in account.css. Only the tab you look at is drawn. Loads after panel.js and today.js and uses their helpers.
(() => {
  const C = '../assets/clan/', F = '../assets/fe/', T = '../assets/today/', { draw, meter, fig, goal } = window.Today, { bossKey } = window.AccountRows;
  const WIKI = 'https://oldschool.runescape.wiki/images/';
  const wikiImg = (name) => WIKI + encodeURIComponent(String(name).replace(/ /g, '_')).replace(/%2F/g, '/') + '.png';
  const wikiPage = (n) => `https://oldschool.runescape.wiki/?search=${encodeURIComponent(n)}`;
  const CAP = 13034431;
  const XT = [0]; { let s = 0; for (let n = 1; n < 127; n++) { s += Math.floor(n + 300 * Math.pow(2, n / 7)); XT.push(Math.floor(s / 4)); } }
  const xpAt = (l) => XT[l - 1];
  const ORDER = ['attack', 'hitpoints', 'mining', 'strength', 'agility', 'smithing', 'defence', 'herblore', 'fishing', 'ranged', 'thieving', 'cooking', 'prayer', 'crafting', 'firemaking', 'magic', 'fletching', 'woodcutting', 'runecraft', 'slayer', 'farming', 'construction', 'hunter', 'sailing'];

  // ---------- pictures: the app's own, the game files', the wiki's. One that is not there leaves its place empty, or its name in it (`name`: nothing else says what it is) ----------
  const gone = new Set(), blank = (name) => `<span class="ir-art">${esc(name)}</span>`, tag = (src, name) => `<img class="px" src="${esc(src)}" alt="${esc(name)}" loading="lazy" data-irart>`;
  const px = (src, name = '') => (gone.has(src) ? blank(name) : tag(src, name)), sIco = (k) => px(`${C}skills/${k}.png`);
  document.addEventListener('error', (e) => { const t = e.target; if (t.tagName === 'IMG' && t.dataset.irart != null) { gone.add(t.getAttribute('src')); t.outerHTML = blank(t.alt); } }, true);
  const parts = () => window.BuddyParts || {}, itemName = (id) => parts().ICONS?.[id]?.name || parts().CL?.names?.[id] || `Item ${id}`;
  const fromFiles = (id, name = '') => { const g = parts().ICONS?.[id], src = g && ItemIcon.draw(g, id); return src ? tag(src, name) : ''; };
  let ids4 = null, byName = null; // an item's id by its name, from the game's own collection log
  const idOf = (name) => { const N = parts().CL?.names; if (N !== ids4) { ids4 = N; byName = new Map(Object.entries(N || {}).map(([id, n]) => [String(n).toLowerCase(), +id])); } return byName?.get(String(name).toLowerCase()); };
  const itemArt = (name, alt = '') => fromFiles(idOf(name), alt) || px(wikiImg(name), alt);

  // ---------- bosses: pet art and type ----------
  // Key: bossKey of its name. [pet name, local icon or null, type]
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
  const bossInfo = (b) => BOSS[bossKey(b.name)] || BOSS[bossKey(b.boss)] || ['', null, 'Other'];
  const bossArt = (b) => { const [pet, ic] = bossInfo(b); return ic?.startsWith('b:') ? px(`${C}bosses/${ic.slice(2)}.png`) : ic ? px(`${F}${ic}.png`) : pet ? itemArt(pet) : blank(''); };
  const petsHave = () => new Set((data.temple?.pets?.have || []).map(n => n.toLowerCase()));

  // ---------- small parts ----------
  const act = (cls, attr, words) => `<button type="button" class="${cls}" ${attr}>${words}</button>`, link = (url, words) => act('td-link', `data-url="${esc(url)}" title="Open on the wiki"`, esc(words));
  const big = (art, n, what) => `<div>${art}<b>${esc(n)}</b><small title="${esc(what)}">${esc(what)}</small></div>`;
  const line = (art, words) => `<span>${art}<span>${esc(words)}</span></span>`;
  const row = (art, name, small, right, p, attr = '') => `<${attr ? 'button type="button"' : 'div'} class="ir-row" ${attr}>${art}<span><b>${esc(name)}</b> ${small ? `<small>${esc(small)}</small>` : ''}</span><span>${right}</span>${p != null ? meter(p) : ''}</${attr ? 'button' : 'div'}>`;
  const pin = (id, name) => window.BBPanels?.pin(id, name) || '', plural = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
  const mine = (kind, key) => (data.account?.goals?.list || []).some((g) => g.kind === kind && g.key === key);
  const goalBtn = (kind, attr, key, name, words = 'Make it a goal', cls = 'bu-btn3') => { const on = mine(kind, key); return act(cls, `${attr}="${esc(key)}" ${on ? 'aria-disabled="true"' : `aria-label="${esc(`${words}: ${name}`)}"`}`, on ? 'In your goals' : words); };
  const rankWord = (v) => (v.type === 'regular' ? 'rank' : 'iron rank'), here = (nav, attr, k) => document.querySelectorAll(`${nav}>button`).forEach((b) => b.setAttribute('aria-current', b.dataset[attr] === k));
  const APP = () => 'Burrow Buddy';

  // ---------- the bar ----------
  const DAY = 864e5, midnight = (t) => new Date(t).setHours(0, 0, 0, 0);
  function day(t) { if (!t) return 'never'; const n = Math.round((midnight(Date.now()) - midnight(t)) / DAY); return n < 1 ? ago(t) : n === 1 ? 'yesterday' : n < 7 ? new Date(t).toLocaleDateString('en-US', { weekday: 'long' }) : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  function bar() {
    const v = data.account || {}, say = (id, words) => { const b = $(id), s = b.querySelector('span'); if (b.getAttribute('aria-disabled') !== 'true' && s.textContent !== words) s.textContent = words; };
    say('#ir-sync', v.syncReadAt ? ago(v.syncReadAt) : v.quests ? '' : 'not read yet'); say('#ir-update', day(v.womUpdated));
    $('#ir-update').className = v.ready && !(Date.now() - Date.parse(v.womUpdated) < 7 * DAY) ? 'bu-btn' : 'bu-btn2'; // the one thing to press, once it is a week old
    for (const b of document.querySelectorAll('[data-irlink]')) { const u = v.links?.[b.dataset.irlink]; b.hidden = !u; if (u) b.dataset.url = u; }
    const none = !v.ready, unset = !!v.errors?.setup; $('#ir-bar').hidden = none && unset; $('#tab-iron').toggleAttribute('data-none', none);
    const bad = none ? '' : trouble(v), p = $('#ir-bad'); if (p.textContent !== bad) p.textContent = bad; p.title = bad && Object.entries(v.errors).map(([k, e]) => `${k}: ${e}`).join('. ');
    draw($('#ir-none'), !none ? '' : unset ? `<h2>No account yet</h2><p>Your levels, bosses and collection log show here once ${APP()} knows your name in the game.</p>${act('bu-btn', 'data-setacct', 'Add your account')}` : Object.keys(v.errors || {}).length ? `<h2>Your account could not be read</h2><p>${esc(trouble(v) || 'Press Check now to try again.')}</p>` : '<p>Loading your account…</p>');
  }
  const FROM = { hiscores: 'The hiscores', wom: 'Wise Old Man', gains: "Wise Old Man's gains", wikisync: 'WikiSync' }, list = (w) => (w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w.at(-1)}` : w[0]);
  function trouble(v) {
    const E = v.errors || {}, keys = Object.keys(FROM).filter((k) => E[k] && !(k === 'gains' && E.wom) && !(k === 'wikisync' && !v.quests)), lost = keys.filter((k) => /^not found/.test(E[k]) && k !== 'wikisync'), late = keys.filter((k) => !lost.includes(k));
    return [lost.length && `${list(lost.map((k) => FROM[k]))} did not find this name. Check the name and the kind of account in Settings, OSRS.`, late.length && `${list(late.map((k) => FROM[k]))} did not answer just now, so ${v.ready ? 'some of what you see may be older' : 'there is nothing to show yet'}.`].filter(Boolean).join(' ');
  }
  // one press is one request. The words in the button say that it runs; `done` gets the answer, or null when there was none
  const ask = (id, arg, words, done) => $(id).addEventListener('click', (e) => { const b = e.currentTarget; if (b.getAttribute('aria-disabled') === 'true') return;
    working(b, async () => { b.querySelector('span').textContent = words; done(await api.invoke('account', arg).catch(() => null)); }).then(bar); });
  ask('#ir-sync', { sync: true }, 'reading…', (r) => toast(r?.ok ? `WikiSync read. ${r.msg}` : r?.msg || 'WikiSync could not be read. What you see is from the last time.'));
  ask('#ir-update', { updateWom: true }, 'updating…', (r) => toast(r?.ok ? 'Wise Old Man has your newest numbers.' : r?.msg || 'Wise Old Man could not be reached. What you see stays as it was.'));
  $('#ir-refresh').addEventListener('click', (e) => working(e.currentTarget, async () => { const v = await api.invoke('account', { refresh: true }).catch(() => null); if (v) R.account(v); else toast('Your account could not be read. What you see stays as it was.'); }, 'Checking…'));

  // ---------- Overview ----------
  function overview(v) {
    const t = data.temple, q = v.quests, n = v.clog?.count ?? t?.got, left = v.skills.reduce((a, s) => a + Math.max(0, 99 - s.level), 0), four = (art, x, what) => `<div><b title="${esc(x)}">${esc(x)}</b><small>${art}${what}</small></div>`;
    draw($('#fe2-plate'), `<h2 class="td-name"><img class="px" id="ir-helm" src="${v.type === 'regular' ? C + 'icons/hiscores.png' : T + 'fe-helm.png'}" alt=""><span title="${esc(v.rsn)}">${esc(v.rsn)}</span></h2>
      <p class="td-kind">${v.type === 'ironman' ? `<img class="px" src="${T}fe-badge.png" alt="">` : ''}<span title="${esc(TodayWords.account(v))}">${esc(TodayWords.account(v))}</span></p>
      <div class="td-figs">${four(px(C + 'icons/hiscores.png'), num(v.total), 'total')}${four(px(C + 'icons/wom.png'), num(v.ehp), 'EHP')}${four(px(C + 'icons/wom.png'), num(v.ehb), 'EHB')}${four(px(C + 'icons/thieving-cape.png'), hrs(v.ttm), 'to max')}</div>`);
    window.accountHelm?.();
    draw($('#fe2-info'), [big(px(C + 'icons/hiscores.png'), short(v.totalXp), 'total XP'), big(px(C + 'icons/thieving-cape.png'), v.count99, `of ${v.skills.length} skills at 99`), big(px(C + 'icons/clog.png'), num(n), t?.of ? `of ${num(t.of)} clog slots` : 'clog slots'),
      big(px(C + 'icons/compass.png'), q ? q.done : '?', q ? `of ${q.total} quests` : 'quests'), big(px(C + 'icons/diary.png'), v.diaryDone ?? '?', v.diaryOf ? `of ${v.diaryOf} diaries` : 'diaries'), big(px(F + 'combatAchievementsIcon.png'), v.ca ? num(v.ca.count) : '?', 'combat tasks')].join(''));
    draw($('#fe-max'), `<div class="ir-h"><h3>${px(C + 'icons/thieving-cape.png')}${act('td-link', 'data-isubgo="skills" title="Open Skills"', 'Max cape')}</h3><b class="y">${v.maxPct.toFixed(1)}%</b></div>${meter(v.maxPct)}<p>${left ? `${short(v.xpToMax)} XP and ${plural(left, 'level')} to go.` : 'Every skill is 99.'}${v.ehpRank ? ` Rank ${num(v.ehpRank)} in EHP.` : ''}</p>`);
    goals(v);
    const wk = v.gains?.week, sk = wk?.skills || [], tb = wk?.bosses?.[0];
    draw($('#fe-week'), wk ? `<div class="td-wk">${fig(`+${short(wk.xp)}`, 'xp gained', 'g')}${fig(`+${(wk.ehp || 0).toFixed(1)}`, 'EHP')}${fig(`+${(wk.ehb || 0).toFixed(1)}`, 'EHB')}${fig(`+${sk.reduce((a, s) => a + (s.levels || 0), 0)}`, 'levels')}
      ${fig(`+${wk.clogs}`, 'clog slots')}${tb ? fig(num(tb.kills), `${tb.name} kc`) : fig('0', 'boss kills')}${fig(num(wk.bosses.reduce((a, b) => a + b.kills, 0)), 'kills in all')}${fig(sk[0]?.name || '-', 'top skill')}</div>
      ${sk.length ? `<h4>Where the XP went</h4>${sk.slice(0, 4).map(s => row(sIco(s.skill), s.name, s.levels ? `+${plural(s.levels, 'level')}` : '', `<b class="g">+${short(s.xp)}</b>`)).join('')}` : ''}` : '<p>No gains yet. Press Update Wise Old Man after a session.</p>');
    const see = (k) => `data-feskill="${k}" title="See it on Skills"`;
    draw($('#fe-closest'), v.skills.filter(s => s.level < 99).sort((a, b) => a.to99 - b.to99).slice(0, 4).map(s => row(sIco(s.skill), s.name, s.level, `<small>${num(s.to99)} XP to 99</small>`, 100 * s.xp / CAP, see(s.skill))).join('') || '<p>You\'re maxed. Go touch grass. Then come back.</p>');
    draw($('#fe-lowest'), [...v.skills].sort((a, b) => a.xp - b.xp).slice(0, 3).map(s => row(sIco(s.skill), s.name, s.level, `<small>${num(s.xp)} XP</small>`, null, see(s.skill))).join(''));
    draw($('#fe-topbosses'), v.bosses.slice(0, 5).map(b => row(bossArt(b), b.name, '', `<b class="y">${num(b.kills)}</b>`, null, 'data-isubgo="bosses" title="See them on Bosses"')).join('') || '<p>No boss kills yet.</p>');
    paintMoments();
  }
  const RATE = { clog: 'Slots an hour', boss: 'Kills an hour', custom: 'Hours it takes' }, TARGET = { skill: 'Level', boss: 'Kills', clog: 'Slots', total: 'Total level' };
  let gEdit = false, hEdit = false;
  function goals(v) {
    const gl = v.goals?.list || [], next = v.goals?.next;
    const eta = (g) => { if (g.done) return ''; const b = []; if (g.etaHours != null) b.push(`about ${g.etaHours < 1 ? Math.max(1, Math.round(g.etaHours * 60)) + ' min' : g.etaHours < 10 ? g.etaHours.toFixed(1) + ' h' : Math.round(g.etaHours).toLocaleString() + ' h'} ${g.ownRate ? 'at your rate' : 'of efficient play'}`); if (g.paceWeeks != null) b.push(g.paceWeeks < 1 ? 'this week at your current pace' : `${g.paceWeeks < 10 ? g.paceWeeks.toFixed(1) : Math.round(g.paceWeeks)} weeks at this week's pace`); return b.join(', '); };
    const one = (g) => {
      const [, a, to, more] = /^(.*) → (\d+), (.*)$/.exec(g.text) || [], about = [more, eta(g)].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase()), field = (attr, words, value, hint = '') => `<label>${words}<input class="bu-field" ${attr}="${esc(g.id)}" value="${esc(value)}" inputmode="decimal" ${hint}></label>`;
      return `<div class="ir-goal${g.done ? ' done' : ''}">${goal(g.icon ? px(C + g.icon) : g.kind === 'boss' ? bossArt({ name: g.key, boss: g.key }) : g.kind === 'custom' ? blank('') : px(C + `icons/${{ quest: 'compass', diary: 'diary', clog: 'clog', total: 'hiscores' }[g.kind] || 'hiscores'}.png`), a ? `${a} to ${to}` : g.text, g.done ? 'done' : g.kind === 'quest' || g.kind === 'custom' ? '' : `${Math.floor(g.pct)}%`, g.pct)}${about ? `<p>${esc(about)}.</p>` : ''}
        ${gEdit ? `<div class="ir-ed">${TARGET[g.kind] && g.need != null ? field('data-gtarget', TARGET[g.kind], g.need) : ''}${RATE[g.kind] && !g.done ? field('data-grate', RATE[g.kind], g.rate?.n ?? '', `placeholder="ours" title="Your own rate. Leave it empty to use ${APP()}'s."`) : ''}${g.kind === 'custom' ? act('bu-btn3', `data-gtoggle="${esc(g.id)}"`, g.done ? 'Not done' : 'Done') : ''}${act('bu-btn3', `data-gmove="${esc(g.id)}|-1" aria-label="Move up: ${esc(g.text)}"`, 'Up')}${act('bu-btn3', `data-gmove="${esc(g.id)}|1" aria-label="Move down: ${esc(g.text)}"`, 'Down')}${act('bu-btn3', `data-gdel="${esc(g.id)}" aria-label="Remove: ${esc(g.text)}"`, 'Remove')}</div>` : ''}</div>`;
    };
    const est = gl.filter(g => !g.done && g.etaHours != null), sum = est.reduce((a, g) => a + g.etaHours, 0), open = gl.filter(g => !g.done).length;
    draw($('#ir-goals'), (gl.map(one).join('') || `<p>No goals yet. Press Edit to add one${next ? `, or ${APP()} keeps suggesting ${esc(next.text.replace(' → ', ' to '))}` : ''}.</p>`)
      + (est.length ? `<p>About ${Math.round(sum).toLocaleString()} hours${est.some(g => g.ownRate) ? '' : ' of efficient play'} to finish ${est.length === open ? (open > 1 ? 'every goal' : 'it') : `the ${est.length} of them that can be estimated`}.</p>` : ''));
  }
  const editing = (b, on) => { b.textContent = on ? 'Done' : 'Edit'; b.setAttribute('aria-pressed', on); };
  $('#ir-gedit').addEventListener('click', (e) => { gEdit = !gEdit; editing(e.currentTarget, gEdit); $('#ir-gadd').hidden = !gEdit; if (gEdit && !$('#ir-addgoal').dataset.begun) renderGoalForm(); goals(data.account); });
  $('#ir-addgoal').addEventListener('input', (e) => { e.currentTarget.dataset.begun = 1; });
  $('#ir-hedit').addEventListener('click', (e) => { hEdit = !hEdit; editing(e.currentTarget, hEdit); hunt(); });

  // ---------- Skills ----------
  let sel = null, view = 'grid', sort = 'game';
  const SORTS = { level: (a, b) => a.xp - b.xp, to99: (a, b) => (a.level >= 99) - (b.level >= 99) || a.to99 - b.to99, xp: (a, b) => b.xp - a.xp, rank: (a, b) => (a.rank || 9e9) - (b.rank || 9e9) };
  function skills(v) {
    const L = [...v.skills].sort(SORTS[sort] || ((a, b) => ORDER.indexOf(a.skill) - ORDER.indexOf(b.skill))), rank = rankWord(v), Rank = rank[0].toUpperCase() + rank.slice(1);
    if (!sel || !v.skills.some(s => s.skill === sel)) sel = (v.gains?.week?.skills?.[0]?.skill) || L.find(s => s.level < 99)?.skill || L[0]?.skill;
    draw($('#fe-skhead'), line(px(C + 'icons/hiscores.png'), `${num(v.total)} of ${num(v.maxTotal)}`) + line(px(C + 'icons/thieving-cape.png'), `${v.count99} at 99, ${v.maxPct.toFixed(1)}% of the max cape`) + line(px(C + 'icons/wom.png'), `${short(v.xpToMax)} XP and ${hrs(v.ttm)} to max`));
    draw($('#skmain'), view === 'grid'
      ? `<div class="ir-skg" data-rove role="group" aria-label="Skills">${L.map(s => `<button type="button" data-pick="${s.skill}" aria-pressed="${s.skill === sel}" tabindex="${s.skill === sel ? 0 : -1}" title="${esc(s.name)}" aria-label="${esc(`${s.name}, level ${s.level}, ${num(s.xp)} XP`)}">${sIco(s.skill)}<b>${s.level}</b>${meter(100 * s.xp / CAP)}</button>`).join('')}</div>`
      : `<div class="ir-wide"><table class="bu-table"><thead><tr><th>Skill</th><th data-num>Level</th><th data-num>XP</th><th data-num>${Rank}</th><th data-num>To next</th><th data-num>To 99</th><th><span class="pj-hush">How far to 99</span></th></tr></thead><tbody>${L.map(s => `<tr data-skrow="${s.skill}" aria-current="${s.skill === sel}"><td>${sIco(s.skill)}<button type="button" class="td-link" data-pick="${s.skill}" aria-pressed="${s.skill === sel}">${esc(s.name)}</button></td><td data-num><b class="y">${s.level}</b></td><td data-num>${num(s.xp)}</td><td data-num>${s.rank ? num(s.rank) : '-'}</td><td data-num>${s.level >= 99 ? '-' : num(s.toNext)}</td><td data-num>${s.level >= 99 ? 'maxed' : num(s.to99)}</td><td>${meter(100 * s.xp / CAP)}</td></tr>`).join('')}</tbody></table></div>`);
    const s = v.skills.find(x => x.skill === sel); if (!s) { draw($('#skdet'), ''); return; }
    const max = s.level >= 99, nl = s.level + 1, p = max ? 100 : (100 * (s.xp - xpAt(s.level))) / (xpAt(nl) - xpAt(s.level)), wk = (v.gains?.week?.skills || []).find(x => x.skill === s.skill), way = (words, n, to) => `<div class="ir-h"><p>${words}</p><small>${num(n)} XP to go</small></div>${meter(to)}`;
    draw($('#skdet'), `<h2>${sIco(s.skill)}${esc(s.name)}</h2><div class="td-figs">${fig(s.level, 'level', 'y')}${fig(num(s.xp), 'XP')}${fig(s.rank ? num(s.rank) : '-', rank)}${fig(wk ? `+${short(wk.xp)}` : '-', 'this week', wk ? 'g' : '')}</div>
      ${max ? '<p class="g">Maxed. The cape is yours.</p>' : way(`Level ${s.level} to ${nl}`, s.toNext, p) + way('All the way to 99', s.to99, 100 * s.xp / CAP)}
      <div class="bu-acts">${max ? '' : goalBtn('skill', 'data-skgoal', s.skill, `${s.name} 99`, 'Make 99 a goal', 'bu-btn2')}${act('bu-btn3', `data-url="${esc(s.wiki)}"`, `${esc(s.name)} on the wiki`)}${pin(`p:sk:${s.skill}`, s.name)}</div>`);
  }

  // ---------- Bosses ----------
  let bfilter = 'All';
  const CASKET = { beginner: 'rewardCasketBeginner', easy: 'rewardCasketEasy', medium: 'rewardCasketMedium', hard: 'rewardCasketHard', elite: 'rewardCasketElite', master: 'rewardCasketMaster' };
  function bosses(v) {
    const have = petsHave(), all = v.bosses || [], q = $('#bosearch').value.trim().toLowerCase(), o = $('#bosort').value, gotPet = (b) => { const p = bossInfo(b)[0]; return !!p && have.has(p.toLowerCase()); };
    draw($('#bostat'), line(px(C + 'icons/slayer-master.png'), `${plural(all.length, 'boss', 'bosses')}, ${plural(all.reduce((a, b) => a + b.kills, 0), 'kill')}`) + line(px(C + 'icons/wom.png'), `${num(v.ehb)} EHB`) + (all[0] ? line(bossArt(all[0]), `Most kills: ${all[0].name}`) : ''));
    const L = all.filter(b => (!q || b.name.toLowerCase().includes(q) || bossKey(b.name).includes(bossKey(q) || q)) && (bfilter === 'All' || (bfilter === 'Pets I have' ? gotPet(b) : bossInfo(b)[2] === bfilter)))
      .sort(o === 'az' ? (a, b) => a.name.localeCompare(b.name) : o === 'rank' ? (a, b) => (a.rank || 9e9) - (b.rank || 9e9) : o === 'ehb' ? (a, b) => (b.ehb || 0) - (a.ehb || 0) : (a, b) => b.kills - a.kills);
    draw($('#bogrid'), L.map(b => `<div class="ir-row ir-boss">${bossArt(b)}<span>${link(b.wiki, b.name)} <small>${b.rank ? `rank ${num(b.rank)}` : 'not ranked'}${b.ehb ? `, ${b.ehb.toFixed(1)} EHB` : ''}${gotPet(b) ? ` <span class="g">${esc(bossInfo(b)[0])} is yours</span>` : ''}</small></span>${pin(`p:bo:${bossKey(b.name)}`, b.name)}<b class="y">${num(b.kills)}<span class="pj-hush"> kills</span></b></div>`).join('')
      || `<p role="status">${!all.length ? 'No boss kills on the hiscores yet. A boss shows from 5 kills on.' : bfilter === 'Pets I have' && !q ? 'None of the bosses you killed gave you a pet yet.' : 'No boss like that.'}</p>`);
    const clues = (v.clues || []).filter(c => CASKET[c.name.toLowerCase()]), sum = (v.clues || []).find(c => c.name === 'all'), words = `${sum ? `${num(sum.score)} done, ` : ''}caskets opened, from the hiscores`;
    if ($('#clue-sub').textContent !== words) $('#clue-sub').textContent = words;
    draw($('#clues'), clues.map(c => big(px(`${F}${CASKET[c.name.toLowerCase()]}.png`), num(c.score), `${c.name}, ${c.rank ? `rank ${short(c.rank)}` : 'not ranked'}`)).join('') || '<p>No clue scrolls on the hiscores yet.</p>');
  }

  // ---------- the collection log, laid out like the game's. Which slots you have comes from TempleOSRS; pages, order and pictures from the game files ----------
  let ids = null, lost = false, tab = 0, page = null;
  const load = () => api.invoke('realClogIds').then(r => { ids = r.ids; lost = false; }).catch(() => { lost = true; }).then(() => render());
  const tone = (n, of) => (n >= of ? 'g' : n ? 'y' : 'r');
  const item = (id, got, i) => { const n = itemName(id), words = `${n}, ${got ? 'in your log' : 'not in your log yet'}`; return `<button type="button" class="ir-it${got ? '' : ' no'}" data-irit="${id}" data-url="${esc(wikiPage(n))}" tabindex="${i ? -1 : 0}" title="${esc(words)}" aria-label="${esc(`${words}. Open on the wiki`)}">${fromFiles(id) || `<span class="ir-art">${esc(n)}</span>`}</button>`; };
  function log(v) {
    const CL = parts().CL, t = data.temple, nav = $('#irl-tabs'), n = v?.clog?.count ?? t?.got ?? null, of = t?.of || null, ready = !!CL?.ready, got = new Set(ids || []), have = (p) => p.items.filter((i) => got.has(i)).length;
    draw($('#irl-got'), `Obtained: <b class="y">${n == null ? '?' : num(n)}/${of ? num(of) : '?'}</b>`); $('.ir-log').hidden = !ready;
    draw($('#clhead'), [lost && `Which slots you have could not be read just now${ids ? ', so what you see may be older' : ''}.`, n != null && of && `${Math.round((100 * n) / of)}% of the log.`, v?.clog?.rank && `${rankWord(v)[0].toUpperCase() + rankWord(v).slice(1)} ${num(v.clog.rank)}.`, v?.gains?.week && `<span class="g">+${v.gains.week.clogs}</span> this week${v.gains.month ? `, <span class="g">+${v.gains.month.clogs}</span> this month` : ''}.`, 'The count comes from the hiscores, so open your log in the game once after you get something.', !ready && 'Its pages come from the game files on this PC: open RuneLite once and log in to see them here.'].filter(Boolean).join(' '));
    if (!ready) return;
    if (nav.querySelectorAll('button').length !== CL.tabs.length) nav.innerHTML = CL.tabs.map((x, i) => act('bu-tab', `data-irtab="${i}"`, esc(x.name))).join('');
    here('#irl-tabs', 'irtab', String(tab)); const pages = (CL.tabs[tab] || CL.tabs[0]).pages, p = pages.find((x) => x.name === page) || pages[0]; page = p.name;
    draw($('#irl-list'), pages.map((x) => `<button type="button" data-irpage="${esc(x.name)}" class="${tone(have(x), x.items.length)}" aria-current="${x === p}" tabindex="${x === p ? 0 : -1}" aria-label="${esc(`${x.name}, ${have(x)} of ${x.items.length}`)}" title="${esc(`${x.name}, ${have(x)} of ${x.items.length}`)}">${esc(x.name)}</button>`).join(''));
    const names = [p.name, ...p.name.split(' and ')].map((x) => bossKey(x.replace(/^The /, ''))), kills = (v?.bosses || []).filter((b) => names.includes(bossKey(b.name.replace(/^The /, '')))), clue = p.kind === 'clue' && (v?.clues || []).find((c) => p.name.toLowerCase().startsWith(c.name));
    draw($('#irl-page'), `<h2>${esc(p.name)}</h2><p>Obtained: <span class="${tone(have(p), p.items.length)}">${ids ? have(p) : '?'}/${p.items.length}</span></p>${kills.map((b) => `<p>${esc(b.name)} kills: <b class="y">${num(b.kills)}</b></p>`).join('')}${clue ? `<p>${esc(p.name.replace(/ Treasure Trails?.*$/, ''))} clues completed: <b class="y">${num(clue.score)}</b></p>` : ''}<div class="ir-its" data-rove role="group" aria-label="${esc(p.name)}">${p.items.map((id, i) => item(id, got.has(id), i)).join('')}</div>`);
  }
  function pets() {
    const P = data.temple?.pets, have = P?.have || [], sheet = parts().CL?.tabs?.flatMap((t) => t.pages).find((p) => p.kind === 'pets')?.items || [], got = new Set(ids || []), words = P ? `${have.length} of ${P.of}` : '';
    if ($('#pets-sub').textContent !== words) $('#pets-sub').textContent = words;
    const all = sheet.some((id) => parts().ICONS?.[id]); // with their pictures: every pet there is, the ones you miss faded. Without: the ones you have
    draw($('#pets'), all ? `<div class="ir-its" data-rove role="group" aria-label="Pets">${[...sheet].sort((a, b) => got.has(b) - got.has(a)).map((id, i) => item(id, got.has(id), i)).join('')}</div>`
      : have.length ? `<div class="ir-its" data-rove role="group" aria-label="Pets">${have.map((n, i) => `<button type="button" class="ir-it" data-irit="${esc(n)}" data-url="${esc(wikiPage(n))}" tabindex="${i ? -1 : 0}" title="${esc(n)}" aria-label="${esc(`${n}, in your log. Open on the wiki`)}">${px(wikiImg(n), n)}</button>`).join('')}</div>`
        : `<p>${P ? 'No pets yet. The grind continues.' : `${APP()} reads your pets from TempleOSRS once your collection log syncs.`}</p>`);
    draw($('#fe-pet'), window.Today.pet());
  }
  function hunt() {
    if (!on() || sub() !== 'clog') return; const L = data.iron?.clog || [];
    draw($('#hunt'), L.map((h, i) => `<div class="ir-row">${itemArt(h.name)}<span>${link(wikiPage(h.name), h.name)} <small${h.got ? ' class="g"' : ''}>${h.got ? `got it ${ago(h.at)}` : 'drop rates on the wiki'}</small></span><span class="bu-acts">${hEdit ? act('bu-btn3', `data-hmv="${i}|-1" aria-label="Move up: ${esc(h.name)}"`, 'Up') + act('bu-btn3', `data-hmv="${i}|1" aria-label="Move down: ${esc(h.name)}"`, 'Down') + act('bu-btn3', `data-hdel="${i}" aria-label="Remove: ${esc(h.name)}"`, 'Remove') : h.got ? '' : act('bu-btn2', `data-cloggot="${i}" aria-label="Got it: ${esc(h.name)}"`, 'Got it')}</span></div>`).join('')
      || '<p>No items yet. What are you hunting? Add one below, or press Hunt at an item that is missing in a category.</p>');
    cats();
  }
  const TABI = { Bosses: C + 'icons/clog.png', Raids: C + 'icons/raids.png', Clues: F + 'rewardCasketElite.png', Minigames: C + 'icons/minigame.png', Other: C + 'icons/compass.png' }, openCats = new Set();
  // what a category holds is made when it is opened
  function inCat(t) {
    const hunting = new Set((data.iron?.clog || []).map(g => g.name.toLowerCase()));
    return (t.pages || []).map(p => `<div class="td-goal"><b>${esc(p.page)}</b><span>${p.got} of ${p.of}</span>${meter(100 * p.got / Math.max(1, p.of))}</div>${p.missing.length ? p.missing.map(m => { const is = hunting.has(m.toLowerCase()); return `<div class="ir-row">${itemArt(m)}<span title="${esc(m)}">${esc(m)}</span>${act('bu-btn3', `data-clogadd="${esc(m)}" ${is ? 'aria-disabled="true"' : `aria-label="Hunt for ${esc(m)}"`}`, is ? 'Hunting' : 'Hunt')}</div>`; }).join('') : '<p>Page complete. GZ!</p>'}`).join('');
  }
  function cats() {
    const v = data.temple; if (!v) return; const errs = Object.values(v.errors || {}), words = v.ready ? `from ${v.source}${v.at ? `, read ${ago(v.at)}` : ''}` : '';
    if ($('#tp-sub').textContent !== words) $('#tp-sub').textContent = words;
    if (!v.ready) return draw($('#tp-clog'), `<p>${esc(v.error || errs.join(' ') || 'Loading…')}</p>`);
    draw($('#tp-clog'), (errs.length ? `<p class="bu-state" data-s="warn" title="${esc(errs.join('. '))}">Not all of it could be read just now</p>` : '') + (v.tabs || []).map(t => `<div class="bu-fold"><button type="button" class="bu-head" data-ircat="${esc(t.tab)}" aria-expanded="${openCats.has(t.tab)}">${goal(px(TABI[t.tab] || C + 'icons/clog.png'), t.tab, `${t.got} of ${t.of}`, 100 * t.got / Math.max(1, t.of)).replace(/<(\/?)div/g, '<$1span')}</button><div class="bu-body"><div data-ircatin="${esc(t.tab)}">${openCats.has(t.tab) ? inCat(t) : ''}</div></div></div>`).join(''));
  }

  // ---------- Progress ----------
  let gp = 'week';
  function gains(v) {
    here('#gseg', 'g', gp); const g = v.gains?.[gp];
    draw($('#gains'), !g ? '<p>Nothing known for this time yet. Gains only count after Wise Old Man updates, so press Update Wise Old Man after you play.</p>' : `<div class="td-figs">${fig(`+${short(g.xp)}`, 'XP', 'g')}${fig(`+${(g.ehp || 0).toFixed(2)}`, 'EHP')}${fig(`+${(g.ehb || 0).toFixed(2)}`, 'EHB')}${fig(`+${g.skills.reduce((a, s) => a + (s.levels || 0), 0)}`, 'levels')}${fig(`+${g.clogs}`, 'clog slots')}</div>
      <div class="ir-two">${g.skills.map(s => row(sIco(s.skill), s.name, s.levels ? `+${plural(s.levels, 'level')}` : '', `<b class="g">+${short(s.xp)}</b>`)).join('')}${g.bosses.map(b => row(bossArt(b), b.name, 'kills', `<b class="g">+${num(b.kills)}</b>`)).join('')}</div>
      <p>${[!g.skills.length && 'No XP gained.', !g.bosses.length && 'No kills yet. The bosses can wait.', 'Gains only count after Wise Old Man updates, so press Update Wise Old Man after you play.'].filter(Boolean).join(' ')}</p>`);
  }
  const DI = { ardougne: 'ardougneCloak1', desert: 'desertAmulet1', falador: 'faladorShield1', fremennik: 'fremennikSeaBoots1', kandarin: 'kandarinHeadgear1', karamja: 'karamjaGloves1', kourend: 'radasBlessing1', lumbridge: 'explorersRing1', morytania: 'morytaniaLegs1', varrock: 'varrockArmour1', western: 'westernBanner1', wilderness: 'wildernessSword1' };
  const NOSYNC = '<p>Nothing from WikiSync yet. Log in with RuneLite once, with the WikiSync plugin on, and open your quest list. Then press WikiSync at the top.</p>';
  let restOpen = false; // the quests you have not started
  function progress(v) {
    gains(v); const q = v.quests, d = v.diaries, sub = (id, words) => { if ($(id).textContent !== words) $(id).textContent = words; };
    const quest = (n) => `<div class="ir-row">${px(C + 'icons/compass.png')}<span>${link(wikiPage(n), n)}</span>${goalBtn('quest', 'data-qgoal', n, n)}</div>`;
    sub('#q-sub', q ? (q.total - q.done ? `${q.total - q.done} to go for the quest cape` : 'Quest cape material!') : '');
    draw($('#fe-quests'), q ? `<div class="td-figs">${fig(q.done, 'done', 'g')}${fig(q.started.length, 'started', 'y')}${fig(q.notStarted.length, 'not started', 'r')}${fig(q.total, 'in all')}</div>${meter(100 * q.done / Math.max(1, q.total))}
      ${q.started.map(quest).join('')}${q.notStarted.length ? `<div class="bu-fold"><button type="button" class="bu-head" data-irrest aria-expanded="${restOpen}">Not started <small>${q.notStarted.length}</small></button><div class="bu-body"><div id="irq-rest">${restOpen ? q.notStarted.map(quest).join('') : ''}</div></div></div>` : ''}` : NOSYNC);
    sub('#d-sub', d ? `${v.diaryDone} of ${v.diaryOf} tiers, ${d.filter(a => a.tiers[3]?.done).length} elite` : '');
    const tier = (a, t) => { const key = `${a.area}|${t.tier}`, is = mine('diary', key), so = t.of ? `${t.got}/${t.of}` : '-'; return t.done ? '<td><span class="ir-yes"><span class="pj-hush">done</span></span></td>' : `<td>${act('bu-btn3', `data-dgoal="${esc(key)}" ${is ? 'aria-disabled="true"' : ''} title="${is ? 'In your goals' : 'Make it a goal'}" aria-label="${esc(`${a.area} ${t.tier}, ${t.got} of ${t.of} tasks. ${is ? 'In your goals' : 'Make it a goal'}`)}"`, so)}</td>`; };
    draw($('#fe-diary'), d ? `<div class="ir-wide"><table class="bu-table"><thead><tr><th>Area</th><th>Easy</th><th>Medium</th><th>Hard</th><th>Elite</th></tr></thead><tbody>${d.map(a => { const ic = DI[Object.keys(DI).find(k => a.area.toLowerCase().startsWith(k))]; return `<tr><td>${ic ? px(`${F}${ic}.png`) : blank('')}${link(wikiPage(a.area + ' Diary'), a.area)}</td>${a.tiers.map((t) => tier(a, t)).join('')}</tr>`; }).join('')}</tbody></table></div><p>A number is the tasks so far. Press it to make that tier a goal.</p>` : NOSYNC);
    draw($('#fe-ca'), v.ca ? `<p><b class="y">${num(v.ca.count)}</b> tasks done. WikiSync says which tasks are done but not your points, so the tier isn't shown yet. ${act('td-link', `data-url="${wikiPage('Combat Achievements')}"`, 'Points on the wiki')}</p>` : '<p>No combat achievements from WikiSync yet.</p>');
    for (const s of document.querySelectorAll('[data-irpin]')) draw(s, pin(`p:${s.dataset.irpin}`, { gains: 'Gains', quests: 'Quests', diaries: 'Achievement diaries', ca: 'Combat achievements' }[s.dataset.irpin]));
  }

  // ---------- 3D model: one model, shown on Today or here ----------
  const on = () => $('#tab-iron').classList.contains('on'), sub = () => $('#iron-nav [aria-current=true]')?.dataset.isub || 'overview';
  function moveStage() { const st = $('#fe-stage'), to = on() ? $('#fe2-band') : $('#td-ig'); if (st && to && st.parentElement !== to) to.appendChild(st); }
  let was = null; new MutationObserver(() => { if (was === on()) return; was = on(); moveStage(); if (was) { gone.clear(); render(); } }).observe($('#tab-iron'), { attributes: true, attributeFilter: ['class'] }); // a picture that failed gets one more try each time you come here

  // ---------- render + events ----------
  const DRAW = { overview, skills, bosses, progress, clog: (v) => { log(v); pets(); hunt(); } };
  function render() {
    bar(); const v = data.account; if (!v?.ready || !on()) return;
    try { DRAW[sub()](v); } catch (e) { console.error(e); }
  }
  // a drawing that waited while the mouse was down comes after the press and does not know of it yet
  const settle = (head, open, again) => setTimeout(() => { if ($(`#tab-iron ${head}`)?.getAttribute('aria-expanded') !== String(open)) again(); }, 20);
  const pick = (k) => { sel = k; showIronSub('skills'); };
  window.Fe = { render, hunt, pick };
  { const o = R.temple; R.temple = (v) => { o?.(v); render(); load(); }; } { const o = R.clog; R.clog = (v) => { o?.(v); load(); }; }
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('#tab-iron button,#tab-iron [data-skrow]'), d = t?.dataset; if (!t || t.getAttribute('aria-disabled') === 'true') return;
    if (d.feskill) return pick(d.feskill);
    if (d.pick || d.skrow) { sel = d.pick || d.skrow; return skills(data.account); }
    if (d.v) { view = d.v; here('#skview', 'v', view); return skills(data.account); }
    if (d.bf) { bfilter = d.bf; here('#bochips', 'bf', bfilter); return bosses(data.account); }
    if (d.g) { gp = d.g; return gains(data.account); }
    if (d.irtab) { tab = +d.irtab; page = null; log(data.account); $('#irl-list').scrollTop = $('#irl-page').scrollTop = 0; return; }
    if (d.irpage) { page = d.irpage; log(data.account); $('#irl-page').scrollTop = 0; return; }
    if (d.ircat) { const k = d.ircat; if (!openCats.delete(k)) { openCats.add(k); draw(t.parentElement.querySelector('[data-ircatin]'), inCat(data.temple.tabs.find((x) => x.tab === k))); } return settle(`[data-ircat="${k}"]`, openCats.has(k), cats); }
    if (d.irrest != null) { restOpen = !restOpen; if (restOpen) progress(data.account); return settle('[data-irrest]', restOpen, () => progress(data.account)); }
    if (d.skgoal) return working(t, async () => { const v = await api.invoke('account', { goals: { add: { kind: 'skill', key: d.skgoal, target: 99 } } }).catch(() => null); if (v) { R.account(v); toast('Goal added.'); } else toast("Couldn't save that."); });
    if (d.hmv || d.hdel) {
      const names = (data.iron?.clog || []).map(x => x.name);
      if (d.hdel) names.splice(+d.hdel, 1); else { const [i, by] = d.hmv.split('|').map(Number), j = i + by; if (j < 0 || j >= names.length) return; [names[i], names[j]] = [names[j], names[i]]; }
      return working(t, async () => { const v = await api.invoke('iron', { clog: { set: names } }).catch(() => null); if (!v) return toast("Couldn't save that."); R.iron(v); if (document.activeElement === document.body) $('#ir-hedit').focus(); });
    }
    if (t.id === 'huntgo') {
      const box = $('#huntadd'), n = box.value.trim(); if (!n) return box.focus();
      if ((data.iron?.clog || []).length >= 12) return toast('Hunting for is full (12 items). Tick or remove one first.');
      return working(t, async () => { const v = await api.invoke('iron', { clog: { add: n } }).catch(() => null); if (!v) return toast("Couldn't save that. Your words are still there."); if (box.value.trim() === n) box.value = ''; R.iron(v); });
    }
  });
  document.addEventListener('change', (e) => { if (e.target.id === 'sksort') { sort = e.target.value; skills(data.account); } if (e.target.id === 'bosort') bosses(data.account); });
  document.addEventListener('input', (e) => { if (e.target.id === 'bosearch' && data.account?.ready) bosses(data.account); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'huntadd') return $('#huntgo').click();
    // many small things are one stop for Tab; the arrow keys walk among them
    const box = e.target.closest?.(':is(#tab-iron,#tab-buddy) [data-rove]'), at = e.target; if (!box || !/^(Arrow|Home$|End$)/.test(e.key)) return; e.preventDefault();
    const all = [...box.querySelectorAll('button')], i = all.indexOf(at), r = at.getBoundingClientRect(), next = (way) => all.map((b) => [b, b.getBoundingClientRect()]).filter(([, q]) => (q.top - r.top) * way > 4).sort(([, a], [, b]) => (a.top - b.top) * way || Math.abs(a.left - r.left) - Math.abs(b.left - r.left))[0]?.[0];
    const to = { ArrowRight: all[i + 1], ArrowLeft: all[i - 1], Home: all[0], End: all.at(-1), ArrowDown: next(1), ArrowUp: next(-1) }[e.key]; if (!to) return; for (const b of all) b.tabIndex = b === to ? 0 : -1; to.focus();
  });
  moveStage(); render(); load();
})();
