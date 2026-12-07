// Used by smoke-test.sh: waits for the app's windows, screenshots the panel and the desktop buddy, and lists
// console errors and uncaught page errors. Exit code 1 when any page error was seen.
const { chromium } = require('playwright');
const PORT = process.env.PORT || 9222, OUT = process.env.OUT || '/tmp/bb-smoke';
(async () => {
  const b = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`); const errs = [];
  const name = (u) => u.split('/').slice(-2).join('/').split('?')[0];
  for (const c of b.contexts()) for (const p of c.pages()) {
    p.on('console', m => { if (m.type() === 'error') errs.push(`${name(p.url())}: ${m.text()}`); });
    p.on('pageerror', e => errs.push(`${name(p.url())} PAGEERROR: ${e.message}`));
  }
  await new Promise(r => setTimeout(r, 8000));
  for (const c of b.contexts()) for (const p of c.pages()) {
    const u = p.url(); console.log('window:', name(u));
    if (/panel\.html/.test(u) && !/popover/.test(u)) await p.screenshot({ path: `${OUT}/panel.png` });
    if (/renderer\/index\.html/.test(u)) await p.screenshot({ path: `${OUT}/buddy.png` });
  }
  console.log(`page errors: ${errs.length}`); for (const e of errs.slice(0, 30)) console.log('  ' + e.slice(0, 300));
  await b.close().catch(() => {});
  process.exit(errs.some(e => e.includes('PAGEERROR')) ? 1 : 0);
})().catch(e => { console.error('Could not reach the app over CDP:', e.message); process.exit(2); });
