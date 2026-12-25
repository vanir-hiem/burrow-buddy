// An invented buddy, full and with nothing yet, in each state of his page, for check.js and the pictures: node only, nothing here is anyone's.
const now = Date.now(), MIN = 60e3, DAY = 1440 * MIN;
const PLAYED = { attack: 900, strength: 900, defence: 1500, ranged: 800, magic: 700, hitpoints: 2000, mining: 1200, agility: 50, smithing: 90, fishing: 5000, thieving: 75, cooking: 260, prayer: 30, firemaking: 9000, fletching: 40, woodcutting: 2500, runecraft: 25, slayer: 600, farming: 70, hunter: 333 };
const WORN = Array(14).fill(-1); WORN[0] = 1163; WORN[4] = 1127; WORN[3] = 4587; WORN[7] = 1079; WORN[9] = 1059;
const recent = [
  { id: 's1', type: 'level', skill: 'fishing', level: 77 }, { id: 's2', type: 'casket', tier: 'hard', worth: 1234567, items: [{ id: 995, qty: 23456 }, { id: 2581, qty: 1, rare: true }, { id: 10476, qty: 5 }], rares: [2581] }, { id: 13322, type: 'clog', name: 'Beaver', pet: true }, { id: 's4', type: 'key', id: 11920, mega: true, page: 'A sample boss' },
  { id: 's5', type: 'reward', tier: 'elite', why: 'the sample fishing week' }, { id: 's6', type: 'outfit', name: 'Pyromancer outfit', items: [20708, 20704, 20706, 20710] }, { id: 's7', type: 'holiday', key: 'partyhat', name: 'Partyhat', items: [1038] }, { id: 's8', type: 'casket', tier: 'easy', worth: 777, items: [{ id: 995, qty: 777 }, { id: 7329, qty: 5 }], rares: [] },
].map((r, i) => ({ at: now - (i * 7 + 1) * 60 * MIN, ...r }));
// what the copy keeps of him in its own folder: the app works everything on the page out from this
const char = {
  made: true, look: { female: false, kits: { hair: 5, jaw: 10, torso: 18, arms: 26, hands: 33, legs: 36, boots: 42 }, colors: { hair: 6, torso: 8, legs: 3, boots: 1, skin: 2 } }, idle: WORN, mins: PLAYED, area: { pyromancer: 400, prospector: 95, graceful: 240, angler: 12 },
  boss: { Zulrah: 333, 'Giant Mole': 77, Wintertodt: 640 }, bossClues: { Zulrah: 3 }, clues: { held: [{ tier: 'medium' }, { tier: 'easy' }], opened: { easy: 11, medium: 7, hard: 4, elite: 1 }, finds: { 2581: 1, 10476: 9 }, last: null }, recent,
  last: { skill: 'fishing', at: now - 2 * DAY }, lastSession: { start: now - 2 * DAY - 95 * MIN, last: now - 2 * DAY, mins: { fishing: 80, cooking: 15 }, levels: [{ skill: 'fishing', level: 77 }], clues: 1, drops: [{ id: 2581 }, { id: 1163 }], bosses: { Zulrah: 5 } }, clog: { items: Object.fromEntries(Array.from({ length: 24000 }, (_, i) => i + 2500).filter((i) => i % 4 === 1).map((i) => [i, { n: i % 3 + 1, at: now - i * MIN }])) }, gear: { keys: { n: 2, t: 25, opened: 6, megas: 1 } },
};
const extras = { turn: false, capeEmotes: true, petsOn: true, events: true, hang: true, hangPet: 6715, pets: [{ id: 6715, name: 'Rocky' }, { id: 6717, name: 'Beaver' }], beam: { mode: 'big', white: true, purple: false } };
const mascot = { mascot: { kind: 'char', look: 'smooth', size: 'M', face: 0, every: '3-8', rest: ['sit', 'cup'], restAfter: 5, restEvery: '10', extras: ['wave', 'dance'], setup: '' }, runelite: true, cache: true, building: false, setups: ['Sample setup', 'Another setup'],
  built: { at: now - 3 * 60 * MIN, setup: 'Sample setup', body: true, anims: ['wave', 'dance', 'cheer', 'cry'], log: [] }, extras: [['wave', 'Wave'], ['dance', 'Dance'], ['cheer', 'Cheer'], ['flex', 'Flex'], ['yawn', 'Yawn']], moods: [['Something went well', 'cheer', 'he cheers'], ['Someone died', 'cry', 'he cries'], ['Nothing to do', 'yawn', 'he yawns']] };
const NAMES = { overview: 'Overview', skills: 'Skills', gear: 'Equipment', outfits: 'Outfits', unlocks: 'Unlocks', clog: 'Collection log', pets: 'Pets', loot: 'Loot', make: 'Make', desktop: 'Desktop' };
// what this PC says of the desktop is not the check's business: the page gets the invented one, the way the app sends it
const fill = (p) => p.js(`(()=>{R.mascot(${JSON.stringify(mascot)});R.extras(${JSON.stringify(extras)});return 1})()`);
const NO3D = "(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){return /webgl/.test(k)?null:g.call(this,k,...a)}})()";
async function states(look, say, widths, { height = 1000, only, art = false } = {}) {
  const { start, wait } = require('./start');
  for (const full of [true, false]) {
    const a = await start({ skin: look, art, state: full ? { char } : {} });
    try {
      const p = await a.panel(), js = p.js, press = (sel) => js(`document.querySelector(${JSON.stringify(sel)}).click()`), type = (w) => js(`(f=>{f.value=${JSON.stringify(w)};f.dispatchEvent(new Event('input',{bubbles:true}))})(document.querySelector('#eq-q'))`), go = (s) => press(`#buddy-nav [data-bsub=${s}]`);
      const tell = async (n) => { if (only && !only.test(n)) return; for (const w of widths) { await p.send('Emulation.setDeviceMetricsOverride', { width: w, height, deviceScaleFactor: 1, mobile: false }); await js("document.querySelector('main').scrollTo(0,0)"); await wait(400); await say(n, p, w); } };
      await p.until("!document.documentElement.classList.contains('booting')");
      await js("showTab('buddy')"); await fill(p); if (!full) await js("R.extras({turn:false,pets:[],beam:{mode:'big'}})"); await p.until('!!BuddyParts.V');
      const some = full ? Object.keys(NAMES) : ['overview', 'gear', 'unlocks', 'clog', 'pets', 'loot'];
      for (const s of some) { await go(s); await tell(full ? NAMES[s] : `Nothing yet, ${NAMES[s].toLowerCase()}`); }
      if (!full) continue;
      await go('overview'); if (await js("(e=>e&&(e.was=e.className,e.innerHTML='<span>Building a sample place from your game files…</span>',e.classList.add('on'),true))(document.querySelector('#tab-buddy .sp-pv'))")) { await tell('His Space, still being built'); await js("(e=>{e.className=e.was})(document.querySelector('#tab-buddy .sp-pv'))"); } else console.log('      no Space here to look at while it is built');
      await go('unlocks'); await press('#un-all'); await tell('Unlocks, every mega rare'); await go('gear'); await press('#eq-worn [data-eqslot="1"]'); await tell('Equipment, a slot chosen'); await type('zzzz'); await tell('Equipment, no match'); await type('');
      await js(`Buddy.casket({ok:true,tier:'hard',count:5,worth:1234567,items:${JSON.stringify(recent[1].items)},rares:[2581]})`); await tell('The casket window'); await js("document.querySelector('dialog[open]').close()"); await go('overview'); await press('#bd-latest [data-share=s1]'); await p.until("!!document.querySelector('dialog[open] .sheet-img')"); await tell('The share card'); await js("document.querySelector('dialog[open]').close()");
      await js("showTab('home')"); await wait(1800); await js(NO3D); await js("showTab('buddy')"); await wait(1800); for (const s of ['overview', 'gear']) { await go(s); await wait(500); await tell(`${NAMES[s]}, no 3D`); }
    } finally { await a.clean(); }
  }
}
module.exports = { char, extras, mascot, WORN, fill, states, NO3D };
