// One place every watcher reports to. Handles mute, quiet hours, cooldowns, Windows toasts, the alert feed
// and the desktop character's mood. Problems (outages) are tracked by key so he stays hurt until every one clears.
const { Notification } = require('electron');
const config = require('./config');
const store = require('./store');

let buddySend = () => {}, panelSend = () => {}, onClickToast = () => {};
const feed = [];            // newest first, for the panel
const problems = new Map(); // key -> { title, message, actions, since }
const lastSent = new Map(); // cooldown key -> time
const phoneTimers = new Map(), phoned = new Set();

// Phone alerts through ntfy (free app). Sent when a problem lasts longer than ntfy.afterMinutes, and again on recovery.
async function ntfy(title, message, { tags = 'warning', priority = 4 } = {}) {
  const topic = config.secret('ntfy'); if (!topic) return { ok: false, msg: 'Add your ntfy topic in Settings first.' };
  const server = (config.get().ntfy?.server || 'https://ntfy.sh').replace(/\/$/, '');
  try {
    const res = await fetch(`${server}/${encodeURIComponent(topic)}`, { method: 'POST', body: message, signal: AbortSignal.timeout(10000),
      headers: { Title: title.replace(/[^\x20-\x7E]/g, ''), Tags: tags, Priority: String(priority) } });
    return res.ok ? { ok: true, msg: 'Sent! Check your phone.' } : { ok: false, msg: `ntfy said HTTP ${res.status}` };
  } catch (e) { return { ok: false, msg: `Couldn't reach ntfy: ${e.message}` }; }
}
function ntfyTest() { return ntfy('Burrow Buddy test', 'If you can read this, phone alerts work. *happy noises*', { tags: 'beaver,white_check_mark', priority: 3 }); }

function wire({ toBuddy, toPanel, openPanel }) { buddySend = toBuddy; panelSend = toPanel; onClickToast = openPanel; }

function quietNow() {
  const q = config.get().quietHours; if (!q.enabled) return false;
  const h = new Date().getHours();
  return q.start > q.end ? (h >= q.start || h < q.end) : (h >= q.start && h < q.end);
}
function toast(title, body) {
  if (!config.get().toasts || !Notification.isSupported()) return;
  try { const n = new Notification({ title, body, silent: false }); n.on('click', () => onClickToast()); n.show(); } catch {}
}
function pushFeed(item) {
  feed.unshift({ ...item, t: Date.now() }); if (feed.length > 150) feed.pop();
  panelSend('feed', feed.slice(0, 60));
}

/**
 * level: 'info' (friendly, no toast) | 'event' (friendly, toast) | 'warn' (needs attention) | 'cheer'
 * opts: { key, cooldownMin, actions, anim, category }
 */
function say(level, title, message, opts = {}) {
  const c = config.get();
  const key = opts.key || `${title}|${message}`;
  const cd = (opts.cooldownMin ?? 0) * 60000;
  if (cd && Date.now() - (lastSent.get(key) || 0) < cd) return false;
  lastSent.set(key, Date.now());
  pushFeed({ level, title, message, category: opts.category || 'general' });
  store.log('alert', { level, title, message, category: opts.category });
  const quiet = quietNow();
  if (c.muted && level !== 'warn') return true;
  if (quiet && level !== 'warn' && !opts.force) return true;
  const mood = level === 'warn' ? 'alert' : level === 'cheer' ? 'cheer' : level === 'nudge' ? 'nudge' : 'alert';
  if (!(quiet && level === 'warn' && !c.quietHours.allowOutages)) {
    buddySend('mood', { mood: problems.size ? (level === 'warn' ? 'hurt' : mood) : mood, message: `${title}: ${message}`, actions: opts.actions || [], anim: opts.anim });
    if (level === 'event' || level === 'warn' || opts.toast) toast(title, message);
  }
  return true;
}

function problem(key, title, message, actions = []) {
  const isNew = !problems.has(key);
  problems.set(key, { key, title, message, actions, since: problems.get(key)?.since || Date.now() });
  panelSend('problems', [...problems.values()]);
  if (!isNew) return;
  clearTimeout(phoneTimers.get(key));
  phoneTimers.set(key, setTimeout(() => {
    if (!problems.has(key)) return;
    phoned.add(key);
    ntfy(`Burrow: ${title}`, `${message}\n(down for ${config.get().ntfy?.afterMinutes ?? 3}+ minutes)`, { tags: 'rotating_light', priority: 4 });
  }, (config.get().ntfy?.afterMinutes ?? 3) * 60e3));
  pushFeed({ level: 'warn', title, message, category: 'health' });
  store.log('problem', { key, title, message }); try { require('./adoption').count('problem', 1, key); } catch {}
  const c = config.get();
  if (quietNow() && !c.quietHours.allowOutages) return;
  buddySend('mood', { mood: 'hurt', message: `${title}: ${message}`, actions });
  toast(`Burrow Buddy: ${title}`, message);
}
function resolve(key, happyMsg) {
  if (!problems.has(key)) return;
  const p = problems.get(key); problems.delete(key);
  clearTimeout(phoneTimers.get(key)); phoneTimers.delete(key);
  if (phoned.delete(key)) { const m = Math.round((Date.now() - p.since) / 60e3); ntfy(`Burrow: fixed`, `${p.title}: ${happyMsg || 'back to normal'} (was down about ${m} min)`, { tags: 'white_check_mark', priority: 3 }); }
  panelSend('problems', [...problems.values()]);
  store.log('resolved', { key, title: p.title, downMs: Date.now() - p.since });
  pushFeed({ level: 'ok', title: p.title, message: happyMsg || 'back to normal', category: 'health' });
  if (problems.size === 0) buddySend('mood', { mood: 'ok', message: happyMsg ? `${p.title}: ${happyMsg}` : 'Everything is green again. Back to napping.' });
  else { const next = [...problems.values()][0]; buddySend('mood', { mood: 'hurt', message: `${next.title}: ${next.message}`, actions: next.actions }); }
}
function getProblems() { return [...problems.values()]; }
function getFeed() { return feed.slice(0, 60); }
module.exports = { ntfy, ntfyTest, wire, say, problem, resolve, getProblems, getFeed, quietNow };
