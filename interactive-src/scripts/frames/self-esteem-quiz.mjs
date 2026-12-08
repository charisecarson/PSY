// Иллюстрации для слайдера страницы «Как вы относитесь к себе». Правила: docs/frames.md.
// Запуск: node interactive-src/scripts/frames/self-esteem-quiz.mjs
import {mkdirSync, writeFileSync} from 'node:fs';
import {serve, chromium, openInteractive, toWebp, ROOT, WORK} from './lib.mjs';

const SLUG = 'self-esteem-quiz';
const OUT = ROOT + 'interactive-src/covers/' + SLUG + '/';
const T = 40, EYEBROW = 22, LEAD = 24, CAPTION = 24;
const ANSWERS = [0, 1, 0, 0, 2, 1];

mkdirSync(OUT, {recursive: true});
mkdirSync(WORK, {recursive: true});
const {server, origin} = await serve(SLUG);
const browser = await chromium.launch();
const png = async loc => 'data:image/png;base64,' + (await loc.screenshot()).toString('base64');

const settle = async page => { await page.clock.runFor(400); await page.waitForTimeout(260); };

const assets = {};
{
    const page = await openInteractive(browser, origin, {width: 1440, height: 1800, scale: 2});
    await settle(page);
    for (let i = 0; i < ANSWERS.length; i++) {
        if (i === 3) {
            await page.addStyleTag({content: '#conversation .col-8{width:640px!important;max-width:640px!important}.chat{height:240px!important}'});
            await page.evaluate(() => { const l = document.getElementById('messages'); l.scrollTop = l.scrollHeight; document.activeElement?.blur(); });
            await page.waitForTimeout(180);
            assets.chat = await png(page.locator('#conversation .col-8'));
        }
        await page.locator('#chat-choices button').nth(ANSWERS[i]).click();
        await settle(page);
    }
    await page.locator('#example-chips button').nth(0).click();
    await page.locator('#example-chips button').nth(2).click();
    await page.addStyleTag({content: '#examples-view .col-main{width:640px!important;max-width:640px!important}'});
    await page.waitForTimeout(150);
    assets.examples = await png(page.locator('#examples-view .col-main'));
    await page.locator('#next-to-topic').click();
    await settle(page);
    await page.locator('#topic-choices button').nth(0).click();
    await settle(page);
    await page.addStyleTag({content: '#result .grid{grid-template-columns:1fr!important;align-items:start!important}#result .col-text,#result .col-main{grid-column:1/-1!important}#result .focus-card,#result .step-card{width:680px!important;max-width:680px!important;padding:24px 30px!important;margin:0!important;border-radius:0!important;box-shadow:none!important}#result .widget{width:688px!important;max-width:688px!important;padding:0!important;box-shadow:none!important}'});
    await page.waitForTimeout(250);
    assets.focusCard = await png(page.locator('#result .focus-card'));
    assets.stepCard = await png(page.locator('#result .step-card'));
    assets.ring = await png(page.locator('#result .widget'));
    await page.close();
}
{
    const page = await openInteractive(browser, origin, {width: 390, height: 810, scale: 2});
    await page.addStyleTag({content: '#nav{display:none!important}.screen{padding-top:24px!important}'});
    await settle(page);
    for (let i = 0; i < 3; i++) {
        await page.locator('#chat-choices button').nth(ANSWERS[i]).click();
        await settle(page);
    }
    assets.phoneChat = 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
    for (let i = 3; i < ANSWERS.length; i++) {
        await page.locator('#chat-choices button').nth(ANSWERS[i]).click();
        await settle(page);
    }
    await page.locator('#example-chips button').nth(0).click();
    await page.locator('#next-to-topic').click();
    await settle(page);
    await page.locator('#topic-choices button').nth(0).click();
    await settle(page);
    assets.phoneResult = 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
    await page.close();
}

const html = `<!doctype html><html lang="ru" data-serif="lora"><head><meta charset="utf-8">
<link rel="stylesheet" href="/theme/css/styles.css">
<style>
body{margin:0;background:#8a8a8a}
.slide{position:relative;width:1600px;height:1000px;margin:0 0 20px;overflow:hidden;background:var(--gz-paper)}
.slide .gz-eyebrow{margin:0;font-size:${EYEBROW}px}
.slide .gz-screen-title{--gz-title-size:${T}px;margin:10px 0 0}
.lead{margin:12px 0 0;color:var(--gz-muted);font-size:${LEAD}px;line-height:1.35}
.surface{background:var(--gz-white);border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 18px 36px -16px rgba(60,50,40,.28)}
.s1 .left{position:absolute;left:64px;top:64px;width:680px;height:872px;display:flex;flex-direction:column;justify-content:space-between}
.s1 .cards{display:flex;flex-direction:column;gap:18px}
.s1 .cards img{display:block;width:680px;height:auto;border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 18px 36px -16px rgba(60,50,40,.24)}
.s1 .widget{position:absolute;left:784px;top:64px;width:752px;height:872px;box-sizing:border-box;padding:36px 32px 28px;display:flex;flex-direction:column}
.s1 .chart-wrap{flex:1;min-height:0;display:flex;align-items:center;justify-content:center}
.s1 .chart-wrap img{display:block;max-width:100%;max-height:100%;width:auto;height:auto}
.s2 .head{position:absolute;left:64px;top:64px}
.s2 .cols{position:absolute;left:64px;right:64px;top:210px;bottom:64px;display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:stretch}
.s2 .panel{box-sizing:border-box;padding:28px 28px 24px;background:var(--gz-paper);border:1px solid var(--gz-line, rgba(9,13,11,.12));overflow:hidden;display:flex;flex-direction:column}
.s2 .panel p{margin:0 0 18px;min-height:64px;font-size:${CAPTION}px;line-height:1.32}
.s2 .panel-img{flex:1;min-height:0;display:flex;align-items:flex-start;justify-content:center}
.s2 .panel-img img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;border-radius:var(--gz-radius-large)}
.s3 .text{position:absolute;left:64px;top:100px;width:410px}
.s3 .stage{position:absolute;left:520px;top:0;right:0;bottom:0;background:var(--gz-sand)}
.s3 .phone{position:absolute;width:400px;box-sizing:border-box;border:10px solid var(--gz-ink);border-radius:48px;overflow:hidden;background:var(--gz-paper);box-shadow:0 30px 50px -20px rgba(60,50,40,.45)}
.s3 .phone img{display:block;width:100%;height:auto}
.s3 .p1{left:600px;top:48px}
.s3 .p2{left:1080px;top:110px}
</style></head><body>
<div class="gz-page"><section class="slide s1" id="s1"><div class="left"><div class="text"><p class="gz-eyebrow">Упражнение</p><h2 class="gz-screen-title">Как вы относитесь к&nbsp;себе сейчас</h2><p class="lead">Шесть ситуаций, живое описание и&nbsp;тема для&nbsp;размышления</p></div>
<div class="cards"><img src="${assets.focusCard}" alt=""><img src="${assets.stepCard}" alt=""></div></div>
<div class="widget surface"><div class="chart-wrap"><img src="${assets.ring}" alt=""></div></div></section></div>
<div class="gz-page"><section class="slide s2" id="s2"><div class="head"><p class="gz-eyebrow">Как проходит</p><h2 class="gz-screen-title">Спокойный диалог и&nbsp;примеры из&nbsp;жизни</h2></div>
<div class="cols"><div class="panel surface"><p>Шесть повседневных ситуаций в формате переписки</p><div class="panel-img"><img src="${assets.chat}" alt=""></div></div>
<div class="panel surface"><p>Выбор недавних примеров и возможность дописать свой</p><div class="panel-img"><img src="${assets.examples}" alt=""></div></div></div></section></div>
<div class="gz-page"><section class="slide s3" id="s3"><div class="text"><p class="gz-eyebrow">На телефоне</p><h2 class="gz-screen-title">Тот же диалог и&nbsp;описание</h2></div>
<div class="stage"></div><div class="phone p1"><img src="${assets.phoneChat}" alt=""></div><div class="phone p2"><img src="${assets.phoneResult}" alt=""></div></section></div>
</body></html>`;
writeFileSync(WORK + '/frames-slides-self-esteem-quiz.html', html);

const page = await browser.newPage({viewport: {width: 1760, height: 1200}});
await page.goto(origin + '/work/frames-slides-self-esteem-quiz.html');
await page.evaluate(async () => {
    await document.fonts.load('500 40px "Lora"', 'Как вы относитесь к себе');
    await document.fonts.load('400 24px "Onest"', 'Шесть ситуаций');
    await document.fonts.ready;
});
const names = ['frame-1-result', 'frame-2-dialog', 'frame-3-phone'];
for (let i = 0; i < names.length; i++) {
    const shot = await page.locator('#s' + (i + 1)).screenshot();
    const webp = await toWebp(browser, shot);
    writeFileSync(OUT + names[i] + '.webp', webp);
}
await browser.close();
server.close();
