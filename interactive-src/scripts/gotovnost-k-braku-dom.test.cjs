const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const htmlPath = path.join(__dirname, '../../interactives/gotovnost-k-braku/index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

// 1. Статические проверки
assert.match(html, /^<!doctype html>\n<!-- Built from src\/gotovnost-k-braku\.html; content-sha256: [0-9a-f]{64} -->\n/);
assert.ok(!html.includes('localStorage'), 'localStorage не должен использоваться');
assert.ok(!html.includes('prefers-reduced-motion'), 'prefers-reduced-motion не используется');
assert.ok(!html.includes('fonts.googleapis.com'), 'Внешние шрифты не подключаются');
assert.ok(!html.includes('#e8ecf6'), 'Голубой #e8ecf6 на hover не используется');
assert.ok(!html.includes('var(--pale)'), 'var(--pale) не используется');
assert.ok(html.includes('.nav .back[hidden] + .caption'), 'Нужен отступ .caption без кнопки Назад');
assert.ok(!html.includes('Из темы '), 'На карточке шага не должно быть строки «Из темы …»');
assert.ok(!html.includes('border-left: 4px solid'), 'У карточки безопасности не должно быть боковой полосы');
assert.ok(!html.includes('border-left: 3px solid'), 'У заметки о давлении не должно быть боковой полосы');

const raw = JSON.parse(execFileSync('python3', ['-c', String.raw`
import json, sys
from html.parser import HTMLParser
class Parser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = {'tag': 'document', 'attrs': {}, 'children': []}
        self.stack = [self.root]
    def handle_starttag(self, tag, attrs):
        n = {'tag': tag, 'attrs': dict((k, v or '') for k, v in attrs), 'children': []}
        self.stack[-1]['children'].append(n)
        if tag not in {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}:
            self.stack.append(n)
    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i]['tag'] == tag:
                self.stack = self.stack[:i]
                break
    def handle_data(self, data):
        self.stack[-1]['children'].append({'tag': '#text', 'attrs': {}, 'text': data, 'children': []})
p = Parser()
p.feed(open(sys.argv[1], encoding='utf-8').read())
print(json.dumps(p.root))
`, htmlPath], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 }));

const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(scriptMatch, 'Скрипт должен присутствовать');
const scriptCode = scriptMatch[1];

function boot(urlStr = 'https://psy.greendiz.ru/interactives/gotovnost-k-braku/?gdpsy-interactive-demo=1') {
    const timers = [];
    let nextTimerId = 1;
    let lastClipboard = '';
    const u = new URL(urlStr);

    class Node {
        constructor(tag, attrs = {}, text = '') {
            this.tagName = tag.toUpperCase();
            this.attrs = { ...attrs };
            this._text = text;
            this.children = [];
            this.events = {};
            this.style = { setProperty(k, v) { this[k] = v; } };
            this.hidden = 'hidden' in attrs;
            this.disabled = 'disabled' in attrs;
            this.checked = 'checked' in attrs;
            this.value = attrs.value || '';
            this.className = attrs.class || '';
            this.id = attrs.id || '';
            this.dataset = {};
            for (const [k, v] of Object.entries(attrs)) {
                if (k.startsWith('data-')) {
                    const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
                    this.dataset[camel] = v;
                }
            }
            this.classList = {
                add: x => {
                    const a = this.className.split(/\s+/).filter(Boolean);
                    if (!a.includes(x)) a.push(x);
                    this.className = a.join(' ');
                },
                remove: x => {
                    this.className = this.className.split(/\s+/).filter(c => c && c !== x).join(' ');
                },
                contains: x => this.className.split(/\s+/).includes(x),
                toggle: (x, force) => {
                    const a = this.className.split(/\s+/).filter(Boolean);
                    const yes = force ?? !a.includes(x);
                    const next = a.filter(c => c !== x);
                    if (yes) next.push(x);
                    this.className = next.join(' ');
                    return yes;
                }
            };
        }
        get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
        set textContent(v) { this._text = String(v); this.children = []; }
        scrollIntoView() { this._scrolled = true; }
        append(...items) {
            for (let n of items) {
                if (typeof n === 'string') n = new Node('#text', {}, n);
                if (n.parentNode) n.parentNode.children = n.parentNode.children.filter(x => x !== n);
                this.children.push(n);
                n.parentNode = this;
            }
        }
        setAttribute(k, v) {
            this.attrs[k] = String(v);
            if (k === 'id') this.id = String(v);
            if (k === 'class') this.className = String(v);
            if (k.startsWith('data-')) {
                const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
                this.dataset[camel] = String(v);
            }
        }
        removeAttribute(k) { delete this.attrs[k]; }
        getAttribute(k) { return k === 'id' ? this.id : (this.attrs[k] ?? null); }
        addEventListener(k, fn) { (this.events[k] ??= []).push(fn); }
        fire(k, e = {}) {
            const ev = { target: this, preventDefault() {}, ...e };
            if (typeof this['on' + k] === 'function') this['on' + k](ev);
            for (const fn of this.events[k] || []) fn(ev);
        }
        click() { if (!this.disabled) this.fire('click'); }
        focus() { doc.activeElement = this; }
        select() { this.selected = true; }
        showModal() { this.attrs.open = ''; this.open = true; }
        close() { delete this.attrs.open; this.open = false; this.fire('close'); }
        getBoundingClientRect() { return { width: 420, height: 320, left: 100, right: 520, top: 80, bottom: 400 }; }
        matches(selector) {
            return selector.split(',').some(sel => {
                sel = sel.trim();
                if (sel.includes(' ')) {
                    const bits = sel.split(/\s+/);
                    const last = bits.pop();
                    if (!this.matches(last)) return false;
                    let parent = this.parentNode;
                    while (parent) {
                        if (parent.matches(bits.join(' '))) return true;
                        parent = parent.parentNode;
                    }
                    return false;
                }
                const tag = sel.match(/^[a-z][a-z0-9-]*/);
                if (tag && this.tagName.toLowerCase() !== tag[0]) return false;
                for (const x of sel.matchAll(/\.([\w-]+)/g)) if (!this.className.split(/\s+/).includes(x[1])) return false;
                for (const x of sel.matchAll(/#([\w-]+)/g)) if (this.id !== x[1]) return false;
                for (const x of sel.matchAll(/\[([\w-]+)="([^"]*)"\]/g)) {
                    const key = x[1];
                    const val = x[2];
                    const actual = key.startsWith('data-')
                        ? this.dataset[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())]
                        : this.attrs[key];
                    if (actual !== val) return false;
                }
                for (const x of sel.matchAll(/\[([\w-]+)\]/g)) {
                    const key = x[1];
                    const has = key.startsWith('data-')
                        ? (key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase()) in this.dataset)
                        : (key in this.attrs);
                    if (!has) return false;
                }
                return true;
            });
        }
        querySelectorAll(sel) {
            return this.children.flatMap(c => [...(c.matches(sel) ? [c] : []), ...c.querySelectorAll(sel)]);
        }
        querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    }

    function buildTree(obj) {
        const n = new Node(obj.tag, obj.attrs || {}, obj.text || '');
        for (const ch of obj.children || []) n.append(buildTree(ch));
        return n;
    }

    const doc = buildTree(raw);
    doc.createElement = tag => new Node(tag);
    doc.createElementNS = (_, tag) => new Node(tag);
    doc.createTextNode = text => new Node('#text', {}, text);
    doc.getElementById = id => doc.querySelector('#' + id);

    const loc = {
        get href() { return u.toString(); },
        get protocol() { return u.protocol; },
        get pathname() { return u.pathname; },
        get search() { return u.search; },
        get hash() { return u.hash; },
        set hash(v) { u.hash = v; }
    };

    const sandbox = {
        document: doc,
        window: {},
        location: loc,
        history: { replaceState(_, __, next) { u.search = ''; u.hash = ''; } },
        navigator: { clipboard: { writeText: txt => { lastClipboard = txt; return Promise.resolve(); } } },
        URL,
        TextEncoder,
        TextDecoder,
        Uint8Array,
        btoa: s => Buffer.from(s, 'binary').toString('base64'),
        atob: s => Buffer.from(s, 'base64').toString('binary'),
        setTimeout: (fn, ms) => {
            const id = nextTimerId++;
            timers.push({ id, fn, ms, cleared: false });
            return id;
        },
        clearTimeout: id => {
            const t = timers.find(x => x.id === id);
            if (t) t.cleared = true;
        },
        console
    };
    sandbox.window = sandbox;
    vm.runInNewContext(scriptCode, sandbox);

    const flushTimers = () => {
        while (timers.length) {
            const t = timers.shift();
            if (!t.cleared) t.fn();
        }
    };

    const answerWithScale = val => {
        const words = doc.querySelectorAll('#scale-words .scale-word');
        assert.equal(words.length, 5, 'Должно быть 5 подписей шкалы');
        words[val].click();
        assert.equal(doc.getElementById('scale').getAttribute('aria-busy'), 'true', 'Защита aria-busy должна включаться');
        flushTimers();
    };

    return { doc, flushTimers, answerWithScale, getClipboard: () => lastClipboard };
}

// 2. Сценарий SOLO + review + custom step + share hash roundtrip
{
    const env = boot();
    const { doc, answerWithScale } = env;

    assert.equal(doc.getElementById('chat').hidden, false, 'Старт сразу в чате');
    assert.equal(doc.getElementById('nav-back').hidden, true, 'Назад скрыта на 1-м шаге');
    assert.equal(doc.getElementById('first-note').hidden, false, 'Строка приватности на 1-м шаге');

    const solo = doc.querySelector('[data-mode="solo"]');
    assert.ok(solo);
    solo.checked = true;
    solo.fire('change');

    // До касания шкала без .is-touched
    assert.equal(doc.getElementById('scale').classList.contains('is-touched'), false);

    // 15 ответов: сфера 0 (3,3,4), сфера 1 (1,1,1 -> нужен разговор), сфера 2 (4,4,4), сфера 3 (skip, 2, 2), сфера 4 (3,2,3)
    const vals = [3, 3, 4, 1, 1, 1, 4, 4, 4, 'skip', 2, 2, 3, 2, 3];
    for (const v of vals) {
        if (v === 'skip') {
            doc.querySelector('[data-skip="1"]').click();
        } else {
            answerWithScale(v);
        }
    }

    // Выбор фокуса (выбираем сферу 1 «Деньги и обязанности»)
    const f1 = doc.querySelector('[data-focus="1"]');
    assert.ok(f1, 'Должен быть выбор фокуса');
    f1.checked = true;
    f1.fire('change');

    // Свой шаг
    doc.getElementById('custom-step').value = 'Обсудить общий бюджет в субботу';
    doc.getElementById('custom-save').click();

    assert.equal(doc.getElementById('result').hidden, false, 'Должен открыться результат');
    assert.equal(doc.getElementById('safety-block').hidden, true, 'Блок безопасности скрыт');
    assert.equal(doc.getElementById('pressure-note').hidden, true, 'Заметка о давлении скрыта');
    assert.equal(doc.getElementById('focus-title').textContent, 'Деньги и обязанности');
    assert.equal(doc.getElementById('step-title').textContent, 'Обсудить общий бюджет в субботу');
    assert.equal(doc.getElementById('viz-eyebrow').textContent, 'Пять опор договора');

    // В финале нет дублирующей карточки «Пять сфер», #viz-detail стоит в левой колонке col-4 рядом с .widget.col-8
    assert.equal(doc.getElementById('values-list'), null, 'Лишний список «Пять сфер» должен быть удалён');
    const detailCard = doc.getElementById('viz-detail');
    assert.ok(detailCard && detailCard.classList.contains('col-4'), 'Карточка деталей должна быть в левой колонке col-4');
    assert.equal(detailCard.parentNode.id, 'compare-section', 'Карточка деталей вынесена в #compare-section рядом с .widget');
    const soloItems = doc.querySelectorAll('#viz-svg .viz-item');
    assert.equal(soloItems.length, 5, 'На карте должно быть 5 опор договора');

    // Интерактивная смена фокуса кликом по опоре на карте и через панель деталей
    soloItems[2].click();
    assert.ok(detailCard.textContent.includes('Границы новой семьи'), 'Карточка деталей показывает выбранную сферу');
    const makeFocusBtn = doc.getElementById('make-focus-btn');
    assert.ok(makeFocusBtn, 'Кнопка «Сделать фокусом» должна появиться');
    makeFocusBtn.click();
    assert.equal(doc.getElementById('focus-title').textContent, 'Границы новой семьи');
    assert.equal(doc.getElementById('res-hero')._scrolled, true, 'Должен сработать плавный скролл к .res-hero');

    // Экран пересмотра ответов #review-view
    doc.getElementById('review').click();
    assert.equal(doc.getElementById('review-view').hidden, false);
    assert.equal(doc.querySelectorAll('#review-list .review-item').length, 15);
    doc.getElementById('back-result').click();
    assert.equal(doc.getElementById('result').hidden, false);

    // Шаринг: #include-step-row виден при своём шаге, ?gdpsy-interactive-demo удаляется
    doc.getElementById('share').click();
    assert.equal(doc.getElementById('include-step-row').hidden, false);
    doc.getElementById('include-step').checked = true;
    doc.getElementById('include-step').fire('change');
    doc.getElementById('create-link').click();
    const link = doc.getElementById('result-link').value;
    assert.ok(!link.includes('gdpsy-interactive-demo'), 'Параметр демо должен быть удалён из ссылки');
    assert.match(link, /#gotovnost-k-braku-v1=[A-Za-z0-9_-]+/);

    // Закрытие диалога по фону через getBoundingClientRect()
    const dlg = doc.getElementById('share-dialog');
    assert.equal(dlg.open, true);
    dlg.fire('pointerdown', { clientX: 200, clientY: 200 });
    dlg.fire('click', { clientX: 200, clientY: 200, detail: 1 });
    assert.equal(dlg.open, true, 'Клик внутри прямоугольника не закрывает dialog');
    dlg.fire('pointerdown', { clientX: 10, clientY: 10 });
    dlg.fire('click', { clientX: 10, clientY: 10, detail: 1 });
    assert.equal(dlg.open, false, 'Клик снаружи прямоугольника закрывает dialog');

    // Восстановление из ссылки шаринга
    const restoredEnv = boot(link);
    assert.equal(restoredEnv.doc.getElementById('result').hidden, false);
    assert.equal(restoredEnv.doc.getElementById('focus-title').textContent, 'Границы новой семьи');
    assert.equal(restoredEnv.doc.getElementById('step-title').textContent, 'Обсудить общий бюджет в субботу');
    assert.equal(restoredEnv.doc.getElementById('review').hidden, true);
}

// 3. Проверка скрытия #include-step-row без своего шага + флаг давления (pressure) в соло
{
    const env = boot();
    const { doc, answerWithScale } = env;
    const solo = doc.querySelector('[data-mode="solo"]');
    solo.checked = true;
    solo.fire('change');

    // Q1 (flag: pressure) = 0, Q2 (flag: safety) = 4
    const vals = [3, 0, 4, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3];
    vals.forEach(v => answerWithScale(v));
    const f0 = doc.querySelector('[data-focus="0"]');
    f0.checked = true;
    f0.fire('change');
    const s0 = doc.querySelector('[data-step="0"]');
    s0.checked = true;
    s0.fire('change');

    assert.equal(doc.getElementById('pressure-note').hidden, false, 'Заметка о давлении видна в соло');
    assert.equal(doc.getElementById('safety-block').hidden, true, 'Блок безопасности скрыт');

    doc.getElementById('share').click();
    assert.equal(doc.getElementById('include-step-row').hidden, true, 'Чекбокс своего шага скрыт, если свой шаг не вводился');
}

// 4. Проверка флага безопасности (safety) в соло
{
    const env = boot();
    const { doc, answerWithScale, getClipboard } = env;
    const solo = doc.querySelector('[data-mode="solo"]');
    solo.checked = true;
    solo.fire('change');

    // Q2 (flag: safety) = 1
    const vals = [3, 3, 1, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3];
    vals.forEach(v => answerWithScale(v));
    const f0 = doc.querySelector('[data-focus="0"]');
    f0.checked = true;
    f0.fire('change');
    const s0 = doc.querySelector('[data-step="0"]');
    s0.checked = true;
    s0.fire('change');

    assert.equal(doc.getElementById('safety-block').hidden, false, 'Блок безопасности виден');
    assert.ok(doc.getElementById('safety-block').textContent.includes('112'), 'В блоке безопасности есть 112');
    assert.equal(doc.getElementById('share').hidden, true, 'Поделиться ссылкой скрыто при страхе реакции');
    doc.getElementById('copy').click();
    assert.ok(!getClipboard().includes('112') && !getClipboard().includes('бояться'), 'Ответ о безопасности не попадает в текстовую копию');
}

// 5. Парный режим (PAIR): передача устройства, обоюдное согласие, отсутствие полосок в «Пяти сферах», скрытие давления
{
    const env = boot();
    const { doc, answerWithScale } = env;
    const pair = doc.querySelector('[data-mode="pair"]');
    pair.checked = true;
    pair.fire('change');

    // Участник 1 (давление = 0, безопасность = 4; сфера 1 низкая = 1)
    const p1 = [3, 0, 4, 1, 1, 1, 4, 4, 4, 2, 2, 2, 3, 3, 3];
    p1.forEach(v => answerWithScale(v));

    // Передача устройства — ответы первого скрыты
    assert.equal(doc.getElementById('interstitial').hidden, false);
    assert.equal(doc.getElementById('messages').textContent, '', 'Переписка первого участника очищена при передаче');
    doc.querySelector('[data-handoff="next"]').click();

    // Участник 2 (сфера 1 высокая = 4 -> разный взгляд; сфера 3 низкая = 1 -> нужен разговор или разный взгляд)
    const p2 = [3, 3, 4, 4, 4, 4, 4, 4, 4, 1, 1, 1, 3, 3, 3];
    p2.forEach(v => answerWithScale(v));

    // Обоюдное согласие: сначала Участник 2, затем Участник 1
    assert.equal(doc.getElementById('interstitial').hidden, false);
    assert.ok(doc.getElementById('inter-title').textContent.includes('Участник 2'));
    doc.querySelector('[data-consent="p2"]').click();
    assert.ok(doc.getElementById('inter-title').textContent.includes('Участник 1'));
    doc.querySelector('[data-consent="p1"]').click();

    // Парный результат
    assert.equal(doc.getElementById('result').hidden, false);
    assert.equal(doc.getElementById('pressure-note').hidden, true, 'Заметка о давлении НЕ показывается в парном режиме');
    assert.equal(doc.getElementById('review').hidden, true, 'Пересмотр ответов скрыт в парном режиме');
    assert.equal(doc.getElementById('viz-eyebrow').textContent, 'Пять мостов договорённостей');

    // В парном финале нет списка «Пять сфер», детализация по мостам работает через #viz-detail
    assert.equal(doc.getElementById('values-list'), null, 'Списка «Пять сфер» нет и в парном финале');
    const pairItems = doc.querySelectorAll('#viz-svg .viz-item');
    assert.equal(pairItems.length, 5, 'На парной карте должно быть 5 мостов');
    pairItems[1].click();
    assert.ok(doc.getElementById('viz-detail').textContent.includes('Разный взгляд'), 'Сфера с расхождением помечена «Разный взгляд»');
    pairItems[2].click();
    assert.ok(doc.getElementById('viz-detail').textContent.includes('Близкий взгляд'), 'Сфера с совпадением помечена «Близкий взгляд»');
}

// 6. Парный режим: отказ от согласия очищает ответы; страх реакции скрывает сравнение
{
    const env = boot();
    const { doc, answerWithScale } = env;
    const pair = doc.querySelector('[data-mode="pair"]');
    pair.checked = true;
    pair.fire('change');
    Array(15).fill(3).forEach(v => answerWithScale(v));
    doc.querySelector('[data-handoff="next"]').click();
    Array(15).fill(3).forEach(v => answerWithScale(v));
    doc.querySelector('[data-decline="1"]').click();
    assert.equal(doc.getElementById('chat').hidden, false, 'Отказ возвращает к выбору режима');
    assert.ok(doc.querySelector('[data-mode="solo"]'), 'Состояние сброшено к старту');

    // Страх реакции в парном режиме скрывает сравнение
    const pair2 = doc.querySelector('[data-mode="pair"]');
    pair2.checked = true;
    pair2.fire('change');
    const p1Safe = [3, 3, 0, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3];
    p1Safe.forEach(v => answerWithScale(v));
    doc.querySelector('[data-handoff="next"]').click();
    Array(15).fill(3).forEach(v => answerWithScale(v));
    doc.querySelector('[data-consent="p2"]').click();
    doc.querySelector('[data-consent="p1"]').click();
    assert.equal(doc.getElementById('safety-block').hidden, false);
    assert.equal(doc.getElementById('compare-section').hidden, true, 'Сравнение скрыто при страхе реакции в паре');
    assert.equal(doc.getElementById('share').hidden, true, 'Шаринг скрыт при страхе реакции в паре');
}

console.log('PASS: gotovnost-k-braku — solo, pair, safety, pressure, share hash roundtrip, review screen, viz-detail col-4 и dialog');
