import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('../../interactives/dyhatelnaya-pauza/', import.meta.url));
const server = createServer(async (req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
    try {
        if (name.includes('..'))
            throw new Error('path');
        const body = await readFile(root + name);
        res.writeHead(200, {'content-type': name.endsWith('.mp3') ? 'audio/mpeg' : 'text/html; charset=utf-8'});
        res.end(body);
    } catch (e) {
        res.writeHead(404);
        res.end();
    }
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const origin = 'http://127.0.0.1:' + server.address().port;
const url = origin + '/index.html';
const browser = await chromium.launch();
const ok = s => console.log('OK:', s);

async function open({vibrate = true, audio = true, failFetch = false} = {}) {
    const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
    const page = await ctx.newPage();
    const errors = [], requests = [], loaded = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (!r.url().startsWith(origin)) requests.push(r.url()); });
    page.on('requestfinished', r => { if (r.url().endsWith('.mp3')) loaded.push(r.url().split('/').pop()); });
    await page.addInitScript(({vibrate, audio, failFetch}) => {
        window.__vib = [];
        if (vibrate)
            navigator.vibrate = p => { window.__vib.push(p); return true; };
        else
            Object.defineProperty(navigator, 'vibrate', {value: undefined, configurable: true});
        if (!audio) {
            delete window.AudioContext;
            delete window.webkitAudioContext;
        }
        if (failFetch)
            window.fetch = () => Promise.reject(new TypeError('offline'));
        window.__writes = 0;
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (...a) { window.__writes++; return set.apply(this, a); };
    }, {vibrate, audio, failFetch});
    await page.clock.install();
    await page.goto(url);
    await page.clock.pauseAt(new Date(Date.now() + 60000));
    return {page, ctx, errors, requests, loaded};
}
const text = (page, sel) => page.locator(sel).innerText();
const state = page => page.evaluate(() => ({
    title: document.getElementById('phase-title').textContent,
    count: document.getElementById('count').textContent,
    info: document.getElementById('info-cycles').textContent + ' · ' + document.getElementById('info-time').textContent,
    main: document.getElementById('main-label').textContent
}));
const pick = (page, name, value) => page.locator(`input[name="${name}"][value="${value}"]`).check({force: true});

try {
    {
        const {page, ctx, errors, requests} = await open();
        assert.equal(await page.locator('#nav-back').isHidden(), true);
        const goals = await page.locator('#tech-list .pick-name').allInnerTexts();
        assert.deepEqual(await page.locator('#tech-list .pick-scheme').allInnerTexts(), ['3+1–6', '4–6', '5–5', '4–7–8', '4–4–4–4', '3–3']);
        assert.deepEqual(await page.locator('#tech-list .pick-time').allInnerTexts(), ['5:00', '2:00', '5:00', '1:16', '2:56', '2:00']);
        assert.equal(await page.locator('#tech-list .pick-time svg').count(), 6);
        assert.equal(await page.locator('#tech-list .pick-scheme svg').count(), 6);
        assert.deepEqual(goals, ['Улучшить настроение', 'Успокоиться', 'Расслабиться', 'Уснуть', 'Сфокусироваться', 'Взбодриться']);
        assert.equal(await page.locator('input[name=tech]:checked').getAttribute('value'), 'relax');
        assert.equal(await page.locator('#minutes-range').count(), 0);
        assert.equal(await page.locator('input[name=sound]:checked').getAttribute('value'), 'off');
        assert.equal(await page.locator('#vibe').isChecked(), false);
        assert.equal(await page.locator('#vibe-row').isVisible(), true);
        assert.equal((await state(page)).info, '30 циклов · 5:00');
        for (const [id, info] of [['mood', '30 циклов · 5:00'], ['calm', '12 циклов · 2:00'], ['sleep', '4 цикла · 1:16'], ['focus', '11 циклов · 2:56'], ['energy', '20 циклов · 2:00']]) {
            await pick(page, 'tech', id);
            assert.equal((await state(page)).info, info, id);
        }
        ok('Готовность: шесть действий из таблицы, время задано, по умолчанию «Расслабиться», звук и вибрация выключены');

        await pick(page, 'tech', 'sleep');
        await page.click('#main');
        let s = await state(page);
        assert.deepEqual([s.title, s.count, s.main], ['Вдох', '4', 'Приостановить']);
        assert.equal(await page.locator('#nav-back').isVisible(), true);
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
        assert.match(s.info, /^2\/4 · /);
        ok('4–7–8: фазы 4/7/8, счётчик, размер круга, второй цикл');

        await page.clock.runFor(2000);
        await page.click('#main');
        s = await state(page);
        assert.deepEqual([s.title, s.main], ['Приостановлено', 'Продолжить']);
        const before = (await state(page)).info;
        await page.clock.runFor(30000);
        assert.equal((await state(page)).info, before);
        await page.click('#main');
        await page.clock.runFor(100);
        s = await state(page);
        assert.equal(s.title, 'Вдох');
        assert.match(s.info, /^2\/4 · /);
        await page.clock.runFor(2000);
        assert.equal((await state(page)).title, 'Пауза');
        ok('Пауза замораживает время, «Продолжить» идёт с того же места');

        await page.click('#main');
        await page.clock.runFor(100);
        await pick(page, 'tech', 'calm');
        s = await state(page);
        assert.deepEqual([s.title, s.main], ['Вдох', 'Приостановить']);
        assert.equal(s.info, '1/12 · 2:00');
        assert.equal(await page.locator('#phases .phase').count(), 2);
        await page.clock.runFor(4100);
        assert.equal((await state(page)).title, 'Выдох');
        await page.click('#main');
        assert.equal((await state(page)).title, 'Приостановлено');
        await pick(page, 'tech', 'sleep');
        s = await state(page);
        assert.deepEqual([s.title, s.main], ['Вдох', 'Приостановить']);
        assert.match(s.info, /^1\/4 · /);
        await page.clock.runFor(4100);
        assert.equal((await state(page)).title, 'Пауза');
        ok('Смена ритма на ходу и на паузе сразу запускает новую практику без остановки');
        await page.click('#second');
        assert.equal(await page.locator('#tally').isVisible(), true);
        assert.equal(await text(page, '#tally-cycles'), '0');
        assert.equal(await text(page, '#tally-cycles-label'), 'циклов');
        assert.equal(await text(page, '#tally-scheme'), '4–7–8');
        assert.equal((await state(page)).title, 'Готово');
        await page.clock.runFor(60000);
        assert.equal((await state(page)).title, 'Готово');
        ok('«Закончить» считает пройденные циклы; после финала таймер не идёт');

        await page.click('#main');
        await page.clock.runFor(76000 - 50);
        assert.equal((await state(page)).title, 'Выдох');
        await page.clock.runFor(200);
        s = await state(page);
        assert.deepEqual([s.title, s.main], ['Готово', 'Продолжить']);
        assert.equal(await text(page, '#second'), 'Другое действие');
        assert.equal(await text(page, '#tally-cycles'), '4');
        assert.equal(await text(page, '#tally-cycles-label'), 'цикла');
        assert.equal(await text(page, '#tally-time'), '1:16');
        ok('4–7–8: ровно 4 цикла за 1:16, в финале «Продолжить» и «Другое действие»');

        await page.click('#main');
        await page.clock.runFor(100);
        s = await state(page);
        assert.deepEqual([s.title, s.main], ['Вдох', 'Приостановить']);
        assert.match(s.info, /^1\/4 · /);
        ok('«Продолжить» после финала запускает практику заново');

        await page.click('#nav-back');
        assert.equal((await state(page)).title, 'Готовы начать?');
        await pick(page, 'tech', 'focus');
        assert.equal(await page.locator('#phases .phase').count(), 4);
        await pick(page, 'tech', 'calm');
        assert.equal(await page.locator('#phases .phase').count(), 2);
        await page.click('#main');
        await page.clock.runFor(4100);
        assert.equal((await state(page)).title, 'Выдох');
        assert.equal(await page.locator('#phases .phase').nth(1).innerText(), 'Выдох 6');
        await page.clock.runFor(6000);
        assert.match((await state(page)).info, /^2\/12 · /);
        await page.click('#nav-back');
        ok('Техники: число фаз и длительность, «Назад» сбрасывает');

        await pick(page, 'tech', 'mood');
        assert.equal(await page.locator('#phases .phase').count(), 3);
        await page.click('#main');
        await page.clock.runFor(3100);
        s = await state(page);
        assert.deepEqual([s.title, s.count], ['Ещё вдох', '1']);
        const sr = await page.locator('#disc').getAttribute('r').then(Number);
        assert(sr > 100 && sr <= 118, 'после добора круг почти полный: ' + sr);
        await page.clock.runFor(1000);
        assert.equal((await state(page)).title, 'Выдох');
        ok('Циклический вздох 3+1–6: добор между вдохом и выдохом');

        await pick(page, 'visual', 'wave');
        assert.equal(await page.locator('#fig').getAttribute('data-view'), 'wave');
        assert.equal(await page.locator('[data-part=wave]').isVisible(), true);
        assert.equal(await page.locator('[data-part=circle]').isHidden(), true);
        assert.equal(await page.locator('.fig-guide').isHidden(), true);
        await pick(page, 'visual', 'lungs');
        assert.equal(await page.locator('[data-part=lungs]').isVisible(), true);
        assert.equal(await page.locator('.fig-guide').isHidden(), true);
        assert.match(await page.locator('#lungs').getAttribute('transform'), /scale\(/);
        assert.deepEqual(await page.locator('#visual-tiles .tile').allInnerTexts(), ['Круг', 'Одуванчик', 'Розетка', 'Вода', 'Частицы', 'Спираль', 'Пузырь', 'Кольца', 'Контуры', 'Волна', 'Лёгкие', 'Пружина']);
        const shot = key => page.evaluate(k => {
            const host = document.querySelector('#fig [data-part~="' + k + '"]');
            return host.tagName === 'CANVAS' ? host.toDataURL() : host.innerHTML;
        }, key);
        for (const key of ['circle', 'dandelion', 'spiral', 'bubble', 'rings', 'water', 'rosette', 'particles', 'contours', 'wave', 'lungs', 'spring']) {
            await pick(page, 'visual', key);
            assert.equal(await page.locator('#fig').getAttribute('data-view'), key);
            const shown = await page.locator('#fig [data-part]:not([hidden])').evaluateAll(list => list.map(n => n.dataset.part));
            assert.ok(shown.length > 0 && shown.every(part => part.split(' ').includes(key)), key + ': ' + shown);
            if (['circle', 'wave', 'lungs'].includes(key))
                continue;
            await page.clock.runFor(700);
            const first = await shot(key);
            await page.clock.runFor(1500);
            assert.notEqual(await shot(key), first, key + ' не меняется с дыханием');
        }
        ok('Двенадцать видов показа: плитки по порядку, каждый рисуется и меняется с дыханием, пунктирный круг только у круга');

        await page.click('#second');
        await page.click('#second');
        assert.equal((await state(page)).title, 'Готовы начать?');
        assert.equal(await page.evaluate(() => document.activeElement.name), 'tech');
        ok('«Другое действие» возвращает к выбору');

        assert.equal(await page.evaluate(() => window.__writes), 0);
        assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
        assert.deepEqual(requests, []);
        assert.deepEqual(errors, []);
        ok('Ничего не пишется в хранилище, внешних запросов и ошибок нет');
        await ctx.close();
    }
    for (const width of [1440, 390]) {
        const {page, ctx} = await open();
        await page.setViewportSize({width, height: 900});
        await page.waitForTimeout(800);
        const top = () => page.evaluate(() => document.getElementById('main').getBoundingClientRect().top + scrollY);
        const tops = new Set();
        for (const id of ['mood', 'sleep', 'focus', 'energy']) {
            await pick(page, 'tech', id);
            tops.add(Math.round(await top()));
            await page.click('#main');
            for (let i = 0; i < 6; i++) {
                tops.add(Math.round(await top()));
                await page.clock.runFor(3300);
            }
            await page.click('#main');
            tops.add(Math.round(await top()));
            await page.click('#main');
            await page.click('#second');
            tops.add(Math.round(await top()));
            await page.click('#nav-back');
        }
        assert.equal(tops.size, 1, 'кнопки прыгают на ' + width + ' px: ' + [...tops]);
        ok('Кнопки виджета не смещаются между состояниями (' + width + ' px)');
        await ctx.close();
    }
    {
        const {page, ctx, errors} = await open();
        await page.locator('#vibe').check({force: true});
        await page.evaluate(() => { window.__vib.length = 0; });
        await pick(page, 'tech', 'sleep');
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
        const {page, ctx, errors, loaded} = await open();
        const files = {birds: 'birds-2.mp3', rain: 'rain-2.mp3', forest: 'forest-2.mp3', relax: 'relax-3.mp3'};
        assert.equal(await page.locator('input[name=sound]').count(), 6);
        for (const mode of ['birds', 'rain', 'forest', 'relax', 'breath']) {
            await pick(page, 'sound', mode);
            await page.click('#main');
            await page.clock.runFor(1500);
            if (files[mode])
                await new Promise(r => setTimeout(r, 700));
            assert.equal(await page.locator('input[name=sound]:checked').getAttribute('value'), mode);
            if (files[mode])
                assert.ok(loaded.includes(files[mode]), 'файл ' + files[mode] + ' не загружен');
            await page.click('#second');
            await page.click('#nav-back');
        }
        assert.equal(loaded.length, 4);
        await pick(page, 'sound', 'birds');
        await page.click('#main');
        await page.clock.runFor(500);
        await pick(page, 'sound', 'off');
        await page.clock.runFor(500);
        await page.click('#second');
        assert.deepEqual(errors, []);
        ok('Петли и дыхание запускаются, переключаются и останавливаются без ошибок; файл грузится по выбору');
        await ctx.close();
    }
    {
        const {page, ctx, errors} = await open({failFetch: true});
        await pick(page, 'sound', 'forest');
        await page.click('#main');
        await page.clock.runFor(300);
        await new Promise(r => setTimeout(r, 300));
        await page.clock.runFor(100);
        assert.equal(await page.locator('input[name=sound]:checked').getAttribute('value'), 'off');
        assert.match(await text(page, '#notice'), /Не удалось загрузить звук/);
        assert.equal((await state(page)).title, 'Вдох');
        assert.deepEqual(errors, []);
        ok('Файл не загрузился: звук возвращается в «Тишина», практика идёт, сообщение показано');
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
    server.close();
}
