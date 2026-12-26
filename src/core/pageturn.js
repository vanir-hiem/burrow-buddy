// A native page (a WebContentsView over the panel) coming and going. On a change of page it fades, so what lies under it shows through;
// under a menu it is simply gone. The panel's part is panel/pageturn.js. Burrow Owner and Burrow Buddy have the same file: change both.
// The fade is an animation on the page's own root, in a world of its own: nothing is left behind in the page, and without it the page just shows.
const IN = 360, OUT = 200, WAIT = 120, CLEAR = '#00000000', views = new WeakMap();
const run = (view, code) => { try { return view.webContents.executeJavaScriptInIsolatedWorld(977, [{ code }]).catch(() => {}); } catch { return Promise.resolve(); } };
const fade = (from, to, ms) => `(()=>{const r=document.documentElement;for(const a of r.getAnimations())if(a.id==='bb-turn')a.cancel();`
  + `${ms === null ? '' : `r.animate([{opacity:${from}},{opacity:${to}}],{id:'bb-turn',duration:${ms},easing:'ease-out',fill:'${to ? 'none' : 'both'}'});`}})()`;
// on: whether it shows now. turning: because of a change of page. back: the view's own colour, put back after the fade
function show(view, on, { turning = false, back } = {}) {
  const s = views.get(view) || { on: null, n: 0, held: false }; views.set(view, s); if (back) s.back = back;
  if (on === s.on) return;
  const was = s.on; s.on = on; const n = ++s.n, mine = () => s.n === n && !!view.webContents && !view.webContents.isDestroyed(), colour = (c) => { if (s.back) view.setBackgroundColor(c); };
  if (!turning || (!on && was === null)) { // at once
    if (on) { colour(s.back); if (s.held) { s.held = false; run(view, fade(0, 1, null)); } }
    return view.setVisible(on);
  }
  colour(CLEAR);
  if (!on) { s.held = true; run(view, fade(1, 0, OUT)); setTimeout(() => { if (mine()) view.setVisible(false); }, OUT); return; }
  let went = false; // not seen before it is clear. A page that is still loading doesn't answer: then it shows as it is
  const go = () => { if (went || !mine()) return; went = true; s.held = false; view.setVisible(true); run(view, fade(0, 1, IN)); setTimeout(() => { if (mine()) colour(s.back); }, IN); };
  run(view, fade(0, 0, 0)).then(go); setTimeout(go, WAIT);
}
module.exports = { show };
