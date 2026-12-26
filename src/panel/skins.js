/* Skins: which ones there are, which one to show, and his bubble's colours. The panel and the phone get their colours from
   burrow-ui (data-bu-skin on <html>; Old School's are in src/skin-osrs.css), so CSS there uses --bu-* values.
   Shared by the panel (panel.html), the desktop window (renderer/index.html) and the phone (/skins.js). */
(function (root) {
  const SKINS = {
    burrow:   { name: 'Burrow',   mode: 'dark',  note: 'Dark and warm', sw: ['#1c1512', '#2b211b', '#e0a35a'] },
    daylight: { name: 'Daylight', mode: 'light', H: 40, S: .2, note: 'Its light sister', accent: '#8a4f00', sw: ['#f7f4ee', '#fffdf8', '#8a4f00'] },
    classic:  { name: 'Burrow Classic', mode: 'dark', note: 'The first one, a little lighter', sw: ['#1c1512', '#2c221d', '#e0a35a'] },
    dark:     { name: 'Dark',     mode: 'dark',  H: 220, S: .04, sw: ['#151617', '#222324', '#e0a35a'] },
    sunrise:  { name: 'Sunrise',  mode: 'light', H: 22,  S: .55, grad: 'linear-gradient(160deg,#fff7ec 0%,#ffe6d2 55%,#ffd3c0 100%)', side: 'rgba(255,240,226,.55)', sw: ['#fff7ec', '#ffd3c0', '#c0601a'] },
    lilac:    { name: 'Lilac',    mode: 'light', H: 262, S: .32, grad: 'linear-gradient(160deg,#fcfaff 0%,#eee6fb 55%,#e1d4f6 100%)', side: 'rgba(244,238,253,.6)', accent: '#7a4fc4', sw: ['#fcfaff', '#e1d4f6', '#7a4fc4'] },
    dusk:     { name: 'Dusk',     mode: 'dark',  H: 318, S: .20, grad: 'linear-gradient(160deg,#3a1d3c 0%,#2b1b26 50%,#2a1d17 100%)', side: 'rgba(20,10,18,.45)', accent: '#e0559f', sw: ['#3a1d3c', '#2a1d17', '#e0559f'] },
    midnight: { name: 'Midnight', mode: 'dark',  H: 222, S: .32, grad: 'linear-gradient(160deg,#1c2a4a 0%,#151d2e 50%,#121418 100%)', side: 'rgba(8,12,22,.45)', accent: '#6fa8ff', sw: ['#1c2a4a', '#121418', '#6fa8ff'] },
    // 0.16.0: the game's own look. Stone and brown come from the colours here; the panel tiles and borders are the
    // interface sprites read from the player's own game cache (buddy.js adds them), so nothing from the game ships.
    // Glass: the panel lays it over one of BACKS (glass.css, glass.js).
    glass:    { name: 'Glass', mode: 'dark', glass: true, note: 'Over a gradient you pick', sw: ['#5f7f9a', '#3a2a22', '#e0a35a'] },
    osrs:     { name: 'Old School', mode: 'dark', accent: '#ff981f', osrs: true, note: 'Panels from your game cache', sw: ['#3e3529', '#5a4c39', '#ff981f'] }
    // Light (solid) is on hold at X's request, 2026-12-02. Its entry was:
    // light: { name: 'Light', mode: 'light', H: 32, S: .30, sw: ['#f4efe8', '#ffffff', '#b36d1c'] }
  };
  const BACKS = { aurora: 'Aurora', sunset: 'Sunset', tide: 'Tide' }; // the gradients behind Glass, drawn in glass.css

  // Which skin to show: the chosen one, or the light/dark pick when following Windows.
  function effective(st = {}) {
    const pick = id => (SKINS[id] ? id : 'classic');
    if (st.follow) return pick(st.dark ? (st.dk || 'dark') : (st.lt || 'sunrise'));
    return pick(st.skin || 'classic');
  }

  // the same, but Glass with its effect switched off is drawn as Classic
  function drawn(st = {}) { const id = effective(st); return id === 'glass' && st.glassFx === false ? 'classic' : id; }

  // his speech bubble: [background, text, border, button, button text]. Off = always the cream one.
  const CREAM = ['#fff7e6', '#4a3320', '#4a3320', '#4a3320', '#fff7e6'];
  function bubble(id, follows = true) {
    const sk = SKINS[id];
    if (!follows || !sk || id === 'classic') return CREAM;
    if (id === 'burrow') return ['#2b211b', '#f6ead8', '#635549', '#e0a35a', '#24160a'];
    if (sk.glass) return ['rgba(36,26,20,.62)', '#f6ead8', 'rgba(255,236,210,.30)', 'rgba(224,163,90,.95)', '#2a1a0e']; // 0.27.0: a frosted bubble (see #bubble in renderer/index.html, body.glass)
    if (sk.mode === 'light') return [sk.sw[0], '#2e2433', '#2e2433', sk.accent || '#915716', '#ffffff'];
    if (sk.osrs) return ['#3e3529', '#ffff00', '#000000', '#5a4c39', '#ff981f'];
    return [id === 'dark' ? '#232425' : sk.sw[1], '#f2f2f2', id === 'dark' ? '#5a5c60' : sk.sw[2], sk.accent || '#e0a35a', '#1a1a1a'];
  }

  root.BBSkin = { SKINS, BACKS, effective, drawn, bubble };
})(typeof window !== 'undefined' ? window : globalThis);
