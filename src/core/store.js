// Tiny persistent state (last-seen ids, streaks, recap counters) + an append-only event log for the weekly recap.
// 0.27.0: the files (state.json, events.jsonl) are written by burrow-core's createStore, crash-safe with a .bak.
const { app } = require('electron');
const core = require('burrow-core');
let s = null;
const early = {}; // anything set before init() (rare) is kept and written once the store opens
function init() {
  s = core.createStore({ dir: app.getPath('userData') }); s.init();
  for (const [k, v] of Object.entries(early)) s.set(k, v);
}
const get = (k, d) => (s ? s.get(k, d) : (k in early ? early[k] : d));
// 0.13.0: setting undefined forgets a key
const set = (k, v) => { if (s) return s.set(k, v); if (v === undefined) delete early[k]; else early[k] = v; return v; };
const log = (type, data) => s?.log(type, data);
const readLog = (sinceMs) => (s ? s.readLog(sinceMs) : []);
const trimLog = (keepDays) => s?.trimLog(keepDays);
const flush = () => s?.flush();
module.exports = { init, get, set, log, readLog, trimLog, flush };
