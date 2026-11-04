const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '../..');
const version = fs.readFileSync(path.join(root, 'sw.js'), 'utf8').match(/vdoh-v(\d+)/)[1];
const context = {};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, 'js/data.js'), 'utf8') + ';this.data={PRACTICES,TESTS,ARTICLES};', context);
const d = context.data;
const routes = [...d.PRACTICES.map(p => `/p/${p.slug}/`), ...Object.values(d.TESTS).map(t => `/t/${t.slug}/`), ...d.ARTICLES.map(a => `/a/${a.slug}/`)];
const read = route => fs.readFileSync(path.join(root, route, 'index.html'), 'utf8');
const visible = html => html.replace(/<template\b[^>]*>[\s\S]*?<\/template>/g, '');
test('all generated canonical pages have readable content and valid CSP/structured data', () => {
  for (const route of routes) {
    const html = read(route), actual = visible(html);
    assert.match(actual, /<h1\b/);
    assert.ok(actual.includes(`rel="canonical" href="https://vdoh.greendiz.ru${route}"`), route);
    assert.match(actual, /name="description" content="[^"]+"/);
    assert.equal((actual.match(/id="themeToggle"/g) || []).length, 1);
    assert.equal((actual.match(/id="burger"/g) || []).length, 1);
    assert.equal((actual.match(/id="globalSound"/g) || []).length, 1);
    assert.match(actual, /href="\/moe\/"/);
    assert.match(actual, /<a class="menu-mine" href="\/moe\/" data-mine/);
    assert.match(actual, /href="\/#practices"/);
    assert.match(actual, /id="menu" aria-hidden="true" inert/);
    assert.ok(actual.includes(`src="/js/header.js?v=${version}"`));
    if (route.startsWith('/p/')) {
      assert.match(actual, /data-static-fav/);
      assert.match(actual, /data-static-hide/);
      assert.match(actual, /data-static-share/);
      assert.ok(actual.includes(`src="/js/practice-page.js?v=${version}"`));
      const why = actual.indexOf('<details class="why">');
      if (why >= 0) assert.ok(why > actual.indexOf(' data-launch'), route);
      assert.doesNotMatch(actual, /<details class="why" open/);
    }
    for (const m of actual.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (m[1].includes('application/ld+json')) JSON.parse(m[2]);
      else if (!m[1].includes('src=')) assert.ok(actual.includes('sha256-' + crypto.createHash('sha256').update(m[2]).digest('base64')), route);
    }
    if (/^\/[pt]\//.test(route)) {
      assert.match(actual, /data-launch/);
      assert.ok(actual.includes(`src="/js/entry.js?v=${version}"`));
      assert.match(html, /<template id="app-template"/);
      assert.ok(html.includes(`data-scripts="/js/audio.js?v=${version} /js/data.js?v=${version} /js/app.js?v=${version}"`));
    }
  }
});
test('every material is reachable by a normal link in initial HTML', () => {
  const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const route of routes) assert.ok(home.includes(`href="${route}"`), route);
  const practice = visible(read('/p/dlinnyj-vydoh/'));
  assert.doesNotMatch(practice, /<details class="hidden-list"><summary>Все практики/);
});
test('4–7–8 has a separate SEO description while the practice keeps its short description', () => {
  const practice = d.PRACTICES.find(p => p.id === 'relax');
  const html = visible(read('/p/dyhanie-4-7-8/'));
  assert.equal(practice.desc, 'Помогает уснуть');
  assert.equal(practice.seoDesc, 'Дыхание 4–7–8 с подсказками: вдох на 4 счёта, пауза на 7 и выдох на 8. Короткая практика перед сном, без регистрации.');
  assert.ok(html.includes(`name="description" content="${practice.seoDesc}"`));
  assert.ok(html.includes(`property="og:description" content="${practice.seoDesc}"`));
  assert.ok(html.includes(`<p class="sh-lead">${practice.desc}</p>`));
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)[1]);
  assert.equal(schema.description, practice.desc);
});
test('application scripts and styles resolve from nested routes to the site root', () => {
  const html = read('/p/dlinnyj-vydoh/');
  for (const m of html.matchAll(/(?:href|src)="([^"]*\.(?:js|css)[^"]*)"/g)) {
    assert.ok(m[1].startsWith('/'), m[1]);
    assert.ok(fs.existsSync(path.join(root, new URL(m[1], 'https://vdoh.test').pathname)));
  }
});
test('generation is repeatable without growing templates or catalogs', () => {
  const files = ['index.html', 'sw.js', 'moe/index.html', ...routes.map(r => `${r}index.html`)];
  const isolated = fs.mkdtempSync(path.join(root, 'tools/.pages-check-'));
  try {
    for (const file of [...files, 'js/app.js', 'js/data.js', 'tools/build-pages.js']) {
      const target = path.join(isolated, file); fs.mkdirSync(path.dirname(target), {recursive:true}); fs.copyFileSync(path.join(root,file),target);
    }
    const hash = () => files.map(f => crypto.createHash('sha256').update(fs.readFileSync(path.join(isolated, f))).digest('hex'));
    const before = hash();
    execFileSync(process.execPath, ['tools/build-pages.js', 'https://vdoh.greendiz.ru'], { cwd: isolated });
    assert.deepEqual(hash(), before);
  } finally { fs.rmSync(isolated, {recursive:true,force:true}); }
});


