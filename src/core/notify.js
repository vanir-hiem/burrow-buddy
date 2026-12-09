// One place every watcher reports to. Handles mute, quiet hours, cooldowns, Windows toasts, the alert feed
// and the desktop character's mood. Problems (outages) are tracked by key so he stays hurt until every one clears.
// 0.27.0: mute, quiet hours, cooldowns, the feed and open problems are burrow-core's createNotifier. What Burrow
// Buddy does with each message (the character's mood, a Windows toast, a phone push) is the transports below.
const { Notification } = require('electron');
const core = require('burrow-core');
const config = require('./config');
const store = require('./store');

let buddySend = () => {}, panelSend = () => {}, onClickToast = () => {};
const ntfyServer = () => (config.get().ntfy?.server || 'https://ntfy.sh').replace(/\/$/, '');

// Phone alerts through ntfy (free app). Sent when a problem lasts longer than ntfy.afterMinutes, and again on recovery.
async function ntfy(title, message, { tags = 'warning', priority = 4 } = {}) {
  const topic = config.secret('ntfy'); if (!topic) return { ok: false, msg: 'Add your ntfy topic in Settings first.' };
  try {
    const res = await fetch(`${ntfyServer()}/${encodeURIComponent(topic)}`, { method: 'POST', body: message, signal: AbortSignal.timeout(10000),
      headers: { Title: title.replace(/[^\x20-\x7E]/g, ''), Tags: tags, Priority: String(priority) } });
    return res.ok ? { ok: true, msg: 'Sent! Check your phone.' } : { ok: false, msg: `ntfy said HTTP ${res.status}` };
  } catch (e) { return { ok: false, msg: `Couldn't reach ntfy: ${e.message}` }; }
}
function ntfyTest() { return ntfy('Burrow Buddy test', 'If you can read this, phone alerts work. *happy noises*', { tags: 'beaver,white_check_mark', priority: 3 }); }

function wire({ toBuddy, toPanel, openPanel }) { buddySend = toBuddy; panelSend = toPanel; onClickToast = openPanel; }

function toast(title, body) {
  if (!config.get().toasts || !Notification.isSupported()) return;
  try { const t = new Notification({ title, body, silent: false }); t.on('click', () => onClickToast()); t.show(); } catch {}
}

// The desktop: the character's mood and Windows toasts. e.quiet = quiet hours with outages held back.
function desktop(e) {
  if (e.kind === 'say') {
    if (e.quiet && e.level === 'warn') return;
    const mood = e.level === 'cheer' ? 'cheer' : e.level === 'nudge' ? 'nudge' : 'alert';
    buddySend('mood', { mood: n.getProblems().length ? (e.level === 'warn' ? 'hurt' : mood) : mood, message: `${e.title}: ${e.message}`, actions: e.actions || [], anim: e.anim });
    if (e.level === 'event' || e.level === 'warn' || e.toast) toast(e.title, e.message);
  } else if (e.kind === 'problem') {
    if (e.quiet) return;
    buddySend('mood', { mood: 'hurt', message: `${e.title}: ${e.message}`, actions: e.actions || [] });
    toast(`Burrow Buddy: ${e.title}`, e.message);
  } else if (e.kind === 'resolved') {
    const left = n.getProblems();
    if (!left.length) buddySend('mood', { mood: 'ok', message: happy ? `${e.title}: ${happy}` : 'Everything is green again. Back to napping.' });
    else buddySend('mood', { mood: 'hurt', message: `${left[0].title}: ${left[0].message}`, actions: left[0].actions });
  }
}

const n = core.createNotifier({
  settings: () => config.get(),
  store,
  escalateAfterMin: () => config.get().ntfy?.afterMinutes ?? 3,
  transports: [desktop, core.ntfyTransport({ topic: () => config.secret('ntfy'), server: ntfyServer, prefix: 'Burrow: ' })],
});
n.onChange(({ feed, problems }) => { panelSend('feed', feed); panelSend('problems', problems); });

/**
 * level: 'info' (friendly, no toast) | 'event' (friendly, toast) | 'warn' (needs attention) | 'cheer' | 'nudge'
 * opts: { key, cooldownMin, actions, anim, category, toast, force }
 */
const say = (level, title, message, opts) => n.say(level, title, message, opts);
function problem(key, title, message, actions = []) {
  if (n.problem(key, title, message, actions)) { try { require('./adoption').count('problem', 1, key); } catch {} }
}
let happy = null; // the caller's own "fixed" words, for the character's message
function resolve(key, happyMsg) { happy = happyMsg || null; try { n.resolve(key, happyMsg); } finally { happy = null; } }
module.exports = { ntfy, ntfyTest, wire, say, problem, resolve, getProblems: n.getProblems, getFeed: () => n.getFeed(60), quietNow: n.quietNow };
