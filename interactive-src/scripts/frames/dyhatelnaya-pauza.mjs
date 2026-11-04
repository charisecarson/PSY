// Иллюстрации для слайдера страницы «Дыхательная пауза». Правила: docs/frames.md.
// Запуск: NODE_PATH=$(npm root -g) node interactive-src/scripts/frames/dyhatelnaya-pauza.mjs
import {mkdirSync, writeFileSync} from 'node:fs';
import {serve, chromium, openInteractive, toWebp, ROOT, WORK} from './lib.mjs';

const SLUG = 'dyhatelnaya-pauza';
const OUT = ROOT + 'interactive-src/covers/' + SLUG + '/';
// Масштаб слайда на странице: рамка 560 px при слайде 1600 px, то есть 0,35.
const T = 56, EYEBROW = 30, LEAD = 34, CAPTION = 30;
const VIEWS = [['circle', 'Круг'], ['dandelion', 'Одуванчик'], ['rosette', 'Розетка'], ['water', 'Вода'], ['particles', 'Частицы'], ['spiral', 'Спираль'],
    ['bubble', 'Пузырь'], ['rings', 'Кольца'], ['contours', 'Контуры'], ['wave', 'Волна'], ['lungs', 'Лёгкие'], ['spring', 'Пружина']];
const SOUNDS = ['Тишина', 'Птицы', 'Дождь', 'Лес', 'Релакс', 'Дыхание'];

mkdirSync(OUT, {recursive: true});
mkdirSync(WORK, {recursive: true});
const {server, origin} = await serve(SLUG);
const browser = await chromium.launch();
const png = async loc => 'data:image/png;base64,' + (await loc.screenshot()).toString('base64');

// 1. Реальные состояния интерактива (3× для чёткости).
const assets = {};
{
    const page = await openInteractive(browser, origin, {width: 1440, height: 900, scale: 3});
    assets.picks = await png(page.locator('#tech-list'));
    await page.click('#main');
    await page.clock.runFor(3800);
    assets.widget = await png(page.locator('.widget-center'));
    await page.close();
}
assets.figs = {};
for (const [id] of VIEWS) {
    const page = await openInteractive(browser, origin, {width: 1440, height: 900, scale: 3});
    await page.click(`#visual-tiles label:has(input[value="${id}"])`);
    await page.click('#main');
    await page.clock.runFor(4300);
    assets.figs[id] = await png(page.locator('#fig'));
    await page.close();
}

// 2. Слайды на настоящих стилях темы: классы и токены те же, что на странице.
const figs = VIEWS.map(([id, name]) => `<figure><img src="${assets.figs[id]}" alt=""><figcaption>${name}</figcaption></figure>`).join('');
const html = `<!doctype html><html lang="ru" data-serif="lora"><head><meta charset="utf-8">
<link rel="stylesheet" href="/theme/css/styles.css">
<style>
body{margin:0;background:#8a8a8a}
.slide{position:relative;width:1600px;height:1000px;margin:0 0 20px;overflow:hidden;background:var(--gz-paper)}
.slide .gz-eyebrow{margin:0;font-size:${EYEBROW}px}
.slide .gz-screen-title{--gz-title-size:${T}px;margin:14px 0 0}
.lead{margin:24px 0 0;color:var(--gz-muted);font-size:${LEAD}px;line-height:1.4}
.surface{background:var(--gz-white);border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 14px 28px -14px rgba(60,50,40,.22)}
.s1 .text{position:absolute;left:80px;top:96px;width:520px}
.s1 .widget{position:absolute;right:80px;top:80px;height:840px;overflow:hidden}
.s1 .widget img{display:block;height:955px}
.stats{position:absolute;left:80px;bottom:96px;display:flex;gap:48px}
.stats b{display:block;color:var(--gz-blue);font:var(--gz-display-weight) ${T}px/1 var(--gz-display-font);letter-spacing:var(--gz-display-spacing)}
.stats span{font-size:${CAPTION}px;color:var(--gz-muted)}
.s2 .head,.s3 .head{position:absolute;left:80px;top:72px}
.s2 .panel{position:absolute;left:80px;right:80px;top:236px;padding:56px;background:var(--gz-sand);border-radius:var(--gz-radius-large)}
.s2 .panel img{display:block;width:100%}
.s3 .grid{position:absolute;left:80px;top:236px;display:grid;grid-template-columns:repeat(6,220px);gap:24px}
.s3 figure{margin:0;padding-bottom:16px;text-align:center}
.s3 figure img{display:block;width:220px;height:220px}
.s3 figcaption{font-size:${CAPTION}px;line-height:1.2}
.sounds{position:absolute;left:80px;right:80px;bottom:80px;display:flex;align-items:center;gap:16px}
.sounds .gz-eyebrow{margin-right:24px}
.sounds span:not(.gz-eyebrow){padding:12px 26px;border-radius:var(--gz-radius-large);background:var(--gz-sand);font-size:${CAPTION}px}
</style></head><body>
<div class="gz-page"><section class="slide s1" id="s1"><div class="text"><p class="gz-eyebrow">Практика</p><h2 class="gz-screen-title">Дышите вместе с&nbsp;фигурой</h2><p class="lead">Ритм, вид и звук настраиваются под ваше состояние</p></div>
<div class="stats"><div><b>6</b><span>ритмов</span></div><div><b>12</b><span>видов показа</span></div><div><b>5</b><span>звуков</span></div></div>
<div class="widget surface"><img src="${assets.widget}" alt=""></div></section></div>
<div class="gz-page"><section class="slide s2" id="s2"><div class="head"><p class="gz-eyebrow">Что нужно сейчас</p><h2 class="gz-screen-title">Ритм под вашу задачу</h2></div><div class="panel"><img src="${assets.picks}" alt=""></div></section></div>
<div class="gz-page"><section class="slide s3" id="s3"><div class="head"><p class="gz-eyebrow">Как показывать</p><h2 class="gz-screen-title">12 видов показа и звук на выбор</h2></div><div class="grid">${figs.replaceAll('<figure>', '<figure class="surface">')}</div>
<div class="sounds"><span class="gz-eyebrow">Звук</span>${SOUNDS.map(s => `<span>${s}</span>`).join('')}</div></section></div>
</body></html>`;
writeFileSync(WORK + '/frames-slides.html', html);

const page = await browser.newPage({viewport: {width: 1700, height: 1100}});
await page.goto(origin + '/work/frames-slides.html');
await page.evaluate(async () => {
    await document.fonts.load('500 56px "Lora"', 'Дышите вместе');
    await document.fonts.load('400 30px "Onest"', 'Ритм под задачу');
    await document.fonts.ready;
});
const check = await page.evaluate(() => {
    const loaded = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, ''));
    const h = getComputedStyle(document.querySelector('.slide h2'));
    const p = getComputedStyle(document.querySelector('.lead'));
    return {loaded: [...new Set(loaded)], h: [h.fontFamily, h.fontWeight, h.letterSpacing, h.fontSize], p: [p.fontFamily, p.fontSize]};
});
console.log(JSON.stringify(check));
if (!check.loaded.includes('Lora') || !check.loaded.includes('Onest')) throw new Error('Шрифты темы не загрузились');

const names = ['frame-1-practice', 'frame-2-rhythms', 'frame-3-views'];
for (let i = 0; i < names.length; i++) {
    const shot = await page.locator('#s' + (i + 1)).screenshot();
    writeFileSync(WORK + `/${names[i]}.png`, shot);
    writeFileSync(OUT + names[i] + '.webp', await toWebp(browser, shot));
    console.log('OK', names[i]);
}
await browser.close();
server.close();
