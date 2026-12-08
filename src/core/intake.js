// 0.22.0 Intake (approved mock-up v1, 2026-12-07): messy clan inputs (Discord messages in the channels X ticks, pictures
// posted there, pasted drop logs) become clan drop records. Every field gets its own confidence and a record is as sure as
// its least sure field. At or above the threshold (85% by default) it saves itself; below, it waits in Clan > Intake for
// Looks right / Fix / Not a record. Fixes are remembered as aliases (Discord name -> RSN, nickname -> item).
// Records stay on this PC and go to a Drops table in the Notion clan hub. Nothing here ever posts to Discord.
const crypto = require('crypto');
const config = require('./config');
const store = require('./store');
const clog = require('./clog');

const DAY = 864e5;
const cfg = () => ({ on: true, threshold: 85, channels: ['drops', 'achievements'], pictures: true, notion: true, notionDb: '', ...(config.get().intake || {}) });
const norm = (s) => String(s || '').toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const flat = (s) => norm(s).replace(/[ ']/g, '');
const uid = () => crypto.randomBytes(6).toString('hex');
let onView = () => {};

// ---------- what it knows: item names (the collection log from the game files) and common nicknames ----------
// Nickname -> exact item name(s). Two names = it has to ask unless the boss in the message decides it.
const NICK = {
  whip: ['Abyssal whip'], dwh: ['Dragon warhammer'], 'd warhammer': ['Dragon warhammer'], 'dragon hammer': ['Dragon warhammer'],
  fang: ['Tanzanite fang', 'Magic fang'], tanz: ['Tanzanite fang'], 'tanz fang': ['Tanzanite fang'], visage: ['Draconic visage', 'Serpentine visage', 'Skeletal visage', 'Wyvern visage'],
  'zul visage': ['Serpentine visage'], 'serp visage': ['Serpentine visage'], vorki: ['Vorki'], 'vorki head': ["Vorkath's head"], 'vork head': ["Vorkath's head"],
  'snake pet': ['Pet snakeling'], snakeling: ['Pet snakeling'], 'zulrah pet': ['Pet snakeling'], 'kraken pet': ['Pet kraken'], 'bandos pet': ['Pet general graardor'],
  'graardor pet': ['Pet general graardor'], 'sara pet': ['Pet zilyana'], 'zammy pet': ["Pet k'ril tsutsaroth"], 'arma pet': ["Pet kree'arra"],
  tbow: ['Twisted bow'], 'twisted bow': ['Twisted bow'], scythe: ['Scythe of vitur (uncharged)'], rapier: ['Ghrazi rapier'], sang: ['Sanguinesti staff (uncharged)'],
  'sang staff': ['Sanguinesti staff (uncharged)'], 'avernic hilt': ['Avernic defender hilt'], avernic: ['Avernic defender hilt'], justi: ['Justiciar faceguard', 'Justiciar chestguard', 'Justiciar legguards'],
  shadow: ["Tumeken's shadow (uncharged)"], 'tumekens shadow': ["Tumeken's shadow (uncharged)"], 'osmumtens fang': ["Osmumten's fang"],
  'dex scroll': ['Dexterous prayer scroll'], dex: ['Dexterous prayer scroll'], arcane: ['Arcane prayer scroll'],
  'arcane scroll': ['Arcane prayer scroll'], dhcb: ['Dragon hunter crossbow'], 'dragon hunter crossbow': ['Dragon hunter crossbow'], 'kodai': ['Kodai insignia'],
  'elder maul': ['Elder maul'], 'ancestral hat': ['Ancestral hat'], 'ancestral top': ['Ancestral robe top'], 'ancestral bottom': ['Ancestral robe bottom'],
  'dinhs': ["Dinh's bulwark"], dclaws: ['Dragon claws'], claws: ['Dragon claws'], 'dragon claws': ['Dragon claws'], bofa: ['Enhanced crystal weapon seed'],
  'enh seed': ['Enhanced crystal weapon seed'], 'enhanced seed': ['Enhanced crystal weapon seed'], 'armour seed': ['Crystal armour seed'], 'armor seed': ['Crystal armour seed'],
  'zenyte shard': ['Zenyte shard'], zenyte: ['Zenyte shard'], 'onyx': ['Uncut onyx'], 'dragon pickaxe': ['Dragon pickaxe'], 'd pick': ['Dragon pickaxe'], 'dpick': ['Dragon pickaxe'],
  'd axe': ['Dragon axe'], 'dragon axe': ['Dragon axe'], 'bandos chestplate': ['Bandos chestplate'], bcp: ['Bandos chestplate'], tassets: ['Bandos tassets'], tassys: ['Bandos tassets'],
  'arma helm': ['Armadyl helmet'], 'arma chest': ['Armadyl chestplate'], 'acb': ['Armadyl crossbow'], 'zcb': ['Zaryte crossbow'], 'torva': ['Torva full helm (damaged)', 'Torva platebody (damaged)', 'Torva platelegs (damaged)'],
  'nihil horn': ['Nihil horn'], 'zaryte vambs': ['Zaryte vambraces'], 'ancient hilt': ['Ancient hilt'], 'tormented synapse': ['Tormented synapse'], synapse: ['Tormented synapse'],
  'jar of dirt': ['Jar of dirt'], 'jar': ['Jar of dirt', 'Jar of swamp', 'Jar of souls', 'Jar of miasma', 'Jar of sand', 'Jar of decay', 'Jar of darkness', 'Jar of stone', 'Jar of eyes', 'Jar of chemicals', 'Jar of spirits', 'Jar of smoke', 'Jar of venom', 'Jar of dreams'],
  'smoke battlestaff': ['Smoke battlestaff'], 'occult': ['Occult necklace'], 'trident': ['Uncharged trident', 'Uncharged toxic trident'], 'kraken tentacle': ['Kraken tentacle'], tent: ['Kraken tentacle'],
  'hydra claw': ["Hydra's claw"], 'hydra leather': ['Hydra leather'], 'ikkle hydra': ['Ikkle hydra'], 'hydra pet': ['Ikkle hydra'], 'ring of the gods': ['Ring of the gods'], 'treasonous': ['Treasonous ring'],
  'tyrannical': ['Tyrannical ring'], 'pegs': ['Pegasian crystal'], 'prims': ['Primordial crystal'], 'eternal': ['Eternal crystal'], 'smouldering': ['Smouldering stone'],
  'dragon chain': ['Dragon chainbody'],
};
// Boss nicknames people type -> the collection log page
const BOSS = { vork: 'Vorkath', vorkath: 'Vorkath', zul: 'Zulrah', zulrah: 'Zulrah', kraken: 'Kraken', hydra: 'Alchemical Hydra', graardor: 'General Graardor', bandos: 'General Graardor',
  sara: 'Commander Zilyana', zily: 'Commander Zilyana', zammy: "K'ril Tsutsaroth", kril: "K'ril Tsutsaroth", arma: "Kree'arra", cox: 'Chambers of Xeric', raids: 'Chambers of Xeric',
  tob: 'Theatre of Blood', toa: 'Tombs of Amascut', nex: 'Nex', cerb: 'Cerberus', cerberus: 'Cerberus', sire: 'Abyssal Sire', gauntlet: 'The Gauntlet', cg: 'The Gauntlet',
  muspah: 'Phantom Muspah', corp: 'Corporeal Beast', kq: 'Kalphite Queen', kbd: 'King Black Dragon', dks: 'Dagannoth Kings', barrows: 'Barrows Chests', nightmare: 'The Nightmare',
  shamans: 'Lizardman Shamans', 'lizard shamans': 'Lizardman Shamans', gg: 'Grotesque Guardians', araxxor: 'Araxxor', yama: 'Yama', duke: 'Duke Sucellus', vard: 'Vardorvis',
  levi: 'The Leviathan', whisperer: 'The Whisperer', inferno: 'The Inferno', jad: 'The Fight Caves', colo: 'Fortis Colosseum', titans: 'Royal Titans', huey: 'The Hueycoatl' };

const PETS = { Vorkath: 'Vorki', Zulrah: 'Pet snakeling', Kraken: 'Pet kraken', 'General Graardor': 'Pet general graardor', 'Commander Zilyana': 'Pet zilyana', "K'ril Tsutsaroth": "Pet k'ril tsutsaroth",
  "Kree'arra": "Pet kree'arra", 'Alchemical Hydra': 'Ikkle hydra', Cerberus: 'Hellpuppy', 'Abyssal Sire': 'Pet abyssal orphan', Nex: 'Nexling', 'Corporeal Beast': 'Pet dark core',
  'Chambers of Xeric': 'Olmlet', 'Theatre of Blood': "Lil' zik", 'Tombs of Amascut': "Tumeken's guardian", 'The Gauntlet': 'Youngllef', 'Kalphite Queen': 'Kalphite princess',
  'King Black Dragon': 'Prince black dragon', 'Phantom Muspah': 'Muphin', 'The Nightmare': 'Little nightmare', 'Grotesque Guardians': 'Noon', Araxxor: 'Nid', Yama: 'Yami' };
let IDX = null, idxFor = null;
function index() {
  const L = clog._layout?.() || null;
  if (IDX && idxFor === L) return IDX;
  const items = new Map(); // flat name -> { name, id, pages }
  if (L) {
    const pagesOf = new Map();
    for (const t of L.tabs) for (const p of t.pages) for (const id of p.items) { if (!pagesOf.has(id)) pagesOf.set(id, []); pagesOf.get(id).push(p.name); }
    for (const [id, pages] of pagesOf) { const n = L.names?.[id]; if (n && !items.has(flat(n))) items.set(flat(n), { name: n, id, pages }); }
  }
  for (const list of [...Object.values(NICK), ...Object.values(PETS).map(x => [x])]) for (const n of list) if (!items.has(flat(n))) items.set(flat(n), { name: n, id: null, pages: [] });
  const pages = L ? [...L.pages.keys()] : [...new Set(Object.values(BOSS))];
  IDX = { items, pages, byName: (n) => items.get(flat(n)) || null }; idxFor = L;
  return IDX;
}

function lev(a, b) {
  if (a === b) return 0; if (!a.length) return b.length; if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const cur = [i]; for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[b.length];
}
const sim = (a, b) => { a = flat(a); b = flat(b); if (!a || !b) return 0; return 1 - lev(a, b) / Math.max(a.length, b.length); };

// ---------- members: the Wise Old Man roster plus the aliases X taught it ----------
let roster = () => [];
const aliases = () => ({ who: {}, item: {}, ...store.get('intake.aliases', {}) });
function whoFrom(text, { exact } = {}) {
  const t = String(text || '').trim(); if (!t) return null;
  const ax = aliases().who[flat(t)], al = typeof ax === 'object' ? ax?.to : ax; if (al) return { val: al, p: 95, why: `${t} → RSN, from your fix` };
  const names = roster();
  if (!names.length) return { val: t, p: exact ? 75 : 60, why: 'no clan roster yet (Wise Old Man)' };
  const hit = names.find(n => flat(n) === flat(t)); if (hit) return { val: hit, p: 100, why: exact ? 'linked RSN' : 'clan member' };
  const scored = names.map(n => ({ n, s: Math.max(sim(n, t), flat(n).startsWith(flat(t)) && flat(t).length >= 4 ? 0.8 : 0) })).sort((a, b) => b.s - a.s);
  const [a, b] = scored;
  if (!a || a.s < 0.55) return { val: t, p: 40, why: 'not on the clan roster', opts: names.slice(0, 40) };
  const p = Math.round(a.s * 70);
  if (b && b.s > a.s - 0.08) return { val: a.n, p: Math.min(p, 55), why: `or ${b.n} (${Math.min(Math.round(b.s * 70), Math.min(p, 55) - 1)}%)`, opts: [a.n, b.n, ...names.filter(n => n !== a.n && n !== b.n)].slice(0, 40) };
  return { val: a.n, p, why: `looks like ${a.n}`, opts: [a.n, ...names.filter(n => n !== a.n)].slice(0, 40) };
}

// ---------- reading one piece of text ----------
function num(s) {
  const raw = String(s).trim(); let fixed = raw.replace(/[oO]/g, '0').replace(/[lI]/g, '1'); const ocr = fixed !== raw;
  const m = /^([\d,.]+)\s*([kmb])?$/i.exec(fixed.replace(/\s/g, '')); if (!m) return null;
  let v = parseFloat(m[1].replace(/,/g, '')); const u = (m[2] || '').toLowerCase();
  if (u === 'k') v *= 1e3; if (u === 'm') v *= 1e6; if (u === 'b') v *= 1e9;
  return Number.isFinite(v) ? { v: Math.round(v), short: !!u, ocr, raw } : null;
}
function bossIn(text) {
  const t = ' ' + norm(text) + ' ';
  for (const [k, v] of Object.entries(BOSS)) if (t.includes(` ${k} `)) return v;
  for (const p of index().pages) if (p.length > 4 && t.includes(` ${norm(p).replace(/^the /, '')} `)) return p;
  return null;
}
// Item mentions: full names first, then nicknames (learned ones first), then near misses of full names.
function itemsIn(text, boss) {
  const t = ' ' + norm(text) + ' ', ix = index(), found = [], taken = [];
  const free = (a, b) => !taken.some(([x, y]) => a < y && b > x);
  const add = (at, len, r) => { taken.push([at, at + len]); found.push({ at, ...r }); };
  for (const it of [...ix.items.values()].sort((a, b) => b.name.length - a.name.length)) {
    const n = ` ${norm(it.name)} `; const at = t.indexOf(n);
    if (at >= 0 && free(at, at + n.length) && norm(it.name).length >= 4) add(at, n.length, { val: it.name, id: it.id, pages: it.pages, p: 100, why: 'exact item name' });
  }
  const learned = aliases().item;
  const nicks = [...Object.keys(learned).map(k => [k, [learned[k]], true]), ...Object.entries(NICK).map(([k, v]) => [k, v, false])].sort((a, b) => b[0].length - a[0].length);
  for (const [k, names, mine] of nicks) {
    if (!names.length) continue;
    const n = ` ${k} `; const at = t.indexOf(n); if (at < 0 || !free(at, at + n.length)) continue;
    let pick = names.map(nm => ix.byName(nm) || { name: nm, id: null, pages: [] });
    if (pick.length > 1 && boss) { const on = pick.filter(x => x.pages.includes(boss)); if (on.length === 1) { add(at, n.length, { ...on[0], val: on[0].name, p: 65, why: `"${k}" alone; picked the one ${boss} drops`, opts: [on[0].name, ...pick.filter(x => x !== on[0]).map(x => x.name), 'Leave it out'], nick: k }); continue; } }
    if (pick.length > 1) { add(at, n.length, { ...pick[0], val: pick[0].name, p: 60, why: `or ${pick.slice(1, 3).map(x => x.name).join(' or ')}`, opts: [...pick.map(x => x.name), 'Leave it out'], nick: k }); continue; }
    add(at, n.length, { ...pick[0], val: pick[0].name, p: mine ? 95 : 88, why: mine ? `"${k}", from your fix` : `"${k}" is a nickname`, nick: k });
  }
  if (!found.length) { // near misses: 2-4 word windows against full names
    const words = norm(text).split(' '); let best = null;
    for (let w = 2; w <= 4; w++) for (let i = 0; i + w <= words.length; i++) {
      const g = words.slice(i, i + w).join(' '); if (g.length < 6) continue;
      for (const it of ix.items.values()) { const s = sim(g, it.name); if (s >= 0.8 && (!best || s > best.s)) best = { s, it, g }; }
    }
    if (best) found.push({ at: 0, val: best.it.name, id: best.it.id, pages: best.it.pages, p: Math.round(best.s * 75), why: `read "${best.g}"`, nick: best.g });
  }
  return found.sort((a, b) => a.at - b.at);
}
const DROPPY = /\b(got|get|finally|gz|gratz|grats|congrats|grats|drop(ped)?|pet|purple|lets go|let's go|kc|in the same|first|greenlog|green log|log slot|collection log|spooned|dry|rng|loot)\b|!|🎉|x\d+/i;
const ASKY = /\?|\b(anyone|anybody|lend|borrow|spare|buy|sell|selling|buying|price|how much|should i|worth|wts|wtb|trade)\b/i;

function fieldsFor(text, { author, authorExact, hasPicture, ocr }) {
  const boss = bossIn(text), items = itemsIn(text, boss);
  if (!items.length && boss && PETS[boss] && /\bpet\b/i.test(text)) items.push({ val: PETS[boss], ...(index().byName(PETS[boss]) || {}), p: 85, why: `"pet" at ${boss}` });
  if (!items.length) return [];
  // who: "gz to <name>" names someone else, otherwise it's the person who posted it
  const gz = /\b(?:gz|gratz|grats|congrats|congratulations)\s+(?:to\s+)?@?([a-z0-9 _-]{2,24}?)(?=\s+(?:on|for|with)\b|[!.,]|$)/i.exec(String(text));
  let who = gz ? whoFrom(gz[1].trim()) : whoFrom(author, { exact: authorExact });
  if (gz && who) who.why = `named in the message${who.why ? '; ' + who.why : ''}`;
  if (!who) who = { val: '', p: 0, why: 'no name found', opts: roster().slice(0, 40) };
  const kcm = /(?:\bkc\s*[:#]?\s*([\d.,]+k?)|([\d.,]+k?)\s*(?:kc|kills?)\b|\bx\s?([\d,]{2,})\b)/i.exec(text);
  const kc = kcm ? num(kcm[1] || kcm[2] || kcm[3]) : null;
  const valm = /\(?\s*([\d,.oOlI]+\s*[kmb]?)\s*(?:coins|gp)\b/i.exec(text);
  const val = valm ? num(valm[1]) : null;
  const droppy = DROPPY.test(text) || hasPicture, asky = ASKY.test(text);
  const drop = asky && !hasPicture && !/\b(finally|gz|gratz|grats|congrats|kc)\b/i.test(text) ? { p: 30, why: 'reads like a question, not a drop' } : droppy ? { p: 100 } : { p: 70, why: 'no "got", "gz", kc or picture' };
  return items.map((it) => {
    const f = [{ k: 'who', label: 'Who', val: who.val, p: who.p, why: who.why, opts: who.opts }];
    f.push({ k: 'item', label: items.length > 1 ? `Item ${items.indexOf(it) + 1}` : 'Item', val: it.val, p: ocr ? Math.min(it.p, Math.round(ocr)) : it.p, why: ocr && ocr < it.p ? `read from the picture (${Math.round(ocr)}% sure)` : it.why, opts: it.opts, id: it.id, nick: it.nick });
    const page = boss || (it.pages?.length === 1 ? it.pages[0] : null);
    if (page) f.push({ k: 'boss', label: 'Boss', val: page, p: boss ? (it.pages?.length && !it.pages.includes(boss) ? 60 : 100) : 92, why: boss ? (it.pages?.length && !it.pages.includes(boss) ? `${boss} doesn't drop ${it.val}` : '') : 'from the item' });
    if (kc) f.push({ k: 'kc', label: 'Kill count', val: kc.v.toLocaleString('en-US'), n: kc.v, p: kc.short ? 80 : 100, why: kc.short ? `written as "${kc.raw}"` : '' });
    if (val) f.push({ k: 'value', label: 'Value', val: `${val.v.toLocaleString('en-US')} gp`, n: val.v, p: val.ocr ? 70 : val.short ? 85 : 100, why: val.ocr ? `picture read "${val.raw}"` : '' });
    if (drop.p < 100) f.push({ k: 'drop', label: 'Is it a drop?', val: drop.p < 50 ? 'Probably not' : 'Maybe', p: drop.p, why: drop.why });
    return f;
  });
}
// RuneLite screenshot names survive Discord (spaces become underscores)
function fromFileName(name) {
  const b = String(name || '').replace(/_/g, ' ').replace(/\.(png|jpe?g)$/i, '').replace(/\s\d{4}-\d{2}-\d{2} \d{2}-\d{2}-\d{2}$/, '');
  let m = /^(?:Valuable|Untradeable) drop (.+?)(?: \(([\d,]+) coins\))?$/i.exec(b); if (m) return { item: m[1], value: m[2] };
  m = /^Collection log \((.+)\)$/i.exec(b); if (m) return { item: m[1], clog: true };
  return null;
}

// ---------- making records ----------
const conf = (fields) => fields.length ? Math.min(...fields.map(f => f.p)) : 0;
function record(fields, source) {
  const c = conf(fields), r = { id: uid(), at: Date.now(), source, fields, conf: c, firstConf: c };
  return r;
}
const fv = (r, k) => r.fields.find(f => f.k === k);
function plainOf(r) {
  const g = (k) => fv(r, k)?.val || '';
  return { who: g('who'), item: g('item'), itemId: fv(r, 'item')?.id || null, boss: g('boss'), kc: fv(r, 'kc')?.n ?? null, value: fv(r, 'value')?.n ?? null };
}

function dayStats() { const d = store.get('intake.days', {}); const k = new Date().toISOString().slice(0, 10); return [d, d[k] || (d[k] = { read: 0, auto: 0, reviewed: 0, fixed: 0, skipped: 0, ms: 0 }), k]; }
function bump(field, n = 1) { if (field === 'auto' || field === 'reviewed') require('./adoption').count(field === 'auto' ? 'intake_auto' : 'intake_check', n); const [d, x] = dayStats(); x[field] += n; for (const k of Object.keys(d)) if (Date.parse(k) < Date.now() - 35 * DAY) delete d[k]; store.set('intake.days', d); }

function take(recs) {
  if (!recs.length) return { saved: 0, queued: 0 };
  const c = cfg(); let saved = 0, queued = 0;
  const q = store.get('intake.queue', []);
  for (const r of recs) {
    bump('read');
    const seen = r.source.msgId && [...q, ...store.get('intake.saved', [])].some(x => x.source?.msgId === r.source.msgId && fv(x, 'item')?.val === fv(r, 'item')?.val);
    if (seen) continue;
    if (r.conf >= c.threshold) { save(r, 'auto'); bump('auto'); saved++; }
    else { q.unshift(r); queued++; }
  }
  store.set('intake.queue', q.slice(0, 60));
  if (queued) try { require('./notify').say('info', 'Clan records need a look', `${queued} new record${queued > 1 ? 's' : ''} I wasn't sure about. Clan > Intake.`, { category: 'clan', key: 'intake', cooldownMin: 30, actions: [{ label: 'Review', id: 'open-panel:intake' }] }); } catch {}
  push(); return { saved, queued };
}
function save(r, how) {
  r.status = how; r.savedAt = Date.now(); r.notion = cfg().notion && cfg().notionDb ? 'pending' : null;
  const s = store.get('intake.saved', []); s.unshift(r); store.set('intake.saved', s.slice(0, 400));
  store.log('intake.saved', { how, ...plainOf(r) });
}

// from the Discord watcher: { msgId, url, channel, author, authorExact, text, pictures: [{ name, url, size }] }
async function fromDiscord(m) {
  const c = cfg(); if (!c.on) return;
  const ch = String(m.channel || '').toLowerCase();
  if (!c.channels.some(x => String(x).toLowerCase().replace(/^#/, '') === ch)) return;
  const source = { kind: m.pictures?.length ? 'picture' : 'discord', channel: m.channel, author: m.author, url: m.url, msgId: m.msgId, at: m.at || Date.now(), text: String(m.text || '').slice(0, 500) };
  let recs = fieldsFor(m.text, { author: m.author, authorExact: m.authorExact, hasPicture: !!m.pictures?.length }).map(f => record(f, source));
  if (!recs.length && m.pictures?.length && c.pictures) {
    for (const pic of m.pictures.slice(0, 3)) {
      const fn = fromFileName(pic.name);
      if (fn) {
        const t = `${fn.item}${fn.value ? ` (${fn.value} coins)` : ''}`;
        recs.push(...fieldsFor(`got ${t}`, { author: m.author, authorExact: m.authorExact, hasPicture: true }).map(f => record(f, { ...source, file: pic.name, how: 'RuneLite file name' })));
        continue;
      }
      try {
        const o = await require('./ocr').read(pic.url, pic.size);
        if (!o?.text) continue;
        const line = (/(valuable drop|untradeable drop|new item added to your collection log|collection log)[^\n]*/i.exec(o.text) || [o.text])[0];
        const got = fieldsFor(`got ${line}`, { author: m.author, authorExact: m.authorExact, hasPicture: true, ocr: o.confidence }).map(f => record(f, { ...source, file: pic.name, how: 'OCR', ocrLine: line.slice(0, 200) }));
        recs.push(...got);
      } catch (e) { try { require('./errlog').record('Intake OCR', e); } catch {} }
    }
  }
  if (recs.length) { take(recs); onView(view()); }
}
// the paste box: a first line that is only a clan member's name sets who the rest is for
function fromPaste(text, owner) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 200);
  let who = owner || '', whoExact = false; const recs = [];
  for (const l of lines) {
    const asName = roster().find(n => flat(n) === flat(l)); if (asName) { who = asName; whoExact = true; continue; }
    const f = fieldsFor(l, { author: who, authorExact: whoExact, hasPicture: false });
    for (const x of f) { const d = x.find(y => y.k === 'drop'); if (d && d.p >= 70) x.splice(x.indexOf(d), 1); }
    recs.push(...f.map(x => record(x, { kind: 'paste', text: l.slice(0, 300), how: 'pasted' })));
  }
  const r = take(recs); onView(view()); return { ok: true, found: recs.length, ...r };
}

// ---------- review ----------
function review({ id, act, fields, remember, ms }) {
  const q = store.get('intake.queue', []), i = q.findIndex(r => r.id === id); if (i < 0) return { ok: false, msg: 'That one is already done.' };
  const r = q[i]; q.splice(i, 1); store.set('intake.queue', q);
  bump('reviewed'); if (ms > 0) bump('ms', Math.min(5 * 60e3, ms));
  if (act === 'no') { bump('skipped'); store.log('intake.skipped', {}); onView(view()); return { ok: true }; }
  if (act === 'fix' && fields) {
    bump('fixed');
    const al = aliases();
    for (const f of r.fields) {
      if (!(f.k in fields)) continue; const nv = String(fields[f.k] || '').trim().slice(0, 80);
      if (nv === 'Leave it out' || !nv) { f.drop = true; continue; }
      if (nv !== f.val && remember) {
        if (f.k === 'who' && r.source.author && !/named in the message/.test(f.why || '')) al.who[flat(r.source.author)] = { to: nv, from: r.source.author };
        if (f.k === 'item' && f.nick) al.item[norm(f.nick)] = nv;
      }
      if (nv !== f.val) { f.val = nv; const it = f.k === 'item' ? index().byName(nv) : null; if (it) f.id = it.id; if (f.k === 'kc' || f.k === 'value') f.n = num(nv.replace(/gp$/i, ''))?.v ?? null; }
      f.p = 100; f.why = 'set by you';
    }
    r.fields = r.fields.filter(f => !f.drop && f.k !== 'drop');
    if (!fv(r, 'item')) { onView(view()); return { ok: true }; }
    store.set('intake.aliases', al);
  } else r.fields = r.fields.filter(f => f.k !== 'drop');
  for (const f of r.fields) { f.p = 100; }
  r.conf = 100; save(r, act === 'fix' ? 'fixed' : 'reviewed'); push(); onView(view()); return { ok: true };
}
async function undo(id) {
  const s = store.get('intake.saved', []), i = s.findIndex(r => r.id === id); if (i < 0) return { ok: false, msg: 'Not found.' };
  const [r] = s.splice(i, 1); store.set('intake.saved', s);
  if (r.notionPage) try { await require('./notion').call(`/pages/${r.notionPage}`, { method: 'PATCH', body: { archived: true } }); } catch (e) { return { ok: true, msg: 'Removed here; Notion said no, so remove its row there by hand.' }; }
  store.log('intake.undo', {}); onView(view()); return { ok: true };
}
function forget(kind, key) { const al = aliases(); if (al[kind]) delete al[kind][key]; store.set('intake.aliases', al); onView(view()); return { ok: true }; }

// ---------- Notion: a Drops table under the clan hub page ----------
const hubPage = () => config.get().clan?.notion?.hubPage || '00000000000000000000000000000001';
async function makeTable() {
  const notion = require('./notion');
  const db = await notion.call('/databases', { method: 'POST', body: {
    parent: { type: 'page_id', page_id: hubPage() }, title: [{ type: 'text', text: { content: 'Drops' } }],
    properties: { Drop: { title: {} }, Member: { rich_text: {} }, Item: { rich_text: {} }, Boss: { rich_text: {} }, KC: { number: {} }, Value: { number: { format: 'number_with_commas' } },
      Source: { select: { options: [{ name: 'Discord' }, { name: 'Picture' }, { name: 'Paste' }] } }, Saved: { select: { options: [{ name: 'Auto' }, { name: 'Reviewed' }, { name: 'Fixed' }] } },
      Confidence: { number: { format: 'percent' } }, Date: { date: {} }, Link: { url: {} } } } });
  config.save({ intake: { notionDb: db.id } });
  for (const r of store.get('intake.saved', [])) if (!r.notionPage) r.notion = 'pending';
  push(); onView(view()); return { ok: true };
}
let pushing = false;
async function push() {
  const c = cfg(); if (pushing || !c.notion || !c.notionDb || !config.secret('notion')) return;
  pushing = true;
  try {
    const notion = require('./notion'), s = store.get('intake.saved', []);
    for (const r of s.filter(x => x.notion === 'pending').slice(0, 25).reverse()) {
      const p = plainOf(r), firstConf = r.firstConf ?? r.conf;
      const t = (v) => ({ rich_text: notion.rich(String(v || ''), { links: false }) });
      try {
        const page = await notion.call('/pages', { method: 'POST', body: { parent: { database_id: c.notionDb }, properties: {
          Drop: { title: notion.rich(`${p.who || 'Someone'}: ${p.item}`, { links: false }) }, Member: t(p.who), Item: t(p.item), Boss: t(p.boss),
          KC: { number: p.kc }, Value: { number: p.value }, Source: { select: { name: r.source.kind === 'paste' ? 'Paste' : r.source.kind === 'picture' ? 'Picture' : 'Discord' } },
          Saved: { select: { name: r.status === 'auto' ? 'Auto' : r.status === 'fixed' ? 'Fixed' : 'Reviewed' } }, Confidence: { number: Math.round(firstConf) / 100 },
          Date: { date: { start: new Date(r.source.at || r.at).toISOString() } }, Link: { url: r.source.url || null } } } });
        r.notionPage = page.id; r.notion = 'done';
      } catch (e) { r.notion = e.status === 404 || e.status === 400 ? 'error' : 'pending'; r.notionErr = String(e.message).slice(0, 160); if (e.code === 'nokey') break; }
      await new Promise(res => setTimeout(res, 350));
    }
    store.set('intake.saved', s);
  } finally { pushing = false; }
  onView(view());
}

// ---------- what the panel shows ----------
function view() {
  const c = cfg(), d = store.get('intake.days', {}), since = new Date(Date.now() - 6 * DAY).toISOString().slice(0, 10), wk = { read: 0, auto: 0, reviewed: 0, fixed: 0, skipped: 0, ms: 0 };
  for (const [k, x] of Object.entries(d)) if (k >= since) for (const f of Object.keys(wk)) wk[f] += x[f] || 0;
  const saved = store.get('intake.saved', []);
  const week = saved.filter(r => r.savedAt > Date.now() - 7 * DAY);
  const confs = [...store.get('intake.queue', []), ...week].map(r => r.firstConf ?? r.conf);
  const al = aliases();
  return { on: c.on, threshold: c.threshold, channels: c.channels, pictures: c.pictures, notion: c.notion, notionDb: !!c.notionDb, notionKey: !!config.secret('notion'),
    queue: store.get('intake.queue', []), saved: saved.slice(0, 8), savedWeek: week.length, week: wk, confs,
    notionErr: saved.find(r => r.notion === 'error')?.notionErr || null, notionPending: saved.filter(r => r.notion === 'pending').length,
    aliases: [...Object.entries(al.who).map(([k, v]) => ({ kind: 'who', key: k, from: v?.from || k, to: v?.to || v })), ...Object.entries(al.item).map(([k, v]) => ({ kind: 'item', key: k, from: `"${k}"`, to: v }))] };
}
function setRules(a) {
  const m = {};
  if (typeof a.on === 'boolean') m.on = a.on;
  if (Number.isFinite(+a.threshold)) m.threshold = Math.max(50, Math.min(100, Math.round(+a.threshold / 5) * 5));
  if (Array.isArray(a.channels)) m.channels = a.channels.map(x => String(x).replace(/^#/, '').slice(0, 60)).filter(Boolean).slice(0, 20);
  if (typeof a.pictures === 'boolean') m.pictures = a.pictures;
  if (typeof a.notion === 'boolean') m.notion = a.notion;
  config.save({ intake: m }); if (m.notion) push(); onView(view()); return view();
}

function start(cb, getRoster) {
  onView = cb; roster = () => (getRoster() || []).filter(Boolean);
  for (const r of store.get('intake.queue', [])) if (r.firstConf == null) r.firstConf = r.conf;
  onView(view()); setTimeout(push, 30e3); return setInterval(push, 5 * 60e3);
}
module.exports = { start, view, fromDiscord, fromPaste, review, undo, forget, makeTable, setRules, push, _fieldsFor: fieldsFor, _fromFileName: fromFileName, _setRoster: (f) => { roster = f; } };
