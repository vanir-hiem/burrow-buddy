// Every setting that saves by itself: change it in the cut-off copy, quit, start again on the same folder and compare.
// node tools/ui-check/settings.js, or as the last part of check.js. A fold, a switch or a box that is new is found by itself.
// Not covered, because nothing may be reached: the keys and passwords.
const fs = require('fs'), path = require('path');
const { start, until, wait } = require('./start'), REAL = ['accounts', 'mcp', 'clanlink'];
// boxes that wait for a button beside them, so there is nothing of theirs to compare; and two hidden ones that the Buddy page fills in
const WAITS = '#set-find,#acct-rsn,#acct-type,#ir-rsn,#ir-type,#cl-url,#cl-code,#cl-dc';

// runs in the page: { read() -> { key: value }, change(key) -> what it was changed to }
const PAGE = `(()=>{
  const root=document.querySelector('#tab-settings'),near='[data-i],[data-id],[data-acct],[data-fold]',CHOICES='[data-ln],#lk-colours,#skg,#sk-back';
  const data=(e)=>Object.entries(e.dataset).filter(([k])=>k!=='gf'&&k!=='v').map((x)=>x.join('=')).join();
  const place=(e)=>{const p=e.parentElement.closest(near);return p?[p.closest('[data-fold]')?.dataset.fold,p.dataset.fold?'':p.dataset.id||p.dataset.acct||p.dataset.i].filter((x)=>x!=null&&x!=='').join(' '):''};
  const all=()=>{const m=new Map();
    for(const g of root.querySelectorAll(CHOICES))m.set((place(g)+' '+(g.id||data(g))).trim(),g);
    for(const e of root.querySelectorAll('input:not([type=password],[type=file],[type=radio]),select,textarea'))if(!e.matches(${JSON.stringify(WAITS)})&&!e.closest(CHOICES))m.set((place(e)+' '+(e.id||data(e))).trim(),e);
    return m};
  const opts=(g)=>[...g.querySelectorAll('button[data-v],[data-c],[data-bu-glass],[data-skin-pick],input[type=radio]')],on=(b)=>b.type==='radio'?b.checked:b.matches('.on,.cur,[aria-pressed=true],[aria-current=true],[aria-checked=true]'),name=(b)=>b.dataset.v||b.dataset.c||b.dataset.buGlass||b.dataset.skinPick||b.value;
  const value=(e)=>e.matches(CHOICES)?name(opts(e).find(on)||{dataset:{},value:'none'}):e.type==='checkbox'?e.checked:e.value;
  const read=()=>Object.fromEntries([...all()].map(([k,e])=>[k,value(e)]));
  const change=(k)=>{const e=all().get(k);if(!e)return 'gone';
    if(e.matches(CHOICES)){opts(e).find((b)=>!on(b)&&!b.disabled).click();return}
    if(e.type==='checkbox'){e.click();return}
    if(e.tagName==='SELECT'){const o=[...e.options].find((o)=>!o.selected&&!o.disabled);if(!o)return 'one choice';e.value=o.value}
    else if(e.type==='number'||e.type==='range'){const n=+e.value,max=e.max===''?Infinity:+e.max;e.value=n+1>max?n-1:n+1}
    else e.value=e.type==='time'?'22:15':e.type==='color'?'#336699':/url|host/i.test(k)?'https://example.invalid':'Sample '+[...all().keys()].indexOf(k);
    e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));
    if(e.dataset.conncfg)e.closest('[data-conn]').querySelector('[data-connsave]').click()};
  return {read,change}})()`;

// invented: two accounts, so their rows are there to change
const SAMPLE = { owner: { rsn: 'Sample One', accountType: 'ironman' }, accounts: [{ id: 'a1', rsn: 'Sample One', type: 'ironman' }, { id: 'a2', rsn: 'Sample Two', type: 'regular' }], activeAccount: 'a1' };

// The names settings.json uses once every setting was changed. Existing installs hold these: a new name needs a step that carries the old one over.
const SAVED = 'accountAuto accounts[].id accounts[].rsn accounts[].type activeAccount autoHeal.afterMinutes autoHeal.cooldownMinutes autoHeal.enabled autoHeal.skip[] clan.shoutoutHour clanLink.discord clanLink.serve clanLink.url discord.generalChannel discord.guildId discord.homiesRoleName discord.logChannelName discord.quietDays discord.streamAlertsChannelName discord.ticketsChannelName discord.watchBots[] disk.warnGB disk.watch[] duckdnsHost friendTimeoutSec iron.choresReminderHour iron.crop iron.timerOn jellyfin.base jellyseerr.base links.browser links.colors links.osrs links.other links.persist links.quick[].name links.quick[].url links.reopen links.shift links.wiki mascot.every mascot.extras[] mascot.face mascot.kind mascot.look mascot.restAfter mascot.restEvery mascot.rest[] mascot.setup mascot.size mcp.enabled mcp.groups.account mcp.groups.burrow mcp.groups.clan mcp.write.accept_record mcp.write.draft_clan_post mode muted ntfy.afterMinutes ntfy.server owner.accountType owner.discordName owner.rsn paths.apps paths.backups paths.caddyfile paths.project paths.runelite paths.serverDoc paths.wishlist phone.address phone.enabled phone.port pollSeconds publicUrl qbittorrent.base qbittorrent.user quietHours.allowOutages quietHours.enabled quietHours.end quietHours.start radarr.base requestsUrl sonarr.base streamsBackup toasts twitch.login ui.banners ui.calm ui.font ui.glassBack ui.glassClear ui.glassFx ui.magnetic ui.skin ui.skinDark ui.skinFollow ui.skinLight ui.textSize ui.trayPopover ui.waveColor wear.glasses wear.hat wear.seasonal wellness.bedtimeHour wellness.breakMinutes wellness.projectApps[] wellness.waterMinutes wom.groupId';

// one real key
const press = async (p, k) => { const c = { '.': 190, '-': 189 }[k] || k.toUpperCase().charCodeAt(0), o = k === 'Tab' ? { key: k, code: k, windowsVirtualKeyCode: 9 } : { key: k, text: k, windowsVirtualKeyCode: c }; await p.send('Input.dispatchKeyEvent', { type: 'keyDown', ...o }); await p.send('Input.dispatchKeyEvent', { type: 'keyUp', ...o, text: undefined }); };
// A number typed with real keys: nothing is saved while it is half typed, not even by a redraw, and the whole of it is once the box is left:
// for another page, by the panel's close button, and by quitting.
async function typing(say) {
  const AT = '[data-cfg="wellness.breakMinutes"]', q = JSON.stringify(AT); let bad = 0, a = await start({ settings: SAMPLE }), p; const no = (t) => { bad++; say(`FAIL  ${t}`); }, saved = () => JSON.parse(a.files()[0]).wellness?.breakMinutes;
  const settle = async () => { p = await a.panel(); await p.js("showTab('settings')"); await p.until(`document.querySelector(${q})`); await wait(900); };
  const put = async (words) => { await p.js(`(()=>{const e=document.querySelector(${q});document.querySelector('[data-set='+e.closest('.setsec').id.slice(4)+']').click();e.closest('.bu-fold')?.querySelector('.bu-head[aria-expanded=false]')?.click()})()`); await wait(450); await p.js(`(e=>{e.focus();e.select()})(document.querySelector(${q}))`); for (const k of words) await press(p, k); };
  try {
    await settle();
    for (const [way, words] of [['another page', '71'], ['the close button', '82'], ['quitting', '93']]) {
      const was = saved(); await put(words[0]); await p.js('loadSettings()'); await wait(500); if (saved() !== was) no(`a redraw saved a number that was half typed`); await press(p, words[1]);
      if (way === 'another page') { await p.js("(b=>{b.focus();b.click()})(document.querySelector('aside nav [data-tab=home]'))"); await wait(500); await settle(); }
      if (way === 'the close button') { await a.do('close'); await until('the panel to close', async () => !(await a.find('panel/panel.html'))); await wait(300); if (saved() !== +words) no(`${way}: typed ${words}, on disk ${saved()}`); await a.do('open'); await settle(); }
      if (way === 'quitting') { await a.do('quit'); await until('the copy to quit', a.isOver, 15000); if (saved() !== +words) no(`${way}: typed ${words}, on disk ${saved()}`); a = await start({ dir: a.dir }); await settle(); }
      const seen = await p.js(`document.querySelector(${q}).value`); if (saved() !== +words || seen !== words) no(`${way}: typed ${words}, on disk ${saved()}, shown ${seen}`);
    }
  } finally { await a.clean(); }
  if (!bad) say('ok    a number typed is on disk after another page, the close button and quitting, and never half of it');
  return bad;
}
const names = (o, at = '') => (Array.isArray(o) ? o.flatMap((x) => names(x, `${at}[]`)) : o && typeof o === 'object' ? Object.entries(o).flatMap(([k, x]) => names(x, at ? `${at}.${k}` : k)) : [at]);

async function roundTrip(say = console.log) {
  const settle = async (p) => { await p.js("showTab('settings')"); await p.until("document.querySelector('[data-acct]')&&document.querySelector('[data-mcp]')"); await wait(1200); };
  const a = await start({ real: REAL, settings: SAMPLE }); let b, bad = 0;
  try {
    let p = await a.panel(); await settle(p);
    let was; for (;;) { was = a.files(); await wait(2000); if (a.files().join() === was.join()) break; } // what the app writes as it starts is not ours
    for (const t of await p.js("[...document.querySelectorAll('.setmenu [data-set]')].map(b=>b.dataset.set)")) await p.js(`document.querySelector('[data-set=${t}]').click();[1,2].forEach(()=>document.querySelectorAll('#set-${t} .bu-head').forEach(h=>h.click()));new Promise(r=>setTimeout(r,250))`);
    if (!(await p.js("document.querySelectorAll('.setmenu [data-set]').length"))) throw new Error('no tabs to open'); await wait(500); a.files().forEach((f, i) => { const bare = (x) => JSON.stringify({ ...JSON.parse(x), errs: 0 }); /* errs: the dated list of problems */ if (bare(f) !== bare(was[i])) { bad++; say(`FAIL  opening every tab and fold changed ${['settings.json', 'state.json'][i]}: ${Object.keys(JSON.parse(f)).filter((k) => JSON.stringify(JSON.parse(f)[k]) !== JSON.stringify(JSON.parse(was[i])[k]))}`); } });
    const before = await p.js(`${PAGE}.read()`), only = [], stuck = []; // looked at right after its own change: another setting may change it back
    for (const k of Object.keys(before)) { const no = await p.js(`${PAGE}.change(${JSON.stringify(k)})`); await wait(130); if (no === 'one choice') only.push(k); else if ((await p.js(`${PAGE}.read()`))[k] === before[k]) stuck.push(k); }
    await wait(1500);
    const after = await p.js(`${PAGE}.read()`), kept = new Set(names(JSON.parse(a.files()[0]))), gone = SAVED.split(' ').filter((k) => !kept.has(k));
    for (const k of gone) { bad++; say(`FAIL  no longer saved under this name: ${k}`); }
    await a.do('quit'); await until('the copy to quit', a.isOver, 20000);
    b = await start({ dir: a.dir, real: REAL }); p = await b.panel(); await settle(p);
    const again = await p.js(`${PAGE}.read()`), lost = [...new Set([...Object.keys(after), ...Object.keys(again)])].filter((k) => after[k] !== again[k]);
    for (const k of stuck) { bad++; say(`FAIL  did not change: ${k} (${before[k]})`); }
    for (const k of lost) { bad++; say(`FAIL  not the same after a restart: ${k} (${after[k]} became ${again[k]})`); }
    say(`${bad ? 'FAIL' : 'ok  '}  ${Object.keys(before).length - only.length - stuck.length} of ${Object.keys(before).length} settings changed, ${lost.length} different after a restart${only.length ? `; only one choice here: ${only.join(', ')}` : ''}`);
  } finally { b?.end(); await b?.gone; await a.clean(); }
  return { bad: bad + await typing(say) + await refused(say) };
}
// a save that fails: the switch goes back to what is saved, and it is said
async function refused(say) {
  const a = await start({ real: REAL, settings: SAMPLE }), no = []; let n = 0;
  try {
    const p = await a.panel(); await p.js("showTab('settings')"); await p.until("document.querySelector('[data-mcp]')&&document.querySelector('#cl-serve')"); await wait(900); for (const ch of ['saveConfig', 'mcp', 'clanLink']) await a.answer(ch, null);
    for (const [k, e] of [...['#ln-browser', '#ln-shift', '#ln-persist', '#ln-reopen', '#cl-serve', '[data-mcp=enabled]', '[data-mcpg=clan]', '[data-mcpw]'].map((s) => [s, `document.querySelector('${s}')`]), ['[data-ln=wiki]', "document.querySelector('[data-ln=wiki] [data-v=browser]')"]]) {
      const at = () => p.js(`(e=>e.type==='checkbox'?e.checked:e.getAttribute('aria-current'))(${e})`), was = await at(); n++;
      await p.js(`document.querySelectorAll('.bu-msg>span').forEach(t=>t.textContent='');${e}.click()`); await wait(250);
      if (await at() !== was) no.push(`${k} did not go back`); if (!/save/.test(await p.js("[...document.querySelectorAll('.bu-msg>span')].map(t=>t.textContent).join()"))) no.push(`${k} did not say so`);
    }
  } finally { await a.clean(); }
  say(no.length ? `FAIL  a save that fails: ${no.join('; ')}` : `ok    a save that fails: ${n} switches go back and say so`); return no.length;
}
module.exports = { roundTrip };
if (require.main === module) (process.argv[2] === 'refused' ? refused(console.log).then((bad) => ({ bad })) : roundTrip()).then((r) => process.exit(r.bad ? 1 : 0));
