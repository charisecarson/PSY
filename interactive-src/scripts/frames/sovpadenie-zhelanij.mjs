// Иллюстрации для слайдера страницы «Совпадение желаний». Правила: docs/frames.md.
// Запуск: node interactive-src/scripts/frames/sovpadenie-zhelanij.mjs
import {mkdirSync, writeFileSync} from 'node:fs';
import {serve, chromium, openInteractive, toWebp, ROOT, WORK} from './lib.mjs';

const SLUG = 'sovpadenie-zhelanij';
const OUT = ROOT + 'interactive-src/covers/' + SLUG + '/';
const T = 40, EYEBROW = 22, LEAD = 24, CAPTION = 24;

// 40 пунктов по 6 группам: 1 — Хочу, 2 — Может быть, 3 — Нет.
const ANSWERS_P1 = [
    1, 1, 2, 1, 1, 2,
    1, 1, 1, 2, 1, 2,
    1, 1, 2, 2, 3, 1, 2,
    1, 2, 1, 1, 2, 1, 3,
    2, 1, 2, 3, 3, 2, 2, 1,
    2, 1, 1, 1, 1, 2
];
const ANSWERS_P2 = [
    1, 1, 1, 1, 2, 3,
    1, 2, 1, 1, 2, 2,
    1, 1, 1, 3, 2, 1, 2,
    2, 2, 1, 1, 3, 1, 3,
    2, 2, 3, 2, 3, 1, 3, 1,
    1, 1, 1, 1, 2, 2
];

mkdirSync(OUT, {recursive: true});
mkdirSync(WORK, {recursive: true});
const {server, origin} = await serve(SLUG);
const browser = await chromium.launch();
const png = async (loc, opts) => 'data:image/png;base64,' + (await loc.screenshot(opts)).toString('base64');

const settle = async page => { await page.clock.runFor(400); await page.waitForTimeout(260); };

async function jsClick(page, selector) {
    await page.evaluate(sel => {
        const el = document.querySelector(sel);
        if (!el) throw new Error('Не найден элемент: ' + sel);
        el.click();
    }, selector);
    await settle(page);
}

const assets = {};

// 1а. Десктоп (1440×1800 @ 3×): вход 18+, карточка безопасности, диалог, парный результат
{
    const page = await openInteractive(browser, origin, {width: 1440, height: 1800, scale: 3});
    await settle(page);

    await page.addStyleTag({content: '#chat .col-8{width:660px!important;max-width:660px!important}.chat{height:270px!important}'});
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(160);
    assets.modePick = await png(page.locator('#chat .col-8'));

    // Остановка по безопасности
    await jsClick(page, '#age-check');
    await jsClick(page, 'input[name="des-mode"][value="pair"]');
    await jsClick(page, 'input[name="des-safety"][value="no"]');
    await page.addStyleTag({content: '#safety-stop .safety-card{width:660px!important;max-width:660px!important;box-sizing:border-box!important}'});
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(160);
    assets.safetyCard = await png(page.locator('#safety-stop .safety-card'), {omitBackground: true});

    // Возврат -> парный диалог (8 ответов: группа 1 готова, группа 2 активна)
    await jsClick(page, '#safety-return');
    await jsClick(page, '#age-check');
    await jsClick(page, 'input[name="des-mode"][value="pair"]');
    await jsClick(page, 'input[name="des-safety"][value="yes"]');
    for (let i = 0; i < 8; i++) await jsClick(page, `input[name="des-answer"][value="${ANSWERS_P1[i]}"]`);

    await page.addStyleTag({
        content: `
            #chat .grid{width:1120px!important;max-width:1120px!important;grid-template-columns:310px 1fr!important;gap:40px!important}
            #chat .col-4,#chat .col-8{width:auto!important;max-width:none!important;grid-column:auto!important}
            .chat{height:390px!important}
        `
    });
    await page.evaluate(() => {
        const m = document.getElementById('messages');
        m.scrollTop = m.scrollHeight;
        document.activeElement?.blur();
    });
    await page.waitForTimeout(160);
    assets.dialogGrid = await png(page.locator('#chat .grid'));

    // Завершаем Участника 1 и Участника 2 -> парный результат
    for (let i = 8; i < ANSWERS_P1.length; i++) await jsClick(page, `input[name="des-answer"][value="${ANSWERS_P1[i]}"]`);
    await jsClick(page, '#start-p2');
    await jsClick(page, 'input[name="des-safety"][value="yes"]');
    for (let i = 0; i < ANSWERS_P2.length; i++) await jsClick(page, `input[name="des-answer"][value="${ANSWERS_P2[i]}"]`);

    const hasActive = await page.evaluate(() => document.getElementById('viz-svg').classList.contains('has-active'));
    if (hasActive) throw new Error('На карте совпадений не должно быть приглушения has-active');

    await page.addStyleTag({
        content: `
            html, body { background: transparent !important; }
            #result .res-hero { grid-template-columns: 1fr !important; align-items: start !important; }
            #result .result-stack { grid-column: 1 / -1 !important; width: 660px !important; }
            #result .focus-card, #result .step-card, #result .values-card {
                width: 660px !important; max-width: 660px !important;
                box-sizing: border-box !important; padding: 26px 28px !important; margin: 0 !important;
                border-radius: 6px !important; box-shadow: none !important;
            }
            #edit-focus, #edit-step, .focus-privacy-note { display: none !important; }
            #compare-section { grid-template-columns: 1fr !important; }
            #result .viz-card {
                width: 708px !important; max-width: 708px !important;
                box-sizing: border-box !important; padding: 0 !important;
                background: transparent !important; box-shadow: none !important; border: 0 !important;
            }
            #result .viz-head { display: none !important; }
            #result .viz-svg { max-width: 708px !important; width: 708px !important; }
            #result .viz-legend { font-size: 16px !important; padding-top: 16px !important; }
        `
    });
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(200);
    assets.pairFocus = await png(page.locator('#result .focus-card'), {omitBackground: true});
    assets.pairStep = await png(page.locator('#result .step-card'), {omitBackground: true});
    assets.pairReflect = await png(page.locator('#result .result-stack .values-card'), {omitBackground: true});
    assets.pairViz = await png(page.locator('#result .viz-card'), {omitBackground: true});
    await page.close();
}

// 1б. Мобильный вид строго 390×844 (9:19.5), без навигационной шапки
{
    const page = await openInteractive(browser, origin, {width: 390, height: 844, scale: 3});
    await settle(page);
    await page.addStyleTag({content: '#nav{display:none!important}.screen{padding-top:22px!important}.chat{height:265px!important}'});
    await jsClick(page, '#age-check');
    await jsClick(page, 'input[name="des-mode"][value="pair"]');
    await jsClick(page, 'input[name="des-safety"][value="yes"]');
    for (let i = 0; i < 8; i++) await jsClick(page, `input[name="des-answer"][value="${ANSWERS_P1[i]}"]`);
    await page.evaluate(() => {
        const m = document.getElementById('messages');
        m.scrollTop = m.scrollHeight;
        document.activeElement?.blur();
        window.scrollTo(0, 0);
    });
    await page.waitForTimeout(200);
    assets.phoneDialog = 'data:image/png;base64,' + (await page.screenshot()).toString('base64');

    for (let i = 8; i < ANSWERS_P1.length; i++) await jsClick(page, `input[name="des-answer"][value="${ANSWERS_P1[i]}"]`);
    await jsClick(page, '#start-p2');
    await jsClick(page, 'input[name="des-safety"][value="yes"]');
    for (let i = 0; i < ANSWERS_P2.length; i++) await jsClick(page, `input[name="des-answer"][value="${ANSWERS_P2[i]}"]`);
    await page.evaluate(() => {
        document.activeElement?.blur();
        const card = document.querySelector('#compare-section .viz-card');
        window.scrollTo(0, card.getBoundingClientRect().top + window.scrollY - 20);
    });
    await page.waitForTimeout(200);
    assets.phoneResult = 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
    await page.close();
}

// 2. Слайды 1600 × 1000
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
.bento .cards{display:flex;flex-direction:column;gap:20px}
.bento .cards img{display:block;width:660px;height:auto;border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 18px 36px -16px rgba(60,50,40,.24)}
.bento .widget{position:absolute;left:764px;top:64px;width:772px;height:872px;box-sizing:border-box;padding:36px 34px 30px;display:flex;flex-direction:column}
.bento .widget-sub{margin:10px 0 0;color:var(--gz-muted);font-size:20px;line-height:1.4}
.bento .chart-wrap{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;margin-top:16px}
.bento .chart-wrap img{display:block;width:100%;height:auto;max-height:100%;object-fit:contain}
.s2 .head{position:absolute;left:64px;top:52px;right:64px;display:flex;align-items:flex-end;justify-content:space-between;gap:40px}
.s2 .head-sub{max-width:520px;margin:0;color:var(--gz-muted);font-size:22px;line-height:1.38;text-align:right}
.s2 .stage-panel{position:absolute;left:64px;right:64px;top:186px;bottom:56px;box-sizing:border-box;padding:32px 44px;background:var(--gz-paper);border:1px solid rgba(9,13,11,.12);border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 18px 36px -16px rgba(60,50,40,.22);display:flex;align-items:center;justify-content:center}
.s2 .stage-panel img{display:block;max-width:100%;max-height:100%;width:auto;height:auto}
.s3 .head{position:absolute;left:64px;top:56px}
.s3 .cols{position:absolute;left:64px;right:64px;top:196px;bottom:56px;display:grid;grid-template-columns:1fr 1fr;gap:64px;align-items:stretch}
.s3 .panel{box-sizing:border-box;padding:28px 28px 24px;background:var(--gz-paper);border:1px solid rgba(9,13,11,.12);border-radius:var(--gz-radius-large);box-shadow:0 1px 2px rgba(60,50,40,.06),0 18px 36px -16px rgba(60,50,40,.22);overflow:hidden;display:flex;flex-direction:column}
.s3 .panel p{margin:0 0 18px;min-height:64px;font-size:${CAPTION}px;line-height:1.32;color:var(--gz-ink)}
.s3 .panel-img{flex:1;min-height:0;display:flex;align-items:center;justify-content:center}
.s3 .panel-img img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;border-radius:var(--gz-radius-large)}
.s4 .text{position:absolute;left:64px;top:100px;width:410px}
.s4 .stage{position:absolute;left:520px;top:0;right:0;bottom:0;background:var(--gz-sand)}
.s4 .phone{position:absolute;width:392px;height:826px;box-sizing:border-box;border:10px solid var(--gz-ink);border-radius:48px;overflow:hidden;background:var(--gz-paper);box-shadow:0 30px 50px -20px rgba(60,50,40,.45)}
.s4 .phone img{display:block;width:100%;height:100%;object-fit:cover;object-position:top}
.s4 .p1{left:600px;top:48px}
.s4 .p2{left:1080px;top:118px}
</style></head><body>
<div class="gz-page"><section class="slide bento s1" id="s1"><div class="left"><div class="text"><p class="gz-eyebrow">Упражнение 18+</p><h2 class="gz-screen-title">Совпадение желаний</h2><p class="lead">Сорок пунктов о&nbsp;близости: в&nbsp;результате видны только общие совпадения</p></div>
<div class="cards"><img src="${assets.pairFocus}" alt=""><img src="${assets.pairStep}" alt=""><img src="${assets.pairReflect}" alt=""></div></div>
<div class="widget surface"><p class="gz-eyebrow">Карта совпадений по 6 группам</p><p class="widget-sub">Разговор, нежность, ласки, разнообразие, игра и&nbsp;ритм — без&nbsp;раскрытия ответов «Нет»</p><div class="chart-wrap"><img src="${assets.pairViz}" alt=""></div></div></section></div>
<div class="gz-page"><section class="slide s2" id="s2"><div class="head"><div><p class="gz-eyebrow">Как проходит</p><h2 class="gz-screen-title">Спокойный диалог по&nbsp;шести группам</h2></div><p class="head-sub">Три чистые плашки ответа, навигатор по&nbsp;группам и&nbsp;правка кликом по&nbsp;реплике</p></div>
<div class="stage-panel"><img src="${assets.dialogGrid}" alt=""></div></section></div>
<div class="gz-page"><section class="slide s3" id="s3"><div class="head"><p class="gz-eyebrow">Приватность и&nbsp;безопасность</p><h2 class="gz-screen-title">Вход 18+ и&nbsp;бережная остановка</h2></div>
<div class="cols"><div class="panel"><p>Подтверждение возраста 18+ и&nbsp;выбор формата: вдвоём по&nbsp;очереди или только для&nbsp;себя</p><div class="panel-img"><img src="${assets.modePick}" alt=""></div></div>
<div class="panel"><p>Если страшно сказать «нет», упражнение сразу останавливается и&nbsp;стирает все ответы</p><div class="panel-img"><img src="${assets.safetyCard}" alt=""></div></div></div></section></div>
<div class="gz-page"><section class="slide s4" id="s4"><div class="text"><p class="gz-eyebrow">На телефоне</p><h2 class="gz-screen-title">Тот же диалог и&nbsp;карта совпадений</h2></div>
<div class="stage"></div><div class="phone p1"><img src="${assets.phoneDialog}" alt=""></div><div class="phone p2"><img src="${assets.phoneResult}" alt=""></div></section></div>
</body></html>`;
writeFileSync(WORK + '/frames-slides-sovpadenie-zhelanij.html', html);

const page = await browser.newPage({viewport: {width: 1760, height: 1200}});
await page.goto(origin + '/work/frames-slides-sovpadenie-zhelanij.html');
await page.evaluate(async () => {
    await document.fonts.load('500 40px "Lora"', 'Совпадение желаний');
    await document.fonts.load('400 24px "Onest"', 'Карта совпадений по 6 группам');
    await document.fonts.ready;
});
const check = await page.evaluate(() => {
    const loaded = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, ''));
    return {loaded: [...new Set(loaded)]};
});
if (!check.loaded.includes('Lora') || !check.loaded.includes('Onest')) throw new Error('Шрифты темы не загрузились');

const names = ['frame-1-result', 'frame-2-dialog', 'frame-3-safety', 'frame-4-mobile'];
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
