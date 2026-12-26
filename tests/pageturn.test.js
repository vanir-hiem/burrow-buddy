// A native page that comes and goes: it fades on a change of page, is simply gone under a menu, and never stays hidden or clear.
const test = require('node:test'), assert = require('node:assert'), { show } = require('../src/core/pageturn');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const view = (answers = true) => { const v = { seen: false, back: '', ran: [], setVisible(x) { v.seen = x; }, setBackgroundColor(c) { v.back = c; }, webContents: { isDestroyed: () => false, executeJavaScriptInIsolatedWorld(_w, [{ code }]) { v.ran.push(code); return answers ? Promise.resolve() : new Promise(() => {}); } } }; return v; };

test('it fades in and gets its own colour back', async () => {
  const v = view(); show(v, true, { turning: true, back: '#101010' }); assert.equal(v.seen, false); await wait(20);
  assert.equal(v.seen, true); assert.equal(v.back, '#00000000'); assert.match(v.ran.at(-1), /opacity:0\},\{opacity:1/); await wait(400); assert.equal(v.back, '#101010');
});
test('a page that does not answer shows all the same', async () => { const v = view(false); show(v, true, { turning: true }); await wait(160); assert.equal(v.seen, true); });
test('it is gone after the fade, and back at once under a menu, with nothing left of the fade', async () => {
  const v = view(); show(v, true); show(v, false, { turning: true }); assert.equal(v.seen, true); await wait(230); assert.equal(v.seen, false);
  show(v, true); assert.equal(v.seen, true); assert.doesNotMatch(v.ran.at(-1), /animate/); show(v, false); assert.equal(v.seen, false);
});
test('the last word counts when you change your mind halfway', async () => {
  const v = view(); show(v, true); show(v, false, { turning: true }); show(v, true, { turning: true }); await wait(260); assert.equal(v.seen, true);
  show(v, false, { turning: true }); show(v, true, { turning: true }); show(v, false, { turning: true }); await wait(260); assert.equal(v.seen, false);
});
