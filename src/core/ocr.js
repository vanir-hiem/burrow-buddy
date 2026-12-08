// 0.22.0 Intake: reads text from pictures posted in the clan's drop channels, on this PC (tesseract.js, English data bundled in
// assets/ocr, from the tesseract.js-data package, MIT; Tesseract models Apache-2.0). Pictures never leave the PC. One picture
// at a time; the worker shuts down after two quiet minutes.
const path = require('path');
const { app } = require('electron');

let worker = null, chain = Promise.resolve(), idle = null;
async function get() {
  if (worker) return worker;
  const { createWorker } = require('tesseract.js');
  const cache = path.join(app.getPath('userData'), 'ocr');
  try { require('fs').mkdirSync(cache, { recursive: true }); } catch {}
  worker = await createWorker('eng', 1, { langPath: path.join(__dirname, '..', 'assets', 'ocr'), cachePath: cache, gzip: true, logger: () => {}, errorHandler: () => {} });
  return worker;
}
function later() { clearTimeout(idle); idle = setTimeout(async () => { const w = worker; worker = null; try { await w?.terminate(); } catch {} }, 120e3); }

// url: a Discord CDN address (or a local Buffer). Returns { text, confidence 0-100 } or null.
function read(src, size) {
  const job = chain.then(async () => {
    if (size && size > 8e6) return null;
    let buf = src;
    if (typeof src === 'string') {
      if (!/^https:\/\/(cdn|media)\.discordapp\.(com|net)\//.test(src)) return null;
      const r = await fetch(src, { signal: AbortSignal.timeout(20000) }); if (!r.ok) return null;
      buf = Buffer.from(await r.arrayBuffer()); if (buf.length > 8e6) return null;
    }
    const w = await get();
    const { data } = await w.recognize(buf);
    later();
    return { text: String(data?.text || '').slice(0, 4000), confidence: Number(data?.confidence) || 0 };
  });
  chain = job.catch(() => null);
  return job;
}
module.exports = { read };
