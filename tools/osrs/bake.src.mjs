// Bidoof Buddy 0.11.0: builds the OSRS mascot from the game cache that RuneLite keeps on this PC.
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

async function bake(job) {
  const t0 = Date.now(), log = [];
  const cache = new RSCache(job.cacheDir.endsWith(path.sep) ? job.cacheDir : job.cacheDir + path.sep, () => {});
  await cache.onload;
  const female = !!job.body?.female;
  const kits = { ...DEFAULT_KITS[female ? 'female' : 'male'], ...(job.body?.kits || {}) };
  const eq = Array.isArray(job.eq) ? job.eq : [];
  const parts = [], used = new Set(), hidden = new Set(), worn = [];
  const getModel = async id => cache.getDef(IndexType.MODELS.id, id);
  for (let slot = 0; slot < 14; slot++) {
    const id = eq[slot]; if (!(id >= 0)) continue;
    let it; try { it = await cache.getItem(id); } catch (e) { log.push(`item ${id}: ${e}`); continue; }
    const ids = female ? [it.femaleModel0, it.femaleModel1, it.femaleModel2] : [it.maleModel0, it.maleModel1, it.maleModel2];
    const off = female ? it.femaleOffset : it.maleOffset;
    const ms = [];
    for (const mid of ids) { if (!(mid >= 0)) continue; try { ms.push(await getModel(mid)); } catch (e) { log.push(`model ${mid}: ${e}`); } }
    if (!ms.length) continue;
    for (const m of ms) {
      if (it.recolorToFind) it.recolorToFind.forEach((c, i) => m.recolor(c, it.recolorToReplace[i]));
      if (off && m === ms[0]) m.translate(0, -off, 0);   // the game lifts some worn items a little
      parts.push(m);
    }
    used.add(slot); worn.push({ slot, id, name: it.name });
    for (const p of [it.wearPos2, it.wearPos3]) if (p >= 0) hidden.add(p);
  }
  for (const part of PARTS) {
    const slot = PART_SLOT[part], kid = kits[part];
    if (!(kid >= 0) || used.has(slot) || hidden.has(slot)) continue;
    let kit; try { kit = await cache.getDef(IndexType.CONFIGS.id, ConfigType.IDENTKIT.id, kid); } catch (e) { log.push(`kit ${kid}: ${e}`); continue; }
    for (const mid of kit.models || []) { const m = await getModel(mid); if (kit.recolorToFind) kit.recolorToFind.forEach((c, i) => m.recolor(c, kit.recolorToReplace[i])); parts.push(m); }
  }
  if (!parts.length) throw new Error('Nothing to build: no body parts or gear were found in the game files.');
  const model = new ModelDefinition(); model.rev229 = parts[0].rev229;
  for (const p of parts) model.mergeWith(p);
  const pc = job.body?.colors || {};
  PARTS_C.forEach((k, i) => { const c = COLORS[k][pc[k] | 0]; if (c && c[0] !== COLORS.find[i]) model.recolor(COLORS.find[i], c[0]); });
  const V = model.vertexPositionsX.length, F = model.faceVertexIndices1.length;

  // faces: indices + colour (alpha 255 = see-through in the game; we drop fully hidden faces)
  const idx = [], col = [];
  for (let f = 0; f < F; f++) {
    const a = model.faceAlphas?.[f] ?? 0; if (a >= 250) continue;
    idx.push(model.faceVertexIndices1[f], model.faceVertexIndices2[f], model.faceVertexIndices3[f]);
    const [r, g, b] = hslToRgb(model.faceColors[f] & 0xffff); col.push(r, g, b, 255 - (a & 255));
  }
  // frames: every frame of every wanted animation, as whole-model positions (deduplicated)
  const frames = [], frameKey = new Map(), anims = {};
  const addFrame = (key, verts) => { if (frameKey.has(key)) return frameKey.get(key); const i = frames.length;
    const a = new Int16Array(V * 3); for (let v = 0; v < V; v++) { a[v * 3] = verts[v][0]; a[v * 3 + 1] = verts[v][1]; a[v * 3 + 2] = verts[v][2]; }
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
      anims[name] = { id, frames: vertexData.map((v, i) => addFrame(`${id}:${i}`, v)), lengths: lengths.map(l => Math.max(1, l | 0)), step };
    } catch (e) { log.push(`anim ${name} (${id}): ${e.message || e}`); }
  }
  // bounds of the standing pose (first idle frame), for framing and the bubble
  const ref = frames[anims.idle ? anims.idle.frames[0] : 0];
  let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let v = 0; v < V; v++) { const x = ref[v * 3], y = ref[v * 3 + 1], z = ref[v * 3 + 2];
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
  const header = { v: 1, V, T: idx.length / 3, nFrames: frames.length, anims, bounds: { minX, maxX, minY, maxY, minZ, maxZ }, worn, female, built: new Date().toISOString(), ms: Date.now() - t0, log };
  const h = Buffer.from(JSON.stringify(header));
  const pad = (4 - ((8 + h.length) % 4)) % 4;
  const bufs = [Buffer.from('BBM1'), Buffer.alloc(4), h, Buffer.alloc(pad), Buffer.from(new Uint32Array(idx).buffer), Buffer.from(Uint8Array.from(col).buffer)];
  bufs[1].writeUInt32LE(h.length + pad);
  for (const fr of frames) bufs.push(Buffer.from(fr.buffer));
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
async function kits(job) {
  const cache = new RSCache(job.cacheDir.endsWith(path.sep) ? job.cacheDir : job.cacheDir + path.sep, () => {});
  await cache.onload;
  const out = [];
  for (let id = 0; id < 400; id++) { let k; try { k = await cache.getDef(IndexType.CONFIGS.id, ConfigType.IDENTKIT.id, id); } catch { continue; }
    if (k && !k.nonSelectable && k.bodyPartId >= 0 && k.bodyPartId < 14) out.push([id, k.bodyPartId]); }
  return { ok: true, kits: out, colors: COLORS };
}
const run = job => job.mode === 'icons' ? icons(job) : job.mode === 'kits' ? kits(job) : bake(job);

const port = process.parentPort;
if (port) port.on('message', async (e) => { try { port.postMessage(await run(e.data)); } catch (err) { port.postMessage({ ok: false, msg: String(err?.message || err) }); } process.exit(0); });
else if (process.argv[2]) run(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))).then(r => { console.log(JSON.stringify({ ...r, anims: Object.keys(r.anims || {}), icons: r.icons && Object.keys(r.icons).length, kits: r.kits && r.kits.length })); process.exit(0); }, e => { console.error(e); process.exit(1); });
