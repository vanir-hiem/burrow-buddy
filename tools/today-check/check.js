// Arranges Today with a real mouse and real keys in a cut-off copy of the app (ui-check/start.js: no network, a throwaway folder):
// node tools/today-check/check.js [look]. Every width in turn, a change of width in the middle, and a restart. Then come Your account (account.js), Buddy (buddy.js) and Clan (clan.js). About two minutes.
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), { start, until, wait } = require('../ui-check/start'), T = require('../../src/core/todaygrid');
const skin = process.argv[2] || 'burrow';
// what 0.33 would have left behind (invented): Discord hidden, three things pinned, one of them wide
const OLD = [{ id: 'timers', w: 2, hidden: false }, { id: 'p:sk:slayer', w: 1, hidden: false }, { id: 'discord', w: 1, hidden: true }, { id: 'p:raids', w: 2, hidden: false }, { id: 'char', w: 1, hidden: true }];
let bad = 0, page = null;
const check = async (name, fn) => { try { await fn(); console.log(`ok    ${name}`); } catch (e) { bad++; console.log(`FAIL  ${name}\n      ${e.message.split('\n').slice(0, 14).join('\n      ')}\n      The bar says: ${await page?.js("document.querySelector('#tg-say').textContent").catch(() => 'nothing, the page is gone')}`); } };

async function hands(a) {
  const p = page = await a.panel(); await p.until("!document.documentElement.classList.contains('booting')&&document.querySelector('#mods').dataset.mode");
  const mouse = (type, x, y) => p.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !h.down ? 'none' : 'left', buttons: type === 'mouseReleased' || (type === 'mouseMoved' && !h.down) ? 0 : 1, clickCount: 1 });
  const h = {
    p, down: false, js: p.js,
    size: async (w, hgt = 1400) => { await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: hgt, deviceScaleFactor: 1, mobile: false }); await wait(250); },
    press: async (x, y) => { await mouse('mouseMoved', x, y); h.down = true; await mouse('mousePressed', x, y); }, to: async (x, y, from, n = 8) => { for (let i = 1; i <= n; i++) await mouse('mouseMoved', from[0] + (x - from[0]) * i / n, from[1] + (y - from[1]) * i / n); }, let: async (x, y) => { h.down = false; await mouse('mouseReleased', x, y); await wait(60); },
    drag: async (x, y, x2, y2) => { await h.press(x, y); await h.to(x2, y2, [x, y]); await h.let(x2, y2); }, click: async (sel) => { const [x, y] = await p.js(`(r=>[r.x+r.width/2,r.y+r.height/2])(document.querySelector('${sel}').getBoundingClientRect())`); await h.press(x, y); await h.let(x, y); await wait(60); },
    key: async (key, modifiers = 0) => { const code = { z: 90, Delete: 46, Escape: 27, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Tab: 9 }[key]; for (const type of ['rawKeyDown', 'keyUp']) await p.send('Input.dispatchKeyEvent', { type, key, code: key.length === 1 ? 'Key' + key.toUpperCase() : key, windowsVirtualKeyCode: code, modifiers }); await wait(40); }, // 2: Ctrl, 8: Shift
    kind: () => p.js("document.querySelector('#mods').dataset.mode"), said: () => p.js("document.querySelector('#tg-say').textContent"), at: () => p.js("document.activeElement.dataset.id||document.activeElement.id||document.activeElement.dataset.tg"),
    // where the panels are to the eye, as grid places: this is what is checked, and that what was saved says the same
    lay: async () => {
      const seen = await p.js(`(()=>{const b=document.querySelector('#mods'),o=b.getBoundingClientRect(),w=b.clientWidth/24;return Object.fromEntries([...b.querySelectorAll(':scope>.mod')].filter(m=>m.offsetWidth).map(m=>{const r=m.getBoundingClientRect();return[m.dataset.id,[(r.left-o.left)/w,(r.top-o.top)/30,(r.right-o.left)/w,(r.bottom-o.top)/30].map(n=>Math.round(n*100)/100)]}))})()`);
      const kind = await h.kind(), L = T.grid(kind, 'owner');
      if (await p.js("!!document.querySelector('#mods').style.gridTemplateRows")) { // the usual layout, not being arranged: its rows are as high as what is in them, so nothing scrolls and the last two start and end together
        const want = T.usual(kind, 'owner'), cols = (l) => Object.fromEntries(Object.entries(l).map(([id, r]) => [id, [r[0], r[2]]])), { space, timers, buddy } = seen; assert.deepEqual(cols(seen), cols(want)); assert.ok(space[3] === timers[1] && timers[1] === buddy[1] && timers[3] === buddy[3], JSON.stringify(seen));
        assert.deepEqual(await p.js("[...document.querySelectorAll('#mods>.mod')].filter(m=>m.offsetWidth&&m.scrollHeight>m.clientHeight+1).map(m=>m.dataset.id)"), []); const { grid } = await p.js("api.invoke('todayGrid')"); if (grid?.[kind]) assert.ok(T.same(T.open(grid, 'owner')[kind].lay, want), 'saved is what is shown'); return want;
      }
      assert.ok(L.ok(seen), 'nothing lies over anything: ' + JSON.stringify(seen));
      const { grid } = await p.js("api.invoke('todayGrid')"); if (grid?.[kind]) assert.ok(T.same(T.open(grid, 'owner')[kind].lay, seen), 'saved is what is shown'); return seen;
    },
    cell: (id, x = 0.5, y = 0.5) => p.js(`(r=>[r.x+r.width*${x},r.y+r.height*${y}])(document.querySelector('.tg-cover[data-id="${id}"]').getBoundingClientRect())`),
    unit: () => p.js("document.querySelector('#mods').clientWidth/24"), focus: (id) => p.js(`document.querySelector('.tg-cover[data-id="${id}"]').focus()`),
    usual: async () => { await p.js("document.querySelector('#tg-bar [data-tg=usual]').click()"); await wait(60); await p.js("document.querySelector('main').scrollTop=0"); },
  };
  return h;
}

(async () => {
  let a = await start({ skin, state: { 'today.layout': OLD } }); const file = path.join(a.data, 'state.json'), disk = () => JSON.parse(fs.readFileSync(file));
  try {
    let h = await hands(a), last; const errors = [];
    await h.size(1920);
    await check('an old list comes over: hidden stays hidden, pinned stays on, and the old list is untouched', async () => {
      const l = await h.lay(); assert.deepEqual(Object.keys(l).sort(), ['p:raids', 'p:sk:slayer', 'space', 'timers']); assert.deepEqual(l.timers, [0, 13, 24, 31], 'his hidden panel leaves no gap');
      await until('the disk', () => disk()['today.grid']); assert.deepEqual(disk()['today.layout'], OLD);
    });
    await check('after a start the panels are in the page as you read them, for the Tab key', async () => assert.deepEqual(await h.js("[...document.querySelectorAll('.mod')].filter(m=>m.offsetWidth).map(m=>m.dataset.id)"), T.order(await h.lay())));
    for (const [width, mode] of [[1920, 'wide'], [1300, 'medium']]) {
      await h.size(width); const say = (t) => `${width}: ${t}`, usual = T.usual(mode, 'owner'), W = await h.unit(), [A, B] = ['timers', 'buddy'];
      await h.click('#arrange'); await h.usual();
      await check(say('usual layout'), async () => { assert.equal(await h.kind(), mode); assert.deepEqual(await h.lay(), usual); assert.equal(await h.js("document.querySelector('[data-tg=usual]').getAttribute('aria-disabled')"), 'true'); });
      // things that must survive every move: the elements themselves, and a scroll
      await h.js("(()=>{for(const m of document.querySelectorAll('.mod'))m._same=1;const d=document.querySelector('[data-id=timers].mod');if(!d.querySelector('.fill'))d.querySelector('section').insertAdjacentHTML('beforeend','<div class=\"fill\" style=\"height:1500px\"></div>');d.scrollTop=70})()");
      await check(say('drag to a free place'), async () => { const [x, y] = await h.cell(A, 0.5, 0.3); await h.drag(x, y, x + W * 6, y + 30 * 19); assert.deepEqual((await h.lay())[A], [6, 32, 18, 50]); assert.match(await h.said(), /Timers.*: column 7, row 33/); assert.equal(await h.at(), A); });
      await h.usual();
      await check(say('drop on a full place of the same size: they swap'), async () => { const [x, y] = await h.cell(A, 0.5, 0.3), [x2, y2] = await h.cell(B, 0.5, 0.35); await h.drag(x, y, x2, y2); const l = await h.lay(); assert.deepEqual([l[A], l[B]], [usual[B], usual[A]]); });
      await h.key('z', 2);
      await check(say('Ctrl+Z puts them back'), async () => assert.deepEqual(await h.lay(), usual));
      await check(say('drop on a full place of another size: the others make room, or it goes back, and it says so'), async () => {
        const [x, y] = await h.cell(A, 0.5, 0.5); await h.press(x, y); await h.to(x + 40, y - 30 * 13, [x, y]); const words = await h.said(), no = await h.js("document.querySelector('.tg-ghost').classList.contains('no')"); await h.let(x + 40, y - 30 * 13); const l = await h.lay();
assert.equal(no, false, words); assert.deepEqual(l, { timers: [1, 0, 13, 18], space: [0, 18, 24, 31], buddy: [12, 31, 24, 49] });
      });
      await h.usual(); await check(say('room to pull into: one panel off, and the other dragged free'), async () => { await h.click('.tg-cover[data-id=buddy] button'); await h.focus(A); for (let i = 0; i < 12; i++) await h.key('ArrowLeft', 8); const [x, y] = await h.cell(A, 0.5, 0.3); await h.drag(x, y, x + W * 6, y + 30 * 7); assert.deepEqual((await h.lay())[A], [6, 20, 18, 38]); });
      for (const [ed, x, y] of [['l', 0, .5], ['r', 1, .5], ['t', .5, 0], ['b', .5, 1], ['tl', 0, 0], ['tr', 1, 0], ['bl', 0, 1], ['br', 1, 1]]) await check(say(`resize from ${ed}`), async () => {
        const was = (await h.lay()).timers, [cx, cy] = await h.cell(A, x, y), dx = ed.includes('l') ? -2 : ed.includes('r') ? -2 : 0, dy = ed.includes('t') ? 3 : ed.includes('b') ? 3 : 0;
        const px = cx + (x === 1 ? -2 : x ? 0 : 2), py = cy + (y === 1 ? -2 : y ? 0 : 2); assert.equal(await h.js(`document.elementFromPoint(${px},${py}).dataset.ed`), ed, 'the handle is under the pointer');
        await h.drag(px, py, px + dx * W, py + dy * 30); const now = (await h.lay()).timers, want = [...was]; if (ed.includes('l')) want[0] += dx; if (ed.includes('r')) want[2] += dx; if (ed.includes('t')) want[1] += dy; if (ed.includes('b')) want[3] += dy; assert.deepEqual(now, want);
        await h.key('z', 2); assert.deepEqual((await h.lay()).timers, was, 'and back');
      });
      await h.usual();
      for (const [how, lose] of [['Esc', () => h.key('Escape')], ['the window losing the focus', () => h.js("void window.dispatchEvent(new Event('blur'))")]]) await check(say(`a drag lost to ${how} puts the panel back`), async () => {
        const [x, y] = await h.cell(A, 0.5, 0.3); await h.press(x, y); await h.to(x + W * 7, y + 60, [x, y]); await lose(); assert.deepEqual(await h.lay(), usual); assert.equal(await h.js("!!document.querySelector('.tg-lift,.held')"), false); await h.let(x + W * 7, y + 60); assert.deepEqual(await h.lay(), usual); assert.equal(await h.js("document.querySelector('#mods').hasAttribute('data-arr')"), true, 'still arranging');
      });
      await check(say('data that comes in during a drag moves nothing'), async () => { const [x, y] = await h.cell(A, 0.5, 0.3); await h.press(x, y); await h.to(x + W * 6, y + 30 * 19, [x, y]); const where = () => h.js("document.querySelector('.mod[data-id=timers]').style.transform"); const t = await where(); await h.js("for(const t of ['iron','wom','account'])R[t]?.(data[t]||{})"); assert.equal(await where(), t); assert.ok(t); await h.let(x + W * 6, y + 30 * 19); assert.equal((await h.lay())[A][1], 32); });
      await h.usual();
      await check(say('keys: move, resize, take off, undo step by step, and the focus stays'), async () => {
        await h.focus(A); await h.key('ArrowDown'); assert.ok((await h.lay())[A][1] > 13); assert.equal(await h.at(), A); assert.match(await h.said(), /Timers.*: column/); await h.key('ArrowLeft'); assert.match(await h.said(), /can't go further/);
        await h.key('ArrowUp', 8); await h.key('ArrowLeft', 8); const l = await h.lay(); assert.equal(l[A][3] - l[A][1], 17); assert.equal(l[A][2], usual[A][2] - 1); assert.equal(await h.at(), A);
        await h.key('Delete'); assert.ok(!(await h.lay())[A]); assert.match(await h.said(), /off Today/); assert.ok(await h.js("document.activeElement.matches('.tg-cover')"), 'the focus is on another panel');
        for (let i = 0; i < 4; i++) await h.key('z', 2); assert.deepEqual(await h.lay(), usual);
      });
      await check(say('held at the bottom of the window, the page scrolls along'), async () => { await h.size(width, 620); const [x, y] = await h.cell('space', 0.3, 0.4); await h.press(x, y); await h.to(x, 610, [x, y]); await wait(900); assert.ok(await h.js("document.querySelector('main').scrollTop") > 100); await h.key('Escape'); await h.let(x, 610); await h.size(width); assert.deepEqual(await h.lay(), usual); });
      await check(say('the wheel during a drag: the panel stays under the pointer'), async () => {
        await h.size(width, 620); await h.js("document.querySelector('main').scrollTop=0"); const [x, y] = await h.cell(A, 0.5, 0.1), off = () => h.js("(r=>r.top)(document.querySelector('.mod[data-id=timers]').getBoundingClientRect())"); await h.press(x, y); await h.to(x, 300, [x, y]); const was = await off(), top = await h.js("document.querySelector('main').scrollTop");
        await h.p.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y: 300, deltaX: 0, deltaY: 200, buttons: 1 }); await wait(500); assert.ok(await h.js("document.querySelector('main').scrollTop") > top + 50, 'it scrolled'); assert.ok(Math.abs(await off() - was) < 2, `${was} ${await off()}`);
        await h.key('Escape'); await h.let(x, 300); await h.size(width); await h.js("document.querySelector('main').scrollTop=0"); assert.deepEqual(await h.lay(), usual);
      });
      await check(say('a longer sentence in the bar moves no panel'), async () => assert.ok(await h.js("(()=>{const s=document.querySelector('#tg-say'),t=()=>document.querySelector('#mods').getBoundingClientRect().top,was=s.textContent;s.textContent='Short.';const a=t();s.textContent='Timers, tasks and chores: column 13, row 14, 12 wide, 18 high. The others moved.';const b=t();s.textContent=was;return a===b})()")));
      await check(say('nothing in a panel was made anew: same elements and scroll'), async () => assert.deepEqual(await h.js("[[...document.querySelectorAll('.mod')].every(m=>m._same),document.querySelector('[data-id=timers].mod').scrollTop]"), [true, 70]));
      await h.key('Escape'); await check(say('Esc leaves, and the focus is on Arrange'), async () => { assert.equal(await h.js("document.querySelector('#mods').hasAttribute('data-arr')"), false); assert.equal(await h.at(), 'arrange'); assert.equal(await h.js("[...document.querySelectorAll('.mod')].some(m=>m.inert)"), false); });
    }
    await h.size(1920);
    await check('Add a panel: found by typing, put on, said, and on at every width', async () => {
      await h.click('#arrange'); await h.click('#tg-bar [data-tg=add]'); await h.p.type('zulrah'); assert.match(await h.js("document.querySelector('.tg-list').textContent"), /Nothing matches/); await h.js("document.querySelector('#pp-q').value=''"); await h.p.type('quests'); await h.click('[data-ppadd="p:quests"]');
      assert.match(await h.js("document.querySelector('#pp-sheet [role=status]').textContent"), /Quests is on Today/); assert.equal(await h.js("document.activeElement.dataset.ppadd"), 'p:quests'); await h.key('Escape'); await wait(100); assert.equal(await h.at(), 'p:quests'); assert.ok((await h.lay())['p:quests']);
    });
    await check('narrower in the middle of a drag: it goes back, and nothing vanishes or overlaps', async () => {
      const [x, y] = await h.cell('timers', 0.5, 0.3), W = await h.unit(); await h.press(x, y); await h.to(x + W * 3, y + 200, [x, y]); const was = Object.keys(await h.js("api.invoke('todayGrid')").then((r) => T.open(r.grid, 'owner').wide.lay)).sort(); await h.size(1300); await h.let(700, 400);
      assert.deepEqual(Object.keys(await h.lay()).sort(), was); assert.equal(await h.js("document.querySelector('#mods').hasAttribute('data-arr')"), true);
      await h.size(900); assert.equal(await h.kind(), 'stack'); assert.equal(await h.js("!!document.querySelector('#arrange').offsetParent||document.querySelector('#mods').hasAttribute('data-arr')"), false, 'no arranging here');
      const r = await h.js("[...document.querySelectorAll('.mod')].filter(m=>m.offsetWidth).map(m=>{const r=m.getBoundingClientRect();return[m.dataset.id,r.left,r.top,r.right,r.bottom]})"); assert.deepEqual(r.map((x) => x[0]).sort(), was);
      for (const p of r) for (const q of r) if (p !== q) assert.ok(p[3] <= q[1] + 1 || q[3] <= p[1] + 1 || p[4] <= q[2] + 1 || q[4] <= p[2] + 1, `${p[0]} over ${q[0]}`);
      const read = [...r].sort((p, q) => p[2] - q[2] || p[1] - q[1]).map((x) => x[0]), { grid } = await h.js("api.invoke('todayGrid')"); assert.deepEqual(read, T.order(T.open(grid, 'owner').medium.lay), 'in the order you read them'); assert.equal(await h.js("document.querySelector('main').scrollWidth<=document.querySelector('main').clientWidth"), true);
    });
    await h.size(1920); await h.js("document.querySelector('#mods').hasAttribute('data-arr')&&document.querySelector('#tg-bar [data-tg=done]').click()");
    await check('stacked, a panel without a place counts as on; and one width full is said', async () => {
      await h.js("(async()=>{const T=TodayRules,r=await api.invoke('todayGrid');let S=T.open(r.grid,'owner');for(let i=0;i<60;i++){const n=T.add(T.grid('medium','owner'),S.medium.lay,'p:bo:x'+i);if(!n)break;S=T.put(S,'medium','owner',n)}const{'p:bo:x3':off,...w}=S.wide.lay;S={...S,wide:{...S.wide,lay:w},away:{...S.away,wide:['p:bo:x3']}};await api.invoke('todayGrid',T.pack(S,'owner'));location.reload()})()");
      await wait(1500); await h.p.until("!document.documentElement.classList.contains('booting')&&document.querySelector('#mods').dataset.mode"); await h.size(1300); const say = await h.js("TodayGrid.show('p:pets')"); assert.match(say, /no room for Pets at this width.*wider/); assert.match(await h.js("document.querySelector('#tg-note').innerText"), /Pets/); assert.equal(await h.js("TodayGrid.show('p:pets')"), '');
      await h.size(900); assert.equal(await h.js("TodayGrid.has('p:pets')&&!!document.querySelector('.mod[data-id=\"p:pets\"]').offsetWidth"), true); await h.size(1920); assert.ok((await h.lay())['p:pets']);
      await h.click('#arrange'); await h.usual(); await h.click('#tg-bar [data-tg=done]');
    });
    await h.click('#arrange'); await h.focus('timers'); await h.key('ArrowDown'); await h.click('#tg-bar [data-tg=done]'); last = [await h.lay()]; await h.size(1300); last.push(await h.lay()); errors.push(...h.p.errors);
    a.do('quit'); await until('the app to quit', a.isOver); a = await start({ skin, dir: a.dir }); h = await hands(a);
    await check('after a restart everything is where it was, at both widths, and the old list is still untouched', async () => { await h.size(1920); assert.deepEqual(await h.lay(), last[0]); await h.size(1300); assert.deepEqual(await h.lay(), last[1]); assert.deepEqual(disk()['today.layout'], OLD); });
    await check('Usual layout is kept over a restart, and the old list is not read a second time', async () => {
      await h.click('#arrange'); await h.usual(); await h.key('Escape'); a.do('quit'); await until('the app to quit', a.isOver); a = await start({ skin, dir: a.dir }); h = await hands(a); await h.size(1920); assert.deepEqual(await h.lay(), T.usual('wide', 'owner'));
    });
    let mates; const at = async (t) => { await h.js(`showTab('${t}');document.querySelector('main').scrollTop=0`); await wait(150); return h.js(`(r=>[r.left,r.right,r.bottom].map(Math.round))(document.querySelector('#tab-${t} :is(.td-top,.bu-pagebar)').getBoundingClientRect())`); };
    await check('a clanmate has no Discord panel, the others do not move, and its place is kept', async () => {
      await h.js("TodayGrid.show('discord')"); const l = await h.lay(), { discord, ...rest } = l; assert.ok(discord); await h.js("api.invoke('saveConfig',{mode:'friend'})"); a.do('quit'); await until('the app to quit', a.isOver); a = await start({ skin, dir: a.dir }); h = await hands(a); await h.size(1920);
      const seen = await h.js("[...document.querySelectorAll('.mod')].filter(m=>m.offsetWidth).map(m=>m.dataset.id).sort()"); assert.deepEqual(seen, Object.keys(rest).sort()); assert.match(await h.js("(()=>{TodayGrid.open?.();document.querySelector('#today-add')?.click();return document.querySelector('dialog[open]')?.innerText||'Add'})()"), /^(?![^]*Discord)/); await h.key('Escape'); mates = await at('home'); const line = await at('iron'); assert.deepEqual(line.slice(0, 2), mates.slice(0, 2)); for (const t of ['buddy', 'clan']) assert.deepEqual(await at(t), line, t); await h.js("showTab('home')");
      await h.js("api.invoke('saveConfig',{mode:'owner'})"); a.do('quit'); await until('the app to quit', a.isOver); a = await start({ skin, dir: a.dir }); h = await hands(a); await h.size(1920); assert.deepEqual((await h.lay()).discord, discord);
    });
    const sample = require('../ui-check/today'); await sample.fill(h.p, { waiting: 2 });
    await check('new data keeps the tabs that are open and the scroll', async () => {
      await h.js("(()=>{document.querySelector('[data-spw=bd]').click();document.querySelector('[data-tt=chores]').click()})()"); await h.size(1920, 700); await h.js("document.querySelector('main').scrollTop=90"); await sample.fill(h.p, { waiting: 3 }); await wait(500);
      assert.deepEqual(await h.js("[document.querySelector('main').scrollTop>0,document.querySelector('#sp-who [aria-current=true]').dataset.spw,document.querySelector('#ttabs [aria-current=true]').dataset.tt]"), [true, 'bd', 'chores']); await h.size(1920);
    });
    await check('the next unlock has its name without the game files', async () => assert.match(await h.js("document.querySelector('#cc-body').innerText"), /^Mind tiara$[^]*The next thing to unlock is Mind tiara, 1 level away\./m));
    await check('the rows, one filled button, and nothing at all when nothing waits', async () => {
      assert.deepEqual(await h.js("[document.querySelectorAll('#needs .bu-row').length,[...document.querySelectorAll('#tab-home .bu-btn')].filter(b=>b.offsetWidth).length,document.querySelector('#today-line').textContent]"), [3, 1, '3 things need you']);
      await h.js('document.activeElement.blur()'); await sample.fill(h.p, {}); assert.deepEqual(await h.js("[document.querySelector('#needs').offsetHeight,document.querySelector('#today-line').textContent]"), [0, '']);
      for (const [read, words] of [[null, 'Checking everything…'], [{ grouped: true, got: {}, errors: { group: 'no answer' } }, "Wise Old Man isn't answering, so rank-ups are not known."]]) { await sample.fill(h.p, { read }); assert.equal(await h.js("document.querySelector('#today-line').textContent"), words); }
    });
    await check("the pages' top lines lie at one height and start at one place, with and without a scroll bar", async () => {
      const home = await at('home'); assert.deepEqual(mates, home, 'a clanmate has a button more in it, at the same height');
      const line = await at('iron'); assert.deepEqual(line.slice(0, 2), home.slice(0, 2), "as wide as Today's"); for (const t of ['buddy', 'clan']) assert.deepEqual(await at(t), line, t); await h.js("showTab('home')"); assert.equal(await h.js("Math.round(document.querySelector('#mods').getBoundingClientRect().top)"), home[2], 'the first panels hang on that line');
    });
    await check('a Space that is still on its way has its place, and one that will not come gives it up', async () => {
      const [wide, none] = await h.js("(b=>{const s=b.querySelector('.td-scene'),was=s.className,w=()=>s.offsetWidth;s.classList.remove('has-space','no-space');const a=w();s.classList.add('no-space');const c=w();s.className=was;return[a,c]})([...document.querySelectorAll('#sp-pair .td-band')].find(b=>b.offsetWidth))"); assert.ok(wide > 300 && none === 200, `${wide} ${none}`);
    });
    await check('words from outside stay words', async () => assert.equal(await h.js("[...document.querySelectorAll('#tab-home b')].some(b=>b.textContent==='mass'||b.textContent==='no')"), false));
    // editing the lists. The copy has nothing that saves them, so the answers are the check's own
    const answer = a.answer;
    const iron = await h.js('data.iron'), field = (i, f = 'name') => `#chores [data-i="${i}"] [data-cf="${f}"]`, names = (k) => h.js(`[...document.querySelectorAll('#chores [data-i^="${k}"] [data-cf=name]')].map(f=>f.value)`);
    const put = (sel, v) => h.js(`(f=>{f.focus();f.value=${JSON.stringify(v)}})(document.querySelector(${JSON.stringify(sel)}))`), press = (sel) => h.js(`document.querySelector(${JSON.stringify(sel)}).click()`), toasts = () => h.js("[...document.querySelectorAll('.toast,.bu-msg')].map(t=>t.textContent).join('|')");
    const defaults = { ...iron, daily: [{ id: 'x', name: 'Default one', why: '', done: false }, { id: 'y', name: 'Default two', why: '', done: false }] }, hand = () => h.js("document.querySelector('#tt-edit').textContent"), asks = () => h.js("document.querySelector('dialog[open]')?.innerText||''"), fresh = async () => { await h.js(`(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());data.iron=${JSON.stringify(iron)}})()`); await wait(50); if (await hand() === 'Done') { await press('#tt-edit'); await wait(50); await press('dialog[open] [data-sh="1"]').catch(() => {}); await wait(50); } await press('[data-tt=chores]'); await press('#tt-edit'); };
    await check('Back to the defaults shows the defaults in that list, and the other list keeps its words, focus and scroll', async () => {
      await h.size(1300, 700); await fresh(); await answer('iron', defaults, 200); await put(field('daily0'), 'Not saved'); await press('[data-reset=daily]'); await wait(50); await press('dialog[open] [data-sh="1"]'); await wait(50);
      await put(field('weekly1'), 'Half a w'); const top = () => h.js("document.querySelector('.mod[data-id=timers]').scrollTop"); await h.js("document.querySelector('.mod[data-id=timers]').style.maxHeight='260px'"); await h.js("document.querySelector('.mod[data-id=timers]').scrollTop=60"); const was = await top(); await h.js(`document.querySelector('${field('weekly1')}').setSelectionRange(3,3)`); await wait(400);
      assert.deepEqual([await names('daily'), await names('weekly')], [['Default one', 'Default two'], ['Penguin points', 'Half a w']]); assert.deepEqual(await h.js("[document.activeElement.value,document.activeElement.selectionStart]"), ['Half a w', 3]); assert.equal(await top(), was); assert.ok(was > 0, 'it was scrolled'); assert.equal(await hand(), 'Done');
    });
    await check('Back to the defaults that fails keeps the editor and says so', async () => {
      await fresh(); await answer('iron', null); await put(field('daily0'), 'Not saved'); await press('[data-reset=daily]'); await wait(50); await press('dialog[open] [data-sh="1"]'); await wait(200);
      assert.equal((await names('daily'))[0], 'Not saved'); assert.equal((await names('daily')).length, 4); assert.match(await toasts(), /Couldn't save that/);
    });
    await check('Save list stays in the editor and leaves the other list alone', async () => {
      await fresh(); await put(field('weekly0'), 'Half a week'); await put(field('daily0'), 'Better words'); await answer('iron', { ...iron, daily: iron.daily.map((c, i) => (i ? c : { ...c, name: 'Better words' })) }); await h.js("document.querySelector('[data-csave=daily]').focus()"); await press('[data-csave=daily]'); await wait(200);
      assert.equal(await hand(), 'Done'); assert.equal((await names('daily'))[0], 'Better words'); assert.equal((await names('weekly'))[0], 'Half a week'); assert.equal(await h.js("document.activeElement.dataset.csave"), 'daily', 'the focus');
    });
    await check('leaving with words that are not saved asks first, on Done and on another tab; without any it just leaves', async () => {
      await fresh(); await put(field('weekly0'), 'Half a week');
      for (const go of ['#tt-edit', '[data-tt=timers]']) { await press(go); await wait(50); assert.match(await asks(), /Leave without saving\?/); await press('dialog[open] [data-sh="0"]'); await wait(50); assert.equal((await names('weekly'))[0], 'Half a week'); assert.equal(await h.js("document.querySelector('#ttabs [aria-current=true]').dataset.tt"), 'chores'); }
      await press('[data-tt=timers]'); await wait(50); await press('dialog[open] [data-sh="1"]'); await wait(50); assert.deepEqual(await h.js("[document.querySelector('#ttabs [aria-current=true]').dataset.tt,document.querySelector('#tt-edit').textContent]"), ['timers', 'Manage']);
      await press('[data-tt=chores]'); await press('#tt-edit'); await press('#tt-edit'); await wait(50); assert.deepEqual([await asks(), await hand()], ['', 'Edit']);
      await press('[data-tt=timers]'); await press('#tt-edit'); await press('#tt-edit'); await wait(50); assert.deepEqual([await asks(), await hand()], ['', 'Manage']);
    });
    await check('a second press while it saves says nothing false', async () => {
      await fresh(); await answer('iron', iron, 300); await h.js("toast('Nothing yet')"); await press('[data-csave=daily]'); await press('[data-csave=daily]'); await wait(100); const early = await toasts(); await wait(400); assert.doesNotMatch(early + await toasts(), /Couldn't/); assert.match(await toasts(), /Saved/);
    });
    await check('Manage: a picture that is chosen but not saved stays when the list is drawn again', async () => {
      await fresh(); await press('[data-tt=timers]'); await press('#tt-edit'); const icon = '#timers [data-i="0"] [data-tf=icon]'; await h.js(`document.querySelector('${icon}').value='skills/hunter.png'`); await answer('iron', { ...iron, patches: iron.patches.map((p, i) => (i ? p : { ...p, on: false })) }); await press('#timers [data-id=herbs] [data-pon]'); await wait(200);
      assert.deepEqual(await h.js(`[document.querySelector('#timers [data-id=herbs] [data-pon]').checked,document.querySelector('${icon}').value]`), [false, 'skills/hunter.png']);
      await press('#tt-edit'); await wait(50); assert.match(await asks(), /Leave without saving\?/); await press('dialog[open] [data-sh="1"]'); await answer('iron');
    });
    await check('Snooze: the Clan page and the side bar know at once, and one that fails says so', async () => {
      await sample.fill(h.p, { waiting: 3 }); await h.js("window.__lastNeeds='old';(on=>{window.onNeeds=(l)=>{window.__lastNeeds=l;on(l)}})(window.onNeeds)"); await answer('needs', sample.needs(2, 1)); await press('#needs [data-snooze]'); await wait(200); assert.deepEqual(await h.js("[window.__lastNeeds.length,document.querySelector('#nav-count').textContent,document.querySelectorAll('#needs .bu-row').length]"), [2, '2', 2]);
      for (const [b, words] of [['#needs [data-snooze]', /Couldn't snooze that/], ['#asleep [data-wake]', /Couldn't wake that/]]) { await sample.fill(h.p, { waiting: 3, asleep: 1 }); await answer('needs', null); await press(b); await wait(150); assert.match(await toasts(), words); } await answer('needs');
    });
    await check("a pet's name that could not be saved stays in its field and says so", async () => {
      await answer('pet', { pet: { name: '', at: Date.now() }, count: 1 }); a.do('data ["moments",[]]'); await h.p.until("!!document.querySelector('[data-petname]')"); await press('[data-petname]'); await put('#pet-in', 'Sample'); await answer('pet', null); await h.js("document.querySelector('#pet-form').requestSubmit()"); await wait(150);
      assert.match(await toasts(), /Couldn't save that/); assert.equal(await h.js("document.querySelector('#pet-in')?.value"), 'Sample'); await answer('pet', { pet: { name: 'Sample', at: Date.now() }, count: 1 }); await h.js("document.querySelector('#pet-form').requestSubmit()"); await wait(150); assert.match(await h.js("document.querySelector('.td-pet').textContent"), /Sample/); await answer('pet');
    });
    await check('Today: a competition that is over is gone, and Discord and the bots are said as on the Clan page', async () => {
      const dc = (d, w) => h.js(`(()=>{data.wom=${JSON.stringify(w)};data.discord=${JSON.stringify(d)};Today.dc(data.discord);const o=document.querySelector('#q-dc-off');return[o.hidden?'':o.textContent,document.querySelector('#q-dc').textContent]})()`), on = { connected: true, error: null, memberCount: 9, online: 3, bots: { of: 3, seen: 3 }, botsOffline: [], events: [], joinsWeek: [], modQueue: [] };
      const week = (end) => ({ got: { competitions: 1 }, errors: {}, competitions: [{ kind: 'BOTW', title: 'Vorkath', ongoing: true, ended: false, startsAt: Date.now() - 9e8, endsAt: new Date(Date.now() + end).toISOString(), top: [] }] });
      let [state, t] = await dc(on, week(-1000)); assert.equal(state, ''); assert.match(t, /None scheduled/); assert.match(t, /all ?bots online/); [state, t] = await dc({ ...on, botsOffline: ['a', 'b'], error: 'not in the clan' }, week(9e6)); assert.equal(state, 'Needs a look'); assert.match(t, /Vorkath/);
      assert.match((await dc({ ...on, botsOffline: ['a', 'b'] }, week(9e6)))[1], /2 ?bots off/); assert.equal((await dc({ ...on, connected: false, memberCount: null }, {}))[0], 'Connecting…');
      t = (await dc(on, { competitions: [], got: {}, errors: { competitions: 'x' } }))[1]; assert.match(t, /Wise Old Man does not answer/); assert.doesNotMatch(t, /None scheduled/);
    });
    await check('Today: what Discord did not say is a question mark, not a 0', async () => {
      const says = (d) => h.js(`(()=>{data.discord=${JSON.stringify(d)};Today.dc(data.discord);return document.querySelector('#q-dc').innerText})()`), d = { memberCount: 9, online: 3, botsOffline: [], events: [], joinsWeek: [], modQueue: [] };
      let t = await says({ ...d, connected: false }); assert.match(t, /\?\s*this week/); assert.match(t, /\?\s*mod reports[^]*\?\s*joined this week/); assert.doesNotMatch(t, /\b0\b/); t = await says({ ...d, connected: true }); assert.match(t, /\+0\s*this week/); assert.match(t, /0\s*mod reports/);
    });
    await check('the time until something is never 0 or below', async () => assert.deepEqual(await h.js("[-9e6,0,2e4,6e4,36e5].map(t=>until(Date.now()+t+500))"), ['in a moment', 'in a moment', 'in a moment', 'in 1 min', 'in 1 h']));
    await check('the two tabs of the Space write nothing when nothing changed', async () => assert.equal(await h.js("(()=>{const o=new MutationObserver(()=>{});o.observe(document.querySelector('#tab-home'),{subtree:true,attributes:true,childList:true,characterData:true});SpacePair.paint();return o.takeRecords().length})()"), 0));
    await check("it calls itself Burrow Buddy in both editions", async () => {
      const words = (friend) => h.js(`(()=>{const b=document.body,was=b.classList.contains('friend'),v=data.account;b.classList.toggle('friend',${friend});data.account={ready:false,rsn:'',errors:{}};Today.fe(data.account);const t=document.querySelector('#q-iron-body').textContent;b.classList.toggle('friend',was);data.account=v;Today.fe(v);return t})()`);
      assert.match(await words(true), /once Burrow Buddy knows/); assert.match(await words(false), /once Burrow Buddy knows/);
    });
    await check('no errors of the grid on the page', async () => assert.deepEqual([...errors, ...h.p.errors].filter((e) => /today-?grid/.test(e)), []));
  } finally { await a.clean(); }
  await require('./space').space(check, skin);
  await require('./account').account(check, skin);
  await require('./buddy').buddy(check, skin);
  await require('./clan').clan(check, skin);
  console.log(bad ? `${bad} failed` : 'All fine'); process.exit(bad ? 1 : 0);
})();
