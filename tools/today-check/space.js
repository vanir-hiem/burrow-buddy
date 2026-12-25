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
    await check('Space: he stands as tall whichever comes last: the picture, the place or himself', async () => {
      const tall = await js(`(async()=>{
        const head=new TextEncoder().encode(JSON.stringify({T:2,V:4,nFrames:1,anims:{},bounds:{minX:-30,maxX:30,minY:0,maxY:200,minZ:0,maxZ:0}})),hl=Math.ceil(head.length/4)*4,him=new ArrayBuffer(8+hl+24+8+24),u=new Uint8Array(him); u.set([66,66,77,49]); new DataView(him).setUint32(4,hl,true); u.set(head,8);
        new Uint32Array(him,8+hl,6).set([0,1,2,0,2,3]); u.fill(255,32+hl,40+hl); new Int16Array(him,40+hl,12).set([-30,0,0,30,0,0,30,200,0,-30,200,0]);
        const b64=(n)=>btoa(String.fromCharCode(...new Uint8Array(n))),place={col:{pos:'',c:''},tex:[],grid:{x0:0,y0:0,w:2,d:2,h:b64(8)}},frame=()=>new Promise((r)=>setTimeout(r,150)),out={};
        for(const order of [['picture','place','him'],['picture','him','place'],['place','him','picture'],['him','picture','place'],['him','place','picture'],['place','picture','him']]){
          const box=document.createElement('div');box.style.cssText='position:absolute;left:0;top:0;width:1100px;height:181px;z-index:9';document.body.append(box);const sp=Space3D.create(box,{pitch:4,height:.6,calm:()=>true,keep:true});let map=false;
          const size=()=>sp.set({height:map?.46:.66,cx:130}),steps={picture:()=>sp.setFloor(null),place:()=>{sp.setMap(place);map=true;size();sp.set({pitchDeg:14})},him:()=>{sp.add(him,{main:true,sx:130/1100,sy:.88,shadow:0});size()}}; // as spaces.js does it
          for(const s of order){steps[s]();await frame()}
          await frame();const c=document.createElement('canvas');c.width=1100;c.height=181;const g=c.getContext('2d');g.drawImage(box.querySelector('canvas'),0,0,1100,181);const d=g.getImageData(130,0,1,181).data;let from=-1,to=-1;for(let y=0;y<181;y++)if(d[y*4]>150){if(from<0)from=y;to=y}out[order.join()]=[from,to];sp.dispose();box.remove();
        }return out})()`);
      const all = Object.values(tall), [from, to] = all[0]; assert.ok(to - from > 60, JSON.stringify(tall)); for (const [f, t] of all) assert.ok(Math.abs(f - from) < 2 && Math.abs(t - to) < 2, JSON.stringify(tall));
    });
  } finally { await a.clean(); }
}
module.exports = { space };
if (require.main === module) (async () => { let bad = 0; await space(async (name, fn) => { try { await fn(); console.log(`ok    ${name}`); } catch (e) { bad++; console.log(`FAIL  ${name}\n      ${(e.stack || e.message).split('\n').slice(0, 8).join('\n      ')}`); } }, process.argv[2] || 'burrow'); process.exit(bad ? 1 : 0); })();
