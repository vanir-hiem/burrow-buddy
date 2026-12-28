'use strict';
// What the dock keeps, and what may lie over a page as an icon's name.
const test = require('node:test'), assert = require('node:assert/strict'), Module = require('node:module'), load = Module._load, fs = require('node:fs'), path = require('node:path');
Module._load = function (id, ...a) { return id === 'electron' ? {} : load.call(this, id, ...a); }; // these rules need no Electron
const { dockSettings } = require('../src/panel/dock'), { clean } = require('../src/core/docktip');
const file = (f) => fs.readFileSync(path.join(__dirname, '../src/panel', f), 'utf8');

test('the sidebar is what you start with, and a dock starts solid on the left', () => {
  const usual = { on: false, edge: 'left', hide: false, bare: false, pop: 60, size: 46 };
  for (const v of [undefined, null, 'x', {}, { on: 1, edge: 'middle', pop: 'a', size: NaN }]) assert.deepEqual(dockSettings(v), usual);
  assert.deepEqual(dockSettings({ on: true, edge: 'top', hide: true, bare: true, pop: 900, size: 3 }), { on: true, edge: 'top', hide: true, bare: true, pop: 120, size: 28 });
  assert.equal(dockSettings({ pop: 0 }).pop, 0);
});
test('every tab has an icon of its own, and the file is there', () => {
  const js = file('dock.js'), html = file('panel.html'), look = js.slice(js.indexOf('const LOOK'), js.indexOf('const FOLDER')), icons = [...look.matchAll(/\[\d, '([\w-]+)'\]/g)].map((m) => m[1]);
  assert.equal(new Set(icons).size, icons.length); for (const i of icons) assert.ok(fs.existsSync(path.join(__dirname, '../src/assets/feather', i + '.svg')), i);
  const nav = /<nav aria-label="Main"[^]*?<\/nav>/.exec(html)[0]; for (const [, id] of nav.matchAll(/<button (?!class="end")data-tab="(\w+)"/g)) assert.match(look, new RegExp(`\\b${id}: \\[`), id);
});
test('a name over a page has a sane place, or there is none', () => {
  for (const bad of [null, {}, { x: 1, y: 2, width: 0, height: 5 }, { x: NaN, y: 1, width: 9, height: 9 }]) assert.equal(clean(bad), null);
  const v = clean({ x: 80.6, y: 10.2, width: 9999, height: 30.5, name: 'Writer', look: { color: 'red', evil: 'x' } });
  assert.deepEqual(v.box, { x: 80, y: 10, width: 601, height: 32 }); assert.equal(v.words.look.evil, undefined);
});
