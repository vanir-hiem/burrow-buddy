// Wise Old Man (no key needed): ironman tips from your stats, clan promotions, milestones, BOTW/SOTW standings.
const config = require('../core/config');
const notify = require('../core/notify');
const store = require('../core/store');
const { http } = require('../core/util');
const API = 'https://api.wiseoldman.net/v2';

const view = { player: null, tips: [], members: [], promotions: [], competitions: [], achievements: [], error: null, errors: {}, got: {} };
let onView = () => {}, onTips = () => {};

const IRON_SKILL_TIPS = {
  farming: (l) => `Farming ${l} is your lowest! Birdhouse and herb runs are pure ironman value.`,
  hunter: (l) => `Hunter ${l}? Birdhouses on Fossil Island, Iron. Nests for days.`,
  construction: (l) => `Construction ${l}: Mahogany Homes is the ironman's best friend.`,
  herblore: (l) => `Herblore ${l}: you'll want those herb runs feeding your potions.`,
  slayer: (l) => `Slayer ${l}: tasks are the ironman money printer. Go get assigned!`,
  agility: (l) => `Agility ${l}: rooftop laps, marks of grace, graceful set. Run, run, run!`,
  thieving: (l) => `Thieving ${l}: Ardougne knights or the cloak... coin pouches are calling.`,
  runecraft: (l) => `Runecraft ${l}. I know. I KNOW. GotR makes it bearable, promise.`,
  mining: (l) => `Mining ${l}: Motherlode Mine is cozy, and you need ore for smithing anyway.`,
  smithing: (l) => `Smithing ${l}: Giants' Foundry is chill smithing XP. You've got this.`,
  fishing: (l) => `Fishing ${l}: Tempoross gives fish AND loot. Ironman double-dip.`,
  cooking: (l) => `Cooking ${l}: cook what you catch. Sharks taste better self-made.`,
  woodcutting: (l) => `Woodcutting ${l}: chop some logs for Wintertodt-free firemaking?`,
  firemaking: (l) => `Firemaking ${l}: Wintertodt crates = early ironman supplies.`,
  fletching: (l) => `Fletching ${l}: make your own darts and arrows. Self-sufficient king.`,
  crafting: (l) => `Crafting ${l}: sandstone + seaweed = glass. Ironman alchemy.`,
  magic: (l) => `Magic ${l}: alch your drops, Iron. No GE means alchs pay the bills.`,
  prayer: (l) => `Prayer ${l}: bones to the altar! Your future self thanks you.`,
  ranged: (l) => `Ranged ${l}: chinning is expensive, but cannonballs are craftable!`,
  attack: (l) => `Attack ${l}: Slayer tasks will fix that while you get loot.`,
  strength: (l) => `Strength ${l}: Nightmare Zone? Or Slayer for drops. Iron's choice.`,
  defence: (l) => `Defence ${l}: tank up, Iron.`,
  hitpoints: (l) => `Hitpoints ${l}: it'll come naturally from combat. Keep swinging.`,
  sailing: (l) => `Sailing ${l}: set sail, Iron. New seas, new loot.`
};

async function player() {
  const rsn = config.get().owner.rsn; if (!rsn) return;
  const p = await http(`${API}/players/${encodeURIComponent(rsn.toLowerCase())}`, { timeout: 15000 });
  const skills = p?.latestSnapshot?.data?.skills || {};
  const list = Object.entries(skills).filter(([k]) => k !== 'overall').map(([k, v]) => ({ skill: k, level: v.level, xp: v.experience }));
  const lowest = [...list].sort((a, b) => a.level - b.level || a.xp - b.xp).slice(0, 4);
  const bosses = Object.entries(p?.latestSnapshot?.data?.bosses || {}).filter(([, v]) => v.kills > 0).sort((a, b) => b[1].kills - a[1].kills);
  view.player = { name: p.displayName, type: p.type, total: skills.overall?.level, combat: p.combatLevel, updated: p.updatedAt, lowest, topBosses: bosses.slice(0, 5).map(([k, v]) => ({ boss: k.replace(/_/g, ' '), kills: v.kills })) };
  view.player.slayer = skills.slayer?.level || 0;
  view.player.has99 = list.some(x => x.level >= 99);
  // drop celebration: new collection log slots or a fresh 99, compared with last time
  const clogs = p?.latestSnapshot?.data?.activities?.collections_logged?.score;
  const prev = store.get('wom.prevPlayer', null);
  if (prev && clogs > 0 && prev.clogs > 0 && clogs > prev.clogs) {
    const n = clogs - prev.clogs;
    notify.say('cheer', 'New collection log slot' + (n > 1 ? 's' : '') + '!', `+${n} clog slot${n > 1 ? 's' : ''} (${clogs} total). *purple loot dance* Self-found, as is tradition.`, { anim: 'celebrate', toast: true, category: 'iron' });
  }
  const new99 = prev ? list.filter(x => x.level >= 99 && (prev.levels?.[x.skill] || 0) < 99) : [];
  for (const x of new99) notify.say('cheer', `99 ${x.skill}!!!`, `You maxed ${x.skill}, the Iron way. Cape time! I'm crying a little.`, { anim: 'celebrate', toast: true, category: 'iron' });
  store.set('wom.prevPlayer', { clogs: clogs || prev?.clogs || 0, levels: Object.fromEntries(list.map(x => [x.skill, x.level])) });
  view.player.clogs = clogs > 0 ? clogs : null;
  const tips = lowest.map(s => (IRON_SKILL_TIPS[s.skill] || ((l) => `${s.skill} ${l}: a little progress every day!`))(s.level));
  if (bosses.length) tips.push(`${bosses[0][1].kills} ${bosses[0][0].replace(/_/g, ' ')} kills! Your top boss. Going for the pet?`);
  if (skills.overall?.level) tips.push(`Total level ${skills.overall.level}. Every level is earned the Iron way.`);
  const daysOld = p.updatedAt ? (Date.now() - Date.parse(p.updatedAt)) / 864e5 : 0;
  if (daysOld > 7) tips.push(`Your Wise Old Man profile is ${Math.round(daysOld)} days old. Hit update so your gains count!`);
  view.tips = tips; onTips(tips);
}
async function group() {
  const id = config.get().wom.groupId;
  const g = await http(`${API}/groups/${id}`, { timeout: 15000 });
  const now = Date.now();
  view.members = (g?.memberships || []).map(m => {
    const days = Math.floor((now - Date.parse(m.createdAt)) / 864e5);
    const suggested = days >= 90 ? 'red topaz' : days >= 60 ? 'jade' : 'opal';
    const RANKS = ['opal', 'jade', 'red topaz']; const done = (store.get('clan.promoted', {})[m.player?.displayName] || {}).rank;
    const due = done && RANKS.indexOf(done) >= RANKS.indexOf(suggested) ? 'opal' : suggested; // already promoted: off the list until the next rank
    return { name: m.player?.displayName, type: m.player?.type, role: m.role, joined: m.createdAt, days, suggested: due, eligibleFor: suggested, promotedTo: done || null };
  }).sort((a, b) => b.days - a.days);
  // newly eligible since last check (month minimum, owner still decides by activity)
  const seen = store.get('wom.eligible', {});
  const fresh = [];
  for (const m of view.members) for (const [rank, d] of [['jade', 60], ['red topaz', 90]]) {
    const k = `${m.name}:${rank}`;
    if (m.days >= d && !seen[k]) { seen[k] = now; if (store.get('wom.init')) fresh.push(`${m.name} → ${rank}`); }
  }
  store.set('wom.eligible', seen); store.set('wom.init', true);
  view.promotions = fresh.length ? fresh : view.promotions;
  if (fresh.length) notify.say('nudge', 'Promotion check', `Now eligible (if they've been active): ${fresh.join(', ')}. Promote by hand in Discord.`, { category: 'clan', actions: [{ label: 'Open panel', id: 'open-panel' }] });
}
async function competitions() {
  const id = config.get().wom.groupId;
  const list = await http(`${API}/groups/${id}/competitions`, { timeout: 15000 });
  const now = Date.now();
  const relevant = (list || []).filter(c => Date.parse(c.endsAt) > now - 3 * 864e5).slice(0, 4);
  const out = [];
  for (const c of relevant) {
    let top = [], me = null, failed = false;
    try {
      const d = await http(`${API}/competitions/${c.id}`, { timeout: 15000 });
      const all = (d?.participations || []).sort((a, b) => (b.progress?.gained || 0) - (a.progress?.gained || 0));
      top = all.slice(0, 5).map(p => ({ name: p.player?.displayName, gained: p.progress?.gained || 0 }));
      // 0.16.0: how you did (a clue for your buddy when it's over and you took part)
      const rsn = String(config.get().owner?.rsn || '').toLowerCase().replace(/[_-]/g, ' '), i = all.findIndex(p => String(p.player?.username || p.player?.displayName || '').toLowerCase().replace(/[_-]/g, ' ') === rsn);
      if (i >= 0) me = { rank: i + 1, gained: all[i].progress?.gained || 0, of: all.length };
    } catch { failed = true; }
    const isSkill = !!IRON_SKILL_TIPS[c.metric];
    out.push({ id: c.id, title: c.title, metric: c.metric, kind: isSkill ? 'SOTW' : 'BOTW', startsAt: c.startsAt, endsAt: c.endsAt, top, me, failed,
      ongoing: Date.parse(c.startsAt) <= now && now <= Date.parse(c.endsAt), ended: now > Date.parse(c.endsAt) });
  }
  view.competitions = out;
  const crowned = store.get('wom.crowned', {});
  for (const c of out.filter(c => c.ended && c.top[0] && !crowned[c.id])) {
    crowned[c.id] = now;
    notify.say('event', `${c.kind} winner: ${c.top[0].name}!`, `${c.title} is over. Crown them: /temprole add @${c.top[0].name} 7d ${c.kind} Champion`, { category: 'events', actions: [{ label: 'Copy command', id: `copy:/temprole add @${c.top[0].name} 7d ${c.kind} Champion` }] });
  }
  store.set('wom.crowned', crowned);
}
async function achievements() {
  const id = config.get().wom.groupId;
  const list = await http(`${API}/groups/${id}/achievements?limit=20`, { timeout: 15000 });
  view.achievements = (list || []).map(a => ({ who: a.player?.displayName, name: a.name, at: a.createdAt }));
  const last = store.get('wom.lastAch', null);
  const newest = view.achievements.reduce((m, a) => Math.max(m, Date.parse(a.at) || 0), 0);
  if (last === null) { store.set('wom.lastAch', newest || Date.now()); return; }
  const fresh = view.achievements.filter(a => Date.parse(a.at) > last);
  for (const a of fresh.slice(0, 3)) notify.say('cheer', 'Clan milestone!', `${a.who}: ${a.name}. GZ!`, { category: 'clan', anim: 'hop' });
  if (newest > last) store.set('wom.lastAch', newest);
}
// each source by itself: one that works does not hide one that failed
async function safe(fn) { const k = fn.name; try { await fn(); delete view.errors[k]; view.got[k] = Date.now(); } catch (e) { view.errors[k] = `Wise Old Man: ${e.message}`; } view.error = Object.values(view.errors)[0] || null; }
async function tick() { view.grouped = !!config.get().wom.groupId; await safe(player); await safe(group); await safe(competitions); await safe(achievements); onView(view); }
function start(cb, tipsCb) { onView = cb; onTips = tipsCb; tick(); return setInterval(tick, 30 * 60e3); }

// Discohook JSON for next week's announcement, from the template in the Notion hub.
function draft({ kind = 'BOTW', n = 1, target = '', start = '', end = '', compId = '', banner = '' }) {
  const botw = kind === 'BOTW';
  const desc = botw
    ? `🗓️ **Starts:** ${start}\n⏰ **Time:** 8 PM Central\n🗓️ **Ends:** ${end} 8 PM Central\n\n*All members are challenged to compete for the highest Kill Count at ${target} throughout the week.*\n\n⚔️ Gear Up!\n💀 Chase Clogs!\n🎲 Pray to RNGesus!\n\nAll progress is being tracked via Wise Old Man.\n\n**Leaderboard:**\nhttps://wiseoldman.net/competitions/${compId}\n\n**Winner = Most ${target} killed in one week!**\n*Prize = temporary discord role showing your awesomeness*\n\n**Rules:**\n• You must be in the WOM group before the start time - please check you're included here: https://wiseoldman.net/groups\n• Late entries accepted.\n• Gains only count within the event window.\n\nGood luck Burrow`
    : `🗓️ **Starts:** ${start}\n⏰ **Time:** 8 PM Central\n🗓️ **Ends:** ${end} 8 PM Central\n\n*All members are challenged to gain the most ${target} XP this week.*\n\n🪓 Grind it out!\n📈 Watch those XP drops!\n☕ Bring snacks!\n\nAll progress is being tracked via Wise Old Man.\n\n**Leaderboard:**\nhttps://wiseoldman.net/competitions/${compId}\n\n**Winner = Most ${target} XP gained in one week!**\n*Prize = temporary discord role showing your awesomeness*\n\n**Rules:**\n• You must be in the WOM group before the start time: https://wiseoldman.net/groups\n• Late entries accepted.\n• Gains only count within the event window.\n\nGood luck Burrow`;
  const embed = { title: `${botw ? 'Boss' : 'Skill'} of the Week #${n} - ${target}!`, color: botw ? 5999658 : 4372611, description: desc };
  if (banner) embed.image = { url: banner };
  return JSON.stringify({ content: '@everyone', embeds: [embed] }, null, 2);
}
module.exports = { start, tick, view: () => view, draft };
