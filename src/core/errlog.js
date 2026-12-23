// Recent problems: a short, scrubbed list of things that went wrong behind the scenes (a failed web call, a
// Notion error, a crash). Shown under Settings › General › Problems and help and copied by "Copy diagnostics". Keys never end up here.
// 0.27.0: the list and the scrubbing (every saved secret, webhooks, token shapes, key= values) are burrow-core's.
const core = require('burrow-core');
const store = require('./store');
const config = require('./config');
const log = core.createErrlog({ store, config });
module.exports = { record: log.record, list: log.list, clear: log.clear, redact: log.redact, watch: log.watch };
