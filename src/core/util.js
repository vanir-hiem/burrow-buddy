// Web calls with a timeout and readable errors (failures go to Recent problems), plus process helpers.
// 0.27.0: all of it is burrow-core's; this keeps the names the watchers already use.
const core = require('burrow-core');
const http = core.createHttp({ onError: (label, e) => { try { require('./errlog').record(label, e); } catch {} } });
module.exports = { http, run: core.run, processes: core.processes, launchDetached: core.launchDetached, ago: core.ago, isWin: core.isWin };
