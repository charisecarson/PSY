const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '../..');
const SLUGS = ['malenkij-kontakt', 'bezopasnoe-mesto', 'protivopolozhnoe-dejstvie', 'tri-horoshih-momenta', 'stop-kadr', 'plan-priyatnyh-del', 'temperaturnaya-perezagruzka'];
const IDS = ['contact', 'safe', 'opposite', 'good3', 'stopframe', 'pleasant', 'temp'];
const MOE = ['good3_', 'pleasant_', 'contact'];

const files = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['tools', 'node_modules', '.git'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) files(p, out); else if (/\.(html|js|xml|json)$/.test(e.name)) out.push(p);
  }
  return out;
};

test('removed practices have no pages, images or saved-material sections', () => {
  for (const slug of SLUGS) {
    assert.equal(fs.existsSync(path.join(root, 'p', slug)), false, slug);
    assert.equal(fs.existsSync(path.join(root, 'img/og', slug + '.png')), false, slug);
  }
  for (const group of MOE) assert.equal(fs.existsSync(path.join(root, 'moe/saved', group)), false, group);
});

test('nothing in the site refers to removed practice addresses', () => {
  for (const file of files(root)) {
    const text = fs.readFileSync(file, 'utf8');
    for (const slug of SLUGS) assert.equal(text.includes(slug), false, `${path.relative(root, file)}: ${slug}`);
    for (const group of MOE) assert.equal(text.includes(`/moe/saved/${group}/`), false, `${path.relative(root, file)}: ${group}`);
  }
});

test('removed practices are gone from the data', () => {
  const ctx = { SHOW_DRAFTS: true }; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/data.js'), 'utf8') + ';this.ids=PRACTICES.map(p => p.id);this.byId=byId;this.bySlug=bySlug;this.prio=PRACTICE_PRIORITIES;this.short=SHORT;this.words=SEARCH_WORDS;this.glyph=GLYPH;this.shelves=EXTRA_SHELVES;', ctx);
  for (const id of IDS) {
    assert.equal(ctx.ids.includes(id), false, id);
    for (const map of ['byId', 'prio', 'short', 'words', 'glyph', 'shelves']) assert.equal(Object.hasOwn(ctx[map], id), false, `${map}.${id}`);
  }
  for (const slug of SLUGS) assert.equal(Object.hasOwn(ctx.bySlug, slug), false, slug);
});

test('every practice id used in recommendations exists', () => {
  const ctx = { SHOW_DRAFTS: true }; vm.createContext(ctx);
  const data = fs.readFileSync(path.join(root, 'js/data.js'), 'utf8');
  vm.runInContext(data + ';this.ids=new Set(PRACTICES.map(p => p.id));', ctx);
  const used = [...data.matchAll(/\brec: \[([^\]]*)\]/g)].flatMap(m => [...m[1].matchAll(/'([a-z0-9]+)'/g)].map(x => x[1]));
  const flowRecs = [...data.matchAll(/recs: \[\[(.*?)\]\] \}/g)].flatMap(m => [...m[1].matchAll(/'([a-z0-9]+)', '/g)].map(x => x[1]));
  assert(used.length > 0);
  for (const id of [...used, ...flowRecs]) assert(ctx.ids.has(id), id);
});
