// A new install opens in Glass; settings saved before that keep the look they had.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), Module = require('module');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fresh-')), load = Module._load;
Module._load = function (id, ...a) { return id === 'electron' ? { app: { getPath: () => dir }, safeStorage: { isEncryptionAvailable: () => false } } : load.call(this, id, ...a); };
const config = require('../src/core/config');
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('only an install without settings starts in Glass', () => {
  assert.strictEqual(config.init().ui.skin, 'glass');
  config.save({ muted: true }); assert.strictEqual(config.init().ui.skin, 'glass', 'and it stays');
  fs.writeFileSync(path.join(dir, 'settings.json'), '{"muted":true}');
  assert.strictEqual(config.init().ui.skin, undefined, 'drawn as Classic, as before');
});
