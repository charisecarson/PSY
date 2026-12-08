const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const htmlPath = path.join(__dirname, '../../interactives/kak-vy-ssorites/index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

// 1. Статические проверки
assert.match(html, /^<!doctype html>\n<!-- Built from src\/kak-vy-ssorites\.html; content-sha256: [0-9a-f]{64} -->\n/);
assert.ok(!html.includes('localStorage'), 'localStorage не должен использоваться');
assert.ok(!html.includes('prefers-reduced-motion'), 'prefers-reduced-motion не используется');
assert.ok(!html.includes('fonts.googleapis.com'), 'Внешние шрифты не подключаются');
assert.ok(!html.includes('#e8ecf6'), 'Голубой #e8ecf6 на hover не используется');
assert.ok(!html.includes('var(--pale)'), 'var(--pale) не используется');
assert.ok(html.includes('.nav .back[hidden] + .caption'), 'Нужен отступ .caption без кнопки Назад');
assert.ok(!html.includes('Из темы '), 'На карточке шага не должно быть строки «Из темы …»');
assert.ok(!html.includes('border-left: 4px solid'), 'У карточки безопасности не должно быть боковой полосы');
assert.ok(!html.includes('border-left: 3px solid'), 'У карточки безопасности не должно быть боковой полосы');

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

function boot(urlStr = 'https://psy.greendiz.ru/interactives/kak-vy-ssorites/?gdpsy-interactive-demo=1') {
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
        getAttribute(k) { if (k === 'id') return this.id; if (k === 'name' && this.name !== undefined) return this.name; if (k === 'value' && this.value !== undefined) return this.value; if (k === 'type' && this.type !== undefined) return this.type; if (k.startsWith('data-')) { const c = k.slice(5).replace(/-([a-z])/g, (_, x) => x.toUpperCase()); if (c in this.dataset) return String(this.dataset[c]); } return this.attrs[k] ?? null; }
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
        closest(sel) {
            let cur = this;
            while (cur) {
                if (cur.matches(sel)) return cur;
                cur = cur.parentNode;
            }
            return null;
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
        createElementNS: (_, tag) => new Node(tag)
    };

    const win = {
        document: doc,
        URL,
        TextEncoder,
        TextDecoder,
        btoa: s => Buffer.from(s, 'binary').toString('base64'),
        atob: s => Buffer.from(s, 'base64').toString('binary'),
        location: {
            href: u.toString(),
            pathname: u.pathname,
            search: u.search,
            hash: u.hash
        },
        history: {
            replaceState: (_, __, next) => {
                const nu = new URL(next, u.origin);
                win.location.href = nu.toString();
                win.location.pathname = nu.pathname;
                win.location.search = nu.search;
                win.location.hash = nu.hash;
            }
        },
        navigator: {
            clipboard: {
                writeText: async txt => { lastClipboard = txt; }
            }
        },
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
    win.window = win;

    vm.runInNewContext(scriptCode, win);

    const flush = () => {
        while (timers.some(t => !t.cleared)) {
            const t = timers.shift();
            if (!t.cleared) t.fn();
        }
    };

    return { doc, win, flush, getClipboard: () => lastClipboard };
}

// 2. Соло-сценарий + кастомный шаг + review + share hash roundtrip
{
    const { doc, flush } = boot();
    assert.equal(doc.getElementById('chat').hidden, false);
    assert.equal(doc.getElementById('nav-back').hidden, true);

    // Выбор соло
    const soloInp = doc.querySelector('input[name="mode"][value="solo"]');
    assert.ok(soloInp);
    soloInp.checked = true;
    soloInp.fire('change');
    flush();

    // 16 вопросов: Нападение=4, Поиск=2, Избегание=1, Уступки=1; 17-й безопасность=0
    const seq = [4, 2, 1, 1, 4, 2, 1, 1, 3, 2, 1, 1, 4, 2, 1, 1, 0];
    for (const v of seq) {
        const wordBtn = doc.querySelector(`.scale-word[data-v="${v}"]`);
        assert.ok(wordBtn, `scale-word ${v} должен существовать`);
        wordBtn.click();
        flush();
    }

    // Выбор фокуса (Нападение = 1)
    const focusInp = doc.querySelector('input[name="focus"][value="1"]');
    assert.ok(focusInp, 'Должен открыться выбор фокуса');
    focusInp.checked = true;
    focusInp.fire('change');
    flush();

    // Вводим свой шаг
    doc.getElementById('custom-step').value = 'Сделать 3 выдоха перед ответом';
    doc.getElementById('custom-save').click();
    flush();

    assert.equal(doc.getElementById('result').hidden, false);
    assert.equal(doc.getElementById('safety-block').hidden, true);
    assert.equal(doc.getElementById('share').hidden, false);
    assert.equal(doc.getElementById('focus-title').textContent, 'Нападение');
    assert.equal(doc.getElementById('step-title').textContent, 'Сделать 3 выдоха перед ответом');
    assert.equal(doc.querySelectorAll('.viz-item').length, 4);

    // Окно шаринга: #include-step-row видим, удаляет gdpsy-interactive-demo
    doc.getElementById('share').click();
    assert.equal(doc.getElementById('include-step-row').hidden, false);
    doc.getElementById('include-step').checked = true;
    doc.getElementById('include-step').fire('change');
    doc.getElementById('create-link').click();
    const link = doc.getElementById('result-link').value;
    assert.ok(!link.includes('gdpsy-interactive-demo'), 'Служебный параметр демо должен удаляться');
    assert.ok(link.includes('#kak-vy-ssorites-v1='), 'Должен быть версионированный хэш');

    // Проверка закрытия dialog по getBoundingClientRect()
    const dlg = doc.getElementById('share-dialog');
    dlg.fire('click', { clientX: 200, clientY: 200 }); // внутри
    assert.equal(dlg.open, true);
    dlg.fire('click', { clientX: 10, clientY: 10 }); // снаружи
    assert.equal(dlg.open, false);

    // Roundtrip входящей ссылки
    const snapBoot = boot(link);
    assert.equal(snapBoot.doc.getElementById('result').hidden, false);
    assert.equal(snapBoot.doc.getElementById('focus-title').textContent, 'Нападение');
    assert.equal(snapBoot.doc.getElementById('step-title').textContent, 'Сделать 3 выдоха перед ответом');
    assert.equal(snapBoot.doc.getElementById('review').hidden, true);

    // Экран review в соло
    doc.getElementById('review').click();
    assert.equal(doc.getElementById('review-view').hidden, false);
    doc.getElementById('back-result').click();
    assert.equal(doc.getElementById('result').hidden, false);
}

// 3. Парный режим: передача устройства + обоюдное согласие + динамика «Давление и отстранение»
{
    const { doc, flush } = boot();
    const pairInp = doc.querySelector('input[name="mode"][value="pair"]');
    pairInp.checked = true;
    pairInp.fire('change');
    flush();

    // Участник 1: Нападение часто (4), остальные редко (1), безопасность 0
    for (const v of [4, 2, 1, 1, 4, 2, 1, 1, 4, 2, 1, 1, 4, 2, 1, 1, 0]) {
        doc.querySelector(`.scale-word[data-v="${v}"]`).click();
        flush();
    }
    assert.equal(doc.getElementById('interstitial').hidden, false, 'Должен показаться экран передачи устройства');
    doc.getElementById('start-p2').click();

    // Участник 2: Избегание часто (4), остальные редко (1), безопасность 0
    for (const v of [1, 2, 4, 1, 1, 2, 4, 1, 1, 2, 4, 1, 1, 2, 4, 1, 0]) {
        doc.querySelector(`.scale-word[data-v="${v}"]`).click();
        flush();
    }
    assert.equal(doc.getElementById('interstitial').hidden, false, 'Должен показаться экран обоюдного согласия');
    doc.getElementById('consent-open').click();

    // Выбор готового шага
    const stepInp = doc.querySelector('input[name="step"][value="0"]');
    stepInp.checked = true;
    stepInp.fire('change');
    flush();

    assert.equal(doc.getElementById('result').hidden, false);
    assert.equal(doc.getElementById('focus-title').textContent, 'Давление и отстранение');
    assert.equal(doc.getElementById('safety-block').hidden, true);
    assert.equal(doc.getElementById('compare-section').hidden, false);
    assert.equal(doc.getElementById('review').hidden, true);

    // #include-step-row должен быть скрыт, если свой шаг не вводился
    doc.getElementById('share').click();
    assert.equal(doc.getElementById('include-step-row').hidden, true);
}

// 4. Ветка безопасности в парном режиме: нейтральная карточка, скрыто сравнение и шаринг
{
    const { doc, flush } = boot();
    const pairInp = doc.querySelector('input[name="mode"][value="pair"]');
    pairInp.checked = true;
    pairInp.fire('change');
    flush();

    for (const v of [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 0]) {
        doc.querySelector(`.scale-word[data-v="${v}"]`).click();
        flush();
    }
    doc.getElementById('start-p2').click();
    for (const v of [1, 1, 3, 3, 1, 1, 3, 3, 1, 1, 3, 3, 1, 1, 3, 3, 3]) {
        doc.querySelector(`.scale-word[data-v="${v}"]`).click();
        flush();
    }
    assert.equal(doc.getElementById('result').hidden, false);
    assert.equal(doc.getElementById('safety-block').hidden, false);
    assert.equal(doc.getElementById('compare-section').hidden, true);
    assert.equal(doc.getElementById('share').hidden, true);
}

console.log('OK: kak-vy-ssorites DOM tests passed (solo, pair, safety, share hash, review, dialog)');
