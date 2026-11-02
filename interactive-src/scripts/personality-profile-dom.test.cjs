const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const htmlPath=path.join(__dirname,'../../interactives/personality-profile/index.html');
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
const KEY='greendiz:33:mini-ipip:v1',PREFIX='#personality-v1=';
function boot({url='https://client.example/interactive/personality-profile/?gdpsy-interactive-demo=1',saved=null,failStorage=false,failCopy=false}={}){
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
async function finish(values=Array(20).fill(3)){for(const value of values){assert.equal(options().length,5);await options()[value-1].click()}const next=$('choices').querySelector('button');assert.equal(next.textContent,'Посмотреть результат');await next.click();assert(!$('result').hidden)}
function savedHidden(value){for(const id of ['load-saved','delete-saved-intro','delete-saved'])assert.equal($(id).hidden,value,id)}
function originalLogic(){
 const original=fs.readFileSync(path.join(__dirname,'../../interactives-old/personality-profile.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
 const current=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 const data=s=>s.slice(s.indexOf('const domains='),s.indexOf('const $='));assert.equal(data(current),data(original),'Утверждения, пять шкал, подписи и пояснения сохранены');
 const names=['band','summarize','choose','edit','cancelEdit','format','drawChart','renderDetail','renderReview','resultText'];
 const fn=(s,name)=>s.match(new RegExp('^function '+name+'[^\\n]+','m'))[0];
 for(const name of names)assert.equal(fn(current,name),fn(original,name),'Исходная функция '+name);
 const logic=vm.runInNewContext('(()=>{'+data(current)+fn(current,'band')+';'+fn(current,'summarize')+';return {questions,domains,labels,band,summarize}})()');
 assert.equal(logic.questions.length,20);assert.equal(logic.domains.length,5);
 for(const answer of [1,2,3,4,5]){const stats=logic.summarize(Array(20).fill(answer));for(let i=0;i<5;i++){const qs=logic.questions.filter(q=>q.d===i);assert.equal(qs.length,4);const sum=qs.reduce((s,q)=>s+(q.r?6-answer:answer),0);assert.equal(stats[i].sum,sum);assert.equal(stats[i].mean,sum/4)}}
 for(let i=0;i<20;i++){const a=Array(20).fill(3);a[i]=5;const q=logic.questions[i],stats=logic.summarize(a);assert.equal(stats[q.d].sum,12+(q.r?-2:2));assert(stats.filter((_,d)=>d!==q.d).every(s=>s.sum===12))}
 assert.equal(logic.band(2.49),0);assert.equal(logic.band(2.5),1);assert.equal(logic.band(3.5),1);assert.equal(logic.band(3.51),2);
 return logic;
}
async function main(){
 const logic=originalLogic();console.log('PASS: исходные 20 утверждений, ключ, пять шкал, тексты и функции механики; прямые/обратные пункты и границы пояснений');
 assert(!/fonts\.googleapis|prefers-reduced-motion|[↗↘↙↖]/.test(html));assert.equal((html.match(/data:font\/woff2;base64,/g)||[]).length,0);assert(html.includes("'GDPSY Lora'")&&html.includes("'GDPSY Onest'"));
 boot();savedHidden(true);await click('start');assert.equal(options().length,5);assert.equal($('choices').querySelector('textarea'),null);assert($('back-mobile').hidden);const choices=options();await choices[0].fire('keydown',{key:'End'});assert.equal(doc.activeElement,choices[4]);await choices[0].click();assert(!$('back-mobile').hidden);await click('back-mobile');assert.equal($('back-mobile').textContent,'Отмена');await click('back-mobile');assert.equal($('progress-label').textContent,'Утверждение 2 из 20');
 for(let i=1;i<20;i++)await options()[2].click();await $('choices').querySelector('button').click();assert.equal($('profile-chart').children.length,5);assert($('data-actions').hidden);
 for(const id of ['copy','save-result','share','create-link'])await click(id);assert.equal(writes.length,0);assert.equal(copies.length,0);assert.equal(location.hash,'');await click('restart');await click('confirm-restart');assert(!$('intro').hidden);assert(!$('consent').checked);
 console.log('PASS: прежнее прохождение без полей текста и пропусков, клавиатура, назад/отмена, все 20 ответов, защита без согласия, сброс');
 boot();$('consent').checked=true;await click('start');const values=Array.from({length:20},(_,i)=>i%5+1);await finish(values);const stats=logic.summarize(values);assert.equal(writes.length,0);
 for(let i=0;i<5;i++){await $('profile-chart').children[i].click();assert.equal($('detail-title').textContent,logic.domains[i].title);assert.equal($('detail-copy').textContent,logic.domains[i].text[logic.band(stats[i].mean)]);assert.equal($('detail-answers').children.length,4);assert($('detail-score').textContent.includes(String(stats[i].sum)+' из 20'))}
 await click('save-result');const saved=storage.get(KEY);assert.deepEqual(JSON.parse(saved).answers,values);assert.equal(writes.length,1);await click('copy');assert(copies[0].includes('Профиль на основе Mini-IPIP'));
 await click('share');for(let i=0;i<20;i++)assert($('share-preview').textContent.includes((i+1)+'. '+logic.questions[i].t));await click('create-link');const link=$('result-link').value;assert.deepEqual(decode(link).answers,values);assert(!link.includes('gdpsy-interactive-demo'));assert.equal(location.hash,'');await click('copy-link');assert.equal(copies.at(-1),link);
 await click('review');await $('review-list').querySelector('button').click();await options()[4].click();assert(!$('review-view').hidden);await click('back-result');const changed=[...values];changed[0]=5;const changedStats=logic.summarize(changed);assert($('detail-score').textContent.includes(String(changedStats[4].sum)+' из 20'));await $('profile-chart').children[0].click();assert($('detail-score').textContent.includes(String(changedStats[0].sum)+' из 20'));assert.equal(storage.get(KEY),saved);assert.equal(writes.length,1);
 console.log('PASS: пять интерактивных шкал и расшифровки, состав каждой шкалы, сохранение, копирование, ссылка с 20 явно показанными ответами, редактирование/пересчёт');
 boot({url:link});assert(!$('result').hidden);assert($('data-actions').hidden);assert.equal(writes.length,0);assert.equal($('profile-chart').children.length,5);await click('copy');assert.equal(copies.length,0);await click('review');assert.equal($('review-list').children.length,20);
 boot({saved});savedHidden(false);await click('load-saved');assert(!$('result').hidden);assert($('data-actions').hidden);assert(!$('consent').checked);await click('delete-saved');savedHidden(true);assert.equal(storage.get('other-widget'),'keep');
 boot({saved});await click('delete-saved-intro');savedHidden(true);boot({saved:'{broken'});await click('load-saved');assert(!$('intro').hidden);await click('delete-saved-intro');savedHidden(true);
 console.log('PASS: независимое восстановление снимка, просмотр/удаление без новой галочки, защита чужого хранилища, повреждённое сохранение');
 boot({failCopy:true,failStorage:true});$('consent').checked=true;await click('start');await finish();await click('save-result');assert($('notice').textContent.includes('Сохранить не удалось'));await click('copy');assert($('export-dialog').open);assert($('export-text').selected);await click('share');await click('create-link');await click('copy-link');assert($('result-link').selected);await click('revoke');assert(!$('share-dialog').open);assert(!$('export-dialog').open);assert($('data-actions').hidden);
 boot({url:'file:///tmp/profile.html'});$('consent').checked=true;await click('start');await finish();await click('share');assert($('create-link').disabled);await $('create-link').fire('click');assert.equal($('result-link').value,'');
 const valid=JSON.parse(saved),cases=[{...valid,id:'07'},{...valid,version:2},{...valid,instrument:'other'},{...valid,answers:[]},{...valid,answers:Array(20).fill(0)},{...valid,answers:Array(20).fill(6)},{...valid,answers:Array(20).fill('3')}];
 for(const data of cases){boot({url:'https://client.example/'+PREFIX+encode(data)});assert($('result').hidden);assert(!$('intro').hidden);assert($('notice').textContent);assert.equal(writes.length,0)}
 boot({url:'https://client.example/'+PREFIX+'a'.repeat(16001)});assert($('result').hidden);assert($('notice').textContent);
 console.log('PASS: ошибки хранилища/буфера, ручное копирование, отзыв согласия, file:// и проверка формата/версии/ID/диапазонов/размера снимка');
}
main().catch(error=>{console.error(error);process.exitCode=1});
