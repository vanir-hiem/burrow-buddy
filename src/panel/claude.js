// 0.23.0 Settings > Claude (approved MCP mock-up v1, 2026-12-07, with both write tools): a master switch,
// setup for Claude Desktop and Claude Code, a switch per tool group, the two write tools (off until X turns them on),
// what is never shared, and the last 20 questions Claude asked.
(() => {
  const box = $('#mcp-card'); if (!box) return;
  const I = '../assets/clan/icons/';
  const GROUPS = [
    ['clan', 'Clan', 'clan-hub.png', [['clan_roster', 'Members, ranks and join dates', 'Wise Old Man'], ['clan_records', 'Drop records from Intake, by member, item, boss or date', 'Intake'],
      ['review_queue', 'Records still waiting for you', 'Intake'], ['clan_events', 'BOTW, SOTW and events coming up', 'Wise Old Man, Discord']]],
    ['account', 'Your account', 'ironman-helm.png', [['account_summary', 'Levels, quests, diaries, goals', 'Wise Old Man, WikiSync'], ['collection_log', 'Your collection log and pets', 'TempleOSRS'],
      ['timers', 'Farm runs, birdhouses and other timers', 'RuneLite']]],
    ['burrow', 'The Burrow', 'robot.png', [['server_health', 'Which apps are up, down or stuck', 'Burrow Buddy'], ['media_requests', 'Jellyseerr requests and what is playing', 'Jellyseerr, Jellyfin']]],
  ];
  const WRITE = [['accept_record', 'Mark an Intake record right, fixed or not a record', 'Asks you in a bubble first'], ['draft_clan_post', 'Write a clan post into Clan › Events', 'Lands as a draft; you still press Post']];
  const sw = (on, attr) => `<label class="sw"><input type="checkbox" ${on ? 'checked' : ''} ${attr}><i></i></label>`;
  const when = (t) => { const d = new Date(t); return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { weekday: 'short' }); };
  function paint(v) {
    if (!v || v.ok === false) return;
    const last = v.log?.[0], writes = Object.values(v.write || {}).some(Boolean);
    foldStat('claude', !v.enabled ? 'Off' : !v.running ? 'Not running' : v.inDesktop ? 'Connected' : 'Ready', !v.enabled ? '' : v.running ? 'ok' : 'bad');
    const st = !v.enabled ? "Off. Claude can't ask Burrow Buddy anything."
      : `<span class="mdot ${v.running ? '' : 'bad'}"></span><b class="${v.running ? 'ok' : 'bad'}">${v.running ? (v.inDesktop ? 'Ready in Claude Desktop' : 'Ready') : 'Not running'}</b>${last ? ` · last question ${esc(when(last.t))}` : ''} · ${writes ? 'can make changes you allow' : 'read-only'}`;
    box.innerHTML = `<div class="mch"><div style="flex:1"><div class="mst">${st}</div></div>${sw(v.enabled, 'data-mcp="enabled"')}</div>
      ${(v.asks || []).map(q => `<div class="mask"><div><b>${esc(q.title)}</b><span>${esc(q.message)}</span></div><button class="small" data-mcpans="${esc(q.id)}|1">Allow</button><button class="small ghost" data-mcpans="${esc(q.id)}|0">No</button></div>`).join('')}
      <p class="why" style="margin:10px 0 0">Burrow Buddy answers questions from Claude on this PC only. Nothing opens to the internet, and Claude can only read what the switches below allow.</p>
      <div class="${v.enabled ? '' : 'mdim'}">
      <div class="mhow">
        <div><b>Claude Desktop</b><small>${v.inDesktop ? 'Added. Quit and reopen Claude if you just did it.' : "Adds Burrow Buddy to Claude Desktop's settings. Quit and reopen Claude after."}</small>
          <button class="small${v.inDesktop ? ' ghost' : ''}" data-mcpop="desktop">${v.inDesktop ? 'Add again' : 'Add to Claude Desktop'}</button> <a class="lnk" data-mcptog="mcp-json">Show what it adds</a><pre id="mcp-json" hidden>${esc(v.desktopJson)}</pre></div>
        <div><b>Claude Code</b><small>Run this once in a terminal.</small><pre>${esc(v.codeCmd)}</pre><button class="small ghost" data-mcpop="copyCode">Copy</button></div>
      </div>
      ${GROUPS.map(([k, name, ico, tools]) => `<div class="mtg ${v.groups[k] ? '' : 'mdim2'}"><div class="mtgh"><img src="${I}${ico}" alt=""><b>${name}</b><small>${tools.length} tools</small><span style="flex:1"></span>${sw(v.groups[k], `data-mcpg="${k}"`)}</div>
        ${tools.map(([n, d, s]) => `<div class="mtl"><code>${n}</code><span>${d}</span><small>${s}</small></div>`).join('')}</div>`).join('')}
      <div class="mtg"><div class="mtgh"><img src="${I}poll.png" alt=""><b>Changes</b><small>off until you turn one on</small></div>
        ${WRITE.map(([n, d, s]) => `<div class="mtl w"><code>${n}</code><span>${d}</span><small>${s}</small>${sw(v.write[n], `data-mcpw="${n}"`)}</div>`).join('')}</div>
      <div class="mnever"><b>Never shared:</b> keys and webhooks, Hub and home devices, IP addresses, phone pairing, settings.json.</div>
      <div class="mtg"><div class="mtgh"><img src="${I}diary.png" alt=""><b>Recent questions</b><small>what Claude asked, newest first</small><span style="flex:1"></span>${v.log?.length ? '<a class="lnk" data-mcpop="clearLog">Clear</a>' : ''}</div>
        ${v.log?.length ? `<table class="mlog">${v.log.map(l => `<tr><td class="muted">${esc(when(l.t))}</td><td><code>${esc(l.name)}</code></td><td class="muted">${esc(l.arg || '')}</td><td>${esc(l.sum)}</td></tr>`).join('')}</table>` : '<p class="muted" style="font-size:12px;margin:4px 0 0 28px">Nothing yet.</p>'}</div>
      </div>`;
  }
  const old = R.mcp; R.mcp = (v) => { old?.(v); paint(v); };
  if (data.mcp) paint(data.mcp); else api.invoke('mcp', {}).then(paint).catch(() => {});
  box.addEventListener('change', (e) => {
    const t = e.target; let a = null;
    if (t.dataset.mcp === 'enabled') a = { enabled: t.checked };
    else if (t.dataset.mcpg) a = { groups: { [t.dataset.mcpg]: t.checked } };
    else if (t.dataset.mcpw) a = { write: { [t.dataset.mcpw]: t.checked } };
    if (a) api.invoke('mcp', { op: 'set', ...a }).then(paint);
  });
  box.addEventListener('click', async (e) => {
    const g = e.target.closest('[data-mcptog]'); if (g) { const p = document.getElementById(g.dataset.mcptog); if (p) p.hidden = !p.hidden; return; }
    const an = e.target.closest('[data-mcpans]'); if (an) { const [id, y] = an.dataset.mcpans.split('|'); api.invoke('mcp', { op: 'answer', id, yes: y === '1' }); return; }
    const b = e.target.closest('[data-mcpop]'); if (!b) return;
    const r = await api.invoke('mcp', { op: b.dataset.mcpop });
    if (b.dataset.mcpop === 'desktop') toast(r?.msg || 'Done.'); else if (b.dataset.mcpop === 'copyCode') toast('Copied. Paste it into a terminal.'); else paint(r);
  });
})();
