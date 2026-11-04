// Иллюстрации для слайдера страницы «Дыхательная пауза». Правила: docs/frames.md.
// Запуск: NODE_PATH=$(npm root -g) node interactive-src/scripts/frames/dyhatelnaya-pauza.mjs
import {mkdirSync, writeFileSync, readdirSync, unlinkSync} from 'node:fs';
import {serve, chromium, openInteractive, toWebp, ROOT, WORK} from './lib.mjs';

const SLUG = 'dyhatelnaya-pauza';
const OUT = ROOT + 'interactive-src/covers/' + SLUG + '/';
// Масштаб слайда на странице: рамка 560 px при слайде 1600 px, то есть 0,35.
const T = 40, EYEBROW = 22, LEAD = 26, CAPTION = 24;
const VIEWS = [['circle', 'Круг'], ['dandelion', 'Одуванчик'], ['rosette', 'Розетка'], ['water', 'Вода'], ['particles', 'Частицы'], ['spiral', 'Спираль'],
    ['bubble', 'Пузырь'], ['rings', 'Кольца'], ['contours', 'Контуры'], ['wave', 'Волна'], ['lungs', 'Лёгкие'], ['spring', 'Пружина']];

mkdirSync(OUT, {recursive: true});
mkdirSync(WORK, {recursive: true});
for (const f of readdirSync(OUT)) if (f.endsWith('.webp')) unlinkSync(OUT + f);
const {server, origin} = await serve(SLUG);
const browser = await chromium.launch();
const png = async loc => 'data:image/png;base64,' + (await loc.screenshot()).toString('base64');
// CSS-анимации идут в реальном времени, поэтому после шага ждём их конец.
const settle = async page => { await page.clock.runFor(500); await page.waitForTimeout(800); };

// 1. Реальные состояния интерактива (3× для чёткости).
const assets = {};
{
    const page = await openInteractive(browser, origin, {width: 1440, height: 1100, scale: 3});
    await settle(page);
    assets.picks = await png(page.locator('#tech-list'));
    assets.views = await png(page.locator('#visual-tiles'));
    await page.click('#main');
    await page.clock.runFor(3800);
    await page.waitForTimeout(800);
    assets.widget = await png(page.locator('.widget-center'));
    await page.close();
}
assets.figs = {};
for (const [id] of VIEWS) {
    const page = await openInteractive(browser, origin, {width: 1440, height: 900, scale: 3});
    await page.click(`#visual-tiles label:has(input[value="${id}"])`);
    await page.click('#main');
    await page.clock.runFor(4300);
    await page.waitForTimeout(500);
    assets.figs[id] = await png(page.locator('#fig'));
    await page.close();
}
{
    const page = await openInteractive(browser, origin, {width: 390, height: 844, scale: 3});
    await page.addStyleTag({content: '#nav{display:none}'});
    const shot = async () => {
        await page.waitForTimeout(500);
        return 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
    };
    await settle(page);
    await page.click('#main');
    await page.clock.runFor(3800);
    assets.phoneRun = await shot();
    await page.evaluate(() => window.scrollTo(0, document.querySelector('.panel').getBoundingClientRect().top + scrollY - 24));
    assets.phonePanel = await shot();
    await page.close();
}

// 2. Слайды на настоящих стилях темы: классы и токены те же, что на странице.
const figs = VIEWS.map(([id, name]) => `<figure class="surface"><img src="${assets.figs[id]}" alt=""><figcaption>${name}</figcaption></figure>`).join('');
const html = `<!doctype html><html lang="ru" data-serif="lora"><head><meta charset="utf-8">
<link rel="stylesheet" href="/theme/css/styles.css">
<style>
body{margin:0;background:#8a8a8a}
.slide{position:relative;width:1600px;height:1000px;margin:0 0 20px;overflow:hidden;background:var(--gz-paper)}
.slide .gz-eyebrow{margin:0;font-size:${EYEBROW}px}
.slide .gz-screen-title{--gz-title-size:${T}px;margin:12px 0 0}
.lead{margin:20px 0 0;color:var(--gz-muted);font-size:${LEAD}px;line-height:1.4}
.surface{background:var(--gz-white);border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 18px 36px -16px rgba(60,50,40,.28)}
.s1 .left{position:absolute;left:80px;top:110px;width:760px;height:750px;display:flex;flex-direction:column;justify-content:space-between}
.s1 .left .lead{margin-top:16px}
.s1 .left .tiles{display:grid;gap:24px}
.s1 .left .tiles img{display:block;width:760px;border-radius:var(--gz-radius-large)}
.s1 .widget{position:absolute;left:880px;top:110px;width:640px;overflow:hidden}
.s1 .widget img{display:block;width:100%}
.s2 .head{position:absolute;left:80px;top:80px}
.s2 .grid{position:absolute;left:80px;top:290px;display:grid;grid-template-columns:repeat(6,220px);gap:24px}
.s2 figure{margin:0;padding:0 0 18px;text-align:center}
.s2 figure img{display:block;width:220px;height:220px}
.s2 figcaption{font-size:${CAPTION}px;line-height:1.2}
.s3 .text{position:absolute;left:80px;top:100px;width:400px}
.s3 .stage{position:absolute;left:560px;top:60px;width:960px;height:880px;border-radius:var(--gz-radius-large);background:var(--gz-sand)}
.s3 .phone{position:absolute;width:330px;box-sizing:border-box;border:10px solid var(--gz-ink);border-radius:48px;overflow:hidden;background:var(--gz-paper);box-shadow:0 30px 50px -20px rgba(60,50,40,.5)}
.s3 .phone img{display:block;width:100%}
.s3 .p1{left:730px;top:130px}
.s3 .p2{left:1110px;top:210px}
</style></head><body>
<div class="gz-page"><section class="slide s1" id="s1"><div class="left"><div class="text"><p class="gz-eyebrow">Практика</p><h2 class="gz-screen-title">Дышите вместе с&nbsp;фигурой</h2><p class="lead">Ритм, вид и звук настраиваются под ваше состояние</p></div>
<div class="tiles"><img src="${assets.picks}" alt=""><img src="${assets.views}" alt=""></div></div>
<div class="widget surface"><img src="${assets.widget}" alt=""></div></section></div>
<div class="gz-page"><section class="slide s2" id="s2"><div class="head"><p class="gz-eyebrow">Как показывать</p><h2 class="gz-screen-title">12 видов показа на выбор</h2></div><div class="grid">${figs}</div></section></div>
<div class="gz-page"><section class="slide s3" id="s3"><div class="text"><p class="gz-eyebrow">На телефоне</p><h2 class="gz-screen-title">Те же ритмы и фигуры</h2></div>
<div class="stage"></div><div class="phone p1"><img src="${assets.phoneRun}" alt=""></div><div class="phone p2"><img src="${assets.phonePanel}" alt=""></div></section></div>
</body></html>`;
writeFileSync(WORK + '/frames-slides.html', html);

const page = await browser.newPage({viewport: {width: 1700, height: 1100}});
await page.goto(origin + '/work/frames-slides.html');
await page.evaluate(async () => {
    await document.fonts.load('500 40px "Lora"', 'Дышите вместе');
    await document.fonts.load('400 24px "Onest"', 'Ритм под задачу');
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

const names = ['frame-1-practice', 'frame-2-views', 'frame-3-phone'];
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
