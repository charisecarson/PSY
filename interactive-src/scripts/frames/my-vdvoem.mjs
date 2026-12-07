// Иллюстрации для слайдера страницы «Мы вдвоём». Правила: docs/frames.md.
// Запуск: node interactive-src/scripts/frames/my-vdvoem.mjs
import {mkdirSync, writeFileSync} from 'node:fs';
import {serve, chromium, openInteractive, toWebp, ROOT, WORK} from './lib.mjs';

const SLUG = 'my-vdvoem';
const OUT = ROOT + 'interactive-src/covers/' + SLUG + '/';
const T = 40, EYEBROW = 22, LEAD = 26, CAPTION = 24;

// 18 ответов (6 направлений × 3 вопроса): даёт все 3 цвета градации (#d4836a, #8fa3d4, #2e50c8).
// Индексы 6, 14, 17 >= 2, чтобы не срабатывало предупреждение о границах при съёмке кадров.
const ANSWERS_SOLO = [
    1, 1, 2, // Контакт и поддержка (1.33 — терракота #d4836a)
    2, 2, 3, // Разговоры и потребности (2.33 — голубой #8fa3d4)
    2, 2, 3, // Разногласия и примирение (2.33 — голубой #8fa3d4)
    3, 4, 3, // Повседневное партнёрство (3.33 — синий #2e50c8)
    1, 2, 2, // Нежность и близость (1.67 — голубой #8fa3d4)
    3, 4, 4  // Общее и личное (3.67 — синий #2e50c8)
];

// Ответы второго участника для парного режима: контрастные расхождения и общая опора.
const ANSWERS_PARTNER_B = [
    3, 3, 2, // 2.67 (расхождение с A)
    2, 3, 3, // 2.67
    3, 4, 3, // 3.33
    2, 2, 1, // 1.67 (расхождение с A)
    3, 3, 3, // 3.00
    4, 3, 4  // 3.67 (общая опора)
];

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
        r.dispatchEvent(new Event('change', {bubbles: true}));
    }, v);
    await settle(page);
}

async function passSafety(page) {
    for (let i = 0; i < 2; i++) {
        await page.locator('[data-safety="no"]').click({force: true});
        await settle(page);
    }
}

async function pickChoice(page, index = 0) {
    await page.locator('#choices .choice input').nth(index).click({force: true});
    await settle(page);
}

const assets = {};

// 1а. Соло-режим (десктоп)
{
    const page = await openInteractive(browser, origin, {width: 1440, height: 1400, scale: 3});
    await settle(page);
    await page.locator('[data-mode="solo"]').click({force: true});
    await settle(page);
    await passSafety(page);

    for (let i = 0; i < ANSWERS_SOLO.length; i++) {
        if (i === 3) {
            await page.evaluate(() => document.activeElement?.blur());
            await page.waitForTimeout(150);
            assets.chat = await png(page.locator('#chat .col-8'));
        }
        await answerScale(page, ANSWERS_SOLO[i]);
    }

    await page.addStyleTag({content: '#choices{max-width:660px}'});
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(200);
    assets.focusPick = await png(page.locator('#choices'));

    await pickChoice(page, 0);
    await pickChoice(page, 0);

    await page.addStyleTag({
        content: 'html,body{background:transparent!important}' +
            '#result .focus-card,#result .step-card{width:540px!important;max-width:540px!important;box-sizing:border-box!important;padding:26px 30px!important;margin:0!important}' +
            '#result .reflect-card,#result .insights-mini,#result .radar-detail{display:none!important}#result .radar-stage{grid-template-columns:1fr!important}#result .radar-svg{max-width:560px!important;width:560px!important}#result .ring-legend{font-size:15px!important;padding-top:18px!important}#map-wrap{width:620px!important;background:transparent!important}'
    });
    await page.waitForTimeout(300);
    assets.focusCard = 'data:image/png;base64,' + (await page.locator('#result .focus-card').screenshot({omitBackground: true})).toString('base64');
    assets.stepCard = 'data:image/png;base64,' + (await page.locator('#result .step-card').screenshot({omitBackground: true})).toString('base64');
    assets.soloMap = await png(page.locator('#map-wrap'));
    await page.close();
}

// 1б. Парный режим (десктоп)
{
    const page = await openInteractive(browser, origin, {width: 1440, height: 1400, scale: 3});
    await settle(page);
    await page.locator('[data-mode="pair"]').click({force: true});
    await settle(page);

    await passSafety(page);
    for (const v of ANSWERS_SOLO) await answerScale(page, v);
    await pickChoice(page, 0);

    await page.locator('[data-handoff="next"]').click();
    await settle(page);

    await passSafety(page);
    for (const v of ANSWERS_PARTNER_B) await answerScale(page, v);
    await pickChoice(page, 3);

    await page.locator('[data-consent="allow"]').click();
    await settle(page);
    await page.locator('[data-consent="allow"]').click();
    await settle(page);

    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(200);
    await page.addStyleTag({content: 'html,body{background:transparent!important}#result .radar-detail{display:none!important}#result .radar-stage{grid-template-columns:1fr!important}#result .radar-svg{max-width:560px!important;width:560px!important}#result .ring-legend{font-size:15px!important;padding-top:18px!important}#map-wrap{width:620px!important;background:transparent!important}'});
    assets.pairMap = await png(page.locator('#map-wrap'));
    await page.addStyleTag({
        content: 'html,body{background:transparent!important}#result .radar-card{display:none!important}' +
            '#result .values-card.col-4{width:680px!important;max-width:680px!important;box-sizing:border-box!important;padding:24px 28px!important;margin:0!important;gap:10px!important}#result .answer-list{gap:2px!important}#result .value-row{padding:7px 10px!important;gap:5px!important}#result .pair-bars{gap:3px!important}'
    });
    await page.waitForTimeout(200);
    assets.pairValues = 'data:image/png;base64,' + (await page.locator('#result .values-card.col-4').screenshot({omitBackground: true})).toString('base64');
    await page.close();
}

// 1в. Телефон (390×844 @ 3×, без #nav)
{
    const page = await openInteractive(browser, origin, {width: 390, height: 844, scale: 3});
    await page.addStyleTag({content: '#nav{display:none}'});
    const shot = async () => {
        await page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });
        await page.waitForTimeout(250);
        return 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
    };
    await settle(page);
    await page.locator('[data-mode="solo"]').click({force: true});
    await settle(page);
    await passSafety(page);

    for (let i = 0; i < 6; i++) await answerScale(page, ANSWERS_SOLO[i]);
    assets.phoneChat = await shot();

    for (let i = 6; i < ANSWERS_SOLO.length; i++) await answerScale(page, ANSWERS_SOLO[i]);
    await pickChoice(page, 0);
    await pickChoice(page, 0);
    assets.phoneResult = await shot();
    await page.close();
}

const html = `<!doctype html><html lang="ru" data-serif="lora"><head><meta charset="utf-8">
<link rel="stylesheet" href="/theme/css/styles.css">
<style>
body{margin:0;background:#8a8a8a}
.slide{position:relative;width:1600px;height:1000px;margin:0 0 20px;overflow:hidden;background:var(--gz-paper)}
.slide .gz-eyebrow{margin:0;font-size:${EYEBROW}px}
.slide .gz-screen-title{--gz-title-size:${T}px;margin:12px 0 0}
.lead{margin:16px 0 0;color:var(--gz-muted);font-size:${LEAD}px;line-height:1.4}
.surface{background:var(--gz-white);border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 18px 36px -16px rgba(60,50,40,.28)}
.bento .left{position:absolute;left:64px;top:64px;width:680px;height:872px;display:flex;flex-direction:column;justify-content:space-between}
.bento .cards{display:flex;flex-direction:column;gap:20px}
.bento .cards img{display:block;width:680px;border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 18px 36px -16px rgba(60,50,40,.24)}
.bento .widget{position:absolute;left:784px;top:64px;width:752px;height:872px;box-sizing:border-box;padding:36px 28px 24px;display:flex;flex-direction:column}
.bento .map-slot{flex:1;display:flex;align-items:center;justify-content:center}
.bento .map-slot img{display:block;width:100%;max-height:100%;object-fit:contain}
.s3 .head{position:absolute;left:64px;top:64px}
.s3 .cols{position:absolute;left:64px;right:64px;top:220px;bottom:64px;display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:stretch}
.s3 .panel{box-sizing:border-box;padding:32px 32px 36px;background:var(--gz-paper);border:1px solid var(--gz-line, rgba(9,13,11,.12));overflow:hidden;display:flex;flex-direction:column}
.s3 .panel p{margin:0 0 24px;min-height:64px;font-size:${CAPTION}px;line-height:1.35}
.s3 .panel img{display:block;width:100%;margin-top:8px}
.s4 .text{position:absolute;left:64px;top:100px;width:410px}
.s4 .stage{position:absolute;left:520px;top:0;right:0;bottom:0;background:var(--gz-sand)}
.s4 .phone{position:absolute;width:400px;box-sizing:border-box;border:10px solid var(--gz-ink);border-radius:48px;overflow:hidden;background:var(--gz-paper);box-shadow:0 30px 50px -20px rgba(60,50,40,.45)}
.s4 .phone img{display:block;width:100%}
.s4 .p1{left:600px;top:48px}
.s4 .p2{left:1080px;top:110px}
</style></head><body>
<div class="gz-page"><section class="slide bento s1" id="s1"><div class="left"><div class="text"><p class="gz-eyebrow">Карта отношений</p><h2 class="gz-screen-title">Что вас сближает и&nbsp;с&nbsp;чего начать</h2><p class="lead">Шесть направлений, восемнадцать вопросов и&nbsp;один небольшой шаг</p></div>
<div class="cards"><img src="${assets.focusCard}" alt=""><img src="${assets.stepCard}" alt=""></div></div>
<div class="widget surface"><p class="gz-eyebrow">Карта близости</p><div class="map-slot"><img src="${assets.soloMap}" alt=""></div></div></section></div>
<div class="gz-page"><section class="slide bento s2" id="s2"><div class="left"><div class="text"><p class="gz-eyebrow">Режим пары</p><h2 class="gz-screen-title">Два взгляда на&nbsp;одной карте</h2><p class="lead">Каждый отвечает по&nbsp;очереди, а&nbsp;сравнение открывается с&nbsp;согласия обоих</p></div>
<div class="cards"><img src="${assets.pairValues}" alt=""></div></div>
<div class="widget surface"><p class="gz-eyebrow">Карта близости вдвоём</p><div class="map-slot"><img src="${assets.pairMap}" alt=""></div></div></section></div>
<div class="gz-page"><section class="slide s3" id="s3"><div class="head"><p class="gz-eyebrow">Как проходит</p><h2 class="gz-screen-title">Спокойный диалог и&nbsp;выбор фокуса</h2></div>
<div class="cols"><div class="panel surface"><p>Ответы на шкале частоты в формате переписки</p><img src="${assets.chat}" alt=""></div>
<div class="panel surface"><p>Шесть направлений с вашими ответами для выбора фокуса</p><img src="${assets.focusPick}" alt=""></div></div></section></div>
<div class="gz-page"><section class="slide s4" id="s4"><div class="text"><p class="gz-eyebrow">На телефоне</p><h2 class="gz-screen-title">Тот же диалог и&nbsp;карта отношений</h2></div>
<div class="stage"></div><div class="phone p1"><img src="${assets.phoneChat}" alt=""></div><div class="phone p2"><img src="${assets.phoneResult}" alt=""></div></section></div>
</body></html>`;
writeFileSync(WORK + '/frames-slides-my-vdvoem.html', html);

const page = await browser.newPage({viewport: {width: 1700, height: 1100}});
await page.goto(origin + '/work/frames-slides-my-vdvoem.html');
await page.evaluate(async () => {
    await document.fonts.load('500 40px "Lora"', 'Что вас сближает');
    await document.fonts.load('400 26px "Onest"', 'Карта близости');
    await document.fonts.ready;
});
const check = await page.evaluate(() => {
    const loaded = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, ''));
    return {loaded: [...new Set(loaded)]};
});
if (!check.loaded.includes('Lora') || !check.loaded.includes('Onest')) throw new Error('Шрифты темы не загрузились');

const names = ['frame-1-result', 'frame-2-pair', 'frame-3-dialog', 'frame-4-phone'];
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
