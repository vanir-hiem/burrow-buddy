// 0.18.0 Spaces: the scene behind a character card. Bundled with three 0.170.0 into src/renderer/space3d.js (see README.md).
// One WebGL canvas: a floor made from one of the game's own textures
// (lava, ice, planks...), the character, pets that wander about and scenery (trophy displays, mounted capes, braziers),
// all from the game files on this PC. The sky is drawn by the page behind the see-through canvas; the floor fades into
// it with fog, the way the game fades the far ground into its sky colour.
import { WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, BufferGeometry, BufferAttribute, Mesh,
  MeshLambertMaterial, MeshBasicMaterial, Group, SRGBColorSpace, MathUtils, PlaneGeometry, DataTexture, RepeatWrapping,
  NearestFilter, LinearMipmapLinearFilter, Fog, Color, Raycaster, Vector2, Plane, Vector3, CanvasTexture } from 'three';

const TICK = 20, TILE = 128;
function parse(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  if (String.fromCharCode(...u8.subarray(0, 4)) !== 'BBM1') throw new Error('not a model file');
  const hl = dv.getUint32(4, true), H = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + hl).filter(c => c !== 0)));
  let o = 8 + hl; const idx = new Uint32Array(buf, o, H.T * 3); o += H.T * 12;
  const col = new Uint8Array(buf, o, H.T * 4); o += H.T * 4; o += (4 - (o % 4)) % 4;
  const frames = []; for (let i = 0; i < H.nFrames; i++) { frames.push(new Int16Array(buf, o, H.V * 3)); o += H.V * 6; }
  return { H, idx, col, frames };
}
const lin = v => Math.pow(v / 255, 2.2);

// one model (character, pet or scenery) with the game's own animation frames
class Actor {
  constructor(buf, o = {}) {
    const { H, idx, col, frames } = parse(buf); Object.assign(this, { H, frames, anim: null, fi: 0, next: 0, o });
    this.group = new Group(); this.pivot = new Group(); this.group.add(this.pivot);
    // stand it on the floor by its lowest point over its idle and walk frames: some pets are modelled hovering below
    // their own centre (Skotos) or up in the air (the heron). o.hover keeps a little gap so wings don't clip.
    if (o.ground) { const A = H.anims || {}, use = new Set([...(A.idle?.frames || []), ...(A.walk?.frames || [])]); if (!use.size) use.add(0);
      let lo = Infinity; for (const fi of use) { const f = frames[fi] || frames[0]; for (let i = 1; i < f.length; i += 3) if (f[i] < lo) lo = f[i]; }
      if (!isFinite(lo)) lo = H.bounds.minY; this.pivot.position.y = -lo + (o.hover || 0); }
    const headT = new Set(H.head || []); this.parts = [];
    for (const solid of [true, false]) for (const onTop of [false, true]) {
      const tris = []; for (let t = 0; t < H.T; t++) if ((col[t * 4 + 3] === 255) === solid && headT.has(t) === onTop) tris.push(t);
      if (!tris.length) continue;
      const pos = new Float32Array(tris.length * 9), c = new Float32Array(tris.length * 12), map = new Uint32Array(tris.length * 3);
      tris.forEach((t, i) => { for (let k = 0; k < 3; k++) { map[i * 3 + k] = idx[t * 3 + k]; c.set([lin(col[t * 4]), lin(col[t * 4 + 1]), lin(col[t * 4 + 2]), col[t * 4 + 3] / 255], (i * 3 + k) * 4); } });
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('color', new BufferAttribute(c, 4));
      const mat = new MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: !solid, depthWrite: solid });
      if (onTop) mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  gl_Position.z -= 0.004 * gl_Position.w;'); };
      const m = new Mesh(g, mat); m.frustumCulled = false; this.pivot.add(m); this.parts.push({ g, map, pos });
    }
    // a soft round shadow on the floor, like the dark patch under him in the old box
    const sh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, fog: false }));
    const b = H.bounds, r = Math.max(60, Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * (o.shadow ?? 0.9));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 1; sh.scale.set(r, r * 0.8, 1); sh.renderOrder = -1; this.group.add(sh);
    this.shown = -1; this.loop = true; this.pose(0); if (H.anims.idle) this.play('idle');
  }
  get tall() { return this.H.bounds.maxY - Math.min(0, this.H.bounds.minY); }
  pose(fi) { if (fi === this.shown) return; this.shown = fi; const f = this.frames[fi] || this.frames[0];
    for (const p of this.parts) { const { map, pos } = p; for (let i = 0; i < map.length; i++) { const v = map[i] * 3; pos[i * 3] = f[v]; pos[i * 3 + 1] = f[v + 1]; pos[i * 3 + 2] = f[v + 2]; }
      p.g.attributes.position.needsUpdate = true; p.g.computeVertexNormals(); } }
  has(name) { return !!this.H.anims[name]; }
  play(name, { repeat = true, done = null, t = performance.now() } = {}) { const a = this.H.anims[name] || this.H.anims.idle; if (!a || (this.anim === a && repeat && this.loop)) return false;
    this.anim = a; this.fi = 0; this.loop = repeat; this.done = done; this.next = t + a.lengths[0] * TICK; this.pose(a.frames[0]); return true; }
  tick(t) { const a = this.anim; if (!a) return;
    while (t >= this.next) {
      if (this.fi + 1 >= a.frames.length) { if (!this.loop) { const d = this.done; this.done = null; this.next = Infinity; if (d) d(); return; } this.fi = a.step > 0 ? a.frames.length - a.step : 0; }
      else this.fi++;
      this.next += a.lengths[this.fi] * TICK; if (this.next < t - 2000) this.next = t; }
    this.pose(a.frames[this.fi]); }
  dispose() { this.parts.forEach(p => p.g.dispose()); }
}
let SH = null;
function shadowTex() { if (SH) return SH; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(0.6, 'rgba(0,0,0,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); SH = new CanvasTexture(c); return SH; }
function texFrom(t) { // { w, h, rgba: Uint8Array }
  const d = new DataTexture(t.rgba, t.w, t.h); d.wrapS = d.wrapT = RepeatWrapping; d.magFilter = NearestFilter; d.minFilter = LinearMipmapLinearFilter;
  d.generateMipmaps = true; d.colorSpace = SRGBColorSpace; d.flipY = false; d.needsUpdate = true; return d; }

// a still picture of one model for the Edit Space lists (one shared drawing surface, made on first use)
let TH = null;
function thumb(buf, w = 120, h = 96, face = 30) {
  if (!TH) { const r = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.outputColorSpace = SRGBColorSpace; r.setClearColor(0, 0);
    const sc = new Scene(); sc.add(new HemisphereLight(0xfff4e6, 0x3a2a1e, 1.9)); const k = new DirectionalLight(0xffffff, 1.5); k.position.set(-1.5, 2.5, 3); sc.add(k);
    TH = { r, sc, cam: new PerspectiveCamera(30, 1, 1, 50000) }; }
  const { r, sc, cam } = TH; r.setSize(w, h, false);
  const a = new Actor(buf, { shadow: 0 }); a.group.children[1].visible = false; a.group.rotation.y = MathUtils.degToRad(face); sc.add(a.group);
  const b = a.H.bounds, tall = Math.max(40, b.maxY - Math.min(0, b.minY)), wide = Math.max(40, b.maxX - b.minX, b.maxZ - b.minZ);
  cam.aspect = w / h; const vf = MathUtils.degToRad(cam.fov), need = Math.max(tall, wide / cam.aspect) * 1.15, dist = need / (2 * Math.tan(vf / 2));
  const cy = (b.maxY + Math.min(0, b.minY)) / 2; cam.position.set(0, cy + dist * 0.25, dist); cam.lookAt(0, cy, 0); cam.updateProjectionMatrix();
  r.render(sc, cam); const url = r.domElement.toDataURL('image/png'); sc.remove(a.group); a.dispose(); return url;
}

window.Space3D = { TILE, parse, thumb, create(host, opts = {}) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: !!opts.keep });
  renderer.outputColorSpace = SRGBColorSpace; renderer.setClearColor(0, 0); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const cv = renderer.domElement; cv.className = 'space3d'; host.prepend(cv);
  const scene = new Scene(); scene.add(new HemisphereLight(0xfff4e6, 0x3a2a1e, 1.9));
  const key = new DirectionalLight(0xffffff, 1.5); key.position.set(-1.5, 2.5, 3); scene.add(key);
  const cam = new PerspectiveCamera(opts.fov || 24, 1, 10, 20000);
  // the floor: one big plane, the texture repeated once per game tile
  const floorMat = new MeshLambertMaterial({ color: 0xffffff }); const floor = new Mesh(new PlaneGeometry(TILE * 80, TILE * 40), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.z = -TILE * 12; scene.add(floor);
  let floorTex = null, scroll = [0, 0];
  const actors = [], walkers = []; let W = 1, Hh = 1, dirty = true, stop = false;
  const ray = new Raycaster(), ground = new Plane(new Vector3(0, 1, 0), 0), hit = new Vector3();
  // where a point on screen (0..1 across, 0..1 down) lands on the floor
  function at(sx, sy) { ray.setFromCamera(new Vector2(sx * 2 - 1, -(sy * 2 - 1)), cam); return ray.ray.intersectPlane(ground, hit) ? hit.clone() : new Vector3(); }
  const st = { anchor: opts.anchor || [0.12, 0.9], height: opts.height || 0.62, cx: opts.cx ?? null };
  function layout() {
    const r = host.getBoundingClientRect(); W = Math.max(50, r.width); Hh = Math.max(50, r.height);
    renderer.setSize(W, Hh, false); cv.style.width = W + 'px'; cv.style.height = Hh + 'px';
    cam.aspect = W / Hh;
    // st.cx (pixels from the left): point the lens straight at the character there, so a very wide card can't bend him
    // at its edge (an off-centre view of the same scene; the rest of the band is drawn around him)
    if (st.cx != null) { const cx = Math.min(W - 1, Math.max(1, st.cx)), Wf = 2 * Math.max(cx, W - cx); cam.setViewOffset(Wf, Hh, Wf / 2 - cx, 0, W, Hh); }
    else if (cam.view) cam.clearViewOffset();
    // scale the view so the main character stands st.height of the card tall, whatever size the card is
    const tall = actors.find(a => a.o.main)?.tall || 200, vfov = MathUtils.degToRad(cam.fov);
    const dist = (tall / st.height) / (2 * Math.tan(vfov / 2)), pitch = MathUtils.degToRad(opts.pitch ?? 14);
    cam.position.set(0, tall * 0.55 + Math.sin(pitch) * dist, Math.cos(pitch) * dist); cam.lookAt(0, tall * 0.55, 0); cam.updateProjectionMatrix();
    for (const a of actors) if (a.o.sx != null) { const p = at(a.o.sx, a.o.sy); a.group.position.set(p.x, 0, p.z); }
    const fogC = new Color(opts.fog || '#000'); scene.fog = new Fog(fogC, dist * 1.4, dist * 4.5);
    dirty = true;
  }
  new ResizeObserver(layout).observe(host);
  // drag left / right on the main character's side of the card to turn him (same as the old box)
  function face(a, deg) { a.group.rotation.y = MathUtils.degToRad(deg); dirty = true; }
  function add(buf, o = {}) { const a = new Actor(buf, o); a.group.rotation.y = MathUtils.degToRad(o.face || 0); if (o.scale) a.group.scale.setScalar(o.scale); scene.add(a.group); actors.push(a); layout(); return a; }
  function remove(a) { const i = actors.indexOf(a); if (i >= 0) actors.splice(i, 1); const j = walkers.findIndex(w => w.a === a); if (j >= 0) walkers.splice(j, 1); scene.remove(a.group); a.dispose(); dirty = true; }
  // pets wander inside a box of the screen (0..1 across, down) and stop now and then
  function roam(buf, box = [0.04, 0.72, 0.96, 0.97], o = {}) { const a = add(buf, { shadow: 0.7, ground: true, ...o }); const p = at(box[0] + Math.random() * (box[2] - box[0]), box[1] + Math.random() * (box[3] - box[1]));
    a.group.position.copy(p); walkers.push({ a, box, to: null, wait: performance.now() + 500 + Math.random() * 3000 }); return a; }
  function setFloor(t) { if (floorTex) floorTex.dispose(); floorTex = t ? texFrom(t) : null; floorMat.map = floorTex; floorMat.color.set(t ? 0xffffff : (opts.floorColor || 0x555555));
    if (floorTex) floorTex.repeat.set(80, 40); floorMat.needsUpdate = true;
    // the game scrolls some textures (lava, water): direction 1-4, speed in pixels
    const d = t?.dir | 0, s = (t?.speed | 0) / (t?.w || 128); scroll = [[0, 0], [0, -1], [-1, 0], [0, 1], [1, 0]][d] || [0, 0]; scroll = [scroll[0] * s, scroll[1] * s]; dirty = true; }
  function setFog(c) { opts.fog = c; if (scene.fog) scene.fog.color.set(c); dirty = true; }
  // only draw while the card is on screen and the window is showing (a hidden tab or a minimised window costs nothing)
  let seen = true; const io = new IntersectionObserver((es) => { seen = es.some(e => e.isIntersecting); }); io.observe(host);
  let last = performance.now(), drawn = 0;
  function tick(t) {
    if (stop) return; requestAnimationFrame(tick);
    if (t - drawn < 30) return; // about 30 frames a second is plenty for the game's 20 ms animation ticks
    const dt = Math.min(100, t - last); last = t;
    if (!seen || document.hidden || !host.offsetParent) return;
    // calm mode (Settings) keeps everything still: one picture, redrawn only when something changes
    const calm = opts.calm?.(); if (calm && !dirty && t - drawn < 1000) return;
    if (!calm) for (const w of walkers) {
      const g = w.a.group;
      if (!w.to && t > w.wait) { const p = at(w.box[0] + Math.random() * (w.box[2] - w.box[0]), w.box[1] + Math.random() * (w.box[3] - w.box[1])); w.to = p; w.a.play('walk', { t }); }
      if (w.to) { const dx = w.to.x - g.position.x, dz = w.to.z - g.position.z, d = Math.hypot(dx, dz), step = dt * 0.16; // ~ the game's walk speed
        if (d <= step) { g.position.x = w.to.x; g.position.z = w.to.z; w.to = null; w.wait = t + 1500 + Math.random() * 5000; w.a.play('idle', { t }); }
        else { g.position.x += dx / d * step; g.position.z += dz / d * step; const want = Math.atan2(dx, dz); let r = want - g.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r)); g.rotation.y += r * Math.min(1, dt / 120); } }
    }
    if (!calm && floorTex && (scroll[0] || scroll[1])) { floorTex.offset.x += scroll[0] * dt / 600; floorTex.offset.y += scroll[1] * dt / 600; }
    if (!calm) for (const a of actors) a.tick(t);
    renderer.render(scene, cam); dirty = false; drawn = t;
  }
  requestAnimationFrame(tick);
  return { face, showFloor(b) { floor.visible = !!b; dirty = true; }, add, remove, roam, setFloor, setFog, layout, at, get actors() { return actors; }, set(o) { Object.assign(st, o); layout(); },
    dispose() { stop = true; io.disconnect(); actors.slice().forEach(remove); renderer.dispose(); renderer.forceContextLoss(); cv.remove(); } };
} };
