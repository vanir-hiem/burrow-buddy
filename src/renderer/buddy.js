// Sprite sheets are PMD-style: frames across, direction rows down (row 0 = facing the viewer). Durations are 1/60s ticks.
const SCALE = 4;
const ANIMS = {
  sleep: { src: 'Sleep', fw: 24, fh: 24, dur: [30, 35], row: 0, box: { x: 1, y: 4, w: 20, h: 17 }, head: [[12,10,4],[12,10,4]] },
  wake:  { src: 'Wake',  fw: 32, fh: 24, dur: [8, 6, 14, 4, 10], row: 0, box: { x: 4, y: 1, w: 26, h: 18 }, head: [[17,11,5],[17,12,4],[13,12,4],[13,11,4],[17,9,3]] },
  idle:  { src: 'Idle',  fw: 32, fh: 32, dur: [20, 14, 20, 14], row: 0, box: { x: 8, y: 2, w: 17, h: 23 }, head: [[16,13,2],[16,16,3],[16,13,2],[16,16,3]] },
  hop:   { src: 'Hop',   fw: 32, fh: 80, dur: [2, 1, 2, 3, 4, 4, 3, 2, 1, 2], row: 0, box: { x: 8, y: 4, w: 17, h: 43 }, head: [[16,40,27],[16,27,19],[16,21,13],[16,17,9],[16,16,8],[16,17,4],[16,15,4],[16,19,8],[16,25,14],[16,40,27]] },
  nod:   { src: 'Nod',   fw: 32, fh: 32, dur: [4, 8, 10, 8, 4], row: 0, box: { x: 8, y: 3, w: 17, h: 22 }, head: [[16,16,3],[17,15,3],[16,16,3],[17,15,3],[16,16,3]] },
  hurt:  { src: 'Hurt',  fw: 40, fh: 48, dur: [2, 8], row: 0, box: { x: 11, y: 0, w: 19, h: 30 }, head: [[20,20,9],[20,19,8]], eyeAdj: -2 },
  pain:  { src: 'Pain',  fw: 32, fh: 40, dur: [4, 1, 1, 1, 2, 1, 4, 2, 2, 2, 2, 2], row: 0, box: { x: 3, y: 0, w: 25, h: 26 }, head: [[15,17,11],[17,12,5],[17,11,4],[17,10,3],[14,11,5],[14,13,7],[14,16,10],[15,16,10],[14,16,10],[15,16,10],[14,16,10],[15,16,10]] },
  eat:   { src: 'Eat',   fw: 24, fh: 24, dur: [6, 8, 6, 8], row: 0, box: { x: 3, y: 1, w: 19, h: 16 }, head: [[12,9,2],[11,9,1],[12,9,2],[13,9,1]] }
};
const TICK = 1000 / 60 * 2; // slow slightly for readability
const HEADROOM = 9; // sprite px above the tallest frame, so hats fit

const cv = document.getElementById('cv'), ctx = cv.getContext('2d', { willReadFrequently: true });
const bubble = document.getElementById('bubble'), bubbleText = document.getElementById('bubble-text'), bubbleActions = document.getElementById('bubble-actions');
const zzz = document.getElementById('zzz'), dot = document.getElementById('dot'), fx = document.getElementById('fx');
const wrap = document.getElementById('wrap');
const imgs = {}, wearImgs = {};
let cur = null, frame = 0, nextAt = 0, loop = true, onDone = null;
let STAGE_W = 0, STAGE_H = 0;
let hitBody = null, hitHat = null; // where Bidoof (and his hat) were last drawn, in canvas px, for click-through
let wear = { hat: null, glasses: null };
let tips = []; // personalised lines pushed from the main process (Wise Old Man stats etc.)
// 0.11.0: the OSRS mascot. When chosen, Bidoof's moods play official OSRS animations on your character instead.
let M3 = null, mascotCfg = null, extraTimer = 0;
const MASCOT_MAP = { sleep: 'sit', wake: 'stand', idle: 'idle', hop: 'joy', nod: 'yes', hurt: 'cry', pain: 'block', eat: 'eat' };

function loadImg(src) { return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
async function load() {
  for (const a of Object.values(ANIMS)) imgs[a.src] = await loadImg(`../assets/sprites/${a.src}.png`);
  for (const a of Object.values(ANIMS)) { STAGE_W = Math.max(STAGE_W, a.box.w); STAGE_H = Math.max(STAGE_H, a.box.h); }
  STAGE_W += 8; STAGE_H += 2 + HEADROOM;
  cv.width = STAGE_W * SCALE; cv.height = STAGE_H * SCALE;
}
async function wearImg(kind, name) {
  if (!name) return null;
  const key = kind + '-' + name;
  if (!(key in wearImgs)) wearImgs[key] = await loadImg(`../assets/wear/${key}.png`);
  return wearImgs[key];
}

function draw() {
  if (M3 || !ANIMS[cur]) return;
  const a = ANIMS[cur], img = imgs[a.src];
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.imageSmoothingEnabled = false;
  const b = a.box;
  const ox = Math.round((STAGE_W - b.w) / 2) - b.x, oy = (STAGE_H - b.h - 1) - b.y; // frame-space -> stage-space offset
  ctx.drawImage(img, frame * a.fw + b.x, a.row * a.fh + b.y, b.w, b.h, (ox + b.x) * SCALE, (oy + b.y) * SCALE, b.w * SCALE, b.h * SCALE);
  hitBody = { x: (ox + b.x) * SCALE, y: (oy + b.y) * SCALE, w: b.w * SCALE, h: b.h * SCALE }; hitHat = null;
  const h = a.head && a.head[frame];
  if (!h) return;
  const [hx, hy, crown] = h;
  const g = wear.glasses && wearImgs['glasses-' + wear.glasses];
  if (g) {
    const eyeY = hy - 1 + (a.eyeAdj || 0);
    ctx.drawImage(g, (ox + hx - Math.floor(g.width / 2)) * SCALE, (oy + eyeY - Math.floor(g.height / 2)) * SCALE, g.width * SCALE, g.height * SCALE);
  }
  const t = wear.hat && wearImgs['hats-' + wear.hat];
  if (t) { hitHat = { x: (ox + hx - Math.floor(t.width / 2)) * SCALE, y: (oy + crown - t.height + 2) * SCALE, w: t.width * SCALE, h: t.height * SCALE }; ctx.drawImage(t, hitHat.x, hitHat.y, hitHat.w, hitHat.h); }
}
// 0.9.1: place the bubble's tail just above the top of Bidoof's resting pose (or hat). Hops don't move it.
const BUBBLE_GAP = 6, TAIL = 11;
function placeBubble(name) {
  if (M3) { // from the top of his head in the resting pose (sitting is lower than standing)
    const r = M3.canvas.getBoundingClientRect(), headY = r.top + M3.headTop(name === 'sleep' ? 'sit' : 'idle');
    let bottom = Math.max(0, window.innerHeight - headY + BUBBLE_GAP + TAIL);
    const over = 2 - (window.innerHeight - bottom - bubble.offsetHeight); if (over > 0) bottom = Math.max(0, bottom - over);
    bubble.style.bottom = bottom + 'px'; return;
  }
  const a = ANIMS[name === 'hop' ? 'idle' : name] || ANIMS.idle, b = a.box;
  const oy = (STAGE_H - b.h - 1) - b.y;
  let top = oy + b.y;                                   // stage px from the top of the canvas
  const h = a.head && a.head[0], t = wear.hat && wearImgs['hats-' + wear.hat];
  if (h && t) top = Math.min(top, oy + h[2] - t.height + 2);
  const headY = cv.getBoundingClientRect().top + top * SCALE; // window px
  let bottom = Math.max(0, window.innerHeight - headY + BUBBLE_GAP + TAIL);
  // a very long bubble would run off the top of the window: let it come down over his head instead
  const over = 2 - (window.innerHeight - bottom - bubble.offsetHeight);
  if (over > 0) bottom = Math.max(0, bottom - over);
  bubble.style.bottom = bottom + 'px';
}
function play(name, { repeat = true, done = null } = {}) {
  if (M3) { // Bidoof's mood names map onto official OSRS animations; mascot-only names (dance, wave...) play as they are
    const was = cur; cur = name; loop = repeat; onDone = null; nextAt = Infinity; placeBubble(name);
    zzz.classList.toggle('on', name === 'sleep');
    // 0.12.0: while Discord says you're training, his base loop is that skill (with his best gear), and he doesn't rest
    const training = !!(mascotCfg?.activity && M3.has('act'));
    if (training && (name === 'idle' || name === 'sleep')) { zzz.classList.remove('on'); M3.play('act'); return; }
    if (restModel && name !== 'sleep') { swapModel(null).then(() => { if (cur === name) play(name, { repeat, done }); }); return; }
    const anim = MASCOT_MAP[name] || name;
    if (name === 'sleep' && was !== 'sleep') rest();
    else if (name === 'sleep' && restModel) M3.play('rest');
    else if (!M3.play(anim, { repeat, done })) done && done();
    return;
  }
  cur = name; frame = 0; loop = repeat; onDone = done; placeBubble(name);
  draw(); nextAt = performance.now() + ANIMS[name].dur[0] * TICK;
  zzz.classList.toggle('on', name === 'sleep');
}
function tick(t) {
  if (cur && t >= nextAt) {
    const a = ANIMS[cur];
    if (frame + 1 >= a.dur.length) {
      if (loop) frame = 0;
      else { const d = onDone; onDone = null; nextAt = Infinity; if (d) d(); requestAnimationFrame(tick); return; }
    } else frame++;
    draw(); nextAt = t + a.dur[frame] * TICK;
  }
  requestAnimationFrame(tick);
}

// ---- behaviour ----
let state = 'sleep', sleepTimer = 0, bubbleTimer = 0;
function say(text, ms = 6500, actions = []) {
  bubbleText.textContent = text;
  bubbleActions.innerHTML = '';
  for (const a of actions) {
    const btn = document.createElement('button'); btn.textContent = a.label;
    btn.addEventListener('click', (e) => { e.stopPropagation(); window.buddy?.action(a.id); bubble.classList.remove('show', 'hov'); setHot(false); });
    bubbleActions.appendChild(btn);
  }
  placeBubble(cur || 'idle');
  bubble.classList.add('show');
  clearTimeout(bubbleTimer);
  if (ms > 0) bubbleTimer = setTimeout(() => bubble.classList.remove('show'), ms + (actions.length ? 20000 : 0));
}
function hearts(n = 3, ch = '♥') {
  for (let i = 0; i < n; i++) {
    const s = document.createElement('span'); s.textContent = ch; s.className = 'heart';
    s.style.left = (40 + Math.random() * 30) + '%'; s.style.animationDelay = (i * 0.25) + 's';
    fx.appendChild(s); setTimeout(() => s.remove(), 2200 + i * 250);
  }
}
function setDot(k) { dot.className = k || ''; }
function sleep() { state = 'sleep'; setDot(''); bubble.classList.remove('show'); play('sleep'); }
function scheduleSleep(ms = 9000) { clearTimeout(sleepTimer); if (M3 && mascotCfg?.restAfter) ms = Math.max(ms, mascotCfg.restAfter * 60e3); sleepTimer = setTimeout(() => { if (state === 'awake') sleep(); }, ms); }
function wakeUp(then) {
  if (state !== 'sleep') return then && then();
  state = 'awake';
  play('wake', { repeat: false, done: then });
}
// Day moods: sleepy late at night, bouncy on weekends.
function dayMood() { const d = new Date(), h = d.getHours(); if (h >= 23 || h < 6) return 'sleepy'; if ((d.getDay() === 0 || d.getDay() === 6) && h >= 9) return 'weekend'; return 'normal'; }
let lastAmbient = Date.now();
function ambient() { // a little life now and then while napping, never at night or while hurt
  const dm = dayMood();
  if (state !== 'sleep' || bubble.classList.contains('show') || dm === 'sleepy' || Date.now() - lastAmbient < 25 * 60e3 || Math.random() > .3) return;
  lastAmbient = Date.now();
  wakeUp(() => { play(dm === 'weekend' ? 'hop' : 'nod', { repeat: false, done: () => play('idle') }); say(pick(dm === 'weekend' ? 'weekend' : 'stretch'), 5000); scheduleSleep(6000); });
}
setInterval(ambient, 60e3);
function timeKey() { const h = new Date().getHours(); return h < 5 || h >= 23 ? 'night' : h < 11 ? 'morning' : null; }
function cheerLine() {
  const r = Math.random();
  if (tips.length && r < 0.35) return tips[Math.floor(Math.random() * tips.length)];
  if (r < 0.75) return pick('ironman');
  return pick('cheer');
}
function onClick() {
  if (state === 'hurt') { window.buddy?.action('open-panel'); return; }
  const wasSleeping = state === 'sleep';
  wakeUp(() => {
    const dm = dayMood();
    if (dm === 'weekend' && Math.random() < .5) play('hop', { repeat: false, done: () => play('hop', { repeat: false, done: () => play('idle') }) });
    else if (M3) play(dm === 'sleepy' ? 'yawn' : wasSleeping ? 'wave' : ['wave', 'yes', 'laugh'][Math.floor(Math.random() * 3)], { repeat: false, done: () => play('idle') });
    else play(dm === 'sleepy' ? 'nod' : wasSleeping ? 'hop' : (Math.random() < .5 ? 'nod' : 'hop'), { repeat: false, done: () => play('idle') });
    const tk = timeKey();
    say(dm === 'sleepy' && Math.random() < .5 ? pick('sleepy') : dm === 'weekend' && Math.random() < .3 ? pick('weekend') : wasSleeping && tk ? pick(tk) : cheerLine());
    scheduleSleep(dm === 'sleepy' ? 5000 : 9000);
  });
  if (wasSleeping) say(pick('wake'), 2500);
}
function feed() {
  clearTimeout(sleepTimer); state = 'awake';
  play('eat', { repeat: false, done: () => play('eat', { repeat: false, done: () => { play('nod', { repeat: false, done: () => play('idle') }); hearts(3); } }) });
  say(pick('fed')); scheduleSleep(10000);
}
function pet() {
  clearTimeout(sleepTimer); const was = state;
  const go = () => { play('nod', { repeat: false, done: () => play('idle') }); hearts(4); say(pick('pet')); scheduleSleep(9000); };
  if (was === 'sleep') wakeUp(go); else { state = 'awake'; go(); }
}
// Special moves used by milestone alerts.
function celebrate() {
  const g = document.createElement('img'); g.src = '../assets/clan/fun/loot-purple.gif'; g.className = 'loot';
  fx.appendChild(g); setTimeout(() => g.remove(), 4200);
  if (M3) play('cheer', { repeat: false, done: () => play('dance', { repeat: false, done: () => play('idle') }) });
  else play('hop', { repeat: false, done: () => play('hop', { repeat: false, done: () => play('nod', { repeat: false, done: () => play('idle') }) }) });
  hearts(5, '★');
}
function tapFoot(n = 3) { play('nod', { repeat: false, done: () => (n > 1 ? tapFoot(n - 1) : play(state === 'hurt' ? 'hurt' : 'idle')) }); }
function special(anim) { if (anim === 'celebrate') { celebrate(); return true; } if (anim === 'tap') { tapFoot(); return true; } return false; }

function onMood({ mood, message, actions = [], anim }) {
  clearTimeout(sleepTimer);
  if (mood === 'ok') { if (state === 'hurt') state = 'awake'; setDot(''); if (message) say(message, 7000, actions); if (state !== 'sleep') { play('idle'); scheduleSleep(5000); } return; }
  if (mood === 'cheer') {
    const go = () => { if (!special(anim)) play(anim || 'hop', { repeat: false, done: () => play('idle') }); say(message || cheerLine(), 9000, actions); if (message) hearts(2, '★'); state = 'awake'; scheduleSleep(12000); };
    if (state === 'sleep') wakeUp(go); else go();
    return;
  }
  if (mood === 'alert') {
    if (state !== 'hurt') setDot('alert');
    const go = () => { play('hop', { repeat: false, done: () => play('idle') }); say(message || pick('alert'), 10000, actions); if (state !== 'hurt') { state = 'awake'; scheduleSleep(14000); } };
    if (state === 'sleep') wakeUp(go); else go();
    return;
  }
  if (mood === 'nudge') { // gentle: no hop, stays where he is
    const go = () => { if (!special(anim)) play('nod', { repeat: false, done: () => play(state === 'hurt' ? 'hurt' : 'idle') }); say(message, 12000, actions); if (state !== 'hurt') { state = 'awake'; scheduleSleep(15000); } };
    if (state === 'sleep') wakeUp(go); else go();
    return;
  }
  if (mood === 'hurt') {
    state = 'hurt'; setDot('hurt');
    play('pain', { repeat: false, done: () => play('hurt') });
    say(message || pick('hurt'), 0, actions); // stays up until handled
  }
}

// ---- mouse: click vs drag, right-click menu, click-through elsewhere ----
let down = null;
wrap.addEventListener('mousedown', e => { if (e.button === 0 && onBidoof(e.clientX, e.clientY)) down = { x: e.screenX, y: e.screenY, moved: false }; });
window.addEventListener('mousemove', e => {
  if (!down) return;
  const dx = e.screenX - down.x, dy = e.screenY - down.y;
  if (!down.moved && Math.hypot(dx, dy) > 4) down.moved = true;
  if (down.moved) { window.buddy?.drag(dx, dy); down.x = e.screenX; down.y = e.screenY; }
});
window.addEventListener('mouseup', e => {
  if (!down || e.button !== 0) return; const m = down.moved; down = null;
  if (m) { window.buddy?.dragEnd(); track(e.clientX, e.clientY); return; }
  onClick();
});
wrap.addEventListener('dblclick', e => { if (onBidoof(e.clientX, e.clientY)) window.buddy?.action('open-panel'); });
wrap.addEventListener('contextmenu', e => { e.preventDefault(); if (onBidoof(e.clientX, e.clientY)) window.buddy?.action('context-menu'); });
// 0.9.1 click-through: the window ignores the mouse (Electron still forwards moves to us). Only Bidoof's
// own pixels, the bubble's buttons and its × catch clicks; the bubble text, padding and empty space never do.
let hot = false, overBidoof = false, peekTimer = 0, pixelHits = null;
function onBidoof(x, y) {
  if (M3) { const r = M3.canvas.getBoundingClientRect(); // his drawn pixels, with a couple of px of margin
    if (x < r.left || y < r.top || x >= r.right || y >= r.bottom) return false;
    try { return M3.hit(x - r.left, y - r.top, 2); } catch { return false; } }
  const r = cv.getBoundingClientRect();
  if (x < r.left || y < r.top || x >= r.right || y >= r.bottom) return false;
  const px = (x - r.left) * cv.width / r.width, py = (y - r.top) * cv.height / r.height;
  // Exact: is there a drawn pixel here, or within one sprite pixel? (Works in Electron; plain browsers block it.)
  if (pixelHits !== false) try {
    for (const [dx, dy] of [[0, 0], [-SCALE, 0], [SCALE, 0], [0, -SCALE], [0, SCALE]]) {
      const qx = Math.floor(px + dx), qy = Math.floor(py + dy);
      if (qx >= 0 && qy >= 0 && qx < cv.width && qy < cv.height && ctx.getImageData(qx, qy, 1, 1).data[3] > 0) return true;
    }
    pixelHits = true; return false;
  } catch { pixelHits = false; }
  // Fallback: an oval inside the frame he's drawn in (plus a sprite pixel of margin), and the hat's box.
  const m = SCALE, B = hitBody, H = hitHat;
  if (B) { const cx = B.x + B.w / 2, cy = B.y + B.h / 2, rx = B.w / 2 + m, ry = B.h / 2 + m;
    if (((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1) return true; }
  return !!(H && px >= H.x - m && px <= H.x + H.w + m && py >= H.y - m && py <= H.y + H.h + m);
}
function setHot(v) { if (v === hot) return; hot = v; window.buddy?.ignoreMouse(!v); }
function track(x, y) {
  if (down) return setHot(true);                        // keep the mouse while dragging
  const r = bubble.getBoundingClientRect(), shown = bubble.classList.contains('show');
  bubble.classList.toggle('hov', shown && x >= r.left - 12 && x <= r.right + 12 && y >= r.top - 12 && y <= r.bottom + 4);
  const el = document.elementFromPoint(x, y);
  const onBtn = !!(shown && el && el.closest('#bubble button')) || !!(el && el.closest('#clue.on, #rw.on'));
  const onB = onBidoof(x, y);
  if (onB !== overBidoof) {                             // hover "peek" line after resting on him for a moment
    overBidoof = onB; clearTimeout(peekTimer);
    if (onB) peekTimer = setTimeout(() => { if (!bubble.classList.contains('show') && state !== 'hurt') window.buddy?.action('peek'); }, 900);
  }
  wrap.style.cursor = onB ? 'pointer' : 'default';
  setHot(onBtn || onB);
}
window.addEventListener('mousemove', e => track(e.clientX, e.clientY));
document.addEventListener('mouseleave', () => { if (!down) { bubble.classList.remove('hov'); overBidoof = false; clearTimeout(peekTimer); setHot(false); } });
window.buddy?.onUnhot?.(() => { hot = false; bubble.classList.remove('hov'); overBidoof = false; clearTimeout(peekTimer); });
document.getElementById('bubble-x').addEventListener('click', e => { e.stopPropagation(); clearTimeout(bubbleTimer); bubble.classList.remove('show', 'hov'); setHot(false); });

// 0.11.0: switch between Bidoof and the OSRS mascot, and the random "idle extras" (a cute or funny emote now and then)
async function setMascot(m) {
  const prev = mascotCfg; mascotCfg = m || { kind: 'bidoof' };
  const want = (mascotCfg.kind === 'osrs' || mascotCfg.kind === 'char') && window.Mascot3D;
  if (want && M3 && prev && prev.ver === mascotCfg.ver && !restModel) M3.set({ look: mascotCfg.look, size: mascotCfg.size, face: mascotCfg.face });
  else if (want) {
    let buf = null; try { buf = await window.buddy?.mascotData?.(); } catch {}
    restModel = null; if (M3) { M3.dispose(); M3 = null; }
    if (buf) try { M3 = Mascot3D.create(wrap, buf, mascotCfg); } catch (e) { console.warn('mascot', e); M3 = null; }
  } else if (M3) { M3.dispose(); M3 = null; restModel = null; }
  cv.style.display = M3 ? 'none' : '';
  let name = cur || 'sleep'; cur = null; if (name === 'wake' || (!M3 && !ANIMS[name])) name = 'idle'; // mascot-only emotes have no Bidoof sprite
  play(state === 'hurt' ? 'hurt' : name);
  scheduleExtra();
}
// 0.12.0 rest: he sits down once, then loops a rest animation. Several can be ticked in Settings; he takes turns
// (each time he rests, or every 10 / 30 minutes). The tea break needs his cup, which is its own small model.
let restModel = null, restIdx = 0, restAt = 0, restPick = null;
function nextRest() {
  const list = (mascotCfg?.rest || ['sit']).filter(r => r === 'sit' || mascotCfg.kind === 'char');
  const every = mascotCfg?.restEvery || '10', soon = Date.now() - restAt < 5000; // a settings refresh re-sends him to rest: keep the same one
  const fresh = !soon && (every === 'each' || !restPick || Date.now() - restAt > (+every || 10) * 60e3);
  if (fresh || !list.includes(restPick)) { restPick = list[restIdx++ % (list.length || 1)] || 'sit'; restAt = Date.now(); }
  return restPick;
}
function rest() {
  const r = nextRest(); zzz.classList.toggle('on', r !== 'cup');
  if (r === 'cup') { swapModel('cup').then(ok => { if (cur !== 'sleep') return; if (ok && M3.has('rest')) M3.play('rest'); else sitDown(); }); return; }
  if (r === 'doze' && M3.has('doze')) { M3.play('doze'); return; }
  sitDown();
}
function sitDown() { if (M3.has('sitDown')) M3.play('sitDown', { repeat: false, done: () => { if (cur === 'sleep') M3.play('sit'); } }); else M3.play('sit'); }
const modelBufs = {};
async function swapModel(key) { // key null = back to his normal model
  if ((restModel || null) === key || !M3) return true;
  let buf = null; try { buf = key ? (modelBufs[key] ||= await window.buddy?.mascotData?.(key)) : await window.buddy?.mascotData?.(); } catch {}
  if (!buf) { if (key) delete modelBufs[key]; return false; }
  try { const n = Mascot3D.create(wrap, buf, mascotCfg); M3.dispose(); M3 = n; restModel = key; return true; } catch (e) { console.warn('mascot', e); return false; }
}

// 0.12.0 clue scrolls: one lies next to him while you hold it; click it for the casket
const clueEl = document.getElementById('clue'), rw = document.getElementById('rw');
const TIER_ITEM = { easy: 2677, medium: 2801, hard: 2722, elite: 12073, master: 19835 };
let clueHeld = [], afterReward = null;
async function icon(id) { try { const g = await window.buddy?.icons?.([id]); return window.ItemIcon ? ItemIcon.draw(g?.[id], id) : ''; } catch { return ''; } }
async function onClue(p) {
  const had = clueHeld.length; clueHeld = p?.held || [];
  clueEl.classList.toggle('on', clueHeld.length > 0); clueEl.querySelector('b').textContent = clueHeld.length > 1 ? clueHeld.length : '';
  if (clueHeld.length) clueEl.querySelector('img').src = await icon(TIER_ITEM[clueHeld[0]]);
  if (p?.tier && clueHeld.length > had) say(`Ooh, a clue scroll (${p.tier})! Click it to open.`, 7000);
}
async function openClue() {
  const r = await window.buddy?.clueOpen?.(); if (!r?.ok) return;
  clueHeld = clueHeld.slice(1); onClue({ held: clueHeld });
  const ids = [...new Set([r.casket, ...r.items.map(i => i.id)])], g = await window.buddy?.icons?.(ids) || {}, pic = id => window.ItemIcon ? ItemIcon.draw(g[id], id) : '';
  const t = r.tier[0].toUpperCase() + r.tier.slice(1);
  rw.querySelector('h4').innerHTML = `<img src="${pic(r.casket)}"> ${t} Treasure Trail`;
  rw.querySelector('.g').innerHTML = r.items.map(i => `<div class="c ${i.rare ? 'rare' : ''}" title="${(g[i.id]?.name || '').replace(/"/g, '')}">${i.qty > 1 ? `<b>${i.qty.toLocaleString()}</b>` : ''}<img src="${pic(i.id)}"></div>`).join('');
  rw.querySelector('.n').innerHTML = `You have completed <span>${r.count}</span> ${r.tier} Treasure Trails.`;
  rw.querySelector('.v').innerHTML = `Your treasure is worth around <span>${r.worth.toLocaleString()}</span> coins!`;
  rw.classList.add('on'); bubble.classList.remove('show');
  const name = r.rare ? g[r.rare]?.name || 'Something shiny' : null;
  afterReward = r.third ? `3RD AGE?! ${name}! Unlocked!` : r.rare ? (r.wearable ? `${name}! That one's wearable. Unlocked!` : `${name}! Into the log it goes.`) : 'Junk again. Next one, maybe.';
  if (r.rare) { clearTimeout(sleepTimer); wakeUp(() => { state = 'awake'; play('cheer', { repeat: false, done: () => { play('idle'); scheduleSleep(9000); } }); }); }
}
function closeReward() { rw.classList.remove('on'); setHot(false); if (afterReward) { say(afterReward, 6000); afterReward = null; } }
clueEl.addEventListener('click', e => { e.stopPropagation(); openClue(); });
rw.querySelector('.x').addEventListener('click', e => { e.stopPropagation(); closeReward(); });

function scheduleExtra() {
  clearTimeout(extraTimer);
  const m = mascotCfg; if (!M3 || !m || m.every === 'off') return;
  const [a, b] = String(m.every || '3-8').split('-').map(Number), mins = (a || 3) + Math.random() * ((b || a || 8) - (a || 3));
  extraTimer = setTimeout(() => { idleExtra(); scheduleExtra(); }, mins * 60e3);
}
function idleExtra(pick) {
  if (!M3 || state === 'hurt' || down) return false;
  const pool = (pick ? [pick] : (mascotCfg.extras || [])).filter(n => M3.has(n)); if (!pool.length) return false;
  const n = pool[Math.floor(Math.random() * pool.length)];
  clearTimeout(sleepTimer);
  wakeUp(() => { state = 'awake'; play(n, { repeat: false, done: () => { play('idle'); scheduleSleep(7000); } }); });
  return true;
}

async function setWear(w) {
  wear = { hat: w.hat || null, glasses: w.glasses || null };
  await wearImg('hats', wear.hat); await wearImg('glasses', wear.glasses);
  if (cur) { draw(); placeBubble(cur); }
}

load().then(async () => {
  window.__buddy = { play, say, onMood, celebrate, dayMood, onClick, feed, pet, setWear, setMascot, idleExtra, ANIMS, get state() { return state; }, get mascot() { return M3; } };
  sleep(); requestAnimationFrame(tick);
  window.buddy?.onMood(onMood);
  window.buddy?.onWear(setWear);
  window.buddy?.onMascot?.(setMascot);
  window.buddy?.onClue?.(onClue);
  window.buddy?.onMascotPlay?.(n => { if (!idleExtra(n) && M3 && M3.has(n)) { state = 'awake'; play(n, { repeat: false, done: () => { play('idle'); scheduleSleep(7000); } }); } });
  window.buddy?.onSkin?.(st => { // 0.10.0: bubble colours follow the skin (unless turned off)
    if (!window.BBSkin) return; const c = BBSkin.bubble(BBSkin.effective(st), st.bubble !== false);
    ['bg', 'ink', 'line', 'btn', 'btxt'].forEach((k, i) => document.documentElement.style.setProperty('--bb-' + k, c[i]));
  });
  window.buddy?.onTips(t => { tips = Array.isArray(t) ? t : []; });
  window.buddy?.onPeek?.(text => { if (!bubble.classList.contains('show')) say(text, 5000); });
  window.buddy?.onDo(cmd => { if (cmd === 'celebrate') return onMood({ mood: 'cheer', anim: 'celebrate', message: '*purple loot dance*' }); if (cmd === 'feed') feed(); else if (cmd === 'pet') pet(); else if (cmd === 'cheer') onMood({ mood: 'cheer' }); });
  window.buddy?.ready();
});
