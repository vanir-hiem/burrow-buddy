// Burrow Buddy (0.11.0): builds the OSRS mascot from the game cache that RuneLite keeps on this PC.
// Runs on its own background process (Electron utilityProcess), so the app never waits on it.
// Puts the player together the way the game does (body kits + worn items, keeping each vertex's
// animation label), applies official animations, and writes one compact file for the desktop window.
// Bundled with esbuild into src/core/osrs-bake.js (see tools/osrs/README.md).
import RSCache from 'osrs-src/cacheReader/RSCache.js';
import IndexType from 'osrs-src/cacheReader/cacheTypes/IndexType.js';
import ConfigType from 'osrs-src/cacheReader/cacheTypes/ConfigType.js';
import { ModelDefinition } from 'osrs-src/cacheReader/loaders/ModelLoader.js';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { place } from './place.mjs';

// equipment slot of each body kit part (game order: hair, jaw, torso, arms, hands, legs, feet)
const PARTS = ['hair', 'jaw', 'torso', 'arms', 'hands', 'legs', 'boots'];
const PART_SLOT = { hair: 8, jaw: 11, torso: 4, arms: 6, hands: 9, legs: 7, boots: 10 };
const DEFAULT_KITS = { male: { hair: 5, jaw: 10, torso: 18, arms: 26, hands: 33, legs: 36, boots: 42 },
                       female: { hair: 45, jaw: -1, torso: 56, arms: 61, hands: 67, legs: 70, boots: 79 } };

// 0.12.0 player colours: the game swaps these five base colours on the whole player for the picked hair, torso, legs,
// boots and skin colour. [packed HSL, preview hex] per choice. The first entries of each table are the game's own;
// the newest choices (and preview colours) come from the Fashionscape plugin's colour lists (BSD-2).
const COLORS = {"find":[6798,8741,25238,4626,4550],"hair":[[6798,"#5d411d"],[107,"#e3e0e0"],[10283,"#86907c"],[16,"#484444"],[4797,"#d9944e"],[7744,"#d6b964"],[5799,"#a67b3c"],[4634,"#7c5938"],[33697,"#129ca1"],[22433,"#12a118"],[2983,"#b35015"],[54193,"#c618cf"],[8,"#2c2a2a"],[5281,"#796d60"],[10438,"#bbba95"],[3650,"#d99165"],[38214,"#90adca"],[43691,"#3e40ad"],[200,"#b59291"],[571,"#cc655f"],[908,"#571209"],[21830,"#91ca92"],[28946,"#3b584f"],[49835,"#8841b2"],[51526,"#b98dc8"],[43401,"#242543"],[922,"#9b0d05"],[8127,"#f8cb12"],[51080,"#38024a"],[29470,"#1f9b7f"]],"torso":[[8741,"#7b6e32"],[12,"#262323"],[64030,"#752f3b"],[43162,"#3b3b4e"],[7735,"#aa9045"],[8404,"#ada481"],[1701,"#8b3b2a"],[38430,"#2d5272"],[24094,"#2d723e"],[10153,"#a3970d"],[56621,"#83537b"],[4783,"#9d642f"],[1341,"#a17067"],[16578,"#829472"],[35003,"#728c94"],[25239,"#1c6135"],[8,"#101010"],[5281,"#404040"],[10438,"#f8d890"],[3650,"#f8be82"],[38214,"#9696ff"],[43691,"#0000ff"],[200,"#ffbebe"],[571,"#c85032"],[908,"#962800"],[21830,"#c8ffc8"],[28946,"#007878"],[49835,"#960096"],[51526,"#ff96ff"]],"legs":[[25238,"#1c6135"],[8742,"#7b6e32"],[12,"#262323"],[64030,"#752f3b"],[43162,"#3b3b4e"],[7735,"#aa9045"],[8404,"#ada481"],[1701,"#8b3b2a"],[38430,"#2d5272"],[24094,"#2d723e"],[10153,"#a3970d"],[56621,"#83537b"],[4783,"#9d642f"],[1341,"#a17067"],[16578,"#829472"],[35003,"#728c94"],[25239,"#101010"],[8,"#404040"],[5281,"#f8d890"],[10438,"#f8be82"],[3650,"#9696ff"],[38214,"#0000ff"],[43691,"#ffbebe"],[200,"#c85032"],[571,"#962800"],[908,"#c8ffc8"],[21830,"#007878"],[28946,"#960096"],[49835,"#ff96ff"]],"boots":[[4626,"#6f593d"],[11146,"#585808"],[6439,"#797160"],[12,"#413c3c"],[4758,"#81623a"],[10270,"#73726a"]],"skin":[[4550,"#bb8f6a"],[4537,"#a47f5d"],[5681,"#9e7a49"],[5673,"#836e42"],[5790,"#79582a"],[6806,"#644e24"],[8076,"#4c3d09"],[4574,"#d5a985"],[17050,"#007f00"],[0,"#0f0f0f"],[127,"#ffffff"],[33715,"#05989f"],[47545,"#6441a4"],[916,"#7f190d"]]};
const PARTS_C = ['hair', 'torso', 'legs', 'boots', 'skin'];
// 0.13.0: newer hair, beard and torso kits also use a second shade the game swaps from its own (unshipped) tables:
// 55232 (a bright pink stand-in, which is why some hairstyles came out pink) and 9104 (torso trim). We swap them for
// a shade of the picked colour instead: [stand-in, colour it follows, hue/sat/lum change from the picked colour].
const SECOND = [[55232, 'hair', 0, 0, -4], [9104, 'torso', 0, 3, -21]];
const hsl = (c, ds, dl) => { const h = (c >> 10) & 63, s = Math.max(0, Math.min(7, ((c >> 7) & 7) + ds)), l = Math.max(2, Math.min(126, (c & 127) + dl)); return (h << 10) | (s << 7) | l; };

// OSRS packed HSL colour -> RGB (same maths the game and the library's exporter use)
function hslToRgb(hsl) {
  const hue = ((hsl >> 10) & 63) / 64 + 0.5 / 64, sat = ((hsl >> 7) & 7) / 8 + 0.5 / 8, lum = (hsl & 127) / 128;
  const ch = (1 - Math.abs(2 * lum - 1)) * sat, x = ch * (1 - Math.abs(((hue * 6) % 2) - 1)), l = lum - ch / 2;
  let r = l, g = l, b = l;
  switch (Math.floor(hue * 6)) { case 0: r += ch; g += x; break; case 1: g += ch; r += x; break; case 2: g += ch; b += x; break;
    case 3: b += ch; g += x; break; case 4: b += ch; r += x; break; default: r += ch; b += x; }
  const f = v => Math.min(255, Math.floor(Math.pow(Math.min(0.999, v), 0.6) * 256));
  return [f(r), f(g), f(b)];
}

async function texColors(cache, ft) {
  const out = new Map(); if (!ft) return out;
  for (const t of new Set(ft)) { if (!(t >= 0)) continue; try { const d = await cache.getDef(IndexType.TEXTURES.id, 0, t); if (d?.field1777 > 0) out.set(t, d.field1777); } catch {} }
  return out;
}

async function bake(job) {
  const t0 = Date.now(), log = [];
  const cache = new RSCache(job.cacheDir.endsWith(path.sep) ? job.cacheDir : job.cacheDir + path.sep, () => {});
  await cache.onload;
  const female = !!job.body?.female;
  const kits = { ...DEFAULT_KITS[female ? 'female' : 'male'], ...(job.body?.kits || {}) };
  const eq = Array.isArray(job.eq) ? job.eq.slice() : [];
  await handsFor(cache, job, eq, log); // 0.15.0: the tool in each hand while training
  const parts = [], used = new Set(), hidden = new Set(), worn = [];
  const pc = job.body?.colors || {};
  const getModel = async id => cache.getDef(IndexType.MODELS.id, id);
  for (let slot = 0; slot < 14; slot++) {
    const id = eq[slot]; if (!(id >= 0)) continue;
    let it; try { it = await cache.getItem(id); } catch (e) { log.push(`item ${id}: ${e}`); continue; }
    const ids = female ? [it.femaleModel0, it.femaleModel1, it.femaleModel2] : [it.maleModel0, it.maleModel1, it.maleModel2];
    const off = female ? it.femaleOffset : it.maleOffset;
    const ms = [];
    for (const mid of ids) { if (!(mid >= 0)) continue; try { ms.push(await getModel(mid)); } catch (e) { log.push(`model ${mid}: ${e}`); } }
    if (!ms.length) continue;
    const hi = job.handInv?.[slot]; if (hi && hi.donor === id) try { ms[0] = await heldModel(cache, getModel, ms[0], hi.item); } catch (e) { log.push(`held ${hi.item}: ${e}`); }
    for (const m of ms) {
      if (it.recolorToFind) it.recolorToFind.forEach((c, i) => m.recolor(c, it.recolorToReplace[i]));
      if (off && m === ms[0]) m.translate(0, -off, 0);   // the game lifts some worn items a little
      if (slot === 1) m.isCape = true;
      if (slot === 0) m.isHead = true; // 0.17.0: helms, hats and masks
      parts.push(m);
    }
    used.add(slot); worn.push({ slot, id, name: it.name });
    for (const p of [it.wearPos2, it.wearPos3]) if (p >= 0) hidden.add(p);
  }
  for (const part of PARTS) {
    const slot = PART_SLOT[part], kid = kits[part];
    if (!(kid >= 0) || used.has(slot) || hidden.has(slot)) continue;
    let kit; try { kit = await cache.getDef(IndexType.CONFIGS.id, ConfigType.IDENTKIT.id, kid); } catch (e) { log.push(`kit ${kid}: ${e}`); continue; }
    for (const mid of kit.models || []) { const m = await getModel(mid); if (kit.recolorToFind) kit.recolorToFind.forEach((c, i) => m.recolor(c, kit.recolorToReplace[i]));
      for (const [from, k, , ds, dl] of SECOND) { const pick = COLORS[k][pc[k] | 0]?.[0] ?? COLORS.find[PARTS_C.indexOf(k)]; if (k === 'torso' && !(pc.torso | 0)) continue; m.recolor(from, hsl(pick, ds, dl)); }
      parts.push(m); }
  }
  if (!parts.length) throw new Error('Nothing to build: no body parts or gear were found in the game files.');
  const model = new ModelDefinition(); model.rev229 = parts[0].rev229;
  let capeFaces = null; // 0.13.0: which faces are the cape, so the window can keep it from clipping into the body
  let headFaces = null; // 0.17.0: the head-slot item's faces, so the window can keep a mask or helm from sinking into the face
  for (const p of parts) { const f0 = model.faceVertexIndices1?.length || 0; model.mergeWith(p); if (p.isCape) capeFaces = [capeFaces?.[0] ?? f0, model.faceVertexIndices1.length]; if (p.isHead) headFaces = [headFaces?.[0] ?? f0, model.faceVertexIndices1.length]; }
  PARTS_C.forEach((k, i) => { const c = COLORS[k][pc[k] | 0]; if (c && c[0] !== COLORS.find[i]) model.recolor(COLORS.find[i], c[0]); });
  return pack(cache, model, job, { t0, log, worn, female, capeFaces, headFaces });
}

// the model, its colours and every wanted animation frame, written as one compact file for the window
async function pack(cache, model, job, { t0, log, worn = [], female = false, capeFaces = null, headFaces = null, kind }) {
  const Vp = model.vertexPositionsX.length, F = model.faceVertexIndices1.length;
  // 0.13.0: graphics that play with an animation (the tree, anvil or fish of a skill cape emote). Each is its own model
  // with its own animation from the game files; outside its animation its points sit hidden inside him.
  const fx = [];
  for (const [name, sid] of Object.entries(job.fx || {})) {
    try {
      // an object instead of a number is a plain model that shows the whole time (the light beam, like the ones over loot in raids)
      const sd = typeof sid === 'object' ? { modelId: sid.model, recolorToFind: sid.recolor?.map(x => x[0]), recolorToReplace: sid.recolor?.map(x => x[1]), animationId: -1, always: true }
        : await cache.getDef(IndexType.CONFIGS.id, ConfigType.SPOTANIM.id, sid);
      const gm = await cache.getDef(IndexType.MODELS.id, sd.modelId);
      if (sd.recolorToFind) sd.recolorToFind.forEach((c, i) => gm.recolor(c, sd.recolorToReplace[i]));
      const rx = (sd.resizeX || 128) / 128, ry = (sd.resizeY || 128) / 128;
      if (rx !== 1 || ry !== 1) for (let i = 0; i < gm.vertexPositionsX.length; i++) { gm.vertexPositionsX[i] *= rx; gm.vertexPositionsY[i] *= ry; gm.vertexPositionsZ[i] *= rx; }
      const a = sd.animationId >= 0 ? await gm.loadAnimation(cache, sd.animationId, false, false) : null;
      fx.push({ name, always: !!sd.always, model: gm, at: 0, frames: a?.vertexData?.length ? a.vertexData : [gm.vertexPositionsX.map((x, i) => [x, -gm.vertexPositionsY[i], -gm.vertexPositionsZ[i]])], lengths: a?.lengths || [1] });
    } catch (e) { log.push(`graphic ${name} (${sid}): ${e.message || e}`); }
  }
  let V = Vp; for (const g of fx) { g.at = V; V += g.model.vertexPositionsX.length; }
  let hide = [0, 0, 0]; { let y = 0; for (let i = 0; i < Vp; i++) y -= model.vertexPositionsY[i]; hide = [0, Math.round(y / Math.max(1, Vp)), 0]; }
  // which graphic frame shows at a given time (in client ticks) into its animation
  const fxAt = (g, t) => { let acc = 0; for (let j = 0; j < g.frames.length; j++) { acc += Math.max(1, g.lengths[j] | 0); if (t < acc) return g.frames[j]; } return null; };

  // faces: indices + colour (alpha 255 = see-through in the game; we drop fully hidden faces)
  // 0.13.0: textured faces (fire cape lava, infernal cape, some gear) keep white as their colour; the game draws them with
  // a picture instead. We use that picture's average colour from the game files, so they no longer come out white or black.
  const tex = await texColors(cache, model.faceTextures), idx = [], col = [], cape = [], head = [], tid = [], tuv = [];
  for (let f = 0; f < F; f++) {
    const a = model.faceAlphas?.[f] ?? 0; if (a >= 250) continue;
    if (model.faceRenderTypes?.[f] === 2) continue; // 0.13.0: the game never draws these (the big black or white triangle on some capes)
    idx.push(model.faceVertexIndices1[f], model.faceVertexIndices2[f], model.faceVertexIndices3[f]);
    const t = model.faceTextures?.[f], c = t >= 0 && tex.has(t) ? tex.get(t) : model.faceColors[f] & 0xffff;
    const [r, g, b] = hslToRgb(c); col.push(r, g, b, 255 - (a & 255));
    if (job.uv) { const U = model.faceTextureUCoordinates?.[f], W = model.faceTextureVCoordinates?.[f];
      if (t >= 0 && U && W && [...U, ...W].every(Number.isFinite)) { tid.push(t); tuv.push(U[0], W[0], U[1], W[1], U[2], W[2]); } else tid.push(-1); }
    if (capeFaces && f >= capeFaces[0] && f < capeFaces[1]) cape.push(idx.length / 3 - 1);
    if (headFaces && f >= headFaces[0] && f < headFaces[1]) head.push(idx.length / 3 - 1);
  }
  for (const g of fx) { const m = g.model, gt = await texColors(cache, m.faceTextures);
    for (let f = 0; f < m.faceVertexIndices1.length; f++) { const a = m.faceAlphas?.[f] ?? 0; if (a >= 250 || m.faceRenderTypes?.[f] === 2) continue;
      idx.push(m.faceVertexIndices1[f] + g.at, m.faceVertexIndices2[f] + g.at, m.faceVertexIndices3[f] + g.at);
      const t = m.faceTextures?.[f], c = t >= 0 && gt.has(t) ? gt.get(t) : m.faceColors[f] & 0xffff; const [r, gg, b] = hslToRgb(c); col.push(r, gg, b, 255 - (a & 255)); if (job.uv) tid.push(-1); } }
  // frames: every frame of every wanted animation, as whole-model positions (deduplicated)
  const frames = [], frameKey = new Map(), anims = {};
  const addFrame = (key, verts, name, t) => { if (frameKey.has(key)) return frameKey.get(key); const i = frames.length;
    const a = new Int16Array(V * 3); for (let v = 0; v < Vp; v++) { a[v * 3] = verts[v][0]; a[v * 3 + 1] = verts[v][1]; a[v * 3 + 2] = verts[v][2]; }
    for (const g of fx) { const gv = g.always ? g.frames[0] : g.name === name ? fxAt(g, t) : null, n = g.model.vertexPositionsX.length;
      for (let v = 0; v < n; v++) { const p = gv ? gv[v] : hide; a[(g.at + v) * 3] = p[0]; a[(g.at + v) * 3 + 1] = p[1]; a[(g.at + v) * 3 + 2] = p[2]; } }
    frames.push(a); frameKey.set(key, i); return i; };
  // the still pose is the model as built. Frames come out y-up (the game's y points down), so match that.
  addFrame('base', model.vertexPositionsX.map((x, i) => [x, -model.vertexPositionsY[i], -model.vertexPositionsZ[i]]));
  for (const [name, id] of Object.entries(job.anims || {})) {
    try {
      const { vertexData, lengths } = await model.loadAnimation(cache, id, false, false);
      if (!vertexData?.length) throw new Error('no frames');
      // frameStep: when the game loops this animation it goes back only this many frames (the sit emote
      // sits down once, then loops just the seated part). 0 = loop from the start.
      let step = 0; try { const seq = (await cache.getFile(IndexType.CONFIGS.id, ConfigType.SEQUENCE.id, id)).def; if (seq.frameStep > 0 && seq.frameStep < vertexData.length) step = seq.frameStep; } catch {}
      const L = lengths.map(l => Math.max(1, l | 0)); let t = 0;
      anims[name] = { id, frames: vertexData.map((v, i) => { const k = addFrame(fx.some(g => g.name === name) ? `${name}:${id}:${i}` : `${id}:${i}`, v, name, t); t += L[i]; return k; }), lengths: L, step };
    } catch (e) { log.push(`anim ${name} (${id}): ${e.message || e}`); }
  }
  // bounds of the standing pose (first idle frame), for framing and the bubble
  const ref = frames[anims.idle ? anims.idle.frames[0] : 0];
  let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let v = 0; v < Vp; v++) { const x = ref[v * 3], y = ref[v * 3 + 1], z = ref[v * 3 + 2];
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
  const texIds = [...new Set(tid.filter(t => t >= 0))];
  const header = { v: 1, kind, V, T: idx.length / 3, ...(job.uv && texIds.length ? { tex: texIds, texT: tuv.length / 6 } : {}), cape, head, nFrames: frames.length, anims, bounds: { minX, maxX, minY, maxY, minZ, maxZ }, worn, female, built: new Date().toISOString(), ms: Date.now() - t0, log };
  const h = Buffer.from(JSON.stringify(header));
  const pad = (4 - ((8 + h.length) % 4)) % 4;
  const bufs = [Buffer.from('BBM1'), Buffer.alloc(4), h, Buffer.alloc(pad), Buffer.from(new Uint32Array(idx).buffer), Buffer.from(Uint8Array.from(col).buffer)];
  bufs[1].writeUInt32LE(h.length + pad);
  for (const fr of frames) bufs.push(Buffer.from(fr.buffer));
  // after the frames: one texture id per face (-1 = plain colour), then u,v for the three corners of each textured face
  if (header.tex) { const ti = Buffer.from(new Int16Array(tid).buffer); bufs.push(ti, Buffer.alloc((4 - ti.length % 4) % 4), Buffer.from(new Float32Array(tuv).buffer)); }
  const out = zlib.deflateSync(Buffer.concat(bufs), { level: 6 });
  fs.mkdirSync(path.dirname(job.out), { recursive: true });
  fs.writeFileSync(job.out + '.tmp', out); fs.renameSync(job.out + '.tmp', job.out);
  return { ok: true, out: job.out, bytes: out.length, ...header };
}

// 0.12.0: item pictures (inventory models, turned the way the game shows them) and the body kits you can pick.
async function icons(job) {
  const cache = new RSCache(job.cacheDir.endsWith(path.sep) ? job.cacheDir : job.cacheDir + path.sep, () => {});
  await cache.onload;
  const res = {}, a = v => (v || 0) * Math.PI * 2 / 2048;
  for (const id of job.ids || []) {
    try {
      const it = await cache.getItem(id), m = await cache.getDef(IndexType.MODELS.id, it.inventoryModel);
      if (it.recolorToFind) it.recolorToFind.forEach((c, i) => m.recolor(c, it.recolorToReplace[i]));
      const xa = a(it.xan2d), ya = a(it.yan2d), za = a(it.zan2d), P = [];
      for (let i = 0; i < m.vertexPositionsX.length; i++) {
        let x = m.vertexPositionsX[i], y = m.vertexPositionsY[i], z = m.vertexPositionsZ[i], c, s2;
        c = Math.cos(ya); s2 = Math.sin(ya); [x, z] = [x * c + z * s2, z * c - x * s2];
        c = Math.cos(za); s2 = Math.sin(za); [x, y] = [x * c + y * s2, y * c - x * s2];
        c = Math.cos(xa); s2 = Math.sin(xa); [y, z] = [y * c - z * s2, y * s2 + z * c];
        P.push([Math.round(x), Math.round(y), Math.round(z)]);
      }
      const F = [];
      for (let f = 0; f < m.faceVertexIndices1.length; f++) { if ((m.faceAlphas?.[f] ?? 0) >= 250) continue;
        F.push([m.faceVertexIndices1[f], m.faceVertexIndices2[f], m.faceVertexIndices3[f], ...hslToRgb(m.faceColors[f] & 0xffff)]); }
      res[id] = { name: it.name, slot: it.wearPos1, P, F };
    } catch {}
  }
  return { ok: true, icons: res };
}
// 0.15.0: what goes in his hands while he trains. Every skilling animation names an item for each hand (the game adds 512
// to the item id; 0 empties the hand, -1 leaves it alone): fletching is a knife and logs, smithing a hammer, and so on.
// job.hands = which animation to read them from. job.keepHands = slots holding something you earned (kept as is).
// job.handSwap = { game's tool: your unlocked upgrade }, e.g. the knife becomes the Fletching knife. An upgrade worn in the
// other hand swaps the two hands over. job.handInv = { slot: { item, donor } } for a tool the game has no hand model for
// (the chisel): the donor's hand model is loaded, then reshaped into the tool (see heldModel).
async function handsFor(cache, job, eq, log) {
  const id = job.hands && job.anims?.[job.hands]; if (!(id >= 0)) return;
  let seq; try { seq = (await cache.getFile(IndexType.CONFIGS.id, ConfigType.SEQUENCE.id, id)).def; } catch (e) { log.push(`hands ${id}: ${e}`); return; }
  const keep = job.keepHands || [];
  for (const [slot, v] of [[3, seq.rightHandItem], [5, seq.leftHandItem]]) {
    if (keep.includes(slot) || v == null || v < 0) continue;
    eq[slot] = v >= 512 ? v - 512 : -1;
  }
  for (const slot of [3, 5]) {
    const to = job.handSwap?.[eq[slot]]; if (!(to > 0) || keep.includes(slot)) continue;
    let wp = slot; try { const it = await cache.getItem(to); if (it.wearPos1 === 3 || it.wearPos1 === 5) wp = it.wearPos1; } catch {}
    if (wp === slot) eq[slot] = to; else { const prev = eq[wp]; eq[wp] = to; eq[slot] = keep.includes(wp) ? -1 : prev; }
  }
  for (const [slot, h] of Object.entries(job.handInv || {})) if (!keep.includes(+slot) && h?.donor > 0) eq[+slot] = h.donor;
}
// a tool's inventory model, turned and sized to sit where the donor's hand model sits, moving with the same hand
async function heldModel(cache, getModel, donor, itemId) {
  const iv = await cache.getItem(itemId), m = await getModel(iv.inventoryModel);
  if (iv.recolorToFind) iv.recolorToFind.forEach((c, i) => m.recolor(c, iv.recolorToReplace[i]));
  const P = o => [o.vertexPositionsX, o.vertexPositionsY, o.vertexPositionsZ];
  const box = o => P(o).map(a => [Math.min(...a), Math.max(...a)]);
  const db = box(donor), ib = box(m), dl = db.map(b => b[1] - b[0]), il = ib.map(b => b[1] - b[0]);
  const ord = a => [0, 1, 2].sort((x, y) => a[y] - a[x]);
  const dO = ord(dl), iO = ord(il), map = [0, 0, 0]; for (let k = 0; k < 3; k++) map[dO[k]] = iO[k];
  const sc = dl[dO[0]] / Math.max(1, il[iO[0]]), src = P(m), n = m.vertexPositionsX.length, out = [[], [], []];
  for (let ax = 0; ax < 3; ax++) { const sa = map[ax], ic = (ib[sa][0] + ib[sa][1]) / 2, dc = (db[ax][0] + db[ax][1]) / 2; for (let i = 0; i < n; i++) out[ax].push(Math.round((src[sa][i] - ic) * sc + dc)); }
  [m.vertexPositionsX, m.vertexPositionsY, m.vertexPositionsZ] = out;
  let lab = 0; (donor.vertexGroups || []).forEach((g, i) => { if ((g?.length || 0) > (donor.vertexGroups[lab]?.length || 0)) lab = i; });
  m.vertexGroups = Array.from({ length: lab + 1 }, (_, i) => i === lab ? [...Array(n).keys()] : []);
  return m;
}
// 0.15.0: the collection log as the game lays it out: tabs (enum 2102) > pages (struct param 683 = enum of pages)
// > items (page struct: 689 name, 690 = enum of items). Read straight from the config archives, so new pages show up by themselves.
async function clog(job) {
  const cache = new RSCache(job.cacheDir.endsWith(path.sep) ? job.cacheDir : job.cacheDir + path.sep, () => {});
  await cache.onload;
  const byId = a => { const m = {}; for (const f of a) if (f) m[f.id] = f.content || f.def?.bytes; return m; };
  const E = byId(await cache.getAllFiles(IndexType.CONFIGS.id, 8)), S = byId(await cache.getAllFiles(IndexType.CONFIGS.id, 34));
  const rd = b => { let p = 0; const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    return { u8: () => dv.getUint8(p++), u16: () => { const v = dv.getUint16(p); p += 2; return v; }, i32: () => { const v = dv.getInt32(p); p += 4; return v; },
      u24: () => { const v = (dv.getUint8(p) << 16) | (dv.getUint8(p + 1) << 8) | dv.getUint8(p + 2); p += 3; return v; },
      str: () => { let s = ''; for (;;) { const c = dv.getUint8(p++); if (!c) break; s += String.fromCharCode(c); } return s; } }; };
  const en = id => { const out = []; if (!E[id]) return out; const r = rd(E[id]); for (;;) { const op = r.u8(); if (!op) break;
    if (op === 1 || op === 2) r.u8(); else if (op === 3) r.str(); else if (op === 4) r.i32();
    else if (op === 5 || op === 6) { const n = r.u16(); for (let i = 0; i < n; i++) { r.i32(); out.push(op === 5 ? r.str() : r.i32()); } } } return out; };
  const st = id => { const o = {}; if (!S[id]) return o; const r = rd(S[id]); for (;;) { const op = r.u8(); if (!op) break;
    if (op === 249) { const n = r.u8(); for (let i = 0; i < n; i++) { const isS = r.u8(), k = r.u24(); o[k] = isS ? r.str() : r.i32(); } } } return o; };
  const tabs = [], ids = new Set();
  for (const ts of en(2102)) { const T = st(ts), pages = [];
    for (const ps of en(T[683])) { const P = st(ps), items = en(P[690]); items.forEach(i => ids.add(i)); pages.push({ name: P[689], items }); }
    tabs.push({ name: T[682] || '', pages }); }
  const names = {}, slots = {}; // slots: where a wearable item goes (its worn model), so drops can unlock in Dress him
  for (const id of ids) { try { const it = await cache.getItem(id); names[id] = it?.name; if (it?.maleModel0 >= 0 && it.wearPos1 >= 0 && it.wearPos1 < 14) slots[id] = it.wearPos1; } catch {} }
  if (!tabs.length) throw new Error('No collection log found in the game files.');
  // 0.21.0: combat achievement tasks, one enum per tier (3981 Easy .. 3986 Grandmaster); task struct param 1306 = task id, 1310 = tier (= points)
  const ca = {};
  for (let e = 3981; e <= 3986; e++) for (const sid of en(e)) { const T = st(sid); if (T[1306] != null && T[1310] > 0) ca[T[1306]] = T[1310]; }
  return { ok: true, tabs, names, slots, ca };
}
// 0.13.0: an NPC (your pets, random event visitors) with its own walk and stand animations
async function npc(job) {
  const t0 = Date.now(), log = [];
  const cache = new RSCache(job.cacheDir.endsWith(path.sep) ? job.cacheDir : job.cacheDir + path.sep, () => {});
  await cache.onload;
  const d = await cache.getDef(IndexType.CONFIGS.id, ConfigType.NPC.id, job.id);
  if (!d?.models?.length) throw new Error(`NPC ${job.id} has no model.`);
  const model = new ModelDefinition(); let first = true;
  for (const mid of d.models) { const m = await cache.getDef(IndexType.MODELS.id, mid); if (first) { model.rev229 = m.rev229; first = false; } model.mergeWith(m); }
  if (d.recolorToFind) d.recolorToFind.forEach((c, i) => model.recolor(c, d.recolorToReplace[i]));
  const sx = (d.widthScale || 128) / 128, sy = (d.heightScale || 128) / 128;
  if (sx !== 1 || sy !== 1) for (let i = 0; i < model.vertexPositionsX.length; i++) { model.vertexPositionsX[i] = Math.round(model.vertexPositionsX[i] * sx); model.vertexPositionsY[i] = Math.round(model.vertexPositionsY[i] * sy); model.vertexPositionsZ[i] = Math.round(model.vertexPositionsZ[i] * sx); }
  const anims = { idle: d.standingAnimation, walk: d.walkingAnimation, ...(job.anims || {}) };
  for (const k of Object.keys(anims)) if (!(anims[k] >= 0)) delete anims[k];
  const r = await pack(cache, model, { ...job, anims }, { t0, log, kind: 'npc' });
  return { ...r, name: d.name, scale: [sx, sy] };
}
// v8 mock-up: an item as it lies on the ground (its inventory model, recoloured), for the loot glint by his feet
async function groundItem(job) {
  const t0 = Date.now(), log = [];
  const cache = new RSCache(job.cacheDir.endsWith(path.sep) ? job.cacheDir : job.cacheDir + path.sep, () => {});
  await cache.onload;
  let it = await cache.getItem(job.id);
  if (job.count && it.countObj) { let best = null; it.countObj.forEach((o, i) => { if (o && it.countCo[i] && job.count >= it.countCo[i]) best = o; }); if (best) it = await cache.getItem(best); }
  const m = await cache.getDef(IndexType.MODELS.id, it.inventoryModel), model = new ModelDefinition(); model.rev229 = m.rev229; model.mergeWith(m);
  if (it.recolorToFind) it.recolorToFind.forEach((c, i) => model.recolor(c, it.recolorToReplace[i]));
  return pack(cache, model, { ...job, anims: {} }, { t0, log, kind: 'model' });
}
// v8 mock-up: every NPC's id, name, size and stand/walk animations (to pick animals for Spaces)
async function npclist(job) {
  const cache = new RSCache(job.cacheDir.endsWith(path.sep) ? job.cacheDir : job.cacheDir + path.sep, () => {});
  await cache.onload;
  const all = await cache.getAllDefs(IndexType.CONFIGS.id, ConfigType.NPC.id), out = [];
  for (const d of Object.values(all)) if (d?.name && d.name !== 'null' && d.models?.length) out.push([d.id, d.name, d.size, d.standingAnimation, d.walkingAnimation, d.combatLevel, (d.actions || []).filter(Boolean).join('|')]);
  return { ok: true, npcs: out };
}
// 0.13.0: one plain model (the raids light beam), recoloured, with no animation. Shown behind the character.
async function plain(job) {
  const t0 = Date.now(), log = [];
  const cache = new RSCache(job.cacheDir.endsWith(path.sep) ? job.cacheDir : job.cacheDir + path.sep, () => {});
  await cache.onload;
  const m = await cache.getDef(IndexType.MODELS.id, job.id), model = new ModelDefinition(); model.rev229 = m.rev229; model.mergeWith(m);
  for (const [f, r] of job.recolor || []) model.recolor(f, r);
  return pack(cache, model, { ...job, anims: {} }, { t0, log, kind: 'model' });
}
// 0.13.0: every pet that can follow you (NPCs the game marks as followers), so a pet's name from your collection log finds its model
async function followers(job) {
  const cache = new RSCache(job.cacheDir.endsWith(path.sep) ? job.cacheDir : job.cacheDir + path.sep, () => {});
  await cache.onload;
  const all = await cache.getAllDefs(IndexType.CONFIGS.id, ConfigType.NPC.id), out = [];
  for (const d of Object.values(all)) if (d?.isFollower && d.name && d.name !== 'null' && d.models?.length) out.push([d.id, d.name]);
  return { ok: true, followers: out };
}
async function kits(job) {
  const cache = new RSCache(job.cacheDir.endsWith(path.sep) ? job.cacheDir : job.cacheDir + path.sep, () => {});
  await cache.onload;
  const out = [];
  for (let id = 0; id < 400; id++) { let k; try { k = await cache.getDef(IndexType.CONFIGS.id, ConfigType.IDENTKIT.id, id); } catch { continue; }
    if (k && !k.nonSelectable && k.bodyPartId >= 0 && k.bodyPartId < 14) out.push([id, k.bodyPartId]); }
  return { ok: true, kits: out, colors: COLORS };
}
// 0.16.0: interface sprites from the game files (the Old School skin, account-type icons, share cards).
// job.ids = [[sprite id, frame], ...]; each comes back as raw RGBA (base64) with its size.
async function sprites(job) {
  const cache = new RSCache(job.cacheDir.endsWith(path.sep) ? job.cacheDir : job.cacheDir + path.sep, () => {});
  await cache.onload;
  const out = {};
  for (const [id, fr] of (job.ids || []).slice(0, 200)) {
    try {
      const d = await cache.getDef(IndexType.SPRITES.id, id), s = d?.sprites?.[fr | 0]; if (!s || !(s.width > 0 && s.height > 0)) continue;
      const buf = Buffer.alloc(s.width * s.height * 4);
      for (let i = 0; i < s.pixels.length; i++) { const p = s.pixels[i] | 0; buf[i * 4] = (p >> 16) & 255; buf[i * 4 + 1] = (p >> 8) & 255; buf[i * 4 + 2] = p & 255; buf[i * 4 + 3] = (p >>> 24) & 255; }
      out[`${id}:${fr | 0}`] = { w: s.width, h: s.height, rgba: buf.toString('base64') };
    } catch {}
  }
  return { ok: true, sprites: out };
}
// 0.17.0: the game's own fonts. Each font is a sprite group (one picture per character) plus a file of advance widths
// (index 13). We turn the pictures into a TrueType font whose outlines are whole pixels, so at its true size (and exact
// multiples) the text comes out as sharp as in the game. Nothing is shipped: the fonts are made from this PC's cache.
const GAME_FONTS = { 494: 'RS Plain 11', 495: 'RS Plain 12', 496: 'RS Bold 12' };
function ttf(name, glyphs, adv, ascent, em) {
  const U = 64, upm = em * U, cps = [];
  for (let c = 32; c < 256; c++) if (c < 127 || c >= 160) cps.push(c);
  // glyph 0 = .notdef (empty)
  const G = [{ adv: Math.round(upm / 3), rects: [] }];
  for (const c of cps) {
    const g = glyphs[c] || { w: 0, h: 0 }, rects = [];
    if (g.w > 0) { // runs of lit pixels per row, merged down while the run repeats
      const open = new Map();
      for (let y = 0; y <= g.h; y++) {
        const runs = [];
        if (y < g.h) { let x = 0; while (x < g.w) { if (g.px[y * g.w + x]) { const x0 = x; while (x < g.w && g.px[y * g.w + x]) x++; runs.push(x0 + ',' + x); } else x++; } }
        const keep = new Set(runs);
        for (const [k, r] of [...open]) if (!keep.has(k)) { rects.push(r); open.delete(k); }
        for (const k of runs) if (open.has(k)) open.get(k).y1 = y + 1; else { const [x0, x1] = k.split(',').map(Number); open.set(k, { x0, x1, y0: y, y1: y + 1 }); }
      }
    }
    G.push({ adv: (adv[c] | 0) * U, rects: rects.map(r => ({ x0: (g.ox + r.x0) * U, x1: (g.ox + r.x1) * U, yT: (ascent - (g.oy + r.y0)) * U, yB: (ascent - (g.oy + r.y1)) * U })) });
  }
  const B = (n) => Buffer.alloc(n);
  const glyf = [], loca = [0]; let off = 0, xMin = 0, yMin = 0, xMax = 0, yMax = 0, maxPts = 0, maxC = 0;
  for (const g of G) {
    if (!g.rects.length) { loca.push(off); continue; }
    const n = g.rects.length, pts = n * 4; maxPts = Math.max(maxPts, pts); maxC = Math.max(maxC, n);
    const gx0 = Math.min(...g.rects.map(r => r.x0)), gx1 = Math.max(...g.rects.map(r => r.x1)), gy0 = Math.min(...g.rects.map(r => r.yB)), gy1 = Math.max(...g.rects.map(r => r.yT));
    xMin = Math.min(xMin, gx0); yMin = Math.min(yMin, gy0); xMax = Math.max(xMax, gx1); yMax = Math.max(yMax, gy1); g.lsb = gx0;
    const b = B(10 + n * 2 + 2 + pts + pts * 4); let p = 0;
    b.writeInt16BE(n, p); p += 2; b.writeInt16BE(gx0, p); p += 2; b.writeInt16BE(gy0, p); p += 2; b.writeInt16BE(gx1, p); p += 2; b.writeInt16BE(gy1, p); p += 2;
    for (let i = 0; i < n; i++) { b.writeUInt16BE(i * 4 + 3, p); p += 2; }
    b.writeUInt16BE(0, p); p += 2;                 // no instructions
    for (let i = 0; i < pts; i++) b[p++] = 1;      // all points on the curve, 2-byte deltas
    const P = []; for (const r of g.rects) P.push([r.x0, r.yB], [r.x0, r.yT], [r.x1, r.yT], [r.x1, r.yB]); // clockwise
    let lx = 0; for (const [x] of P) { b.writeInt16BE(x - lx, p); p += 2; lx = x; }
    let ly = 0; for (const [, y] of P) { b.writeInt16BE(y - ly, p); p += 2; ly = y; }
    const pad = Buffer.concat([b, B((4 - (b.length % 4)) % 4)]); glyf.push(pad); off += pad.length; loca.push(off);
  }
  const T = {};
  const asc = ascent * U, desc = -(em - ascent) * U, maxAdv = Math.max(...G.map(g => g.adv));
  T.head = B(54); { const b = T.head; b.writeUInt32BE(0x10000, 0); b.writeUInt32BE(0x10000, 4); b.writeUInt32BE(0x5F0F3CF5, 12); b.writeUInt16BE(0x000B, 16); b.writeUInt16BE(upm, 18);
    b.writeInt16BE(xMin, 36); b.writeInt16BE(yMin, 38); b.writeInt16BE(xMax, 40); b.writeInt16BE(yMax, 42); b.writeUInt16BE(8, 46); b.writeInt16BE(2, 48); b.writeInt16BE(1, 50); }
  T.hhea = B(36); { const b = T.hhea; b.writeUInt32BE(0x10000, 0); b.writeInt16BE(asc, 4); b.writeInt16BE(desc, 6); b.writeUInt16BE(maxAdv, 10); b.writeInt16BE(xMin, 12); b.writeInt16BE(xMax, 16); b.writeInt16BE(1, 18); b.writeUInt16BE(G.length, 34); }
  T.maxp = B(32); { const b = T.maxp; b.writeUInt32BE(0x10000, 0); b.writeUInt16BE(G.length, 4); b.writeUInt16BE(maxPts, 6); b.writeUInt16BE(maxC, 8); b.writeUInt16BE(2, 14); }
  T.hmtx = B(G.length * 4); G.forEach((g, i) => { T.hmtx.writeUInt16BE(g.adv, i * 4); T.hmtx.writeInt16BE(g.lsb || 0, i * 4 + 2); });
  T.loca = B(loca.length * 4); loca.forEach((v, i) => T.loca.writeUInt32BE(v, i * 4));
  T.glyf = glyf.length ? Buffer.concat(glyf) : B(4);
  { // cmap: format 4, one segment per character (Windows Unicode BMP)
    const segs = cps.map((c, i) => [c, c, i + 1]).concat([[0xFFFF, 0xFFFF, 0]]), n = segs.length, f = B(16 + n * 8); let p = 0;
    f.writeUInt16BE(4, p); f.writeUInt16BE(f.length, p + 2); p = 6; f.writeUInt16BE(n * 2, p); p += 2;
    const es = Math.floor(Math.log2(n)); f.writeUInt16BE(2 * 2 ** es, p); f.writeUInt16BE(es, p + 2); f.writeUInt16BE(2 * n - 2 * 2 ** es, p + 4); p += 6;
    for (const sg of segs) { f.writeUInt16BE(sg[1], p); p += 2; } p += 2;
    for (const sg of segs) { f.writeUInt16BE(sg[0], p); p += 2; }
    for (const sg of segs) { f.writeUInt16BE(sg[0] === 0xFFFF ? 1 : (sg[2] - sg[0]) & 0xFFFF, p); p += 2; }
    const hd = B(12); hd.writeUInt16BE(0, 0); hd.writeUInt16BE(1, 2); hd.writeUInt16BE(3, 4); hd.writeUInt16BE(1, 6); hd.writeUInt32BE(12, 8);
    T.cmap = Buffer.concat([hd, f]);
  }
  { const strs = [[1, name], [2, 'Regular'], [3, name + ' (Burrow Buddy, from your game files)'], [4, name], [6, name.replace(/ /g, '')]];
    const data = strs.map(([, v]) => Buffer.from(v, 'utf16le').swap16()); const h = B(6 + strs.length * 12); h.writeUInt16BE(0, 0); h.writeUInt16BE(strs.length, 2); h.writeUInt16BE(6 + strs.length * 12, 4);
    let o = 0; strs.forEach(([id], i) => { const q = 6 + i * 12; h.writeUInt16BE(3, q); h.writeUInt16BE(1, q + 2); h.writeUInt16BE(0x409, q + 4); h.writeUInt16BE(id, q + 6); h.writeUInt16BE(data[i].length, q + 8); h.writeUInt16BE(o, q + 10); o += data[i].length; });
    T.name = Buffer.concat([h, ...data]); }
  T['OS/2'] = B(96); { const b = T['OS/2']; b.writeUInt16BE(4, 0); b.writeInt16BE(Math.round(maxAdv / 2), 2); b.writeUInt16BE(400, 4); b.writeUInt16BE(5, 6); b.writeUInt16BE(0, 8);
    b.writeUInt32BE(1, 42); b.writeUInt16BE(0x40, 62); b.writeUInt16BE(32, 64); b.writeUInt16BE(255, 66); b.writeInt16BE(asc, 68); b.writeInt16BE(desc, 70); b.writeInt16BE(0, 72);
    b.writeUInt16BE(asc, 74); b.writeUInt16BE(-desc, 76); b.writeUInt32BE(1, 78); b.writeInt16BE(Math.round(asc * 0.7), 86); b.writeInt16BE(asc, 88); b.writeUInt16BE(32, 92); }
  T.post = B(32); T.post.writeUInt32BE(0x30000, 0);
  const tags = Object.keys(T).sort(), nt = tags.length, dir = B(12 + nt * 16);
  dir.writeUInt32BE(0x10000, 0); dir.writeUInt16BE(nt, 4); const es = Math.floor(Math.log2(nt)); dir.writeUInt16BE(16 * 2 ** es, 6); dir.writeUInt16BE(es, 8); dir.writeUInt16BE(nt * 16 - 16 * 2 ** es, 10);
  const sum = (b) => { const q = Buffer.concat([b, B((4 - (b.length % 4)) % 4)]); let s = 0; for (let i = 0; i < q.length; i += 4) s = (s + q.readUInt32BE(i)) >>> 0; return s; };
  let o = dir.length; const body = [];
  tags.forEach((t, i) => { const b = T[t], q = 12 + i * 16; dir.write(t.padEnd(4, ' '), q, 'latin1'); dir.writeUInt32BE(sum(b), q + 4); dir.writeUInt32BE(o, q + 8); dir.writeUInt32BE(b.length, q + 12);
    const pb = Buffer.concat([b, B((4 - (b.length % 4)) % 4)]); body.push(pb); o += pb.length; });
  const font = Buffer.concat([dir, ...body]);
  font.writeUInt32BE((0xB1B0AFBA - sum(font)) >>> 0, dir.length + body.slice(0, tags.indexOf('head')).reduce((a, b) => a + b.length, 0) + 8);
  return font;
}
async function fonts(job) {
  const cache = new RSCache(job.cacheDir.endsWith(path.sep) ? job.cacheDir : job.cacheDir + path.sep, () => {});
  await cache.onload;
  const out = {};
  for (const [id, name] of Object.entries(GAME_FONTS)) {
    try {
      const d = await cache.getDef(IndexType.SPRITES.id, +id); const f = await cache.getFile(13, +id);
      const raw = f?.content || f?.def?.bytes || f; const m = raw && new Uint8Array(raw.buffer ? raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) : raw);
      if (!d?.sprites?.length || !m || m.length < 257) continue;
      const glyphs = d.sprites.map(s => s && s.width > 0 ? { ox: s.offsetX | 0, oy: s.offsetY | 0, w: s.width, h: s.height, px: Array.from(s.pixels, p => (p >>> 24) ? 1 : 0) } : null);
      const em = d.sprites[0]?.maxHeight || 16, ascent = m[256] || Math.round(em * 0.75);
      out[name] = { em, ttf: ttf(name, glyphs, m, ascent, em).toString('base64') };
    } catch {}
  }
  if (!Object.keys(out).length) throw new Error('No game fonts found in the game files.');
  return { ok: true, fonts: out };
}
// 0.18.0 Spaces: a piece of scenery (trophy displays, mounted capes, braziers, statues) from the game's object list,
// with its own idle animation when it has one (flames, flags). Shown standing on the Space's floor.
// 0.20.0: a real place bakes many objects with one open cache and the object list read once (shared, def)
async function object(job, shared, def) {
  const t0 = Date.now(), log = [];
  const cache = shared || new RSCache(job.cacheDir.endsWith(path.sep) ? job.cacheDir : job.cacheDir + path.sep, () => {});
  if (!shared) await cache.onload;
  const d = def !== undefined ? def : await cache.getDef(IndexType.CONFIGS.id, ConfigType.OBJECT.id, job.id);
  if (!d?.objectModels?.length) throw new Error(`Object ${job.id} has no model.`);
  // objects list one model per shape type; 10 (a normal standing object) or 11, else whatever there is
  let mids = d.objectModels;
  if (d.objectTypes?.length) { const want = job.type != null && d.objectTypes.includes(job.type) ? job.type : d.objectTypes.includes(10) ? 10 : d.objectTypes.includes(11) ? 11 : d.objectTypes.includes(4) ? 4 : d.objectTypes[0]; mids = d.objectModels.filter((_, i) => d.objectTypes[i] === want); }
  const model = new ModelDefinition(); let first = true;
  for (const mid of mids) { const m = await cache.getDef(IndexType.MODELS.id, mid); if (first) { model.rev229 = m.rev229; first = false; } model.mergeWith(m); }
  if (d.recolorToFind) d.recolorToFind.forEach((c, i) => model.recolor(c, d.recolorToReplace[i]));
  for (const [f, r] of job.recolor || []) model.recolor(f, r);
  // v8 mock-up: retextures, and the mirror flag (op 62) the game applies before turning the object (benches, signs...)
  if (d.retextureToFind && model.faceTextures) d.retextureToFind.forEach((c, i) => model.retexture(c, d.textureToReplace[i]));
  if (d.rotated) model.method1194();
  const sx = (d.modelSizeX || 128) / 128, sy = (d.modelSizeHeight || 128) / 128, sz = (d.modelSizeY || 128) / 128;
  if (sx !== 1 || sy !== 1 || sz !== 1) for (let i = 0; i < model.vertexPositionsX.length; i++) { model.vertexPositionsX[i] = Math.round(model.vertexPositionsX[i] * sx); model.vertexPositionsY[i] = Math.round(model.vertexPositionsY[i] * sy); model.vertexPositionsZ[i] = Math.round(model.vertexPositionsZ[i] * sz); }
  const anims = d.animationID >= 0 ? { idle: d.animationID } : {};
  const r = await pack(cache, model, { ...job, anims }, { t0, log, kind: 'object' });
  return { ...r, name: d.name, size: [d.sizeX || 1, d.sizeY || 1] };
}
// 0.18.0 Spaces: floor and sky pictures (the game's textures, mostly 128x128) as raw RGBA, plus their scroll direction/speed
async function textures(job) {
  const cache = new RSCache(job.cacheDir.endsWith(path.sep) ? job.cacheDir : job.cacheDir + path.sep, () => {});
  await cache.onload;
  const out = {};
  for (const id of (job.ids || []).slice(0, 64)) {
    try {
      const d = await cache.getDef(IndexType.TEXTURES.id, 0, id); const s = (await cache.getDef(IndexType.SPRITES.id, d.fileIds[0]))?.sprites?.[0]; if (!s) continue;
      const buf = Buffer.alloc(s.width * s.height * 4);
      for (let i = 0; i < s.pixels.length; i++) { const p = s.pixels[i] | 0; buf[i * 4] = (p >> 16) & 255; buf[i * 4 + 1] = (p >> 8) & 255; buf[i * 4 + 2] = p & 255; buf[i * 4 + 3] = (p & 0xffffff) ? 255 : 0; }
      out[id] = { w: s.width, h: s.height, dir: d.animationDirection | 0, speed: d.animationSpeed | 0, rgba: buf.toString('base64') };
    } catch {}
  }
  // the classic title-screen picture (a jpg in the binary index, 10/2), used as one of the skies
  let title = null; if (job.title) try { const f = await cache.getFile(10, 2); const raw = f?.content || f?.def?.bytes || f;
    title = Buffer.from(raw.buffer ? raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) : raw).toString('base64'); } catch {}
  return { ok: true, textures: out, title };
}
// 0.20.0 Spaces: a real place from the game's map (see place.mjs)
async function placeJob(job) { const cache = new RSCache(job.cacheDir.endsWith(path.sep) ? job.cacheDir : job.cacheDir + path.sep, () => {}); await cache.onload; return place(job, cache, object); }
const run = job => job.mode === 'place' ? placeJob(job) : job.mode === 'sprites' ? sprites(job) : job.mode === 'npc' ? npc(job) : job.mode === 'model' ? plain(job) : job.mode === 'followers' ? followers(job) : job.mode === 'npclist' ? npclist(job) : job.mode === 'item' ? groundItem(job) : job.mode === 'icons' ? icons(job) : job.mode === 'kits' ? kits(job) : job.mode === 'clog' ? clog(job) : job.mode === 'fonts' ? fonts(job) : job.mode === 'object' ? object(job) : job.mode === 'textures' ? textures(job) : bake(job);

const port = process.parentPort;
if (port) port.on('message', async (e) => { try { port.postMessage(await run(e.data)); } catch (err) { port.postMessage({ ok: false, msg: String(err?.message || err) }); } process.exit(0); });
else if (process.argv[2]) run(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))).then(r => { console.log(JSON.stringify({ ...r, anims: Object.keys(r.anims || {}), icons: r.icons && Object.keys(r.icons).length, kits: r.kits && r.kits.length, tabs: r.tabs && r.tabs.length, names: undefined, slots: r.slots && Object.keys(r.slots).length, followers: r.followers })); process.exit(0); }, e => { console.error(e); process.exit(1); });
