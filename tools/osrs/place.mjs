// 0.20.0 Spaces: real places from the game's own map (the floor, its scenery, bridges, water and the POH rooms),
// read from the game files RuneLite keeps on this PC. A port of the v8 mock-up's builder (mockups/src-mapfloors).
// Output: one JSON per place (gzipped) in the form the Space renderer's setMap() takes, plus each scenery object
// baked once into objDir (o<id>_<type>.bbm, shared by every place).
import IndexType from 'osrs-src/cacheReader/cacheTypes/IndexType.js';
import ConfigType from 'osrs-src/cacheReader/cacheTypes/ConfigType.js';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// ---------- the game files, read raw (map squares, floor colours)
async function rawFiles(cache, idx, aid) {
  const index = cache.getIndex(idx); const seg = index?.indexSegments?.[aid], archive = index?.archives?.[aid]; if (!seg || !archive || !seg.size) return null;
  const data = await cache.cacheRequester.readData(index, seg.size, seg.segment, aid); archive.loadFiles(data.decompressedData);
  const out = new Map(); for (const f of archive.files) if (f) out.set(f.id, f.content); return out;
}
class Buf { constructor(b, p = 0) { this.b = b; this.p = p; }
  u8() { return this.b[this.p++]; } i8() { const v = this.b[this.p++]; return v > 127 ? v - 256 : v; }
  u16() { const v = (this.b[this.p] << 8) | this.b[this.p + 1]; this.p += 2; return v; } i16() { const v = this.u16(); return v > 32767 ? v - 65536 : v; }
  u24() { const v = (this.b[this.p] << 16) | (this.b[this.p + 1] << 8) | this.b[this.p + 2]; this.p += 3; return v; }
  left() { return this.b.length - this.p; } }

// ---------- one map square (64x64 tiles): heights, floor ids, shapes, flags, and its objects
function terrain(bytes) {
  const b = new Buf(bytes), n = 4 * 64 * 64, T = { H: new Int16Array(n).fill(-1), UL: new Uint16Array(n), OL: new Int16Array(n), SH: new Uint8Array(n), RO: new Uint8Array(n), ST: new Uint8Array(n) };
  for (let z = 0; z < 4; z++) for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) { const i = (z << 12) | (x << 6) | y;
    for (;;) { const a = b.u16(); if (a === 0) break; if (a === 1) { T.H[i] = b.u8(); break; }
      if (a <= 49) { T.OL[i] = b.i16(); T.SH[i] = (a - 2) >> 2; T.RO[i] = (a - 2) & 3; } else if (a <= 81) T.ST[i] = a - 49; else T.UL[i] = a - 81; } }
  return T;
}
const ti = (z, x, y) => (z << 12) | (x << 6) | y;
function locs(bytes) {
  const b = new Buf(bytes), out = [], ss = () => (b.b[b.p] < 128 ? b.u8() : b.u16() - 32768); let id = -1;
  for (;;) { let v = 0, d = ss(); while (d === 32767) { v += 32767; d = ss(); } d += v; if (d === 0) break; id += d; let pos = 0;
    for (;;) { const po = ss(); if (po === 0) break; pos += po - 1; const a = b.u8(); out.push([id, (pos >> 6) & 63, pos & 63, (pos >> 12) & 3, a >> 2, a & 3]); } }
  return out;
}

// ---------- the game's own maths for the ground (height noise, colour blending, light)
const COS = Array.from({ length: 2048 }, (_, i) => Math.trunc(65536 * Math.cos(i * 0.0030679615)));
function noise(x, y) { let n = (x + y * 57) | 0; n = (n ^ (n << 13)) | 0; let t = Math.imul(n, n); t = Math.imul(t, 15731); t = (t + 789221) | 0; t = Math.imul(n, t); t = (t + 1376312589) | 0; return ((t & 0x7fffffff) >> 19) & 0xff; }
function smooth(x, y) { const c = noise(x - 1, y - 1) + noise(x + 1, y - 1) + noise(x - 1, y + 1) + noise(x + 1, y + 1), s = noise(x - 1, y) + noise(x + 1, y) + noise(x, y - 1) + noise(x, y + 1);
  return (noise(x, y) >> 2) + (s >> 3) + (c >> 4); }
function interp(a, b, x, f) { const k = (65536 - COS[Math.floor(x * 1024 / f)]) >> 1; return Math.floor(k * b / 65536) + Math.floor(a * (65536 - k) / 65536); }
function inoise(x, y, f) { const ix = Math.floor(x / f), fx = x & (f - 1), iy = Math.floor(y / f), fy = y & (f - 1);
  return interp(interp(smooth(ix, iy), smooth(ix + 1, iy), fx, f), interp(smooth(ix, iy + 1), smooth(ix + 1, iy + 1), fx, f), fy, f); }
function calc(x, y) { let n = inoise(x + 45365, y + 91923, 4) - 128 + ((inoise(10294 + x, y + 37821, 2) - 128) >> 1) + ((inoise(x, y, 1) - 128) >> 2);
  n = 35 + Math.trunc(n * 0.3); return Math.max(10, Math.min(60, n)); }
function rgb2hsl(rgb) { const r = ((rgb >> 16) & 255) / 256, g = ((rgb >> 8) & 255) / 256, b = (rgb & 255) / 256, mn = Math.min(r, g, b), mx = Math.max(r, g, b);
  let h = 0, s = 0; const l = (mn + mx) / 2;
  if (mn !== mx) { s = l < 0.5 ? (mx - mn) / (mx + mn) : (mx - mn) / (2 - mx - mn); h = r === mx ? (g - b) / (mx - mn) : g === mx ? 2 + (b - r) / (mx - mn) : 4 + (r - g) / (mx - mn); }
  return [h / 6, s, l]; }
function pack(h, s, l) { if (l > 179) s >>= 1; if (l > 192) s >>= 1; if (l > 217) s >>= 1; if (l > 243) s >>= 1; return ((h >> 2) << 10) + ((s >> 5) << 7) + (l >> 1); }
const clamp255 = v => Math.max(0, Math.min(255, Math.trunc(v)));
function hsl2rgb(p) { const hue = ((p >> 10) & 63) / 64 + 0.0078125, sat = ((p >> 7) & 7) / 8 + 0.0625, lum = (p & 127) / 128;
  const ch = (1 - Math.abs(2 * lum - 1)) * sat, x = ch * (1 - Math.abs(((hue * 6) % 2) - 1)), m = lum - ch / 2, i = Math.trunc(hue * 6) % 6;
  const [r, g, b] = [[ch, x, 0], [x, ch, 0], [0, ch, x], [0, x, ch], [x, 0, ch], [ch, 0, x]][i];
  const f = v => Math.min(255, Math.trunc(Math.pow(Math.max(0, Math.min(0.999, v + m)), 0.6) * 256)); return [f(r), f(g), f(b)]; }
function shade(p, lt) { let l = ((p & 127) * lt) >> 7; l = Math.max(2, Math.min(126, l)); return (p & 0xff80) | l; }

// tile shapes (the game's own tables): corner points, then which points each shape uses and its triangles
const VT = { 1: [0, 0], 2: [64, 0], 3: [128, 0], 4: [128, 64], 5: [128, 128], 6: [64, 128], 7: [0, 128], 8: [0, 64], 9: [64, 32], 10: [96, 64], 11: [64, 96], 12: [32, 64], 13: [32, 32], 14: [96, 32], 15: [96, 96], 16: [32, 96] };
const SV = [[1, 3, 5, 7], [1, 3, 5, 7], [1, 3, 5, 7], [1, 3, 5, 7, 6], [1, 3, 5, 7, 6], [1, 3, 5, 7, 6], [1, 3, 5, 7, 6], [1, 3, 5, 7, 2, 6], [1, 3, 5, 7, 2, 8], [1, 3, 5, 7, 2, 8], [1, 3, 5, 7, 11, 12], [1, 3, 5, 7, 11, 12], [1, 3, 5, 7, 13, 14]];
const SF = [[0, 1, 2, 3, 0, 0, 1, 3], [1, 1, 2, 3, 1, 0, 1, 3], [0, 1, 2, 3, 1, 0, 1, 3], [0, 0, 1, 2, 0, 0, 2, 4, 1, 0, 4, 3], [0, 0, 1, 4, 0, 0, 4, 3, 1, 1, 2, 4], [0, 0, 4, 3, 1, 0, 1, 2, 1, 0, 2, 4], [0, 1, 2, 4, 1, 0, 1, 4, 1, 0, 4, 3],
  [0, 4, 1, 2, 0, 4, 2, 5, 1, 0, 4, 5, 1, 0, 5, 3], [0, 4, 1, 2, 0, 4, 2, 3, 0, 4, 3, 5, 1, 0, 4, 5], [0, 0, 4, 5, 1, 4, 1, 2, 1, 4, 2, 3, 1, 4, 3, 5], [0, 0, 1, 5, 0, 1, 4, 5, 0, 1, 2, 4, 1, 0, 5, 3, 1, 5, 4, 3, 1, 4, 2, 3],
  [1, 0, 1, 5, 1, 1, 4, 5, 1, 1, 2, 4, 0, 0, 5, 3, 0, 5, 4, 3, 0, 4, 2, 3], [1, 0, 5, 4, 1, 0, 1, 5, 0, 0, 4, 3, 0, 4, 5, 3, 0, 5, 2, 3, 0, 1, 2, 5]];
const lerp = (a, b, t) => a + (b - a) * t, bil = (c, fx, fy) => lerp(lerp(c[0], c[1], fx), lerp(c[3], c[2], fx), fy);
const b64 = (T, a) => Buffer.from(T.from(a).buffer).toString('base64');
const WATER = new Set([1, 24, 25, 150]);

// the places (stand tile, turn 0 = looking north, 2 = looking south). Underground places get a flatter floor
// (no horizon there, so steep ground just reads as a wall) and more room round the character (big rock walls).
export const PLACES = {
  varlamore: { stand: [1549, 3068], turn: 2, outdoor: true }, lovakengj: { stand: [1540, 3866], turn: 0, outdoor: true },
  jungle: { stand: [3210, 2446], turn: 0, outdoor: true }, fossil: { stand: [3666, 3861], turn: 0, outdoor: true },
  lumbridge: { stand: [3236, 3223], turn: 0, outdoor: true }, falador: { stand: [2988, 3371], turn: 0, outdoor: true },
  fightcaves: { stand: [2389, 5105], turn: 0, flat: 0.45, clear: [4.5, 4] },
  poh: { rooms: [[[2, 4], 3, 3], [[1, 3], 11, 3]] }   // the garden and the menagerie, from the game's house templates (region 7257)
};
const FLAME = /\b(fire|brazier|torch|lamp|lantern|candle|bonfire|furnace)\b/, SWAY = /tree|plant|flower|bush|palm|fern|reed|bullrush|fungi|mushroom|stinkhorn|sunflower|wheat|lil+y|grass|shrub|sapling|vine|leaves/,
  SOFT = /flower|plant|fern|grass|reed|bullrush|mushroom|fungi|leaves|wheat|lily|rug/;
const KEEP = new Set([0, 1, 2, 3, 9, 10, 11, 22, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]);

export async function place(job, cache, bakeObject) {
  const t0 = Date.now(), P = PLACES[job.place]; if (!P) throw new Error(`Unknown place ${job.place}`);
  // floor colours and textures
  const UL = new Map(), OL = new Map();
  for (const [k, v] of await rawFiles(cache, 2, 1)) { const b = new Buf(v); let rgb = null; while (b.left()) { const o = b.u8(); if (o === 0) break; if (o === 1) rgb = b.u24(); } UL.set(k, rgb); }
  for (const [k, v] of await rawFiles(cache, 2, 4)) { const b = new Buf(v), d = { rgb: 0, tex: -1, sec: -1 };
    while (b.left()) { const o = b.u8(); if (o === 0) break; if (o === 1) d.rgb = b.u24(); else if (o === 2) d.tex = b.u8(); else if (o === 7) d.sec = b.u24(); else if (o === 9) b.u16();
      else if (o === 11 || o === 14 || o === 16) b.u8(); else if (o === 13) b.u24(); else if (o === 5 || o === 8 || o === 10 || o === 12) {} else break; }
    OL.set(k, d); }
  const REG = new Map();
  async function reg(r) { if (REG.has(r)) return REG.get(r); let T = null;
    try { const f = await rawFiles(cache, 5, r); if (f?.get(0)) { T = terrain(f.get(0)); T.locs = f.get(1) ? locs(f.get(1)) : []; } } catch {}
    REG.set(r, T); return T; }
  // load every map square the patch (and the far hills) can touch, so the maths below can stay plain functions
  const need = (x0, x1, y0, y1) => { const s = []; for (let x = x0 >> 6; x <= x1 >> 6; x++) for (let y = y0 >> 6; y <= y1 >> 6; y++) s.push((x << 8) | y); return s; };
  const tile = (wx, wy) => { const T = REG.get(((wx >> 6) << 8) | (wy >> 6)); return T ? [T, wx & 63, wy & 63] : null; };
  let flatK = P.flat || 1, flatH0 = 0;
  const rawHeight = (wx, wy) => { const t = tile(wx, wy); if (!t) return 0; const [T, x, y] = t, e = T.H[ti(0, x, y)]; return e < 0 ? -calc(wx + 0xe3b7b, wy + 0x87cce) * 8 : -(e === 1 ? 0 : e) * 8; };
  const height0 = (wx, wy) => flatK === 1 ? rawHeight(wx, wy) : Math.round(flatH0 + (rawHeight(wx, wy) - flatH0) * flatK);
  const under0 = (wx, wy) => { const t = tile(wx, wy); return t ? t[0].UL[ti(0, t[1], t[2])] : 0; };
  const over0 = (wx, wy) => { const t = tile(wx, wy); if (!t) return [0, 0, 0]; const i = ti(0, t[1], t[2]); return [t[0].OL[i], t[0].SH[i], t[0].RO[i]]; };
  const UH = new Map();
  const ulhsl = i => { if (UH.has(i)) return UH.get(i); const rgb = UL.get(i - 1); if (rgb == null) { UH.set(i, null); return null; }
    const [h, s, l] = rgb2hsl(rgb), sat = clamp255(s * 256), lt = clamp255(l * 256); let m = l > 0.5 ? Math.trunc((1 - l) * s * 512) : Math.trunc(l * s * 512); m = Math.max(1, m);
    const v = [Math.trunc(m * h), sat, lt, m]; UH.set(i, v); return v; };
  const olpack = i => { const d = OL.get(i - 1); if (!d) return null; if (d.tex >= 0) return ['tex', d.tex]; if (d.rgb === 0xff00ff) return null;
    const [h, s, l] = rgb2hsl(d.rgb); return ['hsl', pack(Math.trunc(h * 256), clamp255(s * 256), clamp255(l * 256))]; };
  const mkBlend = under => { const B = new Map(); return (wx, wy) => { const k = wx * 100000 + wy; if (B.has(k)) return B.get(k); let H = 0, S = 0, L = 0, M = 0, C = 0;
    for (let dx = -5; dx <= 5; dx++) for (let dy = -5; dy <= 5; dy++) { const u = under(wx + dx, wy + dy); if (u > 0) { const v = ulhsl(u); if (v) { H += v[0]; S += v[1]; L += v[2]; M += v[3]; C++; } } }
    const r = C === 0 || M === 0 ? null : pack(Math.floor(H * 256 / M), Math.floor(S / C), Math.floor(L / C)); B.set(k, r); return r; }; };
  const mkLight = height => (wx, wy) => { const dx = height(wx + 1, wy) - height(wx - 1, wy), dy = height(wx, wy + 1) - height(wx, wy - 1);
    const ln = Math.trunc(Math.sqrt(dx * dx + 65536 + dy * dy)), nx = Math.trunc(dx * 256 / ln), ny = Math.trunc(65536 / ln), nz = Math.trunc(dy * 256 / ln);
    return Math.trunc((nx * -50 + nz * -50 + ny * -10) / (Math.trunc(768 * Math.sqrt(50 * 50 + 10 * 10 + 50 * 50)) >> 8)) + 96; };
  let W = { height: height0, under: under0, over: over0, blend: mkBlend(under0), light: mkLight(height0) };

  // ---------- the floor patch (gen.py build)
  function build(sx, sy, x0, x1, y0, y1, fade = 6) {
    const h0 = W.height(sx, sy);
    // a small level stage where he stands, so a dip or a slope in front never hides his feet (full at 2 tiles, gone by 6)
    const H = (x, y) => { const h = W.height(x, y), d = Math.hypot(x - sx - 0.5, y - sy - 0.5); let k = Math.min(1, Math.max(0, (d - 2) / 4)); k = k * k * (3 - 2 * k); return h0 + (h - h0) * k; };
    const colPos = [], colC = [], tex = new Map();
    const alpha = (x, y) => Math.max(0, Math.min(1, Math.min(x - x0, x1 - x, y1 - y, y - y0) / fade));
    for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) {
      const u = W.under(x, y), o = W.over(x, y), ol = o[0] ? olpack(o[0]) : null; if (!u && !ol) continue;
      const corners = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], hts = corners.map(([a, b]) => H(a, b)), lts = corners.map(([a, b]) => W.light(a, b)), al = corners.map(([a, b]) => alpha(a, b));
      let ucol = null; if (u) ucol = corners.map(([a, b], i) => { const bl = W.blend(a, b); return bl != null ? hsl2rgb(shade(bl, lts[i])) : [0, 0, 0]; });
      const shape = ol ? o[1] + 1 : 0, rot = ol ? o[2] : 0;
      const verts = SV[shape].map(t0_ => { let t = t0_; if (t % 2 === 0 && t <= 8) t = ((t - rot - rot - 1) & 7) + 1; if (t > 8 && t <= 12) t = ((t - 9 - rot) & 3) + 9; if (t > 12 && t <= 16) t = ((t - 13 - rot) & 3) + 13; return [VT[t][0] / 128, VT[t][1] / 128]; });
      const f = SF[shape];
      for (let k = 0; k < f.length; k += 4) {
        const isol = f[k] === 1, idx = [f[k + 1], f[k + 2], f[k + 3]].map(v => (v < 4 ? (v - rot) & 3 : v));
        if (isol && !ol) continue; if (!isol && !ucol) continue;
        const tri = idx.map(v => { const [fx, fy] = verts[v], hh = bil(hts, fx, fy), lt = bil(lts, fx, fy), a = bil(al, fx, fy);
          const p = [Math.round((x + fx - sx - 0.5) * 128), Math.round(-(hh - h0)), Math.round(-(y + fy - sy - 0.5) * 128)];
          if (isol && ol[0] === 'tex') { const g = clamp255(255 * Math.min(1, lt / 112)); return [p, [g, g, g, Math.trunc(a * 255)], [x + fx, -(y + fy)]]; }
          const c = isol ? hsl2rgb(shade(ol[1], Math.trunc(lt))) : [0, 1, 2].map(i => Math.trunc(bil(ucol.map(q => q[i]), fx, fy)));
          return [p, [c[0], c[1], c[2], Math.trunc(a * 255)], null]; });
        if (tri.every(t => t[1][3] === 0)) continue;
        if (isol && ol[0] === 'tex') { let T = tex.get(ol[1]); if (!T) tex.set(ol[1], T = { pos: [], c: [], uv: [] }); for (const [p, c, uv] of tri) { T.pos.push(...p); T.c.push(...c); T.uv.push(...uv); } }
        else for (const [p, c] of tri) { colPos.push(...p); colC.push(...c); }
      }
    }
    const gw = x1 - x0 + 1, gd = y1 - y0 + 1, grid = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) grid.push(Math.round(-(H(x, y) - h0)));
    return { grid: { x0: x0 - sx, y0: y0 - sy, w: gw, d: gd, h: b64(Int16Array, grid) }, col: { pos: b64(Int16Array, colPos), c: Buffer.from(colC).toString('base64') },
      tex: [...tex].map(([id, T]) => ({ id, pos: b64(Int16Array, T.pos), c: Buffer.from(T.c).toString('base64'), uv: b64(Float32Array, T.uv) })), _grid: grid };
  }

  // ---------- scenery objects
  const OBJ = await cache.getAllDefs(IndexType.CONFIGS.id, ConfigType.OBJECT.id);
  fs.mkdirSync(job.objDir, { recursive: true });
  const baked = new Map(), texUsed = new Set(), log = [];
  async function obj(id, type) { const key = `o${id}_${type}`; if (baked.has(key)) return baked.get(key);
    const out = path.join(job.objDir, key + '.bbm'); let ok = fs.existsSync(out);
    if (!ok && !fs.existsSync(out + '.fail')) { try { await bakeObject({ id, type, uv: true, out }, cache, OBJ[id]); ok = true; } catch (e) { log.push(`${key}: ${e.message || e}`); try { fs.writeFileSync(out + '.fail', ''); } catch {} } }
    if (ok) try { const d = zlib.inflateSync(fs.readFileSync(out)), hl = d.readUInt32LE(4), h = JSON.parse(d.subarray(8, 8 + hl).toString().replace(/\0+$/, '')); for (const t of h.tex || []) texUsed.add(t); } catch { ok = false; }
    baked.set(key, ok ? key : null); return ok ? key : null; }

  let m;
  if (P.rooms) {   // ---------- Your POH: the house rooms from the game's templates, side by side on flat house land
    const R = P.rooms.map(([[cx, cy], ox, oy]) => [ox, oy, 1792 + cx * 8, 5696 + cy * 8]);
    for (const r of need(1792, 1855, 5696, 5759)) await reg(r);
    const src = (x, y) => { for (const [ox, oy, GX, GY] of R) { const rx = x - ox, ry = y - oy; if (rx >= 0 && rx < 8 && ry >= 0 && ry < 8) return [GX + rx, GY + ry]; } return null; };
    const under = (x, y) => { const s = src(x, y); return s ? under0(...s) : 48; };
    W = { height: () => 0, under, over: (x, y) => { const s = src(x, y); return s ? over0(...s) : [0, 0, 0]; }, blend: mkBlend(under), light: () => 84 };
    m = build(0, 0, -24, 56, -6, 44);
    const T = REG.get(7257), props = [];
    for (const [oid, x, y, z, t, r] of T?.locs || []) {
      const rm = P.rooms.find(([[cx, cy]]) => x >> 3 === cx && y >> 3 === cy); if (z || !rm || oid === 29253) continue;   // 29253: the theme marker (no model)
      const d = OBJ[oid]; let w = d?.sizeX || 1, dd = d?.sizeY || 1; if (r & 1) [w, dd] = [dd, w]; if ([0, 2, 22].includes(t)) w = dd = 1;
      const tx = rm[1] + (x & 7) + w / 2 - 0.5, ty = rm[2] + (y & 7) + dd / 2 - 0.5, key = await obj(oid, t); if (!key) continue;
      props.push({ m: key, x: Math.round(tx * 128), y: 0, z: Math.round(-ty * 128), ry: -r * 1.5707963 });
    }
    m.props = props;
  } else {
    const [sx, sy] = P.stand, turn = P.turn, sg = turn === 0 ? 1 : -1;
    const box = turn === 0 ? [sx - 24, sx + 56, sy - 6, sy + 44] : [sx - 56, sx + 24, sy - 44, sy + 6];
    for (const r of need(box[0] - 8, box[1] + 8, box[2] - 8, box[3] + 8)) await reg(r);
    if (P.outdoor) for (const r of need(sx - 180, sx + 180, sy - 180, sy + 180)) await reg(r);   // the far hills
    flatH0 = rawHeight(sx, sy); W.light = mkLight(height0);
    m = build(sx, sy, ...box); m.turn = turn;
    const Gd = m.grid, hs = m._grid;
    const Hf = (cx, cy) => { const fx = cx - sx + 0.5 - Gd.x0, fy = cy - sy + 0.5 - Gd.y0, ix = Math.trunc(fx), iy = Math.trunc(fy), tx = fx - ix, ty = fy - iy;
      if (ix < 0 || iy < 0 || ix >= Gd.w - 1 || iy >= Gd.d - 1) return 0; const h = (a, c) => hs[(iy + c) * Gd.w + ix + a];
      return (h(0, 0) * (1 - tx) + h(1, 0) * tx) * (1 - ty) + (h(0, 1) * (1 - tx) + h(1, 1) * tx) * ty; };
    // a bridge's own height above the ground under it: the game's height for the floor above
    const lift = (T, x, y) => { const e = T.H[ti(1, x, y)]; return e < 0 ? 240 : (e === 1 ? 0 : e) * 8; };
    // the objects on the patch, kept clear of where he stands and the strip in front of him where pets walk
    const [clear, front] = P.clear || [2.5, 1.5], [x0, x1, y0, y1] = box, S = [];
    const regs = new Set(); for (let x = x0; x < x1; x += 8) for (let y = y0; y < y1; y += 8) regs.add(((x >> 6) << 8) | (y >> 6)); regs.add(((x1 >> 6) << 8) | (y1 >> 6));
    for (const r of regs) { const T = REG.get(r); if (!T) continue; const bx = (r >> 8) << 6, by = (r & 255) << 6;
      for (const [oid, lx, ly, z, t, rot] of T.locs) {
        if (!KEEP.has(t)) continue; const bridge = z === 1 && (T.ST[ti(1, lx, ly)] & 2); if (z !== 0 && !bridge) continue;
        const x = bx + lx, y = by + ly; if (!(x0 + 2 <= x && x < x1 - 2 && y0 + 2 <= y && y < y1 - 2)) continue;
        if (!bridge && (T.ST[ti(1, lx, ly)] & 2)) continue;   // under a bridge: the bridge's own things sit a floor up
        const d = OBJ[oid]; if (!d?.objectModels?.length) continue;
        let w = d.sizeX || 1, dd = d.sizeY || 1; if (rot & 1) [w, dd] = [dd, w]; if (t !== 10 && t !== 11) w = dd = 1;
        const cx = x + w / 2 - 0.5, cy = y + dd / 2 - 0.5, ahead = turn === 0 ? cy - sy : sy - cy, dist = Math.hypot(cx - sx, cy - sy);
        if (t === 22) { if (dist < 1.5) continue; } else if (dist < clear || ahead < front) continue;
        S.push({ id: oid, type: t, name: String(d.name || '').toLowerCase(), x: Math.round((cx - sx) * 128), z: Math.round(-(cy - sy) * 128), y: Math.round(Hf(cx, cy) + (bridge ? lift(T, lx, ly) : 0)),
          w, d: dd, tx: cx - sx, ty: cy - sy, ry: -rot * Math.PI / 2 - (t === 11 ? Math.PI / 4 : 0) });
      } }
    const sc = [], blk = new Set(), smoke = [];
    for (const s of S) { const key = await obj(s.id, s.type); if (!key) continue;
      const it = { m: key, x: s.x, y: s.y, z: s.z, ry: Math.round(s.ry * 1e4) / 1e4 };
      if (FLAME.test(s.name)) it.fl = 1; if (SWAY.test(s.name) && [10, 11, 22].includes(s.type)) it.sw = 1; sc.push(it);
      if (s.name === 'fireplace') smoke.push([s.x, s.y + 430, s.z]);   // chimney smoke (it leaves through the roof)
      if ([0, 1, 2, 3, 9].includes(s.type) || ([10, 11].includes(s.type) && !SOFT.test(s.name)))   // tiles pets can't walk through
        for (let ax = 0; ax < s.w; ax++) for (let ay = 0; ay < s.d; ay++) blk.add(`${Math.round(s.tx - (s.w - 1) / 2 + ax)},${Math.round(s.ty - (s.d - 1) / 2 + ay)}`); }
    m.scenery = sc; m.blk = [...blk].map(k => k.split(',').map(Number)); m.smoke = smoke;
    // bridge decks: the floor one level up on bridge tiles, drawn flat at the height the bridge's walls are lifted to
    const dh = (ax, ay) => { const t = tile(ax, ay); if (!t) return null; const [T, lx, ly] = t, i = ti(1, lx, ly); if (!(T.ST[i] & 2) || !T.OL[i]) return null; const l = lift(T, lx, ly); return l ? Hf(ax, ay) + l : null; };
    const cyc = (ax, ay) => { const v = [dh(ax - 1, ay - 1), dh(ax, ay - 1), dh(ax - 1, ay), dh(ax, ay)].filter(h => h != null); return v.reduce((a, b) => a + b, 0) / v.length + 6; };
    const dpos = [], dcol = [];
    for (let wx = x0; wx < x1; wx++) for (let wy = y0; wy < y1; wy++) { const t = tile(wx, wy); if (!t) continue; const [T, lx, ly] = t, i = ti(1, lx, ly);
      if (!(T.ST[i] & 2) || !T.OL[i]) continue; const d = OL.get(T.OL[i] - 1); if (!d || WATER.has(d.tex)) continue;
      if (lift(T, lx, ly) === 0) continue; if (d.rgb === 0xff00ff && d.sec <= 0) continue;
      const rgb = d.rgb && d.rgb !== 0xff00ff ? d.rgb : d.sec;
      const X0 = (wx - sx - 0.5) * 128, X1 = (wx - sx + 0.5) * 128, Z0 = -(wy - sy - 0.5) * 128, Z1 = -(wy - sy + 0.5) * 128;
      const c = [cyc(wx, wy), cyc(wx + 1, wy), cyc(wx + 1, wy + 1), cyc(wx, wy + 1)], Q = [[X0, c[0], Z0], [X1, c[1], Z0], [X1, c[2], Z1], [X0, c[3], Z1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { dpos.push(...Q[k].map(Math.round)); dcol.push((rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255); } }
    if (dpos.length) m.deck = { pos: b64(Int16Array, dpos), c: Buffer.from(dcol).toString('base64') };
    // water in view (ducks and swans swim on it, fishing spots sit on the shore)
    const wat = new Set();
    for (let dx = -8; dx < 48; dx++) for (let dy = 1; dy < 28; dy++) { const x = sx + dx * sg, y = sy + dy * sg, o = over0(x, y), d = o[0] ? OL.get(o[0] - 1) : null;
      if (d && WATER.has(d.tex) && o[1] === 0) wat.add(`${x - sx},${y - sy}`); }
    const pts = [...wat].map(k => k.split(',').map(Number)), shore = pts.filter(([a, b]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => !wat.has(`${a + p},${b + q}`)));
    const sk = new Set(shore.map(p => p.join(','))), srt = (a, b) => a[0] - b[0] || a[1] - b[1];
    m.water = pts.filter(p => !sk.has(p.join(',')) || wat.size < 30).sort(srt); m.shore = shore.sort(srt);
    // the far hills as a soft outline: for each column across the view, the highest the land rises over the next ~120 tiles
    if (P.outdoor) { const hh0 = -rawHeight(sx, sy), D = 70, xs = [], hz = [];
      for (let dx = -110; dx < 171; dx += 3) { let best = 0; for (let dy = 46; dy < 170; dy += 4) { const h = -rawHeight(sx + dx * sg, sy + dy * sg); best = Math.max(best, (h - hh0) / 128 * D / dy); }
        xs.push(dx); hz.push(Math.round(best * 100) / 100); }
      m.horizon = { d: D, x: xs, h: hz }; }
  }
  delete m._grid;
  // a campfire for places that have one by you (the game's own animated Fire)
  m.fire = await obj(26185, 10);
  // the game's textures the floor and objects use, as raw pictures
  for (const t of m.tex) texUsed.add(t.id);
  const texs = {}, TD = await cache.getAllDefs(IndexType.TEXTURES.id, 0);
  for (const id of texUsed) { try { const d = TD[id]; const s = (await cache.getDef(IndexType.SPRITES.id, d.fileIds[0]))?.sprites?.[0]; if (!s) continue;
    const buf = Buffer.alloc(s.width * s.height * 4);
    for (let i = 0; i < s.pixels.length; i++) { const p = s.pixels[i] | 0; buf[i * 4] = (p >> 16) & 255; buf[i * 4 + 1] = (p >> 8) & 255; buf[i * 4 + 2] = p & 255; buf[i * 4 + 3] = (p & 0xffffff) ? 255 : 0; }
    texs[id] = { w: s.width, h: s.height, dir: d.animationDirection | 0, speed: d.animationSpeed | 0, rgba: buf.toString('base64') }; } catch {} }
  m.texs = texs; m.id = job.place; m.ms = Date.now() - t0; m.log = log.slice(0, 40);
  const out = zlib.gzipSync(Buffer.from(JSON.stringify(m)), { level: 6 });
  fs.mkdirSync(path.dirname(job.out), { recursive: true }); fs.writeFileSync(job.out + '.tmp', out); fs.renameSync(job.out + '.tmp', job.out);
  return { ok: true, out: job.out, bytes: out.length, objects: [...baked.values()].filter(Boolean).length, ms: m.ms, log: m.log };
}
