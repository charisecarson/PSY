const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const htmlPath = path.join(__dirname, '../../interactives/professionalnoe-vygoranie/index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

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
    scrollIntoView() {}
    append(...items) {
        for (let n of items) {
            if (typeof n === 'string') n = new Node('#text', {}, n);
            if (n.parentNode) n.parentNode.children = n.parentNode.children.filter(x => x !== n);
            this.children.push(n);
            n.parentNode = this;
        }
    }
    replaceChildren(...items) { this.children = []; this._text = ''; this.append(...items); }
    setAttribute(k, v) {
        this.attrs[k] = String(v);
        if (k === 'id') this.id = String(v);
        if (k === 'class') this.className = String(v);
    }
    getAttribute(k) { return k === 'id' ? this.id : this.attrs[k] ?? null; }
    addEventListener(k, fn) { (this.events[k] ??= []).push(fn); }
    async fire(k, e = {}) { for (const fn of this.events[k] || []) await fn({ target: this, preventDefault() {}, ...e }); }
    async click() { if (!this.disabled) await this.fire('click'); }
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
            for (const x of sel.matchAll(/\[([\w-]+)\]/g)) if (!(x[1] in this.attrs)) return false;
            return true;
        });
    }
    querySelectorAll(sel) {
        return this.children.flatMap(c => [...(c.matches(sel) ? [c] : []), ...c.querySelectorAll(sel)]);
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}

let doc, copies, copyBlocked, location;
const PREFIX = '#energybalance-v1=';

function boot({ url = 'https://client.example/interactive/professionalnoe-vygoranie/?gdpsy-interactive-demo=1', failCopy = false } = {}) {
    function build(x) {
        const n = new Node(x.tag, x.attrs, x.text || '');
        for (const c of x.children) n.append(build(c));
        return n;
    }
    doc = build(raw);
    doc.getElementById = id => doc.querySelector('#' + id);
    doc.createElement = tag => new Node(tag);
    doc.createElementNS = (_, tag) => new Node(tag);
    doc.createTextNode = text => new Node('#text', {}, text);
    copies = [];
    copyBlocked = failCopy;
    location = new URL(url);

    const context = {
        document: doc,
        location,
        URL,
        TextEncoder,
        TextDecoder,
        Uint8Array,
        console,
        btoa: s => Buffer.from(s, 'binary').toString('base64'),
        atob: s => Buffer.from(s, 'base64').toString('binary'),
        window: {
            location,
            scrollTo() {},
            history: { replaceState(_, __, u) { location = new URL(u, location); } }
        },
        navigator: {
            clipboard: {
                writeText: async text => {
                    if (copyBlocked) throw new Error('clipboard');
                    copies.push(text);
                }
            }
        },
        requestAnimationFrame: fn => fn(),
        setTimeout: (fn, ms) => { if (ms < 1000) fn(); return 1; },
        clearTimeout() {}
    };
    vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], context);
}

const $ = id => doc.getElementById(id);
const click = id => $(id).click();
const encodePayload = obj => Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
const decode = url => JSON.parse(Buffer.from(new URL(url).hash.slice(PREFIX.length), 'base64url').toString('utf8'));

async function main() {
    // 1. Статические проверки сборки
    assert(!/fonts\.googleapis|prefers-reduced-motion|localStorage|id="intro"|demo-fill|Маслач|MBI|Бойко|[↗↘↙↖]/.test(html));
    assert(html.includes("'GDPSY Lora'") && html.includes("'GDPSY Onest'"));
    assert(html.includes('Обсудить со специалистом') && html.includes('Поделиться ссылкой'));
    assert(html.includes('Это не диагноз. Ответы никуда не отправляются.'));
    assert(html.includes('Карта баланса сил'));

    // 2. Прохождение без своих текстов -> проверка скрытия #include-custom-row
    boot();
    assert(!$('view-step1').hidden);
    assert($('nav-back').hidden);
    assert.equal(doc.querySelectorAll('.ep-group').length, 3);
    assert($('to-step2').disabled);

    // Выбираем 2 эпизода из первой группы
    await doc.querySelectorAll('.ep-card')[0].click();
    await doc.querySelectorAll('.ep-card')[1].click();
    assert(!$('to-step2').disabled);
    await click('to-step2');

    // Шаг 2: оцениваем первый, второй пропускаем через #skip-rest
    assert(!$('view-step2').hidden);
    assert($('to-step3').disabled);
    await doc.querySelectorAll('.rate-card')[0].querySelectorAll('.rate-btn')[0].click();
    assert(!$('to-step3').disabled);
    assert(!$('skip-rest').hidden);
    await click('skip-rest');

    // Шаг 3: направления и выбор шага
    assert(!$('view-step3').hidden);
    assert($('step-list-wrap').hidden);
    await click('dir-change');
    assert(!$('step-list-wrap').hidden);
    assert.equal($('step-choice-list').children.length, 5);
    await $('step-choice-list').children[0].click();

    // Финал без своих текстов
    assert(!$('view-result').hidden);
    assert.equal($('balance-rows').children.length, 2);
    await click('share-btn');
    assert($('include-custom-row').hidden);
    $('share-dialog').close();

    // 3. Полное прохождение со своими текстами + ссылка #energybalance-v1=
    boot();
    await doc.querySelectorAll('.ep-card')[0].click();
    await doc.querySelectorAll('.ep-card')[2].click();
    // Раскрываем третью группу («Отдых и ритм») и выбираем эпизод
    await doc.querySelectorAll('.ep-group-toggle')[2].click();
    await doc.querySelectorAll('.ep-card')[0].click();
    // Добавляем свой эпизод
    $('custom-ep-input').value = 'Прогулка без телефона после работы';
    await click('add-custom-ep');
    assert.equal($('custom-chips').children.length, 1);
    await click('to-step2');

    // Оцениваем все 4 эпизода
    const cards = doc.querySelectorAll('.rate-card');
    assert.equal(cards.length, 4);
    await cards[0].querySelectorAll('.rate-btn')[0].click(); // low
    await doc.querySelectorAll('.rate-card')[1].querySelectorAll('.rate-btn')[1].click(); // mid
    await doc.querySelectorAll('.rate-card')[2].querySelectorAll('.rate-btn')[2].click(); // high
    await doc.querySelectorAll('.rate-card')[3].querySelectorAll('.rate-btn')[2].click(); // high
    assert($('skip-rest').hidden);
    await click('to-step3');

    // Вводим свой шаг
    $('custom-step-input').value = 'Закрывать чаты после 19:00';
    await click('save-custom-step');
    assert(!$('view-result').hidden);
    assert.equal($('balance-rows').children.length, 4);
    assert.equal($('res-step-title').textContent, 'Закрывать чаты после 19:00');

    // Интерактив карты баланса сил: клик закрепляет строку
    await $('balance-rows').children[0].click();
    assert($('balance-rows').classList.contains('has-active'));
    assert($('detail-head').textContent.includes('забирает силы'));

    // Копирование текстом
    await click('copy-btn');
    assert(copies[0].includes('Профессиональное выгорание'));
    assert(copies[0].includes('Закрывать чаты после 19:00'));

    // Поделиться ссылкой: без галочки своих текстов нет, с галочкой — есть
    await click('share-btn');
    assert(!$('include-custom-row').hidden);
    assert(!$('include-custom').checked);
    await click('create-link');
    const linkNoCustom = $('result-link').value;
    assert(!linkNoCustom.includes('gdpsy-interactive-demo'));
    const decodedNoCustom = decode(linkNoCustom);
    assert.equal(decodedNoCustom.v, 1);
    assert.equal(decodedNoCustom.id, '32');
    assert.equal(decodedNoCustom.c, undefined);
    assert.equal(decodedNoCustom.st, undefined);

    $('include-custom').checked = true;
    await $('include-custom').fire('change');
    const linkWithCustom = $('result-link').value;
    const decodedWithCustom = decode(linkWithCustom);
    assert.deepEqual(decodedWithCustom.c, ['Прогулка без телефона после работы']);
    assert.deepEqual(decodedWithCustom.st, { t: 'custom', tx: 'Закрывать чаты после 19:00' });

    // Проверка закрытия диалога только по координатам вне getBoundingClientRect()
    const dlg = $('share-dialog');
    assert(dlg.open);
    await dlg.fire('pointerdown', { clientX: 200, clientY: 200 });
    await dlg.fire('click', { clientX: 200, clientY: 200 });
    assert(dlg.open);
    await dlg.fire('pointerdown', { clientX: 10, clientY: 10 });
    await dlg.fire('click', { clientX: 10, clientY: 10 });
    assert(!dlg.open);

    // 4. Восстановление из валидной ссылки
    boot({ url: linkWithCustom });
    assert(!$('view-result').hidden);
    assert.equal($('balance-rows').children.length, 4);
    assert($('balance-rows').textContent.includes('Прогулка без телефона после работы'));
    assert.equal($('res-step-title').textContent, 'Закрывать чаты после 19:00');

    // Сброс очищает ответы и хеш
    await click('restart-btn');
    await click('confirm-restart');
    assert(!$('view-step1').hidden);
    assert(!location.hash.startsWith(PREFIX));

    // 5. Проверка отбраковки повреждённых снимков
    const badHashes = [
        '!!!invalid!!!',
        encodePayload({ v: 2, id: '32', s: [0], r: ['low'] }),
        encodePayload({ v: 1, id: '31', s: [0], r: ['low'] }),
        encodePayload({ v: 1, id: '32', s: [99], r: ['low'] }),
        encodePayload({ v: 1, id: '32', s: [0], r: ['bad'] }),
        encodePayload({ v: 1, id: '32', s: [0], r: ['low'], c: ['x'.repeat(121)], cr: ['high'] }),
        'A'.repeat(16001)
    ];
    for (const h of badHashes) {
        boot({ url: 'https://client.example/interactive/professionalnoe-vygoranie/' + PREFIX + h });
        assert(!$('view-step1').hidden);
        assert($('notice').textContent.includes('Не удалось открыть снимок по ссылке.'));
    }

    // 6. Защита file:// и fallback копирования
    boot({ url: 'file:///tmp/professionalnoe-vygoranie.html', failCopy: true });
    await doc.querySelectorAll('.ep-card')[0].click();
    await doc.querySelectorAll('.ep-card')[1].click();
    await click('to-step2');
    await doc.querySelectorAll('.rate-card')[0].querySelectorAll('.rate-btn')[0].click();
    await click('skip-rest');
    await click('skip-step');
    await click('copy-btn');
    assert($('export-dialog').open);
    await click('share-btn');
    assert($('create-link').disabled);

    console.log('PASS: professionalnoe-vygoranie — 3 шага, группы, карта баланса сил, #energybalance-v1=, валидация снимка, dialog и file://');
}

main().catch(err => { console.error(err); process.exitCode = 1; });
