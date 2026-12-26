// The desktop buddy's mouse: he is told where the cursor is by a look at it now and then, never by Electron's forwarding.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { follow } = require('../src/core/buddymouse');

function setup() {
  const said = [], ignored = [], win = { shown: true, isDestroyed: () => false, isVisible: () => win.shown, getBounds: () => ({ x: 100, y: 50, width: 440, height: 320 }), setIgnoreMouseEvents: (...a) => ignored.push(a), webContents: { send: (...a) => said.push(a) } };
  const at = { x: 0, y: 0 }, m = follow(win, { getCursorScreenPoint: () => ({ ...at }) });
  return { said, ignored, win, m, move: (x, y) => { at.x = x; at.y = y; m.look(); }, take: () => said.splice(0) };
}
test('he hears where the cursor is only while it moves over his window, and once when it leaves', (t) => {
  const s = setup(); t.after(s.m.stop);
  s.move(10, 10); assert.deepEqual(s.take(), []);
  s.move(100, 50); assert.deepEqual(s.take(), [['buddy:at', { x: 0, y: 0 }]]);
  s.move(100, 50); assert.deepEqual(s.take(), [], 'it did not move');
  s.move(539, 369); assert.deepEqual(s.take(), [['buddy:at', { x: 439, y: 319 }]]);
  s.move(540, 369); assert.deepEqual(s.take(), [['buddy:unhot']]);
  s.move(900, 900); assert.deepEqual(s.take(), []);
});
test('clicks go to him while he takes the mouse, and back to the desktop when the cursor leaves', (t) => {
  const s = setup(); t.after(s.m.stop); assert.deepEqual(s.ignored, [[true]]);
  s.move(200, 200); s.m.ignore(false); s.take(); assert.deepEqual(s.ignored.pop(), [false]);
  s.move(210, 200); assert.deepEqual(s.take(), [], 'Windows tells him itself');
  s.move(0, 0); assert.deepEqual(s.ignored.pop(), [true]); assert.deepEqual(s.take(), [['buddy:unhot']]);
});
test('hidden with the cursor on him, he lets go of the mouse', (t) => {
  const s = setup(); t.after(s.m.stop); s.move(200, 200); s.m.ignore(false); s.take(); s.win.shown = false; s.m.look();
  assert.deepEqual(s.ignored.pop(), [true]); assert.deepEqual(s.take(), [['buddy:unhot']]);
});
test('nothing in the app asks Electron to forward the mouse: that hooks every mouse move of the PC', () => {
  const src = path.join(__dirname, '../src');
  for (const f of fs.readdirSync(src, { recursive: true }).filter((f) => f.endsWith('.js'))) assert.doesNotMatch(fs.readFileSync(path.join(src, f), 'utf8'), /setIgnoreMouseEvents\([^)]*forward/, f);
});
