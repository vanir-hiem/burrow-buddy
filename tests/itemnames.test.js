require('./no-electron');
const test = require('node:test'), assert = require('node:assert/strict');
const character = require('../src/core/character'), names = require('../src/core/itemnames');
test('everything the buddy can unlock or find has a name without the game files', () => {
  const crops = new Set(require('../src/watchers/iron').CROP_IDS()), ids = character.ALL_IDS().filter((id) => !crops.has(id)); // the timers name the crops themselves
  assert.ok(ids.length > 600); assert.deepEqual(ids.filter((id) => !names[id]?.trim()), []); assert.equal(names[5529], 'Mind tiara');
});
