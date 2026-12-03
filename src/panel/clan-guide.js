// Your Clan clan guide. Source: the "Your Clan: Discord Hub" Notion page.
// Images come from X's Discord folder (src/assets/clan).
window.CLAN = {
  art: '../assets/clan/',
  motto: 'Life is good here.',
  invite: 'https://discord.gg/your-invite',
  facts: [
    ['Clan chat', 'Your Clan (no requirements, anyone can join)'],
    ['Home world', '322'],
    ['Wise Old Man group', 'Set it in Settings'],
    ['Owner', 'You'],
    ['Community Mod', 'Not set yet'],
    ['Discord', '18+ only'],
    ['Weekly events', 'Boss of the Week + Skill of the Week, Sunday 8 PM Central to the next Sunday 8 PM']
  ],
  links: [
    ['Wise Old Man group', 'https://wiseoldman.net/groups', 'icons/wom.png'],
    ['Discohook (announcements)', 'https://discohook.app/', 'icons/poll.png'],
    ['Carl-bot dashboard', 'https://carl.gg/dashboard/000000000000000001', 'icons/robot.png'],
    ['Discord Hub in Notion', 'https://app.notion.com/p/00000000000000000000000000000001', 'icons/diary.png']
  ],

  // Gem ranks, lowest to highest. "how" is the plain-English way to earn it.
  ranks: [
    { id: 'opal', name: 'Opal', what: 'Burrow member', how: 'Everyone starts here.' },
    { id: 'jade', name: 'Jade', what: '2 month membership', how: 'At least 2 months in and still around.' },
    { id: 'red-topaz', name: 'Red Topaz', what: '3 month membership', how: 'At least 3 months in and still around.' },
    { id: 'sapphire', name: 'Sapphire', what: 'CC Moderator', how: 'Keeps the clan chat friendly. Your pick.' },
    { id: 'emerald', name: 'Emerald', what: 'Recruiter', how: 'Brings new people in and makes them feel welcome.' },
    { id: 'ruby', name: 'Ruby', what: 'Coordinator', how: 'Helps organise group trips and events.' },
    { id: 'diamond', name: 'Diamond', what: 'Helping Hand', how: 'Always answering questions and helping newer players.' },
    { id: 'dragonstone', name: 'Dragonstone', what: 'Event Organizer', how: 'Runs BOTW, SOTW, bingo and socials.' },
    { id: 'onyx', name: 'Onyx', what: 'PVM Instructor', how: 'Teaches bosses and raids. Patience of a Zulrah rotation.' },
    { id: 'zenyte', name: 'Zenyte', what: 'Community Moderator', how: 'Moderates the Discord as well as the clan chat.' }
  ],
  promoRules: [
    'The months are a minimum, not an automatic promotion. Being active is what decides it.',
    'Check once a month (Burrow Buddy reminds you on the first Saturday). The Members tab lists who is eligible.',
    'Change the rank in game: Clan settings → Members → pick the player → set the rank.',
    'Say congrats in Discord. People love seeing their name.'
  ],
  specialty: [
    { icon: 'icons/clog.png', name: 'Dragon Rank Clogger', how: '1,200+ collection log slots.' },
    { icon: 'icons/gm-ca.png', name: 'Zukker', how: 'Finished the Grandmaster combat achievements.' },
    { icon: 'icons/fire-cape.gif', name: 'BOTW Champion', how: 'Won Boss of the Week. Lasts 7 days.' },
    { icon: 'icons/thieving-cape.png', name: 'SOTW Champion', how: 'Won Skill of the Week. Lasts 7 days.' }
  ],
  // Real Discord emoji IDs (from the Notion hub's role/emoji table), shown straight from Discord.
  emoji: { opal: '000000000000000027', jade: '000000000000000029', 'red-topaz': '000000000000000026', sapphire: '000000000000000024', emerald: '000000000000000030', ruby: '000000000000000025', diamond: '000000000000000032', dragonstone: '000000000000000031', onyx: '000000000000000028', zenyte: '000000000000000003',
    'Burrow Master': '000000000000000038', Moderator: '000000000000000036', 'Community Mod': '000000000000000003', 'Burrow Bots': '000000000000000033',
    'Dragon Rank Clogger': '000000000000000012', Zukker: '000000000000000013', 'BOTW Champion': '000000000000000005', 'SOTW Champion': '000000000000000004',
    'Live Notification': '000000000000000034', Youtube: '000000000000000035', Ironman: '000000000000000047', 'Hardcore Ironman': '000000000000000046', 'Group Ironman': '000000000000000044', 'Ultimate Ironman': '000000000000000045', Main: '000000000000000043',
    'Skilling (SOTW)': '000000000000000004', 'Social (bankstanding, clan photos, minigames)': '000000000000000039', 'PVM (BOTW, bingo)': '000000000000000040', homies: '000000000000000042', divider: '000000000000000037' },
  selfRoles: [
    ['Notifications', [['Live Notification', 'icons/event.png'], ['Youtube', 'icons/hiscores.png']]],
    ['Playstyle', [['Ironman', 'skills/defence.png'], ['Hardcore Ironman', 'skills/hitpoints.png'], ['Group Ironman', 'skills/construction.png'], ['Ultimate Ironman', 'skills/thieving.png'], ['Main', 'skills/attack.png']]],
    ['Events', [['Skilling (SOTW)', 'skills/woodcutting.png'], ['Social (bankstanding, clan photos, minigames)', 'icons/chat.png'], ['PVM (BOTW, bingo)', 'skills/slayer.png']]]
  ],
  channels: [
    ['Burrow entrance', '#welcome, #rules-and-access, #get-roles, #introductions, #announcements, #stream-alerts'],
    ['OSRS', 'Burrow vc, music vc (Lofi Boy), #achievements, #wom-config'],
    ['Events', '#skilling, #social, #pvm (one per event role)'],
    ['IRL stuff', '#pics-of-ur-pet, #music-dump, #yt-recs'],
    ['Pokemon Bidoof', '#general, #updates, bidoof vc (Bidoof Fangame role + mods)'],
    ['Voice chats', 'throwbacks (RetroTV role + mods + Burrow_tv)'],
    ['Mod Chat', '12 staff channels incl. #mod-log, #log-channel, #tickets']
  ],
  greeting: 'hey {user}, welcome to Your Clan! We are happy to have you. Please add "Adventurer" in game to get access to the clan chat. Don\'t forget to set up Wise Old Man in #wom-config as well as linking your runelite screenshots in our #achievements channel. #get-roles for all your role needs.',
  onboarding: 'Onboarding is on (since 28 Nov 2026). New people agree to the rules and 18+, pick what brought them (OSRS, Bidoof Fangame, RetroTV), choose stream pings, then pick their account type and event pings. Reacting under the rules in #rules-and-access gives the homies role.',

  // Weekly events
  eventSteps: [
    'Pick a boss and a skill. Rotate so ironmen and mains both have a shot.',
    'On Wise Old Man, open your group → Competitions → New. Use Sunday 8 PM Central to the next Sunday 8 PM.',
    'Copy the competition ID (the number in its web address).',
    'Fill in the form below and press "Make Discohook JSON". Paste it into Discohook and send it with the burrow butler webhook.',
    'Make a Discord Scheduled Event with the same times so people get a reminder.',
    'When it ends, Burrow Buddy tells you the winner. Press "Copy crown command" and paste it in Discord.'
  ],
  crown: '/temprole add @winner 7d BOTW Champion',
  bossIdeas: ['barrows-brothers', 'vorkath', 'hydra', 'zalcano', 'tempoross', 'hespori', 'herbiboar', 'kree-arra', 'nex'],
  skillIdeas: ['thieving', 'agility', 'hunter', 'fishing', 'woodcutting', 'mining', 'runecraft', 'farming', 'sailing'],

  // Rules shown to members
  rules: [
    'Be kind to one another.',
    'We all deserve to sit back and enjoy our favorite hobbies at the end of the day. Work together to build a community that allows that.',
    'You don\'t have to be in the OSRS clan (or play RuneScape at all) to be part of the server. Just know what we do here.',
    'You must be 18 or older.',
    'No discriminatory or bigoted language.',
    'We love active participation. Ranks come from it, whether that\'s planning events or just hanging out and welcoming new people.',
    'Don\'t share anyone\'s personal info without their consent.'
  ],
  chain: [
    ['administrator', 'Burrow Master', 'Clan owner. That\'s you.'],
    ['deputy-owner', 'Moderator', 'Recruits and manages the clan and Discord. Nobody yet, good spot for someone trusted.'],
    ['zenyte', 'Community Mod', 'Moderates the Discord. Pick someone you trust.'],
    ['icons/robot', 'Burrow Bots', 'Helpful little robots.']
  ],
  // What to do when something happens. Same "pick what you see" style as The Burrow tab.
  modHelp: [
    { icon: '🚫', title: 'Someone posted a scam or bad link', steps: ['Delete the message (right-click → Delete Message).', 'Time them out for a day (right-click their name → Timeout).', 'If it was a hacked account, kick them and DM them to rejoin once they\'ve secured it.'], tip: 'Carl-bot already blocks Discord invites to other servers. Turning on the link filter below stops most of these before you see them.' },
    { icon: '😤', title: 'Two members are arguing', steps: ['Post a calm "let\'s take a breather" in the channel.', 'If it keeps going, give both a short timeout (10 minutes is plenty).', 'Talk to each one in DMs later. Usually it\'s a misunderstanding.'] },
    { icon: '📣', title: 'Someone is spamming or mass-pinging', steps: ['Timeout first, ask questions later.', 'Use Carl-bot to clean up: type /purge user @name 50 in that channel.', 'Turn on the mention-spam rule below so it can\'t happen again.'] },
    { icon: '🚪', title: 'A new person can\'t see any channels', steps: ['They need to react with the clan emoji under the rules in #rules-and-access. That gives the homies role.', 'If they did, check they got the role (right-click them → Roles).', 'Still stuck? Give the role by hand.'] },
    { icon: '🔕', title: 'Stream alerts didn\'t post', steps: ['Open Pingcord\'s dashboard and check the Twitch alert is still on #stream-alerts.', 'Make sure Pingcord still has permission to post there.', 'The Stream tab shows whether Burrow Buddy saw you go live.'] },
    { icon: '👑', title: 'BOTW/SOTW winner needs their crown', steps: ['Go to the Events tab. When a competition ends there is a "Copy crown command" button.', 'Paste it in any channel. Carl-bot removes the role after 7 days on its own.'], tip: 'Never give champion roles by hand. They won\'t come off.' }
  ],
  automod: [
    ['Bad invites', 'any', 'Delete message', 'on', 'Already working. Keep it.'],
    ['Mention spam', '5 mentions in 10 s', 'Delete + mute', 'off', 'Classic raid and spam-bot pattern.'],
    ['Spam', '6 messages in 5 s', 'Delete message', 'off', 'Stops floods without punishing excited chatter.'],
    ['Attachment spam', '4 files in 10 s', 'Delete message', 'off', 'Pet pics are fine, image floods are not.'],
    ['Bad links', 'Blacklist, 1 link', 'Delete message', 'off', 'Add fake Jagex login and "free bond" scam sites as they show up.'],
    ['Bad words', 'any', 'Delete message', 'off', 'Enforces rule 5. Slurs and hate only, swearing is fine.'],
    ['Warn threshold', '3 warnings', 'Mute', 'off', 'Escalates after staff use !warn.'],
    ['Caps', '70% or off', 'Delete message', 'off', 'Optional. Off is fine for a cozy server.']
  ],
  automodFirst: [
    'Make a "Muted" role (Send Messages, Add Reactions and Speak turned off) and pick it as the mute role. Right now there is none, so "mute" does nothing.',
    'Allowed roles: add Community Mod and Moderator so staff never get caught.',
    'Allowed channels: add the Mod Chat category and #commands.',
    'Turn on "Delete scary files".'
  ],
  automodHow: 'Everything is switched on in Carl-bot but only Bad invites has settings, so the rest do nothing yet. Open carl.gg → Automod and copy the numbers below. Discord\'s own AutoMod (Server Settings → Safety Setup) is already on as a backup.',
  bots: [
    { icon: 'icons/robot.png', name: 'Carl-bot ("burrow bot")', job: 'Welcomes and says goodbye, reaction roles, temporary champion roles, automod.', url: 'https://carl.gg/dashboard/000000000000000001' },
    { icon: 'icons/event.png', name: 'Pingcord', job: 'Posts Twitch and YouTube alerts in #stream-alerts (free plan).' },
    { icon: 'icons/wom.png', name: 'Wise Old Man', job: 'Tracks everyone\'s XP and boss kills and runs the BOTW/SOTW competitions.', url: 'https://wiseoldman.net/groups' },
    { icon: 'icons/poll.png', name: 'Discohook ("burrow butler")', job: 'Sends the fancy embeds (Get Roles, Ranking System, BOTW posts) through the burrow butler webhook.', url: 'https://discohook.app/' },
    { icon: 'icons/diary.png', name: 'FormBot', job: 'Applications and forms.' },
    { icon: 'icons/flag.png', name: 'EazyAutodelete', job: 'Cleans up old messages in busy channels.' },
    { icon: 'icons/pub.png', name: 'Lofi Boy', job: 'Music in voice chat.' },
    { icon: 'icons/compass.png', name: 'Burrow_tv', job: 'The 24/7 Throwbacks stream in Discord.' },
    { icon: 'fun/capybara.gif', name: 'Burrow Buddy', job: 'Reads along quietly and tells you what happened. Never posts.' }
  ],
  todo: [
    ['Slim down Mod Chat', '12 channels for a small team. Merge #admin-notes, #organization and #embeds, and #mod-log with #log-channel.'],
    ['Check what each bot is allowed to do', '9 bots. Only Carl-bot needs Manage Roles, and none need Administrator.'],
    ['Fix the Twitch / Live Notification role mix-up', 'Pingcord pings @Live Notification but #get-roles shows it as "Twitch".'],
    ['Make #pics-of-ur-pet a Media channel', 'Gallery view, pictures only, no automod needed.'],
    ['Post a "we\'re back" message in #announcements', 'Last post was 10 Oct. Even a short events plan wakes up the 17 homies.']
  ],
  quick: [
    ['Turn on Carl-bot sticky roles', 'People who leave and come back keep homies and their gem rank.'],
    ['Make the Playstyle reaction role "unique"', 'You\'re Ironman or Main, not both. Unique mode swaps it automatically. (Ironman supremacy, obviously.)'],
    ['Move or DM the welcome message', '#welcome is hidden until someone has homies, so new people never see their own greeting.'],
    ['Set verification to Medium or High', 'Stops throwaway accounts posting right away. Safety Setup in Server Settings.'],
    ['Check the role order', 'Carl-bot\'s role has to sit above every role it hands out, or reaction roles fail silently.']
  ],
  done: ['Onboarding questions', 'Rules + homies reaction gate', 'Weekly BOTW/SOTW with WOM', 'Champion temp roles', 'Pingcord stream alerts', 'Announcement webhook']
};
