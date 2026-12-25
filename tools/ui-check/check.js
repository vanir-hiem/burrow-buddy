// Looks for the old shapes (boxes, pills, cut-off words) in the real app: node tools/ui-check/check.js [look] [width] [looks only]
// It opens a cut-off copy (start.js) on a throwaway folder with no network, visits every page, tab and Settings fold, and prints what
// burrow-ui's checker finds. The copy watches nothing, so a page shows what it shows without data; then Today (today.js), Your account
// (account.js), Buddy (buddy.js), Clan (clan.js), Recap, the Browser's bar and the welcome steps (recap.js) and the phone page (phone.js) are
// filled with invented data, in several states. The Browser is a page of its own drawn on top: only its bar is checked. The side bar comes
// first, by itself. Last it changes every setting that saves by itself and starts the copy again (settings.js); any third word leaves that
// out. Exits 1 when there is anything, or when a tab was never opened. About three minutes.
const { page } = require('burrow-ui/check.js'), { start, wait } = require('./start'), { roundTrip } = require('./settings'), today = require('./today');
const look = process.argv[2] || 'burrow', width = +process.argv[3] || 1280, path = require('path');
// a tab's name is its own data, or its words: the page may draw it anew when it is pressed
const TABS = "[...document.querySelectorAll('main>.tab.on :is(.subnav,.setmenu,#sp-who,#ttabs,.pj-tabs,#iron-nav,#buddy-nav,#clan-nav,#burrow-nav)>:is(button,[role=tab])')].filter(b=>b.offsetParent)", NAME = "(b=>Object.entries(b.dataset).filter(([k])=>k!=='gf').join()||b.textContent.trim())", SHOWN = `[...document.querySelectorAll('main>.tab.on [role=tab]')].filter(b=>b.offsetParent).map(${NAME})`;
const FOLDS = "[...document.querySelectorAll('main>.tab.on .bu-head')].filter(b=>b.offsetParent)";
const SHUT = "document.querySelector('dialog[open]').close()";
const FLOATS = [['Search', "document.querySelector('#nav-search').click()", SHUT], ['Search, nothing found', "document.querySelector('#nav-search').click();document.querySelector('#pal-q').value='zzzz';document.querySelector('#pal-q').dispatchEvent(new Event('input'))", SHUT], ['Activity', 'openDrawer()', SHUT],
  ['A question', "void sure('Remove Sample? It is only a sample.','Remove')", SHUT], ['A question with a field', "void confirmSheet({where:'Sample',title:'Say something?',body:'<p>Sample words.</p>',note:'Only a sample.',field:{label:'Words'}})", SHUT],
  ['A menu', "floatMenu([['Sample',()=>{}],null,['Another sample',()=>{},'A line under it']],200,200)", 'closeMore()'], ['The side bar\'s menu', "document.querySelector('aside nav [data-tab=home]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:60,clientY:200}))", 'document.body.click()'], ['A message', "toast('Saved.')", '0']];
// words of one panel that lie over each other
const OVER = `()=>[...document.querySelectorAll('.mod')].flatMap(m=>{const w=[],t=document.createTreeWalker(m,4);while(t.nextNode()){const n=t.currentNode;if(!n.data.trim()||!n.parentElement.checkVisibility())continue;const g=document.createRange();g.selectNodeContents(n);let r=[...g.getClientRects()].filter(x=>x.width>2);for(let e=n.parentElement;e&&e!==m;e=e.parentElement)if(getComputedStyle(e).overflowX!=='visible'){const c=e.getBoundingClientRect();r=r.map(x=>({left:Math.max(x.left,c.left),right:Math.min(x.right,c.right),top:Math.max(x.top,c.top),bottom:Math.min(x.bottom,c.bottom)})).filter(x=>x.right-x.left>2&&x.bottom-x.top>2)}for(const x of r)w.push([n.data.trim().slice(0,30),x,n])}return w.flatMap(([a,x,n],i)=>w.slice(i+1).filter(([,y,o])=>o!==n&&Math.min(x.right,y.right)-Math.max(x.left,y.left)>3&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>5).map(([c])=>'words over words in '+m.dataset.id+': "'+a+'" and "'+c+'"'))})`;

(async () => {
  const a = await start({ skin: look, state: { moments: [{ id: 'm1', kind: 'pet', at: Date.now() - 9 * 864e5, file: path.join(__dirname, '../../src/assets/fe/beaver.png') }] } }), seen = new Set(), tabs = new Set(), shown = new Set(); let bad = 0;
  try {
    const p = await a.panel(); await p.send('Emulation.setDeviceMetricsOverride', { width, height: 820, deviceScaleFactor: 1, mobile: false });
    await p.until(`document.documentElement.dataset.buSkin==='${look}'&&!document.documentElement.classList.contains('booting')`);
    const report = async (where) => { await wait(350); const found = (await p.js(`(${page})()`)).filter((f) => !seen.has(f) && !f.startsWith('box: div.tg-cover')); found.forEach((f) => seen.add(f)); bad += found.length; console.log(`${found.length ? 'FAIL' : 'ok  '}  ${where}${found.map((f) => '\n        ' + f).join('')}`); };
    await p.js("document.querySelector('main').style.display='none'"); await report('Side bar'); await p.js("document.querySelector('aside [data-u=edit]').click()"); await report('Side bar, editing'); await p.js("document.querySelector('aside [data-u=done]').click();document.querySelector('main').style.display=''");
    for (const id of await p.js("[...document.querySelectorAll('aside nav [data-tab]')].map(b=>b.dataset.tab)")) {
      await p.js(`showTab('${id}')`); await report(id); (await p.js(SHOWN)).forEach((t) => shown.add(`${id} ${t}`));
      // the last one not seen yet: tabs inside a tab come after it, and are gone when another one opens
      const next = () => p.js(`(l=>l.length&&(b=>{const r=[${NAME}(b),b.textContent.trim()];b.click();return r})(l.at(-1)))(${TABS}.filter(b=>!${JSON.stringify([...tabs])}.includes('${id} '+${NAME}(b))))`);
      for (let tab; (tab = await next());) {
        const name = tab[1]; tabs.add(`${id} ${tab[0]}`); await report(`${id}, ${name}`); (await p.js(SHOWN)).forEach((t) => shown.add(`${id} ${t}`));
        if (id === 'settings') await p.js(`R.mcp({ok:true,enabled:true,running:true,inDesktop:false,groups:{account:true,clan:true,burrow:false},write:{accept_record:true},desktopJson:'{"sample":true}',codeCmd:'sample command',asks:[{id:'x',title:'Accept a record',message:'A sample question'}],log:[{t:Date.now(),sum:'Read the levels',name:'account_summary',arg:''}]})`); // Claude's part is off in the copy, so its card is given its words
        for (let f = 0; id === 'settings' && f < await p.js(FOLDS + '.length'); f++) if (await p.js(`(h=>h?.getAttribute('aria-expanded')==='false'&&(h.click(),true))(${FOLDS}[${f}])`)) await report(`${id}, ${name}, ${await p.js(`${FOLDS}[${f}].innerText.split('\\n')[0]`)}`);
      }
    }
    // Today being arranged, in both layouts that can be, and with Add a panel open. The dashed edge you take a panel by (tg-cover) is no box: it is only there now
    await p.js("showTab('home')"); for (const w of new Set([width, 1920, 1300])) { await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: 820, deviceScaleFactor: 1, mobile: false }); await wait(300); if (!await p.js("document.querySelector('#arrange').click(),document.querySelector('#mods').hasAttribute('data-arr')")) { if (w >= 1100) { bad++; console.log(`FAIL  no arranging at ${w}`); } continue; }
      await report(`Today, arranging, ${w} wide`); await p.js("document.querySelector('#tg-bar [data-tg=add]').click()"); await report(`Today, Add a panel, ${w} wide`); await p.js(SHUT); await p.js("document.querySelector('#tg-bar [data-tg=done]').click()"); }
    await p.send('Emulation.setDeviceMetricsOverride', { width, height: 820, deviceScaleFactor: 1, mobile: false });
    // Today with everything in it, and with less: each at the width that was asked for and in both layouts
    const STATES = [['twelve things waiting, two put off', { waiting: 12, asleep: 2 }], ['one thing waiting', { waiting: 1 }], ['nothing waiting, a quiet day', { quiet: true }], ['signed out of Discord, no account', { signedOut: true, noAccount: true }]];
    await p.js(`for(const id of ['discord',...${JSON.stringify(today.PINS.map((x) => x.id))}])TodayGrid.show(id)`);
    for (const [name, what] of STATES) for (const w of new Set([width, 1920, 1300, 900])) {
      await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: 1000, deviceScaleFactor: 1, mobile: false }); await today.fill(p, what); const say = (more) => report(`Today, ${name}, ${w} wide${more}`);
      if (what.asleep) await p.js("document.querySelector('#snoozed').getAttribute('aria-expanded')==='false'&&document.querySelector('#snoozed').click()");
      await say(''); await p.js("document.querySelector('[data-spw=bd]').click();document.querySelector('[data-tt=tasks]').click()"); await say(', Buddy and tasks');
      await p.js("document.querySelector('[data-tt=chores]').click();document.querySelector('[data-tmsg]')?.click()"); await say(', chores and a message'); await p.js("document.querySelector('#tt-edit').click()"); await say(', chores being edited');
      await p.js("document.querySelector('[data-tt=timers]').click();document.querySelector('#tt-edit').click();document.querySelector('[data-addtimer]').click()"); await say(', timers being edited');
      await p.js("document.querySelector('#tt-edit').click();document.querySelector('dialog[open] [data-sh=\"1\"]').click();document.querySelector('[data-spw=ig]').click();document.querySelector('[data-tmsg][aria-expanded=true]')?.click()");
      const edit = () => p.js("(b=>!b.hidden&&(b.click(),true))(document.querySelector('#sp-edit'))"); if (await edit()) { for (const t of ['floor', 'sky', 'decor', 'pets']) { await p.js(`document.querySelector('.sp-ed [data-tab=${t}]').click()`); await say(`, Edit Space, ${t}`); } await edit(); }
      // the Space shows whole, without scrolling, in its usual place
      const [seen, all] = await p.js("(m=>[m.clientHeight,m.scrollHeight])(document.querySelector('.mod[data-id=space]'))"); if (w >= 1300 && all > seen + 1) { bad++; console.log(`FAIL  the Space panel scrolls at ${w}: ${all} in ${seen}`); }
    }
    await p.send('Emulation.setDeviceMetricsOverride', { width, height: 820, deviceScaleFactor: 1, mobile: false });
    // what floats over any page
    for (const [name, open, shut] of FLOATS) { await p.js(open); await wait(350); if (!await p.js("!!document.querySelector('dialog[open],.bu-menu,.bu-msg[data-open]')")) { bad++; console.log(`FAIL  did not open: ${name}`); } await report(name); await p.js(shut); }
    for (const t of shown) if (!tabs.has(t)) { bad++; console.log(`FAIL  never opened: ${t}`); }
  } finally { await a.clean(); }
  // every panel at its smallest: words may be cut there, never lie over each other
  const ids = ['discord', 'timers', 'buddy', ...today.PINS.map((x) => x.id)], list = [{ id: 'space', at: [0, 0, 9, 7] }, ...ids.map((id, i) => ({ id, at: [(i % 6) * 4, 7 + 4 * Math.floor(i / 6), (i % 6) * 4 + 4, 11 + 4 * Math.floor(i / 6)] }))];
  const b = await start({ skin: look, state: { 'today.grid': { wide: list, medium: list, away: {}, told: [] } } });
  try {
    const p = await b.panel(); await p.until("!document.documentElement.classList.contains('booting')");
    for (const w of [1920, 1300]) {
      await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: 1000, deviceScaleFactor: 1, mobile: false }); await today.fill(p, { waiting: 1 }); await wait(500);
      const n = await p.js("document.querySelectorAll('.mod').length"); if (n < ids.length + 1) { bad++; console.log(`FAIL  only ${n} panels at their smallest`); }
      for (const side of ['ig', 'bd']) { await p.js(`document.querySelector('[data-spw=${side}]').click()`); await wait(350); const found = [...(await p.js(`(${page})()`)), ...(await p.js(`(${OVER})()`))].filter((f) => !seen.has(f)); found.forEach((f) => seen.add(f)); bad += found.length; console.log(`${found.length ? 'FAIL' : 'ok  '}  Today, every panel at its smallest, ${w} wide, ${side}${found.map((f) => '\n        ' + f).join('')}`); }
    }
  } finally { await b.clean(); }
  // the pages with invented data in them, each in its states and widths
  const tell = (what) => async (name, p, w) => { const found = (await p.js(`(${page})()`)).filter((f) => !seen.has(f)); found.forEach((f) => seen.add(f)); bad += found.length; console.log(`${found.length ? 'FAIL' : 'ok  '}  ${what}, ${name}${w ? `, ${w} wide` : ''}${found.map((f) => '\n        ' + f).join('')}`); };
  for (const [file, what] of [['account', 'Your account'], ['buddy', 'Buddy'], ['clan', 'Clan'], ['recap', 'Own pages'], ['phone', 'Phone']]) await require('./' + file).states(look, tell(what), [1920, 1280, 1000]);
  console.log(bad ? `${bad} found` : 'Nothing found');
  if (!process.argv[4]) bad += (await roundTrip()).bad;
  process.exit(bad ? 1 : 0);
})();
