// Иллюстрации для слайдера страницы «Компас ценностей». Правила: docs/frames.md.
// Запуск: NODE_PATH=$(npm root -g) node interactive-src/scripts/frames/kompas-cennostej.mjs
import {mkdirSync, writeFileSync} from 'node:fs';
import {serve, chromium, openInteractive, toWebp, ROOT, WORK} from './lib.mjs';

const SLUG = 'kompas-cennostej';
const OUT = ROOT + 'interactive-src/covers/' + SLUG + '/';
// Масштаб слайда на странице: рамка 560 px при слайде 1600 px, то есть 0,35.
const T = 40, EYEBROW = 22, LEAD = 26, CAPTION = 24;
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
    await settle(page);
    for (let i = 0; i < 5; i++) {
        await pickTwo(page);
        if (i === 0) {
            await page.evaluate(() => { document.body.style.background = '#fcfaf7'; });
            assets.values = await png(page.locator('#question .col-main'));
        }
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
    // Те же карточки в две равные колонки: узкая раскладка результата.
    await page.addStyleTag({content: 'html,body{background:transparent!important}#result .grid{width:760px;grid-template-columns:repeat(2,1fr)}#result .focus-card,#result .step-card{grid-column:auto;min-height:340px}'});
    await page.waitForTimeout(300);
    assets.tiles = 'data:image/png;base64,' + (await page.locator('#result .grid').first().screenshot({omitBackground: true})).toString('base64');
    assets.chart = await png(page.locator('#chart'));
    await page.close();
}
{
    const page = await openInteractive(browser, origin, {width: 390, height: 844, scale: 3});
    await page.addStyleTag({content: '#nav{display:none}'});
    const shot = async () => {
        await page.evaluate(() => scrollTo(0, 0));
        await page.waitForTimeout(300);
        return 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
    };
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
.slide .gz-screen-title{--gz-title-size:${T}px;margin:12px 0 0}
.lead{margin:20px 0 0;color:var(--gz-muted);font-size:${LEAD}px;line-height:1.4}
.surface{background:var(--gz-white);border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 18px 36px -16px rgba(60,50,40,.28)}
.s1 .left{position:absolute;left:80px;top:186px;width:760px;height:622px;display:flex;flex-direction:column;justify-content:space-between}
.s1 .left .lead{margin-top:16px}
.s1 .left img{display:block;width:760px;filter:drop-shadow(0 16px 18px rgba(60,50,40,.18))}
.s1 .widget{position:absolute;left:880px;top:186px;width:640px;height:622px;box-sizing:border-box;padding:36px 28px 0}
.s1 .crop{width:525px;height:497px;margin:18px auto 0;overflow:hidden}
.s1 .crop img{display:block;width:731px;margin-left:-103px}
.s2 .head{position:absolute;left:80px;top:80px}
.s2 .cols{position:absolute;left:80px;right:80px;top:280px;display:grid;grid-template-columns:1fr 1fr;gap:80px;align-items:stretch}
.s2 .panel{box-sizing:border-box;padding:36px 36px 40px}
.s2 .panel p{margin:0 0 28px;min-height:64px;font-size:${CAPTION}px;line-height:1.35}
.s2 .panel img{display:block;width:100%}
.s3 .text{position:absolute;left:80px;top:100px;width:400px}
.s3 .stage{position:absolute;left:560px;top:60px;width:960px;height:880px;border-radius:var(--gz-radius-large);background:var(--gz-sand)}
.s3 .phone{position:absolute;width:330px;box-sizing:border-box;border:10px solid var(--gz-ink);border-radius:48px;overflow:hidden;background:var(--gz-paper);box-shadow:0 30px 50px -20px rgba(60,50,40,.5)}
.s3 .phone img{display:block;width:100%}
.s3 .p1{left:730px;top:130px}
.s3 .p2{left:1110px;top:210px}
</style></head><body>
<div class="gz-page"><section class="slide s1" id="s1"><div class="left"><div class="text"><p class="gz-eyebrow">Упражнение</p><h2 class="gz-screen-title">Что для вас важно и&nbsp;с&nbsp;чего начать</h2><p class="lead">Пять сфер жизни, оценка по шкале и один небольшой шаг</p></div>
<img src="${assets.tiles}" alt=""></div>
<div class="widget surface"><p class="gz-eyebrow">Ваш компас</p><div class="crop"><img src="${assets.chart}" alt=""></div></div></section></div>
<div class="gz-page"><section class="slide s2" id="s2"><div class="head"><p class="gz-eyebrow">Как отвечать</p><h2 class="gz-screen-title">Ориентиры и оценка по каждой сфере</h2></div>
<div class="cols"><div class="panel surface"><p>Выберите до двух ориентиров или добавьте свой</p><img src="${assets.values}" alt=""></div>
<div class="panel surface"><p>Оцените по шкале, насколько вам удавалось этому следовать</p><img src="${assets.rating}" alt=""></div></div></section></div>
<div class="gz-page"><section class="slide s3" id="s3"><div class="text"><p class="gz-eyebrow">На телефоне</p><h2 class="gz-screen-title">Те же вопросы и результат</h2></div>
<div class="stage"></div><div class="phone p1"><img src="${assets.phoneRating}" alt=""></div><div class="phone p2"><img src="${assets.phoneResult}" alt=""></div></section></div>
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
    const webp = await toWebp(browser, shot);
    writeFileSync(OUT + names[i] + '.webp', webp);
    // Предпросмотр в реальном размере рамки (560 px, 1×): так кадр увидят на странице.
    const view = await browser.newPage({viewport: {width: 560, height: 350}, deviceScaleFactor: 1});
    await view.setContent(`<body style="margin:0"><img src="data:image/webp;base64,${webp.toString('base64')}" style="display:block;width:560px;height:350px"></body>`);
    await view.waitForTimeout(200);
    writeFileSync(WORK + `/preview-${names[i]}.png`, await view.screenshot());
    await view.close();
    console.log('OK', names[i]);
}
await browser.close();
server.close();
