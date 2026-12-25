// The Clan page: Overview, Ranks, Events, Members and Server. Intake is in intake.js, the words that can be tested in core/clanwords.js, the look in
// clan.css. Loads after panel.js and today.js and uses their helpers. Nothing goes to Discord before confirmSheet() has shown the very words.
(() => {
  if (!window.CLAN) return;
  const A = '../assets/clan/', T = '../assets/today/', { draw } = window.Today, W = ClanWords;
  const BASE = JSON.parse(JSON.stringify(window.CLAN));
  let G = window.CLAN, hub = null;
  const pic = (p) => (p ? `<img class="px" src="${/^(\.\.|data:)/.test(p) ? esc(p) : A + p}" alt="">` : '<i></i>');
  const dimg = (key, p) => discordEmoji(G.emoji?.[key], A + p, 'px'); // the server's own picture of it, or ours
  const act = (cls, attr, words) => `<button type="button" class="bu-${cls}" ${attr}>${words}</button>`;
  const kv = (rows) => `<dl class="cl-kv">${rows.map(([k, v, more = '']) => `<dt${more}>${k}</dt><dd${more}>${v}</dd>`).join('')}</dl>`;
  const ol = (list) => `<ol>${list.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`;
  const row = (p, name, what, end = '') => `<div class="ir-row">${p}<span><b>${name}</b>${what ? `<small>${what}</small>` : ''}</span>${end || '<span></span>'}</div>`;
  const fold = (head, body) => `<div class="bu-fold"><button type="button" class="bu-head" aria-expanded="false">${head}</button><div class="bu-body"><div><div class="cl-in">${body}</div></div></div></div>`;
  const state = (s, words) => `<span class="bu-state" data-s="${s}">${esc(words)}</span>`;
  const nice = (id) => id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()), norm = (s) => String(s || '').toLowerCase().replace(/-/g, ' ').trim();
  const call = (ch, arg) => api.invoke(ch, arg).then((r) => r || { ok: false, msg: 'That did not work. Try again.' }, () => ({ ok: false, msg: 'That did not work. Try again.' }));
  const copy = (b, text) => api.invoke('copy', text).then(() => { b.textContent = 'Copied'; }, () => toast("Couldn't copy it."));
  const waits = (b) => b.getAttribute('aria-disabled') === 'true'; // its request still runs, or it can't be used now

  // ---------- a message as Discord gets it: the preview and every last question show this ----------
  const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/\n/g, '<br>');
  const message = (m, after = '') => `<div class="cl-msg noicon">${m.content ? `<p>${md(m.content)}</p>` : ''}${(m.embeds || []).map((e) => (e.title || e.description || e.fields ? `<div style="border-color:#${(e.color || 0).toString(16).padStart(6, '0')}">${e.title ? `<b>${esc(e.title)}</b>` : ''}${e.description ? `<p>${md(e.description)}</p>` : ''}${e.fields ? kv(e.fields.map((f) => [esc(f.name), esc(f.value)])) : ''}</div>` : '')).join('')}${after}</div>`;
  const roleName = (id) => Object.entries(hub?.clan?.roles || {}).find(([, r]) => r.roleId === id)?.[0] || 'role';
  const readable = (s) => esc(s || '').replace(/&lt;:(\w+):(\d+)&gt;/g, (m, n, id) => discordEmoji(id, '', 'ico')).replace(/&lt;@&amp;(\d+)&gt;/g, (m, id) => `<b>@${esc(roleName(id))}</b>`);
  const changes = (list) => list.map((c) => `<div class="cl-diff noicon">${c.before ? `<span>Before</span><div>${readable(c.before)}</div>` : ''}<span>After</span><div>${c.after ? readable(c.after) : 'This line goes.'}</div></div>`).join('') || '<p>It already matches. Nothing to send.</p>';

  // ---------- the tabs ----------
  window.showClanSub = (s) => {
    if (s === 'mod') s = 'server';
    document.querySelectorAll('#clan-nav button').forEach((x) => x.setAttribute('aria-current', x.dataset.csub === s));
    document.querySelectorAll('#tab-clan .csub').forEach((x) => x.classList.toggle('on', x.id === `csub-${s}`));
    hero(s); if (s === 'events') { paintWeek(); load(); }
  };
  document.querySelectorAll('#clan-nav button').forEach((b) => b.addEventListener('click', () => showClanSub(b.dataset.csub)));
  document.addEventListener('click', (e) => {
    const f = e.target.closest('#tab-clan .bu-head'); if (f) return BurrowUI.fold(f);
    const t = e.target.closest('[data-csubgo]'); if (t) showClanSub(t.dataset.csubgo);
    const to = e.target.closest('[data-scrollto]'); if (to) setTimeout(() => document.getElementById(to.dataset.scrollto)?.scrollIntoView({ block: 'start' }), 60);
    const c = e.target.closest('[data-copytext]'); if (c) copy(c, c.dataset.copytext);
  });

  // ---------- the pictures at the top. Each tab has its own, and every one can be changed and put back ----------
  const B = `${A}banners/`, ORIG = { welcome: 'welcome.svg', ranks: 'welcome.svg', botw: 'heading-1.png', sotw: 'heading-4.png', members: 'welcome.svg' };
  const NAME = { welcome: 'Welcome to Your Clan', ranks: 'Ranks, roles and what they mean', botw: 'Boss of the Week', sotw: 'Skill of the Week', members: 'Wise Old Man' };
  const HERO = { ranks: ['ranks'], events: ['botw', 'sotw'], members: ['members'] };
  let custom = {}, tab = 'overview';
  function hero(s) {
    if (s) tab = s; const kinds = HERO[tab] || ['welcome'], two = kinds.length > 1;
    draw($('#c-hero-imgs'), kinds.map((k) => `<img src="${esc(custom[k] || B + ORIG[k])}" alt="${NAME[k]}">`).join(''));
    draw($('#c-hero-swap'), kinds.map((k) => act('btn2', `data-banner="pick|${k}"`, two ? `Change ${k.toUpperCase()}` : 'Change picture') + (custom[k] ? act('btn2', `data-banner="reset|${k}"`, two ? `Original ${k.toUpperCase()}` : 'Use the original') : '')).join(''));
  }
  async function banners(op, kind) {
    const r = await call('banner', { op, kind }); if (r.banners) { custom = r.banners; hero(); window.onBanners?.(custom); } if (!op) return;
    const words = r.msg && r.ok === false ? r.msg : { copy: r.ok ? 'Copied. Paste it into Discohook or Discord.' : '', pick: r.ok === false ? '' : 'New picture saved.', reset: r.ok === false ? '' : 'The original is back.' }[op] || '';
    if (words) { $('#bn-note').textContent = words; if (!$('#bn-note').offsetParent) toast(words); }
  }
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-banner]'); if (t) { const [op, kind] = t.dataset.banner.split('|'); working(t, () => banners(op, kind)); } });

  // ---------- the clan's name and its four facts, and Discord right now ----------
  function plate() {
    const d = data.discord, w = data.wom, f = W.facts(d, w), world = G.facts.find(([k]) => /home world/i.test(k))?.[1], n = w?.got?.group && w.members?.length, live = (w?.competitions || []).filter(W.live);
    const fact = (p, name, words, more, owner) => `<div${owner ? ' data-owner' : ''} title="${esc(more || words)}">${pic(p)}<b>${name}</b><small>${esc(words)}</small></div>`;
    draw($('#cl-plate'), `<p class="td-name">${pic('icons/clan-hub.png')}<span>Your Clan</span></p><p>${esc([G.motto, [n && `${n} members`, world && `${n ? 'w' : 'W'}orld ${world}`].filter(Boolean).join(', ')].filter(Boolean).join(' '))}</p>
      <div class="cl-facts">${fact('icons/chat.png', 'Discord', f.discord, d?.error, true)}${fact('icons/fire-cape.gif', 'This week', f.week, live.map((c) => `${c.title}${c.top?.[0] ? `: ${c.top[0].name} leads` : ''}`).join('. ') || w?.errors?.competitions)}${fact('icons/robot.png', 'Bots', f.bots, d?.botsOffline?.length ? `Offline: ${d.botsOffline.join(', ')}` : '', true)}${fact('icons/wom.png', 'Wise Old Man', f.wom, w?.errors?.group || w?.errors?.competitions || w?.errors?.achievements || '')}</div>`);
  }
  function discord() {
    const d = data.discord, off = d?.botsOffline || [];
    if (!d) return draw($('#dcinfo'), '<p>Nothing is known yet.</p>');
    const rows = [['Members', d.memberCount != null && `${num(d.memberCount)}${d.connected && d.online != null ? `, ${num(d.online)} online` : ''}`], ['Last in #general', d.lastGeneral && ago(d.lastGeneral)], ['Bots', off.length && d.connected ? `Offline: ${off.join(', ')}` : W.facts(d).bots]].map(([k, v]) => [k, esc(v || 'Not known')]);
    draw($('#dcinfo'), `${d.connected && !d.error ? '' : `<p>${state(d.error ? 'warn' : 'off', W.facts(d).discord)}</p>`}${d.error ? `<p>${esc(d.error)}</p>${/settings/i.test(d.error) ? act('btn3', 'data-tab-go="settings"', 'Open Settings') : ''}` : ''}${!d.connected && d.memberCount != null ? '<p>This is from before the connection was lost.</p>' : ''}${kv(rows)}
      ${d.events?.length ? `<h4>Scheduled events</h4>${kv(d.events.map((e) => [esc(e.name), `${when(e.start)}${e.end ? ` to ${when(e.end)}` : ''}`]))}` : ''}`);
  }

  // ---------- what needs you: the clan's part of the shared list, and next week's competitions ----------
  const KEYS = /^(rank|rules|promo|intake):/, ART = { promo: 'ranks/jade.png', rank: 'icons/flag.png', rules: 'icons/flag.png', intake: 'icons/clog.png', week: 'icons/event.png' };
  let list = [];
  const nothing = (w, known) => (known && w.got.group && !w.errors?.group ? 'Nothing in the clan needs you. Go get some kills.' : w?.errors?.group || w?.errors?.competitions ? 'Nothing else is waiting. Rank-ups and next week are not known: Wise Old Man does not answer.' : 'Reading Wise Old Man…');
  function needs() {
    const items = list.filter((i) => KEYS.test(i.key)), w = data.wom;
    const known = w?.got?.competitions && !w.errors?.competitions; // with Wise Old Man away nobody knows what is set
    if (known && !w.competitions.some((c) => W.coming(c) && !W.live(c))) items.push({ key: 'week', title: "Next week's BOTW and SOTW aren't set", sub: 'Weeks start Sunday 8 PM Central. Burrow Buddy has picks ready.' });
    draw($('#c-needs'), items.length ? items.map((i, n) => row(pic(ART[i.key.split(':')[0]]), esc(i.title), esc(i.sub || ''), `<div class="bu-acts">${i.key === 'week' ? act(n ? 'btn2' : 'btn', 'data-csubgo="events" data-scrollto="wk-card"', 'Set them up') : (i.actions || []).map((a) => needBtn(a, a.ghost ? 'bu-btn3' : n ? 'bu-btn2' : 'bu-btn')).join('')}</div>`)).join('') : `<p>${nothing(w, known)}</p>`);
    const cc = $('#nav-ccount'); if (cc) { cc.textContent = items.length; cc.classList.toggle('hidden', !items.length || document.body.classList.contains('friend')); }
  }
  window.onNeeds = (l) => { list = l || []; needs(); };

  // ---------- the guide: what is built in, then what you changed here, then the Notion hub on top ----------
  function compose(v) {
    const g = JSON.parse(JSON.stringify(BASE)), o = v?.overrides || {}, c = v?.clan;
    if (c?.facts?.length) g.facts = c.facts; else if (o.facts) g.facts = o.facts;
    g.greeting = c?.greeting || o.greeting || g.greeting;
    g.leave = c?.leave || o.leave || 'Sorry to see you go {user}';
    g.onboarding = o.onboarding || g.onboarding;
    g.ranks = g.ranks.map((r) => { const n = c?.ranks?.find((x) => norm(x.name) === norm(r.id)), ov = o.ranks?.[r.id] || {}; return { ...r, what: n?.what ?? ov.what ?? r.what, how: ov.how ?? r.how }; });
    g.promoRule = c?.promo || o.promoRule || '';
    g.promoRules = o.promoSteps || g.promoRules;
    g.specialty = g.specialty.map((s) => ({ ...s, how: c?.specialty?.find((x) => norm(x.name) === norm(s.name))?.how ?? o.specialty?.[s.name] ?? s.how }));
    g.chain = g.chain.map(([i, n, d]) => {
      const nc = c?.chain?.find((x) => norm(x.name) === norm(n)), ov = o.chain?.[n] || {};
      const purpose = nc?.purpose ?? ov.purpose, held = nc?.heldBy ?? ov.heldBy ?? '';
      const desc = purpose ? purpose.replace(/\.?$/, '.') + (/tbd/i.test(held) ? ' Nobody yet.' : held && !/^bots$/i.test(held) ? ` Held by ${held}.` : '') : d;
      return [i, n, desc, purpose ?? d, held];
    });
    g.ruleIds = []; if (c?.rules?.length) { g.rules = c.rules; g.ruleIds = c.ruleIds || []; } else if (o.rules) g.rules = o.rules;
    if (c?.roles) for (const k of Object.keys(g.emoji)) { const r = c.roles[norm(k)] || c.roles[norm(k).split(' (')[0]]; if (r?.emojiId) g.emoji[k] = r.emojiId; }
    return g;
  }
  function paint() {
    window.CLAN = G; plate();
    $('#c-invite').textContent = G.invite.replace('https://', '');
    draw($('#c-facts'), kv(G.facts.map(([k, v]) => [esc(k), esc(v), /^(owner|community mod)$/i.test(k) || /^(set it in|not set)/i.test(v) ? ' data-owner' : ''])));
    draw($('#c-links'), G.links.map(([l, u, i]) => act('btn3', `data-url="${esc(u)}"${/wise old man/i.test(l) ? '' : ' data-owner'}`, pic(i) + esc(l))).join(''));
    $('#c-onboard').textContent = G.onboarding; $('#c-greeting').textContent = G.greeting;
    draw($('#c-ranks'), `<table class="bu-table"><tbody>${G.ranks.map((r) => `<tr><td>${dimg(r.id, `ranks/${r.id}.png`)}<b>${esc(r.name)}</b></td><td>${esc(r.what)}</td><td>${esc(r.how)}</td></tr>`).join('')}</tbody></table>`);
    draw($('#c-promo'), (G.promoRule ? `<p>${esc(G.promoRule)}</p>` : '') + ol(G.promoRules));
    draw($('#c-specialty'), `${kv(G.specialty.map((s) => [dimg(s.name, s.icon) + esc(s.name), esc(s.how)]))}<p data-owner>Champion roles are timed. Use <code>${esc(G.crown)}</code> (or SOTW Champion) so Carl-bot takes them off after a week.</p>`);
    draw($('#c-chain'), kv(G.chain.map(([i, n, d]) => [dimg(n, i.includes('/') ? `${i}.png` : `ranks/${i}.png`) + esc(n), esc(d)])));
    draw($('#c-self'), kv(G.selfRoles.map(([group, roles]) => [esc(group), roles.map(([n, i]) => `<span class="cl-role">${dimg(n, i)}${esc(n)}</span>`).join(' ')])));
    draw($('#c-event-steps'), G.eventSteps.map((s) => `<li>${esc(s)}</li>`).join('')); $('#c-crown').textContent = G.crown;
    const idea = (kind, id) => act('btn3', `data-pick="${kind}|${esc(nice(id))}"`, pic(`${kind === 'BOTW' ? 'bosses' : 'skills'}/${id}.png`) + esc(nice(id)));
    draw($('#c-bosses'), G.bossIdeas.map((b) => idea('BOTW', b)).join('')); draw($('#c-skills'), G.skillIdeas.map((s) => idea('SOTW', s)).join(''));
    draw($('#c-rules'), G.rules.map((r) => `<li>${esc(r)}</li>`).join(''));
    draw($('#c-modhelp'), G.modHelp.map((p) => fold(pic(p.icon) + esc(p.title), ol(p.steps) + (p.tip ? `<p>${esc(p.tip)}</p>` : ''))).join(''));
    $('#c-automod-how').textContent = G.automodHow; draw($('#c-automod-first'), G.automodFirst.map((s) => `<li>${esc(s)}</li>`).join(''));
    draw($('#c-automod'), `<table class="bu-table"><thead><tr><th>Rule</th><th>Now</th><th>Set it to</th><th>Then</th></tr></thead><tbody>${G.automod.map(([n, at, then, st, why]) => `<tr><td>${esc(n)}<small>${esc(why)}</small></td><td>${state(st === 'on' ? 'ok' : 'off', st === 'on' ? 'Working' : 'Not set')}</td><td>${esc(at)}</td><td>${esc(then)}</td></tr>`).join('')}</tbody></table>`);
    draw($('#c-bots'), G.bots.map((b) => row(pic(b.icon), esc(b.name), esc(b.job), b.url ? act('btn3', `data-url="${esc(b.url)}" aria-label="Open ${esc(b.name)}"`, 'Open') : '')).join(''));
    draw($('#c-channels'), kv(G.channels.map((c) => c.map(esc))));
    draw($('#c-fun'), ['capybara-walk', 'crab-dance', 'bob-cat', 'smooth-dance', 'rat'].map((f) => `<img src="${A}fun/${f}.gif" alt="">`).join(''));
    todos(); pending(); rules();
  }
  $('#c-copy-invite').addEventListener('click', (e) => copy(e.currentTarget, G.invite));
  $('#c-copy-recruit').addEventListener('click', (e) => copy(e.currentTarget, `🐾 **Your Clan** is recruiting!\nA small, cozy OSRS clan. No requirements, all account types welcome (ironmen get extra respect).\nCC: Your Clan · Home world 322\nWeekly Boss of the Week + Skill of the Week, socials and bingo.\n*Life is good here.*\n${G.invite}`));

  // ---------- server to-dos, from the Notion database when there is a key ----------
  const TICKS = new Set(); // to-dos on their way to Notion
  const tick = (attr, on, name, more) => `<label class="bu-check"><input type="checkbox" ${attr} ${on ? 'checked' : ''}><span>${esc(name)}${more ? `<small>${esc(more)}</small>` : ''}</span></label>`;
  const own = (key) => ([t, d], i) => tick(`data-clantodo="${key}${i}"`, localStorage.getItem(`ct.${key}${i}`) === '1', t, d);
  function todos() {
    const live = hub?.todos?.length && hub.hasKey, open = live ? hub.todos.filter((t) => t.status !== 'Done') : [], done = live ? hub.todos.filter((t) => t.status === 'Done').slice(0, 10) : [];
    $('#cl-todofrom').textContent = live ? 'from your Discord Hub' : "Burrow Buddy's built-in list";
    draw($('#c-hubline'), !hub ? 'Reading your hub…' : !hub.hasKey ? `Add a Notion key to sync with your hub. ${act('btn3', 'data-tab-go="settings"', 'Open Settings')}` : hub.error && hub.error !== 'nokey' ? state('bad', hub.error) : hub.at ? state('ok', `Read from Notion ${ago(hub.at)}`) : 'Reading your hub…');
    draw($('#c-todo'), live ? open.map((t) => tick(`data-hubtodo="${esc(t.id)}"`, TICKS.has(t.id), t.title, [t.status || 'Not started', t.type, ...(t.area || []), t.notes].filter(Boolean).join(', '))).join('') || '<p>Nothing open. The Burrow is tidy.</p>' : G.todo.map(own('t')).join(''));
    draw($('#c-quick'), G.quick.map(own('q')).join(''));
    draw($('#c-done'), live ? done.map((t) => `<p class="cl-line">${state('ok', t.title)}${act('btn3', `data-hubundo="${esc(t.id)}" aria-label="Open again: ${esc(t.title)}"`, 'Open again')}</p>`).join('') || '<p>Nothing yet.</p>' : G.done.map((d) => `<p>${state('ok', d)}</p>`).join(''));
  }
  document.addEventListener('change', async (e) => {
    const box = e.target; if (box.dataset?.clantodo) localStorage.setItem(`ct.${box.dataset.clantodo}`, box.checked ? '1' : '0');
    const id = box.dataset?.hubtodo; if (!id) return; if (TICKS.has(id)) { box.checked = true; return; }
    TICKS.add(id); const r = await call('hub', { op: 'todo', id, done: box.checked }); TICKS.delete(id);
    if (r.ok === false) { document.querySelectorAll('[data-hubtodo]').forEach((x) => { if (x.dataset.hubtodo === id) x.checked = false; }); toast(r.msg); }
  });
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-hubundo]'); if (t) working(t, async () => { const r = await call('hub', { op: 'todo', id: t.dataset.hubundo, done: false }); if (r.ok === false) toast(r.msg); }, 'Opening…'); });
  $('#c-hubrefresh').addEventListener('click', (e) => working(e.currentTarget, async () => { const r = await call('hub', { op: 'refresh' }); if (r.ok === false) toast(r.msg); }, 'Reading…'));

  // ---------- the editor ----------
  const SECTIONS = { basics: 'The basics', newpeople: 'What new people see', ranks: 'Gem ranks', promotions: 'How promotions work', specialty: 'Specialty ranks', chain: 'Chain of command', rules: 'The rules' };
  const NOTE = { ranks: 'Changes to "what it is" go to the Ranking System post in #get-roles, once you review and post them.', specialty: 'Requirements go to the Ranking System post in #get-roles, once you review and post them.', chain: '"What they do" goes to the Ranking System post in #get-roles, once you review and post it.',
    newpeople: "Carl-bot and Discord Onboarding can't be changed by a bot, so after saving you get buttons to copy the words.", basics: 'Saved to the Overview table in your Notion hub.', rules: 'Saved to the Rules list in your Notion hub. Once Burrow Buddy has reposted the rules, a change waits on the Server tab until you review and post it.', promotions: 'The rule goes to your Notion hub. Steps stay in Burrow Buddy.' };
  const field = (name, value, label, big = 0) => (big ? `<textarea class="bu-field" data-e="${name}" rows="${big}" aria-label="${esc(label)}" placeholder="${esc(label)}">${esc(value)}</textarea>` : `<input class="bu-field" data-e="${name}" value="${esc(value)}" aria-label="${esc(label)}" placeholder="${esc(label)}">`);
  const DEL = act('btn3', 'data-ce-del', 'Remove'), ADD = { basics: ['Add a line', () => field('k', '', 'Label') + field('v', '', 'Value')], promotions: ['Add a step', () => field('s', '', 'Step')], rules: ['Add a rule', () => field('s', '', 'Rule', 2)] };
  const line = (inside, attr = '') => `<div class="cl-e" ${attr}>${inside}</div>`, rowsOf = (sec, html) => `<div id="ce-rows">${html}</div>${act('btn2', 'data-ce-add', ADD[sec][0])}`;
  function form(sec) {
    if (sec === 'basics') return rowsOf(sec, G.facts.map(([k, v]) => line(field('k', k, 'Label') + field('v', v, 'Value') + DEL)).join(''));
    if (sec === 'newpeople') return `<h3>Carl-bot welcome message</h3><p>{user} becomes their name.</p>${field('greeting', G.greeting, 'Welcome message', 5)}<h3>Goodbye message</h3>${field('leave', G.leave, 'Goodbye message')}<h3>What onboarding asks</h3><p>Your notes, shown on this page.</p>${field('onboarding', G.onboarding, 'What onboarding asks', 5)}`;
    if (sec === 'ranks') return G.ranks.map((r) => line(`<b>${dimg(r.id, `ranks/${r.id}.png`)}${esc(r.name)}</b>${field('what', r.what, 'What it is (shows in Discord)')}${field('how', r.how, 'How to earn it')}`, `data-key="${esc(r.id)}" data-was="${esc(r.what)}" data-name="${esc(r.name)}"`)).join('');
    if (sec === 'promotions') return `<h3>The rule</h3><p>From your Notion hub.</p>${field('rule', G.promoRule, 'Such as: the months are a minimum, activity decides', 3)}<h3>Steps</h3>${rowsOf(sec, G.promoRules.map((s) => line(field('s', s, 'Step') + DEL)).join(''))}`;
    if (sec === 'specialty') return G.specialty.map((s) => line(`<b>${esc(s.name)}</b>${field('how', s.how, 'Requirement (shows in Discord)')}`, `data-name="${esc(s.name)}" data-was="${esc(s.how)}"`)).join('');
    if (sec === 'rules') return rowsOf(sec, G.rules.map((t, i) => line(field('s', t, `Rule ${i + 1}`, 2) + DEL, `data-was="${esc(t)}" data-block="${esc(G.ruleIds?.[i] || '')}"`)).join(''));
    return G.chain.map(([, n, , p, h]) => line(`<b>${esc(n)}</b>${field('purpose', p, 'What they do (shows in Discord)')}${field('held', h, 'Held by')}`, `data-name="${esc(n)}" data-was="${esc(p)}"`)).join('');
  }
  function collect(sec, box) {
    const rows = [...box.querySelectorAll('.cl-e')], f = (el, n) => el.querySelector(`[data-e="${n}"]`)?.value ?? '';
    if (sec === 'basics') return { facts: rows.map((r) => [f(r, 'k'), f(r, 'v')]) };
    if (sec === 'newpeople') return { greeting: f(box, 'greeting'), leave: f(box, 'leave'), onboarding: f(box, 'onboarding') };
    if (sec === 'ranks') return { ranks: rows.map((r) => ({ id: r.dataset.key, name: r.dataset.name, was: r.dataset.was, what: f(r, 'what'), how: f(r, 'how') })) };
    if (sec === 'promotions') return { rule: f(box, 'rule'), steps: rows.map((r) => f(r, 's')) };
    if (sec === 'specialty') return { specialty: rows.map((r) => ({ name: r.dataset.name, was: r.dataset.was, how: f(r, 'how') })) };
    if (sec === 'rules') return { rules: rows.map((r) => ({ id: r.dataset.block || '', was: r.dataset.was || '', text: f(r, 's'), off: r.hidden })) };
    return { chain: rows.map((r) => ({ name: r.dataset.name, was: r.dataset.was, purpose: f(r, 'purpose'), heldBy: f(r, 'held') })) };
  }
  const ed = overPage($('#cedit')); let editing = null, asWas = '', again = false, opener = null;
  const now = () => JSON.stringify([...$('#ce-body').querySelectorAll('[data-e]')].filter((x) => !x.closest('[hidden]')).map((x) => x.value));
  const SHOWN = { ranks: 'what', specialty: 'how', chain: 'purpose', rules: 'text' }; // the words of a row that go to Discord too
  // What is saved is what the row was from now on, so the next Save neither repeats it nor compares with older words
  function settle(sec, rows, sent, ok, ids) {
    rows.forEach((r, i) => {
      if (ids) r.dataset.block = ids[i];
      if (!SHOWN[sec] || (ok && !ok[i])) return; r.dataset.was = sent[i][SHOWN[sec]].trim();
      if (sec === 'rules' && !r.dataset.was && (r.hidden || (!r.dataset.block && !r.querySelector('[data-e]').value.trim()))) r.remove();
    });
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cedit]'); if (!b) return;
    editing = b.dataset.cedit; opener = b; $('#ce-title').textContent = `Edit: ${SECTIONS[editing]}`; $('#ce-note').textContent = NOTE[editing]; $('#ce-body').innerHTML = form(editing); $('#ce-out').innerHTML = ''; asWas = now(); again = false; ed.showModal(); $('#ce-body [data-e]')?.focus();
  });
  ed.addEventListener('click', (e) => { // the window keeps its keys and presses to itself
    if (e.target.closest('#ce-cancel')) return ed.close();
    const del = e.target.closest('[data-ce-del]'), r = del?.closest('.cl-e');
    if (r) { const next = r.nextElementSibling || r.previousElementSibling; if (r.dataset.was || r.dataset.block) { r.querySelector('[data-e]').value = ''; r.hidden = true; } else r.remove(); (next?.querySelector('[data-e]') || $('#ce-save')).focus(); }
    if (e.target.closest('[data-ce-add]')) { $('#ce-rows').insertAdjacentHTML('beforeend', line(ADD[editing][1]() + DEL)); $('#ce-rows').lastElementChild.querySelector('[data-e]').focus(); }
  });
  // Close, Esc and a press beside it: what was typed and not saved can be had back
  ed.addEventListener('close', () => { opener?.isConnected && opener.focus(); if (now() !== asWas) BurrowUI.message('What you typed is not saved.', { label: 'Go on editing', undo: () => ed.showModal() }); });
  const carl = (words) => `<div class="bu-acts">${act('btn2', `data-copytext="${esc(words)}"`, 'Copy welcome message')}${act('btn3', 'data-url="https://carl.gg/dashboard/000000000000000001/welcome"', 'Open Carl-bot welcome')}${act('btn3', 'data-url="https://discord.com/channels/000000000000000001/customize-community"', 'Open Discord Onboarding')}</div><p>In Carl-bot: Welcome, paste into the join message, Save. Onboarding is in Server Settings, Onboarding.</p>`;
  $('#ce-save').addEventListener('click', (e) => working(e.currentTarget, async () => {
    const sec = editing, box = $('#ce-body'), form = box.firstElementChild, sent = now(), what = collect(sec, box), rows = [...box.querySelectorAll('.cl-e')];
    if (sent === asWas && !again) { if (!$('#ce-out').textContent) $('#ce-out').innerHTML = `<p>Nothing has changed, so there is nothing to save.</p>${sec === 'newpeople' ? carl(what.greeting) : ''}`; return; } $('#ce-out').textContent = 'Saving…';
    const r = await call('hub', { op: 'edit', section: sec, data: what }), words = { saved: 'Saved to Burrow Buddy and your Notion hub.', partly: sec === 'rules' ? 'Not all of it is saved.' : 'Saved to Burrow Buddy. Notion only took part of it. Press Save to try again.', offline: "Saved to Burrow Buddy. Notion couldn't be reached. Press Save to try again.", nokey: 'Saved to Burrow Buddy. Add a Notion key in Settings and edits go to your hub too.' }[r.notion] || `Not saved: ${r.msg || 'something went wrong.'}`;
    if (box.firstElementChild !== form) return toast(words); // a window was opened anew meanwhile
    if (r.notion) { settle(sec, rows, what[sec], r.rows, r.ids); asWas = r.rows?.includes(false) ? null : sent; }
    again = !r.ok || r.notion === 'offline';
    let html = `<p>${esc(words)}</p>${(r.notes || []).map((n) => `<p>${esc(n)}</p>`).join('')}`;
    if (r.rules) html += `<p>${hub?.rulesPosts?.state === 'done' ? 'The change waits at the top of the Server tab. Press Review and post there.' : 'Discord still has your original rules post. Use "Let Burrow Buddy edit the rules post" on the Server tab once, then a change can go to Discord.'}</p>`;
    if (r.discord) html += `<p>${r.discord} change${r.discord > 1 ? 's' : ''} ready for Discord, at the top of the Ranks tab. Press Review and post there.</p>`;
    if (r.notion && sec === 'newpeople') html += carl(what.greeting);
    $('#ce-out').innerHTML = html; if (!ed.open) toast(words);
  }, 'Saving…'));

  // ---------- the Ranking System post in #get-roles ----------
  function pending() {
    const p = Object.values(hub?.pending || {}), box = $('#c-discord'); box.hidden = !p.length;
    $('#cd-summary').textContent = p.length ? `${p.length} change${p.length > 1 ? 's' : ''} waiting: ${p.map((x) => x.name).join(', ')}.` : '';
    $('#cd-send').setAttribute('aria-describedby', 'cd-hint');
    draw($('#cd-hint'), hub?.hasWebhook ? '' : `Add the burrow butler webhook in Settings to send. Preview works without it. ${act('btn3', 'data-tab-go="settings"', 'Open Settings')}`);
  }
  // reads the post, shows it, and sends it when that is confirmed. out: where the words go
  const see = async (b, op, out, html) => working(b, async () => { out.textContent = 'Reading the live post…'; const r = await call('hub', { op }); out.innerHTML = r.ok ? html(r) : `<p>${esc(r.msg)}</p>`; }, 'Reading…');
  async function send(b, op, out, sheet, apply) {
    const pv = await working(b, () => call('hub', { op }), 'Reading…'); if (!pv) return; if (!pv.ok) { out.textContent = pv.msg; return; }
    if (!await confirmSheet({ ...sheet(pv), safe: true, disabled: !pv.changed.length })) return;
    await working(b, async () => { const r = await call('hub', { op: apply }); out.textContent = r.msg || 'Sent.'; if (r.ok && b.offsetParent === null) toast(r.msg); }, 'Posting…');
  }
  const missing = (r) => (r.missing?.length ? `<p>These were not found in the post, so they won't change: ${r.missing.map(esc).join('. ')}</p>` : '');
  $('#cd-preview').addEventListener('click', (e) => see(e.currentTarget, 'preview', $('#cd-out'), (r) => `<p>From ${r.source === 'discord' ? 'the live post in #get-roles' : 'the copy in your Notion hub'}: ${esc(r.title)}</p>${changes(r.changed)}`));
  $('#cd-send').addEventListener('click', (e) => (!hub?.hasWebhook ? ($('#cd-out').textContent = 'The burrow butler webhook is not set yet. Add it in Settings first.') : send(e.currentTarget, 'preview', $('#cd-out'), (pv) => ({ where: 'Discord, #get-roles, through the burrow butler webhook', title: `Edit the "${pv.title || 'Ranking System'}" post?`, body: changes(pv.changed), note: 'The copy in the Notion hub changes too. Burrow Buddy edits the message that is there and never deletes one.', button: 'Post to #get-roles' }), 'apply')));
  const forget = (b, op, out) => working(b, async () => { const r = await call('hub', { op }); out.textContent = r.ok === false ? r.msg : ''; }, 'Forgetting…');
  $('#cd-discard').addEventListener('click', (e) => forget(e.currentTarget, 'discard', $('#cd-out')));

  // ---------- the rules post: reposted once, then edited in place ----------
  let scanned = null, after = false; const rmOut = $('#rm-out');
  function rules() {
    const p = hub?.rulesPosts, done = p?.state === 'done', wait = hub?.rulesPending || [];
    $('#c-rulesmove').hidden = !hub || !!(done && p.finished); $('#rm-how').hidden = !!done;
    if (done && !p.finished && !after) { after = true; rmOut.innerHTML = afterSteps({ count: p.items.length, access: p.access, old: p.items, accessLink: p.access ? `https://discord.com/channels/000000000000000001/000000000000000002/${p.access}` : null }); }
    $('#rm-hint').textContent = !hub?.hasRulesHook ? 'There is no #rules-and-access webhook in Settings yet.' : p?.state === 'partial' ? `It stopped part way last time (${p.items.length} posted). Repost goes on from there.` : '';
    $('#c-rulesdiscord').hidden = !(done && wait.length);
    draw($('#c-rulesstate'), done && p.finished ? `<p class="cl-line">Burrow Buddy manages the rules post now. ${act('btn3', 'data-rmreset', 'Start over')}</p>` : '');
    $('#rd-summary').textContent = wait.length ? `${wait.length} rule change${wait.length > 1 ? 's' : ''} waiting.` : '';
  }
  const canGo = (on) => (on ? $('#rm-go').removeAttribute('aria-disabled') : $('#rm-go').setAttribute('aria-disabled', 'true'));
  const posts = (cut) => scanned.map((m, i) => `<div class="cl-diff noicon"><span>${i + 1}</span><div>${m.images?.length ? `<p>Pictures: ${esc(m.images.join(', '))}</p>` : ''}${readable((m.content || '').slice(0, cut)).replace(/\n/g, '<br>')}${(m.content || '').length > cut ? '…' : ''}${m.embeds?.length ? message({ embeds: m.embeds }, `<small>${m.embeds.length} embed${m.embeds.length === 1 ? '' : 's'}, sent too, with its pictures and links.</small>`) : ''}${m.reactions?.length ? `<p>Reactions: ${m.reactions.map((x) => `${readable(x.emoji)} ${esc(x.count)}`).join(' ')}</p>` : ''}</div></div>`).join('');
  $('#rm-scan').addEventListener('click', (e) => working(e.currentTarget, async () => {
    rmOut.textContent = 'Reading #rules-and-access…'; const r = await call('hub', { op: 'rulesScan' }); if (!r.ok) { rmOut.textContent = r.msg; return; }
    scanned = r.messages || []; rmOut.innerHTML = `${r.hookMsg ? `<p>${esc(r.hookMsg)}</p>` : ''}<p>${scanned.length} message${scanned.length === 1 ? '' : 's'} from you${r.partial ? ` left to repost, ${r.partial} done already` : ''}, oldest first. They get reposted in this order.</p>${posts(160)}`; canGo((scanned.length || r.partial) && r.hasHook);
  }, 'Reading…'));
  $('#rm-go').addEventListener('click', async (e) => {
    const b = e.currentTarget; if (waits(b)) { if (!scanned) rmOut.textContent = 'Press "Check the current posts" first.'; return; }
    const n = `${scanned.length} message${scanned.length === 1 ? '' : 's'}`;
    if (!await confirmSheet({ where: 'Discord, #rules-and-access, through its webhook', title: scanned.length ? `Repost ${n}?` : 'Finish the repost? Every message is there already.', body: posts(Infinity), note: 'Burrow Buddy posts copies through the webhook. Your originals stay until you delete them.', button: scanned.length ? `Post ${n}` : 'Finish', safe: true })) return;
    await working(b, async () => { const r = await call('hub', { op: 'rulesRepost' }); if (!r.ok) { scanned = null; rmOut.innerHTML = `<p>${esc(r.msg)}</p><p>Press "Check the current posts" to see what is left.</p>`; return; } after = true; rmOut.innerHTML = afterSteps(r); }, 'Posting…'); if (!scanned) canGo(false); // working() has just made it live again
  });
  const afterSteps = (r) => `<p>Reposted ${r.count} messages. Three things are left, all yours:</p><ol>
      <li>Carl-bot reaction role: carl.gg, Reaction roles, add the clan emoji, <b>homies</b> on the new access message${r.access ? ` (ID <code>${esc(r.access)}</code> ${act('btn3', `data-copytext="${esc(r.access)}"`, 'Copy ID')})` : ''}. Remove the old one.</li>
      <li>React to the new access message with the clan emoji so people have something to click.</li>
      <li>Delete your ${r.old.length} old messages in #rules-and-access (Burrow Buddy never deletes). People keep the homies role they already have.</li></ol>
      <div class="bu-acts">${r.accessLink ? act('btn2', `data-url="${esc(r.accessLink)}"`, 'Open the new access message') : ''}${act('btn3', 'data-url="https://carl.gg/dashboard/000000000000000001/reactionroles"', 'Open Carl-bot reaction roles')}${act('btn2', 'id="rm-finished"', "I've done these")}</div>
      ${fold('Posted in the wrong place?', `<p>Delete the copies Burrow Buddy posted there, fix the webhook's channel (Server Settings, Integrations, Webhooks, set it to #rules-and-access), then start over. Your original messages are still in #rules-and-access, so Burrow Buddy copies those again.</p>${act('btn2', 'data-rmreset', 'Start over')}`)}`;
  document.addEventListener('click', async (e) => {
    const f = e.target.closest('#rm-finished'); if (f) working(f, async () => { const r = await call('hub', { op: 'rulesFinished' }); if (r.ok === false) toast(r.msg); }, 'Saving…');
    const t = e.target.closest('[data-rmreset]'); if (!t) return;
    if (!await confirmSheet({ where: 'In Burrow Buddy only: nothing is posted or deleted', title: 'Start the rules repost over?', body: '<p>Burrow Buddy forgets which messages it posted, so you can repost from your originals.</p>', button: 'Start over', safe: true })) return;
    working(t, async () => { const r = await call('hub', { op: 'rulesReset' }); if (r.ok === false) return toast(r.msg); after = false; scanned = null; canGo(false); rmOut.textContent = "Started over. Fix the webhook's channel if needed, then check the current posts and repost."; rules(); }, 'Starting over…');
  });
  $('#rd-preview').addEventListener('click', (e) => see(e.currentTarget, 'rulesPreview', $('#rd-out'), (r) => changes(r.changed) + missing(r)));
  $('#rd-send').addEventListener('click', (e) => send(e.currentTarget, 'rulesPreview', $('#rd-out'), (pv) => ({ where: 'Discord, #rules-and-access, through its webhook', title: 'Edit the rules post?', body: changes(pv.changed) + missing(pv), button: 'Post to #rules-and-access' }), 'rulesApply'));
  $('#rd-discard').addEventListener('click', (e) => forget(e.currentTarget, 'rulesDiscard', $('#rd-out')));

  // ---------- this week's standings, promotions and milestones, from Wise Old Man ----------
  const old = (k) => (data.wom?.errors?.[k] ? `<p>${state('warn', `${data.wom.errors[k]}. This is from the last time it answered.`)}</p>` : '');
  const none = (k, words) => `<p>${esc(data.wom?.errors?.[k] ? `${data.wom.errors[k]}. Nobody knows more until it answers.` : data.wom?.got?.[k] ? words : 'Reading Wise Old Man…')}</p>`;
  function standings() {
    const list = data.wom?.competitions || [];
    draw($('#competitions'), list.length ? `${old('competitions')}<div class="ir-two">${list.map((c) => `<div class="cl-comp"><div class="ir-h"><h3>${pic(W.art(c.metric) || W.art(c.title) || (c.kind === 'SOTW' ? 'icons/hiscores.png' : 'icons/slayer-master.png'))}${esc(c.title)}</h3><small>${c.kind}, ${W.live(c) ? `live now, ends ${when(c.endsAt)}` : c.ended || c.ongoing ? `ended ${when(c.endsAt)}` : `starts ${when(c.startsAt)}`}</small>${act('btn3', `data-url="https://wiseoldman.net/competitions/${esc(c.id)}" aria-label="Leaderboard: ${esc(c.title)}"`, 'Leaderboard')}</div>
        ${c.top?.length ? c.top.map((p, i) => `<div class="ir-row"><i>${i + 1}</i><span>${esc(p.name)}</span><span>${num(p.gained)} ${c.kind === 'BOTW' ? 'kills' : 'XP'}</span></div>`).join('') : `<p>${c.failed ? 'The standings could not be read.' : W.live(c) || !W.coming(c) ? 'No gains yet.' : 'It has not started yet.'}</p>`}
        ${c.ended && c.top?.[0] ? `<div class="bu-acts">${(data.week?.winners || {})[c.id] ? '<span data-owner>Winners posted</span>' : act('btn2', `data-winners="${esc(c.id)}" data-owner`, 'Post winners')}${act('btn3', `data-owner data-copy="${esc(`/temprole add @${c.top[0].name} 7d ${c.kind} Champion`)}"`, 'Copy crown command')}</div>` : ''}</div>`).join('')}</div>` : none('competitions', 'No current competitions.'));
  }
  function members() {
    const list = data.wom?.members || [], ranked = (r) => (r ? `${pic(r.pic)}${esc(r.name)}` : 'Not known');
    draw($('#members'), list.length ? `${old('group')}<table class="bu-table"><thead><tr><th>Member</th><th>Rank now</th><th data-num>In clan</th><th data-owner>Eligible for</th><th data-owner></th></tr></thead><tbody>${list.map((m) => `<tr data-id="${esc(m.name)}"><td><b>${esc(m.name)}</b><small>${esc(m.type || '')}</small></td><td>${ranked(W.rank(m.role))}</td><td data-num>${num(m.days)} days</td><td data-owner>${m.suggested === 'opal' ? (m.promotedTo ? `${esc(W.rank(m.promotedTo).name)}<small>promoted</small>` : '<span class="cl-q">Opal</span>') : esc(W.rank(m.suggested)?.name || 'Not known')}</td><td data-owner>${m.suggested && m.suggested !== 'opal' ? act('btn3', `data-promote="${esc(m.name)}|${esc(m.suggested)}" aria-label="Promoted: ${esc(m.name)} to ${esc(W.rank(m.suggested).name)}"`, 'Promoted') : ''}</td></tr>`).join('')}</tbody></table><p id="cl-nobody" hidden>Nobody by that name.</p>` : none('group', 'Wise Old Man lists nobody in the group.'));
    find();
    const a = data.wom?.achievements || [];
    draw($('#achievements'), a.length ? old('achievements') + a.map((x) => row(pic(W.milestone(x.name)), esc(x.who), esc(x.name), `<small>${ago(x.at)}</small>`)).join('') : none('achievements', 'None yet.'));
  }
  function find() {
    const q = $('#cl-find').value.trim().toLowerCase(); let n = 0; for (const r of document.querySelectorAll('#members tbody tr')) { r.hidden = !r.dataset.id.toLowerCase().includes(q); n += !r.hidden; }
    if ($('#cl-nobody')) $('#cl-nobody').hidden = !!n;
  }
  $('#cl-find').addEventListener('input', find);
  // what got no answer: one of three for each, and nothing goes out or is marked until you say. A competition that is there needs its link, for the posts.
  const askLost = (at, say) => `<fieldset class="cl-lost" data-lost="${esc(at)}"><legend>${esc(say)}</legend>${[['look', 'Look first'], ['there', 'It is there'], ['again', 'It is not there, send it again']].map(([v, words]) => `<label class="bu-check"><input type="radio" name="lost-${esc(at)}" value="${v}"${v === 'look' ? ' checked' : ''}><span>${words}</span></label>`).join('')}${at.startsWith('wom') ? '<label class="sheet-field">If it is there: its link or number on Wise Old Man<input class="bu-field" data-link></label>' : ''}</fieldset>`;
  const lostBox = () => [...document.querySelectorAll('dialog[open] [data-lost]')], lostSaid = (boxes, get) => Object.fromEntries(boxes.map((b) => [b.dataset.lost, get(b)])), lostPick = (b) => b.querySelector(':checked').value;
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-winners]'); if (!t || waits(t)) return;
    const c = (data.wom?.competitions || []).find((x) => String(x.id) === t.dataset.winners); if (!c) return; const ch = c.kind === 'BOTW' ? '#pvm' : '#skilling', lost = !!data.week?.maybe?.[c.id];
    const yes = confirmSheet({ where: `Discord, ${ch}, through its webhook`, title: `Post the ${c.kind} winners?`, body: `${lost ? askLost('winners', `The winners may already be in ${ch}.`) : ''}${message({ content: W.winners(c) })}`, note: 'The crown command gets copied for you afterwards.', button: lost ? 'Go on' : `Post in ${ch}`, safe: true }), boxes = lostBox(); if (!await yes) return;
    await working(t, async () => { const r = await call('week', { op: 'winners', id: c.id, lost: lostSaid(boxes, lostPick).winners }); toast(r.msg); if (r.ok) { data.week = { ...data.week, winners: { ...data.week?.winners, [c.id]: Date.now() } }; standings(); } else readWeek(); }, 'Posting…');
  });
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-promote]'); if (!t || waits(t)) return; const [name, rank] = t.dataset.promote.split('|'); let to = rank;
    const pick = (x) => { if (x.target.id === 'pr-rank') to = x.target.value; }; document.addEventListener('change', pick);
    const ok = await confirmSheet({ where: 'Notion, Mod Log', title: `Promote ${name}?`, body: `<label class="sheet-field">New rank<select class="bu-field" id="pr-rank">${['jade', 'red topaz'].map((r) => `<option value="${r}" ${r === rank ? 'selected' : ''}>${W.rank(r).name}</option>`).join('')}</select></label>`, note: 'Burrow Buddy logs it and takes them off the list until their next rank. You change the rank in game and in Discord.', button: 'Log the promotion' });
    document.removeEventListener('change', pick); if (!ok) return;
    await working(t, async () => { const r = await call('promote', { name, rank: to }); toast(r.msg); if (!r.ok || !t.isConnected) return; const m = data.wom?.members?.find((x) => x.name === name); if (m) { m.promotedTo = to; if (to === m.suggested || to === 'red topaz') m.suggested = 'opal'; members(); } }, 'Logging…');
  });

  // ---------- picks, what is coming up, birthdays ----------
  function extras() {
    const v = data.clan, p = v?.picks, up = v?.upcoming || [], bds = window.__cfg?.clan?.birthdays || [];
    draw($('#c-picks'), p ? [['BOTW', 'Boss of the Week', p.boss], ['SOTW', 'Skill of the Week', p.skill]].map(([k, name, x]) => row(pic(x.icon), name, esc(x.name), act('btn2', `data-usepick="${k}|${esc(x.name)}|${esc(x.metric)}" aria-label="Use ${esc(x.name)}"`, 'Use'))).join('') + act('btn3', 'id="c-reroll"', 'Something else') : '<p>Burrow Buddy is still thinking.</p>');
    draw($('#c-upcoming'), up.length ? up.map((e) => row(pic(e.kind === 'birthday' ? `${T}qa-give.png` : `${T}gl-anniv.png`), esc(e.name), `${e.kind === 'birthday' ? 'Birthday' : `${e.years}-year anniversary`}, ${e.inDays === 0 ? 'today' : e.inDays === 1 ? 'tomorrow' : `in ${e.inDays} days`}`, act('btn3', `data-owner data-copy="${esc(e.text)}" aria-label="Copy a shoutout for ${esc(e.name)}"`, 'Copy shoutout'))).join('') : `<p>${v ? 'Nothing in the next 30 days.' : 'Reading the join dates…'}</p>`);
    $('#bd-saved').closest('.bu-fold').hidden = !bds.length;
    draw($('#bd-list'), bds.map((b, i) => `<p class="cl-line" data-i="${i}"><b>${esc(b.name)}</b><span>${esc(b.date)}</span>${act('btn3', `data-bddel="${i}" aria-label="Remove the birthday of ${esc(b.name)}"`, 'Remove')}</p>`).join(''));
  }
  // The list is read again before it is changed: an old copy of it here must not wipe one that was saved.
  async function birthdays(change) {
    const cfg = await api.invoke('config').catch(() => null); if (!cfg?.config) return 'The birthdays could not be read, so nothing was changed.';
    const list = change(cfg.config.clan?.birthdays || []), r = await api.invoke('clan', { birthdays: list }).catch(() => null); if (!r) return 'That was not saved. Try again.';
    window.__cfg = { ...cfg.config, clan: { ...cfg.config.clan, birthdays: list } }; R.clan(r); return '';
  }
  $('#bd-add').addEventListener('click', (e) => working(e.currentTarget, async () => {
    const name = $('#bd-name').value.trim(), typed = $('#bd-date').value, date = W.birthday(typed), said = $('#bd-said');
    if (!name) { said.textContent = 'Whose birthday is it?'; return $('#bd-name').focus(); } if (!date) { said.textContent = 'Write the day as month and day, such as 03-14.'; return $('#bd-date').focus(); }
    if ((window.__cfg?.clan?.birthdays || []).length >= 60) { said.textContent = 'The list is full at 60. Remove one first.'; return; }
    const bad = await birthdays((l) => [...l, { name, date }]); said.textContent = bad || `${name} is on the list, on ${date}.`;
    if (!bad) { if ($('#bd-name').value.trim() === name) $('#bd-name').value = ''; if ($('#bd-date').value === typed) $('#bd-date').value = ''; }
  }, 'Adding…'));
  for (const id of ['#bd-name', '#bd-date']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) $('#bd-add').click(); });
  document.addEventListener('click', (e) => {
    const d = e.target.closest('[data-bddel]'); if (d) { const b = (window.__cfg?.clan?.birthdays || [])[+d.dataset.bddel]; if (b) working(d, async () => { const bad = await birthdays((l) => { const i = l.findIndex((x) => x.name === b.name && x.date === b.date); return l.filter((_, n) => n !== i); }); $('#bd-said').textContent = bad || `${b.name} is off the list.`; if (document.activeElement === document.body) ($('#bd-list button') || $('#bd-name')).focus({ preventScroll: true }); }, 'Removing…'); }
    const r = e.target.closest('#c-reroll'); if (r) working(r, async () => { const v = await api.invoke('clan', { reroll: true }).catch(() => null); if (v?.picks) R.clan(v); else toast("Couldn't pick others."); });
    const u = e.target.closest('[data-usepick],[data-pick]'); if (!u) return; const [k, name, metric] = (u.dataset.usepick || u.dataset.pick).split('|'); $('#d-kind').value = k; $('#d-target').value = name;
    if (!metric) return $('#d-target').focus();
    const cur = weekPick || data.clan?.picks || {}, at = k === 'BOTW' ? 'boss' : 'skill'; weekPick = { ...cur, [at]: { name, metric } }; api.invoke('clan', { used: metric }).catch(() => {}); paintWeek(); toast(`${name} is in Run next week.`);
  });

  // ---------- run next week ----------
  const toLocal = (t) => { const d = new Date(t); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
  let weekPick = null, weekSeq = 0; const OWN = {}; // what this page filled in by itself
  function weekArg() { const p = weekPick || data.clan?.picks || {}, v = (id) => $(id).value; return { boss: p.boss, skill: p.skill, picked: !!weekPick, start: Date.parse(v('#wk-start')) || null, end: Date.parse(v('#wk-end')) || null, botwN: v('#wk-bn'), sotwN: v('#wk-sn') }; }
  async function paintWeek() {
    const begins = Date.parse($('#wk-start').value); if (begins <= Date.now() || begins >= Date.parse($('#wk-end').value)) for (const id in OWN) if ($(id).value === OWN[id] && document.activeElement !== $(id)) $(id).value = ''; // that week has begun, or you chose a later one: what you did not change goes with it
    const p = weekPick || data.clan?.picks, seq = ++weekSeq; if (!p) { draw($('#wk-what'), '<p>Reading the picks…</p>'); return null; }
    const pv = await api.invoke('week', { op: 'preview', ...weekArg() }).catch(() => null); if (seq !== weekSeq) return pv; if (!pv?.plan) { draw($('#wk-body'), '<p>The plan could not be read. Try again.</p>'); return null; }
    // a run that made something keeps its dates and numbers, so the fields show those. A start you typed stays yours: it is what finds that run.
    const put = (id, v) => { const f = $(id), typed = f.value && f.value !== OWN[id]; if (document.activeElement === f || (f.value && !pv.plan.own) || (!v && !f.value)) return; f.value = v ?? ''; if (!typed || id !== '#wk-start') OWN[id] = f.value; };
    put('#wk-start', toLocal(pv.plan.start)); put('#wk-end', toLocal(pv.plan.end)); put('#wk-bn', pv.plan.botw.n); put('#wk-sn', pv.plan.sotw.n);
    draw($('#wk-what'), `<p>Boss: <b>${esc(pv.plan.botw.name || p.boss?.name || 'none yet')}</b>. Skill: <b>${esc(pv.plan.sotw.name || p.skill?.name || 'none yet')}</b>. Press Use above for another.</p>`);
    draw($('#wk-body'), pv.steps.map((s) => { const d = pv.done[s.id]; return `<p>${state(d?.ok ? 'ok' : d ? 'bad' : s.ready ? 'off' : 'warn', `${d?.ok ? 'Done: ' : ''}${s.label}`)}${!s.ready ? `. It needs ${esc(s.need)}, in ${act('btn3', 'data-tab-go="settings"', 'Settings')}` : ''}${d && !d.ok ? `<br>Last try: ${esc(d.err)}` : ''}</p>`; }).join(''));
    return pv;
  }
  $('#wk-card').addEventListener('change', paintWeek);
  $('#wk-go').addEventListener('click', async (e) => {
    const b = e.currentTarget, pv = await working(b, paintWeek); if (waits(b)) return; if (!pv?.ok) return toast('Pick a boss and a skill first.');
    const { start, end, botw, sotw } = pv.plan, second = !!pv.already, maybe = pv.maybe || [], arg = { ...weekArg(), boss: botw, skill: sotw, start, end, botwN: botw.n, sotwN: sotw.n }, left = ['botw', 'sotw'].filter((k) => !pv.done.post?.[k]), ping = left.some((k) => W.pings(pv.messages[k])), from = `${when(pv.plan.start)} to ${when(pv.plan.end)}`; if (!(pv.plan.end > pv.plan.start)) return toast('The end is before the start.');
    const yes = confirmSheet({ where: `Wise Old Man, Discord #pvm and #skilling, ${pv.steps.some((s) => s.id === 'events') ? 'Discord events, ' : ''}Notion`, title: `${second ? 'Make a second pair for this week' : 'Run next week'}${ping ? ' and ping @everyone' : ''}?`, button: second ? 'Make a second pair' : 'Go', safe: true,
      body: `${second ? `<p><b>${esc(pv.already)} Going on makes a second pair${ping ? ' and pings @everyone again' : ''}.</b></p>` : ''}${maybe.map((m) => askLost(m.at, m.say.replace(' Look first.', ''))).join('')}<p><b>${esc(from)}</b></p>${left.map((k) => `<p>In ${pv.plan[k].channel}, with the banner picture:</p>${message(pv.messages[k])}`).join('')}<ul>${pv.steps.map((s) => `<li>${pv.done[s.id]?.ok ? 'Done already: ' : ''}${esc(s.label)}</li>`).join('')}</ul>`,
      note: `${left.length ? 'The leaderboard link is filled in once the competition exists. ' : ''}Steps that already worked are skipped, so pressing Go again only tries what failed.` }), boxes = lostBox();
    if (!await yes) return; arg.second = second; arg.lost = lostSaid(boxes, lostPick); arg.links = lostSaid(boxes, (x) => x.querySelector('[data-link]')?.value);
    await working(b, async () => { const r = await call('week', { op: 'run', ...arg }); $('#wk-out').innerHTML = (r.steps || []).map((s) => `<p>${state(s.ok ? 'ok' : 'bad', s.msg)}${s.help ? `<br>${esc(s.help)}` : ''}</p>`).join('') || `<p>${esc(r.msg)}</p>`; await paintWeek(); readWeek(); }, 'Running…');
  });
  const readWeek = () => api.invoke('week').then((w) => { data.week = w; standings(); }, () => {});

  // ---------- write a post, see it, and confirm it ----------
  const TYPES = { announce: ['Announcement', 'qa-announce', 'announceWebhook', ['title', 'text']], event: ['Event', 'qa-event', 'eventsWebhook', ['title', 'when', 'where', 'text']], shout: ['Shoutout', 'qa-shout', 'achievementsWebhook', ['who', 'title', 'text']], give: ['Giveaway', 'qa-give', 'announceWebhook', ['title', 'prize', 'ends', 'how', 'text']], comp: ['Competition', 'qa-botw', null, []] };
  const ASK = { title: ['Title', 'What is it about?'], text: ['Message', 'Plain words work best. Discord markdown is fine.'], when: ['When', 'Such as Sat 7 PM Central'], where: ['Where', 'Such as Clan Corp world 444'], who: ['Who', 'Their name in the game or in Discord'], prize: ['Prize', 'Such as 10M of supplies'], ends: ['Ends', 'Such as Sunday 8 PM'], how: ['How to enter', 'React below to enter.'] };
  let kind = 'announce', chans = null, draft = {};
  function compose2() {
    const [, , home, fields] = TYPES[kind], comp = kind === 'comp';
    draw($('#cmp-types'), Object.entries(TYPES).map(([k, [name, ic]]) => `<button type="button" class="bu-tab" data-ctype="${k}" aria-current="${k === kind}"><img class="px" src="${T}${ic}.png" alt="">${name}</button>`).join(''));
    $('#cmp-see').hidden = comp;
    if (comp) return draw($('#cmp-form'), `<p>Boss and Skill of the Week go through Run next week: it makes the competitions on Wise Old Man, posts the announcements with the banners and does the rest of the week in one go.</p>${act('btn2', 'data-scrollto="wk-card"', 'Go to Run next week')}`);
    const list = (chans || []).filter((c) => c.hook === home || (kind !== 'shout' && ['announceWebhook', 'eventsWebhook'].includes(c.hook)));
    if (!list.some((c) => c.hook === draft.hook)) draft.hook = home;
    draw($('#cmp-form'), `${fields.map((f) => `<label class="cl-f">${ASK[f][0]}${f === 'text' ? `<textarea class="bu-field" id="cf-text" data-cf="text" rows="4" maxlength="3500" placeholder="${ASK.text[1]}">${esc(draft.text || '')}</textarea>` : `<input class="bu-field" id="cf-${f}" data-cf="${f}" maxlength="${{ title: 200, how: 200, who: 60 }[f] || 100}" value="${esc(draft[f] || '')}" placeholder="${ASK[f][1]}">`}</label>`).join('')}
      <div class="cl-row"><label>Channel <select class="bu-field" id="cf-hook" data-cf="hook">${list.map((c) => `<option value="${esc(c.hook)}" ${c.hook === draft.hook ? 'selected' : ''}>${esc(c.name)}${c.ready ? '' : ' (no webhook yet)'}</option>`).join('')}</select></label>${W.MAY_PING.includes(kind) ? `<label class="bu-check"><input type="checkbox" id="cf-everyone" data-cf="everyone" ${draft.everyone ? 'checked' : ''}><span>Ping @everyone</span></label>` : ''}${act('btn', 'id="cmp-post"', 'Post')}</div><p id="cmp-note" role="status"></p>`);
    preview();
  }
  const chan = () => (chans || []).find((c) => c.hook === draft.hook), empty = () => !String(draft.title || draft.text || '').trim();
  function preview() {
    const c = chan(); draw($('#cmp-prev'), message({}, `<small>Burrow Buddy, today in ${esc(c?.name || 'the channel')}</small>${empty() ? '<p>Start typing above.</p>' : message(W.post({ kind, ...draft })).replace(/^<div[^>]*>|<\/div>$/g, '')}`));
    const n = $('#cmp-note'); if (n) n.textContent = chans === null ? 'Reading the channels…' : !c ? 'The channels could not be read. Open this tab again.' : !c.ready ? `Add the ${c.name} webhook in Settings, Connections, to post.` : '';
  }
  function log(l) { draw($('#cmp-log'), l?.length ? l.map((p) => row(pic(`${T}${(TYPES[p.kind] || TYPES.announce)[1]}.png`), esc(p.title), `${esc(TYPES[p.kind]?.[0] || p.kind)} in ${esc(p.channel)}`, `<small>${ago(p.at)}</small>`)).join('') : '<p>Nothing yet. Posts you send from here show up in this list.</p>'); }
  async function load() { const v = await api.invoke('clanPost').catch(() => null); chans = v?.channels || []; if (v) log(v.posted); compose2(); }
  document.addEventListener('click', async (e) => {
    const ty = e.target.closest('[data-ctype]'); if (ty) { kind = ty.dataset.ctype; compose2(); return; }
    const b = e.target.closest('#cmp-post'); if (!b || waits(b)) return; const c = chan(), note = $('#cmp-note'), what = TYPES[kind][0].toLowerCase(), sent = { kind, ...draft }, out = W.post(sent), was = JSON.stringify(draft);
    if (!c?.ready) { preview(); return; } if (empty()) { note.textContent = 'Write something first.'; return $('#cmp-form [data-cf]').focus(); }
    if (!await confirmSheet({ where: `Discord, ${c.name}, through its webhook`, title: `Post this ${what} in ${c.name}${W.pings(out) ? ' and ping @everyone' : ''}?`, body: message(out), note: 'It goes out right away.', button: 'Post it', safe: true })) return;
    await working(b, async () => {
      const r = await call('clanPost', { op: 'post', ...sent }); if (r.ok) { log(r.posted); if (JSON.stringify(draft) === was) { draft = { hook: draft.hook }; for (const f of document.querySelectorAll('#cmp-form [data-cf]')) if (f.type === 'checkbox') f.checked = false; else if (f.id !== 'cf-hook') f.value = ''; compose2(); } }
      const n = $('#cmp-note'), words = r.ok ? r.msg : `Not posted. ${r.msg}`; if (n) n.textContent = words; if (!n?.offsetParent) toast(words);
    }, 'Posting…');
  });
  $('#cmp-form').addEventListener('input', (e) => { const f = e.target.closest('[data-cf]'); if (f) { draft[f.dataset.cf] = f.type === 'checkbox' ? f.checked : f.value; preview(); } });
  // Today's "Post to the clan" lands here
  window.openComposer = (k) => { kind = /^[bs]otw$/.test(k) ? 'comp' : TYPES[k] ? k : 'announce'; compose2(); setTimeout(() => $(kind === 'comp' ? '#wk-card' : '#cmp-card')?.scrollIntoView({ block: 'start' }), 80); };
  // A draft Claude wrote (draft_clan_post) lands here, once. It never goes out from here before Post is pressed and confirmed.
  function claude(d) {
    if (!d?.id) return; let seen = ''; try { seen = localStorage.getItem('clan.claudeDraft') || ''; } catch {}
    if (seen === d.id || Date.now() - (d.at || 0) > 24 * 3600e3) return; try { localStorage.setItem('clan.claudeDraft', d.id); } catch {}
    kind = TYPES[d.kind] && d.kind !== 'comp' ? d.kind : 'announce'; draft = { ...(d.draft || {}) }; for (const f of document.querySelectorAll('#cmp-form [data-cf]')) if (f.matches('input:not([type=checkbox]),textarea')) f.value = f.defaultValue;
    compose2(); showClanSub('events'); toast('Claude wrote a draft. Read it over; nothing posts until you press Post.');
  }

  // ---------- bingo ----------
  const BINGO = {
    pvm: [['bosses/barrows-brothers.png', 'Any Barrows item'], ['bosses/vorkath.png', 'Vorkath head'], ['bosses/hydra.png', 'Hydra leather'], ['bosses/zalcano.png', 'Crystal tool seed'], ['bosses/kree-arra.png', 'Armadyl piece'], ['bosses/nex.png', 'Nex KC with the clan'], ['bosses/hespori.png', 'Hespori bottomless bucket'], ['icons/raids.png', 'Any raid purple'], ['icons/fire-cape.gif', 'Fire cape'], ['icons/slayer-master.png', 'Slayer task: 200 kills'], ['icons/tbow.png', 'Twisted bow (lol)'], ['icons/raids.png', 'Royal Titans unique'], ['icons/slayer-master.png', 'Any boss pet'], ['icons/gm-ca.png', '5 combat achievements']],
    skill: [['bosses/tempoross.png', 'Tempoross unique'], ['bosses/herbiboar.png', 'Herbiboar 50 KC'], ['skills/thieving.png', 'Rogue outfit piece'], ['skills/agility.png', '100 marks of grace'], ['skills/woodcutting.png', 'Bird nest from a tree'], ['skills/mining.png', 'Golden nugget x100'], ['skills/runecraft.png', 'GotR pet or outfit'], ['skills/fishing.png', 'Angler piece'], ['skills/farming.png', 'Farmer\'s outfit piece'], ['skills/hunter.png', '50 birdhouse runs'], ['skills/sailing.png', 'Sailing level up'], ['skills/construction.png', 'Mahogany Homes plank sack'], ['skills/firemaking.png', 'Wintertodt pyro piece'], ['skills/cooking.png', 'Cook 1,000 of anything']],
    iron: [['icons/clog.png', 'New clog slot'], ['icons/diary.png', 'Finish a diary tier'], ['skills/herblore.png', 'Make 100 prayer pots'], ['skills/crafting.png', 'Make 500 molten glass'], ['icons/hiscores.png', 'Level up 3 skills'], ['skills/smithing.png', 'Smith a rune item'], ['skills/prayer.png', 'Unlock Rigour or Augury'], ['skills/magic.png', 'Alch 1,000 items'], ['icons/compass.png', 'Complete a quest'], ['skills/slayer.png', 'Finish 5 slayer tasks']],
    social: [['icons/pub.png', 'Clan photo at the pub'], ['icons/chat.png', 'Help a newbie'], ['icons/minigame.png', 'Win a minigame'], ['icons/event.png', 'Join a Burrow event'], ['icons/poll.png', 'Do a clue scroll'], ['fun/party.gif', 'Bankstand in W322'], ['icons/flag.png', 'Visit every city'], ['icons/member.png', 'Recruit a homie']]
  };
  function bingo() {
    const mix = $('#bingo-mix').value; let cells = mix === 'clog' ? window.Buddy?.bingoCells?.() : null; // real collection log items, with the ones your buddy has ticked
    if (mix === 'clog' && !cells) $('#bingo-out').textContent = 'The collection log could not be read, so this is a mix of everything.'; else $('#bingo-out').textContent = '';
    if (!cells) {
      const weights = { pvm: ['pvm', 'pvm', 'pvm', 'skill', 'social'], skill: ['skill', 'skill', 'skill', 'iron', 'social'], iron: ['iron', 'iron', 'skill', 'pvm', 'social'] }[mix] || ['pvm', 'skill', 'iron', 'social'], seen = new Set(); cells = [];
      for (const x of weights.flatMap((k) => BINGO[k].map((c) => [k, ...c])).sort(() => Math.random() - .5)) { if (seen.has(x[2])) continue; seen.add(x[2]); cells.push(x); if (cells.length === 24) break; }
      while (cells.length < 24) cells.push(['social', 'icons/clan-hub.png', 'Say GZ in clan chat']);
      cells.splice(12, 0, ['free', 'icons/clan-hub.png', 'FREE: Life is good here']);
    }
    data.bingo = cells; $('#bingo-date').textContent = new Date().toLocaleDateString([], { month: 'long', year: 'numeric' });
    $('#bingo').innerHTML = cells.map(([k, p, t]) => `<div class="cell ${k}">${pic(p)}<span>${esc(t)}</span></div>`).join('');
  }
  $('#bingo-new').addEventListener('click', bingo); $('#bingo-mix').addEventListener('change', bingo);
  $('#cl-bingo').addEventListener('click', (e) => { const box = $('#cl-bingo-box'); box.hidden = !box.hidden; e.currentTarget.setAttribute('aria-expanded', !box.hidden); if (!box.hidden && !data.bingo) bingo(); });
  $('#bingo-save').addEventListener('click', (e) => working(e.currentTarget, async () => {
    $('#bingo-card').scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 150)); const r = $('#bingo-card').getBoundingClientRect();
    const out = await call('bingo', { rect: { x: r.x, y: r.y, width: r.width, height: Math.min(r.height, window.innerHeight - r.y) } });
    $('#bingo-out').textContent = out.file ? `Saved to ${out.file} and copied. Paste it straight into Discord with Ctrl V.` : out.ok ? 'Copied. Paste it into Discord with Ctrl V.' : "Couldn't save it."; $('#cl-bingo-box').scrollIntoView({ block: 'nearest' });
  }, 'Saving…'));
  $('#bingo-text').addEventListener('click', (e) => { const rows = []; for (let i = 0; i < 25; i += 5) rows.push(data.bingo.slice(i, i + 5).map((c) => c[2]).join(' | ')); copy(e.currentTarget, `**Your Clan Bingo**\n${rows.map((r, i) => `${'BINGO'[i]}: ${r}`).join('\n')}`); });

  // ---------- an announcement for Discohook ----------
  const sunday = (weeks) => { const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7) + weeks * 7); return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }); };
  $('#d-start').value = sunday(0); $('#d-end').value = sunday(1);
  $('#d-go').addEventListener('click', (e) => working(e.currentTarget, async () => { const v = (id) => $(id).value, out = await api.invoke('draft', { kind: v('#d-kind'), n: v('#d-n') || '?', target: v('#d-target') || '{BOSS}', compId: v('#d-comp') || '{COMP_ID}', start: v('#d-start'), end: v('#d-end'), banner: v('#d-banner') }).catch(() => ''); $('#d-out').textContent = out || 'That did not work. Try again.'; }));
  $('#d-copy').addEventListener('click', (e) => { const t = $('#d-out').textContent; if (t) copy(e.currentTarget, t); else toast('Make it first.'); });
  $('#d-open').addEventListener('click', () => api.invoke('openUrl', 'https://discohook.app/'));

  // ---------- the mod log ----------
  async function openModLog(pre = {}) {
    const m = { type: 'Mod action', who: '', area: '', note: '', ...pre }, opt = (list, v) => list.map((x) => `<option value="${x}" ${x === v ? 'selected' : ''}>${x || 'None'}</option>`).join('');
    const take = (e) => { const f = e.target.dataset?.ml; if (f) m[f] = e.target.value; }; document.addEventListener('input', take); document.addEventListener('change', take);
    const ok = await confirmSheet({ where: 'Notion, Mod Log', title: 'Log it', button: 'Add to Notion', body: `${m.said ? `<p role="status">${esc(m.said)}</p>` : ''}<label class="sheet-field">Type<select class="bu-field" data-ml="type">${opt(['Mod action', 'Config change', 'To-do', 'Idea'], m.type)}</select></label><label class="sheet-field">Who it involved<input class="bu-field" data-ml="who" value="${esc(m.who)}" placeholder="A name, if there is one"></label><label class="sheet-field">Area<select class="bu-field" data-ml="area">${opt(['', 'Roles', 'Channels', 'Bots', 'Rules', 'Events', 'Onboarding', 'Other'], m.area)}</select></label><label class="sheet-field">Note<textarea class="bu-field" data-ml="note" rows="3" maxlength="1500" placeholder="What happened or what to do">${esc(m.note)}</textarea></label>` });
    document.removeEventListener('input', take); document.removeEventListener('change', take); if (!ok) return; delete m.said;
    if (!m.note.trim() && !m.who.trim()) return openModLog({ ...m, said: 'Nothing to log yet. Add a note.' });
    const r = await call('modlog', { ...m, area: m.area ? [m.area] : [] }); if (r.ok) toast('Logged in Notion.'); else openModLog({ ...m, said: `Not logged: ${r.msg}` }); // the words are still there
  }
  window.openModLog = openModLog;
  document.addEventListener('click', (e) => {
    if (e.target.closest('#ml-open')) return openModLog();
    const t = e.target.closest('[data-logthis]'); if (!t) return; const [k, ...rest] = t.dataset.logthis.split('|'); openModLog({ type: k === 'ticket' ? 'To-do' : 'Mod action', area: k === 'ticket' ? 'Other' : 'Rules', note: rest.join('|') });
  });

  // ---------- what arrives ----------
  const on = (k, fn) => { const was = R[k]; R[k] = (v) => { was?.(v); data[k] = v; fn(v); }; if (data[k]) fn(data[k]); };
  on('discord', () => { plate(); discord(); });
  on('wom', () => { plate(); standings(); members(); needs(); });
  on('clan', () => { extras(); if (isLeader()) paintWeek(); });
  on('hub', (v) => { hub = v; window.__hub = v; setTimeout(renderNeeds); G = compose(v); paint(); });
  on('clanDraft', claude);
  paint(); hero(); discord(); standings(); members(); needs(); extras(); compose2(); banners();
  forLeaders(() => { load(); readWeek(); paintWeek(); });
  api.invoke('config').then((r) => { window.__cfg = r.config; return api.invoke('clan', {}); }).then((v) => R.clan(v), () => {});
  if (typeof renderNeeds === 'function') renderNeeds();
})();
