// The desktop window: your character (built from the game files RuneLite keeps), the speech bubble, and since 0.13.0 the
// extras: skill cape emotes, pets walking past, the raids light beam and random event visitors.
const cv = document.getElementById('cv'), ctx = cv.getContext('2d', { willReadFrequently: true });
const bubble = document.getElementById('bubble'), bubbleText = document.getElementById('bubble-text'), bubbleActions = document.getElementById('bubble-actions');
const zzz = document.getElementById('zzz'), dot = document.getElementById('dot'), fx = document.getElementById('fx');
const wrap = document.getElementById('wrap');
let cur = null, frame = 0, nextAt = 0, loop = true, onDone = null;
let tips = []; // personalised lines pushed from the main process (Wise Old Man stats etc.)
// Moods (sleep, wake, hop...) play official OSRS animations on your character.
let M3 = null, mascotCfg = null, extraTimer = 0;
const MASCOT_MAP = { sleep: 'sit', wake: 'stand', idle: 'idle', hop: 'joy', nod: 'yes', hurt: 'cry', pain: 'block', eat: 'eat' };

// 0.9.1: place the bubble's tail just above the top of his head in the resting pose. Hops don't move it.
const BUBBLE_GAP = 6, TAIL = 11;
function placeBubble(name) {
  if (M3) { // from the top of his head in the resting pose (sitting is lower than standing)
    const r = M3.canvas.getBoundingClientRect(), headY = r.top + M3.headTop(name === 'sleep' ? (M3.has('sit') ? 'sit' : poseLoop || 'idle') : 'idle');
    let bottom = Math.max(0, window.innerHeight - headY + BUBBLE_GAP + TAIL);
    const over = 2 - (window.innerHeight - bottom - bubble.offsetHeight); if (over > 0) bottom = Math.max(0, bottom - over);
    bubble.style.bottom = bottom + 'px'; return;
  }
  bubble.style.bottom = '70px'; // nothing built yet
}
function play(name, { repeat = true, done = null } = {}) {
  if (M3) { // mood names map onto official OSRS animations; emote names (dance, wave...) play as they are
    const was = cur; cur = name; loop = repeat; onDone = null; nextAt = Infinity; placeBubble(name);
    zzz.classList.toggle('on', name === 'sleep');
    // 0.12.0: while Discord says you're training, his base loop is that skill (with his best gear), and he doesn't rest
    const training = !!(mascotCfg?.activity && M3.has('act'));
    if (training && (name === 'idle' || name === 'sleep')) { zzz.classList.remove('on'); M3.play('act'); return; }
    if (restModel && name !== 'sleep') { swapModel(null).then(() => { if (cur === name) play(name, { repeat, done }); }); return; }
    const anim = MASCOT_MAP[name] || name;
    if (name === 'sleep' && was !== 'sleep') rest();
    else if (name === 'sleep' && restModel) M3.play(restModel === 'pose' ? poseLoop : 'rest');
    else if (!M3.play(anim, { repeat, done })) done && done();
    return;
  }
  cur = name; placeBubble(name); zzz.classList.toggle('on', name === 'sleep'); if (done) setTimeout(done, 600);
}

// ---- behaviour ----
let state = 'sleep', sleepTimer = 0, bubbleTimer = 0;
function say(text, ms = 6500, actions = []) {
  bubbleText.textContent = text;
  bubbleActions.innerHTML = '';
  for (const a of actions) {
    const btn = document.createElement('button'); btn.textContent = a.label;
    btn.addEventListener('click', (e) => { e.stopPropagation(); if (a.run) a.run(); else window.buddy?.action(a.id); bubble.classList.remove('show', 'hov'); setHot(false); });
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
function pet() {
  clearTimeout(sleepTimer); const was = state;
  const go = () => { play('nod', { repeat: false, done: () => play('idle') }); hearts(4); say(pick('pet')); scheduleSleep(9000); };
  if (was === 'sleep') wakeUp(go); else { state = 'awake'; go(); }
}
// Special moves used by milestone alerts.
function celebrate() {
  play('cheer', { repeat: false, done: () => play('dance', { repeat: false, done: () => play('idle') }) });
  bigBeam(EX.beam?.purple ? 'purple' : 'white').then(L => {
    if (L || layers.beam) return; // the picture stands in until the 3D beam is unlocked
    const g = document.createElement('img'); g.src = '../assets/clan/fun/loot-purple.webp'; g.className = 'loot';
    stage.insertBefore(g, wrap); setTimeout(() => g.remove(), 4200);
  });
  hearts(5, '★');
}
function tapFoot(n = 3) { play('nod', { repeat: false, done: () => (n > 1 ? tapFoot(n - 1) : play(state === 'hurt' ? 'hurt' : 'idle')) }); }
function special(anim) { if (anim === 'celebrate') { celebrate(); return true; } if (anim === 'tap') { tapFoot(); return true; } return false; }

function onMood({ mood, message, actions = [], anim }) {
  clearTimeout(sleepTimer);
  if (mood === 'ok') { if (state === 'hurt') state = 'awake'; setDot(''); if (message) say(message, 7000, actions); if (state !== 'sleep') { play('idle'); scheduleSleep(5000); } return; }
  if (mood === 'cheer') {
    const go = () => { if (!special(anim)) play(anim || 'hop', { repeat: false, done: () => play('idle') }); say(message || cheerLine(), 9000, actions); if (message) hearts(2, '★'); if (/\b99\b/.test(message || '')) bigBeam('white'); else if (/^New collection log item/.test(message || '')) bigBeam('purple'); state = 'awake'; scheduleSleep(12000); };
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
wrap.addEventListener('mousedown', e => { if (e.button === 0 && onHim(e.clientX, e.clientY)) down = { x: e.screenX, y: e.screenY, moved: false }; });
document.addEventListener('mousedown', e => { const L = e.button === 0 && !down && onLayer(e.clientX, e.clientY); if (L) { e.stopPropagation(); L.click?.(); } });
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
wrap.addEventListener('dblclick', e => { if (onHim(e.clientX, e.clientY)) window.buddy?.action('open-panel'); });
wrap.addEventListener('contextmenu', e => { e.preventDefault(); if (onHim(e.clientX, e.clientY)) window.buddy?.action('context-menu'); });
// 0.9.1 click-through: the window ignores the mouse (Electron still forwards moves to us). Only his
// own pixels, the bubble's buttons and its × catch clicks; the bubble text, padding and empty space never do.
let hot = false, overHim = false, peekTimer = 0, pixelHits = null;
function onHim(x, y) {
  if (!M3) return false;
  const r = M3.canvas.getBoundingClientRect(); // his drawn pixels, with a couple of px of margin
  if (x < r.left || y < r.top || x >= r.right || y >= r.bottom) return false;
  try { return M3.hit(x - r.left, y - r.top, 2); } catch { return false; }
}
// 0.13.0: a pet or visitor under the mouse
function onLayer(x, y) {
  for (const k of ['visitor', 'pet', 'follower']) { const L = layers[k]; if (!L?.m) continue; const r = L.m.canvas.getBoundingClientRect();
    if (x >= r.left && y >= r.top && x < r.right && y < r.bottom) try { if (L.m.hit(x - r.left, y - r.top, 3)) return L; } catch {} }
  return null;
}
function setHot(v) { if (v === hot) return; hot = v; window.buddy?.ignoreMouse(!v); }
function track(x, y) {
  if (down) return setHot(true);                        // keep the mouse while dragging
  const r = bubble.getBoundingClientRect(), shown = bubble.classList.contains('show');
  bubble.classList.toggle('hov', shown && x >= r.left - 12 && x <= r.right + 12 && y >= r.top - 12 && y <= r.bottom + 4);
  const el = document.elementFromPoint(x, y);
  const onBtn = !!(shown && el && el.closest('#bubble button')) || !!(el && el.closest('#clue.on, #rw.on'));
  const onB = onHim(x, y), onL = !!onLayer(x, y);
  if (onB !== overHim) {                             // hover "peek" line after resting on him for a moment
    overHim = onB; clearTimeout(peekTimer);
    if (onB) peekTimer = setTimeout(() => { if (!bubble.classList.contains('show') && state !== 'hurt') window.buddy?.action('peek'); }, 900);
  }
  document.body.style.cursor = onB || onL ? 'pointer' : 'default';
  setHot(onBtn || onB || onL);
}
window.addEventListener('mousemove', e => track(e.clientX, e.clientY));
document.addEventListener('mouseleave', () => { if (!down) { bubble.classList.remove('hov'); overHim = false; clearTimeout(peekTimer); setHot(false); } });
window.buddy?.onUnhot?.(() => { hot = false; bubble.classList.remove('hov'); overHim = false; clearTimeout(peekTimer); });
document.getElementById('bubble-x').addEventListener('click', e => { e.stopPropagation(); clearTimeout(bubbleTimer); bubble.classList.remove('show', 'hov'); setHot(false); });

// 0.11.0: load his model, and the random "idle extras" (a cute or funny emote now and then)
let told = false;
async function setMascot(m) {
  const prev = mascotCfg; mascotCfg = m || { kind: 'none' };
  bubble.setAttribute('aria-label', mascotCfg.she ? 'What she says' : 'What he says');
  const want = (mascotCfg.kind === 'osrs' || mascotCfg.kind === 'char') && window.Mascot3D;
  if (want && M3 && prev && prev.ver === mascotCfg.ver && !restModel) M3.set({ look: mascotCfg.look, size: mascotCfg.size, face: mascotCfg.face });
  else if (want) {
    let buf = null; try { buf = await window.buddy?.mascotData?.(); } catch {}
    restModel = null; if (M3) { M3.dispose(); M3 = null; } for (const k of Object.keys(modelBufs)) delete modelBufs[k]; // the pose and cup follow his look
    if (buf) try { M3 = Mascot3D.create(wrap, buf, mascotCfg); } catch (e) { console.warn('mascot', e); M3 = null; }
  } else if (M3) { M3.dispose(); M3 = null; restModel = null; }
  cv.style.display = 'none';
  let name = cur || 'sleep'; cur = null; if (name === 'wake') name = 'idle';
  play(state === 'hurt' ? 'hurt' : name);
  if (!M3 && !told) { told = true; say("Open RuneLite once and log in, so I can build your character from the game files.", 12000); }
  scheduleExtra(); paintLayers(); requestAnimationFrame(placeClue);
}
// 0.12.0 rest: he sits down once, then loops a rest animation. Several can be ticked in Settings; he takes turns
// (each time he rests, or every 10 / 30 minutes). The tea break needs his cup, which is its own small model.
let restModel = null, restIdx = 0, restAt = 0, restPick = null;
// 0.15.0: the Resting plugin's poses use a model of their own (no weapon or shield). [sit down first, then loop]
const POSES = { sleep: ['p_down', 'p_sleep'], rest: ['p_down', 'p_sleep'], lounge: [null, 'p_lounge'], deeplounge: [null, 'p_deeplounge'], relax: [null, 'p_relax'], leanback: [null, 'p_leanback'] };
let poseLoop = null;
function nextRest() {
  const list = (mascotCfg?.rest || ['sit']).filter(r => (r !== 'cup' && r !== 'doze') || mascotCfg.kind === 'char');
  const every = mascotCfg?.restEvery || '10', soon = Date.now() - restAt < 5000; // a settings refresh re-sends him to rest: keep the same one
  const fresh = !soon && (every === 'each' || !restPick || Date.now() - restAt > (+every || 10) * 60e3);
  if (fresh || !list.includes(restPick)) { restPick = list[restIdx++ % (list.length || 1)] || 'sit'; restAt = Date.now(); }
  return restPick;
}
function rest() {
  const r = nextRest(); zzz.classList.toggle('on', r === 'sit' || r === 'doze' || r === 'sleep');
  if (POSES[r]) { const [down, loopA] = POSES[r];
    swapModel('pose').then(ok => { if (cur !== 'sleep') return; if (!ok || !M3.has(loopA)) { if (restModel) swapModel(null).then(() => cur === 'sleep' && sitDown()); else sitDown(); return; }
      poseLoop = loopA; if (down && M3.has(down)) M3.play(down, { repeat: false, done: () => { if (cur === 'sleep' && restModel === 'pose') M3.play(loopA); } }); else M3.play(loopA); });
    return; }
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
// 0.15.0: the scroll lies right on his feet
function placeClue() {
  if (!M3) { clueEl.style.left = '12px'; clueEl.style.bottom = '10px'; return; }
  const r = M3.canvas.getBoundingClientRect();
  clueEl.style.left = Math.round(r.left + r.width / 2 - 18) + 'px';
  clueEl.style.bottom = Math.max(2, Math.round(window.innerHeight - r.bottom + r.height * 0.05 - 6)) + 'px';
}
window.addEventListener('resize', () => { placeClue(); if (rw.classList.contains('on')) placeReward(); });
// coins show the game's stack picture for the amount; stack numbers like the game: K from 100,000, M from 10 million
const coinPic = q => q >= 10000 ? 1004 : q >= 1000 ? 1003 : q >= 250 ? 1002 : q >= 100 ? 1001 : q >= 25 ? 1000 : q >= 5 ? 999 : q >= 2 ? 994 + q : 995;
const stackTxt = q => q >= 1e7 ? [Math.floor(q / 1e6) + 'M', 'g'] : q >= 1e5 ? [Math.floor(q / 1e3) + 'K', 'w'] : [q.toLocaleString('en-US'), ''];
// the reward window sits just above his head, its pointer on him; the window grows upward to make room
async function placeReward() {
  if (!M3) return;
  const need = rw.offsetHeight + 14, r0 = M3.canvas.getBoundingClientRect(), head0 = r0.top + M3.headTop(cur === 'sleep' ? (M3.has('sit') ? 'sit' : poseLoop || 'idle') : 'idle');
  const grow = Math.max(0, need + 6 - head0);
  if (grow > 0 && window.innerHeight < 320 + grow) { await window.buddy?.grow?.(grow); await new Promise(res => setTimeout(res, 60)); }
  const r = M3.canvas.getBoundingClientRect(), head = r.top + M3.headTop(cur === 'sleep' ? (M3.has('sit') ? 'sit' : poseLoop || 'idle') : 'idle');
  const cx = r.left + r.width / 2, w = rw.offsetWidth, left = Math.round(Math.max(4, Math.min(window.innerWidth - w - 4, cx - w / 2)));
  rw.style.left = left + 'px'; rw.style.bottom = Math.round(window.innerHeight - head + 12) + 'px'; rw.style.setProperty('--tip', Math.round(cx - left) + 'px');
}
async function onClue(p) {
  const had = clueHeld.length; clueHeld = p?.held || [];
  placeClue(); clueEl.classList.toggle('on', clueHeld.length > 0); clueEl.querySelector('b').textContent = clueHeld.length > 1 ? clueHeld.length : '';
  if (clueHeld.length) clueEl.querySelector('img').src = await icon(TIER_ITEM[clueHeld[0]]);
  if (p?.tier && clueHeld.length > had) say(`Ooh, a clue scroll (${p.tier})! Click it to open.`, 7000);
}
async function openClue() {
  const r = await window.buddy?.clueOpen?.(); if (!r?.ok) return;
  clueHeld = clueHeld.slice(1); onClue({ held: clueHeld });
  const items = r.items.map(i => i.id === 995 ? { ...i, pic: coinPic(i.qty) } : { ...i, pic: i.id });
  const ids = [...new Set([r.casket, ...items.map(i => i.pic), ...items.map(i => i.id)])], g = await window.buddy?.icons?.(ids) || {}, pic = id => window.ItemIcon ? ItemIcon.draw(g[id], id) : '';
  const t = r.tier[0].toUpperCase() + r.tier.slice(1);
  rw.querySelector('h4').innerHTML = `<img src="${pic(r.casket)}"> ${t} Treasure Trail`;
  rw.querySelector('.g').innerHTML = items.map(i => { const [t, c] = stackTxt(i.qty); return `<div class="c ${i.rare ? 'rare' : ''}" title="${(g[i.id]?.name || i.name || '').replace(/"/g, '')}">${i.qty > 1 ? `<b class="${c}">${t}</b>` : ''}<img src="${pic(i.pic) || pic(i.id)}"></div>`; }).join('');
  rw.querySelector('.n').innerHTML = `You have completed <span>${r.count}</span> ${r.tier} Treasure Trails.`;
  rw.querySelector('.v').innerHTML = `Your treasure is worth around <span>${r.worth.toLocaleString()}</span> coins!`;
  rw.style.visibility = 'hidden'; rw.classList.add('on'); bubble.classList.remove('show');
  await placeReward(); rw.style.visibility = '';
  const names = (r.rares || (r.rare ? [r.rare] : [])).map(id => g[id]?.name || r.items.find(i => i.id === id)?.name).filter(Boolean), name = r.rare ? names.join(', ') || 'Something shiny' : null;
  afterReward = r.third ? `3RD AGE?! ${name}! Unlocked!` : r.rare ? (r.wearable ? `${name}! Into the log, and unlocked to wear.` : `${name}! Into the log it goes.`) : 'Junk again. Next one, maybe.';
  if (r.rare) { clearTimeout(sleepTimer); wakeUp(() => { state = 'awake'; play('cheer', { repeat: false, done: () => { play('idle'); scheduleSleep(9000); } }); }); }
}
function closeReward() { rw.classList.remove('on'); window.buddy?.grow?.(0); setHot(false); if (afterReward) { say(afterReward, 6000); afterReward = null; } }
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
  let pool = (pick ? [pick] : (mascotCfg.extras || [])).filter(n => M3.has(n));
  if (!pick && EX.capeEmotes && M3.has('cape') && !restModel) pool = pool.concat(['cape', 'cape', 'cape']); // 0.13.0: in a skill cape he often shows it off
  if (!pool.length) return false;
  const n = pool[Math.floor(Math.random() * pool.length)];
  clearTimeout(sleepTimer);
  const go = () => { state = 'awake'; const big = n === 'cape'; if (big) M3.set({ zoom: 1.7 }); // the cape's tree, anvil or fish needs room: he steps back
    play(n, { repeat: false, done: () => { if (big) M3?.set({ zoom: 1 }); play('idle'); scheduleSleep(7000); } }); };
  if (n === 'cape' && restModel) swapModel(null).then(() => wakeUp(go)); else wakeUp(go);
  return true;
}

// ---- 0.13.0 extras: layers next to (or behind) him, each its own small 3D view at his scale ----
let EX = { capeEmotes: true, pets: [], follower: null, events: true, beam: { mode: 'big' } };
const stage = document.getElementById('stage'), layers = {}, extraBufs = {};
async function extraBuf(what) { const k = JSON.stringify(what); if (!extraBufs[k]) { try { extraBufs[k] = await window.buddy?.extraModel?.(what); } catch {} if (!extraBufs[k]) delete extraBufs[k]; } return extraBufs[k]; }
const tallNow = () => { const b = M3?.info?.bounds; return b ? Math.max(1, b.maxY - Math.min(0, b.minY)) : 0; };
function dropLayer(k) { const L = layers[k]; if (!L) return; cancelAnimationFrame(L.raf); clearTimeout(L.t); try { L.m?.dispose(); } catch {} L.el.remove(); delete layers[k]; }
async function addLayer(k, what, { dx = 0, face = 0, behind = false, anim = 'idle' } = {}) {
  dropLayer(k); if (!M3) return null;
  const buf = await extraBuf(what); if (!buf || !M3) return null;
  const el = document.createElement('div'); el.className = 'layer ' + k; if (behind) el.style.zIndex = 0;
  stage.insertBefore(el, behind ? wrap : bubble);
  let m; try { m = Mascot3D.create(el, buf, { look: mascotCfg?.look, size: mascotCfg?.size, face, refTall: tallNow() }); } catch (e) { console.warn('layer', e); el.remove(); return null; }
  m.play(anim); const L = layers[k] = { el, m, x: dx }; el.style.transform = `translateX(calc(-50% + ${dx}px))`; return L;
}
const halfW = () => (window.innerWidth / 2);
// the light beam: behind him, always (white or purple, once unlocked) or for about 20 seconds when something big happens
async function showBeam(color) { const L = await addLayer('beam', { beam: color }, { behind: true }); if (L) L.color = color; return L; }
async function bigBeam(color) {
  const b = EX.beam || {}; if (b.mode !== 'big' || !b[color] && !(color === 'purple' && b.white)) return;
  const c = b[color] ? color : 'white';
  const L = await showBeam(c); if (L) L.t = setTimeout(() => { if (layers.beam === L) dropLayer('beam'); }, 20000);
  return L;
}
function paintBeam() { const b = EX.beam || {}; if ((b.mode === 'white' || b.mode === 'purple') && b[b.mode]) { if (layers.beam?.color !== b.mode) showBeam(b.mode); } else if (layers.beam && !layers.beam.t) dropLayer('beam'); }
// pets: every 10 to 20 minutes one of yours walks in from the side, says hello, and walks back out. Click it to see who it is.
let petTimer = 0;
function schedulePet() { clearTimeout(petTimer); if (!EX.pets?.length || EX.follower) return; /* 0.15.0: none walk past while one hangs out */ petTimer = setTimeout(() => { walkPet(); schedulePet(); }, (10 + Math.random() * 10) * 60e3); }
async function walkPet(now) {
  if (!M3 || layers.pet || layers.visitor || state === 'hurt' || (!now && document.hidden)) return;
  if (EX.follower) { if (now) say('A pet is hanging out with me, so the others stay away.', 4000); return; }
  const list = (EX.pets || []).filter(p => p.id !== EX.follower); if (!list.length) return;
  const p = list[Math.floor(Math.random() * list.length)], fromRight = Math.random() < 0.5, edge = halfW() + 40, stop = fromRight ? 70 : -70;
  // 0.15.0: a model at +90 looks right, so it always faces the way it moves (moving left = -90), and turns on the spot before leaving
  const FACE = d => (d < 0 ? -90 : 90);
  const L = await addLayer('pet', { npc: p.id }, { dx: fromRight ? edge : -edge, face: FACE(fromRight ? -1 : 1), anim: 'walk' }); if (!L) return;
  L.click = () => say(`${p.name}. One of your pets.`, 4000);
  let x = L.x, dir = fromRight ? -1 : 1, stage2 = 0;
  const turn = (from, to, then) => { const t0 = performance.now(); const f = (t) => { if (layers.pet !== L) return; const k = Math.min(1, (t - t0) / 450); L.m.set({ face: from + (to - from) * k }); if (k < 1) requestAnimationFrame(f); else then(); }; requestAnimationFrame(f); };
  const step = () => {
    if (layers.pet !== L) return;
    if (stage2 === 0) { x += dir * 1.4; L.m.set({ face: FACE(dir) }); if ((dir < 0 && x <= stop) || (dir > 0 && x >= stop)) { stage2 = 1; L.m.play('idle'); const look = dir < 0 ? -30 : 30; L.m.set({ face: look }); setTimeout(() => { if (layers.pet !== L) return; dir = -dir; turn(look, FACE(dir), () => { stage2 = 2; L.m.play('walk'); }); }, 2500); } }
    else if (stage2 === 2) { x += dir * 1.4; if (Math.abs(x) > edge) { dropLayer('pet'); return; } }
    L.el.style.transform = `translateX(calc(-50% + ${x}px))`; L.raf = requestAnimationFrame(step);
  };
  L.raf = requestAnimationFrame(step);
}
function paintFollower() {
  const p = (EX.pets || []).find(x => x.id === EX.follower);
  if (!p) { dropLayer('follower'); return; }
  if (layers.follower?.id === p.id) return;
  addLayer('follower', { npc: p.id }, { dx: -62, face: 25 }).then(L => { if (L) { L.id = p.id; L.click = () => say(`${p.name} follows you around.`, 4000); } });
}
// random events: the visitor stands next to him for 2 minutes. Click them (or the button) for the reward.
async function visit(ev) {
  if (!ev || !M3) return;
  const L = await addLayer('visitor', { npc: ev.npc }, { dx: 72, face: -30 }); if (!L) return;
  const claim = () => { window.buddy?.action('visitor:' + ev.token); dropLayer('visitor'); bubble.classList.remove('show'); };
  L.click = claim; L.t = setTimeout(() => { if (layers.visitor === L) { dropLayer('visitor'); } }, 120e3);
  say(`${ev.name}: "${ev.line}"`, 120e3, [{ label: 'Talk', run: claim }]);
}
function paintLayers() { if (!M3) { for (const k of Object.keys(layers)) dropLayer(k); return; } for (const L of Object.values(layers)) try { L.m.set({ look: mascotCfg?.look, size: mascotCfg?.size }); } catch {} paintBeam(); paintFollower(); }
function setExtras(x) { EX = { ...EX, ...(x || {}) }; paintLayers(); schedulePet(); }
Promise.resolve().then(async () => {
  window.__buddy = { play, say, onMood, celebrate, dayMood, onClick, pet, setMascot, idleExtra, walkPet, showBeam, visit, get state() { return state; }, get mascot() { return M3; } };
  sleep();
  window.buddy?.onMood(onMood);
  window.buddy?.onExtras?.(setExtras);
  window.buddy?.onExtrasDo?.(k => { if (k === 'pet') walkPet(true); });
  window.buddy?.onVisitor?.(visit);
  window.buddy?.onMascot?.(setMascot);
  window.buddy?.onClue?.(onClue);
  window.buddy?.onMascotPlay?.(n => { if (!idleExtra(n) && M3 && M3.has(n)) { state = 'awake'; play(n, { repeat: false, done: () => { play('idle'); scheduleSleep(7000); } }); } });
  window.buddy?.onSkin?.(st => { // 0.10.0: bubble colours follow the skin (unless turned off)
    if (!window.BBSkin) return; const eff = BBSkin.drawn(st); // 0.27.0: Glass effect off = the cream Classic bubble
    document.body.classList.toggle('glass', eff === 'glass' && st.bubble !== false); const c = BBSkin.bubble(eff, st.bubble !== false);
    ['bg', 'ink', 'line', 'btn', 'btxt'].forEach((k, i) => document.documentElement.style.setProperty('--bb-' + k, c[i]));
  });
  window.buddy?.onTips(t => { tips = Array.isArray(t) ? t : []; });
  window.buddy?.onPeek?.(text => { if (!bubble.classList.contains('show')) say(text, 5000); });
  window.buddy?.onDo(cmd => { if (cmd === 'celebrate') return onMood({ mood: 'cheer', anim: 'celebrate', message: '*purple loot dance*' }); if (cmd === 'pet') pet(); else if (cmd === 'cheer') onMood({ mood: 'cheer' }); });
  window.buddy?.ready();
});
