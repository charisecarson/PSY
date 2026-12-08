const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const htmlPath = path.join(__dirname, '../../interactives/self-esteem-quiz/index.html');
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
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); }
    getAttribute(k) { return k === 'id' ? this.id : this.attrs[k] ?? null; }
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
            return true;
        });
    }
    querySelectorAll(sel) {
        return this.children.flatMap(c => [...(c.matches(sel) ? [c] : []), ...c.querySelectorAll(sel)]);
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}

let doc, copies, copyBlocked, location;
const PREFIX = '#selfesteem-v1=';

function boot({ url = 'https://client.example/interactive/self-esteem-quiz/?gdpsy-interactive-demo=1', failCopy = false } = {}) {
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
const decode = url => JSON.parse(Buffer.from(new URL(url).hash.slice(PREFIX.length), 'base64url').toString('utf8'));

async function main() {
    assert(!/fonts\.googleapis|prefers-reduced-motion|localStorage|id="intro"|Розенберг|RSES|[↗↘↙↖]/.test(html));
    assert(html.includes("'GDPSY Lora'") && html.includes("'GDPSY Onest'"));
    assert(html.includes('Обсудить со специалистом') && html.includes('Поделиться ссылкой'));

    boot();
    assert(!$('conversation').hidden);
    assert($('nav-back').hidden);
    assert.equal($('chat-choices').children.length, 3);

    // Проходим 6 ситуаций (включая один пропуск)
    await $('chat-choices').children[0].click();
    await $('chat-choices').children[1].click();
    await click('chat-skip');
    await $('chat-choices').children[0].click();
    await $('chat-choices').children[2].click();
    await $('chat-choices').children[1].click();

    // Шаг 7: примеры + свой пример
    assert(!$('examples-view').hidden);
    await $('example-chips').children[0].click();
    $('custom-example').value = 'Свой короткий пример';
    await click('add-example');
    await click('next-to-topic');

    // Шаг 8: выбор темы -> финал
    assert(!$('topic-view').hidden);
    await $('topic-choices').children[0].click();
    assert(!$('result').hidden);
    assert.equal($('res-list').children.length, 6);

    // Копирование и ссылка (#selfesteem-v1=, свой текст только по галочке)
    await click('copy');
    assert(copies[0].includes('Как вы относитесь к себе'));

    await click('share');
    assert(!$('include-custom-row').hidden);
    assert(!$('include-custom').checked);
    await click('create-link');
    const linkNoCustom = $('result-link').value;
    assert(!linkNoCustom.includes('gdpsy-interactive-demo'));
    assert.equal(decode(linkNoCustom).customExample, undefined);

    $('include-custom').checked = true;
    await $('include-custom').fire('change');
    const linkWithCustom = $('result-link').value;
    assert.equal(decode(linkWithCustom).customExample, 'Свой короткий пример');

    // Восстановление из ссылки
    boot({ url: linkWithCustom });
    assert(!$('result').hidden);
    assert($('res-examples').textContent.includes('Свой короткий пример'));

    // Защита file:// и fallback копирования
    boot({ url: 'file:///tmp/self-esteem.html', failCopy: true });
    for (let i = 0; i < 6; i++) await $('chat-choices').children[0].click();
    await click('skip-examples');
    await $('topic-choices').children[0].click();
    await click('copy');
    assert($('export-dialog').open);
    await click('share');
    assert($('create-link').disabled);

    console.log('PASS: self-esteem-quiz — чат 4+8, пропуски, примеры, тема, финал без балла, ссылка #selfesteem-v1= и file://');
}

main().catch(err => { console.error(err); process.exitCode = 1; });
