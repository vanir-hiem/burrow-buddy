// Your Clan Discord: a read-only bot (its own token) that tells the app when things happen.
// Needs these Privileged Gateway Intents switched on in the Discord Developer Portal: Server Members, Message Content, Presence.
const config = require('../core/config');
const notify = require('../core/notify');
const store = require('../core/store');

let client = null, ready = false, guild = null;
const view = { connected: false, error: null, lastGeneral: null, botsOffline: [], bots: null, events: [], memberCount: null, online: null, joinsWeek: [], modQueue: [] };
// Things a mod should look at: ticket activity and mod-log hits from the last 2 days.
function modItem(kind, text, url, key) { view.modQueue = [{ kind, key, text: String(text).replace(/\s+/g, ' ').slice(0, 140), url, t: Date.now() }, ...view.modQueue.filter(x => Date.now() - x.t < 2 * 864e5 && (!key || x.key !== key))].slice(0, 8); store.set('dc.modQueue', view.modQueue); }
function stats() {
  if (guild) view.online = guild.members.cache.filter(m => !m.user.bot && m.presence && m.presence.status !== 'offline').size;
  // offline is only told to us when it changes; a watched bot that was away before the app started is found here
  if (guild) { const watch = config.get().discord.watchBots, on = guild.members.cache.filter(m => m.user.bot && m.presence && m.presence.status !== 'offline'); view.bots = { of: watch.length, seen: watch.filter(b => on.some(m => [m.displayName, m.user.username].some(n => n.toLowerCase() === b.toLowerCase()))).length }; }
  view.joinsWeek = store.readLog(Date.now() - 7 * 864e5).filter(e => e.type === 'dc.join').map(e => ({ who: e.who, t: e.t }));
  view.modQueue = (view.modQueue.length ? view.modQueue : store.get('dc.modQueue', [])).filter(x => Date.now() - x.t < 2 * 864e5);
}
let onView = () => {};
const offlineSince = new Map();

async function start(cb) {
  onView = cb;
  const token = config.secret('discord');
  if (!token) { view.error = 'Add a bot token in Settings to turn on Discord alerts.'; onView(view); return; }
  let D;
  try { D = require('discord.js'); } catch { view.error = 'discord.js is not installed yet (run start.bat once to install).'; onView(view); return; }
  const { Client, GatewayIntentBits, Partials, Events } = D;
  client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent,
      GatewayIntentBits.GuildPresences, GatewayIntentBits.GuildScheduledEvents],
    partials: [Partials.GuildMember]
  });
  const c = () => config.get().discord;
  const owner = () => guild?.ownerId;

  client.once(Events.ClientReady, async () => {
    ready = true; view.connected = true; view.error = null;
    guild = await client.guilds.fetch(c().guildId).catch(() => null);
    if (!guild) { view.error = 'The bot is not in Your Clan yet. Invite it with the link in Settings.'; onView(view); return; }
    await guild.members.fetch().catch(() => {});
    view.memberCount = guild.memberCount;
    try {
      const gen = await guild.channels.fetch(c().generalChannel);
      const last = (await gen.messages.fetch({ limit: 1 })).first();
      if (last) { view.lastGeneral = last.createdTimestamp; store.set('dc.lastGeneral', last.createdTimestamp); }
    } catch {}
    await refreshEvents();
    try { const me = guild.members.cache.get(owner()); if (me?.presence) require('../core/character').presence(me.presence.activities); } catch {}
    stats(); onView(view);
  });
  client.on(Events.GuildMemberAdd, (m) => {
    if (m.guild.id !== c().guildId) return;
    notify.say('event', 'New member in Your Clan', `${m.user.username} just joined! Say hi.`, { category: 'discord', anim: 'hop' });
    store.log('dc.join', { who: m.user.username }); view.memberCount = m.guild.memberCount; onView(view);
  });
  client.on(Events.GuildMemberRemove, (m) => {
    if (m.guild.id !== c().guildId) return;
    notify.say('info', 'Member left', `${m.user?.username || 'Someone'} left Your Clan.`, { category: 'discord' });
    store.log('dc.leave', { who: m.user?.username }); view.memberCount = m.guild.memberCount; onView(view);
  });
  client.on(Events.GuildMemberUpdate, (before, after) => {
    const name = c().homiesRoleName.toLowerCase();
    const had = before.roles?.cache?.some(r => r.name.toLowerCase() === name);
    const has = after.roles.cache.some(r => r.name.toLowerCase() === name);
    if (!had && has) { notify.say('event', 'New homie!', `${after.user.username} finished onboarding and got the homies role.`, { category: 'discord' }); store.log('dc.homie', { who: after.user.username }); }
  });
  client.on(Events.MessageCreate, (msg) => {
    if (!msg.guild || msg.guild.id !== c().guildId) return;
    const ch = msg.channel?.name || '';
    if (msg.channel.id === c().generalChannel && !msg.author.bot) { view.lastGeneral = msg.createdTimestamp; store.set('dc.lastGeneral', msg.createdTimestamp); }
    store.log('dc.msg', { ch });
    if (owner() && msg.mentions.users.has(owner()) && msg.author.id !== owner()) {
      notify.say('event', `${msg.author.username} mentioned you in #${ch}`, (msg.content || '').replace(/<@!?\d+>/g, '@you').slice(0, 140) || '(no text)', { category: 'discord' });
    }
    if (ch === c().ticketsChannelName || (msg.channel.isThread?.() && msg.channel.parent?.name === c().ticketsChannelName)) {
      if (!msg.author.bot || msg.embeds.length) modItem('ticket', `#${ch}: ${msg.content || msg.embeds[0]?.title || ''}`, msg.url, msg.channel.id);
      if (!msg.author.bot || msg.embeds.length) notify.say('event', 'New ticket activity', `#${ch}: ${(msg.content || msg.embeds[0]?.title || '').slice(0, 120)}`, { category: 'discord', key: `ticket:${msg.channel.id}`, cooldownMin: 10 });
    }
    if (ch === c().logChannelName && msg.author.bot) {
      const text = [msg.content, ...msg.embeds.map(e => `${e.title || ''} ${e.description || ''}`)].join(' ');
      if (/automod|deleted|banned|kicked|muted|timed out|warn/i.test(text)) modItem('modlog', text, msg.url);
      if (/automod|deleted|banned|kicked|muted|timed out|warn/i.test(text)) notify.say('info', 'Moderation log', text.replace(/\s+/g, ' ').slice(0, 160), { category: 'discord', key: 'modlog', cooldownMin: 2 });
    }
    if (ch === c().streamAlertsChannelName && /pingcord/i.test(msg.author.username)) store.set('dc.lastPingcord', Date.now());
    // 0.22.0 Intake: drop and achievement posts in the channels ticked in Clan > Intake become clan records
    if (!msg.author.bot || msg.embeds.length || msg.webhookId) {
      const pics = [...msg.attachments.values()].filter(x => /^image\//.test(x.contentType || '') || /\.(png|jpe?g)$/i.test(x.name || '')).map(x => ({ name: x.name, url: x.url, size: x.size }));
      const text = [msg.content, ...msg.embeds.map(e => [e.title, e.description, ...(e.fields || []).map(f => `${f.name} ${f.value}`)].filter(Boolean).join(' '))].filter(Boolean).join(' ');
      require('../core/intake').fromDiscord({ msgId: msg.id, at: msg.createdTimestamp, url: msg.url, channel: ch, author: msg.member?.displayName || msg.author.globalName || msg.author.username, authorUser: msg.author.username, authorExact: !!msg.member?.nickname, text, pictures: pics }).catch(() => {});
    }
  });
  client.on(Events.PresenceUpdate, (_old, p) => {
    // 0.12.0: your own status (RuneLite's Discord plugin) drives your character's time, levels and animations
    if (p.userId === owner() && p.guild?.id === c().guildId) { try { require('../core/character').presence(p.activities); } catch {} }
    const m = p.member; if (!m?.user?.bot || p.guild?.id !== c().guildId) return;
    const name = m.displayName || m.user.username;
    if (!c().watchBots.some(b => b.toLowerCase() === name.toLowerCase() || b.toLowerCase() === m.user.username.toLowerCase())) return;
    if (p.status === 'offline') offlineSince.set(name, offlineSince.get(name) || Date.now()); else { offlineSince.delete(name); notify.resolve(`bot:${name}`, 'back online.'); }
  });
  client.on(Events.Error, (e) => { view.error = e.message; onView(view); });
  client.on(Events.ShardDisconnect, () => { view.connected = false; onView(view); });
  client.on(Events.ShardResume, () => { view.connected = true; view.error = null; onView(view); });

  try { await client.login(token); }
  catch (e) { view.error = /disallowed intents/i.test(e.message) ? 'Turn on the 3 Privileged Gateway Intents for your bot in the Discord Developer Portal (Server Members, Presence, Message Content).' : `Discord login failed: ${e.message}`; onView(view); return; }

  setInterval(checks, 5 * 60e3);
}

async function refreshEvents() {
  if (!guild) return;
  try {
    const evs = await guild.scheduledEvents.fetch();
    view.events = [...evs.values()].map(e => ({ id: e.id, name: e.name, start: e.scheduledStartTimestamp, end: e.scheduledEndTimestamp, status: e.status }))
      .filter(e => (e.end || e.start) > Date.now() - 864e5).sort((a, b) => a.start - b.start);
  } catch {}
}

async function checks() {
  if (!ready || !guild) return;
  // bots offline > 5 minutes
  for (const [name, since] of offlineSince) if (Date.now() - since > 5 * 60e3) notify.problem(`bot:${name}`, `${name} is offline`, 'That Discord bot has been offline for a few minutes.', []);
  view.botsOffline = [...offlineSince.keys()];
  stats(); onView(view);
  // event reminders (BOTW/SOTW etc.)
  await refreshEvents();
  const reminded = store.get('dc.reminded', {});
  for (const e of view.events) {
    for (const [what, at] of [['start', e.start], ['end', e.end]]) {
      if (!at) continue; const k = `${e.id}:${what}`; const left = at - Date.now();
      if (left > 0 && left < 60 * 60e3 && !reminded[k]) {
        reminded[k] = Date.now();
        notify.say('event', `${e.name} ${what === 'start' ? 'starts' : 'ends'} in ${Math.round(left / 60e3)} min`, what === 'end' ? 'Get ready to crown the champion with /temprole (the panel has the command ready).' : 'Pre-hype it in #pvm or #skilling?', { category: 'events', actions: [{ label: 'Open panel', id: 'open-panel' }] });
      }
    }
  }
  store.set('dc.reminded', reminded);
  // quiet server nudge, at most once a day, in the evening
  const last = view.lastGeneral || store.get('dc.lastGeneral', null);
  const h = new Date().getHours();
  if (last && Date.now() - last > config.get().discord.quietDays * 864e5 && h >= 17 && h <= 21) {
    notify.say('nudge', 'Your Clan is quiet', `#general has been silent for ${Math.round((Date.now() - last) / 864e5)} days. Bankstanding social, clan photo or a mini bingo? Even a "what's everyone grinding?" post helps.`, { key: 'quietserver', cooldownMin: 20 * 60, category: 'discord' });
  }
  onView(view);
}
function view_() { return view; }
// 0.16.0 Clan link: a member's RuneLite status (only that part), for their own Burrow Buddy, and the buddy board.
const RL = /runelite|old ?school|runescape/i;
function rlOf(m) { const a = (m?.presence?.activities || []).find(x => RL.test(x.name || '')); return a ? { details: String(a.details || '').slice(0, 120), state: String(a.state || '').slice(0, 120) } : null; }
function presenceOf(name) {
  if (!guild) return null; const n = String(name || '').toLowerCase().replace(/^@/, '');
  const m = guild.members.cache.find(x => !x.user.bot && (x.user.username.toLowerCase() === n || (x.displayName || '').toLowerCase() === n || (x.user.globalName || '').toLowerCase() === n));
  return m ? { member: true, activity: rlOf(m) } : { member: false, activity: null };
}
// every minute: who is playing (RuneLite status), for the clan's buddy board
setInterval(() => {
  if (!ready || !guild) return;
  try { const link = require('../core/clanlink'), ch = require('../core/character');
    for (const m of guild.members.cache.values()) { if (m.user.bot) continue; const a = rlOf(m); if (!a) continue;
      const sk = /Training:\s*([A-Za-z]+)/i.exec(`${a.details} ${a.state}`)?.[1]?.toLowerCase();
      link.addBoard(m.displayName || m.user.username, sk && ch.SKILLS.includes(sk) ? sk : null); }
  } catch {}
}, 60e3);
// Reads a channel's recent messages, oldest first (the bot only needs View Channel + Read Message History).
async function readChannel(channelId, limit = 30) {
  if (!ready || !client) throw new Error('The Discord bot isn\'t connected yet. Add its token in Settings and give it a minute.');
  const ch = await client.channels.fetch(channelId).catch(() => null);
  if (!ch) throw new Error('The bot can\'t see that channel. Give the bot View Channel and Read Message History there.');
  const msgs = [...(await ch.messages.fetch({ limit })).values()].sort((a, b) => a.createdTimestamp - b.createdTimestamp);
  return msgs.map(m => ({ id: m.id, at: m.createdTimestamp, authorId: m.author.id, author: m.author.username, bot: m.author.bot, webhookId: m.webhookId || null,
    content: m.content, embeds: m.embeds.map(e => e.toJSON()), attachments: [...m.attachments.values()].map(a => ({ url: a.url, name: a.name, type: a.contentType, size: a.size })),
    reactions: [...m.reactions.cache.values()].map(r => ({ emoji: r.emoji.id ? `<:${r.emoji.name}:${r.emoji.id}>` : r.emoji.name, count: r.count })) }));
}
// 0.22.0 the server's text channels, for Clan > Intake's channel list
function textChannels() { try { return guild ? [...guild.channels.cache.values()].filter(x => x.type === 0).sort((a, b) => a.rawPosition - b.rawPosition).map(x => x.name) : []; } catch { return []; } }
module.exports = { presenceOf, start, readChannel, textChannels, view: view_, inviteUrl: (appId) => `https://discord.com/oauth2/authorize?client_id=${appId}&scope=bot&permissions=66560` };
