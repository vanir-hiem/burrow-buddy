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

const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const bubble = document.getElementById('bubble'), bubbleText = document.getElementById('bubble-text'), bubbleActions = document.getElementById('bubble-actions');
const zzz = document.getElementById('zzz'), dot = document.getElementById('dot'), fx = document.getElementById('fx');
const wrap = document.getElementById('wrap');
const imgs = {}, wearImgs = {};
let cur = null, frame = 0, nextAt = 0, loop = true, onDone = null;
let STAGE_W = 0, STAGE_H = 0;
let wear = { hat: null, glasses: null };
let tips = []; // personalised lines pushed from the main process (Wise Old Man stats etc.)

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
  const a = ANIMS[cur], img = imgs[a.src];
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.imageSmoothingEnabled = false;
  const b = a.box;
  const ox = Math.round((STAGE_W - b.w) / 2) - b.x, oy = (STAGE_H - b.h - 1) - b.y; // frame-space -> stage-space offset
  ctx.drawImage(img, frame * a.fw + b.x, a.row * a.fh + b.y, b.w, b.h, (ox + b.x) * SCALE, (oy + b.y) * SCALE, b.w * SCALE, b.h * SCALE);
  const h = a.head && a.head[frame];
  if (!h) return;
  const [hx, hy, crown] = h;
  const g = wear.glasses && wearImgs['glasses-' + wear.glasses];
  if (g) {
    const eyeY = hy - 1 + (a.eyeAdj || 0);
    ctx.drawImage(g, (ox + hx - Math.floor(g.width / 2)) * SCALE, (oy + eyeY - Math.floor(g.height / 2)) * SCALE, g.width * SCALE, g.height * SCALE);
  }
  const t = wear.hat && wearImgs['hats-' + wear.hat];
  if (t) ctx.drawImage(t, (ox + hx - Math.floor(t.width / 2)) * SCALE, (oy + crown - t.height + 2) * SCALE, t.width * SCALE, t.height * SCALE);
}
function play(name, { repeat = true, done = null } = {}) {
  cur = name; frame = 0; loop = repeat; onDone = done;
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
    btn.addEventListener('click', (e) => { e.stopPropagation(); window.buddy?.action(a.id); bubble.classList.remove('show'); });
    bubbleActions.appendChild(btn);
  }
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
function scheduleSleep(ms = 9000) { clearTimeout(sleepTimer); sleepTimer = setTimeout(() => { if (state === 'awake') sleep(); }, ms); }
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
  play('hop', { repeat: false, done: () => play('hop', { repeat: false, done: () => play('nod', { repeat: false, done: () => play('idle') }) }) });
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
wrap.addEventListener('mousedown', e => { if (e.button === 0) down = { x: e.screenX, y: e.screenY, moved: false }; });
window.addEventListener('mousemove', e => {
  if (!down) return;
  const dx = e.screenX - down.x, dy = e.screenY - down.y;
  if (!down.moved && Math.hypot(dx, dy) > 4) down.moved = true;
  if (down.moved) { window.buddy?.drag(dx, dy); down.x = e.screenX; down.y = e.screenY; }
});
window.addEventListener('mouseup', e => {
  if (!down || e.button !== 0) return; const m = down.moved; down = null;
  if (m) { window.buddy?.dragEnd(); return; }
  onClick();
});
wrap.addEventListener('dblclick', () => window.buddy?.action('open-panel'));
wrap.addEventListener('contextmenu', e => { e.preventDefault(); window.buddy?.action('context-menu'); });
let peekTimer = 0;
wrap.addEventListener('mouseenter', () => { clearTimeout(peekTimer); peekTimer = setTimeout(() => { if (!bubble.classList.contains('show') && state !== 'hurt') window.buddy?.action('peek'); }, 900); });
wrap.addEventListener('mouseleave', () => clearTimeout(peekTimer));
for (const el of [wrap, bubble]) {
  el.addEventListener('mouseenter', () => window.buddy?.ignoreMouse(false));
  el.addEventListener('mouseleave', () => { if (!down) window.buddy?.ignoreMouse(true); });
}
bubbleText.addEventListener('click', () => { if (!bubbleActions.children.length) bubble.classList.remove('show'); });

async function setWear(w) {
  wear = { hat: w.hat || null, glasses: w.glasses || null };
  await wearImg('hats', wear.hat); await wearImg('glasses', wear.glasses);
  if (cur) draw();
}

load().then(async () => {
  window.__buddy = { play, say, onMood, celebrate, dayMood, onClick, feed, pet, setWear, ANIMS, get state() { return state; } };
  sleep(); requestAnimationFrame(tick);
  window.buddy?.onMood(onMood);
  window.buddy?.onWear(setWear);
  window.buddy?.onTips(t => { tips = Array.isArray(t) ? t : []; });
  window.buddy?.onPeek?.(text => { if (!bubble.classList.contains('show')) say(text, 5000); });
  window.buddy?.onDo(cmd => { if (cmd === 'celebrate') return onMood({ mood: 'cheer', anim: 'celebrate', message: '*purple loot dance*' }); if (cmd === 'feed') feed(); else if (cmd === 'pet') pet(); else if (cmd === 'cheer') onMood({ mood: 'cheer' }); });
  window.buddy?.ready();
});
