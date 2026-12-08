// Иллюстрации для слайдера страницы «Готовность к браку». Правила: docs/frames.md.
// Запуск: node interactive-src/scripts/frames/gotovnost-k-braku.mjs
import {mkdirSync, writeFileSync} from 'node:fs';
import {serve, chromium, openInteractive, toWebp, ROOT, WORK} from './lib.mjs';

const SLUG = 'gotovnost-k-braku';
const OUT = ROOT + 'interactive-src/covers/' + SLUG + '/';
const T = 40, EYEBROW = 22, LEAD = 24, CAPTION = 24;

// 15 ответов (5 сфер × 3 утверждения):
// Индексы 1 (pressure) и 2 (safety) >= 2, чтобы на обложке не срабатывали флаги давления/безопасности.
// Даёт все 3 цвета градации (#d4836a терракота, #8fa3d4 голубой, #2e50c8 синий).
const ANSWERS_SOLO = [
    3, 4, 3, // Решение (3.33 — синий, Ясно)
    1, 1, 2, // Деньги и обязанности (1.33 — терракота, Нужен разговор) — в фокус
    2, 3, 2, // Границы новой семьи (2.33 — голубой, Часть обсуждена)
    1, 2, 1, // Дети и родительство (1.33 — терракота, Нужен разговор)
    3, 4, 4  // Близость и споры (3.67 — синий, Ясно)
];

// Ответы второго участника для парного режима: контрастные расхождения и общие опоры.
const ANSWERS_PARTNER_B = [
    3, 4, 4, // Решение (3.67 — близкий взгляд)
    3, 3, 2, // Деньги и обязанности (2.67 — разный взгляд с A)
    2, 2, 3, // Границы новой семьи (2.33 — близкий взгляд)
    3, 3, 3, // Дети и родительство (3.00 — разный взгляд с A)
    3, 3, 4  // Близость и споры (3.33 — близкий взгляд)
];

mkdirSync(OUT, {recursive: true});
mkdirSync(WORK, {recursive: true});
const {server, origin} = await serve(SLUG);
const browser = await chromium.launch();
const png = async (loc, opts) => 'data:image/png;base64,' + (await loc.screenshot(opts)).toString('base64');

const settle = async page => { await page.clock.runFor(400); await page.waitForTimeout(260); };

async function answerScale(page, v) {
    await page.evaluate(n => {
        const r = document.getElementById('scale-input');
        r.value = String(n);
        r.dispatchEvent(new Event('input', {bubbles: true}));
        r.dispatchEvent(new Event('change', {bubbles: true}));
    }, v);
    await settle(page);
}

const assets = {};

// 1а. Соло-режим (десктоп 1440×1800 @ 3×)
{
    const page = await openInteractive(browser, origin, {width: 1440, height: 1800, scale: 3});
    await settle(page);

    // Ширина 820 px: все 5 подписей шкалы 0–4 свободно помещаются без наложений.
    await page.addStyleTag({content: '#chat .col-8{width:820px!important;max-width:820px!important}.chat{height:290px!important}'});
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(160);
    assets.modePick = await png(page.locator('#chat .col-8'));

    await page.locator('[data-mode="solo"]').click({force: true});
    await settle(page);

    for (let i = 0; i < ANSWERS_SOLO.length; i++) {
        if (i === 3) {
            await page.evaluate(() => {
                const m = document.getElementById('messages');
                m.scrollTop = m.scrollHeight;
                document.activeElement?.blur();
            });
            await page.waitForTimeout(160);
            assets.chat = await png(page.locator('#chat .col-8'));
        }
        await answerScale(page, ANSWERS_SOLO[i]);
    }

    await page.locator('[data-focus="1"]').click({force: true});
    await settle(page);
    await page.locator('[data-step="0"]').click({force: true});
    await settle(page);

    const hasActive = await page.evaluate(() => document.getElementById('viz-svg').classList.contains('has-active'));
    if (hasActive) throw new Error('На графике результата не должно быть приглушения has-active');

    await page.addStyleTag({
        content: `
            html, body { background: transparent !important; }
            #result .res-hero { grid-template-columns: 1fr !important; align-items: start !important; }
            #result .result-stack { grid-column: 1 / -1 !important; width: 660px !important; }
            #result .focus-card, #result .step-card, #result .reflect-card {
                width: 660px !important; max-width: 660px !important;
                box-sizing: border-box !important; padding: 22px 26px !important; margin: 0 !important;
                border-radius: 0 !important; box-shadow: none !important;
            }
            #edit-focus, #edit-step { display: none !important; }
            #compare-section { grid-template-columns: 1fr !important; }
            #result .viz-card {
                width: 708px !important; max-width: 708px !important;
                box-sizing: border-box !important; padding: 0 !important;
                background: transparent !important; box-shadow: none !important; border: 0 !important;
            }
            #result .viz-head { display: none !important; }
            #result .viz-svg { max-width: 708px !important; width: 708px !important; }
            #result .viz-legend { font-size: 15px !important; padding-top: 16px !important; }
        `
    });
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(220);
    assets.focusCard = await png(page.locator('#result .focus-card'), {omitBackground: true});
    assets.stepCard = await png(page.locator('#result .step-card'), {omitBackground: true});
    assets.reflectCard = await png(page.locator('#result .reflect-card'), {omitBackground: true});
    assets.soloViz = await png(page.locator('#result .viz-card'), {omitBackground: true});
    await page.close();
}

// 1б. Парный режим (десктоп 1440×1800 @ 3×)
{
    const page = await openInteractive(browser, origin, {width: 1440, height: 1800, scale: 3});
    await settle(page);
    await page.locator('[data-mode="pair"]').click({force: true});
    await settle(page);

    for (const v of ANSWERS_SOLO) await answerScale(page, v);
    await page.locator('[data-handoff="next"]').click();
    await settle(page);

    for (const v of ANSWERS_PARTNER_B) await answerScale(page, v);
    await page.locator('[data-consent="p2"]').click();
    await settle(page);
    await page.locator('[data-consent="p1"]').click();
    await settle(page);

    // Показываем в #viz-detail сферу «Дети и родительство» («Выбрано на карте»),
    // но снимаем has-active, чтобы все 5 мостов на графике оставались в полном контрасте (opacity: 1).
    await page.evaluate(() => {
        const item = document.querySelector('#viz-svg .viz-item[data-domain="3"]');
        if (item) item.dispatchEvent(new MouseEvent('click', {bubbles: true}));
        const svg = document.getElementById('viz-svg');
        svg.classList.remove('has-active');
        svg.querySelectorAll('.viz-item').forEach(g => g.classList.remove('is-active'));
    });
    await page.waitForTimeout(160);

    await page.addStyleTag({
        content: `
            html, body { background: transparent !important; }
            #result .res-hero { grid-template-columns: 1fr !important; align-items: start !important; }
            #result .result-stack { grid-column: 1 / -1 !important; width: 660px !important; }
            #compare-section { grid-template-columns: 1fr !important; }
            #viz-detail, #result .step-card, #result .reflect-card {
                width: 660px !important; max-width: 660px !important;
                box-sizing: border-box !important; padding: 22px 26px !important; margin: 0 !important;
                border-radius: 0 !important; box-shadow: none !important;
            }
            #make-focus-btn, #edit-step { display: none !important; }
            #result .viz-card {
                width: 708px !important; max-width: 708px !important;
                box-sizing: border-box !important; padding: 0 !important;
                background: transparent !important; box-shadow: none !important; border: 0 !important;
            }
            #result .viz-head { display: none !important; }
            #result .viz-svg { max-width: 708px !important; width: 708px !important; }
            #result .viz-legend { font-size: 15px !important; padding-top: 16px !important; }
        `
    });
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(220);
    assets.pairDetail = await png(page.locator('#viz-detail'), {omitBackground: true});
    assets.pairStep = await png(page.locator('#result .step-card'), {omitBackground: true});
    assets.pairReflect = await png(page.locator('#result .reflect-card'), {omitBackground: true});
    assets.pairViz = await png(page.locator('#result .viz-card'), {omitBackground: true});
    await page.close();
}

// 1в. Телефон (строго 390×844 @ 3×, без #nav)
{
    const page = await openInteractive(browser, origin, {width: 390, height: 844, scale: 3});
    await page.addStyleTag({content: '#nav{display:none!important}.screen{padding-top:24px!important}#result .result-actions{margin-top:80px!important}'});
    await settle(page);
    await page.locator('[data-mode="solo"]').click({force: true});
    await settle(page);

    for (let i = 0; i < 4; i++) await answerScale(page, ANSWERS_SOLO[i]);
    await page.evaluate(() => {
        const m = document.getElementById('messages');
        m.scrollTop = m.scrollHeight;
        document.activeElement?.blur();
        window.scrollTo(0, 0);
    });
    await page.waitForTimeout(200);
    assets.phoneChat = 'data:image/png;base64,' + (await page.screenshot()).toString('base64');

    for (let i = 4; i < ANSWERS_SOLO.length; i++) await answerScale(page, ANSWERS_SOLO[i]);
    await page.locator('[data-focus="1"]').click({force: true});
    await settle(page);
    await page.locator('[data-step="0"]').click({force: true});
    await settle(page);
    await page.evaluate(() => {
        document.activeElement?.blur();
        const sec = document.getElementById('compare-section');
        window.scrollTo(0, sec.getBoundingClientRect().top + window.scrollY - 20);
    });
    await page.waitForTimeout(200);
    assets.phoneResult = 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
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
.bento .left{position:absolute;left:64px;top:64px;width:660px;height:872px;display:flex;flex-direction:column;justify-content:flex-start;gap:26px}
.bento .cards{display:flex;flex-direction:column;gap:16px}
.bento .cards img{display:block;width:660px;height:auto;border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 18px 36px -16px rgba(60,50,40,.24)}
.bento .widget{position:absolute;left:764px;top:64px;width:772px;height:872px;box-sizing:border-box;padding:36px 32px 28px;display:flex;flex-direction:column}
.bento .widget-sub{margin:10px 0 0;color:var(--gz-muted);font-size:20px;line-height:1.4}
.bento .chart-wrap{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;margin-top:12px}
.bento .chart-wrap img{display:block;max-width:100%;max-height:100%;width:auto;height:auto}
.s3 .head{position:absolute;left:64px;top:64px}
.s3 .cols{position:absolute;left:64px;right:64px;top:210px;bottom:64px;display:grid;grid-template-columns:1fr 1fr;gap:80px;align-items:stretch}
.s3 .panel{box-sizing:border-box;padding:28px 28px 24px;background:var(--gz-paper);border:1px solid var(--gz-line, rgba(9,13,11,.12));overflow:hidden;display:flex;flex-direction:column}
.s3 .panel p{margin:0 0 18px;min-height:64px;font-size:${CAPTION}px;line-height:1.32}
.s3 .panel-img{flex:1;min-height:0;display:flex;align-items:center;justify-content:center}
.s3 .panel-img img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;border-radius:var(--gz-radius-large)}
.s4 .text{position:absolute;left:64px;top:100px;width:410px}
.s4 .stage{position:absolute;left:520px;top:0;right:0;bottom:0;background:var(--gz-sand)}
.s4 .phone{position:absolute;width:392px;height:826px;box-sizing:border-box;border:10px solid var(--gz-ink);border-radius:48px;overflow:hidden;background:var(--gz-paper);box-shadow:0 30px 50px -20px rgba(60,50,40,.45)}
.s4 .phone img{display:block;width:100%;height:auto}
.s4 .p1{left:600px;top:48px}
.s4 .p2{left:1080px;top:118px}
</style></head><body>
<div class="gz-page"><section class="slide bento s1" id="s1"><div class="left"><div class="text"><p class="gz-eyebrow">Упражнение</p><h2 class="gz-screen-title">Готовность к&nbsp;браку</h2><p class="lead">Пять сфер жизни вдвоём, фокус разговора и&nbsp;один небольшой шаг</p></div>
<div class="cards"><img src="${assets.focusCard}" alt=""><img src="${assets.stepCard}" alt=""><img src="${assets.reflectCard}" alt=""></div></div>
<div class="widget surface"><p class="gz-eyebrow">Пять опор договора</p><p class="widget-sub">Где ясности уже больше, а какие темы стоит спокойно проговорить</p><div class="chart-wrap"><img src="${assets.soloViz}" alt=""></div></div></section></div>
<div class="gz-page"><section class="slide bento s2" id="s2"><div class="left"><div class="text"><p class="gz-eyebrow">Режим пары</p><h2 class="gz-screen-title">Два взгляда на&nbsp;пять сфер</h2><p class="lead">Каждый отвечает по&nbsp;очереди, а&nbsp;карта открывается с&nbsp;согласия обоих</p></div>
<div class="cards"><img src="${assets.pairDetail}" alt=""><img src="${assets.pairStep}" alt=""><img src="${assets.pairReflect}" alt=""></div></div>
<div class="widget surface"><p class="gz-eyebrow">Пять мостов договорённостей</p><p class="widget-sub">Сравнение двух взглядов без общего балла и раскрытия отдельных ответов</p><div class="chart-wrap"><img src="${assets.pairViz}" alt=""></div></div></section></div>
<div class="gz-page"><section class="slide s3" id="s3"><div class="head"><p class="gz-eyebrow">Как проходит</p><h2 class="gz-screen-title">Спокойный диалог со&nbsp;шкалой</h2></div>
<div class="cols"><div class="panel surface"><p>Выбор формата: самостоятельно или вдвоём по очереди на одном устройстве</p><div class="panel-img"><img src="${assets.modePick}" alt=""></div></div>
<div class="panel surface"><p>Пятнадцать утверждений по пяти сферам и шкала 0–4 без лишней кнопки</p><div class="panel-img"><img src="${assets.chat}" alt=""></div></div></div></section></div>
<div class="gz-page"><section class="slide s4" id="s4"><div class="text"><p class="gz-eyebrow">На телефоне</p><h2 class="gz-screen-title">Тот же диалог и&nbsp;карта пяти сфер</h2></div>
<div class="stage"></div><div class="phone p1"><img src="${assets.phoneChat}" alt=""></div><div class="phone p2"><img src="${assets.phoneResult}" alt=""></div></section></div>
</body></html>`;
writeFileSync(WORK + '/frames-slides-gotovnost-k-braku.html', html);

const page = await browser.newPage({viewport: {width: 1760, height: 1200}});
await page.goto(origin + '/work/frames-slides-gotovnost-k-braku.html');
await page.evaluate(async () => {
    await document.fonts.load('500 40px "Lora"', 'Готовность к браку');
    await document.fonts.load('400 24px "Onest"', 'Пять опор договора');
    await document.fonts.ready;
});
const check = await page.evaluate(() => {
    const loaded = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, ''));
    return {loaded: [...new Set(loaded)]};
});
if (!check.loaded.includes('Lora') || !check.loaded.includes('Onest')) throw new Error('Шрифты темы не загрузились');

const names = ['frame-1-result', 'frame-2-pair', 'frame-3-chat', 'frame-4-mobile'];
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
