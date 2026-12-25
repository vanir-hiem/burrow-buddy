// The side bar: words, its order and its name.
const test = require('node:test'), assert = require('node:assert/strict');

test('the side bar is words only, with Settings last and the count, Check now and hide in its foot', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/panel/panel.html'), 'utf8'), bar = /<aside class="bu-bar">[^]*?<\/aside>/.exec(html)[0];
  const nav = /<nav [^>]*data-bu-nav="y"[^]*?<\/nav>/.exec(bar)[0], foot = bar.slice(bar.indexOf('sidefoot'));
  assert.doesNotMatch(nav, /<svg|<img/);
  assert.equal([...nav.matchAll(/data-tab="(\w+)"/g)].at(-1)[1], 'settings');
  for (const part of ['id="foot"', 'data-checknow', 'id="nav-min"']) assert.ok(foot.includes(part), part);
  assert.match(bar.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), /^ ?Burrow Buddy\b/, 'Burrow over Buddy');
});
