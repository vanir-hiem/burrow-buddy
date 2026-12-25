// The Space while the pictures of the game are still on their way, in a cut-off copy of the app: node tools/today-check/space.js [look]. check.js runs it too.
const assert = require('node:assert/strict'), { start, wait } = require('../ui-check/start');
async function space(check, skin) {
  const a = await start({ skin }); try {
    const p = await a.panel(), js = p.js, on = "document.querySelector('#td-ig .sp-pv.on')?.textContent||''", tex = { w: 1, h: 1, dir: 0, speed: 0, rgba: Buffer.from([40, 90, 30, 255]).toString('base64') };
    await p.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    const again = async (art, ms) => { await a.answer('spaceArt', art, ms); await js('location.reload();1').catch(() => {}); await wait(300); await p.until("document.readyState==='complete'&&!!window.Spaces?.cards.get('today-ig')"); };
    // how light the lower part of the floor is, 0 to 255
    const floor = () => js("(async()=>{const i=new Image();i.src=Spaces.cards.get('today-ig').sp.snap(200,80);await i.decode();const c=document.createElement('canvas');c.width=200;c.height=80;const g=c.getContext('2d');g.drawImage(i,0,0);const d=g.getImageData(120,70,60,8).data;let s=0;for(let k=0;k<d.length;k+=4)s+=d[k]+d[k+1]+d[k+2];return Math.round(s/(d.length/4)/3)})()");
    await a.answer('spacePlace', null); // no game files are read here
    await check('Space: while the game files are read the floor is never cream, and it says what is being built', async () => {
      await again({ textures: { 129: tex }, title: null }, 2500); assert.match(await js(on), /^Building .+ from your game files…$/); const light = await floor(); assert.ok(light < 170, `the floor is ${light} light`); await p.until(`!(${on})`); assert.ok(await floor() < 170);
    });
    await check('Space: the words go away on a floor of one picture too, and when the pictures or the place never come', async () => {
      const v = await js("api.invoke('spaces')"), flat = { ...v, picks: { ...v.picks, ig: { ...v.picks?.ig, on: true, floor: v.catalogue.find((f) => f.kind === 'floor' && f.tex && !f.place)?.id || 'grass', decor: [] } } };
      for (const [view, art] of [[flat, { textures: { 129: tex }, title: null }], [flat, null], [v, null]]) { await a.answer('spaces', view); await again(art, 1200); assert.match(await js(on), /^Building /); await p.until(`!(${on})`); assert.ok(await floor() < 170); }
      // another floor is taken while a place is still being built
      await a.answer('spaces', v); await a.answer('spacePlace', { error: 'no' }, 1500); await again({ textures: {}, title: null }, 0); await p.until(on); await js(`Spaces.view().picks.ig=${JSON.stringify(flat.picks.ig)};Spaces.repaint('ig');1`); await p.until(`!(${on})`); await wait(1700); assert.equal(await js(on), '');
    });
  } finally { await a.clean(); }
}
module.exports = { space };
if (require.main === module) (async () => { let bad = 0; await space(async (name, fn) => { try { await fn(); console.log(`ok    ${name}`); } catch (e) { bad++; console.log(`FAIL  ${name}\n      ${(e.stack || e.message).split('\n').slice(0, 8).join('\n      ')}`); } }, process.argv[2] || 'burrow'); process.exit(bad ? 1 : 0); })();
