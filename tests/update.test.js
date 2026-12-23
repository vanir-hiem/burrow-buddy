'use strict';
// Old installers are deleted from the updates folder; anything else in there is left alone.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('module');
const real = Module._load;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'buddy-upd-'));
Module._load = (name, ...a) => (name === 'electron' ? { app: { getPath: () => dir, getVersion: () => '1.0.0', on() {} }, safeStorage: {} } : real(name, ...a));
const { _tidy } = require('../src/core/update');

test('update: tidy removes downloaded installers and nothing else', () => {
  for (const f of ['Bidoof-Buddy-Setup-0.8.2.exe', 'Burrow-Buddy-Clan-Setup-0.30.0.exe', 'Bidoof-Buddy-Setup-0.9.0.exe.bad', 'notes.txt', 'Other-Setup-1.0.exe']) fs.writeFileSync(path.join(dir, f), '');
  _tidy(dir);
  assert.deepEqual(fs.readdirSync(dir).filter(f => /exe|txt/.test(f)).sort(), ['Other-Setup-1.0.exe', 'notes.txt']);
  _tidy(path.join(dir, 'missing')); // no folder yet is fine
});
