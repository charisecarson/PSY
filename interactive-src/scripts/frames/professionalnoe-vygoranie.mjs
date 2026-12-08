// Иллюстрации для слайдера страницы «Профессиональное выгорание». Правила: docs/frames.md.
// Запуск: node interactive-src/scripts/frames/professionalnoe-vygoranie.mjs
import {mkdirSync, writeFileSync} from 'node:fs';
import {serve, chromium, openInteractive, toWebp, ROOT, WORK} from './lib.mjs';

const SLUG = 'professionalnoe-vygoranie';
const OUT = ROOT + 'interactive-src/covers/' + SLUG + '/';
const T = 40, EYEBROW = 22, LEAD = 24, CAPTION = 24;

// Распределение 6 выбранных эпизодов на шаге 2:
// 0 — «Забирает силы» (терракота), 1 — «По-разному» (голубой), 2 — «Возвращает силы» (синий).
const SORT_BUCKETS = [0, 0, 0, 1, 2, 2];

mkdirSync(OUT, {recursive: true});
mkdirSync(WORK, {recursive: true});
const {server, origin} = await serve(SLUG);
const browser = await chromium.launch();
const png = async loc => 'data:image/png;base64,' + (await loc.screenshot()).toString('base64');

const settle = async page => { await page.clock.runFor(450); await page.waitForTimeout(260); };

async function completeStep1(page) {
    // Группа 1 («Работа и задачи») открыта по умолчанию.
    await page.locator('#ep-groups .ep-card').nth(0).click();
    await page.locator('#ep-groups .ep-card').nth(1).click();
    // Группа 2 («Люди и границы»).
    await page.locator('#ep-groups .ep-group-toggle').nth(1).click();
    await page.locator('#ep-groups .ep-card').nth(0).click();
    await page.locator('#ep-groups .ep-card').nth(2).click();
    // Группа 3 («Отдых и ритм»).
    await page.locator('#ep-groups .ep-group-toggle').nth(2).click();
    await page.locator('#ep-groups .ep-card').nth(0).click();
    await page.locator('#ep-groups .ep-card').nth(1).click();
    // Вернуть открытой первую группу, чтобы на кадре были видны выбранные карточки и счётчики в свёрнутых группах.
    await page.locator('#ep-groups .ep-group-toggle').nth(0).click();
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(180);
}

async function completeStep2(page) {
    const rows = page.locator('#rate-list > *');
    const count = await rows.count();
    for (let i = 0; i < count; i++) {
        const bucket = SORT_BUCKETS[i % SORT_BUCKETS.length];
        await rows.nth(i).locator('.rate-btn').nth(bucket).click();
    }
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(180);
}

async function completeStep3(page) {
    await page.locator('#dir-change').click();
    await settle(page);
    await page.locator('#step-choice-list button').first().click();
    await settle(page);
}

// 1. Реальные состояния интерактива (3× для чёткости).
const assets = {};
{
    const page = await openInteractive(browser, origin, {width: 1440, height: 1800, scale: 3});
    await settle(page);

    // Шаг 1: выбор эпизодов недели из трёх сворачиваемых групп.
    await completeStep1(page);
    await page.addStyleTag({content: '#view-step1 .col-main,#view-step2 .col-main{width:640px!important;max-width:640px!important}'});
    await page.waitForTimeout(160);
    assets.step1 = await png(page.locator('#view-step1 .col-main'));

    await page.locator('#to-step2').click();
    await settle(page);

    // Шаг 2: распределение по ощущению «Забирает силы» / «По-разному» / «Возвращает силы».
    await completeStep2(page);
    await page.waitForTimeout(160);
    assets.step2 = await png(page.locator('#view-step2 .col-main'));

    await page.locator('#to-step3').click();
    await settle(page);

    // Шаг 3: направление и один посильный шаг → Финал.
    await completeStep3(page);

    // Финал: карточка фокуса наблюдений, синяя карточка шага и Карта баланса сил.
    await page.addStyleTag({content: `
        #view-result .res-hero{grid-template-columns:1fr!important;align-items:start!important}
        #view-result .col-half{grid-column:1/-1!important}
        #view-result .focus-card,#view-result .step-card{width:680px!important;max-width:680px!important;padding:24px 30px!important;margin:0!important;border-radius:0!important;box-shadow:none!important}
        #view-result .widget{width:688px!important;max-width:688px!important;padding:0!important;box-shadow:none!important}
        #view-result .widget>.eyebrow,#change-step-btn,#res-step-question,.res-note{display:none!important}
    `});
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(260);
    assets.focusCard = await png(page.locator('#view-result .focus-card'));
    assets.stepCard = await png(page.locator('#view-result .step-card'));
    assets.balanceMap = await png(page.locator('#view-result .widget'));
    await page.close();
}
{
    // Мобильные экраны без шапки навигации.
    const page = await openInteractive(browser, origin, {width: 390, height: 844, scale: 3});
    await page.addStyleTag({content: '#nav{display:none!important}.screen{padding-top:24px!important}'});
    const shot = async () => {
        await page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });
        await page.waitForTimeout(220);
        return 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
    };
    await settle(page);
    await completeStep1(page);
    assets.phoneStep = await shot();

    await page.locator('#to-step2').click();
    await settle(page);
    await completeStep2(page);
    await page.locator('#to-step3').click();
    await settle(page);
    await completeStep3(page);
    assets.phoneResult = await shot();
    await page.close();
}

// 2. Слайды 1600 × 1000 на настоящих стилях темы с отступами 64 px.
const html = `<!doctype html><html lang="ru" data-serif="lora"><head><meta charset="utf-8">
<link rel="stylesheet" href="/theme/css/styles.css">
<style>
body{margin:0;background:#8a8a8a}
.slide{position:relative;width:1600px;height:1000px;margin:0 0 20px;overflow:hidden;background:var(--gz-paper)}
.slide .gz-eyebrow{margin:0;font-size:${EYEBROW}px}
.slide .gz-screen-title{--gz-title-size:${T}px;margin:10px 0 0}
.lead{margin:12px 0 0;color:var(--gz-muted);font-size:${LEAD}px;line-height:1.35}
.surface{background:var(--gz-white);border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 18px 36px -16px rgba(60,50,40,.28)}
.s1 .left{position:absolute;left:64px;top:64px;width:680px;height:872px;display:flex;flex-direction:column;justify-content:flex-start;gap:40px}
.s1 .cards{display:flex;flex-direction:column;gap:18px}
.s1 .cards img{display:block;width:680px;height:auto;border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 18px 36px -16px rgba(60,50,40,.24)}
.s1 .widget{position:absolute;left:784px;top:64px;width:752px;height:872px;box-sizing:border-box;padding:36px 32px 28px;display:flex;flex-direction:column}
.s1 .chart-wrap{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;margin-top:16px}
.s1 .chart-wrap img{display:block;max-width:100%;max-height:100%;width:auto;height:auto}
.s2 .head{position:absolute;left:64px;top:64px}
.s2 .cols{position:absolute;left:64px;right:64px;top:210px;bottom:64px;display:grid;grid-template-columns:1fr 1fr;gap:80px;align-items:stretch}
.s2 .panel{box-sizing:border-box;padding:28px 28px 24px;background:var(--gz-paper);border:1px solid var(--gz-line, rgba(9,13,11,.12));overflow:hidden;display:flex;flex-direction:column}
.s2 .panel p{margin:0 0 18px;min-height:64px;font-size:${CAPTION}px;line-height:1.32}
.s2 .panel-img{flex:1;min-height:0;display:flex;align-items:flex-start;justify-content:center}
.s2 .panel-img img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;border-radius:var(--gz-radius-large)}
.s3 .text{position:absolute;left:64px;top:100px;width:410px}
.s3 .stage{position:absolute;left:520px;top:0;right:0;bottom:0;background:var(--gz-sand)}
.s3 .phone{position:absolute;width:392px;height:836px;box-sizing:border-box;border:10px solid var(--gz-ink);border-radius:48px;overflow:hidden;background:var(--gz-paper);box-shadow:0 30px 50px -20px rgba(60,50,40,.45)}
.s3 .phone img{display:block;width:100%;height:auto}
.s3 .p1{left:600px;top:48px}
.s3 .p2{left:1080px;top:110px}
</style></head><body>
<div class="gz-page"><section class="slide s1" id="s1"><div class="left"><div class="text"><p class="gz-eyebrow">Упражнение</p><h2 class="gz-screen-title">Профессиональное выгорание</h2><p class="lead">Эпизоды недели, Карта баланса сил и&nbsp;один посильный шаг</p></div>
<div class="cards"><img src="${assets.focusCard}" alt=""><img src="${assets.stepCard}" alt=""></div></div>
<div class="widget surface"><p class="gz-eyebrow">Карта баланса сил</p><div class="chart-wrap"><img src="${assets.balanceMap}" alt=""></div></div></section></div>
<div class="gz-page"><section class="slide s2" id="s2"><div class="head"><p class="gz-eyebrow">Как проходит</p><h2 class="gz-screen-title">Выбор эпизодов и&nbsp;распределение сил</h2></div>
<div class="cols"><div class="panel surface"><p>От 2 до 8 эпизодов недели из трёх групп и до 3 своих</p><div class="panel-img"><img src="${assets.step1}" alt=""></div></div>
<div class="panel surface"><p>Распределение по личному ощущению затрат и восстановления</p><div class="panel-img"><img src="${assets.step2}" alt=""></div></div></div></section></div>
<div class="gz-page"><section class="slide s3" id="s3"><div class="text"><p class="gz-eyebrow">На телефоне</p><h2 class="gz-screen-title">Те же шаги и&nbsp;карта сил</h2></div>
<div class="stage"></div><div class="phone p1"><img src="${assets.phoneStep}" alt=""></div><div class="phone p2"><img src="${assets.phoneResult}" alt=""></div></section></div>
</body></html>`;
writeFileSync(WORK + '/frames-slides-professionalnoe-vygoranie.html', html);

const page = await browser.newPage({viewport: {width: 1760, height: 1200}});
await page.goto(origin + '/work/frames-slides-professionalnoe-vygoranie.html');
await page.evaluate(async () => {
    await document.fonts.load('500 40px "Lora"', 'Профессиональное выгорание');
    await document.fonts.load('400 24px "Onest"', 'Карта баланса сил');
    await document.fonts.ready;
});
const check = await page.evaluate(() => {
    const loaded = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, ''));
    return {loaded: [...new Set(loaded)]};
});
if (!check.loaded.includes('Lora') || !check.loaded.includes('Onest')) throw new Error('Шрифты темы не загрузились');

const names = ['frame-1-result', 'frame-2-steps', 'frame-3-phone'];
for (let i = 0; i < names.length; i++) {
    const shot = await page.locator('#s' + (i + 1)).screenshot();
    const webp = await toWebp(browser, shot, 0.9);
    writeFileSync(OUT + names[i] + '.webp', webp);
    const view = await browser.newPage({viewport: {width: 560, height: 350}, deviceScaleFactor: 1});
    await view.setContent(`<body style="margin:0"><img src="data:image/webp;base64,${webp.toString('base64')}" style="display:block;width:560px;height:350px"></body>`);
    await view.waitForTimeout(200);
    writeFileSync(WORK + `/preview-${names[i]}.png`, await view.screenshot());
    await view.close();
}
await browser.close();
server.close();
