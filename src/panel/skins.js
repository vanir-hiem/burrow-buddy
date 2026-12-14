/* Skins (0.10.0): colour themes for the panel, the tray popover, his bubble and the phone view.
   A skin is a set of colours. Burrow Classic is the original stylesheet, untouched. Every other skin is
   made by re-colouring the page's stylesheets as they load: Classic's warm-brown greys move to the skin's
   hue and lightness, the amber accent can be swapped, and light skins flip dark surfaces to light ones.
   So any style added later is skinned too, with no colour list to keep in sync.
   Shared by the panel (panel.html), the desktop window (renderer/index.html) and the phone (/skins.js). */
(function (root) {
  const SKINS = {
    classic:  { name: 'Burrow Classic', mode: 'dark', note: 'What you have now', sw: ['#1c1512', '#2c221d', '#e0a35a'] },
    dark:     { name: 'Dark',     mode: 'dark',  H: 220, S: .04, sw: ['#151617', '#222324', '#e0a35a'] },
    sunrise:  { name: 'Sunrise',  mode: 'light', H: 22,  S: .55, grad: 'linear-gradient(160deg,#fff7ec 0%,#ffe6d2 55%,#ffd3c0 100%)', side: 'rgba(255,240,226,.55)', sw: ['#fff7ec', '#ffd3c0', '#c0601a'] },
    lilac:    { name: 'Lilac',    mode: 'light', H: 262, S: .32, grad: 'linear-gradient(160deg,#fcfaff 0%,#eee6fb 55%,#e1d4f6 100%)', side: 'rgba(244,238,253,.6)', accent: '#7a4fc4', sw: ['#fcfaff', '#e1d4f6', '#7a4fc4'] },
    dusk:     { name: 'Dusk',     mode: 'dark',  H: 318, S: .20, grad: 'linear-gradient(160deg,#3a1d3c 0%,#2b1b26 50%,#2a1d17 100%)', side: 'rgba(20,10,18,.45)', accent: '#e0559f', sw: ['#3a1d3c', '#2a1d17', '#e0559f'] },
    midnight: { name: 'Midnight', mode: 'dark',  H: 222, S: .32, grad: 'linear-gradient(160deg,#1c2a4a 0%,#151d2e 50%,#121418 100%)', side: 'rgba(8,12,22,.45)', accent: '#6fa8ff', sw: ['#1c2a4a', '#121418', '#6fa8ff'] },
    // 0.16.0: the game's own look. Stone and brown come from the colours here; the panel tiles and borders are the
    // interface sprites read from the player's own game cache (buddy.js adds them), so nothing from the game ships.
    // 0.28.0: Liquid Glass. Classic's colours under frosted glass, with your Space behind it (panel only: glass.css + glass.js).
    glass:    { name: 'Glass', mode: 'dark', glass: true, note: 'See-through, over your Space', sw: ['#5f7f9a', '#3a2a22', '#e0a35a'] },
    osrs:     { name: 'Old School', mode: 'dark', H: 36, S: .2, accent: '#ff981f', osrs: true, note: 'Panels from your game cache', sw: ['#3e3529', '#5a4c39', '#ff981f'] }
    // Light (solid) is on hold at X's request, 2026-12-02. Its entry was:
    // light: { name: 'Light', mode: 'light', H: 32, S: .30, sw: ['#f4efe8', '#ffffff', '#b36d1c'] }
  };
  const CLASSIC_ACCENT = [224, 163, 90];
  const LIGHT_EXACT = { 'ffff00': '#8a6200', 'ff981f': '#b4530a', '00ff00': '#1d7a1d', 'fe2': '#8a6200', 'ffee22': '#8a6200' };

  const hex2rgb = (h) => { if (h.length <= 4) h = [...h].map(c => c + c).join(''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1]; };
  function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0;
    if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, s, l, d]; }
  function hsl2rgb(h, s, l) { const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)]; }
  const lum = (r, g, b) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const out = (r, g, b, a) => a < 1 ? `rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})` : '#' + [r, g, b].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
  // dark surfaces -> light surfaces (cards end up lighter than the page), borders a bit darker, text dark
  const lightL = L => L <= .17 ? Math.min(.995, .93 + (L - .09) * .9) : L <= .35 ? .86 - (L - .17) * .9 : Math.max(.08, 1.05 - L);

  function mapRGB(r, g, b, a, sk, raw) {
    const [h, s, l, d] = rgb2hsl(r, g, b);
    if (d < .02 && (l < .03 || l > .97)) { if (sk.mode === 'light' && l < .03 && a < 1) return out(r, g, b, a * .35); return null; } // pure black/white stay
    if (sk.mode === 'light' && raw && LIGHT_EXACT[raw]) return LIGHT_EXACT[raw];
    if (sk.accent && Math.abs(r - CLASSIC_ACCENT[0]) + Math.abs(g - CLASSIC_ACCENT[1]) + Math.abs(b - CLASSIC_ACCENT[2]) < 8) { const [ar, ag, ab] = hex2rgb(sk.accent.slice(1)); return out(ar, ag, ab, a); }
    const neutral = d < .03 || (d < .2 && h >= 8 && h <= 48);    // Classic's browns and greys
    if (neutral) {
      const L = sk.mode === 'light' ? lightL(l) : l * (sk.S < .1 ? .97 : 1);
      const S = l > .8 && sk.mode === 'dark' ? Math.min(sk.S, .25) : sk.S;
      const [nr, ng, nb] = hsl2rgb(sk.H, S, L); return out(nr, ng, nb, a);
    }
    if (sk.mode === 'dark') return null;                          // status colours and art stay as they are
    if (l < .4) { const [nr, ng, nb] = hsl2rgb(h, Math.min(s, .6), lightL(l)); return out(nr, ng, nb, a); } // dark tints -> pale tints
    let L = l, c = [r, g, b];                                      // bright colours deepen until they read on a light page
    while (lum(...c) > .2 && L > .15) { L -= .02; c = hsl2rgb(h, Math.min(1, s), L); }
    return out(...c, a);
  }
  function remap(css, sk) {
    // leave url(...) alone (data URIs, fonts, pictures)
    return css.split(/(url\([^)]*\))/).map((part, i) => i % 2 ? part : part
      .replace(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g, (m, hx) => { const [r, g, b, a] = hex2rgb(hx); return mapRGB(r, g, b, a, sk, hx.toLowerCase()) || m; })
      .replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/g, (m, r, g, b, a) => mapRGB(+r, +g, +b, a === undefined ? 1 : +a, sk) || m)
    ).join('');
  }
  function extraCSS(sk) {
    let c = `:root{color-scheme:${sk.mode}}`;
    if (sk.mode === 'light') c += `*{text-shadow:none!important}.pb,.skb{background:hsl(${sk.H},${Math.round(sk.S * 60)}%,86%)!important;outline-color:hsl(${sk.H},${Math.round(sk.S * 60)}%,78%)!important}`;
    if (sk.osrs) c += `h1,h2,h3,.ttl,.navlbl,.chip,.btn,button{font-family:'RuneScape UF','Segoe UI',sans-serif!important}h1,h2,h3,.ttl{color:#ff981f!important;text-shadow:1px 1px 0 #000!important}`; // 0.17.0: sizes and boldness come from v17.js (the game's Bold 12)
    if (sk.grad) c += `html,body{background:${sk.grad} fixed!important}aside,.side,.tabbar{background:${sk.side}!important}`;
    return c;
  }

  // Which skin to show: the chosen one, or the light/dark pick when following Windows.
  function effective(st = {}) {
    const pick = id => (SKINS[id] ? id : 'classic');
    if (st.follow) return pick(st.dark ? (st.dk || 'dark') : (st.lt || 'sunrise'));
    return pick(st.skin || 'classic');
  }

  const ORIG = new WeakMap();
  function sheetText(sheet) { try { return [...sheet.cssRules].map(r => r.cssText).join('\n'); } catch { return null; } }
  // Re-colour every stylesheet on the page. Classic puts the original sheets back.
  function apply(doc, id) {
    id = SKINS[id] ? id : 'classic'; const sk = SKINS[id];
    const nodes = [...doc.querySelectorAll('link[rel=stylesheet], style')].filter(n => !n.hasAttribute('data-skin'));
    for (const n of nodes) {
      if (!ORIG.has(n)) { if (!n.sheet) continue; const t = sheetText(n.sheet); if (t == null) continue; ORIG.set(n, t); }
      let copy = n.nextElementSibling && n.nextElementSibling.getAttribute('data-skin') === 'copy' ? n.nextElementSibling : null;
      if (id === 'classic' || sk.glass) { if (copy) copy.remove(); n.sheet && (n.sheet.disabled = false); continue; }
      if (!copy) { copy = doc.createElement('style'); copy.setAttribute('data-skin', 'copy'); n.after(copy); }
      copy.textContent = remap(ORIG.get(n), sk);
      if (n.sheet) n.sheet.disabled = true;
    }
    let x = doc.getElementById('skin-extra');
    if (!x) { x = doc.createElement('style'); x.id = 'skin-extra'; x.setAttribute('data-skin', 'extra'); doc.head.appendChild(x); }
    x.textContent = id === 'classic' || sk.glass ? '' : extraCSS(sk);
    doc.documentElement.dataset.skin = id;
    return id;
  }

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

  root.BBSkin = { SKINS, effective, apply, bubble, remap };
})(typeof window !== 'undefined' ? window : globalThis);
