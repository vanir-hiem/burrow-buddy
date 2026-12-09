#!/usr/bin/env node
// 0.23.0 Burrow Buddy's MCP server for Claude Desktop and Claude Code (stdio). Claude starts it with the app's own exe in Node mode
// (ELECTRON_RUN_AS_NODE=1, set up from Settings > Connections > Claude). It holds no data and no keys: it passes each request to
// the running app over 127.0.0.1, using the port and token the app writes to mcp.json in its settings folder. Plain Node, no
// dependencies. Newline-delimited JSON-RPC 2.0 on stdin/stdout; logs go to stderr only.
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

const NAME = 'burrow-buddy-clan', VERSION = (() => { try { return require('../../package.json').version; } catch { return '0'; } })();
const KNOWN = ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'];
const conf = () => process.env.BURROW_MCP_FILE || (process.platform === 'win32'
  ? path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'burrow-buddy-clan', 'mcp.json')
  : path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'burrow-buddy-clan', 'mcp.json'));
const log = (...a) => process.stderr.write(`[burrow-buddy mcp] ${a.join(' ')}\n`);
const DOWN = 'Burrow Buddy is not running on this PC. Start it, then ask again.';
const STATUS_TOOL = { name: 'burrow_buddy_status', description: 'Says whether Burrow Buddy is running. Its other tools appear once it is.', inputSchema: { type: 'object', properties: {}, additionalProperties: false } };

function ask(body) {
  return new Promise((resolve, reject) => {
    let c; try { c = JSON.parse(fs.readFileSync(conf(), 'utf8')); } catch { return reject(new Error(DOWN)); }
    const data = JSON.stringify(body);
    const req = http.request({ host: '127.0.0.1', port: c.port, path: '/mcp', method: 'POST', timeout: 150000,
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data), 'x-burrow-token': c.token } }, (res) => {
      let out = ''; res.setEncoding('utf8'); res.on('data', (d) => { out += d; });
      res.on('end', () => { try { const j = JSON.parse(out); if (res.statusCode !== 200) return reject(new Error(res.statusCode === 403 ? 'Burrow Buddy restarted. Ask again.' : (j.error || `HTTP ${res.statusCode}`))); resolve(j); } catch { reject(new Error('Burrow Buddy gave an answer I could not read.')); } });
    });
    req.on('timeout', () => req.destroy(new Error('Burrow Buddy took too long to answer.')));
    req.on('error', (e) => reject(e.code === 'ECONNREFUSED' ? new Error(DOWN) : e));
    req.end(data);
  });
}

const write = (m) => process.stdout.write(JSON.stringify(m) + '\n');
const reply = (id, result) => write({ jsonrpc: '2.0', id, result });
const fail = (id, code, message) => write({ jsonrpc: '2.0', id, error: { code, message } });
let lastList = '', ready = false;
async function tools() { try { const r = await ask({ op: 'list' }); return r.error ? [STATUS_TOOL] : r.tools; } catch { return [STATUS_TOOL]; } }

async function onMessage(m) {
  const { id, method, params } = m;
  if (method === 'initialize') {
    const v = KNOWN.includes(params?.protocolVersion) ? params.protocolVersion : KNOWN[KNOWN.length - 1];
    return reply(id, { protocolVersion: v, capabilities: { tools: { listChanged: true } }, serverInfo: { name: NAME, title: 'Burrow Buddy', version: VERSION },
      instructions: "Burrow Buddy is the owner's desktop app for their OSRS clan (Your Clan), their own OSRS account and their media server. Clan member names are RSNs. Drop records come from the app's Intake. Nothing here posts to Discord: draft_clan_post only fills in a draft the owner reviews." });
  }
  if (method === 'notifications/initialized') { ready = true; return; }
  if (method === 'ping') return reply(id, {});
  if (method === 'tools/list') { const t = await tools(); lastList = JSON.stringify(t.map(x => x.name)); return reply(id, { tools: t }); }
  if (method === 'tools/call') {
    const name = params?.name, args = params?.arguments || {};
    if (name === STATUS_TOOL.name) { try { await ask({ op: 'list' }); return reply(id, { content: [{ type: 'text', text: 'Burrow Buddy is running. Its tools are available.' }] }); } catch (e) { return reply(id, { content: [{ type: 'text', text: e.message }], isError: true }); } }
    try {
      const r = await ask({ op: 'call', name, args });
      if (r.error) return reply(id, { content: [{ type: 'text', text: r.error }], isError: true });
      return reply(id, { content: [{ type: 'text', text: JSON.stringify(r.result, null, 1) }] });
    } catch (e) { return reply(id, { content: [{ type: 'text', text: e.message }], isError: true }); }
  }
  if (id !== undefined && id !== null) return fail(id, -32601, `Method not found: ${method}`);
}

let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buf += chunk; let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line) continue;
    let m; try { m = JSON.parse(line); } catch { fail(null, -32700, 'Parse error'); continue; }
    onMessage(m).catch((e) => { log(e.message); if (m.id != null) fail(m.id, -32603, e.message); });
  }
});
process.stdin.on('end', () => process.exit(0));
// The app may start after Claude, or a switch may change: tell Claude when the tool list changes.
setInterval(async () => { if (!ready || !lastList) return; const now = JSON.stringify((await tools()).map(x => x.name)); if (now !== lastList) { lastList = now; write({ jsonrpc: '2.0', method: 'notifications/tools/list_changed' }); } }, 30e3).unref();
