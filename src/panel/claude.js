// 0.23.0 Settings > Claude (approved MCP mock-up v1, 2026-12-07, with both write tools): a master switch,
// setup for Claude Desktop and Claude Code, a switch per tool group, the two write tools (off until X turns them on),
// what is never shared, and the last 20 questions Claude asked.
(() => {
  const box = $('#mcp-card'); if (!box) return;
  const GROUPS = [['clan', 'Clan', 'Members, ranks and join dates. Drop records from Intake and the ones still waiting for you. BOTW, SOTW and events coming up.'],
    ['account', 'Your account', 'Levels, quests, diaries and goals. Your collection log and pets. Farm runs, birdhouses and other timers.'],
    ['burrow', 'The Burrow', 'Which apps are up, down or stuck. Jellyseerr requests and what is playing.']];
  const WRITE = [['accept_record', 'Accept a record', 'Marks an Intake record right, fixed or not a record. Asks you in a bubble first.'], ['draft_clan_post', 'Draft a clan post', 'Written into Clan › Events. Lands as a draft: you still press Post.']];
  const when = (t) => { const d = new Date(t); return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { weekday: 'short' }); };
  function paint(v) {
    if (!v || v.ok === false) return;
    const writes = Object.values(v.write || {}).some(Boolean);
    const words = [!v.enabled ? 'Off' : !v.running ? 'Not running' : v.inDesktop ? 'Connected' : 'Ready', !v.enabled ? '' : v.running ? 'ok' : 'bad'];
    const st = !v.enabled ? "Off. Claude can't ask Burrow Buddy anything." : v.running ? `On this PC only. ${v.inDesktop ? 'Ready in Claude Desktop' : 'Ready'}, ${writes ? 'and can make changes you allow' : 'read-only'}.` : 'Not running';
    const shown = box.querySelector('#mcp-json')?.hidden === false;
    repaint(box, `${setUI.opt('Answer questions from Claude', st, setUI.onoff('data-mcp="enabled"', v.enabled))}
      ${(v.asks || []).length ? `<div class="bu-rows">${v.asks.map(q => `<div class="bu-row"><span class="bu-state" data-s="warn"></span><div><b>${esc(q.title)}</b><small>${esc(q.message)}</small></div><div class="bu-acts"><button type="button" class="bu-btn3" data-mcpans="${esc(q.id)}|0">No</button><button type="button" class="bu-btn2" data-mcpans="${esc(q.id)}|1">Allow</button></div></div>`).join('')}</div>` : ''}
      <div class="thing" ${v.enabled ? '' : 'inert'}>
        <div class="bu-acts"><button type="button" class="bu-btn2" data-mcpop="desktop">${v.inDesktop ? 'Add again to Claude Desktop' : 'Add to Claude Desktop'}</button><button type="button" class="bu-btn3" data-mcptog="mcp-json" aria-expanded="${shown}">Show what it adds</button><button type="button" class="bu-btn3" data-mcpop="copyCode">Copy the Claude Code command</button></div>
        <pre id="mcp-json" ${shown ? '' : 'hidden'}>${esc(v.desktopJson)}\n\n${esc(v.codeCmd)}</pre>
        <p class="bu-quiet">Quit and reopen Claude Desktop after you add it. For Claude Code, run its command once in a terminal. Nothing opens to the internet, and Claude can only read what the switches below allow.</p>
        <h4>What Claude may read</h4>${GROUPS.map(([k, name, what]) => setUI.opt(name, what, setUI.onoff(`data-mcpg="${k}"`, v.groups[k]))).join('')}
        <h4>Changes <small>${writes ? '' : 'off until you turn one on'}</small></h4>${WRITE.map(([k, name, what]) => setUI.opt(name, what, setUI.onoff(`data-mcpw="${k}"`, v.write[k]))).join('')}
        <p class="bu-quiet">Never shared: keys and webhooks, Hub and home devices, addresses, phone pairing, settings.json.</p>
        <h4>Recent questions${v.log?.length ? '<span class="bu-end"><button type="button" class="bu-btn3" data-mcpop="clearLog">Clear</button></span>' : ''}</h4>
        ${v.log?.length ? `<div class="bu-rows">${v.log.map(l => `<div class="bu-row"><small>${esc(when(l.t))}</small><div><b>${esc(l.sum)}</b><small>${esc([l.name, l.arg].filter(Boolean).join(' '))}</small></div></div>`).join('')}</div>` : '<p class="bu-quiet">Nothing yet.</p>'}
      </div>`);
    foldStat('claude', ...words);
  }
  const old = R.mcp; R.mcp = (v) => { old?.(v); paint(v); };
  const load = () => api.invoke('mcp', {}).then(paint).catch(() => {});
  forLeaders(() => (data.mcp ? paint(data.mcp) : load()));
  box.addEventListener('change', (e) => {
    const t = e.target; let a = null;
    if (t.dataset.mcp === 'enabled') a = { enabled: t.checked };
    else if (t.dataset.mcpg) a = { groups: { [t.dataset.mcpg]: t.checked } };
    else if (t.dataset.mcpw) a = { write: { [t.dataset.mcpw]: t.checked } };
    if (a) api.invoke('mcp', { op: 'set', ...a }).then((r) => { if (!r || r.ok === false) throw new Error(); paint(r); }).catch(() => { t.checked = !t.checked; toast("That didn't save. Try again."); });
  });
  box.addEventListener('click', (e) => {
    const g = e.target.closest('[data-mcptog]'); if (g) { const p = document.getElementById(g.dataset.mcptog); if (p) g.setAttribute('aria-expanded', !(p.hidden = !p.hidden)); return; }
    const an = e.target.closest('[data-mcpans]'); if (an) { const [id, y] = an.dataset.mcpans.split('|'); api.invoke('mcp', { op: 'answer', id, yes: y === '1' }).then((r) => { if (r?.ok === false) toast('That question is gone. Claude has stopped waiting.'); }, () => toast("Your answer didn't go through. Try again.")); return; }
    const b = e.target.closest('[data-mcpop]'); if (!b) return;
    working(b, async () => {
      const op = b.dataset.mcpop, r = await api.invoke('mcp', { op }).catch(() => null); if (!r) return toast('That did not work. Try again.');
      if (op === 'desktop') toast(r?.msg || 'Done.'); else if (op === 'copyCode') toast('Copied. Paste it into a terminal.'); else paint(r);
    });
  });
})();
