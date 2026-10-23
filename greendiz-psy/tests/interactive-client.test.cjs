/* Isolated DOM simulation: exercises production scripts, not browser layout. */
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const base = path.resolve(__dirname, '..');
class Element {
  constructor(tag='div', attrs={}) { this.tag=tag; this.attrs=attrs; this.children=[]; this.events={}; this.style={}; this.dataset={}; this.value=''; this._text=''; this.hidden='hidden' in attrs; this.disabled=false; this.scrollHeight=100; for(const [key,value] of Object.entries(attrs)) if(key.startsWith('data-')) this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=value; }
  get id(){return this.attrs.id;} set id(v){this.attrs.id=v;}
  get className(){return this.attrs.class||'';} set className(v){this.attrs.class=v;}
  get classList(){return {add:c=>{this.className+=' '+c;},toggle:c=>{const found=this.className.split(' ').includes(c);this.className=this.className.split(' ').filter(x=>x!==c).join(' ')+(found?'':' '+c);return !found;}};}
  get firstChild(){return this.children[0];}
  get textContent(){return this._text+this.children.map(x=>x.textContent).join('');}
  set textContent(v){this._text=String(v);this.children=[];}
  append(...items){for(const item of items){item.parentElement=this;this.children.push(item);}}
  replaceChildren(...items){this._text='';this.children=[];this.append(...items);}
  remove(){this.parentElement.children=this.parentElement.children.filter(x=>x!==this);}
  hasAttribute(k){return k in this.attrs;}
  setAttribute(k,v){this.attrs[k]=String(v);} getAttribute(k){return this.attrs[k]??null;}
  addEventListener(type,fn){(this.events[type]??=[]).push(fn);}
  click(){if(!this.disabled)return this.dispatch('click');}
  dispatch(type,event={}){for(const fn of this.events[type]||[])fn(event);}
  focus(){this.focused=true;} scrollIntoView(options){this.scrolled=options;} select(){} close(){this.open=false;} showModal(){this.open=true;}
  matches(s){if(s[0]==='.')return this.className.split(' ').includes(s.slice(1));if(s[0]==='#')return this.id===s.slice(1);if(s[0]==='['){const m=s.match(/^\[([^=\]]+)(?:=['"]?([^'"\]]+)['"]?)?\]$/);return m&&m[1] in this.attrs&&(m[2]===undefined||this.attrs[m[1]]===m[2]);}return this.tag===s;}
  querySelectorAll(s){return this.children.flatMap(c=>[...(c.matches(s)?[c]:[]),...c.querySelectorAll(s)]);}
  querySelector(s){return this.querySelectorAll(s)[0]||null;}
  getElementById(id){return this.querySelector('#'+id);}
}
function parse(html){
  const root=new Element('root'),stack=[root];
  for(const token of html.replace(/<\?php[\s\S]*?\?>/g,'').match(/<[^>]+>|[^<]+/g)||[]){
    if(token.startsWith('</')){stack.pop();continue;}
    if(token.startsWith('<!'))continue;
    if(token.startsWith('<')){
      const tag=token.match(/^<([\w-]+)/)?.[1];if(!tag)continue;
      const attrs={};for(const m of token.matchAll(/([\w-]+)(?:="([^"]*)"|='([^']*)')?/g))attrs[m[1]]=m[2]??m[3]??'';
      const node=new Element(tag,attrs);stack.at(-1).append(node);
      if(!['input','link','br','meta','hr'].includes(tag)&&!token.endsWith('/>'))stack.push(node);
    }else stack.at(-1)._text+=token;
  }
  return root;
}
function compass(){
  const html=fs.readFileSync(path.join(base,'../interactive/kompas-cennostej.html'),'utf8');
  const fixture=parse(html.match(/<body>([\s\S]*?)<\/body>/)[1].replace(/<script>[\s\S]*?<\/script>/g,''));
  fixture.createElement=t=>new Element(t);fixture.createElementNS=(_,t)=>new Element(t);
  const context={document:fixture,window:{},requestAnimationFrame:fn=>fn(),setTimeout:()=>0,clearTimeout(){},navigator:{clipboard:{writeText:async text=>{context.copied=text;}}}};
  vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],context);
  return {root:fixture,context};
}
const {root,context}=compass();const $=id=>root.getElementById(id);const control=(text)=>{const b=$('controls').querySelectorAll('button').find(b=>b.textContent===text);assert.ok(b,'Missing control '+text);b.click();};
$('start').click();
assert.equal($('conversation').hidden,false);
assert.equal($('continue').disabled,true);
// Select a custom value containing markup; production must retain it as plain text.
$('custom-value').value='<img src=x onerror=alert(1)>';
control('Добавить');
assert.equal($('continue').disabled,false);
$('continue').click();control('0');$('continue').click();
for(let i=1;i<5;i++)control('Пропустить сферу');
$('controls').querySelector('.option').click();$('continue').click();
$('custom-step').value='Мой маленький шаг';$('custom-step').dispatch('input');$('continue').click();
assert.equal($('result').hidden,false);
assert.ok($('values-list').textContent.includes('<img src=x onerror=alert(1)>'));
assert.ok($('values-list').textContent.includes('0 / 10'));
assert.equal($('step-title').textContent,'Мой маленький шаг');
$('edit-step').click();assert.equal($('custom-step').value,'Мой маленький шаг');
$('custom-step').value='Другой шаг';$('custom-step').dispatch('input');$('continue').click();assert.equal($('step-title').textContent,'Другой шаг');
$('review').click();assert.equal($('review-view').hidden,false);$('back-result').click();
root.querySelector('.about').click();assert.equal($('about-dialog').open,true);$('about-dialog').querySelector('.dialog-close').click();assert.equal($('about-dialog').open,false);
$('copy').click();assert.ok(context.copied.includes('Другой шаг'));
$('restart').click();$('cancel-restart').click();assert.equal($('step-title').textContent,'Другой шаг');
$('restart').click();$('confirm-restart').click();assert.equal($('intro').hidden,false);$('start').click();assert.equal($('continue').disabled,true);
const fresh=compass().root;fresh.getElementById('start').click();assert.equal(fresh.getElementById('continue').disabled,true);
const skipped=compass().root;skipped.getElementById('start').click();for(let i=0;i<5;i++)skipped.getElementById('controls').querySelectorAll('button').find(b=>b.textContent==='Пропустить сферу').click();skipped.getElementById('controls').querySelectorAll('button').find(b=>b.textContent==='Пока без фокуса').click();assert.equal(skipped.getElementById('result').hidden,false);
// Exercise selection persistence, empty/removal requests and preview on the same host.
function shell(stored='[]',failWrite=false,shadow=false){
  const doc=parse('<form class="gz-interactive-filter"><label data-interactive-selection hidden><input type="checkbox" name="selection"></label><input name="selection_ids"></form><div><button data-interactive-save="12" data-save-icon><svg aria-hidden="true"></svg></button><button data-interactive-save="34"></button></div>');
  doc.createElement=t=>new Element(t);
  let saved=stored;const form=doc.querySelector('form');form.requestSubmit=()=>{form.submissions=(form.submissions||0)+1;};
  const window=new Element();
  if(shadow)window.GdpsyThemeScope=doc;
  vm.runInNewContext(fs.readFileSync(path.join(base,'js/interactive.js'),'utf8'),{document:shadow?{createElement:t=>new Element(t)}:doc,window,localStorage:{getItem:()=>saved,setItem:(_,v)=>{if(failWrite)throw Error('quota');saved=v;}},location:{href:'https://example.org/interactive/'},URL});
  return {doc,form,window,saved:()=>saved};
}
const sh=shell();const saves=sh.doc.querySelectorAll('[data-interactive-save]');assert.ok(saves[0].querySelector('svg'));saves[0].click();assert.equal(saves[0].getAttribute('aria-label'),'Убрать из подборки');assert.ok(saves[0].querySelector('svg'));saves[1].click();assert.equal(sh.saved(),'[12,34]');
const filter=sh.doc.querySelector('[data-interactive-selection]').querySelector('input');filter.checked=true;filter.dispatch('change');assert.equal(sh.doc.querySelector('[name="selection_ids"]').value,'12,34');assert.equal(sh.form.submissions,1);
saves[0].click();assert.equal(saves[0].getAttribute('aria-label'),'В подборку');assert.ok(saves[0].querySelector('svg'));assert.equal(sh.saved(),'[34]');assert.equal(sh.form.submissions,2);
const restored=shell(sh.saved());assert.equal(restored.doc.querySelectorAll('[data-interactive-save]')[1].getAttribute('aria-pressed'),'true');
const isolated=shell('[]',false,true);isolated.doc.querySelector('[data-interactive-save]').click();assert.equal(isolated.saved(),'[12]');
const quota=shell('[]',true);quota.doc.querySelector('[data-interactive-save]').click();assert.equal(quota.saved(),'[]');assert.equal(quota.doc.querySelector('[data-interactive-save]').getAttribute('aria-pressed'),'false');
const broken=shell('{broken');broken.doc.querySelector('[data-interactive-save]').click();assert.equal(broken.saved(),'[12]');
console.log('PASS: compass complete/zero/skips/custom text/edit/review/dialog/copy/reset/reload; selection save/remove/restore/filter/quota/corruption; shadow scope');

let scrollRequest;
const target={getBoundingClientRect:()=>({top:350})};
const directWindow={scrollTo:options=>{scrollRequest=options;}};
vm.runInNewContext(fs.readFileSync(path.join(base,'js/interactive-demo.js'),'utf8'),{window:directWindow,document:{querySelector:()=>({contains:node=>node===target})},scrollY:200});
directWindow.gdpsyInteractiveScroll(target);
assert.equal(scrollRequest.top,450);assert.equal(scrollRequest.behavior,'smooth');
scrollRequest=null;directWindow.gdpsyInteractiveScroll({});assert.equal(scrollRequest,null);
console.log('PASS: direct document scroll with header offset; targets outside the exercise ignored');


