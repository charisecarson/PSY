// Иллюстрации для слайдера страницы «Чекап потребностей». Правила: docs/frames.md.
// Запуск: node interactive-src/scripts/frames/needs-checkup.mjs
import {mkdirSync, writeFileSync} from 'node:fs';
import {serve, chromium, openInteractive, toWebp, ROOT, WORK} from './lib.mjs';

const SLUG = 'needs-checkup';
const OUT = ROOT + 'interactive-src/covers/' + SLUG + '/';
const T = 40, EYEBROW = 22, LEAD = 26, CAPTION = 24;
const ANSWERS = [1, 0, 2, 4, 3, 2, 1, 3, 2, 1, 4, 2];

mkdirSync(OUT, {recursive: true});
mkdirSync(WORK, {recursive: true});
const {server, origin} = await serve(SLUG);
const browser = await chromium.launch();
const png = async loc => 'data:image/png;base64,' + (await loc.screenshot()).toString('base64');

const settle = async page => { await page.clock.runFor(500); await page.waitForTimeout(450); };
async function answerScale(page, v) {
    await page.evaluate(n => {
        const r = document.getElementById('scale-input');
        r.value = String(n);
        r.dispatchEvent(new Event('input', {bubbles: true}));
        r.click();
    }, v);
    await settle(page);
}

// 1. Реальные состояния интерактива (3× для чёткости).
const assets = {};
{
    const page = await openInteractive(browser, origin, {width: 1440, height: 1400, scale: 3});
    await settle(page);
    for (let i = 0; i < ANSWERS.length; i++) {
        if (i === 2) {
            await page.evaluate(() => document.activeElement?.blur());
            await page.waitForTimeout(150);
            assets.chat = await png(page.locator('#chat .col-8'));
        }
        await answerScale(page, ANSWERS[i]);
    }
    await page.addStyleTag({content: '#choices{max-width:660px}'});
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(200);
    assets.focusPick = await png(page.locator('#choices'));
    await page.locator('#choices .choice input').nth(0).click();
    await settle(page);
    await page.locator('#choices .choice input').nth(0).click();
    await settle(page);
    await page.addStyleTag({content: 'html,body{background:transparent!important}#result .focus-card,#result .step-card{width:540px!important;max-width:540px!important;box-sizing:border-box!important;padding:28px 32px!important;margin:0!important}#result .values-card{display:none!important}'});
    await page.waitForTimeout(300);
    assets.focusCard = 'data:image/png;base64,' + (await page.locator('#result .focus-card').screenshot({omitBackground: true})).toString('base64');
    assets.stepCard = 'data:image/png;base64,' + (await page.locator('#result .step-card').screenshot({omitBackground: true})).toString('base64');
    assets.ring = await png(page.locator('#ring'));
    await page.close();
}
{
    const page = await openInteractive(browser, origin, {width: 390, height: 844, scale: 3});
    await page.addStyleTag({content: '#nav{display:none}'});
    const shot = async () => {
        await page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });
        await page.waitForTimeout(250);
        return 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
    };
    await settle(page);
    for (let i = 0; i < 5; i++) await answerScale(page, ANSWERS[i]);
    assets.phoneChat = await shot();
    for (let i = 5; i < ANSWERS.length; i++) await answerScale(page, ANSWERS[i]);
    await page.locator('#choices .choice input').nth(0).click();
    await settle(page);
    await page.locator('#choices .choice input').nth(0).click();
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
.lead{margin:16px 0 0;color:var(--gz-muted);font-size:${LEAD}px;line-height:1.4}
.surface{background:var(--gz-white);border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 18px 36px -16px rgba(60,50,40,.28)}
.s1 .left{position:absolute;left:64px;top:64px;width:680px;height:872px;display:flex;flex-direction:column;justify-content:space-between}
.s1 .cards{display:flex;flex-direction:column;gap:20px}
.s1 .cards img{display:block;width:680px;border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 18px 36px -16px rgba(60,50,40,.24)}
.s1 .widget{position:absolute;left:784px;top:64px;width:752px;height:872px;box-sizing:border-box;padding:36px 28px 24px;display:flex;flex-direction:column}
.s1 .ring-wrap{flex:1;display:flex;align-items:center;justify-content:center}
.s1 .ring-wrap img{display:block;width:100%;height:auto}
.s2 .head{position:absolute;left:64px;top:64px}
.s2 .cols{position:absolute;left:64px;right:64px;top:220px;bottom:64px;display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:stretch}
.s2 .panel{box-sizing:border-box;padding:32px 32px 36px;background:var(--gz-paper);border:1px solid var(--gz-line, rgba(9,13,11,.12));overflow:hidden;display:flex;flex-direction:column}
.s2 .panel p{margin:0 0 24px;min-height:64px;font-size:${CAPTION}px;line-height:1.35}
.s2 .panel img{display:block;width:100%;margin-top:8px}
.s3 .text{position:absolute;left:64px;top:100px;width:410px}
.s3 .stage{position:absolute;left:520px;top:0;right:0;bottom:0;background:var(--gz-sand)}
.s3 .phone{position:absolute;width:400px;box-sizing:border-box;border:10px solid var(--gz-ink);border-radius:48px;overflow:hidden;background:var(--gz-paper);box-shadow:0 30px 50px -20px rgba(60,50,40,.45)}
.s3 .phone img{display:block;width:100%}
.s3 .p1{left:600px;top:48px}
.s3 .p2{left:1080px;top:110px}
</style></head><body>
<div class="gz-page"><section class="slide s1" id="s1"><div class="left"><div class="text"><p class="gz-eyebrow">Диалоговый чекап</p><h2 class="gz-screen-title">Чего сейчас не&nbsp;хватает и&nbsp;с&nbsp;чего начать</h2><p class="lead">Шесть направлений, двенадцать вопросов и один небольшой шаг</p></div>
<div class="cards"><img src="${assets.focusCard}" alt=""><img src="${assets.stepCard}" alt=""></div></div>
<div class="widget surface"><p class="gz-eyebrow">Шесть направлений</p><div class="ring-wrap"><img src="${assets.ring}" alt=""></div></div></section></div>
<div class="gz-page"><section class="slide s2" id="s2"><div class="head"><p class="gz-eyebrow">Как проходит</p><h2 class="gz-screen-title">Спокойный диалог и выбор направления</h2></div>
<div class="cols"><div class="panel surface"><p>Ответы на шкале частоты в формате переписки</p><img src="${assets.chat}" alt=""></div>
<div class="panel surface"><p>Шесть направлений с вашими ответами для выбора фокуса</p><img src="${assets.focusPick}" alt=""></div></div></section></div>
<div class="gz-page"><section class="slide s3" id="s3"><div class="text"><p class="gz-eyebrow">На телефоне</p><h2 class="gz-screen-title">Тот же диалог и результат</h2></div>
<div class="stage"></div><div class="phone p1"><img src="${assets.phoneChat}" alt=""></div><div class="phone p2"><img src="${assets.phoneResult}" alt=""></div></section></div>
</body></html>`;
writeFileSync(WORK + '/frames-slides-needs-checkup.html', html);

const page = await browser.newPage({viewport: {width: 1700, height: 1100}});
await page.goto(origin + '/work/frames-slides-needs-checkup.html');
await page.evaluate(async () => {
    await document.fonts.load('500 40px "Lora"', 'Чего сейчас не хватает');
    await document.fonts.load('400 26px "Onest"', 'Шесть направлений');
    await document.fonts.ready;
});
const check = await page.evaluate(() => {
    const loaded = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, ''));
    return {loaded: [...new Set(loaded)]};
});
if (!check.loaded.includes('Lora') || !check.loaded.includes('Onest')) throw new Error('Шрифты темы не загрузились');

const names = ['frame-1-result', 'frame-2-dialog', 'frame-3-phone'];
for (let i = 0; i < names.length; i++) {
    const shot = await page.locator('#s' + (i + 1)).screenshot();
    writeFileSync(WORK + `/${names[i]}.png`, shot);
    const webp = await toWebp(browser, shot);
    writeFileSync(OUT + names[i] + '.webp', webp);
    const view = await browser.newPage({viewport: {width: 560, height: 350}, deviceScaleFactor: 1});
    await view.setContent(`<body style="margin:0"><img src="data:image/webp;base64,${webp.toString('base64')}" style="display:block;width:560px;height:350px"></body>`);
    await view.waitForTimeout(200);
    writeFileSync(WORK + `/preview-${names[i]}.png`, await view.screenshot());
    await view.close();
}
await browser.close();
server.close();
