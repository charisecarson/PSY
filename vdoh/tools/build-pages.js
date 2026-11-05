
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const VER = (fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/vdoh-v(\d+)/) || [0, '1'])[1];
const SITE = (process.argv[2] || 'https://YOUR-DOMAIN').replace(/\/+$/, '');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8') + ';this.D={PRACTICES,TESTS,TEST_ORDER,GLYPH,TEST_GLYPH,DO,SLUG_ALIAS,ARTICLES,FEEL_WHY,SHELF_GLYPH,CHECKUPS,BEDTIME,ALL_PREVIEW_COUNT,sortPractices};', ctx);
const { PRACTICES, TESTS, TEST_ORDER, GLYPH, TEST_GLYPH, DO, SLUG_ALIAS, ARTICLES, FEEL_WHY, SHELF_GLYPH, CHECKUPS, BEDTIME, ALL_PREVIEW_COUNT, sortPractices } = ctx.D;
const KIND = Object.fromEntries(DO.map(d => [d[0], d[1]]));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const min = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'минута' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'минуты' : 'минут'}`;

const orderedPractices = sortPractices(PRACTICES);
const topFeel = feel => (Object.entries(feel || {}).sort((a, b) => b[1] - a[1])[0] || [])[0];
const seoTitle = p => { if (p.seoTitle) return p.seoTitle; const w = FEEL_WHY[topFeel(p.feel)]; const t = w ? `${p.title}: что делать, ${w}` : p.title; return t.length > 62 ? p.title : t; };

const words = s => new Set((s.toLowerCase().match(/[а-яёa-z]+/g) || []));
const overlap = (a, b) => { const wa = words(a), wb = words(b); if (!wa.size) return 1; let n = 0; wa.forEach(w => wb.has(w) && n++); return n / wa.size; };
const seoDesc = p => {
  if (p.seoDesc) return p.seoDesc;
  const sentence = (p.why || '').split(/(?<=[.!?])\s+/).filter(Boolean).find(s => overlap(s, p.desc) < 0.3);
  const full = sentence ? `${p.desc} ${sentence}` : p.desc; return full.length > 200 ? p.desc : full;
};

const idx = path.join(ROOT, 'index.html');
let appHTML = fs.readFileSync(idx, 'utf8').replace(/(href|src)="(css\/|js\/|fonts\/|img\/|manifest\.json|icon-|apple-touch-icon)/g, '$1="/$2');
appHTML = appHTML.replace(/(\/?css\/style\.css|\/?js\/(?:audio|data|app)\.js)(\?v=\d+)?"/g, `$1?v=${VER}"`);
appHTML = appHTML.replace(/(<p class="ver">Версия v\.)\d+/, `$1${VER}`);
const appSource = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
const previewContext = {};
vm.createContext(previewContext);
vm.runInContext(appSource.slice(appSource.indexOf('  const ICON ='), appSource.indexOf('  const Players =')) + ';this.preview={ICON,CHARACTER,HEART};', previewContext);
const { ICON, CHARACTER, HEART } = previewContext.preview;
const heroPreview = `<div class="bp" aria-hidden="true"><div class="bp-stage"><svg viewBox="0 0 240 240"><defs><clipPath id="hero-preview"><circle cx="120" cy="120" r="111"/></clipPath></defs><circle class="bp-disc" cx="120" cy="120" r="70"/><circle class="bp-guide" cx="120" cy="120" r="112"/><g clip-path="url(#hero-preview)">${CHARACTER}</g></svg></div><div class="bp-text"><span class="bp-phase"></span><span class="bp-count"></span><span class="bp-hint"></span></div><div class="bp-controls"><span class="icon-btn tog">${ICON.sound}</span><span class="icon-btn big">${ICON.pause}</span><span class="icon-btn">${ICON.sliders}</span></div></div>`;
appHTML = appHTML.replace(/<div id="heroPlayer">[\s\S]*?(?=\s*<div class="hero-cta">)/, `<div id="heroPlayer">${heroPreview}</div>`);
const svg = (inner, vb = '0 0 56 56') => `<svg class="glyph" viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
const card = p => `<li><a class="pcard" href="/p/${p.slug}/" data-open="${p.id}">${svg(GLYPH[p.id] || GLYPH.exhale)}<span class="pcard-title">${esc(p.title)}</span><span class="pcard-desc">${esc(p.short || p.desc)}</span><span class="pcard-meta"><span>${esc(p.durationLabel || `${p.min} мин`)}</span>${p.quiet ? '<span class="q">незаметно</span>' : ''}</span></a></li>`;
const shelves = [{ key: 'all', title: 'Все', list: orderedPractices }, { key: 'tests', title: 'Тесты', list: [...CHECKUPS, ...TEST_ORDER] }, { key: 'sleep', title: 'Перед сном', list: BEDTIME.map(id => PRACTICES.find(p => p.id === id)) }, ...DO.map(([key, title]) => ({ key, title, list: PRACTICES.filter(p => p.kind === key || (p.shelves || []).includes(key)) })).filter(s => s.list.length)];
const shelfHTML = `<div class="tabs" role="tablist" aria-label="Полки с практиками">${shelves.map(s => `<button class="tab" type="button" role="tab" id="tab-${s.key}" aria-selected="${s.key === 'all'}" aria-controls="shelfPanel" data-shelf="${s.key}">${svg(SHELF_GLYPH[s.key] || SHELF_GLYPH.start)}<span>${esc(s.title)}</span><i>${s.list.length}</i></button>`).join('')}</div><div class="folder" id="shelfPanel" role="tabpanel" aria-labelledby="tab-all"><ul class="grid-res">${orderedPractices.slice(0, ALL_PREVIEW_COUNT).map(card).join('')}</ul>${PRACTICES.length > ALL_PREVIEW_COUNT ? '<div class="shelf-more"><button class="btn btn-ghost" type="button" data-all-more>Загрузить ещё</button></div>' : ''}</div>`;
appHTML = appHTML.replace(/(<div class="shelves" id="shelves">)[\s\S]*?<\/div>(?=\s*<details class="hidden-list")/, `$1${shelfHTML}</div>`);
const articleCards = ARTICLES.map(a => `<li><a class="acard" href="/a/${a.slug}/" data-article="${a.slug}">${svg(a.glyph)}<span class="acard-t">${esc(a.title)}</span><span class="acard-l">${esc(a.lead)}</span><span class="pcard-meta"><span>${a.min} мин чтения</span></span></a></li>`).join('');
appHTML = appHTML.replace(/(<ul class="row arts" id="articleList">)[\s\S]*?<\/ul>/, `$1${articleCards}</ul>`);
const testLinks = TEST_ORDER.map(k => `<li><a href="/t/${TESTS[k].slug}/">${esc(TESTS[k].title)}</a></li>`).join('');
const catalog = `<noscript id="practice-catalog"><section class="sec"><div class="wrap"><h2 class="sec-h">Все практики</h2><ul class="howto">${orderedPractices.map(p => `<li><a href="/p/${p.slug}/">${esc(p.title)}</a></li>`).join('')}</ul><h2 class="sec-h">Тесты</h2><ul class="howto">${testLinks}</ul></div></section></noscript>`;
appHTML = appHTML.replace(/\s*<noscript id="practice-catalog">[\s\S]*?<\/noscript>/, '');
appHTML = appHTML.replace(/\s*<\/main>/, `\n    ${catalog}\n  </main>`);
const themeScript = appHTML.match(/<script>([\s\S]*?)<\/script>/)[1];
const themeHash = crypto.createHash('sha256').update(themeScript, 'utf8').digest('base64');
const originalChrome = appHTML.match(/<header class="top">[\s\S]*?(?=\s*<main id="main">)/)[0];
const sharedChrome = originalChrome.replace(/<!--[^]*?-->/g, '')
  .replace(/href="#top"/, 'href="/"')
  .replace(/href="#/g, 'href="/#')
  .replace(/<button([^>]*data-mine[^>]*)>([\s\S]*?)<\/button>/g, (_, attrs, body) => `<a${attrs.replace(/ type="button"/, '')} href="/moe/">${body}</a>`)
  .replace(/<button([^>]*data-sos[^>]*)>([\s\S]*?)<\/button>/g, (_, attrs, body) => `<a${attrs.replace(/ type="button"/, '')} href="/#sos">${body}</a>`)
  .replace(/<button([^>]*js-install[^>]*)>([\s\S]*?)<\/button>/g, (_, attrs, body) => `<a${attrs.replace(/ type="button"/, '').replace(' js-install', '')} href="/">${body}</a>`)
  .replace('id="menu" aria-hidden="true"', 'id="menu" aria-hidden="true" inert');
const appBody = appHTML.match(/<body>([\s\S]*?)<\/body>/)[1].replace(originalChrome, sharedChrome).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '').replace(/<!--[^]*?-->/g, '').replace(/[ \t]+$/gm, '');
const appTemplate = `<template id="app-template" data-scripts="/js/audio.js?v=${VER} /js/data.js?v=${VER} /js/app.js?v=${VER}">${appBody}</template>`;
fs.writeFileSync(idx, appHTML);

const mineHTML = appHTML.replace('<html lang="ru">', '<html lang="ru" class="mine-open">')
  .replace('<title>Вдох — практики саморегуляции и тесты состояния</title>', '<title>Моё — Вдох</title>')
  .replace(/(<meta name="description" content=")[^"]*("[^>]*>)/, '$1Сохранено на этом устройстве$2')
  .replace(/(<link rel="canonical" href=")[^"]*("[^>]*>)/, `$1${SITE}/moe/$2`)
  .replace(/(<meta property="og:title" content=")[^"]*("[^>]*>)/, '$1Моё — Вдох$2')
  .replace(/(<meta property="og:description" content=")[^"]*("[^>]*>)/, '$1Сохранено на этом устройстве$2')
  .replace(/(<meta property="og:url" content=")[^"]*("[^>]*>)/, `$1${SITE}/moe/$2`)
  .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
  .replace('<main id="main">', '<main id="main" hidden inert>')
  .replace('class="skip" href="#main"', 'class="skip" href="#minePage"')
  .replace('<main id="minePage" class="wrap mine-page" hidden></main>', '<main id="minePage" class="wrap mine-page"><h1 class="sh-h">Моё</h1></main>')
  .replace('<meta name="viewport"', '<meta name="robots" content="noindex,follow">\n  <meta name="viewport"');
fs.mkdirSync(path.join(ROOT, 'moe'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'moe/index.html'), mineHTML.replace(/(<meta http-equiv="Content-Security-Policy" content=")[^"]*("[^>]*>)/, `$1script-src 'self' 'sha256-${themeHash}'; object-src 'none'; base-uri 'none'$2`));

const mineRoutes = ['/moe/', ...['diary','history','saved','notes','data'].map(k => `/moe/${k}/`), '/moe/diary/new/', '/moe/diary/history/', '/moe/notes/new/', ...['future_','plan_','dump_','order_','draw_','thoughts','support_','timeout_','ifthen_','voice','letter','bodymap','values','wave','evening_','tasks'].map(k => `/moe/saved/${k}/`), ...['plan_','support_'].map(k => `/moe/saved/${k}/edit/`)];
for (const route of mineRoutes.slice(1)) {
  const dir = path.join(ROOT, route);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), mineHTML.replaceAll(SITE + '/moe/', SITE + route).replace(/(<meta http-equiv="Content-Security-Policy" content=")[^"]*("[^>]*>)/, `$1script-src 'self' 'sha256-${themeHash}'; object-src 'none'; base-uri 'none'$2`));
}

function page({ url, title, desc, img, kind, glyph, vb, body, cta, ctaHref, jsonld, interactive = false, related = '', practice = null }) {
  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="script-src 'self' 'sha256-${themeHash}'; object-src 'none'; base-uri 'none'">
  <title>${esc(title)} — Вдох</title>
  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="article">
  <meta property="og:locale" content="ru_RU">
  <meta property="og:site_name" content="Вдох">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${img}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#F4EFE6">
  <link rel="icon" href="/icon-192.png" type="image/png">
  <link rel="manifest" href="/manifest.json">
  <link rel="stylesheet" href="/css/style.css?v=${VER}">
  <script>${themeScript}</script>
  <script type="application/ld+json">${JSON.stringify(jsonld)}</script>
</head>
<body>
  ${sharedChrome}
  <main class="wrap static-page">
    <div class="cover" aria-hidden="true"><span class="cover-kind">${esc(kind)}</span><svg class="glyph" viewBox="${vb}">${glyph}</svg></div>
    <div class="cover-card"${practice ? ` data-practice="${esc(practice.id)}" data-title="${esc(practice.title)}"` : ''}>
      ${body}
      <div class="${practice ? 'cover-go' : 'sh-actions'}"><a class="btn btn-primary btn-wide" href="${ctaHref}"${interactive ? ' data-launch' : ''}>${esc(cta)}</a>
      ${practice ? `<button class="icon-btn" type="button" data-static-fav aria-pressed="false" aria-label="Добавить в избранное" disabled>${HEART}</button><button class="icon-btn" type="button" data-static-share aria-label="Поделиться практикой" disabled>${ICON.share}</button>` : '<a class="link-btn" href="../../#practices">Все практики</a>'}</div>
      ${practice && practice.why ? `<details class="why"><summary>Как и почему это работает</summary><p>${esc(practice.why)}</p></details>` : ''}
      ${practice ? '<div class="p-actions"><button class="link-btn" type="button" data-static-hide disabled>Не моё — не показывать в подборках</button></div><p class="sh-note" role="status" data-static-status hidden></p><div class="sh-actions"><a class="link-btn" href="/#practices">Все практики</a></div>' : ''}
      ${related}
    </div>
  </main>
  <script src="/js/header.js?v=${VER}" defer></script>
  ${practice ? `<script src="/js/practice-page.js?v=${VER}" defer></script>` : ''}
  ${interactive ? appTemplate + `\n  <script src="/js/entry.js?v=${VER}" defer></script>` : ''}
</body>
</html>
`.replace(/[ \t]+$/gm, '');
}
for (const d of ['p', 't', 'a']) fs.rmSync(path.join(ROOT, d), { recursive: true, force: true });
const urls = [SITE + '/'];
for (const p of PRACTICES) {
  const url = `${SITE}/p/${p.slug}/`;
  urls.push(url);
  const body = `<h1 class="sh-h">${esc(p.title)}</h1>
      <p class="sh-lead">${esc(p.desc)}</p>
      <div class="p-facts"><span class="tag">${esc(p.durationLabel || min(p.min))}</span>${p.quiet ? '<span class="tag">можно незаметно</span>' : '<span class="tag">лучше без свидетелей</span>'}</div>
      <h2 class="mini-h">Как делать</h2>
      <ul class="howto">${p.how.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${p.seoList ? `
      <h2 class="mini-h">${esc(p.seoList.h)}</h2>
      <ul class="howto">${p.seoList.items.map(([n, t]) => `<li><b>${esc(n)}.</b> ${esc(t)}</li>`).join('')}</ul>` : ''}`;
  const dir = path.join(ROOT, 'p', p.slug); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page({
    url, title: seoTitle(p), desc: seoDesc(p), img: `${SITE}/img/${p.ogImage || `og/${p.slug}.png`}`, kind: KIND[p.kind] || 'Практика',
    glyph: GLYPH[p.id], vb: '0 0 56 56', body, cta: 'Начать практику', ctaHref: `../../#p/${p.slug}`, interactive: true, practice: p,
    jsonld: { '@context': 'https://schema.org', '@type': 'HowTo', name: p.title, description: p.desc, inLanguage: 'ru', totalTime: p.durationSeconds ? `PT${p.durationSeconds}S` : `PT${p.min}M`, step: p.how.map(t => ({ '@type': 'HowToStep', text: t })) }
  }));
}
for (const k of TEST_ORDER) {
  const T = TESTS[k], url = `${SITE}/t/${T.slug}/`;
  urls.push(url);
  const body = `<h1 class="sh-h">${esc(T.title)}</h1>
      <p class="sh-lead">${esc(T.blurb)}</p>
      <div class="p-facts"><span class="tag">${esc(T.meta)}</span></div>
      <p class="sh-lead">${esc(T.source)} Тест не ставит диагноз и не заменяет специалиста. Ответы считаются прямо в браузере и никуда не отправляются.</p>`;
  const dir = path.join(ROOT, 't', T.slug); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page({
    url, title: T.title, desc: T.blurb, img: `${SITE}/img/og/${T.slug}.png`, kind: 'Проверить себя',
    glyph: TEST_GLYPH[k], vb: '0 0 76 76', body, cta: 'Пройти тест', ctaHref: `../../#t/${T.slug}`, interactive: true,
    jsonld: { '@context': 'https://schema.org', '@type': 'WebPage', name: T.title, description: T.blurb, inLanguage: 'ru' }
  }));
}
for (const a of ARTICLES) {
  const url = `${SITE}/a/${a.slug}/`;
  urls.push(url);
  const body = `<h1 class="sh-h">${esc(a.title)}</h1><p class="sh-lead">${esc(a.lead)}</p><div class="art-body">${a.body.map(([k, v]) => k === 'h' ? `<h2 class="art-h">${esc(v)}</h2>` : k === 'ul' ? `<ul class="art-ul">${v.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : k === 'note' ? `<p class="art-note">${esc(v)}</p>` : `<p>${esc(v)}</p>`).join('')}</div>`;
  const dir = path.join(ROOT, 'a', a.slug); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page({
    url, title: a.seoTitle || a.title, desc: a.seoDesc || a.lead, img: `${SITE}/img/og/${a.slug}.png`, kind: `${a.min} мин чтения`,
    glyph: a.glyph, vb: '0 0 56 56', body, cta: 'Все практики и тесты', ctaHref: '../../',
    jsonld: { '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.lead, inLanguage: 'ru', author: { '@type': 'Person', name: 'Анастасия' } }
  }));
}
for (const [from, to] of Object.entries(SLUG_ALIAS || {})) {
  const dir = path.join(ROOT, 'p', from); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>Вдох</title><link rel="canonical" href="${SITE}/p/${to}/"><meta http-equiv="refresh" content="0; url=../${to}/"></head><body><a href="../${to}/">Страница переехала</a></body></html>\n`);
}
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
const workerPath = path.join(ROOT, 'sw.js');
const routes = [...mineRoutes.map(route => SITE + route), ...urls.slice(1)].map(u => new URL(u).pathname).concat(Object.keys(SLUG_ALIAS || {}).map(slug => `/p/${slug}/`));
fs.writeFileSync(workerPath, fs.readFileSync(workerPath, 'utf8').replace(/const ROUTES = \[[^;]*\];/, `const ROUTES = ${JSON.stringify(routes)};`));
fs.writeFileSync(idx, fs.readFileSync(idx, 'utf8').replace(/(css\/style\.css|js\/(?:audio|data|app)\.js)(\?v=\d+)?"/g, `$1?v=${VER}"`).replace(/https:\/\/[^"/]+(?=\/(img\/og\.png|"))/g, m => m.includes('fonts') ? m : SITE).replace(/https:\/\/YOUR-DOMAIN/g, SITE));

{
  let html = fs.readFileSync(idx, 'utf8');
  const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/g)]
    .map(m => `'sha256-${crypto.createHash('sha256').update(m[1], 'utf8').digest('base64')}'`);
  const csp = `<meta http-equiv="Content-Security-Policy" content="script-src 'self' ${hashes.join(' ')}; object-src 'none'; base-uri 'none'">`;
  html = /<meta http-equiv="Content-Security-Policy"[^>]*>/.test(html)
    ? html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, csp)
    : html.replace(/(<meta name="viewport"[^>]*>)/, `$1\n  ${csp}`);
  fs.writeFileSync(idx, html);
}
console.log(`Версия ${VER}. Готово: ${PRACTICES.length} практик, ${TEST_ORDER.length} теста, статей: ${ARTICLES.length}, домен ${SITE}`);








