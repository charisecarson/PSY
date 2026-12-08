const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const htmlPath = path.join(__dirname, '../../interactives/personality-profile/index.html');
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
    get lastElementChild() { return this.children.filter(n => n.tagName !== '#TEXT').at(-1); }
    scrollTo({ top }) { this.scrollTop = top; }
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
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); }
    getAttribute(k) { return k === 'id' ? this.id : this.attrs[k] ?? null; }
    removeAttribute(k) { delete this.attrs[k]; }
    addEventListener(k, fn) { (this.events[k] ??= []).push(fn); }
    async fire(k, e = {}) { for (const fn of this.events[k] || []) await fn({ target: this, preventDefault() {}, ...e }); }
    async click() { if (!this.disabled) await this.fire('click'); }
    focus() { doc.activeElement = this; }
    select() { this.selected = true; }
    showModal() { this.attrs.open = ''; this.open = true; }
    close() { delete this.attrs.open; this.open = false; }
    getBoundingClientRect() { return { width: 420, height: 320, left: 0, right: 420, top: 0, bottom: 320 }; }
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
            for (const x of sel.matchAll(/\[([\w-]+)(?:=['"]?([^\]'"=]+)['"]?)?\]/g)) {
                if (x[2] ? this.getAttribute(x[1]) !== x[2] : this.getAttribute(x[1]) === null) return false;
            }
            return true;
        });
    }
    querySelectorAll(sel) {
        return this.children.flatMap(c => [...(c.matches(sel) ? [c] : []), ...c.querySelectorAll(sel)]);
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}

let doc, copies, copyBlocked, location;
const PREFIX = '#personality-v1=';

function boot({ url = 'https://client.example/interactive/personality-profile/?gdpsy-interactive-demo=1', failCopy = false } = {}) {
    function build(x) {
        const n = new Node(x.tag, x.attrs, x.text || '');
        for (const c of x.children) n.append(build(c));
        return n;
    }
    doc = build(raw);
    doc.getElementById = id => doc.querySelector('#' + id);
    doc.createElement = tag => new Node(tag);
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
            scrollTo() {},
            addEventListener() {},
            matchMedia: () => ({ matches: false }),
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
        setTimeout: fn => { fn(); return 1; },
        clearTimeout() {}
    };
    vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], context);
}

const $ = id => doc.getElementById(id);
const click = id => $(id).click();
const encode = data => Buffer.from(JSON.stringify(data)).toString('base64url');
const decode = url => JSON.parse(Buffer.from(new URL(url).hash.slice(PREFIX.length), 'base64url').toString('utf8'));

async function answerScale(val) {
    const input = $('scale-input');
    input.value = String(val);
    await input.fire('change');
}

async function finish(values = Array(20).fill(3)) {
    for (const v of values) await answerScale(v);
    assert(!$('result').hidden, 'После 20-го ответа сразу открывается результат');
}

function verifyMiniIpipCore() {
    const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
    const dataBlock = script.slice(script.indexOf('const domains ='), script.indexOf('const PREFIX ='));
    const bandFn = script.match(/function band\(mean\) \{[\s\S]*?\n        \}/)[0];
    const sumFn = script.match(/function summarize\(values\) \{[\s\S]*?\n        \}/)[0];
    const logic = vm.runInNewContext('(() => {' + dataBlock + '\n' + bandFn + '\n' + sumFn + '; return { domains, questions, labels, band, summarize }; })()');

    assert.equal(logic.questions.length, 20);
    assert.equal(logic.domains.length, 5);
    assert.equal(logic.labels.length, 5);

    // Сверяем 20 утверждений и ключи (d, r) с эталонным Mini-IPIP из interactives-old
    const oldScript = fs.readFileSync(path.join(__dirname, '../../interactives-old/personality-profile.html'), 'utf8')
        .match(/<script>([\s\S]*?)<\/script>/)[1];
    const oldQuestionsBlock = oldScript.slice(oldScript.indexOf('const questions='), oldScript.indexOf('const labels='));
    const oldQuestions = vm.runInNewContext('(() => {' + oldQuestionsBlock + '; return questions; })()');
    assert.equal(JSON.stringify(logic.questions), JSON.stringify(oldQuestions), 'Все 20 утверждений и ключи Mini-IPIP сохранены');

    for (const answer of [1, 2, 3, 4, 5]) {
        const stats = logic.summarize(Array(20).fill(answer));
        for (let i = 0; i < 5; i++) {
            const qs = logic.questions.filter(q => q.d === i);
            assert.equal(qs.length, 4);
            const sum = qs.reduce((s, q) => s + (q.r ? 6 - answer : answer), 0);
            assert.equal(stats[i].sum, sum);
            assert.equal(stats[i].mean, sum / 4);
        }
    }
    for (let i = 0; i < 20; i++) {
        const a = Array(20).fill(3);
        a[i] = 5;
        const q = logic.questions[i];
        const stats = logic.summarize(a);
        assert.equal(stats[q.d].sum, 12 + (q.r ? -2 : 2));
        assert(stats.filter((_, d) => d !== q.d).every(s => s.sum === 12));
    }
    assert.equal(logic.band(2.49), 0);
    assert.equal(logic.band(2.5), 1);
    assert.equal(logic.band(3.5), 1);
    assert.equal(logic.band(3.51), 2);
    return logic;
}

async function main() {
    const logic = verifyMiniIpipCore();
    console.log('PASS: ядро Mini-IPIP (20 утверждений, прямой/обратный ключ, 5 шкал, границы 2.5/3.5)');

    // Статические правила актуального стандарта
    assert(!/fonts\.googleapis|prefers-reduced-motion|localStorage|id="intro"|id="consent"|[↗↘↙↖]/.test(html));
    assert.equal((html.match(/data:font\/woff2;base64,/g) || []).length, 0);
    assert(html.includes("'GDPSY Lora'") && html.includes("'GDPSY Onest'"));
    assert(html.includes('Обсудить со специалистом') && html.includes('Поделиться ссылкой'));

    // 1. Старт сразу на 1-м вопросе, шкала до касания без .is-touched, автопереход и возврат
    boot();
    assert(!$('conversation').hidden);
    assert($('result').hidden);
    assert($('nav-back').hidden);
    assert(!$('scale').classList.contains('is-touched'));
    await answerScale(2);
    assert(!$('nav-back').hidden);
    assert.equal($('progress-label').textContent, 'Вопрос 2 из 20');
    await click('nav-back');
    assert.equal($('nav-back').querySelector('span').textContent, 'Отмена');
    await click('nav-back');
    assert.equal($('progress-label').textContent, 'Вопрос 2 из 20');

    // 2. Прохождение всех 20 вопросов, переключение 5 черт и открытый состав шкалы
    const values = Array.from({ length: 20 }, (_, i) => i % 5 + 1);
    boot();
    await finish(values);
    const stats = logic.summarize(values);
    assert.equal($('profile-axes').children.length, 5);
    for (let i = 0; i < 5; i++) {
        await $('profile-axes').children[i].click();
        assert.equal($('detail-title').textContent, logic.domains[i].title);
        assert.equal($('detail-copy').textContent, logic.domains[i].text[logic.band(stats[i].mean)]);
        assert.equal($('detail-answers').children.length, 4);
    }

    // 3. Копирование, шаринг (#personality-v1= без ?gdpsy-interactive-demo), пересмотр и сброс
    await click('copy');
    assert(copies[0].includes('Черты личности'));
    await click('share');
    for (let i = 0; i < 20; i++) assert($('share-preview').textContent.includes((i + 1) + '. ' + logic.questions[i].t));
    await click('create-link');
    const link = $('result-link').value;
    assert.deepEqual(decode(link).answers, values);
    assert(!link.includes('gdpsy-interactive-demo'));
    await click('copy-link');
    assert.equal(copies.at(-1), link);

    await click('review');
    assert(!$('review-view').hidden);
    assert.equal($('review-list').children.length, 20);
    await $('review-list').querySelector('button').click();
    await answerScale(5);
    assert(!$('review-view').hidden);
    await click('back-result');
    assert(!$('result').hidden);

    await click('discuss');
    assert($('discuss-dialog').open);
    await click('discuss-ok');
    assert(!$('discuss-dialog').open);

    await click('restart');
    assert($('restart-dialog').open);
    await click('confirm-restart');
    assert(!$('conversation').hidden);
    assert($('nav-back').hidden);
    console.log('PASS: прохождение чатом, автопереход со шкалы, 5 черт, копирование, ссылка, обзор, сброс');

    // 4. Восстановление из ссылки #personality-v1=, защита file:// и невалидных снимков
    boot({ url: link });
    assert(!$('result').hidden);
    assert.equal($('profile-axes').children.length, 5);

    boot({ failCopy: true });
    await finish();
    await click('copy');
    assert($('export-dialog').open);
    assert($('export-text').selected);

    boot({ url: 'file:///tmp/profile.html' });
    await finish();
    await click('share');
    assert($('create-link').disabled);
    await $('create-link').fire('click');
    assert.equal($('result-link').value, '');

    const valid = { version: 1, id: '33', instrument: 'mini-ipip', answers: values };
    const badCases = [
        { ...valid, id: '07' },
        { ...valid, version: 2 },
        { ...valid, instrument: 'other' },
        { ...valid, answers: [] },
        { ...valid, answers: Array(20).fill(0) },
        { ...valid, answers: Array(20).fill(6) },
        { ...valid, answers: Array(20).fill('3') }
    ];
    for (const data of badCases) {
        boot({ url: 'https://client.example/' + PREFIX + encode(data) });
        assert($('result').hidden);
        assert(!$('conversation').hidden);
    }
    boot({ url: 'https://client.example/' + PREFIX + 'a'.repeat(16001) });
    assert($('result').hidden);
    console.log('PASS: снимок ссылки #personality-v1=, file://, ручное копирование и валидация');
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
