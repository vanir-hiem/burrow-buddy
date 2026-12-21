const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
require('burrow-ui/burrow-ui.js');
require('../src/panel/skins');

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
  for (const dir of ['panel', 'phone']) for (const f of fs.readdirSync(path.join(__dirname, '../src', dir)).filter(x => /\.(css|js|html)$/.test(x))) {
    const text = fs.readFileSync(path.join(__dirname, '../src', dir, f), 'utf8');
    for (const [, v] of text.matchAll(/var\((--bu-[a-z-]+)/g)) assert.ok(has.has(v), `${dir}/${f}: ${v}`);
    assert.ok(!/var\(--(bg|side|card|card2|line|line2|ink|muted|dim|accent|ok|warn|bad|sel|r)[),]/.test(text), `${dir}/${f} still uses an old colour name`);
  }
});
