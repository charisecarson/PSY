import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = new URL('../../interactives/dyhatelnaya-pauza/index.html', import.meta.url).href;
const browser = await chromium.launch();
const ok = s => console.log('OK:', s);

async function open({vibrate = true, audio = true} = {}) {
    const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
    const page = await ctx.newPage();
    const errors = [], requests = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (!r.url().startsWith('file:')) requests.push(r.url()); });
    await page.addInitScript(({vibrate, audio}) => {
        window.__vib = [];
        if (vibrate)
            navigator.vibrate = p => { window.__vib.push(p); return true; };
        else
            Object.defineProperty(navigator, 'vibrate', {value: undefined, configurable: true});
        if (!audio) {
            delete window.AudioContext;
            delete window.webkitAudioContext;
        }
        window.__writes = 0;
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (...a) { window.__writes++; return set.apply(this, a); };
    }, {vibrate, audio});
    await page.clock.install();
    await page.goto(url);
    await page.clock.pauseAt(new Date(Date.now() + 60000));
    return {page, ctx, errors, requests};
}
const text = (page, sel) => page.locator(sel).innerText();
const state = page => page.evaluate(() => ({
    title: document.getElementById('phase-title').textContent,
    count: document.getElementById('count').textContent,
    info: document.getElementById('info').textContent,
    main: document.getElementById('main-label').textContent
}));
const setMinutes = (page, n) => page.locator('#minutes-range input').fill(String(n));
const pick = (page, name, value) => page.locator(`input[name="${name}"][value="${value}"]`).check({force: true});

try {
    {
        const {page, ctx, errors, requests} = await open();
        assert.equal(await page.locator('#nav-back').isHidden(), true);
        assert.equal(await page.locator('input[name=tech]').count(), 6);
        assert.equal(await page.locator('input[name=tech]:checked').getAttribute('value'), 'even');
        assert.equal(await page.locator('#minutes-range input').inputValue(), '3');
        assert.equal(await text(page, '#minutes-range output'), '3');
        assert.equal(await page.locator('#minutes-range .range-ticks span').count(), 10);
        assert.match(await text(page, '#tech-list label:first-child'), /Снизить стресс и тревогу/);
        assert.equal(await page.locator('input[name=sound]:checked').getAttribute('value'), 'off');
        assert.equal(await page.locator('#vibe').isChecked(), false);
        assert.equal(await page.locator('#vibe-row').isVisible(), true);
        assert.equal((await state(page)).info, '18 циклов · 3:00');
        await setMinutes(page, 1);
        assert.equal((await state(page)).info, '6 циклов · 1:00');
        await pick(page, 'tech', '478');
        assert.equal((await state(page)).info, '3 цикла · 0:57');
        ok('Готовность: по умолчанию 5–5 и 3 минуты, «Назад» скрыта, звук и вибрация выключены; время пересчитывается в циклы');

        await page.click('#main');
        let s = await state(page);
        assert.deepEqual([s.title, s.count, s.main], ['Вдох', '4', 'Приостановить']);
        assert.equal(await page.locator('#nav-back').isVisible(), true);
        assert.equal(await page.locator('#tech-group').evaluate(e => e.disabled), true);
        assert.equal(await page.locator('#minutes-group').evaluate(e => e.disabled), true);
        const radius = () => page.locator('#disc').getAttribute('r').then(Number);
        assert(Math.abs(await radius() - 118 * .38) < 1);
        await page.clock.runFor(3900);
        s = await state(page);
        assert.deepEqual([s.title, s.count], ['Вдох', '1']);
        await page.clock.runFor(200);
        s = await state(page);
        assert.deepEqual([s.title, s.count], ['Пауза', '7']);
        assert(Math.abs(await radius() - 118) < 1);
        await page.clock.runFor(6800);
        s = await state(page);
        assert.deepEqual([s.title, s.count], ['Пауза', '1']);
        await page.clock.runFor(200);
        s = await state(page);
        assert.deepEqual([s.title, s.count], ['Выдох', '8']);
        await page.clock.runFor(8000);
        s = await state(page);
        assert.equal(s.title, 'Вдох');
        assert.match(s.info, /^Цикл 2 из 3/);
        ok('4–7–8: фазы 4/7/8, счётчик, размер круга, второй цикл');

        await page.clock.runFor(2000);
        await page.click('#main');
        s = await state(page);
        assert.deepEqual([s.title, s.main], ['Приостановлено', 'Продолжить']);
        const before = await text(page, '#info');
        await page.clock.runFor(30000);
        assert.equal(await text(page, '#info'), before);
        await page.click('#main');
        await page.clock.runFor(100);
        s = await state(page);
        assert.equal(s.title, 'Вдох');
        assert.match(s.info, /^Цикл 2 из 3/);
        await page.clock.runFor(2000);
        assert.equal((await state(page)).title, 'Пауза');
        ok('Пауза замораживает время, «Продолжить» идёт с того же места');

        await page.click('#second');
        assert.equal(await page.locator('#tally').isVisible(), true);
        assert.equal(await text(page, '#tally-cycles'), '1');
        assert.equal(await text(page, '#tally-cycles-label'), 'цикл');
        assert.equal(await text(page, '#tally-scheme'), '4–7–8');
        assert.equal((await state(page)).title, 'Готово');
        assert.equal(await page.locator('#tech-group').evaluate(e => e.disabled), false);
        await page.clock.runFor(60000);
        assert.equal((await state(page)).title, 'Готово');
        ok('«Закончить» считает пройденные циклы; после финала таймер не идёт');

        await page.click('#main');
        await page.clock.runFor(57000 - 50);
        assert.equal((await state(page)).title, 'Выдох');
        await page.clock.runFor(200);
        assert.equal((await state(page)).title, 'Готово');
        assert.equal(await text(page, '#tally-cycles'), '3');
        assert.equal(await text(page, '#tally-cycles-label'), 'цикла');
        assert.equal(await text(page, '#tally-time'), '0:57');
        ok('Полная практика 4–7–8 на 1 минуту (3 цикла) заканчивается ровно на 0:57');

        await pick(page, 'tech', 'box');
        assert.equal((await state(page)).main, 'Начать');
        assert.equal(await page.locator('#nav-back').isHidden(), true);
        assert.equal(await page.locator('#phases .phase').count(), 4);
        assert.equal((await state(page)).info, '4 цикла · 1:04');
        await setMinutes(page, 3);
        assert.equal((await state(page)).info, '11 циклов · 2:56');
        await pick(page, 'tech', 'even');
        assert.equal(await page.locator('#phases .phase').count(), 2);
        assert.equal((await state(page)).info, '18 циклов · 3:00');
        await pick(page, 'tech', 'sigh');
        assert.equal(await page.locator('#phases .phase').count(), 3);
        assert.equal((await state(page)).info, '15 циклов · 3:00');
        await pick(page, 'tech', 'even');
        await page.click('#main');
        await page.clock.runFor(5100);
        assert.equal((await state(page)).title, 'Выдох');
        await page.click('#nav-back');
        s = await state(page);
        assert.deepEqual([s.title, s.main], ['Готовы начать?', 'Начать']);
        await pick(page, 'tech', 'long');
        await page.click('#main');
        await page.clock.runFor(4100);
        assert.equal((await state(page)).title, 'Выдох');
        assert.equal(await page.locator('#phases .phase').nth(1).innerText(), 'Выдох 6');
        ok('Техники и время: число фаз, пересчёт в циклы, смена настроек в готовности и после финала, «Назад» сбрасывает');

        await page.click('#nav-back');
        await pick(page, 'tech', 'sigh');
        await page.click('#main');
        await page.clock.runFor(4100);
        s = await state(page);
        assert.deepEqual([s.title, s.count], ['Ещё вдох', '1']);
        const sr = await page.locator('#disc').getAttribute('r').then(Number);
        assert(sr > 100 && sr <= 118, 'после второго вдоха круг почти полный: ' + sr);
        await page.clock.runFor(1000);
        assert.equal((await state(page)).title, 'Выдох');
        ok('Циклический вздох: добавочный вдох между вдохом и выдохом');
        await page.click('#nav-back');
        await pick(page, 'tech', 'sigh2');
        assert.equal((await state(page)).info, '18 циклов · 3:00');
        assert.equal(await page.locator('#phases .phase').count(), 3);
        await page.click('#main');
        await page.clock.runFor(2100);
        assert.equal((await state(page)).title, 'Ещё вдох');
        await page.clock.runFor(1000);
        assert.equal((await state(page)).title, 'Выдох');
        ok('Двойной вдох 2+1–7: цикл 10 секунд, добавочный вдох после двух секунд');
        await page.click('#nav-back');
        await pick(page, 'tech', 'long');
        await page.click('#main');


        await pick(page, 'visual', 'wave');
        assert.equal(await page.locator('#fig').getAttribute('data-view'), 'wave');
        assert.equal(await page.locator('[data-part=wave]').isVisible(), true);
        assert.equal(await page.locator('[data-part=circle]').isHidden(), true);
        await pick(page, 'visual', 'lungs');
        assert.equal(await page.locator('[data-part=lungs]').isVisible(), true);
        assert.match(await page.locator('#lungs').getAttribute('transform'), /scale\(/);
        ok('Три вида показа переключаются на ходу');

        await page.click('#second');
        await page.click('#second');
        assert.equal((await state(page)).title, 'Готовы начать?');
        assert.equal(await page.evaluate(() => document.activeElement.name), 'tech');
        ok('«Другая техника» возвращает к выбору');

        assert.equal(await page.evaluate(() => window.__writes), 0);
        assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
        assert.deepEqual(requests, []);
        assert.deepEqual(errors, []);
        ok('Ничего не пишется в хранилище, внешних запросов и ошибок нет');
        await ctx.close();
    }
    {
        const {page, ctx, errors} = await open();
        await page.locator('#vibe').check({force: true});
        await page.evaluate(() => { window.__vib.length = 0; });
        await pick(page, 'tech', '478');
        await page.click('#main');
        await page.clock.runFor(4100);
        await page.clock.runFor(7100);
        const vib = await page.evaluate(() => window.__vib);
        assert.deepEqual(vib.slice(-3), [[60], [30, 50, 30], [100]]);
        await page.click('#second');
        assert.deepEqual((await page.evaluate(() => window.__vib)).at(-1), 0);
        assert.deepEqual(errors, []);
        ok('Вибрация: свой узор на каждую фазу, остановка при завершении');
        await ctx.close();
    }
    {
        const {page, ctx} = await open({vibrate: false});
        assert.equal(await page.locator('#vibe-row').isHidden(), true);
        await ctx.close();
        ok('Без поддержки вибрации переключатель скрыт');
    }
    {
        const {page, ctx, errors} = await open({audio: false});
        await pick(page, 'sound', 'rain');
        await page.click('#main');
        await page.clock.runFor(300);
        assert.equal(await page.locator('input[name=sound]:checked').getAttribute('value'), 'off');
        assert.match(await text(page, '#notice'), /Звук недоступен/);
        assert.equal((await state(page)).title, 'Вдох');
        assert.deepEqual(errors, []);
        ok('Нет Web Audio: звук возвращается в «Тишина», практика идёт, сообщение показано');
        await ctx.close();
    }
    {
        const {page, ctx, errors} = await open();
        for (const mode of ['birds', 'rain', 'forest', 'breath']) {
            await pick(page, 'sound', mode);
            await page.click('#main');
            await page.clock.runFor(1500);
            await page.click('#second');
            await page.click('#nav-back');
        }
        await pick(page, 'sound', 'birds');
        await page.click('#main');
        await page.clock.runFor(500);
        await pick(page, 'sound', 'off');
        await page.clock.runFor(500);
        await page.click('#second');
        assert.deepEqual(errors, []);
        ok('Все звуки запускаются, переключаются и останавливаются без ошибок');
        await ctx.close();
    }
    {
        const {page, ctx} = await open();
        await page.click('#main');
        await page.clock.runFor(1000);
        await page.evaluate(() => {
            Object.defineProperty(document, 'hidden', {value: true, configurable: true});
            document.dispatchEvent(new Event('visibilitychange'));
        });
        assert.equal((await state(page)).title, 'Приостановлено');
        ok('Скрытая вкладка ставит практику на паузу');
        await ctx.close();
    }
} finally {
    await browser.close();
}
