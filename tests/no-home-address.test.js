// This repository is public: no home-network address may sit in the source. 127.0.0.1 is fine.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const HOME = /\b(?:192\.168|10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/;
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(path.join(dir, e.name)) : /\.(js|html|css|json|md)$/.test(e.name) ? [path.join(dir, e.name)] : []);

test('no home-network address in the source', () => {
  // Names the file and line only, so a failing run does not print the address into a public log.
  const hits = files(path.join(root, 'src')).flatMap(f => fs.readFileSync(f, 'utf8').split('\n').flatMap((line, i) => HOME.test(line) ? [`${path.relative(root, f).replace(/\\/g, '/')}:${i + 1}`] : []));
  assert.deepStrictEqual(hits, []);
});
