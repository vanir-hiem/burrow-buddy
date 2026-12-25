// The clan editor's saves, on a stand-in for Notion that keeps a page with rules and tables and notes every write. No name or rule in here is real.
const test = require('node:test'), assert = require('node:assert/strict');
const stub = (file, exports) => { const f = require.resolve(file); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
let first = {}, cfg = { clan: {} }, mem = {}, page, wrote, fail, gate, ids = 0;
const plainRich = (r) => r.map((x) => x.text.content).join('');
const write = (what, apply) => { if (fail(what)) throw new Error('Notion did not answer.'); wrote.push(what); apply(); if (fail(`after ${what}`)) throw new Error('Notion did not answer.'); };
stub('../src/core/config', { get: () => cfg, save: (p) => { cfg.clan = { ...cfg.clan, ...p.clan }; }, secret: (k) => (k === 'notion' && cfg.key ? 'x' : '') });
stub('../src/core/store', { get: (k, d) => (k in mem ? mem[k] : d), set: (k, v) => { mem[k] = v; }, log() {} });
stub('../src/core/notion', {
  rich: (t) => [{ type: 'text', text: { content: t } }], plain: () => '', queryDb: async () => { if (fail('read')) throw new Error('Notion did not answer.'); return []; }, pageEdited: async () => `${++ids}`,
  readPage: async () => { const now = page.map((x) => ({ ...x, rows: x.rows?.map((r) => ({ ...r })) })); await gate; return now; },
  setText: async (n, t) => write(`set ${n.text} > ${t}`, () => { page.find((x) => x.id === n.id).text = t; }),
  removeBlock: async (id) => { const n = page.find((x) => x.id === id), t = page.find((x) => x.rows?.some((r) => r.id === id)); write(`remove ${n?.text ?? 'row'}`, () => { if (n) page.splice(page.indexOf(n), 1); else t.rows = t.rows.filter((r) => r.id !== id); }); },
  appendAfter: async (_p, after, b) => { const t = plainRich(b.numbered_list_item.rich_text), id = `n${++ids}`; if (after && !page.some((x) => x.id === after)) throw new Error('That block is gone.'); write(`add ${t}`, () => page.splice(after ? page.findIndex((x) => x.id === after) + 1 : page.length, 0, rule(t, id))); return { results: [{ id }] }; },
  setRow: async (row, cells) => write(`row ${cells.join('/')}`, () => { for (const t of page) for (const r of t.rows || []) if (r.id === row.id) r.cells = cells; }),
  addRow: async (id, cells) => write(`new row ${cells.join('/')}`, () => page.find((x) => x.id === id).rows.push({ id: `r${++ids}`, cells }))
});
const rule = (text, id = `n${++ids}`) => ({ id, type: 'numbered_list_item', text, path: ['Rules', ''] }), table = (h2, h3, rows) => ({ id: `t${++ids}`, type: 'table', path: [h2, h3], rows: rows.map((cells) => ({ id: `r${++ids}`, cells })) });
const hub = require('../src/watchers/hub'), rules = () => page.filter((x) => x.type === 'numbered_list_item').map((x) => x.text), waiting = () => mem['hub.rulesPending'] || [], words = () => waiting().map(({ was, text }) => ({ was, text }));
const save = (...rows) => hub.edit('rules', { rules: rows.map(([was, text]) => ({ id: first[was] || '', was, text })) });
async function fresh(list = ['One', 'Two', 'Three']) {
  cfg = { key: true, clan: {} }; mem = {}; wrote = []; fail = () => false; gate = null;
  page = [...list.map((t) => rule(t)), table('Overview', '', [['h', 'h'], ['World', '1'], ['Chat', 'x']]), table('Ranks', 'Clan ranks', [['h', 'h'], ['Jade', 'two months'], ['Opal', 'new']])]; await hub.tick(true); first = Object.fromEntries(page.filter((x) => x.text).map((x) => [x.text, x.id]));
}

test('remove a rule, save, and the old form comes again: nothing else is removed or changed', async () => {
  await fresh(); const form = [['One', ''], ['Two', 'Two'], ['Three', 'Three']];
  const r = await save(...form); assert.deepEqual([r.ok, r.rows], [true, [true, true, true]]); assert.deepEqual(rules(), ['Two', 'Three']);
  await save(...form); assert.deepEqual(rules(), ['Two', 'Three']); assert.deepEqual(wrote, ['remove One']); assert.deepEqual(words(), [{ was: 'One', text: '' }], 'it waits for Discord once');
});
test('add a rule, save, fix a typo, save: one rule, spelled right', async () => {
  await fresh(); const all = [['One', 'One'], ['Two', 'Two'], ['Three', 'Three']];
  await save(...all, ['', 'Fuor']); await save(...all, ['Fuor', 'Four']); assert.deepEqual(rules(), ['One', 'Two', 'Three', 'Four']); assert.deepEqual(wrote, ['add Fuor', 'set Fuor > Four']);
  await save(...all, ['', 'Four']); assert.deepEqual(rules(), ['One', 'Two', 'Three', 'Four'], 'an add whose answer got lost is not made again');
});
test('the last rule goes and a new one comes in one save', async () => { await fresh(); const r = await save(['One', 'One'], ['Two', 'Two'], ['Three', ''], ['', 'Four']); assert.equal(r.ok, true); assert.deepEqual(rules(), ['One', 'Two', 'Four']); });
test('a save that stops half-way says what was saved, and only the rest is made the next time', async () => {
  await fresh(); fail = (w) => w === 'set Two > 2'; const r = await save(['One', '1'], ['Two', '2'], ['Three', ''], ['', 'Four']);
  assert.deepEqual([r.ok, r.notion, r.rows], [false, 'partly', [true, false, false, false]]); assert.match(r.notes.join(' '), /^Saved: "1"\. Not saved yet: "2", without "Three", "Four"\. Notion did not answer\. Press Save to try the rest again\.$/); assert.deepEqual(words(), [{ was: 'One', text: '1' }]);
  fail = () => false; const again = await save(['1', '1'], ['Two', '2'], ['Three', ''], ['', 'Four']); assert.equal(again.ok, true); assert.deepEqual(rules(), ['1', '2', 'Four']); assert.equal(waiting().length, 4);
});
test('Notion did it but its answer got lost, and it stayed away: nothing is written on an old copy, and nothing twice', async () => {
  await fresh(); let away = false; fail = (w) => { if (w === 'after add Four') away = true; return away; }; const form = [['One', 'One'], ['Two', 'Two'], ['Three', 'Three'], ['', 'Four']];
  assert.equal((await save(...form)).rows[3], false); const r = await save(...form); assert.equal(r.ok, false); assert.match(r.msg, /could not be reached/i);
  fail = () => false; assert.equal((await save(...form)).ok, true); assert.deepEqual(rules(), ['One', 'Two', 'Three', 'Four']); assert.deepEqual(wrote, ['add Four']); assert.equal(waiting().length, 1);
});
test('a rule that was changed in Notion meanwhile is left alone and named', async () => {
  await fresh(); page[0].text = 'Uno'; await hub.tick(true); const r = await save(['One', '1'], ['Two', 'Two'], ['Three', 'Three']); assert.deepEqual([r.ok, r.rows], [false, [false, true, true]]); assert.match(r.notes.join(' '), /meanwhile, so they were left alone: "One"/); assert.deepEqual(rules(), ['Uno', 'Two', 'Three']);
});
test('a save waits for a reading that already runs, so the next one never works on rows from before it', async () => {
  await fresh(); let open; gate = new Promise((r) => { open = r; }); const reading = hub.tick(true); await new Promise((r) => setTimeout(r, 5)); const facts = [['World', '1'], ['Chat', 'x'], ['New', 'line']];
  const saving = hub.edit('basics', { facts }); await new Promise((r) => setTimeout(r, 5)); gate = null; open(); await Promise.all([reading, saving]);
  await hub.edit('basics', { facts }); assert.deepEqual(wrote, ['new row New/line']);
});
test('gem ranks: changed and changed back leaves nothing wrong waiting for Discord', async () => {
  await fresh(); page.push(table('IDs', '', [['Role', 'Role ID', 'Emoji'], ['Jade', 'role-1', '']])); await hub.tick(true); const go = (was, what) => hub.edit('ranks', { ranks: [{ id: 'jade', name: 'Jade', was, what, how: '' }] }); await go('two months', 'three months'); await go('three months', 'two months');
  assert.deepEqual(Object.values(mem['hub.discordPending']).map((x) => x.text), ['two months']); assert.deepEqual(wrote, ['row Jade/three months', 'row Jade/two months']);
});
test('without a key the rules stay in the app', async () => { await fresh(); cfg.key = false; const r = await save(['One', '1'], ['', 'Two']); assert.deepEqual([r.ok, r.notion, r.rows], [true, 'nokey', [true, true]]); assert.deepEqual(cfg.clan.overrides.rules, ['1', 'Two']); });

// The window as the page keeps it: each row with its block in Notion and what it was, and what the answer of a save makes of them
const open = () => hub._derive(page).rules.map((t, i) => ({ id: hub._derive(page).ruleIds?.[i] || '', was: t, text: t }));
const press = async (form) => { const sent = form.map((x) => ({ ...x })), r = await hub.edit('rules', { rules: sent }); (r.rows || []).forEach((ok, i) => { form[i].id = r.ids?.[i] || ''; if (ok) form[i].was = sent[i].text; }); for (const x of [...form]) if (!x.was && !x.text && (x.off || !x.id)) form.splice(form.indexOf(x), 1); return r; };
const discord = (before) => hub._patchRules(before.map((t, i) => `${i + 1}. ${t}`).join('\n'), waiting()).content.split('\n').map((l) => l.replace(/^\d+\. /, ''));

test('what waits for Discord, applied in order, gives what Notion holds', async () => {
  const start = ['One', 'Two', 'Three'];
  await fresh(); let form = open(); for (const t of ['B', 'One', 'B']) { form[0].text = t; await press(form); } assert.deepEqual(rules(), ['B', 'Two', 'Three']); assert.deepEqual(discord(start), rules(), 'there, back and there again');
  await fresh(); form = open(); for (const t of ['X', '', 'X']) { if (t) form.push({ id: '', was: '', text: t }); else form.at(-1).text = ''; await press(form); } assert.deepEqual(rules(), [...start, 'X']); assert.deepEqual(discord(start), rules(), 'added, removed, added');
  await fresh(); form = open(); form[0].text = 'Two'; form[1].text = 'One'; await press(form); assert.deepEqual(rules(), ['Two', 'One', 'Three']); assert.deepEqual(discord(start), rules(), 'two rules swapped in one save');
  form[0].text = 'One'; form[1].text = 'Four'; await press(form); assert.deepEqual(discord(start), ['One', 'Four', 'Three'], 'and then words that move up');
  await fresh(['Be kind to all', 'Be kind']); form = open(); form[1].text = 'Be nice'; await press(form); assert.deepEqual(discord(['Be kind to all', 'Be kind']), rules(), 'words that begin another rule');
});
test('removing a rule that was reworded in Notion meanwhile is named, and nothing waits for it', async () => {
  await fresh(); const form = open(); page[0].text = 'Uno'; await hub.tick(true); form[0].text = ''; const r = await press(form);
  assert.deepEqual([r.ok, r.rows], [false, [false, true, true]]); assert.match(r.notes.join(' '), /"One"/); assert.deepEqual(rules(), ['Uno', 'Two', 'Three']); assert.deepEqual(waiting(), []);
  await fresh(); const old = open(); page.shift(); await hub.tick(true); old[0].text = ''; assert.equal((await press(old)).ok, true, 'one that is gone altogether is what was asked');
});
test('an empty rule is filled where it stands, stays when nobody touches it, and can be removed', async () => {
  await fresh(['One', '', 'Three']); let form = open(); form[0].text = '1'; await press(form); assert.deepEqual(rules(), ['1', '', 'Three']); assert.equal(form.length, 3); form[1].text = 'Two'; await press(form); assert.deepEqual(rules(), ['1', 'Two', 'Three']);
  await fresh(['One', '', 'Three']); form = open(); form[1].off = true; assert.equal((await press(form)).ok, true); assert.deepEqual(rules(), ['One', 'Three']); assert.deepEqual(waiting(), []);
});
test('of two rules with the same words the one that was edited changes', async () => { await fresh(['Same', 'Same']); const form = open(); form[0].text = 'Other'; await press(form); assert.deepEqual(rules(), ['Other', 'Same']); });
test('an empty list in Notion gets every rule, also after a stop half-way, and the old ones are not new for Discord', async () => {
  await fresh([]); const form = ['One', 'Two', 'Three'].map((t) => ({ id: '', was: t, text: t })); fail = (w) => w === 'add Two'; const r = await press(form); assert.deepEqual(r.rows, [true, false, false]); assert.match(r.notes.join(' '), /Not saved yet: "Two", "Three"/); assert.doesNotMatch(r.notes.join(' '), /meanwhile/);
  fail = () => false; assert.equal((await press(form)).ok, true); assert.deepEqual(rules(), ['One', 'Two', 'Three']); assert.deepEqual(waiting(), []);
});
test("the built-in rules in a window from before the first reading are not added to Notion's own", async () => { await fresh(); const r = await press([{ id: '', was: 'Built in', text: 'Built in' }, { id: '', was: 'Old', text: 'New' }]); assert.deepEqual(r.rows, [true, false]); assert.deepEqual(rules(), ['One', 'Two', 'Three']); });
test('many saves by chance, some of them cut off and sent again: Notion has what the window says, and Discord gets the same', async () => {
  let seed = 7; const dice = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; }, WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'];
  for (let round = 0; round < 150; round++) {
    const start = WORDS.slice(0, 3); await fresh(); const form = open();
    for (let s = 0; s < 5; s++) {
      for (let k = 0; k <= dice(3); k++) { const spare = WORDS.filter((w) => !form.some((x) => x.text === w)), x = form[dice(form.length || 1)], what = dice(4); if (what === 0 && spare.length) form.push({ id: '', was: '', text: spare[dice(spare.length)] }); else if (what === 1 && x && form.filter((y) => y.text).length > 1) x.text = ''; else if (what === 2 && form.length > 1) [form[0].text, form[1].text] = [form[1].text, form[0].text]; else if (x && spare.length) x.text = spare[dice(spare.length)]; }
      const want = form.map((x) => x.text).filter(Boolean); let n = dice(4); const after = dice(2); if (dice(3) === 0) fail = (w) => /^after/.test(w) === !!after && !/read/.test(w) && n-- === 0;
      for (let i = 0; i < 4 && !(await press(form)).ok; i++) fail = () => false; fail = () => false;
      assert.deepEqual(rules(), want, `Notion, round ${round}`); assert.deepEqual(discord(start), want, `Discord, round ${round}`);
    }
  }
});
