// Иллюстрации для слайдера страницы «Мои отношения с ребёнком» (na-odnoy-storone). Правила: docs/frames.md.
// Запуск: node interactive-src/scripts/frames/na-odnoy-storone.mjs
import {mkdirSync, writeFileSync} from 'node:fs';
import {serve, chromium, openInteractive, toWebp, ROOT, WORK} from './lib.mjs';

const SLUG = 'na-odnoy-storone';
const OUT = ROOT + 'interactive-src/covers/' + SLUG + '/';
const ANSWERS = [3, 4, 3, 1, 1, 2, 3, 2, 2, 4, 3, 3, 1, 2, 2];

mkdirSync(OUT, {recursive: true});
mkdirSync(WORK, {recursive: true});
const {server, origin} = await serve(SLUG);
const browser = await chromium.launch();
const png = async loc => 'data:image/png;base64,' + (await loc.screenshot()).toString('base64');
const settle = async page => { await page.clock.runFor(500); await page.waitForTimeout(400); };

async function answerScale(page, v) {
    await page.evaluate(n => {
        const r = document.getElementById('scale-input');
        r.value = String(n);
        r.dispatchEvent(new Event('input', {bubbles: true}));
        r.dispatchEvent(new PointerEvent('pointerup', {bubbles: true}));
    }, v);
    await settle(page);
}

const assets = {};

{
    const page = await openInteractive(browser, origin, {width: 1440, height: 1400, scale: 2});
    await settle(page);
    await page.locator('[data-age="1"]').click({force: true});
    await settle(page);

    for (let i = 0; i < ANSWERS.length; i++) {
        if (i === 3) {
            await page.evaluate(() => {
                const r = document.getElementById('scale-input');
                r.value = '3';
                r.dispatchEvent(new Event('input', {bubbles: true}));
                document.activeElement?.blur();
            });
            await page.waitForTimeout(150);
            assets.chat = await png(page.locator('#chat .col-8'));
        }
        await answerScale(page, ANSWERS[i]);
    }
    await page.locator('[data-resource="1"]').click({force: true});
    await settle(page);

    await page.addStyleTag({content: '#choices{max-width:660px}'});
    await page.evaluate(() => document.activeElement?.blur());
    assets.focusPick = await png(page.locator('#choices'));

    await page.locator('#choices .choice input').nth(1).click({force: true});
    await settle(page);
    await page.locator('#choices .choice input').nth(0).click({force: true});
    await settle(page);

    await page.addStyleTag({
        content: 'html,body{background:transparent!important}#result .focus-card,#result .step-card{width:540px!important;max-width:540px!important;box-sizing:border-box!important;padding:24px 28px!important;margin:0!important}#result .reflect-card,#result .insights-mini,#result .step-note{display:none!important}#bridges-wrap{width:680px!important;display:grid;gap:14px;background:transparent!important}'
    });
    await page.waitForTimeout(250);
    assets.focusCard = 'data:image/png;base64,' + (await page.locator('#result .focus-card').screenshot({omitBackground: true})).toString('base64');
    assets.stepCard = 'data:image/png;base64,' + (await page.locator('#result .step-card').screenshot({omitBackground: true})).toString('base64');
    assets.bridges = 'data:image/png;base64,' + (await page.locator('#bridges-wrap').screenshot({omitBackground: true})).toString('base64');
    await page.close();
}

{
    const page = await openInteractive(browser, origin, {width: 390, height: 844, scale: 2});
    await page.addStyleTag({content: '#nav{display:none}'});
    await settle(page);
    await page.locator('[data-age="1"]').click({force: true});
    await settle(page);
    for (let i = 0; i < 4; i++) await answerScale(page, ANSWERS[i]);
    await page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });
    assets.phoneChat = 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
    for (let i = 4; i < ANSWERS.length; i++) await answerScale(page, ANSWERS[i]);
    await page.locator('[data-resource="1"]').click({force: true});
    await settle(page);
    await page.locator('#choices .choice input').nth(1).click({force: true});
    await settle(page);
    await page.locator('#choices .choice input').nth(0).click({force: true});
    await settle(page);
    await page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });
    assets.phoneResult = 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
    await page.close();
}

const html = `<!doctype html><html lang="ru" data-serif="lora"><head><meta charset="utf-8">
<link rel="stylesheet" href="/theme/css/styles.css"><style>
body{margin:0;background:#8a8a8a}
.slide{position:relative;width:1600px;height:1000px;margin:0 0 20px;overflow:hidden;background:var(--gz-paper)}
.slide .gz-eyebrow{margin:0;font-size:22px}
.slide .gz-screen-title{--gz-title-size:40px;margin:12px 0 0}
.lead{margin:16px 0 0;color:var(--gz-muted);font-size:26px;line-height:1.4}
.surface{background:var(--gz-white);border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 18px 36px -16px rgba(60,50,40,.28)}
.bento .left{position:absolute;left:64px;top:64px;width:680px;height:872px;display:flex;flex-direction:column;justify-content:space-between}
.bento .cards{display:flex;flex-direction:column;gap:20px}
.bento .cards img{display:block;width:680px;border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 18px 36px -16px rgba(60,50,40,.24)}
.bento .widget{position:absolute;left:784px;top:64px;width:752px;height:872px;box-sizing:border-box;padding:40px 36px 36px;display:flex;flex-direction:column;justify-content:space-between}
.bento .map-slot{flex:1;display:flex;align-items:center;justify-content:center;padding-top:16px}
.bento .map-slot img{display:block;width:100%;max-height:100%;object-fit:contain}
.s2 .head{position:absolute;left:64px;top:64px}
.s2 .cols{position:absolute;left:64px;right:64px;top:220px;bottom:64px;display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:stretch}
.s2 .panel{box-sizing:border-box;padding:32px 32px 36px;background:var(--gz-paper);border:1px solid var(--gz-line, rgba(9,13,11,.12));overflow:hidden;display:flex;flex-direction:column}
.s2 .panel p{margin:0 0 24px;min-height:64px;font-size:24px;line-height:1.35}
.s2 .panel img{display:block;width:100%;margin-top:8px}
.s3 .text{position:absolute;left:64px;top:100px;width:410px}
.s3 .stage{position:absolute;left:520px;top:0;right:0;bottom:0;background:var(--gz-sand)}
.s3 .phone{position:absolute;width:400px;box-sizing:border-box;border:10px solid var(--gz-ink);border-radius:48px;overflow:hidden;background:var(--gz-paper);box-shadow:0 30px 50px -20px rgba(60,50,40,.45)}
.s3 .phone img{display:block;width:100%}
.s3 .p1{left:600px;top:48px}
.s3 .p2{left:1080px;top:110px}
</style></head><body>
<div class="gz-page"><section class="slide bento s1" id="s1"><div class="left"><div class="text"><p class="gz-eyebrow">Мои отношения с&nbsp;ребёнком</p><h2 class="gz-screen-title">Что держит контакт и&nbsp;с&nbsp;чего начать</h2><p class="lead">Пять тем, пятнадцать вопросов по&nbsp;возрасту и&nbsp;один шаг</p></div>
<div class="cards"><img src="${assets.focusCard}" alt=""><img src="${assets.stepCard}" alt=""></div></div>
<div class="widget surface"><p class="gz-eyebrow">Как складывается общение</p><div class="map-slot"><img src="${assets.bridges}" alt=""></div></div></section></div>
<div class="gz-page"><section class="slide s2" id="s2"><div class="head"><p class="gz-eyebrow">Как проходит</p><h2 class="gz-screen-title">Спокойный диалог и&nbsp;выбор фокуса</h2></div>
<div class="cols"><div class="panel surface"><p>Ответы на шкале частоты с учётом возраста ребёнка</p><img src="${assets.chat}" alt=""></div>
<div class="panel surface"><p>Пять направлений с вашими ответами для выбора фокуса</p><img src="${assets.focusPick}" alt=""></div></div></section></div>
<div class="gz-page"><section class="slide s3" id="s3"><div class="text"><p class="gz-eyebrow">На телефоне</p><h2 class="gz-screen-title">Тот же диалог и&nbsp;карта контакта</h2></div>
<div class="stage"></div><div class="phone p1"><img src="${assets.phoneChat}" alt=""></div><div class="phone p2"><img src="${assets.phoneResult}" alt=""></div></section></div>
</body></html>`;
writeFileSync(WORK + '/frames-slides-na-odnoy-storone.html', html);

const page = await browser.newPage({viewport: {width: 1700, height: 1100}});
await page.goto(origin + '/work/frames-slides-na-odnoy-storone.html');
await page.evaluate(() => document.fonts.ready);
const names = ['frame-1-result', 'frame-2-dialog', 'frame-3-phone'];
for (let i = 0; i < names.length; i++) {
    const shot = await page.locator('#s' + (i + 1)).screenshot();
    const webp = await toWebp(browser, shot);
    writeFileSync(OUT + names[i] + '.webp', webp);
}
await browser.close();
server.close();
