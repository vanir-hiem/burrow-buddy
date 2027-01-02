// 0.11.0: draws the OSRS mascot in the see-through desktop window. Bundled with esbuild + three 0.170.0 into
// src/renderer/mascot3d.js (see tools/mascot3d/README.md). Input is the file built by src/core/osrs-bake.js.
// Only official OSRS animations play: each frame is a whole-model pose baked from the game's own animation data.
import { WebGLRenderer, Scene, OrthographicCamera, HemisphereLight, DirectionalLight, BufferGeometry, BufferAttribute,
  Mesh, MeshLambertMaterial, Group, SRGBColorSpace, MathUtils, Vector3 } from 'three';

const TICK = 20; // the game's animation clock: frame lengths are in 20 ms client ticks
const SIZES = { S: [120, 170], M: [150, 210], L: [180, 250] };

function parse(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  if (String.fromCharCode(...u8.subarray(0, 4)) !== 'BBM1') throw new Error('not a mascot file');
  const hl = dv.getUint32(4, true), H = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + hl).filter(c => c !== 0)));
  let o = 8 + hl;
  const idx = new Uint32Array(buf, o, H.T * 3); o += H.T * 12;
  const col = new Uint8Array(buf, o, H.T * 4); o += H.T * 4; o += (4 - (o % 4)) % 4;
  const frames = []; for (let i = 0; i < H.nFrames; i++) { frames.push(new Int16Array(buf, o, H.V * 3)); o += H.V * 6; }
  return { H, idx, col, frames };
}

window.Mascot3D = { SIZES, create(host, buf, opts = {}) {
  const M = parse(buf), { H, idx, col, frames } = M;
  // 0.13.0: the game draws capes over the body by drawing order, not depth, so here they'd poke through the legs and back
  // when he turns. Nudge the cape's points a little further behind him in every pose (the cape faces come from the baker).
  if (H.cape?.length && !M.capeDone) {
    const cv = new Set(); for (const t of H.cape) for (let k = 0; k < 3; k++) cv.add(idx[t * 3 + k]);
    const f0 = frames[0]; let cz = 0, bz = 0; for (const v of cv) cz += f0[v * 3 + 2]; for (let v = 0; v < H.V; v++) bz += f0[v * 3 + 2];
    // 0.17.0: a flat 3.5% push left a gap between his back and the cape. Now the cape stays on the shoulders and only
    // its lower part moves back, where the legs swing through it (0.6% of his height at the top, 2.4% at the hem).
    const dir = cz / cv.size < bz / H.V ? -1 : 1, tall = H.bounds.maxY - H.bounds.minY;
    let top = -Infinity, bot = Infinity; for (const v of cv) { const y = f0[v * 3 + 1]; if (y > top) top = y; if (y < bot) bot = y; }
    const push = new Map(); for (const v of cv) { const t = top > bot ? (top - f0[v * 3 + 1]) / (top - bot) : 1; push.set(v, Math.round(tall * (0.006 + 0.018 * t)) * dir); }
    for (const f of frames) for (const [v, p] of push) f[v * 3 + 2] += p;
    M.capeDone = true;
  }
  // 0.17.0: masks and helms sit right on the face, so with depth drawing the face and hair poked through them (the game
  // draws worn items after the body). The head-slot item is drawn as its own mesh, a few model units nearer the camera
  // in depth only (its shape and place don't change), so whatever is just under it stays hidden.
  const headT = new Set(H.head || []);
  const st = { look: opts.look || 'pixel', size: SIZES[opts.size] ? opts.size : 'M', face: +opts.face || 0, zoom: +opts.zoom || 1 };
  let renderer, cv, w, h;
  const scene = new Scene();
  scene.add(new HemisphereLight(0xfff4e6, 0x3a2a1e, 1.9));
  const key = new DirectionalLight(0xffffff, 1.5); key.position.set(1.5, 2.5, 3); scene.add(key);
  const cam = new OrthographicCamera(-1, 1, 1, -1, -2000, 2000);
  const pivot = new Group(); scene.add(pivot);

  const lin = v => Math.pow(v / 255, 2.2); // the game's colours are sRGB; three.js lights in linear space
  // flat-coloured triangles, one mesh for solid faces and one for see-through ones (capes, glows)
  const parts = [];
  for (const solid of [true, false]) for (const onTop of [false, true]) {
    const tris = []; for (let t = 0; t < H.T; t++) if ((col[t * 4 + 3] === 255) === solid && headT.has(t) === onTop) tris.push(t);
    if (!tris.length) continue;
    const pos = new Float32Array(tris.length * 9), c = new Float32Array(tris.length * 12), map = new Uint32Array(tris.length * 3);
    tris.forEach((t, i) => { for (let k = 0; k < 3; k++) { map[i * 3 + k] = idx[t * 3 + k];
      c.set([lin(col[t * 4]), lin(col[t * 4 + 1]), lin(col[t * 4 + 2]), col[t * 4 + 3] / 255], (i * 3 + k) * 4); } });
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('color', new BufferAttribute(c, 4));
    const mat = new MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: !solid, depthWrite: solid });
    if (onTop) mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  gl_Position.z -= 0.006 * gl_Position.w;'); };
    const mesh = new Mesh(g, mat); mesh.frustumCulled = false; pivot.add(mesh); parts.push({ g, map, pos });
  }
  function pose(fi) {
    const f = frames[fi] || frames[0];
    for (const p of parts) { const { map, pos } = p; for (let i = 0; i < map.length; i++) { const v = map[i] * 3; pos[i * 3] = f[v]; pos[i * 3 + 1] = f[v + 1]; pos[i * 3 + 2] = f[v + 2]; }
      p.g.attributes.position.needsUpdate = true; p.g.computeVertexNormals(); }
  }
  // camera: fit the standing pose so his feet sit near the bottom and there's room for arms and jumps
  // 0.13.0: pets pass the player's height (refTall) so they come out at their real size next to him, standing on the floor (0)
  const B = opts.refTall ? { ...H.bounds, minY: Math.min(0, H.bounds.minY) } : H.bounds, tall = opts.refTall || (B.maxY - B.minY);
  function frame() {
    const scale = (h * 0.74) / tall / st.zoom;       // css px per model unit (0.13.0: zoom > 1 steps back, for big cape emotes)
    const hw = w / 2 / scale, top = B.minY + (h * 0.95) / scale, bottom = B.minY - (h * 0.05) / scale;
    cam.left = -hw; cam.right = hw; cam.top = top; cam.bottom = bottom; cam.updateProjectionMatrix();
    cam.position.set(0, 0, 1000); cam.lookAt(0, 0, 0);
    pivot.rotation.set(MathUtils.degToRad(6), MathUtils.degToRad(st.face), 0);
  }
  function mount() {
    if (renderer) { renderer.dispose(); renderer.forceContextLoss(); cv.remove(); }
    [w, h] = SIZES[st.size];
    renderer = new WebGLRenderer({ antialias: st.look !== 'pixel', alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    renderer.outputColorSpace = SRGBColorSpace; renderer.setClearColor(0, 0);
    renderer.setPixelRatio(st.look === 'pixel' ? 0.25 : Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(w, h); cv = renderer.domElement; cv.className = 'mascot3d' + (opts.cls ? ' ' + opts.cls : '');
    cv.style.imageRendering = st.look === 'pixel' ? 'pixelated' : 'auto';
    opts.append ? host.append(cv) : host.prepend(cv); frame(); dirty = true;
  }
  // playback
  let cur = null, fi = 0, nextAt = 0, onDone = null, loop = true, dirty = true, shown = -1, stop = false, raf = 0, timer = 0;
  // The loop sleeps until the next picture is due (about 15 a second) instead of waking with every screen refresh.
  function wake() { clearTimeout(timer); if (!stop && !raf) raf = requestAnimationFrame(tick); }
  function play(name, { repeat = true, done = null } = {}) {
    const a = H.anims[name] || H.anims.idle; if (!a) return false;
    cur = a; fi = 0; loop = repeat; onDone = done; nextAt = performance.now() + a.lengths[0] * TICK; dirty = true; wake(); return true;
  }
  function tick(t) {
    raf = 0; if (stop) return;
    if (cur && t >= nextAt) {
      if (fi + 1 >= cur.frames.length) { if (loop) fi = cur.step > 0 ? cur.frames.length - cur.step : 0; else { const d = onDone; onDone = null; nextAt = Infinity; if (d) d(); } }
      else fi++;
      if (cur && nextAt !== Infinity) nextAt = t + cur.lengths[fi] * TICK;
      dirty = true;
    }
    const want = cur ? cur.frames[fi] : 0;
    if (dirty && !document.hidden) { if (want !== shown) { pose(want); shown = want; } renderer.render(scene, cam); dirty = false; }
    clearTimeout(timer); if (cur && nextAt !== Infinity) timer = setTimeout(wake, Math.max(0, nextAt - performance.now() - 8));
  }
  // top of the model in a given animation's first frame, in css px from the canvas top (for the bubble)
  const tops = {};
  function headTop(name) {
    const a = H.anims[name] || H.anims.idle; const k = a ? a.frames[0] : 0;
    if (!(k in tops)) { const f = frames[k]; let my = -Infinity; for (let v = 1; v < f.length; v += 3) my = Math.max(my, f[v]); tops[k] = my; }
    const p = new Vector3(0, tops[k], 0); p.applyAxisAngle(new Vector3(1, 0, 0), MathUtils.degToRad(6)); p.project(cam);
    return (1 - (p.y + 1) / 2) * h;
  }
  // is there a drawn pixel at (x, y) css px from the canvas corner?
  function hit(x, y, margin = 0) {
    const gl = renderer.getContext(), sw = gl.drawingBufferWidth, sh = gl.drawingBufferHeight;
    const px = Math.floor(x / w * sw), py = sh - 1 - Math.floor(y / h * sh), m = Math.max(0, Math.round(margin * sw / w));
    const x0 = Math.max(0, px - m), y0 = Math.max(0, py - m), x1 = Math.min(sw - 1, px + m), y1 = Math.min(sh - 1, py + m);
    if (x1 < x0 || y1 < y0) return false; const a = new Uint8Array((x1 - x0 + 1) * (y1 - y0 + 1) * 4);
    gl.readPixels(x0, y0, x1 - x0 + 1, y1 - y0 + 1, gl.RGBA, gl.UNSIGNED_BYTE, a);
    for (let i = 3; i < a.length; i += 4) if (a[i] > 16) return true; return false;
  }
  mount(); pose(0); shown = 0; wake();
  return {
    info: H, get canvas() { return cv; }, get size() { return [w, h]; }, has: n => !!H.anims[n], play, headTop, hit,
    set(o) { const re = (o.look && o.look !== st.look) || (o.size && o.size !== st.size); Object.assign(st, o); if (!SIZES[st.size]) st.size = 'M';
      if (re) { mount(); shown = -1; } else { frame(); dirty = true; } wake(); },
    dispose() { stop = true; clearTimeout(timer); renderer.dispose(); renderer.forceContextLoss(); cv.remove(); // 0.13.0: give the 3D slot back right away (browsers keep about 16)
      parts.forEach(p => p.g.dispose()); }
  };
} };
