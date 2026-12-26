// What lies behind Glass, and the window it is in.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const src = (f) => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8'), css = src('panel/glass.css');
require('../src/panel/skins.js');
const lum = (c) => c.map((v) => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
const rgb = (h) => h.match(/\w\w/g).map((x) => parseInt(x, 16));

test('every gradient offered is drawn, and quiet text reads on its brightest colour under the lightest tint', () => {
  const muted = lum(rgb(/data-bu-skin=glass\]\{[^}]*--bu-muted:#(\w{6})/.exec(fs.readFileSync(require.resolve('burrow-ui/burrow-ui.css'), 'utf8'))[1]));
  const tint = Math.min(...[...css.matchAll(/linear-gradient\(rgba\(14,12,22,([\d.]+)\)/g)].map((m) => +m[1])); assert.ok(tint < 1);
  for (const id of Object.keys(globalThis.BBSkin.BACKS)) {
    const line = css.split('\n').find((l) => l.startsWith(`[data-glass=${id}]`)); assert.ok(line, id);
    for (const [, h] of line.matchAll(/#(\w{6})/g)) { const c = rgb(h).map((v, i) => v * (1 - tint) + [14, 12, 22][i] * tint), r = (muted + .05) / (lum(c) + .05); assert.ok(r >= 4.5, `${id} #${h}: ${r.toFixed(2)}`); }
  }
});
test('no window is made see-through with acrylic: maximized, its title bar comes out white and cut off', () => {
  assert.doesNotMatch(src('main.js'), /backgroundMaterial/i);
});
