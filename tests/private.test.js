// This repo is public: nothing of a real person or a real home in it. Names that must not be here are not written down here either: BURROW_PRIVATE_NAMES
// can point at a list outside the repo, one name on a line, and without it that part is left out.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), TEXT = /\.(js|html|css|json|svg|txt|md|yml|nsi|bat)$/, inside = (d) => fs.readdirSync(path.join(root, d), { recursive: true }).map((f) => path.join(d, f));
const files = [...fs.readdirSync(root), ...['src', 'tools', 'tests', 'docs', 'installer', '.github'].flatMap(inside)].filter((f) => TEXT.test(f) && fs.statSync(path.join(root, f)).isFile()).map((f) => [f, fs.readFileSync(path.join(root, f), 'utf8')]);
const found = (re, ok = () => false, all = files) => all.flatMap(([f, t]) => [...t.matchAll(re)].filter((m) => !ok(m[0])).map((m) => `${f}, line ${t.slice(0, m.index).split('\n').length}`)); // where, and not what: a failing run is read in public

test('no address of a home, a person or a server in the source, the tools, the tests and the documents', () => {
  for (const d of ['src', 'tools', 'tests', 'docs', 'README.md', 'CHANGELOG.md', 'package.json']) assert.ok(files.some(([f]) => f.startsWith(d)), d);
  assert.deepEqual(found(/(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?![\d.])/g, (x) => x === '127.0.0.1' || x === '0.0.0.0'), [], 'IPv4');
  assert.deepEqual(found(/(?<!\bexample)\.duckdns\.org/gi), [], 'DuckDNS');
  assert.deepEqual(found(/(?<=[\w.+-])(?<!\/\/git)@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi), [], 'email');
  assert.deepEqual(found(/api\/webhooks\/\d{5,}/g), [], 'webhook');
});

const list = process.env.BURROW_PRIVATE_NAMES;
test('no name that is not for the public', { skip: !list && 'BURROW_PRIVATE_NAMES is not set' }, () => {
  const names = fs.readFileSync(list, 'utf8').split(/\r?\n/).map((x) => x.trim()).filter(Boolean); assert.ok(names.length);
  names.forEach((n, i) => assert.deepEqual(found(new RegExp(`(?<![a-z])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z])`, 'gi'), undefined, files.filter(([f]) => f !== 'CHANGELOG.md')), [], `name ${i + 1} of the list`)); // the change log says what was published at the time
});
