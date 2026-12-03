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

const port = process.parentPort;
if (port) port.on('message', async (e) => { try { port.postMessage(await bake(e.data)); } catch (err) { port.postMessage({ ok: false, msg: String(err?.message || err) }); } process.exit(0); });
else if (process.argv[2]) bake(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))).then(r => { console.log(JSON.stringify({ ...r, anims: Object.keys(r.anims || {}) })); process.exit(0); }, e => { console.error(e); process.exit(1); });
