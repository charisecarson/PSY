const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const RELEASE = path.join(ROOT, 'interactives/my-vdvoem/index.html');
const html = fs.readFileSync(RELEASE, 'utf8');

// 1. Базовая структура и отказ от старой модели
assert.match(html, /^<!doctype html>\n<!-- Built from src\/my-vdvoem\.html; content-sha256: [0-9a-f]{64} -->\n/);
assert.ok(!html.includes('localStorage'), 'localStorage не должен использоваться');
assert.ok(!html.includes('prefers-reduced-motion'), 'prefers-reduced-motion не используется');
assert.ok(!html.includes('id="intro"'), 'Стартового экрана быть не должно');
assert.ok(html.includes('Чему уделить внимание'), 'Заголовок блока внимания должен быть «Чему уделить внимание»');
assert.ok(html.includes('Обсудить со специалистом'), 'Должна быть кнопка «Обсудить со специалистом»');
assert.ok(html.includes('Поделиться ссылкой'), 'Должна быть кнопка «Поделиться ссылкой»');
assert.ok(html.includes('Скопировать результат текстом'), 'Должна быть кнопка копирования текста');
assert.ok(html.includes('Посмотреть и изменить ответы'), 'Должна быть кнопка обзора ответов');
assert.ok(html.includes('id="custom-step"'), 'Должно быть поле своего шага');
assert.ok(html.includes('id="radar-svg"'), 'Должна быть 6-осевая карта близости');

// 2. Полноценный DOM-прогон (если установлен jsdom)
let JSDOM;
try {
    ({ JSDOM } = require('jsdom'));
} catch {
    console.log('my-vdvoem static assertions passed (jsdom not installed in environment)');
    process.exit(0);
}

const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://psy.greendiz.ru/interactives/my-vdvoem/' });
const { document } = dom.window;

// Старт сразу в чате на выборе режима
assert.equal(document.getElementById('chat').hidden, false);
const soloInput = document.querySelector('[data-mode="solo"]');
assert.ok(soloInput, 'Должен быть выбор самостоятельного режима');
soloInput.checked = true;
soloInput.dispatchEvent(new dom.window.Event('change', { bubbles: true }));

// 2 вопроса безопасности
for (let i = 0; i < 2; i++) {
    const no = document.querySelector('[data-safety="no"]');
    assert.ok(no);
    no.checked = true;
    no.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
}

// Шкала до касания не имеет .is-touched
assert.equal(document.getElementById('scale').classList.contains('is-touched'), false);
console.log('my-vdvoem DOM test passed');
