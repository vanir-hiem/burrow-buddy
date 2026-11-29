// Clan extras: next week's BOTW/SOTW picks, Sunday wrap-up nudge, join anniversaries and birthdays.
const config = require('../core/config');
const notify = require('../core/notify');
const store = require('../core/store');
const wom = require('./wom');

// [display name, WOM metric, icon]
const BOSSES = [['Barrows', 'barrows_chests', 'bosses/barrows-brothers.png'], ['Vorkath', 'vorkath', 'bosses/vorkath.png'], ['Alchemical Hydra', 'alchemical_hydra', 'bosses/hydra.png'],
  ['Zalcano', 'zalcano', 'bosses/zalcano.png'], ['Tempoross', 'tempoross', 'bosses/tempoross.png'], ['Hespori', 'hespori', 'bosses/hespori.png'], ['Herbiboar', 'herbiboar', 'bosses/herbiboar.png'],
  ["Kree'arra", 'kreearra', 'bosses/kree-arra.png'], ['Nex', 'nex', 'bosses/nex.png'], ['Royal Titans', 'the_royal_titans', 'icons/raids.png'], ['Wintertodt', 'wintertodt', 'skills/firemaking.png'],
  ['Zulrah', 'zulrah', 'icons/slayer-master.png'], ['Giant Mole', 'giant_mole', 'icons/slayer-master.png'], ['Chambers of Xeric', 'chambers_of_xeric', 'icons/raids.png']];
const SKILLS = ['agility', 'thieving', 'hunter', 'fishing', 'woodcutting', 'mining', 'runecraft', 'farming', 'sailing', 'construction', 'smithing', 'crafting', 'fletching', 'cooking', 'firemaking', 'herblore', 'slayer']
  .map(s => [s[0].toUpperCase() + s.slice(1), s, `skills/${s}.png`]);

let onView = () => {};
const todayMD = (d = new Date()) => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function recentMetrics() {
  const hist = store.get('clan.recentPicks', []);
  const fromWom = (wom.view().competitions || []).map(c => c.metric);
  return new Set([...hist, ...fromWom]);
}
function picks() {
  const recent = recentMetrics();
  const choose = (list) => { const fresh = list.filter(x => !recent.has(x[1])); const pool = fresh.length ? fresh : list; return pool[Math.floor(Math.random() * pool.length)]; };
  const b = choose(BOSSES), s = choose(SKILLS);
  return { boss: { name: b[0], metric: b[1], icon: b[2] }, skill: { name: s[0], metric: s[1], icon: s[2] } };
}
function usedPick(metric) { const h = store.get('clan.recentPicks', []); h.push(metric); store.set('clan.recentPicks', h.slice(-8)); }

function upcoming(days = 30) {
  const out = []; const now = new Date(); now.setHours(0, 0, 0, 0);
  const add = (name, md, kind, extra) => {
    const [m, d] = md.split('-').map(Number); if (!m || !d) return;
    let dt = new Date(now.getFullYear(), m - 1, d); if (dt < now) dt = new Date(now.getFullYear() + 1, m - 1, d);
    const inDays = Math.round((dt - now) / 864e5);
    if (inDays <= days) out.push({ name, kind, inDays, date: dt.toISOString(), ...extra });
  };
  for (const m of wom.view().members || []) {
    if (!m.joined) continue; const j = new Date(m.joined);
    const years = new Date().getFullYear() - j.getFullYear() + (todayMD(j) < todayMD() ? 1 : 0);
    if (years >= 1) add(m.name, todayMD(j), 'anniversary', { years });
  }
  for (const b of config.get().clan.birthdays || []) add(b.name, b.date, 'birthday');
  return out.sort((a, b) => a.inDays - b.inDays);
}
function shoutout(e) {
  return e.kind === 'birthday'
    ? `🎂 Happy birthday ${e.name}! The whole Burrow says GZ. May your drops be purple and your clues be master. 🐾`
    : `🎉 Happy ${e.years}-year Burrow anniversary, ${e.name}! ${e.years} year${e.years > 1 ? 's' : ''} of being a homie. Life is good here. 🐾`;
}
function view() { return { picks: store.get('clan.picks') || null, upcoming: upcoming().map(e => ({ ...e, text: shoutout(e) })) }; }

function tick() {
  const now = new Date(), c = config.get().clan;
  // daily shoutouts
  if (now.getHours() >= c.shoutoutHour && store.get('clan.shoutedFor') !== todayMD()) {
    const today = upcoming(0);
    if (wom.view().members?.length || (c.birthdays || []).length) store.set('clan.shoutedFor', todayMD());
    for (const e of today) notify.say('cheer', e.kind === 'birthday' ? 'Birthday!' : 'Burrow anniversary!', `${e.name} ${e.kind === 'birthday' ? 'has a birthday today' : `joined ${e.years} year${e.years > 1 ? 's' : ''} ago today`}. Want to post a shoutout?`,
      { category: 'clan', anim: 'celebrate', actions: [{ label: 'Copy shoutout', id: `copy:${shoutout(e)}` }] });
  }
  // Sunday 8 PM wrap-up: events end, suggest next week
  const key = now.toISOString().slice(0, 10);
  if (now.getDay() === 0 && now.getHours() >= 20 && now.getHours() < 23 && store.get('clan.sundayFor') !== key) {
    store.set('clan.sundayFor', key);
    const p = picks(); store.set('clan.picks', p);
    notify.say('event', 'Events wrap up tonight', `Crown the winners, then how about ${p.boss.name} for BOTW and ${p.skill.name} for SOTW next week?`, { category: 'clan', actions: [{ label: 'Set it up', id: 'open-panel:clan' }] });
  }
  if (!store.get('clan.picks')) store.set('clan.picks', picks());
  onView(view());
}
function reroll() { const p = picks(); store.set('clan.picks', p); onView(view()); return view(); }
function setBirthdays(list) { config.save({ clan: { birthdays: (list || []).filter(b => b.name && /^\d{2}-\d{2}$/.test(b.date)).slice(0, 60) } }); onView(view()); return view(); }
function start(cb) { onView = cb; setTimeout(tick, 20e3); return setInterval(tick, 10 * 60e3); }
module.exports = { start, view, reroll, usedPick, setBirthdays, tick };
