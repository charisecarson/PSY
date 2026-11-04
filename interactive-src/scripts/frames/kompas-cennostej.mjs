// Иллюстрации для слайдера страницы «Компас ценностей». Правила: docs/frames.md.
// Запуск: NODE_PATH=$(npm root -g) node interactive-src/scripts/frames/kompas-cennostej.mjs
import {mkdirSync, writeFileSync} from 'node:fs';
import {serve, chromium, openInteractive, toWebp, ROOT, WORK} from './lib.mjs';

const SLUG = 'kompas-cennostej';
const OUT = ROOT + 'interactive-src/covers/' + SLUG + '/';
// Масштаб слайда на странице: рамка 560 px при слайде 1600 px, то есть 0,35.
const T = 56, EYEBROW = 30, LEAD = 34, CAPTION = 30;
const RATINGS = [7, 5, 3, 8, 6];

mkdirSync(OUT, {recursive: true});
mkdirSync(WORK, {recursive: true});
const {server, origin} = await serve(SLUG);
const browser = await chromium.launch();
const png = async loc => 'data:image/png;base64,' + (await loc.screenshot()).toString('base64');

// CSS-анимации идут в реальном времени, поэтому после каждого шага ждём их конец.
const settle = async page => { await page.clock.runFor(500); await page.waitForTimeout(800); };
const rate = (page, v) => page.evaluate(n => {
    const r = document.getElementById('rating-range');
    r.value = n;
    r.dispatchEvent(new Event('input', {bubbles: true}));
}, v);
async function pickTwo(page) {
    const boxes = page.locator('#controls .answer input');
    await boxes.nth(0).click();
    await boxes.nth(1).click();
    await page.waitForTimeout(500);
}

// 1. Реальные состояния интерактива (3× для чёткости).
const assets = {};
{
    const page = await openInteractive(browser, origin, {width: 1440, height: 1400, scale: 3});
    await page.click('#start');
    await settle(page);
    for (let i = 0; i < 5; i++) {
        await pickTwo(page);
        if (i === 0) assets.values = await png(page.locator('#question .col-main'));
        await page.click('#continue');
        await settle(page);
        await rate(page, RATINGS[i]);
        if (i === 0) assets.rating = await png(page.locator('#question .col-main'));
        await page.click('#continue');
        await settle(page);
    }
    await page.locator('#controls .answer input').first().click();
    await settle(page);
    await page.locator('#controls .answer input').first().click();
    await settle(page);
    assets.result = await png(page.locator('#result .grid').first());
    const rect = await page.evaluate(() => {
        const a = document.querySelector('#result .grid').getBoundingClientRect();
        const b = document.querySelector('#result .compass-card').getBoundingClientRect();
        return {x: a.x, y: a.y, width: a.width, height: b.bottom - a.y};
    });
    assets.resultFull = 'data:image/png;base64,' + (await page.screenshot({clip: rect})).toString('base64');
    await page.close();
}
{
    const page = await openInteractive(browser, origin, {width: 390, height: 844, scale: 3});
    const shot = async () => {
        await page.evaluate(() => scrollTo(0, 0));
        await page.waitForTimeout(300);
        return 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
    };
    await page.click('#start');
    await settle(page);
    await pickTwo(page);
    assets.phoneValues = await shot();
    await page.click('#continue');
    await settle(page);
    await rate(page, 7);
    assets.phoneRating = await shot();
    await page.click('#continue');
    await settle(page);
    for (let i = 1; i < 5; i++) {
        await pickTwo(page);
        await page.click('#continue');
        await settle(page);
        await rate(page, RATINGS[i]);
        await page.click('#continue');
        await settle(page);
    }
    await page.locator('#controls .answer input').first().click();
    await settle(page);
    await page.locator('#controls .answer input').first().click();
    await settle(page);
    assets.phoneResult = await shot();
    await page.close();
}

// 2. Слайды на настоящих стилях темы: классы и токены те же, что на странице.
const html = `<!doctype html><html lang="ru" data-serif="lora"><head><meta charset="utf-8">
<link rel="stylesheet" href="/theme/css/styles.css">
<style>
body{margin:0;background:#8a8a8a}
.slide{position:relative;width:1600px;height:1000px;margin:0 0 20px;overflow:hidden;background:var(--gz-paper)}
.slide .gz-eyebrow{margin:0;font-size:${EYEBROW}px}
.slide .gz-screen-title{--gz-title-size:${T}px;margin:14px 0 0}
.lead{margin:24px 0 0;color:var(--gz-muted);font-size:${LEAD}px;line-height:1.4}
.surface{background:var(--gz-white);border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 14px 28px -14px rgba(60,50,40,.22)}
.s1 .text{position:absolute;left:80px;top:177px;width:440px}
.s1 .result{position:absolute;left:560px;top:177px;width:960px}
.s1 .result img{display:block;width:100%;border-radius:var(--gz-radius-large)}
.s2 .head,.s3 .head{position:absolute;left:80px;top:72px}
.s2 .pair{position:absolute;left:80px;right:80px;top:290px;display:grid;grid-template-columns:1fr 1fr;gap:40px}
.s2 figure{margin:0}
.s2 figure img{display:block;width:100%}
.s2 figcaption{margin-top:28px;font-size:${CAPTION}px;line-height:1.3}
.s3 .head{top:197px;width:430px}
.s3 .phones{position:absolute;left:600px;right:80px;top:197px;display:grid;grid-template-columns:repeat(3,1fr);gap:40px}
.s3 .phones img{display:block;width:100%;border-radius:var(--gz-radius-large)}
</style></head><body>
<div class="gz-page"><section class="slide s1" id="s1"><div class="text"><p class="gz-eyebrow">Упражнение</p><h2 class="gz-screen-title">Что для вас важно и с чего начать</h2><p class="lead">Оценка по шкале и один небольшой шаг в выбранной сфере</p></div>
<div class="result"><img src="${assets.resultFull}" alt=""></div></section></div>
<div class="gz-page"><section class="slide s2" id="s2"><div class="head"><p class="gz-eyebrow">Как отвечать</p><h2 class="gz-screen-title">Ориентиры и оценка по каждой сфере</h2></div>
<div class="pair"><figure><img src="${assets.values}" alt=""><figcaption>Выберите до двух ориентиров или добавьте свой</figcaption></figure>
<figure><img src="${assets.rating}" alt=""><figcaption>Оцените по шкале, насколько удавалось следовать выбранному</figcaption></figure></div></section></div>
<div class="gz-page"><section class="slide s3" id="s3"><div class="head"><p class="gz-eyebrow">На телефоне</p><h2 class="gz-screen-title">Те же вопросы и результат</h2></div>
<div class="phones"><img class="surface" src="${assets.phoneValues}" alt=""><img class="surface" src="${assets.phoneRating}" alt=""><img class="surface" src="${assets.phoneResult}" alt=""></div></section></div>
</body></html>`;
writeFileSync(WORK + '/frames-slides-kompas.html', html);

const page = await browser.newPage({viewport: {width: 1700, height: 1100}});
await page.goto(origin + '/work/frames-slides-kompas.html');
await page.evaluate(async () => {
    await document.fonts.load('500 56px "Lora"', 'Что для вас важно');
    await document.fonts.load('400 30px "Onest"', 'Выберите до двух');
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

const names = ['frame-1-result', 'frame-2-questions', 'frame-3-phone'];
for (let i = 0; i < names.length; i++) {
    const shot = await page.locator('#s' + (i + 1)).screenshot();
    writeFileSync(WORK + `/${names[i]}.png`, shot);
    writeFileSync(OUT + names[i] + '.webp', await toWebp(browser, shot));
    console.log('OK', names[i]);
}
await browser.close();
server.close();
