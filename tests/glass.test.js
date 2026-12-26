// The window Glass is in. burrow-ui's own tests cover the gradients.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const src = (f) => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8');

test('no window is made see-through with acrylic: maximized, its title bar comes out white and cut off', () => {
  assert.doesNotMatch(src('main.js'), /backgroundMaterial/i);
});
