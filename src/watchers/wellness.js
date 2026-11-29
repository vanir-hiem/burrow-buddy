// Break and water reminders based on how long you've been active, plus the Pokemon fangame streak.
const { powerMonitor } = require('electron');
const config = require('../core/config');
const notify = require('../core/notify');
const store = require('../core/store');
const fs = require('fs');
const { processes } = require('../core/util');
const BEDTIME = ['It\'s past 1 AM. Even Bidoof logs out eventually. Bed?', 'Late night grind detected. Your bank will still be there tomorrow. Sleep!', 'Tired brains misclick. Misclicks kill Hardcores. Go to bed, Iron.'];
const SAVED = ['Saved! The fangame grows. I approve.', 'Another save in the Bidoof game. Am I the main character yet?', 'Fangame progress! I\'m telling everyone I know (Bidoof).', 'Nice save. Remember to back that up, the way you back up The Burrow.'];

let activeSince = Date.now(), lastBreak = Date.now(), lastWater = Date.now(), fangameMinsToday = 0, fangameDay = '';
const view = { activeMins: 0, streak: 0, fangameToday: 0, happiness: 0 };
let onView = () => {};
const today = () => new Date().toLocaleDateString('en-CA');

async function tick() {
  const w = config.get().wellness;
  const idle = powerMonitor.getSystemIdleTime(); // seconds
  if (idle > 5 * 60) { activeSince = Date.now(); lastBreak = Date.now(); }
  view.activeMins = Math.round((Date.now() - activeSince) / 60e3);
  if (Date.now() - lastBreak > w.breakMinutes * 60e3 && idle < 60) {
    lastBreak = Date.now();
    notify.say('nudge', 'Break time', `You've been at it ${view.activeMins} minutes. Stand up, stretch, bank your stuff. The grind will wait.`, { category: 'wellness' });
  }
  if (Date.now() - lastWater > w.waterMinutes * 60e3 && idle < 60) {
    lastWater = Date.now();
    notify.say('nudge', 'Hydrate', 'Drink some water! Even ironmen restore run energy.', { category: 'wellness' });
  }
  // fangame streak
  const p = await processes();
  const dev = w.fangameApps.some(a => p.has(a.toLowerCase()));
  if (fangameDay !== today()) { fangameDay = today(); fangameMinsToday = store.get(`fangame.${fangameDay}`, 0); }
  if (dev && idle < 120) {
    fangameMinsToday += 1; store.set(`fangame.${fangameDay}`, fangameMinsToday);
    if (fangameMinsToday === 15) {
      const days = store.get('fangame.days', []); if (!days.includes(fangameDay)) { days.push(fangameDay); store.set('fangame.days', days.slice(-400)); }
      const s = streak();
      notify.say('cheer', 'Fangame streak!', s > 1 ? `Day ${s} in a row working on the Bidoof fangame. I'm honoured.` : 'You worked on the fangame today. A Bidoof game! For me?!', { category: 'wellness', anim: 'hop' });
    }
  }
  // bedtime nudge (once a night, gets past quiet hours because it's for you)
  const h = new Date().getHours();
  if (h >= (w.bedtimeHour ?? 1) && h < 5 && idle < 120 && store.get('bedtime.for') !== today()) {
    store.set('bedtime.for', today());
    notify.say('nudge', 'Bedtime', BEDTIME[Math.floor(Math.random() * BEDTIME.length)], { force: true, category: 'wellness' });
  }
  view.streak = streak(); view.savesToday = store.get(`fangame.saves.${today()}`, 0); view.fangameToday = fangameMinsToday; view.happiness = store.get('happiness', 0);
  onView(view);
}
function streak() {
  const days = new Set(store.get('fangame.days', []));
  let n = 0; const d = new Date();
  if (!days.has(d.toLocaleDateString('en-CA'))) d.setDate(d.getDate() - 1);
  while (days.has(d.toLocaleDateString('en-CA'))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function care(kind) { const h = store.set('happiness', Math.min(100, store.get('happiness', 0) + (kind === 'feed' ? 3 : 2))); view.happiness = h; onView(view); store.log('care', { kind }); }
// Fangame dev buddy: notice saves in the Pokemon Fangame folder.
let lastSaveCheer = 0, watching = false;
function markDevDay() { const d = today(); const days = store.get('fangame.days', []); if (!days.includes(d)) { days.push(d); store.set('fangame.days', days.slice(-400)); return true; } return false; }
function watchFangame() {
  const dir = config.get().paths.fangame; if (watching || !dir || !fs.existsSync(dir)) return;
  try {
    let pending = null;
    fs.watch(dir, { recursive: true }, (_ev, name) => {
      if (!name || /(^|[\\/])(\.git|node_modules|temp|cache)([\\/]|$)|~$|\.tmp$|\.log$/i.test(name)) return;
      clearTimeout(pending); pending = setTimeout(onSave, 4000); // one save often touches several files
    });
    watching = true;
  } catch {}
}
function onSave() {
  const k = `fangame.saves.${today()}`; const n = store.set(k, store.get(k, 0) + 1);
  const first = markDevDay();
  view.savesToday = n; view.streak = streak(); onView(view);
  if (first) { const s = streak(); notify.say('cheer', 'Fangame streak!', s > 1 ? `Day ${s} in a row working on the Bidoof fangame. I'm honoured.` : 'First fangame save today. A Bidoof game! For me?!', { category: 'wellness', anim: 'hop' }); lastSaveCheer = Date.now(); return; }
  if (Date.now() - lastSaveCheer > 45 * 60e3) { lastSaveCheer = Date.now(); notify.say('info', 'Fangame', SAVED[Math.floor(Math.random() * SAVED.length)], { category: 'wellness' }); }
}
function start(cb) { onView = cb; tick(); watchFangame(); return setInterval(tick, 60e3); }
module.exports = { start, care, view: () => view };
