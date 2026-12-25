// A new install opens in Burrow with the magnetic pull off; an install that is already there keeps everything it had.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), Module = require('module');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fresh-')), load = Module._load; let dir = root, n = 0;
Module._load = function (id, ...a) { return id === 'electron' ? { app: { getPath: () => dir }, safeStorage: { isEncryptionAvailable: () => false } } : load.call(this, id, ...a); };
const config = require('../src/core/config'), { movement, pick } = require('../src/core/look');
test.after(() => fs.rmSync(root, { recursive: true, force: true }));
const install = (files = {}) => { dir = path.join(root, String(n++)); fs.mkdirSync(dir); for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); } };
const opens = () => { const { skin } = config.init().ui; return [skin, movement().magnetic]; };

test('a new install opens in Burrow with the pull off, and stays so', () => {
  install(); assert.deepStrictEqual(opens(), ['burrow', false]); assert.strictEqual(config.get().ui.magnetic, false);
  assert.deepStrictEqual(opens(), ['burrow', false], 'the second start, with nothing changed');
  config.save({ muted: true }); assert.deepStrictEqual(opens(), ['burrow', false], 'and after a change');
});
test('saved settings come back as they were, with the pull on', () => {
  install({ 'settings.json': '{}' }); assert.deepStrictEqual(opens(), [undefined, true], 'drawn as Classic, as before');
  install({ 'settings.json': '{"ui":{"skin":"glass"}}' }); assert.deepStrictEqual(opens(), ['glass', true]);
  install({ 'settings.json': '{"ui":{"skin":"dusk","magnetic":false,"waveColor":"#ff4fd8"}}' }); assert.deepStrictEqual(opens(), ['dusk', false]); assert.strictEqual(movement().colour, '#ff4fd8');
  install({ 'settings.json': '' }); assert.deepStrictEqual(opens(), [undefined, true], 'a file cut short is not a new install');
});
test('everything someone saved in 0.33 is still there', () => {
  const had = { mode: 'owner', muted: true, ui: { skin: 'glass', glassClear: true, bubbleSkin: true, textSize: 'big', wave: true, ripple: false, magnetic: true, waveColor: '#7dff6a', sidebar: { items: ['iron', { f: 'Game', open: false, kids: ['clan', 'buddy'] }, 'home'], off: ['browser'], asked: true } },
    mascot: { size: 'L' }, iron: { goals: [{ id: 'g1' }] }, clan: { birthdays: [{ name: 'Someone', date: '03-04' }] }, links: { wiki: 'browser' } };
  install({ 'settings.json': JSON.stringify(had) }); const now = config.init();
  const keeps = (a, b, at) => { for (const [k, v] of Object.entries(a)) if (v && typeof v === 'object' && !Array.isArray(v)) keeps(v, b[k], `${at}.${k}`); else assert.deepStrictEqual(b[k], v, `${at}.${k}`); };
  keeps(had, now, 'settings'); assert.deepStrictEqual(movement(), { magnetic: true, colour: '#7dff6a' });
  config.save({ ui: { skin: 'daylight' } }); const { skin, ...rest } = config.init().ui, { skin: _, ...was } = had.ui; assert.strictEqual(skin, 'daylight'); keeps(was, rest, 'ui');
});
test('an install that never saved a setting keeps Glass and the pull, on its second start too', () => {
  for (const f of ['state.json', 'state.json.bak', 'events.jsonl', 'secrets.bin', 'backups/settings-x.json']) {
    install({ [f]: '{}' }); assert.deepStrictEqual(opens(), ['glass', true], f); assert.deepStrictEqual(opens(), ['glass', true], f + ', again');
  }
});
test("the old default colour and black mean the look's own, and only a colour that is offered is saved", () => {
  for (const c of ['#3ef0ff', '#000000', undefined, 'red']) { install({ 'settings.json': JSON.stringify({ ui: { waveColor: c } }) }); config.init(); assert.strictEqual(movement().colour, '', String(c)); }
  assert.deepStrictEqual(pick({ colour: '#c78bff', magnetic: false }), { waveColor: '#c78bff', magnetic: false }); assert.deepStrictEqual(pick({ colour: '' }), { waveColor: '' });
  assert.deepStrictEqual(pick({ colour: 'url(x)', magnetic: 'yes', skin: 'x' }), {});
});
