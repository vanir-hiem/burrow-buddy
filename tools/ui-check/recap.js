// Recap, the Browser's bar and the welcome steps on invented data, for check.js and the pictures: node only, nothing in here is real.
const now = Date.now(), MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR, iso = (ago) => new Date(now - ago).toISOString();
const POSTER = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="75" height="110"><rect width="75" height="110" fill="#51606b"/></svg>')}`;
const recap = { from: now - 7 * DAY, to: now, jellyfin: { hours: 12.5, movies: 2, episodes: 18, requests: 3, topWatcher: { who: 'Sample Friend', hrs: 7.5 }, topTitle: 'Sample Harbour', newShows: ['Example Valley', 'Demo Street'] }, health: { outages: 1, worst: [{ id: 'sonarr', pct: 98.2 }], dFreeChangeGB: -42 }, fe: { rsn: 'Sample Name', playMin: 325, sessions: 4, levels: ['71 Fishing', '62 Cooking'], clogs: ['Sample hat'], pets: [], slayer: 2, best: { title: 'Sample hat', file: 'x.png' } }, discord: { joins: 2, messages: 41 }, stream: { count: 1, mins: 90, peak: 4 }, adoption: { savedMin: 210 } };
const week = (i) => new Date(now - (11 - i) * 7 * DAY).toLocaleDateString('en-CA');
const adoption = { ok: true, linked: 9, serving: true, active: 6, activePrev: 4, savedMin: 210, savedPrev: 260, done: 42, avgDays: 3.5, weeks: Array.from({ length: 12 }, (_, i) => ({ start: week(i), savedMin: 40 + i * 15, active: i % 7 })),
  tasks: [['drops', 'Drops written down', 'from Intake', 30, 4], ['posts', 'Posts to the clan', 'from Clan', 5, 12], ['ranks', 'Rank checks', 'every day', 7, 4]].map(([key, label, src, n, min]) => ({ key, label, src, n, min })),
  mates: ['Sample Fisher', 'Mossy Example', 'Test Ranger', 'Demo Digger', 'Example Oak', 'Placeholder', 'Trial Runner', 'Paper Knight', 'Mock Mage'].map((name, i) => ({ name, n: 7 - (i % 7), at: now - i * 5 * HOUR, days: Array.from({ length: 7 }, (_, d) => d >= i % 7), v: i === 8 ? null : i === 5 ? '0.25.0' : '0.33.1', old: i === 5 })) };
const LINKS = [['Sample wiki', 'https://wiki.sample.test/'], ['Sample prices', 'https://prices.sample.test/']].map(([name, url]) => ({ name, url }));
const browser = { active: 2, canBack: true, canFwd: false, tabs: [{ id: 1, title: 'Sample wiki', url: 'https://wiki.sample.test/' }, { id: 2, title: 'Fishing, a sample page', url: 'https://wiki.sample.test/w/Fishing' }, { id: 3, title: '', url: 'https://prices.sample.test/', loading: true }] };
// Each state, at each width: say(name, page, width)
async function states(look, say, widths, { height = 1000, only, art = false } = {}) {
  const { start, wait } = require('./start'), a = await start({ skin: look, art });
  try {
    const p = await a.panel(), js = p.js, answer = a.answer, booted = "!document.documentElement.classList.contains('booting')"; await p.until(booted);
    await answer('recap', recap); await answer('adoption', adoption); await answer('welcome', { cache: true, owner: true, rsn: '' }); await answer('browser', browser); // no site is opened
    await answer('config', { ...(await js("api.invoke('config')")), config: { ...(await js("api.invoke('config').then(r=>r.config)")), links: { quick: LINKS } } });
    await js('window.__old=1;location.reload()'); await p.until(`!window.__old&&document.body&&typeof showTab==='function'&&${booted}`, 30000);
    const tell = async (n) => { if (only && !only.test(n)) return; for (const w of widths) { await p.send('Emulation.setDeviceMetricsOverride', { width: w, height, deviceScaleFactor: 1, mobile: false }); await js("document.querySelector('main').scrollTo(0,0)"); await wait(400); await say(n, p, w); } };
    await answer('moments', POSTER); await js(`showTab('recap')`); await wait(300); await js(`R.recap(${JSON.stringify(recap)})`); await wait(100); await tell('Recap');
    await js(`R.adoption(${JSON.stringify({ ...adoption, linked: 0, serving: false, mates: [], active: 0, avgDays: 0 })});R.recap(${JSON.stringify({ ...recap, fe: null, health: { outages: 0, worst: [], dFreeChangeGB: null }, jellyfin: { hours: 0, movies: 0, episodes: 0, requests: 0, newShows: [] }, discord: { joins: 0, messages: 0 }, stream: { count: 0 }, adoption: null })})`); await tell('Recap, a quiet week');
    await js("showTab('browser')"); await wait(200); await tell('Browser'); await answer('browser', { tabs: [], active: null }); await js("showTab('home')"); await wait(100); await js("showTab('browser')"); await wait(200); await tell('Browser, no pages');
    await js("showTab('welcome')"); for (const n of [1, 2, 3, 4]) { await js(`(b=>{b.dataset.wgo=${n};document.querySelector('#tab-welcome').append(b);b.click();b.remove()})(document.createElement('button'))`); await wait(100); await tell(`Welcome, step ${n}`); }
    await js(`setMode('friend');showTab('recap');R.recap(${JSON.stringify(recap)})`); await tell('Clan edition, recap');
  } finally { await a.clean(); }
}
module.exports = { recap, adoption, browser, LINKS, states };
