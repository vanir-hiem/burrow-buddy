// 0.12.0: draws an OSRS item picture (36 x 32, black outline, like the inventory) from the item's own model,
// turned the way the game shows it. The shapes come from the game files RuneLite keeps (see src/core/character.js).
(function () {
  const memo = new Map();
  function draw(g, id) {
    if (!g || !g.P || !g.F) return '';
    if (id != null && memo.has(id)) return memo.get(id);
    const { P, F } = g, W = 108, H = 96, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x2 = c.getContext('2d');
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
    for (const [x, y] of P) { mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mny = Math.min(mny, y); mxy = Math.max(mxy, y); }
    const s = Math.min((W - 12) / (mxx - mnx || 1), (H - 12) / (mxy - mny || 1)), ox = W / 2 - (mnx + mxx) / 2 * s, oy = H / 2 - (mny + mxy) / 2 * s;
    const L = [-0.4, -0.6, -0.7], ll = Math.hypot(...L);
    const fs = F.map(f => {
      const a = P[f[0]], b = P[f[1]], cc = P[f[2]], z = (a[2] + b[2] + cc[2]) / 3;
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [cc[0] - a[0], cc[1] - a[1], cc[2] - a[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(q => q / l);
      const k = 0.55 + 0.55 * Math.abs((n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / ll);
      return { a, b, cc, z, col: `rgb(${Math.min(255, f[3] * k) | 0},${Math.min(255, f[4] * k) | 0},${Math.min(255, f[5] * k) | 0})` };
    }).sort((p, q) => q.z - p.z); // farther first
    x2.lineWidth = 0.6;
    for (const f of fs) { x2.fillStyle = x2.strokeStyle = f.col; x2.beginPath(); x2.moveTo(ox + f.a[0] * s, oy + f.a[1] * s); x2.lineTo(ox + f.b[0] * s, oy + f.b[1] * s); x2.lineTo(ox + f.cc[0] * s, oy + f.cc[1] * s); x2.closePath(); x2.fill(); x2.stroke(); }
    const sm = document.createElement('canvas'); sm.width = 36; sm.height = 32; const h = sm.getContext('2d'); h.imageSmoothingEnabled = true; h.drawImage(c, 0, 0, 36, 32);
    const im = h.getImageData(0, 0, 36, 32), px = im.data; for (let i = 3; i < px.length; i += 4) px[i] = px[i] > 110 ? 255 : 0;
    const sh = new Uint8ClampedArray(px);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 36; x++) { const i = (y * 36 + x) * 4; if (px[i + 3]) continue;
      if ([[x - 1, y], [x, y - 1]].some(([X, Y]) => X >= 0 && Y >= 0 && sh[(Y * 36 + X) * 4 + 3])) { px[i] = px[i + 1] = px[i + 2] = 0; px[i + 3] = 255; } }
    h.putImageData(im, 0, 0); const url = sm.toDataURL();
    if (id != null) memo.set(id, url); return url;
  }
  window.ItemIcon = { draw };
})();
