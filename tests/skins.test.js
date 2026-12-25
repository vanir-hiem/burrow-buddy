const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
require('burrow-ui/burrow-ui.js');
require('../src/panel/skins');
const check = require('burrow-ui/check.js');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ui = fs.readFileSync(require.resolve('burrow-ui/burrow-ui.css'), 'utf8');

test('every skin has colours', () => {
  const css = fs.readFileSync(path.join(__dirname, '../src/skin-osrs.css'), 'utf8');
  for (const id of Object.keys(globalThis.BBSkin.SKINS)) assert.ok(Object.hasOwn(globalThis.BurrowUI.SKINS, id) || css.includes(`[data-bu-skin=${id}]`), id);
});
test('the panel finds every file it links', () => {
  const dir = path.join(__dirname, '../src/panel');
  for (const [, f] of fs.readFileSync(path.join(dir, 'panel.html'), 'utf8').matchAll(/<(?:link|script)[^>]*(?:href|src)="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(dir, f)), f);
});
test('the panel and the phone only use colours that burrow-ui has', () => {
  const has = new Set(fs.readFileSync(require.resolve('burrow-ui/burrow-ui.css'), 'utf8').match(/--bu-[a-z-]+(?=:)/g));
  for (const dir of ['panel', 'phone', 'renderer']) for (const f of fs.readdirSync(path.join(__dirname, '../src', dir)).filter(x => /\.(css|js|html)$/.test(x))) {
    const text = fs.readFileSync(path.join(__dirname, '../src', dir, f), 'utf8');
    for (const [, v] of text.matchAll(/var\((--bu-[a-z-]+)/g)) assert.ok(has.has(v), `${dir}/${f}: ${v}`);
    assert.ok(!/var\(--(bg|side|card|card2|line|line2|ink|muted|dim|accent|ok|warn|bad|sel|r)[),]/.test(text), `${dir}/${f} still uses an old colour name`);
  }
});

test('nothing brings the old look back', () => {
  const texts = {};
  for (const dir of ['panel', 'phone', 'renderer']) for (const f of fs.readdirSync(path.join(__dirname, '../src', dir))) if (/\.(css|js|html)$/.test(f)) texts[`${dir}/${f}`] = read(`src/${dir}/${f}`);
  assert.deepStrictEqual(check.files(texts, ui), []);
});
test('Glass is one sheet: only the window itself is frosted', () => {
  for (const dir of ['panel', 'phone', 'renderer']) for (const f of fs.readdirSync(path.join(__dirname, '../src', dir))) if (/\.(css|js|html)$/.test(f)) assert.doesNotMatch(read(`src/${dir}/${f}`), /backdrop-filter/i, `${dir}/${f}`);
});
test('Burrow and Daylight come first in the picker', () => {
  const { SKINS } = globalThis.BBSkin; assert.deepStrictEqual(Object.keys(SKINS).slice(0, 3), ['burrow', 'daylight', 'classic']); assert.doesNotMatch(SKINS.classic.note || '', /now/);
});

// the same numbers burrow-ui holds its own looks to
const rgba = (c) => { const m = /^rgba\((.+)\)$/.exec(c); return m ? m[1].split(',').map(Number) : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).concat(1); };
const over = (top, under) => { const [r, g, b, a] = rgba(top); return [r, g, b].map((v, i) => v * a + under[i] * (1 - a)); };
const lum = (c) => { const [r, g, b] = c.map((v) => ((v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
test('Old School: words are readable (4.5:1) and marks visible (3:1)', () => {
  const pairs = (b) => Object.fromEntries([...b.matchAll(/--bu-([\w-]+):([^;}]+)/g)].map((m) => [m[1], m[2]])), block = (css, sel) => css.slice(css.indexOf(sel + '{'), css.indexOf('}', css.indexOf(sel + '{')));
  const own = pairs(block(read('src/skin-osrs.css'), ':root[data-bu-skin=osrs]')), all = { ...pairs(block(ui.replace(/\/\*[\s\S]*?\*\//g, ''), ':root')), ...own }, bad = [];
  for (const k of ['here', 'faint', 'hover']) assert.ok(own[k], k);
  const v = (k) => (/^var\(.*--bu-(here-own)\)+$/.test(all[k]) ? all['here-own'] : all[k]).replace(/^light-dark\([^,]+,(.+)\)$/, '$1'), say = (what, ink, bg, least = 4.5) => { const r = ratio(over(ink, bg), bg); if (r < least) bad.push(`${what} ${r.toFixed(2)}`); };
  for (const where of ['page', 'side', 'float', 'card', 'well']) {
    const bg = over(v(where), [0, 0, 0]), on = (k) => over(v(k), bg);
    for (const w of ['ink', 'muted', 'faint']) { say(`${w} on ${where}`, v(w), bg); for (const k of ['well', ...(w === 'faint' ? where === 'well' ? [] : ['hover'] : ['hover', 'sel'])]) say(`${w} on ${k} on ${where}`, v(w), on(k)); }
    say(`main button on ${where}`, v('on'), on('main')); say(`button edge on ${where}`, v('edge'), bg, 2);
    const a = rgba(v('accent')), ink = rgba(v('ink')), count = `rgba(${[0, 1, 2].map((i) => a[i] * .7 + ink[i] * .3)},1)`;
    for (const [state, g] of [['', bg], ['hovered ', on('hover')], ['chosen ', on('sel')]]) {
      say(`a count on ${state}${where}`, count, g); say(`breathing mark on ${state}${where}`, `rgba(${a.slice(0, 3)},${v('breath')})`, g, 3);
      for (const m of ['here', 'ok', 'warn', 'bad', 'faint', 'accent']) say(`${m} mark on ${state}${where}`, v(m), g, 3);
    }
  }
  assert.deepStrictEqual([...new Set(bad)], []);
});
