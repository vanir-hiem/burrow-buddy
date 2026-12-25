'use strict';
// The phone page marks its own requests with a header; the PC refuses any without it. Both must use the same, allowed name.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8');

test('the phone page sends the header the PC checks for', () => {
  const sent = /'Content-Type': 'application\/json', '([^']+)': '1'/.exec(read('phone/phone.js'))[1], wanted = /req\.headers\['([^']+)'\] !== '1'/.exec(read('core/phone.js'))[1];
  new Headers({ [sent]: '1' }); // throws on a name a browser won't send
  assert.equal(sent.toLowerCase(), wanted);
});

// the phone app's own routes on a free port of this PC, with nobody paired
const http = require('node:http'), phone = require('../src/core/phone');
let server, at;
test.before(async () => {
  let on = false; // off while init runs, so it does not take its real port
  await phone.init({ config: { get: () => ({ phone: { enabled: on } }), secret: () => '' }, store: { get: (k, d) => d, set() {} }, notify: { say() {}, ntfy() {} }, phoneDir: path.join(__dirname, '../src/phone'), assetsDir: path.join(__dirname, '../src/assets'), view: () => { throw new Error('someone who is not paired asked for the state'); } });
  on = true; server = http.createServer(phone._test.handle); await new Promise((r) => server.listen(0, '127.0.0.1', r)); at = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => { server.closeAllConnections(); server.close(); });
const shell = () => JSON.parse(/SHELL = (\[[^\]]*\])/.exec(read('phone/sw.js'))[1].replace(/'/g, '"'));

test('every file the worker keeps is there, and so is every file the page and its styles ask for', async () => {
  const css = fs.readFileSync(require.resolve('burrow-ui/burrow-ui.css'), 'utf8'), page = [...read('phone/index.html').matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]), fonts = [...css.matchAll(/url\((fonts\/[^)]+)\)/g)].map((m) => '/' + m[1]);
  for (const f of new Set([...shell(), ...page, ...fonts])) { const r = await fetch(at + f); assert.equal(r.status, 200, f); assert.ok((await r.arrayBuffer()).byteLength > 100, f); }
  for (const f of page.filter((x) => /\.(css|js)$/.test(x))) assert.ok(shell().includes(f), `${f} is kept for when the PC is off`);
  for (const f of fonts.filter((x) => !/italic/.test(x))) assert.ok(shell().includes(f), `${f} is kept too: the phone page has no slanted words`);
});

test('without pairing there is the page and its files, and nothing else', async () => {
  for (const f of ['/api/state', '/config.json', '/core/phone.js', '/panel/panel.js', '/panel.html', '/burrow-ui.js', '/package.json', '/fonts/', '/fonts/LICENSE-literata.txt', '/fonts/..%2fburrow-ui.js', '/fonts/../../package.json', '/assets/fonts/..%2f..%2f..%2fpackage.json', '/assets/%2e%2e/main.js', '/assets/nope/x.png', '/phone.css.bak', '/sw.js/x']) { const r = await fetch(at + f); assert.ok([401, 404].includes(r.status), `${f}: ${r.status}`); }
  assert.deepEqual(await (await fetch(at + '/api/me')).json(), { paired: false });
  const post = await fetch(at + '/api/do', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Burrow': '1' }, body: '{"op":"restart","id":"x"}' }); assert.ok([401, 403].includes(post.status));
});
