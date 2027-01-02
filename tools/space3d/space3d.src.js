// 0.18.0 Spaces: the scene behind a character card. Bundled with three 0.170.0 into src/renderer/space3d.js (see README.md).
// One WebGL canvas: a floor made from one of the game's own textures
// (lava, ice, planks...), the character, pets that wander about and scenery (trophy displays, mounted capes, braziers),
// all from the game files on this PC. The sky is drawn by the page behind the see-through canvas; the floor fades into
// it with fog, the way the game fades the far ground into its sky colour.
import { WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, BufferGeometry, BufferAttribute, Mesh,
  MeshLambertMaterial, MeshBasicMaterial, Group, SRGBColorSpace, MathUtils, PlaneGeometry, DataTexture, RepeatWrapping,
  NearestFilter, LinearMipmapLinearFilter, Fog, Color, Raycaster, Vector2, Plane, Vector3, CanvasTexture, DoubleSide, TextureLoader, ShaderMaterial, AdditiveBlending, Sprite, SpriteMaterial, Points, PointsMaterial, UniformsLib, UniformsUtils, DataArrayTexture, LinearFilter } from 'three';

const TICK = 20, TILE = 128;
function parse(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  if (String.fromCharCode(...u8.subarray(0, 4)) !== 'BBM1') throw new Error('not a model file');
  const hl = dv.getUint32(4, true), H = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + hl).filter(c => c !== 0)));
  let o = 8 + hl; const idx = new Uint32Array(buf, o, H.T * 3); o += H.T * 12;
  const col = new Uint8Array(buf, o, H.T * 4); o += H.T * 4; o += (4 - (o % 4)) % 4;
  const frames = []; for (let i = 0; i < H.nFrames; i++) { frames.push(new Int16Array(buf, o, H.V * 3)); o += H.V * 6; }
  // v8: textured faces (leaves, snowy pines, brick walls, lava): a texture id per triangle and 3 uv pairs per textured one
  let tid = null, uv = null; if (H.tex) { tid = new Int16Array(buf.slice(o, o + H.T * 2)); o += H.T * 2 + (4 - (H.T * 2) % 4) % 4; uv = new Float32Array(buf.slice(o, o + H.texT * 24)); }
  return { H, idx, col, frames, tid, uv };
}
const lin = v => Math.pow(v / 255, 2.2);
// v8: the game's own textures for scenery faces, from the page (Space3D.TEX = { id: { png, dir, speed } })
const TEXC = new Map(); const LAVA = new Set([40, 59]);
// 0.20.0: in the app the pictures come as raw RGBA from the game files ({ w, h, rgba }); flip = rows bottom-up (floor faces)
function rawTex(d, flip) { let px = d.rgba; if (flip) { px = new Uint8Array(d.rgba.length); const row = d.w * 4; for (let y = 0; y < d.h; y++) px.set(d.rgba.subarray(y * row, y * row + row), (d.h - 1 - y) * row); }
  const tx = new DataTexture(px, d.w, d.h); tx.minFilter = LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true; return tx; }
function gameTex(id) { let t = TEXC.get(id); if (t) return t; const d = window.Space3D.TEX?.[id]; if (!d) return null;
  const tx = d.rgba ? rawTex(d) : new TextureLoader().load(d.png); tx.wrapS = tx.wrapT = RepeatWrapping; tx.flipY = false; tx.colorSpace = SRGBColorSpace; tx.magFilter = NearestFilter; tx.anisotropy = 4;
  t = { tx, v: [[0, 0], [0, -1], [-1, 0], [0, 1], [1, 0]][d.dir | 0].map(v => v * (d.speed | 0) / 128) }; TEXC.set(id, t); return t; }
function texMat(id, U, sway) { const t = gameTex(id); const lava = LAVA.has(id);
  const m = look(lava ? new MeshBasicMaterial({ map: t.tx, alphaTest: .5, side: DoubleSide }) : new MeshLambertMaterial({ map: t.tx, alphaTest: .5, side: DoubleSide, flatShading: true }), U, { snow: .45, sway });
  m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; return m; }
// v6 ideas 1, 3, 13: one set of uniforms shared by every floor and scenery material: the place's light colour (tint),
// December snow (snow, 0..1) and the clock for swaying plants (time)
function look(mat, U, { snow = 1, sway = false } = {}) {
  mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    sh.fragmentShader = 'uniform vec3 tint; uniform float snow; uniform float time;\n' + sh.fragmentShader.replace('#include <fog_fragment>',
      `gl_FragColor.rgb = mix(gl_FragColor.rgb * tint, vec3(.86, .9, .97) * (.6 + .4 * tint), snow * ${snow.toFixed(2)});\n#include <fog_fragment>`);
    if (sway) sh.vertexShader = 'uniform float time; attribute float sw;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n  transformed.x += sin(time * 1.7 + position.x * .004 + position.z * .003) * sw; transformed.z += cos(time * 1.3 + position.x * .003) * sw * .5;'); };
  return mat; }

// one model (character, pet or scenery) with the game's own animation frames
class Actor {
  constructor(buf, o = {}) {
    const { H, idx, col, frames, tid, uv } = parse(buf); Object.assign(this, { H, frames, anim: null, fi: 0, next: 0, o });
    const TT = new Map(); if (tid && o.tex) { let ui = 0; for (let t = 0; t < H.T; t++) if (tid[t] >= 0) { const u0 = ui++; if (col[t * 4 + 3] >= 40 && gameTex(tid[t])) TT.set(t, [tid[t], u0]); } }
    this.group = new Group(); this.pivot = new Group(); this.group.add(this.pivot);
    // stand it on the floor by its lowest point over its idle and walk frames: some pets are modelled hovering below
    // their own centre (Skotos) or up in the air (the heron). o.hover keeps a little gap so wings don't clip.
    if (o.ground) { const A = H.anims || {}, use = new Set([...(A.idle?.frames || []), ...(A.walk?.frames || [])]); if (!use.size) use.add(0);
      let lo = Infinity; for (const fi of use) { const f = frames[fi] || frames[0]; for (let i = 1; i < f.length; i += 3) if (f[i] < lo) lo = f[i]; }
      if (!isFinite(lo)) lo = H.bounds.minY; this.pivot.position.y = -lo + (o.hover || 0); }
    const headT = new Set(H.head || []); this.parts = [];
    for (const solid of [true, false]) for (const onTop of [false, true]) {
      const tris = []; for (let t = 0; t < H.T; t++) if (!TT.has(t) && (col[t * 4 + 3] === 255) === solid && headT.has(t) === onTop) tris.push(t);
      if (!tris.length) continue;
      const pos = new Float32Array(tris.length * 9), c = new Float32Array(tris.length * 12), map = new Uint32Array(tris.length * 3);
      tris.forEach((t, i) => { for (let k = 0; k < 3; k++) { map[i * 3 + k] = idx[t * 3 + k]; c.set([lin(col[t * 4]), lin(col[t * 4 + 1]), lin(col[t * 4 + 2]), col[t * 4 + 3] / 255], (i * 3 + k) * 4); } });
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('color', new BufferAttribute(c, 4));
      const mat = new MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: !solid, depthWrite: solid });
      if (onTop) mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  gl_Position.z -= 0.004 * gl_Position.w;'); };
      const m = new Mesh(g, mat); m.frustumCulled = false; this.pivot.add(m); this.parts.push({ g, map, pos });
    }
    // v8: textured faces (fire, flags, water) each with their own game texture, scrolling the way the game scrolls them
    const byT = new Map(); for (const [t, [k, u0]] of TT) { let a = byT.get(k); if (!a) byT.set(k, a = []); a.push([t, u0]); }
    this.texAnim = [];
    for (const [k, L] of byT) { const pos = new Float32Array(L.length * 9), map = new Uint32Array(L.length * 3), u = new Float32Array(L.length * 6);
      L.forEach(([t, u0], i) => { for (let j = 0; j < 3; j++) map[i * 3 + j] = idx[t * 3 + j]; u.set(uv.subarray(u0 * 6, u0 * 6 + 6), i * 6); });
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('uv', new BufferAttribute(u, 2));
      const m = new Mesh(g, o.U ? texMat(k, o.U, false) : new MeshLambertMaterial({ map: gameTex(k).tx, alphaTest: .5, side: DoubleSide })); m.frustumCulled = false; this.pivot.add(m); this.parts.push({ g, map, pos, nor: !o.U });
      const gt = gameTex(k); if (gt.v[0] || gt.v[1]) this.texAnim.push(gt); }
    // a soft round shadow on the floor, like the dark patch under him in the old box
    const sh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, fog: false }));
    const b = H.bounds, r = Math.max(60, Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * (o.shadow ?? 0.9));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 1; sh.scale.set(r, r * 0.8, 1); sh.renderOrder = -1; this.group.add(sh);
    this.shown = -1; this.loop = true; this.pose(0); if (H.anims.idle) this.play('idle');
  }
  get tall() { return this.H.bounds.maxY - Math.min(0, this.H.bounds.minY); }
  pose(fi) { if (fi === this.shown) return; this.shown = fi; const f = this.frames[fi] || this.frames[0];
    for (const p of this.parts) { const { map, pos } = p; for (let i = 0; i < map.length; i++) { const v = map[i] * 3; pos[i * 3] = f[v]; pos[i * 3 + 1] = f[v + 1]; pos[i * 3 + 2] = f[v + 2]; }
      p.g.attributes.position.needsUpdate = true; if (p.nor) p.g.computeVertexNormals(); } } // flat shading needs no normals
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

// Real map floors: a patch of the game's own map (heights, blended ground colours, paths, water, lava) made from the
// map files in the cache. Colours already carry the game's own lighting, so they are drawn unlit like the game draws them.
const b64 = (s, T) => { const u = Uint8Array.from(atob(s), c => c.charCodeAt(0)); return new T(u.buffer, 0, u.byteLength / T.BYTES_PER_ELEMENT); };
// 117 HD look: the game's own colours with 117 HD's ground textures on top. Like 117 HD, every corner of a face carries
// its own texture and the three are blended across the face, so variants and grass-to-dirt changes fade instead of
// making squares. Textures repeat once per tile (117 HD's default).
function hdGround(gd, U) {
  const S = 256, n = gd.mats.length, data = new Uint8Array(S * S * 4 * Math.max(1, n)), arr = new DataArrayTexture(data, S, S, Math.max(1, n));
  arr.wrapS = arr.wrapT = RepeatWrapping; arr.magFilter = LinearFilter; arr.minFilter = LinearMipmapLinearFilter; arr.generateMipmaps = true; arr.anisotropy = 16; // the card looks across the floor at a low angle: keep the texture sharp there
  let left = n; gd.mats.forEach((t, i) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0, S, S); data.set(x.getImageData(0, 0, S, S).data, i * S * S * 4); if (--left === 0) arr.needsUpdate = true; }; im.src = t.img; });
  const G = new BufferGeometry(); G.setAttribute('position', new BufferAttribute(new Float32Array(b64(gd.pos, Int16Array)), 3));
  G.setAttribute('tcol', new BufferAttribute(new Float32Array([...b64(gd.c, Uint8Array)].map((v, i) => (i % 4 === 3 ? v / 255 : Math.pow(v / 255, 2.2)))), 4));
  G.setAttribute('mats', new BufferAttribute(new Float32Array(b64(gd.m, Uint8Array)), 3));
  const gain = new Array(32).fill(1), scl = new Array(32).fill(1), pop = new Array(32).fill(1); gd.mats.forEach((t, i) => { gain[i] = t.gain; scl[i] = t.scale || 1; pop[i] = t.pop || 1; });
  const mat = new ShaderMaterial({ transparent: true, side: DoubleSide, fog: true,
    uniforms: { ...UniformsUtils.merge([UniformsLib.fog, { tex: { value: null }, gain: { value: gain }, scl: { value: scl }, pop: { value: pop } }]), ...U },
    vertexShader: `attribute vec4 tcol; attribute vec3 mats; varying vec4 vCol; varying vec3 vBary; varying vec2 vUv; flat varying vec3 vMats;
      #include <fog_pars_vertex>
      void main() { int k = gl_VertexID % 3; vBary = vec3(k == 0, k == 1, k == 2); vMats = mats; vUv = vec2(position.x / 128.0, -position.z / 128.0); vCol = tcol;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `precision highp sampler2DArray; uniform sampler2DArray tex; uniform vec3 tint; uniform float snow; uniform float gain[32]; uniform float scl[32]; uniform float pop[32];
      varying vec4 vCol; varying vec3 vBary; varying vec2 vUv; flat varying vec3 vMats;
      #include <fog_pars_fragment>
      vec3 tx(float m) { int i = int(m + .5); vec3 c = pow(texture(tex, vec3(vUv / scl[i], m)).rgb, vec3(2.2)) * gain[i]; return max(vec3(0.), 1. + (c - 1.) * pop[i]); }
      void main() { vec3 t = vBary.x * tx(vMats.x) + vBary.y * tx(vMats.y) + vBary.z * tx(vMats.z);
        gl_FragColor = vec4(vCol.rgb * t, vCol.a);
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb * tint, vec3(.86, .9, .97) * (.6 + .4 * tint), snow);
        #include <fog_fragment>
      }` });
  mat.uniforms.tex.value = arr; const me = new Mesh(G, mat); me.renderOrder = -2; me.frustumCulled = false; return me;
}
// Real scenery (trees, rocks, fences, walls, flowers): still objects are merged into one mesh, so a thousand of them
// cost one draw; ones with their own animation (flags, fires, fountains) are normal actors.
const parsed = new WeakMap(); const parsedOf = (buf) => { let P = parsed.get(buf); if (!P) parsed.set(buf, P = parse(buf)); return P; };
function mergeStatic(items, U, glow = false, anim = null) {
  const B = new Map(), bucket = (k) => { let b = B.get(k); if (!b) B.set(k, b = { pos: [], col: [], sw: [], uv: [] }); return b; };
  for (const it of items) { const { H, idx, col: c, frames, tid, uv } = it.P, f = frames[0], cs = Math.cos(it.ry), sn = Math.sin(it.ry), top = Math.max(60, H.bounds.maxY);
    let ui = 0;
    for (let t = 0; t < H.T; t++) { const tx = tid ? tid[t] : -1, useT = !glow && tx >= 0 && gameTex(tx); const u0 = tx >= 0 ? ui++ : -1;
      if (!glow && c[t * 4 + 3] < (useT ? 40 : 128)) continue; const r = lin(c[t * 4]), g = lin(c[t * 4 + 1]), b = lin(c[t * 4 + 2]);
      const bk = bucket(useT ? tx : -1);
      for (let k = 0; k < 3; k++) { const v = idx[t * 3 + k] * 3, x = f[v], y = f[v + 1], z = f[v + 2];
        // idea 3: plants and trees sway, more at the top than at the foot
        bk.pos.push(x * cs + z * sn + it.x, y + it.y + (glow ? 3 : 0), -x * sn + z * cs + it.z); bk.col.push(r, g, b); bk.sw.push(it.sw ? Math.pow(Math.max(0, y) / top, 2) * Math.min(18, top * .06) : 0);
        if (useT) bk.uv.push(uv[u0 * 6 + k * 2], uv[u0 * 6 + k * 2 + 1]); } } }
  const out = new Group();
  for (const [k, b] of B) { if (!b.pos.length) continue;
    const G = new BufferGeometry(); G.setAttribute('position', new BufferAttribute(new Float32Array(b.pos), 3)); G.setAttribute('color', new BufferAttribute(new Float32Array(b.col), 3));
    G.setAttribute('sw', new BufferAttribute(new Float32Array(b.sw), 1));
    // idea 2: lava cracks are drawn as light added to what's behind (black parts vanish, red parts glow and pulse)
    if (glow) { const me = new Mesh(G, new MeshBasicMaterial({ vertexColors: true, blending: AdditiveBlending, transparent: true, depthWrite: false, side: DoubleSide, fog: false }));
      me.material.color.setRGB(.45, .13, .03); me.frustumCulled = false; me.renderOrder = 2; me.userData.glow = true; return me; }
    let me; // flat shading needs no normals
    if (k >= 0) { G.setAttribute('uv', new BufferAttribute(new Float32Array(b.uv), 2)); me = new Mesh(G, texMat(k, U, true)); const t = gameTex(k); if (anim && (t.v[0] || t.v[1]) && !anim.includes(t)) anim.push(t); }
    else me = new Mesh(G, look(new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: DoubleSide }), U, { snow: .45, sway: true }));
    me.frustumCulled = false; out.add(me); }
  return out;
}
// idea 2/6: a flickering flame (and a soft halo of light) on fires, braziers, torches and lamps
let FL = null; function flameTex() { if (FL) return FL; const c = document.createElement('canvas'); c.width = 64; c.height = 96; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 64, 2, 32, 56, 40); g.addColorStop(0, 'rgba(255,250,200,1)'); g.addColorStop(.3, 'rgba(255,190,60,.95)'); g.addColorStop(.65, 'rgba(240,90,10,.6)'); g.addColorStop(1, 'rgba(160,20,0,0)');
  x.fillStyle = g; x.beginPath(); x.moveTo(32, 2); x.bezierCurveTo(52, 40, 62, 60, 50, 84); x.quadraticCurveTo(32, 96, 14, 84); x.bezierCurveTo(2, 60, 12, 40, 32, 2); x.fill();
  return FL = new CanvasTexture(c); }
let HL = null; function haloTex() { if (HL) return HL; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,170,70,.55)'); g.addColorStop(1, 'rgba(255,120,30,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return HL = new CanvasTexture(c); }
let DT = null; function dotTex() { if (DT) return DT; const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return DT = new CanvasTexture(c); }
let ST = null; function starTex() { if (ST) return ST; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 10); g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(1, 'rgba(255,240,180,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  x.fillStyle = 'rgba(255,250,220,.95)'; for (const [w, h] of [[2.2, 30], [30, 2.2]]) { x.beginPath(); x.ellipse(32, 32, w, h, 0, 0, Math.PI * 2); x.fill(); } return ST = new CanvasTexture(c); }
function mapMesh(m, U) {
  const g = new Group(), anim = [];
  const geo = (pos, c, uv) => { const G = new BufferGeometry(); G.setAttribute('position', new BufferAttribute(new Float32Array(b64(pos, Int16Array)), 3));
    G.setAttribute('color', new BufferAttribute(new Float32Array([...b64(c, Uint8Array)].map((v, i) => (i % 4 === 3 ? v / 255 : Math.pow(v / 255, 2.2)))), 4));
    if (uv) G.setAttribute('uv', new BufferAttribute(b64(uv, Float32Array), 2)); return G; };
  const base = new Mesh(geo(m.col.pos, m.col.c), look(new MeshBasicMaterial({ vertexColors: true, transparent: true, side: DoubleSide, depthWrite: true }), U));
  base.renderOrder = -3; g.add(base);
  for (const t of m.tex) {
    const raw = !t.png && window.Space3D.TEX?.[t.id]; if (!t.png && !raw) continue;
    const tx = raw ? rawTex(raw, true) : new TextureLoader().load(t.png); tx.wrapS = tx.wrapT = RepeatWrapping; tx.magFilter = NearestFilter; tx.colorSpace = SRGBColorSpace;
    const td = raw || t;
    const me = new Mesh(geo(t.pos, t.c, t.uv), look(new MeshBasicMaterial({ map: tx, vertexColors: true, transparent: true, side: DoubleSide, alphaTest: 0.02 }), U));
    if (t.gain) me.material.color.setScalar(t.gain); // 117 HD textures are grey detail on top of the game's colours
    me.renderOrder = -2; g.add(me);
    const d = td.dir | 0, sp = (td.speed | 0) / 128; if (d) anim.push({ tx, v: [[0, 0], [0, -1], [-1, 0], [0, 1], [1, 0]][d].map(v => v * sp) });
  }
  if (m.ground) g.add(hdGround(m.ground, U));
  // v8: bridge decks (the floor one level up), flat stone in the floor's colour
  if (m.deck) { const G = new BufferGeometry(); G.setAttribute('position', new BufferAttribute(new Float32Array(b64(m.deck.pos, Int16Array)), 3));
    G.setAttribute('color', new BufferAttribute(new Float32Array([...b64(m.deck.c, Uint8Array)].map(v => Math.pow(v / 255, 2.2))), 3)); G.computeVertexNormals();
    const me = new Mesh(G, look(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, flatShading: true }), U, { snow: .45 })); me.frustumCulled = false; g.add(me); }
  const G = m.grid, hs = b64(G.h, Int16Array);
  // floor height (y up) at a point in the patch's own space
  const heightAt = (x, z) => { const fx = x / TILE + 0.5 - G.x0, fy = -z / TILE + 0.5 - G.y0; const ix = Math.floor(fx), iy = Math.floor(fy);
    if (ix < 0 || iy < 0 || ix >= G.w - 1 || iy >= G.d - 1) return 0; const tx = fx - ix, ty = fy - iy, h = (a, b) => hs[(iy + b) * G.w + ix + a];
    return (h(0, 0) * (1 - tx) + h(1, 0) * tx) * (1 - ty) + (h(0, 1) * (1 - tx) + h(1, 1) * tx) * ty; };
  // idea 5: the far hills as a soft outline in the sky colour, so the land carries on past the patch
  let hz = null; if (m.horizon) { const Z = m.horizon, sg = (m.turn || 0) === 2 ? -1 : 1, P = [], n = Z.x.length;
    for (let i = 0; i < n - 1; i++) { const x0 = Z.x[i] * 128 * sg, x1 = Z.x[i + 1] * 128 * sg, z = -Z.d * 128 * sg, h0 = Math.max(0, Z.h[i]) * 128, h1 = Math.max(0, Z.h[i + 1]) * 128, lo = -300;
      P.push(x0, lo, z, x1, lo, z, x1, h1, z, x0, lo, z, x1, h1, z, x0, h0, z); }
    const HG = new BufferGeometry(); HG.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
    hz = new Mesh(HG, new MeshBasicMaterial({ color: 0x556655, fog: false, side: DoubleSide, transparent: true, opacity: .55, depthWrite: false })); hz.renderOrder = -5; hz.frustumCulled = false; g.add(hz); }
  const blk = new Set((m.blk || []).map(([x, y]) => x + ',' + y));
  return { g, anim, heightAt, hz, blk };
}

window.Space3D = { TILE, parse, thumb, create(host, opts = {}) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: !!opts.keep });
  renderer.outputColorSpace = SRGBColorSpace; renderer.setClearColor(0, 0); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const cv = renderer.domElement; cv.className = 'space3d'; host.prepend(cv);
  const scene = new Scene(); const hemi = new HemisphereLight(0xfff4e6, 0x3a2a1e, 1.9); scene.add(hemi);
  const U = { tint: { value: new Color(1, 1, 1) }, snow: { value: 0 }, time: { value: 0 } };
  const key = new DirectionalLight(0xffffff, 1.5); key.position.set(-1.5, 2.5, 3); scene.add(key);
  const cam = new PerspectiveCamera(opts.fov || 24, 1, 10, 20000);
  // the floor: one big plane, the texture repeated once per game tile
  const floorMat = new MeshLambertMaterial({ color: 0xffffff }); const floor = new Mesh(new PlaneGeometry(TILE * 80, TILE * 40), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.z = -TILE * 12; scene.add(floor);
  let floorTex = null, scroll = [0, 0], map = null; const mapAt = new Vector3();
  const actors = [], walkers = []; let W = 1, Hh = 1, dirty = true, stop = false;
  const ray = new Raycaster(), ground = new Plane(new Vector3(0, 1, 0), 0), hit = new Vector3();
  // where a point on screen (0..1 across, 0..1 down) lands on the floor
  function at(sx, sy) { ray.setFromCamera(new Vector2(sx * 2 - 1, -(sy * 2 - 1)), cam); return ray.ray.intersectPlane(ground, hit) ? hit.clone() : new Vector3(); }
  const st = { anchor: opts.anchor || [0.12, 0.9], height: opts.height || 0.62, cx: opts.cx ?? null, yaw: 0 }; let flames = [], parts = null, hover = false, drag = null, night = 0;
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
    const dist = (tall / st.height) / (2 * Math.tan(vfov / 2)), pitch = MathUtils.degToRad(st.pitchDeg ?? opts.pitch ?? 14);
    cam.position.set(0, tall * 0.55 + Math.sin(pitch) * dist, Math.cos(pitch) * dist); cam.lookAt(0, tall * 0.55, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); // at() below looks through the camera as it is now, not as it was last drawn
    for (const a of actors) if (a.o.sx != null) { const p = at(a.o.sx, a.o.sy); a.group.position.set(p.x, 0, p.z); }
    // a map floor sits with its stand tile under the main character, and everything stands on its hills
    if (map) { const m = actors.find(a => a.o.main); if (m) map.g.position.set(m.group.position.x, 0, m.group.position.z); turnMap(); for (const a of actors) if (!a.o.prop) a.group.position.y = floorY(a.group.position); }
    const fogC = new Color(opts.fog || '#000'); scene.fog = new Fog(fogC, dist * 1.4, dist * 4.5); st.dist = dist; hzColor();
    dirty = true;
  }
  new ResizeObserver(layout).observe(host);
  // drag left / right on the main character's side of the card to turn him (same as the old box)
  function face(a, deg) { a.group.rotation.y = MathUtils.degToRad(deg); dirty = true; }
  function add(buf, o = {}) { const a = new Actor(buf, o); a.group.rotation.y = MathUtils.degToRad(o.face || 0); if (o.scale) a.group.scale.setScalar(o.scale); if (!o.prop) scene.add(a.group); actors.push(a); layout(); return a; }
  function remove(a) { const i = actors.indexOf(a); if (i >= 0) actors.splice(i, 1); const j = walkers.findIndex(w => w.a === a); if (j >= 0) walkers.splice(j, 1); a.group.removeFromParent(); a.dispose(); dirty = true; }
  // pets wander inside a box of the screen (0..1 across, down) and stop now and then
  function roam(buf, box = [0.04, 0.72, 0.96, 0.97], o = {}) { const a = add(buf, { shadow: 0.7, ground: true, ...o }); const p = at(box[0] + Math.random() * (box[2] - box[0]), box[1] + Math.random() * (box[3] - box[1]));
    a.group.position.copy(p); walkers.push({ a, box, to: null, wait: performance.now() + 500 + Math.random() * 3000, speed: o.speed || 1 }); return a; }
  // v8: life in the place, kept in the floor's own space (so it turns with it): animals that swim on its water or stand
  // on a tile, birds and bats that cross the sky now and then, and smoke rising from fires and chimneys
  const life = [], smokes = [];
  function local(buf, x, z, o = {}) { const a = add(buf, { shadow: 0, prop: true, tex: true, U, ground: o.ground ?? true, hover: o.hover }); a.group.children[1].visible = false; if (o.scale) a.group.scale.setScalar(o.scale);
    map.g.add(a.group); a.group.position.set(x, map.heightAt(x, z) + (o.dy || 0), z); a.group.rotation.y = o.ry ?? Math.random() * 6.28; return a; }
  function addLife(buf, o = {}) { if (!map) return null; const T = TILE, t = performance.now();
    if (o.mode === 'fly') { const a = local(buf, 0, 0, { ground: false, scale: o.scale }); a.group.visible = false; life.push({ a, o, mode: 'fly', wait: t + (o.delay ?? 2000) + Math.random() * 4000 }); return a; }
    const tl = o.tiles?.length ? o.tiles[Math.floor(Math.random() * o.tiles.length)] : o.at; if (!tl) return null;
    const a = local(buf, (tl[0] + (o.jit ? Math.random() - .5 : 0)) * T, -(tl[1] + (o.jit ? Math.random() - .5 : 0)) * T, o);
    life.push({ a, o, mode: o.mode || 'still', to: null, wait: t + 1000 + Math.random() * 4000 }); return a; }
  // suggestion 6: a dropped item right by his feet that glints now and then
  let gl = null;
  function glint(buf, o = {}) { if (gl) { remove(gl.a); gl = null; } if (!buf) return null; const a = add(buf, { sx: o.sx, sy: o.sy, shadow: 0, ground: true, face: o.face ?? 40, tex: true, U }); a.group.children[1].visible = false; if (o.scale) a.group.scale.setScalar(o.scale);
    const s = new Sprite(new SpriteMaterial({ map: starTex(), blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.position.set(o.dx || 0, Math.max(10, a.H.bounds.maxY * .7), 0); s.scale.setScalar(0); a.pivot.add(s); gl = { a, s, o }; return a; }
  function clearLife() { for (const L of life) remove(L.a); life.length = 0; for (const S of smokes) S.sp.forEach(x => x.removeFromParent()); smokes.length = 0; }
  // grey puffs that rise, grow and fade (fires, campfires, chimneys)
  function addSmoke(x, y, z, o = {}) { if (!map) return; const sp = []; for (let i = 0; i < (o.n || 7); i++) { const m = new Sprite(new SpriteMaterial({ map: dotTex(), color: o.color ?? 0x9a948c, transparent: true, depthWrite: false, opacity: 0 }));
      m.position.set(x, y, z); map.g.add(m); sp.push(m); } smokes.push({ sp, x, y, z, ph: Math.random() * 10, k: o.k || 1 }); }
  function tickLife(t, dt) {
    for (const L of life) { const g = L.a.group, o = L.o;
      if (L.mode === 'swim' || L.mode === 'walk') { if (!L.to && t > L.wait) { const c = [g.position.x / TILE, -g.position.z / TILE], near = o.tiles.filter(p => Math.hypot(p[0] - c[0], p[1] - c[1]) < (o.r || 5));
          const p = near[Math.floor(Math.random() * near.length)]; if (p) { L.to = [p[0] * TILE, -p[1] * TILE]; L.a.play('walk', { t }); } else L.wait = t + 2000; }
        if (L.to) { const dx = L.to[0] - g.position.x, dz = L.to[1] - g.position.z, d = Math.hypot(dx, dz), step = dt * .1 * (o.speed || 1);
          if (d <= step) { L.to = null; L.wait = t + 2000 + Math.random() * 6000; L.a.play('idle', { t }); }
          else { g.position.x += dx / d * step; g.position.z += dz / d * step; g.position.y = map.heightAt(g.position.x, g.position.z) + (o.dy || 0); const want = Math.atan2(dx, dz); let r = want - g.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r)); g.rotation.y += r * Math.min(1, dt / 150); } } }
      else if (L.mode === 'fly') { if (!L.f && t > L.wait) { const sg = (map.turn || 0) === 2 ? -1 : 1, dir = Math.random() < .5 ? 1 : -1, zz = -sg * (o.z0 ?? 8 + Math.random() * 14) * TILE;
          const xa = sg * -16 * TILE, xb = sg * 56 * TILE; L.f = { a: dir > 0 ? xa : xb, b: dir > 0 ? xb : xa, z: zz, y: (o.y ?? 520) + Math.random() * 260, t0: t, dur: (o.dur || 16000) * (.8 + Math.random() * .4), bob: Math.random() * 6 };
          g.visible = true; g.rotation.y = Math.atan2(L.f.b - L.f.a, 0); }
        if (L.f) { const k = (t - L.f.t0) / L.f.dur; if (k >= 1) { L.f = null; g.visible = false; L.wait = t + (o.every || 9000) * (.6 + Math.random() * .8); }
          else { g.position.set(L.f.a + (L.f.b - L.f.a) * k, L.f.y + Math.sin(t / 500 + L.f.bob) * 30, L.f.z + Math.sin(t / 1700 + L.f.bob) * 120); } } } }
    for (const S of smokes) S.sp.forEach((m, i) => { const k = ((t / 1000 / (3.6 * S.k)) + i / S.sp.length + S.ph) % 1;
      m.position.set(S.x + Math.sin(k * 3 + S.ph) * 20 + k * 90, S.y + k * 520 * S.k, S.z - k * 30); m.scale.setScalar((40 + k * 200) * S.k); m.material.opacity = (k < .12 ? k / .12 : 1 - (k - .12) / .88) * .38; });
  }
  function setFloor(t) { if (floorTex) floorTex.dispose(); floorTex = t ? texFrom(t) : null; floorMat.map = floorTex; floorMat.color.set(t ? 0xffffff : (opts.floorColor || 0x555555));
    if (floorTex) floorTex.repeat.set(80, 40); floorMat.needsUpdate = true;
    // the game scrolls some textures (lava, water): direction 1-4, speed in pixels
    const d = t?.dir | 0, s = (t?.speed | 0) / (t?.w || 128); scroll = [[0, 0], [0, -1], [-1, 0], [0, 1], [1, 0]][d] || [0, 0]; scroll = [scroll[0] * s, scroll[1] * s]; dirty = true; }
  function floorY(p) { if (!map) return 0; mapAt.copy(p); map.g.worldToLocal(mapAt); return map.heightAt(mapAt.x, mapAt.z); }
  // idea 10: the map turns under him (hover drift, or drag to look around)
  function turnMap() { if (map) map.g.rotation.y = (map.turn || 0) * Math.PI / 2 + MathUtils.degToRad(st.yaw); }
  function hzColor() { if (map?.hz) { const c = new Color(opts.fog || '#888'); c.lerp(new Color(night ? 0x05070d : 0x2c3a33), night ? .5 : .32); map.hz.material.color.copy(c); } }
  if (opts.drift) { host.addEventListener('pointerenter', () => { hover = true; }); host.addEventListener('pointerleave', () => { hover = false; }); }
  if (opts.drag) { host.addEventListener('pointerdown', e => { drag = { x: e.clientX, y0: st.yaw }; host.setPointerCapture?.(e.pointerId); });
    host.addEventListener('pointermove', e => { if (drag) { st.yaw = Math.max(-50, Math.min(50, drag.y0 + (e.clientX - drag.x) * .25)); turnMap(); dirty = true; } });
    host.addEventListener('pointerup', () => { drag = null; }); }
  // idea 9: pets don't walk through walls, trees and rocks
  function free(p) { if (!map || !map.blk.size) return true; const l = map.g.worldToLocal(p.clone()); return !map.blk.has(Math.round(l.x / TILE) + ',' + Math.round(-l.z / TILE)); }
  function clear(a, b) { const d = a.distanceTo(b), n = Math.ceil(d / 40); for (let i = 1; i <= n; i++) if (!free(a.clone().lerp(b, i / n))) return false; return true; }
  // idea 4: weather and particles for the place: snow, embers, leaves, spores, rain, dust
  const PK = { snow: { c: 0xffffff, n: 380, s: 15, v: [0, -.07, 0], dr: .03, a: .9 },
    embers: { c: 0xff7a1a, n: 220, s: 11, v: [0, .09, 0], dr: .04, a: 1, add: true }, ash: { c: 0xd04040, n: 160, s: 9, v: [0, .03, 0], dr: .03, a: .7, add: true },
    leaves: { c: 0xc8a040, n: 70, s: 18, v: [.03, -.05, 0], dr: .06, a: .95 }, petals: { c: 0xf0a0c0, n: 90, s: 13, v: [.03, -.045, 0], dr: .06, a: .9 },
    spores: { c: 0xcfffa0, n: 170, s: 10, v: [0, .02, 0], dr: .03, a: .8, add: true }, rain: { c: 0x9fb8d8, n: 420, s: 7, v: [-.02, -.6, 0], dr: 0, a: .55, streak: true },
    dust: { c: 0xe8d4a0, n: 160, s: 8, v: [.02, .004, 0], dr: .02, a: .55 }, fireflies: { c: 0xf4ff80, n: 60, s: 12, v: [0, 0, 0], dr: .05, a: 1, add: true, blink: true } };
  function setParticles(kind) { if (parts) { scene.remove(parts.p); parts.p.geometry.dispose(); parts.p.material.dispose(); parts = null; } const k = PK[kind]; if (!k) { dirty = true; return; }
    const n = k.n, P = new Float32Array(n * 3), ph = new Float32Array(n); const box = () => { const a = at(0, .98), b = at(1, .98), f = at(.5, .25); return [Math.min(a.x, b.x) - 600, Math.max(a.x, b.x) + 600, Math.min(f.z, -TILE * 30), Math.max(a.z, b.z) + 200]; };
    const B = box(); for (let i = 0; i < n; i++) { P[i * 3] = B[0] + Math.random() * (B[1] - B[0]); P[i * 3 + 1] = Math.random() * 1500; P[i * 3 + 2] = B[2] + Math.random() * (B[3] - B[2]); ph[i] = Math.random() * 6.3; }
    const G = new BufferGeometry(); G.setAttribute('position', new BufferAttribute(P, 3));
    const mt = new PointsMaterial({ color: k.c, size: k.s, map: dotTex(), transparent: true, opacity: k.a, depthWrite: false, blending: k.add ? AdditiveBlending : 1 });
    parts = { p: new Points(G, mt), k, B, ph }; parts.p.frustumCulled = false; scene.add(parts.p); dirty = true; }
  // idea 1: the place's own light: floor tint, sky and ground light, key light colour
  function setLight(o = {}) { U.tint.value.set(o.tint ?? 0xffffff); hemi.color.set(o.sky ?? 0xfff4e6); hemi.groundColor.set(o.ground ?? 0x3a2a1e); hemi.intensity = o.hi ?? 1.9;
    key.color.set(o.key ?? 0xffffff); key.intensity = o.ki ?? 1.5; night = o.night ? 1 : 0; hzColor(); dirty = true; }
  function setMap(m) { clearLife(); for (const a of actors.filter(a => a.o.prop)) remove(a); if (map) { scene.remove(map.g); map.g.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); map = null; }
    floor.visible = !m; if (m) { map = mapMesh(m, U); map.turn = m.turn || 0; turnMap(); flames = []; for (const p of m.props || []) { const a = add(p.buf, { shadow: 0, prop: true, tex: true, U }); for (const t of a.texAnim) if (!map.anim.includes(t)) map.anim.push(t); a.prop = p; a.group.children[1].visible = false; map.g.add(a.group); a.group.position.set(p.x, p.y, p.z); a.group.rotation.y = p.ry; } if (m.scenery) { const stat = [], anim = [];
        for (const it of m.scenery) { if (!it.buf) continue; const P = parsedOf(it.buf); (P.H.anims?.idle ? anim : stat).push({ ...it, P }); }
        const glow = stat.filter(it => it.gl), solid = stat.filter(it => !it.gl);
        if (solid.length) map.g.add(mergeStatic(solid, U, false, map.anim)); if (glow.length) { const gm = mergeStatic(glow, U, true); map.g.add(gm); map.glow = gm; }
        for (const it of m.scenery) if (it.fl && it.buf) { const P = parsedOf(it.buf), top = P.H.bounds.maxY, own = !!P.H.anims?.idle;
          if (own || it.smoke) addSmoke(it.x, it.y + top * (own ? .8 : .95), it.z, { k: it.smoke || 1 });
          const f = new Sprite(new SpriteMaterial({ map: flameTex(), blending: AdditiveBlending, depthWrite: false, transparent: true })); f.position.set(it.x, it.y + top * .9 + 20, it.z); f.scale.set(own ? 0 : 40, own ? 0 : 60, 1); f.userData.own = own;
          const h = new Sprite(new SpriteMaterial({ map: haloTex(), blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false })); h.position.copy(f.position); h.scale.set(260, 260, 1);
          map.g.add(f, h); flames.push({ f, h, ph: Math.random() * 9 }); }
        for (const it of anim) { const a = add(it.buf, { shadow: 0, prop: true, tex: true, U }); for (const t of a.texAnim) if (!map.anim.includes(t)) map.anim.push(t); a.group.children[1].visible = false; map.g.add(a.group); a.group.position.set(it.x, it.y, it.z); a.group.rotation.y = it.ry; } }
      scene.add(map.g); }
    layout(); dirty = true; }
  function setFog(c) { opts.fog = c; if (scene.fog) scene.fog.color.set(c); hzColor(); dirty = true; }
  // only draw while the card is on screen and the window is showing (a hidden tab or a minimised window costs nothing)
  let seen = true, raf = 0, timer = 0;
  const wake = () => { clearTimeout(timer); if (!stop && !raf) raf = requestAnimationFrame(tick); };
  const io = new IntersectionObserver((es) => { seen = es.at(-1).isIntersecting; if (seen) wake(); }); io.observe(host);
  let last = performance.now(), drawn = 0;
  const gap = () => document.hasFocus() ? 30 : 80; // ms between pictures: about 30 a second, 12 while you work in another window
  function tick(t) {
    raf = 0; if (stop) return; draw(t);
    if (seen) timer = setTimeout(wake, host.offsetParent ? Math.max(0, gap() - 8 - (performance.now() - drawn)) : 250); // not seen: the observer wakes it
  }
  function draw(t) {
    if (t - drawn < gap()) return; // about 30 frames a second is plenty for the game's 20 ms animation ticks
    const dt = Math.min(100, t - last); last = t;
    if (!seen || document.hidden || !host.offsetParent) return;
    // calm mode (Settings) keeps everything still: one picture, redrawn only when something changes
    const calm = opts.calm?.(); if (calm && !dirty && t - drawn < 1000) return;
    if (!calm) for (const w of walkers) {
      const g = w.a.group;
      if (!w.to && t > w.wait) { for (let k = 0; k < 14; k++) { const p = at(w.box[0] + Math.random() * (w.box[2] - w.box[0]), w.box[1] + Math.random() * (w.box[3] - w.box[1])); if (free(p) && clear(g.position, p)) { w.to = p; break; } }
        if (w.to) w.a.play('walk', { t }); else w.wait = t + 800; }
      if (w.to) { const dx = w.to.x - g.position.x, dz = w.to.z - g.position.z, d = Math.hypot(dx, dz), step = dt * 0.16 * (w.speed || 1); // ~ the game's walk speed
        if (d <= step) { g.position.x = w.to.x; g.position.z = w.to.z; w.to = null; w.wait = t + 1500 + Math.random() * 5000; w.a.play('idle', { t }); }
        else { g.position.x += dx / d * step; g.position.z += dz / d * step; g.position.y = floorY(g.position); const want = Math.atan2(dx, dz); let r = want - g.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r)); g.rotation.y += r * Math.min(1, dt / 120); } }
    }
    if (!calm && map) for (const a of map.anim) { a.tx.offset.x += a.v[0] * dt / 600; a.tx.offset.y += a.v[1] * dt / 600; }
    if (!calm && floorTex && (scroll[0] || scroll[1])) { floorTex.offset.x += scroll[0] * dt / 600; floorTex.offset.y += scroll[1] * dt / 600; }
    if (!calm) for (const a of actors) a.tick(t);
    if (!calm) { U.time.value = t / 1000;
      if (opts.drift && !drag) { const want = hover ? 6 * Math.sin(t / 2600) : 0; if (Math.abs(want - st.yaw) > .01 && (hover || Math.abs(st.yaw) > .01)) { st.yaw += (want - st.yaw) * Math.min(1, dt / 400); turnMap(); } }
      if (map) tickLife(t, dt);
      if (gl) { const k = ((t / 2600) + .3) % 1, e = k < .2 ? Math.sin(k / .2 * Math.PI) : 0; gl.s.scale.setScalar(e * (gl.o.size || 60)); gl.s.material.rotation = k * 3; }
      for (const F of flames) { const k = 1 + .18 * Math.sin(t / 90 + F.ph) + .1 * Math.sin(t / 37 + F.ph * 2); if (!F.f.userData.own) F.f.scale.set(40 * (2 - k) * .9, 60 * k, 1); F.h.material.opacity = (night ? .6 : .35) * (.85 + .15 * k); F.h.scale.setScalar(night ? 340 : 220); }
      if (map?.glow) { const k = .75 + .25 * Math.sin(t / 700); map.glow.material.color.setRGB(.45 * k, .13 * k, .03 * k); }
      if (parts) { const { p, k, B, ph } = parts, P = p.geometry.attributes.position.array, n = P.length / 3;
        for (let i = 0; i < n; i++) { const j = i * 3; P[j] += (k.v[0] + Math.sin(t / 900 + ph[i]) * k.dr) * dt * 3; P[j + 1] += k.v[1] * dt * 3; P[j + 2] += Math.cos(t / 1100 + ph[i]) * k.dr * dt * 2;
          if (P[j + 1] < 0) P[j + 1] += 1500; if (P[j + 1] > 1500) P[j + 1] -= 1500; if (P[j] < B[0]) P[j] += B[1] - B[0]; if (P[j] > B[1]) P[j] -= B[1] - B[0]; }
        p.geometry.attributes.position.needsUpdate = true; if (k.blink) p.material.opacity = .5 + .5 * Math.sin(t / 400); } }
    renderer.render(scene, cam); dirty = false; drawn = t;
  }
  wake();
  // 0.20.0: a still picture of the card right now (the Edit Space list shows each place you've seen this way)
  function snap(w = 200, h = 80) { renderer.render(scene, cam); const c = document.createElement('canvas'); c.width = w; c.height = h;
    const sw = Math.min(cv.width, cv.height * w / h); c.getContext('2d').drawImage(cv, 0, 0, sw, cv.height, 0, 0, w, h); return c.toDataURL('image/jpeg', 0.82); }
  return { snap, clearLife() { clearLife(); dirty = true; }, addLife, addSmoke, glint, face, showFloor(b) { floor.visible = !!b; dirty = true; }, add, remove, roam, setFloor, setMap, setFog, setLight, setParticles, setSnow(v) { U.snow.value = v; dirty = true; }, setYaw(d) { st.yaw = d; turnMap(); dirty = true; }, layout, at, get actors() { return actors; }, set(o) { Object.assign(st, o); layout(); },
    dispose() { stop = true; clearTimeout(timer); io.disconnect(); actors.slice().forEach(remove); renderer.dispose(); renderer.forceContextLoss(); cv.remove(); } };
} };
