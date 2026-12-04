// Icons: Feather for app UI, X's Discord emojis for anything RuneScape. Emoji in the markup and in
// rendered templates are swapped automatically, so the rest of the panel can keep writing plain text.
(() => {
  const F = '../assets/feather/', E = '../assets/emoji/';
  // Feather names for everyday UI.
  const FEATHER = {
    '🏠': 'home', '🔔': 'bell', '🏡': 'home', '🎬': 'film', '📊': 'bar-chart-2', '📺': 'tv', '💡': 'zap', '🎯': 'target', '📜': 'file-text',
    '🎩': 'smile', '⚙️': 'settings', '🩹': 'life-buoy', '👋': 'users', '🧹': 'tool', '🧭': 'compass', '📝': 'edit-3',
    '⚠️': 'alert-triangle', '👑': 'award', '🎲': 'shuffle', '🎉': 'gift', '🍓': 'heart', '✋': 'thumbs-up', '💬': 'message-circle',
    '📈': 'trending-up', '✓': 'check', '✅': 'check-circle', '⬜': 'square', '🙋': 'inbox', '🛡️': 'shield', '📅': 'calendar',
    '🎫': 'tag', '🤖': 'cpu', '💾': 'save', '🩺': 'activity', '🐾': 'heart', '🔒': 'lock', '🎂': 'gift', '✕': 'x', '🏅': 'award',
    '🏆': 'award', '🥇': 'award', '🥈': 'award', '🥉': 'award', '▶': 'play', '⏸': 'pause', '🌐': 'globe', '🐢': 'clock', '📱': 'smartphone',
    '✌️': 'users', '🚫': 'slash', '🔎': 'search', '🔍': 'search', '🖼️': 'image', '🎧': 'headphones', '📶': 'wifi', '🐌': 'clock',
    '❓': 'help-circle', '📋': 'clipboard', '📦': 'package', '🍿': 'film', '⏬': 'download', '⬛': 'monitor', '😤': 'frown',
    '📣': 'volume-2', '🚪': 'log-in', '🔕': 'bell-off', '💀': 'crosshair', '🟣': 'star', '🌱': 'feather', '⚔️': 'shield', '⛏️': 'tool',
    '🔴': 'radio', '🗓️': 'calendar', '📌': 'map-pin', '🔊': 'volume-2', '✨': 'star', '❤️': 'heart', '🔧': 'tool', '📁': 'folder',
    '🔑': 'key', '📄': 'file-text', '⏰': 'clock', '🧪': 'droplet', '💤': 'moon',
    '☆': 'star', '★': 'star', '⟳': 'refresh-cw', '⏳': 'loader' // 0.16.0 consistency sweep
  };
  // RuneScape-flavoured spots use the server's own emoji art.
  const RS = {
    '💀': 'server/Slayer_Master_icon.png', '🟣': 'server/Collection_log_(dragon).png', '🌱': 'skill/Farming_icon.png',
    '🎯': 'server/Archery_target_icon.png', '📜': 'server/Quest_Speedrunning_world_icon.png', '📊': 'server/HiScores_icon.png',
    '📈': 'server/HiScores_icon.png', '🏡': 'server/House_portal_icon.png', '🏆': 'server/League_hall_icon.png', '🥇': 'server/League_hall_icon.png',
    '👑': 'clan-ranks/Clan_icon_-_Administrator.png', '🎲': 'server/Mega-rare_drop_table.png', '📅': 'server/Holiday_event_icon.png',
    '🎉': 'server/Holiday_event_icon.png', '💬': 'server/Chat-channel.png', '⚔️': 'server/Attack_style_icon.png', '⛏️': 'skill/Mining_icon.png',
    '🎫': 'server/Poll_booth_icon.png', '🛡️': 'skill/Defence_icon.png', '🏅': 'misc/Fire_cape.gif', '🗓️': 'server/Holiday_event_icon.png',
    '🚪': 'server/Edgeville_Home_Teleport_icon_(mobile).png', '📋': 'server/Achievement_Diaries_icon.png'
  };
  const STATUS = { '🟢': 'ok', '⚪': 'idle', '🔴': 'bad' }; // little coloured dots stay dots
  const keys = [...new Set([...Object.keys(FEATHER), ...Object.keys(RS), ...Object.keys(STATUS)])].sort((a, b) => b.length - a.length);
  const re = new RegExp('(' + keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')️?', 'g');
  const isRs = (el) => !!el.closest?.('.rs, #tab-clan, #tab-iron, #q-iron, #q-dc');
  const MEDAL = { '🥇': 'gold', '🥈': 'silver', '🥉': 'bronze' };
  function make(ch, rs, ctx) {
    if (STATUS[ch] && !(ch === '🔴' && ctx === 'nav')) { const s = document.createElement('span'); s.className = `sdot ${STATUS[ch]}`; return s; }
    if (rs && RS[ch]) { const i = document.createElement('img'); i.className = 'rsi'; i.src = E + RS[ch]; i.alt = ''; return i; }
    const n = FEATHER[ch]; if (!n) return null;
    const i = document.createElement('i'); i.className = 'fi' + (MEDAL[ch] ? ` ${MEDAL[ch]}` : '') + (ch === '✅' ? ' ok' : ch === '⚠️' ? ' warn' : '');
    i.style.setProperty('--fi', `url("${F}${n}.svg")`); return i;
  }
  function walk(root) {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (t) => (t.parentElement && /^(SCRIPT|STYLE|TEXTAREA|INPUT|OPTION|CODE|PRE)$/.test(t.parentElement.tagName)) || t.parentElement?.closest('.code,[contenteditable],.noicon') ? NodeFilter.FILTER_REJECT : (re.test(t.data) ? (re.lastIndex = 0, NodeFilter.FILTER_ACCEPT) : NodeFilter.FILTER_SKIP) });
    const hits = []; let t; while ((t = tw.nextNode())) hits.push(t);
    for (const node of hits) {
      const rs = isRs(node.parentElement), ctx = node.parentElement.closest('nav') ? 'nav' : '';
      const frag = document.createDocumentFragment(); let last = 0; re.lastIndex = 0; let m;
      while ((m = re.exec(node.data))) {
        const el = make(m[1], rs || node.parentElement.closest('nav [data-tab="clan"],nav [data-tab="iron"]'), ctx); if (!el) continue;
        if (m.index > last) frag.appendChild(document.createTextNode(node.data.slice(last, m.index)));
        frag.appendChild(el); last = m.index + m[0].length;
      }
      if (!last) continue;
      if (last < node.data.length) frag.appendChild(document.createTextNode(node.data.slice(last)));
      node.replaceWith(frag);
    }
  }
  window.iconize = walk;
  let queued = false;
  const mo = new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; mo.disconnect(); walk(document.body); mo.observe(document.body, { childList: true, subtree: true, characterData: true }); }); });
  const go = () => { walk(document.body); mo.observe(document.body, { childList: true, subtree: true, characterData: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  // Discord emoji images fall back to the local copy if the CDN can't be reached.
  document.addEventListener('error', (e) => { const i = e.target; if (i.tagName === 'IMG' && i.dataset.fallback && i.src !== i.dataset.fallback) { i.src = i.dataset.fallback; delete i.dataset.fallback; } }, true);
  window.discordEmoji = (id, fallback, cls = 'ico') => id ? `<img class="${cls}" src="https://cdn.discordapp.com/emojis/${id}.png?size=64" data-fallback="${fallback}" alt="">` : `<img class="${cls}" src="${fallback}" alt="">`;
})();
