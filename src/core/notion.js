// Small Notion REST client for the Discord Hub page. Reads the page into an ordered list of blocks (with the
// headings each block sits under) and writes table cells, paragraphs, list items and code blocks back.
// The key is the encrypted 'notion' secret (an internal integration that the hub page is shared with).
const config = require('./config');

const API = 'https://api.notion.com/v1';
const VERSION = '2022-06-28';
const pause = (ms) => new Promise(r => setTimeout(r, ms));

async function call(path, { method = 'GET', body } = {}) {
  const key = config.secret('notion');
  if (!key) { const e = new Error('No Notion key yet. Add it in Settings.'); e.code = 'nokey'; throw e; }
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(API + path, { method, headers: { Authorization: `Bearer ${key}`, 'Notion-Version': VERSION, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
    if (res.status === 429) { await pause(1000 * (+(res.headers.get('retry-after')) || 1)); continue; }
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const e = new Error(res.status === 401 ? 'Notion says the key is wrong.' : res.status === 404 ? 'Notion can\'t see the hub. Share the page with your integration (••• → Connections).' : `Notion error ${res.status}: ${data?.message || ''}`);
      e.status = res.status; try { require('./errlog').record(`Notion ${method} ${path.split('?')[0].slice(0, 40)}`, e); } catch {} throw e;
    }
    return data;
  }
  throw new Error('Notion is rate limiting. Trying again next round.');
}

const plain = (rich) => (rich || []).map(r => r.plain_text ?? r.text?.content ?? '').join('');
async function children(id) {
  const out = []; let cursor;
  do {
    const r = await call(`/blocks/${id}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ''}`);
    out.push(...r.results); cursor = r.has_more ? r.next_cursor : null;
    await pause(120); // stay well under Notion's ~3 requests a second
  } while (cursor);
  return out;
}

// Walks the page. Each node: { id, type, text, rich, path: [h2, h3] } plus rows for tables and code for code blocks.
async function readPage(pageId) {
  const nodes = [];
  async function walk(id, path) {
    let h2 = path[0] || '', h3 = path[1] || '';
    for (const b of await children(id)) {
      const t = b.type, v = b[t] || {};
      if (t === 'heading_1' || t === 'heading_2') { h2 = plain(v.rich_text); h3 = ''; }
      if (t === 'heading_3') h3 = plain(v.rich_text);
      const node = { id: b.id, type: t, text: plain(v.rich_text), rich: v.rich_text || [], path: [h2, h3] };
      if (t === 'table') {
        const rows = await children(b.id);
        node.rows = rows.filter(r => r.type === 'table_row').map(r => ({ id: r.id, cells: r.table_row.cells.map(plain), rich: r.table_row.cells }));
        node.width = v.table_width;
      }
      if (t === 'code') node.code = node.text;
      nodes.push(node);
      if (b.has_children && t !== 'table' && t !== 'child_database' && t !== 'child_page') {
        await walk(b.id, t.startsWith('heading_') ? (t === 'heading_3' ? [h2, h3] : [h2, '']) : [h2, h3]);
      }
    }
  }
  await walk(pageId, []);
  return nodes;
}

// Plain text to Notion rich text. Web addresses become links, and long text is split into 2000-character pieces.
function rich(text, { links = true } = {}) {
  const out = [], s = String(text ?? '');
  const re = links ? /(https?:\/\/[^\s)]+|\b(?:discord\.gg|wiseoldman\.net|youtube\.com|twitch\.tv|carl\.gg)\/[^\s)]*)/g : /$^/g;
  let last = 0, m;
  const push = (str, url) => { for (let i = 0; i < str.length; i += 2000) out.push({ type: 'text', text: { content: str.slice(i, i + 2000), ...(url ? { link: { url } } : {}) } }); };
  while ((m = re.exec(s))) { if (m.index > last) push(s.slice(last, m.index)); push(m[0], m[0].startsWith('http') ? m[0] : `https://${m[0]}`); last = m.index + m[0].length; }
  if (last < s.length) push(s.slice(last));
  return out;
}
// Back to the API's write shape (drops read-only fields like plain_text and href).
const writable = (r) => r.map(x => x.type === 'text' ? { type: 'text', text: { content: x.text.content, ...(x.text.link ? { link: x.text.link } : {}) }, ...(x.annotations ? { annotations: x.annotations } : {}) } : x);

// Only cells whose text changed are rewritten, so links and bold in the other cells survive.
async function setRow(row, cells) {
  const out = cells.map((c, i) => (row.cells[i] === c && row.rich?.[i]) ? writable(row.rich[i]) : rich(c));
  return call(`/blocks/${row.id}`, { method: 'PATCH', body: { table_row: { cells: out } } });
}
async function addRow(tableId, cells) {
  return call(`/blocks/${tableId}/children`, { method: 'PATCH', body: { children: [{ object: 'block', type: 'table_row', table_row: { cells: cells.map(c => rich(c)) } }] } });
}
async function appendAfter(parentId, afterId, block) {
  return call(`/blocks/${parentId}/children`, { method: 'PATCH', body: { children: [{ object: 'block', ...block }], ...(afterId ? { after: afterId } : {}) } });
}
async function removeBlock(id) { return call(`/blocks/${id}`, { method: 'DELETE' }); }
// Paragraph or list item. keepPrefix keeps a leading bold label such as "Promotions (decided ...):".
async function setText(node, text, { keepPrefix = false } = {}) {
  let body = rich(text);
  if (keepPrefix) {
    const pre = []; for (const r of node.rich) { if (r.annotations?.bold) pre.push(r); else break; }
    if (pre.length) body = [...writable(pre), ...rich(' ' + String(text).replace(/^\s+/, ''))];
  }
  return call(`/blocks/${node.id}`, { method: 'PATCH', body: { [node.type]: { rich_text: body } } });
}
async function setCode(node, code) {
  return call(`/blocks/${node.id}`, { method: 'PATCH', body: { code: { rich_text: rich(code, { links: false }), language: 'json' } } });
}

async function pageEdited(pageId) { return (await call(`/pages/${pageId}`)).last_edited_time; }
async function queryDb(dbId) {
  const out = []; let cursor;
  do {
    const r = await call(`/databases/${dbId}/query`, { method: 'POST', body: { page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) } });
    out.push(...r.results); cursor = r.has_more ? r.next_cursor : null;
  } while (cursor);
  return out;
}
async function setPageProps(pageId, properties) { return call(`/pages/${pageId}`, { method: 'PATCH', body: { properties } }); }

module.exports = { call, readPage, setRow, addRow, appendAfter, removeBlock, setText, setCode, pageEdited, queryDb, setPageProps, plain, rich };
