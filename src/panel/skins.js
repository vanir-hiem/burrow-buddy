/* Skins: which ones there are, which one to show, and his bubble's colours. The panel and the phone get their colours from
   burrow-ui (data-bu-skin on <html>; Old School's are in src/skin-osrs.css), so CSS there uses --bu-* values.
   Shared by the panel (panel.html), the desktop window (renderer/index.html) and the phone (/skins.js). */
(function (root) {
  const SKINS = {
    classic:  { name: 'Burrow Classic', mode: 'dark', note: 'What you have now', sw: ['#1c1512', '#2c221d', '#e0a35a'] },
    dark:     { name: 'Dark',     mode: 'dark', sw: ['#151617', '#222324', '#e0a35a'] },
    sunrise:  { name: 'Sunrise',  mode: 'light', sw: ['#fff7ec', '#ffd3c0', '#c0601a'] },
    lilac:    { name: 'Lilac',    mode: 'light', accent: '#7a4fc4', sw: ['#fcfaff', '#e1d4f6', '#7a4fc4'] },
    dusk:     { name: 'Dusk',     mode: 'dark', accent: '#e0559f', sw: ['#3a1d3c', '#2a1d17', '#e0559f'] },
    midnight: { name: 'Midnight', mode: 'dark', accent: '#6fa8ff', sw: ['#1c2a4a', '#121418', '#6fa8ff'] },
    // 0.16.0: the game's own look. Stone and brown come from the colours here; the panel tiles and borders are the
    // interface sprites read from the player's own game cache (buddy.js adds them), so nothing from the game ships.
    // Glass: on Windows 11 the desktop shows through the window; elsewhere burrow-ui draws a backdrop (glass.js).
    glass:    { name: 'Glass', mode: 'dark', glass: true, note: 'See-through, over your desktop', sw: ['#5f7f9a', '#3a2a22', '#e0a35a'] },
    osrs:     { name: 'Old School', mode: 'dark', accent: '#ff981f', osrs: true, note: 'Panels from your game cache', sw: ['#3e3529', '#5a4c39', '#ff981f'] }
    // Light (solid) is on hold at X's request, 2026-12-02. Its entry was:
    // light: { name: 'Light', mode: 'light', H: 32, S: .30, sw: ['#f4efe8', '#ffffff', '#b36d1c'] }
  };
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
    if (sk.glass) return ['rgba(36,26,20,.62)', '#f6ead8', 'rgba(255,236,210,.30)', 'rgba(224,163,90,.95)', '#2a1a0e']; // 0.29.0: a frosted bubble (see #bubble in renderer/index.html, body.glass)
    if (sk.mode === 'light') return [sk.sw[0], '#2e2433', '#2e2433', sk.sw[2], '#ffffff'];
    if (sk.osrs) return ['#3e3529', '#ffff00', '#000000', '#5a4c39', '#ff981f'];
    return [id === 'dark' ? '#232425' : sk.sw[1], '#f2f2f2', id === 'dark' ? '#5a5c60' : sk.sw[2], sk.accent || '#e0a35a', '#1a1a1a'];
  }

  root.BBSkin = { SKINS, effective, drawn, bubble };
})(typeof window !== 'undefined' ? window : globalThis);
