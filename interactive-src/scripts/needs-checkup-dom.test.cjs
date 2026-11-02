const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const htmlPath=path.join(__dirname,'../../interactives/needs-checkup/index.html');
const html=fs.readFileSync(htmlPath,'utf8');
const raw=JSON.parse(execFileSync('python3',['-c', String.raw`
import json,sys
from html.parser import HTMLParser
class Parser(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.root={'tag':'document','attrs':{},'children':[]};self.stack=[self.root]
 def handle_starttag(self,tag,attrs):
  n={'tag':tag,'attrs':dict((k,v or '') for k,v in attrs),'children':[]};self.stack[-1]['children'].append(n)
  if tag not in {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}:self.stack.append(n)
 def handle_endtag(self,tag):
  for i in range(len(self.stack)-1,0,-1):
   if self.stack[i]['tag']==tag:self.stack=self.stack[:i];break
 def handle_data(self,data):
  self.stack[-1]['children'].append({'tag':'#text','attrs':{},'text':data,'children':[]})
p=Parser();p.feed(open(sys.argv[1],encoding='utf-8').read());print(json.dumps(p.root))
`,htmlPath],{encoding:'utf8',maxBuffer:4*1024*1024}));
class Node {
 constructor(tag,attrs={},text=''){this.tagName=tag.toUpperCase();this.attrs={...attrs};this._text=text;this.children=[];this.events={};this.style={setProperty(k,v){this[k]=v}};this.hidden='hidden'in attrs;this.disabled='disabled'in attrs;this.checked='checked'in attrs;this.value='';this.className=attrs.class||'';this.id=attrs.id||'';this.classList={add:x=>this.className+=' '+x,toggle:(x,force)=>{const a=this.className.split(/\s+/),yes=force??!a.includes(x);this.className=a.filter(c=>c!==x).join(' ');if(yes)this.className+=' '+x;return yes}};}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('')}
 set textContent(v){this._text=String(v);this.children=[]}
 get lastElementChild(){return this.children.filter(n=>n.tagName!=='#TEXT').at(-1)}
 scrollTo({top}){this.scrollTop=top}
 get firstChild(){return this.children[0]}
 append(...items){for(let n of items){if(typeof n==='string')n=new Node('#text',{},n);if(n.parentNode)n.parentNode.children=n.parentNode.children.filter(x=>x!==n);this.children.push(n);n.parentNode=this}}
 replaceChildren(...items){this.children=[];this._text='';this.append(...items)}
 setAttribute(k,v){this.attrs[k]=String(v);if(k==='id')this.id=String(v)}
 getAttribute(k){return k==='id'?this.id:this.attrs[k]??null}
 removeAttribute(k){delete this.attrs[k]}
 addEventListener(k,fn){(this.events[k]??=[]).push(fn)}
 async fire(k,e={}){for(let fn of this.events[k]||[])await fn({target:this,preventDefault(){},...e})}
 async click(){if(!this.disabled)await this.fire('click')}
 focus(){doc.activeElement=this}
 select(){this.selected=true}
 showModal(){this.attrs.open='';this.open=true}
 close(){delete this.attrs.open;this.open=false}
 getBoundingClientRect(){return {width:280,left:0,right:280,top:0,bottom:100}}
 matches(selector){return selector.split(',').some(sel=>{sel=sel.trim();if(sel.includes(' ')){const bits=sel.split(/\s+/),last=bits.pop();if(!this.matches(last))return false;let parent=this.parentNode;while(parent){if(parent.matches(bits.join(' ')))return true;parent=parent.parentNode}return false}const tag=sel.match(/^[a-z][a-z0-9-]*/);if(tag&&this.tagName.toLowerCase()!==tag[0])return false;for(let x of sel.matchAll(/\.([\w-]+)/g))if(!this.className.split(/\s+/).includes(x[1]))return false;for(let x of sel.matchAll(/#([\w-]+)/g))if(this.id!==x[1])return false;for(let x of sel.matchAll(/\[([\w-]+)(?:=['"]?([^\]'"=]+)['"]?)?\]/g))if(x[2]?this.getAttribute(x[1])!==x[2]:this.getAttribute(x[1])===null)return false;return true})}
 querySelectorAll(sel){return this.children.flatMap(c=>[...(c.matches(sel)?[c]:[]),...c.querySelectorAll(sel)])}
 querySelector(sel){return this.querySelectorAll(sel)[0]||null}
}


let doc,storage,writes,copies,blocked,copyBlocked,location;
const KEY='greendiz:existing-needs:v1',PREFIX='#needs-v1=';
function boot({url='https://client.example/interactive/needs-checkup/?gdpsy-interactive-demo=1',saved=null,failStorage=false,failCopy=false}={}){
 function build(x){const n=new Node(x.tag,x.attrs,x.text||'');for(const c of x.children)n.append(build(c));return n}
 doc=build(raw);doc.getElementById=id=>doc.querySelector('#'+id);doc.createElement=tag=>new Node(tag);
 storage=new Map(saved===null?[]:[[KEY,saved]]);storage.set('other-widget','keep');writes=[];copies=[];blocked=failStorage;copyBlocked=failCopy;location=new URL(url);
 const context={document:doc,location,URL,TextEncoder,TextDecoder,Uint8Array,console,btoa:s=>Buffer.from(s,'binary').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('binary'),
 window:{scrollTo(){},history:{replaceState(_,__,url){location=new URL(url,location)}}},
 navigator:{clipboard:{writeText:async text=>{if(copyBlocked)throw Error('clipboard');copies.push(text)}}},
 localStorage:{getItem:key=>{if(blocked)throw Error('storage');return storage.get(key)??null},setItem:(key,value)=>{if(blocked)throw Error('storage');writes.push([key,value]);storage.set(key,value)},removeItem:key=>{if(blocked)throw Error('storage');storage.delete(key)}},
 requestAnimationFrame:fn=>fn(),setTimeout:()=>1,clearTimeout(){}};
 vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],context);
}
const $=id=>doc.getElementById(id),click=id=>$(id).click();
const options=()=> $('choices').querySelectorAll('.option');
const encode=data=>Buffer.from(JSON.stringify(data)).toString('base64url');
const decode=url=>JSON.parse(Buffer.from(new URL(url).hash.slice(PREFIX.length),'base64url').toString('utf8'));
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
async function finish(values=Array(12).fill(2)){
 for(const value of values){assert.equal(options().length,5);if(value==='skip')await click('skip');else await options()[value].click()}
 assert($('skip').hidden);await $('choices').querySelector('button').click();assert(!$('result').hidden);
}
function savedHidden(value){for(const id of ['load-saved','delete-saved-intro','delete-saved'])assert.equal($(id).hidden,value,id)}
function originalLogic(){
 const original=fs.readFileSync(path.join(__dirname,'../../interactives-old/needs-checkup.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
 const data=s=>s.slice(s.indexOf('const domains ='),s.indexOf('const SKIP'));
 assert.equal(data(script),data(original),'Все вопросы, направления, шаги, подписи и тексты сохранены');
 const fn=(s,name)=>{const start=s.indexOf('function '+name+'('),end=s.indexOf('\nfunction ',start+1);return s.slice(start,end)};
 for(const name of ['meanLabel','answerLabel','summarize','drawChart','renderReview','resultText'])assert.equal(fn(script,name),fn(original,name),'Исходная функция '+name);
 assert.equal(fn(script,'renderDetail').replace("node('button','option',","node('button','step',"),fn(original,'renderDetail'));
 const logic=vm.runInNewContext('(()=>{'+data(script)+"const SKIP='skip';"+fn(script,'summarize')+';return {domains,questions,labels,summarize}})()');
 assert.equal(logic.domains.length,6);assert.equal(logic.questions.length,12);
 for(let d=0;d<6;d++)for(const a of [0,1,2,3,4,'skip'])for(const b of [0,1,2,3,4,'skip']){
  const values=Array(12).fill('skip');values[d]=a;values[d+6]=b;
  const stats=logic.summarize(values),valid=[a,b].filter(v=>v!=='skip');
  assert.equal(stats[d].count,valid.length);assert.equal(stats[d].mean,valid.length?valid.reduce((s,v)=>s+v,0)/valid.length:null);
  assert(stats.filter((_,i)=>i!==d).every(s=>s.count===0&&s.mean===null));
 }
 for(const values of [[],Array(12).fill(null),Array(12).fill(5),Array(12).fill('2')])assert.throws(()=>logic.summarize(values));
 return logic;
}
async function main(){
 new vm.Script(script);const logic=originalLogic();
 assert(!/fonts\.googleapis|prefers-reduced-motion|[↗↘↙↖]/.test(html));assert.equal((html.match(/data:font\/woff2;base64,/g)||[]).length,0);assert(html.includes("'GDPSY Lora'")&&html.includes("'GDPSY Onest'"));
 console.log('PASS: синтаксис, исходные вопросы/тексты/шаги и расчёт; 216 комбинаций ответов и пропусков по шести направлениям');
 boot();savedHidden(true);assert(!$('consent').checked);await click('consent-info');assert(!$('consent-details').hidden);await click('consent-decline');assert(!$('consent').checked);await click('start');
 const input=$('needs-answer-range'),submit=$('choices').querySelector('.needs-range .primary');
 assert.equal(input.value,'2');assert.equal(input.style['--range-fill'],'50%');assert(submit.disabled);assert.equal($('needs-range-value').textContent,'Выберите ответ');assert.equal($('choices').querySelector('.needs-range-ticks').children.length,5);
 await submit.click();assert.equal($('progress-label').textContent,'Вопрос 1 из 12');await input.fire('keydown',{key:'Enter'});assert(!submit.disabled);await submit.click();assert.equal($('progress-label').textContent,'Вопрос 2 из 12');
 assert($('choices').querySelector('.needs-range .primary').disabled);await click('back-mobile');assert.equal($('back-mobile').textContent,'Отмена');assert.equal($('needs-answer-range').style['--range-fill'],'50%');await click('back-mobile');assert.equal($('progress-label').textContent,'Вопрос 2 из 12');
 const opts=options();await opts[0].fire('keydown',{key:'End'});assert.equal(doc.activeElement,opts[4]);await click('skip');await click('back-mobile');assert($('choices').querySelector('.needs-range .primary').disabled);await click('back-mobile');
 for(let i=2;i<12;i++)await click('skip');await $('choices').querySelector('button').click();assert.equal($('needs-chart').children.length,6);assert($('data-actions').hidden);
 for(const id of ['copy','save-result','share','create-link','copy-link'])await click(id);assert.equal(writes.length,0);assert.equal(copies.length,0);assert.equal(location.hash,'');
 await click('discuss');assert($('discuss-dialog').open);await $('discuss-dialog').querySelector('.dialog-close').click();assert(!$('discuss-dialog').open);
 await click('restart');await click('cancel-restart');assert(!$('result').hidden);await click('restart');await click('confirm-restart');assert(!$('intro').hidden);assert(!$('consent').checked);
 console.log('PASS: начальное положение не ответ, синее заполнение, деления, клавиатура, назад/отмена, пропуск, защита без согласия, сброс');
 const values=[0,4,'skip',1,3,'skip',4,'skip','skip',1,4,'skip'];
 boot();$('consent').checked=true;await click('start');await finish(values);assert.equal(writes.length,0);assert($('detail').hidden);
 const rows=$('needs-chart').children;assert(rows[0].textContent.includes('Ответы заметно различаются'));assert(rows[1].textContent.includes('По одному ответу'));assert.equal(rows[2].querySelector('.need-dot'),null);assert.equal(rows[0].querySelector('.need-dot').style.left,'50%');assert.equal(rows[1].querySelector('.need-dot').style.left,'100%');
 for(let i=0;i<6;i++){
  await $('priorities').children[i].click();assert.equal($('detail-title').textContent,logic.domains[i].title);assert.equal($('steps').children.length,3);assert.equal($('reflection-question').textContent,logic.domains[i].reflection);
  if(i===1)assert($('detail-copy').textContent.includes('В единственном содержательном ответе'));
  if(i===2)assert($('detail-copy').textContent.includes('недостаточно информации'));
  if(i===3)assert($('detail-copy').textContent.includes('«Редко» или «Почти никогда»'));
  await $('steps').children[0].click();assert.equal($('my-step-copy').textContent,logic.domains[i].steps[0]);await $('steps').children[0].click();assert($('my-step').hidden);
 }
 await $('priorities').children[4].click();await $('steps').children[1].click();await click('save-result');const saved=storage.get(KEY);assert.equal(writes.length,1);assert.equal(JSON.parse(saved).focusDomain,4);assert.equal(JSON.parse(saved).chosenStep,1);
 await click('copy');assert(copies[0].includes(logic.domains[4].steps[1]));await click('share');for(let i=0;i<12;i++)assert($('share-preview').textContent.includes(logic.questions[i].t));await click('create-link');const link=$('result-link').value;
 assert.deepEqual(decode(link),JSON.parse(saved));assert(!link.includes('gdpsy-interactive-demo'));assert.equal(location.hash,'');await click('copy-link');assert.equal(copies.at(-1),link);
 await click('review');await $('review-list').querySelector('button').click();await options()[4].click();assert(!$('review-view').hidden);await click('back-result');assert.equal($('needs-chart').children[0].querySelector('.need-dot').style.left,'100%');assert.equal(storage.get(KEY),saved);assert.equal(writes.length,1);
 await click('no-priority');assert($('detail').hidden);assert($('my-step').hidden);assert(!$('browse-note').hidden);
 console.log('PASS: расхождение/один/ноль ответов, шесть направлений, фокус/шаг/отмена выбора, редактирование и пересчёт, отдельные сохранение/копирование/ссылка');
 boot({url:link});assert(!$('result').hidden);assert($('data-actions').hidden);assert(!$('consent').checked);assert.equal($('detail-title').textContent,logic.domains[4].title);assert.equal($('my-step-copy').textContent,logic.domains[4].steps[1]);assert.equal(writes.length,0);await click('copy');assert.equal(copies.length,0);
 await click('restart');await click('confirm-restart');assert.equal(location.hash,'');
 boot({saved});savedHidden(false);await click('load-saved');assert(!$('result').hidden);assert($('data-actions').hidden);await click('delete-saved');savedHidden(true);assert.equal(storage.get('other-widget'),'keep');
 boot({saved});await click('delete-saved-intro');savedHidden(true);boot({saved:'{broken'});await click('load-saved');assert(!$('intro').hidden);await click('delete-saved-intro');savedHidden(true);
 boot();await click('start');await finish(Array(12).fill('skip'));assert.equal($('needs-chart').querySelectorAll('.need-dot').length,0);await $('priorities').children[0].click();assert($('detail-copy').textContent.includes('недостаточно информации'));
 console.log('PASS: снимок на чистом устройстве, фокус/шаг восстановлены, просмотр/удаление без согласия, чужой ключ сохранён, все пропуски');
 boot({failCopy:true,failStorage:true});$('consent').checked=true;await click('start');await finish();await click('save-result');assert($('notice').textContent.includes('Сохранить не удалось'));await click('copy');assert($('export-dialog').open);assert($('export-text').selected);await click('share');await click('create-link');await click('copy-link');assert($('result-link').selected);await click('revoke');assert(!$('share-dialog').open);assert(!$('export-dialog').open);assert($('data-actions').hidden);
 boot({url:'file:///tmp/needs.html'});$('consent').checked=true;await click('start');await finish();await click('share');assert($('create-link').disabled);await $('create-link').fire('click');assert.equal($('result-link').value,'');
 const valid=JSON.parse(saved),cases=[{...valid,id:'33'},{...valid,version:2},{...valid,answers:[]},...[-1,5,null,'2','<img src=x onerror=alert(1)>'].map(v=>({...valid,answers:Array(12).fill(v)})),{...valid,focusDomain:6},{...valid,chosenStep:3},{...valid,focusDomain:null,chosenStep:1},{...valid,focusDomain:'0'},{...valid,chosenStep:undefined}];
 for(const data of cases){boot({url:'https://client.example/'+PREFIX+encode(data)});assert($('result').hidden);assert(!$('intro').hidden);assert($('notice').textContent);assert.equal(writes.length,0)}
 for(const hash of [PREFIX+'a'.repeat(16001),PREFIX+'!bad','#other='+encode(valid)]){boot({url:'https://client.example/'+hash});assert($('result').hidden);assert($('notice').textContent)}
 console.log('PASS: ошибки хранилища/буфера, ручное копирование, отзыв согласия, file://, валидация версии/ID/ответов/фокуса/шага/размера');
}
main().catch(error=>{console.error(error);process.exitCode=1});
