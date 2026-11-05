const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const version = read('sw.js').match(/vdoh-v(\d+)/)[1];

test('footer shows the release number and the copyright notice on generated pages', () => {
  for (const f of ['index.html', 'p/dlinnyj-vydoh/index.html', 't/trevoga/index.html', 'moe/index.html']) {
    const html = read(f);
    assert.ok(html.includes(`<p class="ver">Версия v.${version}</p>`), f);
    assert.ok(html.includes('© 2026 «Вдох», <a href="https://vdoh.greendiz.ru/">vdoh.greendiz.ru</a>. Копирование без согласия автора запрещено.</p>'), f);
  }
});

test('install buttons are hidden when the app runs standalone', () => {
  const html = read('index.html'), css = read('css/style.css');
  assert.equal((html.match(/data-install/g) || []).length, 2);
  assert.match(css, /@media \(display-mode: standalone\)[^{]*\{\s*\[data-install\]\s*\{\s*display:\s*none/);
  assert.match(css, /\.standalone \[data-install\]\s*\{\s*display:\s*none/);
  assert.ok(html.includes("if (navigator.standalone) document.documentElement.classList.add('standalone');"));
});

test('hotlink protection covers images and audio, keeps empty referers and search engines', () => {
  const ht = read('.htaccess');
  assert.match(ht, /REQUEST_URI\} \\\.\(\?:png\|jpe\?g\|webp\|gif\|svg\|mp3\)\$ \[NC\]/);
  assert.match(ht, /HTTP_REFERER\} !\^\$\n/);
  for (const host of ['greendiz', 'google', 'yandex', 'bing', 'ya\\\\.ru']) assert.ok(new RegExp(`HTTP_REFERER[^\\n]*${host}`).test(ht), host);
  assert.doesNotMatch(ht, /User-Agent/i);
  assert.match(read('robots.txt'), /User-agent: \*\nAllow: \//);
});
