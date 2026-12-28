const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '../src/panel', f), 'utf8');
const html = read('panel.html'), page = html.slice(html.indexOf('id="tab-settings"'), html.indexOf('</main>'));
const OWN = ['settings-fold.js', 'settings.js', 'accounts.js', 'claude.js', 'phone-settings.js'];

test('Settings keeps its tabs and folds, in order', () => {
  const sets = [...page.matchAll(/id="set-(\w+)" data-name="([^"]+)"([^>]*)/g)].map((m) => [m[1], m[2], m[3].includes('data-owner')]);
  assert.deepStrictEqual([...page.matchAll(/data-set="(\w+)"/g)].map((m) => m[1]), sets.map((s) => s[0]));
  assert.deepStrictEqual(sets, [['general', 'General', false], ['appearance', 'Appearance', false], ['osrs', 'OSRS', false], ['alerts', 'Alerts', false], ['conn', 'Connections', true], ['claude', 'Claude', true]]);
  assert.deepStrictEqual([...page.matchAll(/data-fold="(\w+)" data-name="([^"]+)"/g)].map((m) => `${m[1]}: ${m[2]}`), ['setup: Finish setting up', 'tray: Tray and window', 'links: Where links open', 'updates: Updates', 'project: Project folder', 'backups: Backups', 'errs: Problems and help', 'about: About', 'skin: Look', 'dock: Sidebar or dock', 'look: The thread', 'move: Movement', 'text: Text', 'pics: Your own pictures', 'accounts: Your accounts', 'stats: Where your stats come from', 'clanlink: Clan link', 'pages: Today and Clan pages', 'reminders: Reminders and limits', 'quiet: Quiet hours', 'ntfy: Phone alerts', 'apps: Burrow apps', 'friends: Friends’ link', 'restarts: Restarts', 'discord: Discord and Notion', 'twitch: Twitch', 'phone: Phone', 'claude: Claude']);
});
test('every connection still has its row', () => {
  assert.deepStrictEqual([...page.matchAll(/data-conns="([^"]+)"/g)].flatMap((m) => m[1].split(' ')).sort(), ['achievementsWebhook', 'announceWebhook', 'backups', 'bazarr', 'butlerWebhook', 'discord', 'eventsWebhook', 'githubToken', 'jellyfin', 'jellyseerr', 'notion', 'ntfy', 'project', 'prowlarr', 'pvmWebhook', 'qbittorrent', 'radarr', 'rulesWebhook', 'runelite', 'skillingWebhook', 'sonarr', 'temple', 'twitchClientId', 'twitchSecret', 'uptimerobot', 'wishlist', 'wom', 'womCode']);
});
test('a secret never goes into the page as text', () => {
  for (const f of [...OWN, 'panel.js', 'buddy.js']) for (const [tag] of read(f).matchAll(/<input[^>]*type="password"[^>]*>/g)) assert.doesNotMatch(tag, /\bvalue=/, f);
});
test('a pressed button in Settings stays reachable while it works, and questions use the app\'s own sheet', () => {
  for (const f of OWN) { const t = read(f); assert.doesNotMatch(t, /\.disabled\s*=/, f); assert.doesNotMatch(t, /\bconfirm\(/, f); }
});
test('no pictures drawn with letters, and no long dashes, in Settings', () => {
  for (const f of OWN) assert.doesNotMatch(read(f).replace(/^\s*\/\/.*$/gm, ''), /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u2014\u25BE\u23F1]/u, f);
  assert.doesNotMatch(page.replace(/<!--.*?-->/gs, ''), /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u2014]/u);
});
