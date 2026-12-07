const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const RELEASE = path.join(ROOT, 'interactives/na-odnoy-storone/index.html');
const html = fs.readFileSync(RELEASE, 'utf8');

assert.match(html, /^<!doctype html>\n<!-- Built from src\/na-odnoy-storone\.html; content-sha256: [0-9a-f]{64} -->\n/);
assert.ok(!html.includes('localStorage'), 'localStorage не должен использоваться');
assert.ok(!html.includes('prefers-reduced-motion'), 'prefers-reduced-motion не используется');
assert.ok(!html.includes('id="intro"'), 'Стартового экрана быть не должно');
assert.ok(html.includes('Мои отношения с ребёнком'), 'Должно быть новое название «Мои отношения с ребёнком»');
assert.ok(html.includes('Чему стоит уделить внимание'), 'Заголовок блока внимания должен быть «Чему стоит уделить внимание»');
assert.ok(html.includes('Пять сторон ваших отношений'), 'Должна быть инфографика «Пять сторон ваших отношений»');
assert.ok(html.includes('Обсудить со специалистом'), 'Должна быть кнопка «Обсудить со специалистом»');
assert.ok(html.includes('Поделиться ссылкой'), 'Должна быть кнопка «Поделиться ссылкой»');
assert.ok(html.includes('Скопировать результат текстом'), 'Должна быть кнопка копирования текста');
assert.ok(html.includes('Посмотреть и изменить ответы'), 'Должна быть кнопка обзора ответов');
assert.ok(html.includes('id="custom-step"'), 'Должно быть поле своего шага');

console.log('na-odnoy-storone assertions passed');
