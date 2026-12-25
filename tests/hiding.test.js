// A class that hides words from the eye does nothing without a rule, and then the words are on the page for all to see.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const src = path.join(__dirname, '..', 'src'), files = fs.readdirSync(src, { recursive: true }).filter((f) => /\.(js|html|css)$/.test(f) && !/vendor/.test(f)).map((f) => [f, fs.readFileSync(path.join(src, f), 'utf8')]);
const css = files.filter(([f]) => f.endsWith('.css')).map(([, t]) => t).join('\n') + fs.readFileSync(require.resolve('burrow-ui/burrow-ui.css'), 'utf8') + files.filter(([f]) => f.endsWith('.html')).flatMap(([, t]) => t.match(/<style[^]*?<\/style>/g) || []).join('\n');

test('every class that hides something has a rule', () => {
  const used = new Set(files.filter(([f]) => !f.endsWith('.css')).flatMap(([, t]) => [...t.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].match(/[\w-]+/g) || [])).filter((c) => /(^|-)(hush|hide|hidden|sr|vh|sr-only)$/.test(c)));
  assert.ok(used.has('hush') && used.has('hidden')); assert.deepEqual([...used].filter((c) => !new RegExp(`\\.${c}(?![\\w-])`).test(css)), []);
});
