// Tiny persistent state (last-seen ids, streaks, recap counters) + an append-only event log for the weekly recap.
const { app } = require('electron');
const fs = require('fs');
const path = require('path');
let file, logFile, state = {};
function init() {
  const dir = app.getPath('userData');
  file = path.join(dir, 'state.json'); logFile = path.join(dir, 'events.jsonl');
  try { state = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {
    try { if (fs.existsSync(file)) fs.copyFileSync(file, `${file}.unreadable-${Date.now()}`); } catch {}
    try { state = JSON.parse(fs.readFileSync(file + '.bak', 'utf8')); } catch { state = {}; }
  }
}
let saveTimer = null;
function flush() {
  // 0.21.2: temp file + rename, keeping state.json.bak, so a hard restart can't leave a half-written file.
  try {
    const tmp = file + '.tmp'; const fd = fs.openSync(tmp, 'w'); try { fs.writeSync(fd, JSON.stringify(state)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    try { if (fs.existsSync(file) && fs.statSync(file).size > 0) fs.copyFileSync(file, file + '.bak'); } catch {}
    fs.renameSync(tmp, file);
  } catch {}
}
function get(k, d) { return k in state ? state[k] : d; }
// 0.13.0: setting undefined forgets a key
function set(k, v) { if (v === undefined) delete state[k]; else state[k] = v; clearTimeout(saveTimer); saveTimer = setTimeout(flush, 500); return v; }
function log(type, data = {}) {
  try { fs.appendFileSync(logFile, JSON.stringify({ t: Date.now(), type, ...data }) + '\n'); } catch {}
}
function readLog(sinceMs) {
  try {
    return fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } })
      .filter(e => e && e.t >= sinceMs);
  } catch { return []; }
}
function trimLog(keepDays = 60) {
  const cut = Date.now() - keepDays * 864e5;
  const keep = readLog(cut);
  try { fs.writeFileSync(logFile, keep.map(e => JSON.stringify(e)).join('\n') + (keep.length ? '\n' : '')); } catch {}
}
module.exports = { init, get, set, log, readLog, trimLog, flush };
