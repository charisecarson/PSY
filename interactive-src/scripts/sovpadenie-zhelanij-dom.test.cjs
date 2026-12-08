const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const htmlPath = path.join(__dirname, '../../interactives/sovpadenie-zhelanij/index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

// 1. Статические проверки
assert.match(html, /^<!doctype html>\n<!-- Built from src\/sovpadenie-zhelanij\.html; content-sha256: [0-9a-f]{64} -->\n/);
assert.ok(!html.includes('localStorage'), 'localStorage не должен использоваться');
assert.ok(!html.includes('prefers-reduced-motion'), 'prefers-reduced-motion не используется');
assert.ok(!html.includes('fonts.googleapis.com'), 'Внешние шрифты не подключаются');
assert.ok(!html.includes('#e8ecf6'), 'Голубой #e8ecf6 на hover не используется');
assert.ok(!html.includes('var(--pale)'), 'var(--pale) не используется');
assert.ok(!html.includes('sketch-bar'), 'Панель эскиза должна быть удалена');
assert.ok(html.includes('.nav .back[hidden] + .caption'), 'Нужен отступ .caption без кнопки Назад');
assert.ok(html.includes('left: 9.5px;'), 'Вертикальная линия .path должна быть выровнена по центру кружочков');
assert.ok(!html.includes('border-left: 4px solid'), 'У карточки безопасности не должно быть боковой полосы');
assert.ok(!html.includes('border-left: 3px solid'), 'У карточки безопасности не должно быть боковой полосы');
assert.ok(!html.includes('не попадёт в результат'), 'На плашках ответа не должно быть пояснений');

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

function boot() {
    const timers = [];
    let nextTimerId = 1;
    let lastClipboard = '';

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
            this.scrollTop = 0;
            this.scrollHeight = 100;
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
        replaceChildren(...items) {
            this.children = [];
            this._text = '';
            this.append(...items);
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
        getAttribute(k) {
            if (k === 'id') return this.id;
            if (k === 'name' && this.name !== undefined) return this.name;
            if (k === 'value' && this.value !== undefined) return this.value;
            if (k === 'type' && this.type !== undefined) return this.type;
            if (k.startsWith('data-')) {
                const c = k.slice(5).replace(/-([a-z])/g, (_, x) => x.toUpperCase());
                if (c in this.dataset) return String(this.dataset[c]);
            }
            return this.attrs[k] ?? null;
        }
        addEventListener(k, fn) { (this.events[k] ??= []).push(fn); }
        fire(k, e = {}) {
            const ev = { target: this, preventDefault() {}, ...e };
            if (typeof this['on' + k] === 'function') this['on' + k](ev);
            for (const fn of this.events[k] || []) fn(ev);
        }
        click() { if (!this.disabled) this.fire('click'); }
        focus() { doc.activeElement = this; }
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
                const tagMatch = sel.match(/^[a-z0-9-]+/i);
                if (tagMatch && this.tagName !== tagMatch[0].toUpperCase()) return false;
                const idMatch = sel.match(/#([a-z0-9_-]+)/i);
                if (idMatch && this.id !== idMatch[1]) return false;
                for (const m of sel.matchAll(/\.([a-z0-9_-]+)/gi)) {
                    if (!this.classList.contains(m[1])) return false;
                }
                for (const m of sel.matchAll(/\[([a-z0-9_-]+)(?:=["']?([^\]"']+)["']?)?\]/gi)) {
                    const val = this.getAttribute(m[1]);
                    if (val === null) return false;
                    if (m[2] !== undefined && val !== m[2]) return false;
                }
                return true;
            });
        }
        querySelectorAll(sel) {
            const out = [];
            const walk = n => {
                for (const c of n.children) {
                    if (c.tagName !== '#TEXT' && c.matches(sel)) out.push(c);
                    walk(c);
                }
            };
            walk(this);
            return out;
        }
        querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    }

    function build(rawNode) {
        const n = new Node(rawNode.tag, rawNode.attrs, rawNode.text || '');
        for (const c of rawNode.children || []) {
            const child = build(c);
            child.parentNode = n;
            n.children.push(child);
        }
        return n;
    }

    const root = build(raw);
    const doc = {
        activeElement: null,
        getElementById: id => root.querySelector('#' + id),
        querySelector: sel => root.querySelector(sel),
        querySelectorAll: sel => root.querySelectorAll(sel),
        createElement: tag => new Node(tag),
        createElementNS: (_, tag) => new Node(tag),
        createTextNode: txt => new Node('#text', {}, txt)
    };

    const win = {
        document: doc,
        navigator: { clipboard: { writeText: async txt => { lastClipboard = txt; } } },
        matchMedia: () => ({ matches: false, addEventListener() {} }),
        scrollTo: () => {},
        requestAnimationFrame: fn => fn(),
        setTimeout: (fn, ms) => { const id = nextTimerId++; timers.push({ id, fn, ms, cleared: false }); return id; },
        clearTimeout: id => { const t = timers.find(x => x.id === id); if (t) t.cleared = true; },
        console
    };
    win.window = win;

    vm.runInNewContext(scriptCode, win);

    const flush = () => {
        while (timers.length) {
            const t = timers.shift();
            if (!t.cleared) t.fn();
        }
    };

    return { doc, win, flush, getClipboard: () => lastClipboard };
}

function chooseRadio(env, name, val) {
    const inp = env.doc.querySelector('input[name="' + name + '"][value="' + val + '"]');
    assert.ok(inp, 'Радиокнопка должна существовать: ' + name + '=' + val);
    inp.checked = true;
    inp.fire('change');
    env.flush();
}

function answerSeq(env, arr) {
    for (const v of arr) {
        chooseRadio(env, 'des-answer', String(v));
    }
}

async function run() {
    // 2. Проверка 18+, чистые плашки ответов, правка ответа, пропуск группы и соло-режим
    {
        const env = boot();
        assert.equal(env.doc.getElementById('chat').hidden, false);
        assert.equal(env.doc.getElementById('nav-back').hidden, true);
        assert.equal(env.doc.querySelectorAll('#path li').length, 6);

        // Попытка выбрать режим без 18+
        const soloWithoutAge = env.doc.querySelector('input[name="des-mode"][value="solo"]');
        soloWithoutAge.checked = true;
        soloWithoutAge.fire('change');
        assert.match(env.doc.getElementById('age-error').textContent, /18 лет/);
        assert.equal(env.doc.getElementById('age-box').hidden, false);

        // Отмечаем 18+ и запускаем соло
        const ageCheck = env.doc.getElementById('age-check');
        ageCheck.checked = true;
        ageCheck.fire('change');
        assert.equal(env.doc.getElementById('age-error').textContent, '');
        chooseRadio(env, 'des-mode', 'solo');

        // На трёх плашках только чистые названия без пояснений
        const labels = env.doc.querySelectorAll('#choices label.choice');
        assert.equal(labels.length, 3);
        assert.deepEqual(labels.map(l => l.textContent.trim()), ['Хочу', 'Может быть', 'Нет']);
        assert.equal(env.doc.querySelectorAll('#choices .choice-sub').length, 0);
        assert.equal(env.doc.querySelectorAll('#choices small').length, 0);
        assert.equal(env.doc.getElementById('edit-hint').hidden, true);

        // Отвечаем на 2 пункта, затем правим 1-й пункт кликом по реплике
        chooseRadio(env, 'des-answer', '3'); // пункт 1 -> Нет
        assert.equal(env.doc.getElementById('edit-hint').hidden, false);
        chooseRadio(env, 'des-answer', '2'); // пункт 2 -> Может быть

        const editBtn = env.doc.querySelector('.bubble-edit[data-edit-index="0"]');
        assert.ok(editBtn, 'Кнопка правки 1-го ответа должна существовать');
        editBtn.click();
        assert.match(env.doc.getElementById('messages').textContent, /Правка пункта 1/);
        chooseRadio(env, 'des-answer', '1'); // меняем пункт 1 на Хочу

        // Пропускаем остаток 1-й группы («Разговор», 6 пунктов -> попадём на пункт 7, группа 2 «Нежность»)
        const skipBtn = env.doc.getElementById('skip-group-btn');
        assert.ok(skipBtn, 'Кнопка «Пропустить группу» должна существовать');
        skipBtn.click();
        env.flush();
        assert.equal(env.doc.getElementById('chat-title').textContent, 'Нежность');
        assert.equal(env.doc.getElementById('progress-label').textContent, '7 из 40');

        // Отвечаем на 2 пункта в «Нежность», остальные 5 групп заполняем быстро (пропуском 2-й и ответами на остальные)
        chooseRadio(env, 'des-answer', '1'); // 7 -> Хочу
        chooseRadio(env, 'des-answer', '1'); // 8 -> Хочу
        env.doc.getElementById('skip-group-btn').click(); // пропуск остатка Нежности -> 13 (Ласки)
        env.flush();
        assert.equal(env.doc.getElementById('chat-title').textContent, 'Ласки');

        // Завершаем оставшиеся 28 пунктов (13..40)
        const rest = Array(28).fill(3);
        rest[0] = 1; // Ласки #1 -> Хочу
        rest[1] = 2; // Ласки #2 -> Может быть
        rest[7] = 1; // Разнообразие #1 -> Хочу
        rest[14] = 2; // Игра и фантазия #1 -> Может быть
        rest[22] = 1; // Ритм и условия #1 -> Хочу
        answerSeq(env, rest);

        // Проверяем результат соло: отмечено 9 пунктов? Посчитаем:
        // #1=1, #2=2, #7=1, #8=1, #13=1, #14=2, #20=1, #27=2, #35=1 => 6 strong + 3 maybe = 9
        assert.equal(env.doc.getElementById('result').hidden, false);
        assert.equal(env.doc.getElementById('review').hidden, false);
        assert.match(env.doc.getElementById('result-sub').textContent, /9 из 40/);

        // Фильтр в блоке «Все совпадения»
        assert.equal(env.doc.querySelectorAll('#all-matches-list .match-row').length, 6); // свёрнуто до 6
        assert.equal(env.doc.getElementById('all-matches-toggle').hidden, false);
        env.doc.getElementById('all-matches-toggle').click();
        assert.equal(env.doc.querySelectorAll('#all-matches-list .match-row').length, 9);

        env.doc.querySelector('#all-matches-filters .mini-pill[data-filter="maybe"]').click();
        assert.equal(env.doc.querySelectorAll('#all-matches-list .match-row').length, 3);

        // Переключение фокуса через карту
        env.doc.querySelector('#viz-svg .viz-item[data-group="5"]').click();
        const makeFocus = env.doc.querySelector('#viz-detail .viz-detail-action');
        assert.ok(makeFocus, 'Кнопка «Сделать фокусом» должна быть на детализации');
        makeFocus.click();
        assert.equal(env.doc.getElementById('focus-title').textContent, 'Ритм и\u00a0условия');
        assert.equal(env.doc.getElementById('res-hero')._scrolled, true);

        // Выбор своего шага через диалог
        env.doc.getElementById('edit-step').click();
        const stepDlg = env.doc.getElementById('step-dialog');
        assert.equal(stepDlg.open, true);
        env.doc.getElementById('custom-step-input').value = 'Спокойно поговорить в воскресенье днём';
        env.doc.getElementById('custom-step-save').click();
        assert.equal(stepDlg.open, false);
        assert.equal(env.doc.getElementById('step-title').textContent, 'Спокойно поговорить в воскресенье днём');

        // Копирование совпадений текстом (без #hash и без пунктов «Нет»)
        env.doc.getElementById('copy').click();
        await Promise.resolve();
        const clip = env.getClipboard();
        assert.match(clip, /Совпадение желаний \(для себя\)/);
        assert.match(clip, /Спокойно поговорить в воскресенье днём/);
        assert.ok(!clip.includes('#'), 'В копии не должно быть ссылки с #hash');
        assert.ok(!clip.includes('Обсуждать фантазии'), 'Пункт с ответом «Нет» не должен попадать в копию');

        // Окно консультации
        env.doc.getElementById('discuss').click();
        const consultDlg = env.doc.getElementById('consult-dialog');
        assert.equal(consultDlg.open, true);
        assert.equal(env.doc.getElementById('consult-copy-btn').hidden, false);
        consultDlg.fire('click', { clientX: 200, clientY: 200 });
        assert.equal(consultDlg.open, true);
        consultDlg.fire('click', { clientX: 10, clientY: 10 });
        assert.equal(consultDlg.open, false);

        // Экран правки ответов в соло
        env.doc.getElementById('review').click();
        assert.equal(env.doc.getElementById('review-view').hidden, false);
        assert.equal(env.doc.querySelectorAll('#review-list .review-item').length, 40);
        env.doc.getElementById('review-done').click();
        assert.equal(env.doc.getElementById('result').hidden, false);
    }

    // 3. Парный режим: безопасность, передача устройства, скрытие «Нет»
    {
        const env = boot();
        env.doc.getElementById('age-check').checked = true;
        chooseRadio(env, 'des-mode', 'pair');

        // Безопасность Участника 1 -> Да
        assert.equal(env.doc.getElementById('chat-title').textContent, 'Вопрос о безопасности');
        chooseRadio(env, 'des-safety', 'yes');

        const p1 = Array(40).fill(3);
        p1[0] = 1; // оба 1 -> strong
        p1[1] = 1; // p2 = 2 -> maybe
        p1[2] = 1; // p2 = 3 -> скрыто!
        p1[6] = 2; // p2 = 2 -> maybe
        answerSeq(env, p1);

        // Экран передачи устройства, переписка очищена
        assert.equal(env.doc.getElementById('interstitial').hidden, false);
        assert.equal(env.doc.getElementById('messages').children.length, 0);

        env.doc.getElementById('start-p2').click();
        assert.equal(env.doc.getElementById('partner-label').textContent, 'Участник 2');
        chooseRadio(env, 'des-safety', 'yes');

        const p2 = Array(40).fill(3);
        p2[0] = 1; // strong
        p2[1] = 2; // maybe
        p2[2] = 3; // нет -> скрыто!
        p2[6] = 2; // maybe
        p2[7] = 1; // p1 = 3 -> скрыто!
        answerSeq(env, p2);

        assert.equal(env.doc.getElementById('result').hidden, false);
        assert.equal(env.doc.getElementById('review').hidden, true);
        assert.match(env.doc.getElementById('result-sub').textContent, /Совпало пунктов: 3 из 40/);

        // Проверка, что пункты с «Нет» у одного из партнёров (индексы 2 и 7) не видны
        const allText = env.doc.getElementById('all-matches-list').textContent;
        assert.ok(!allText.includes('Обсуждать фантазии'), 'Одностороннее «Хочу» при «Нет» партнёра должно быть скрыто');
        assert.ok(!allText.includes('Долгие поцелуи'), 'Одностороннее «Хочу» второго участника должно быть скрыто');
    }

    // 4. Остановка по безопасности с очисткой ответов (на Участнике 2)
    {
        const env = boot();
        env.doc.getElementById('age-check').checked = true;
        chooseRadio(env, 'des-mode', 'pair');
        chooseRadio(env, 'des-safety', 'yes');
        answerSeq(env, Array(40).fill(1));
        assert.equal(env.doc.getElementById('interstitial').hidden, false);

        env.doc.getElementById('start-p2').click();
        chooseRadio(env, 'des-safety', 'no');

        assert.equal(env.doc.getElementById('safety-stop').hidden, false);
        assert.equal(env.doc.getElementById('result').hidden, true);
        assert.equal(env.doc.getElementById('messages').children.length, 0);

        // Кнопка «Обсудить индивидуально» открывает диалог без кнопки копирования
        env.doc.getElementById('safety-consult').click();
        assert.equal(env.doc.getElementById('consult-dialog').open, true);
        assert.equal(env.doc.getElementById('consult-copy-btn').hidden, true);
        env.doc.getElementById('consult-dialog').close();

        // Возврат к началу сбрасывает 18+ и режим
        env.doc.getElementById('safety-return').click();
        assert.equal(env.doc.getElementById('chat').hidden, false);
        assert.equal(env.doc.getElementById('age-check').checked, false);
    }

    // 5. 0 совпадений в паре
    {
        const env = boot();
        env.doc.getElementById('age-check').checked = true;
        chooseRadio(env, 'des-mode', 'pair');
        chooseRadio(env, 'des-safety', 'yes');
        answerSeq(env, Array(40).fill(1));
        env.doc.getElementById('start-p2').click();
        chooseRadio(env, 'des-safety', 'yes');
        answerSeq(env, Array(40).fill(3));

        assert.equal(env.doc.getElementById('result').hidden, false);
        assert.equal(env.doc.getElementById('focus-title').textContent, 'Совпадающих пунктов пока нет');
        assert.equal(env.doc.getElementById('compare-section').hidden, true);
        assert.equal(env.doc.getElementById('all-matches-card').hidden, true);
        assert.equal(env.doc.getElementById('copy').hidden, true);
        assert.equal(env.doc.getElementById('edit-focus').hidden, true);
        assert.equal(env.doc.getElementById('edit-step').hidden, true);
    }

    console.log('OK: sovpadenie-zhelanij-dom.test.cjs — все сценарии пройдены.');
}

run().catch(err => {
    console.error(err);
    process.exit(1);
});
