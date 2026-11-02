const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const htmlPath=path.join(__dirname,'../../interactives/my-vdvoem/index.html');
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
 prepend(...items){for(const n of items.reverse()){if(n.parentNode)n.parentNode.children=n.parentNode.children.filter(x=>x!==n);this.children.unshift(n);n.parentNode=this}}
 closest(sel){let n=this;while(n){if(n.matches(sel))return n;n=n.parentNode}return null}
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

let doc,storage,writes,copies,blocked,copyBlocked,location,windowEvents;
const KEY='greendiz:12:my-vdvoem:v1',PREFIX='#couple-v1=';
function boot({url='https://client.example/interactive/my-vdvoem/?gdpsy-interactive-demo=1',saved=null,failStorage=false,failCopy=false}={}){
 function build(x){const n=new Node(x.tag,x.attrs,x.text||'');for(const c of x.children)n.append(build(c));return n}
 doc=build(raw);doc.getElementById=id=>doc.querySelector('#'+id);doc.createElement=tag=>new Node(tag);
 storage=new Map(saved===null?[]:[[KEY,saved]]);storage.set('other-widget','keep');writes=[];copies=[];blocked=failStorage;copyBlocked=failCopy;location=new URL(url);windowEvents={};
 const context={document:doc,location,URL,TextEncoder,TextDecoder,Uint8Array,console,btoa:s=>Buffer.from(s,'binary').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('binary'),
 window:{scrollTo(){},addEventListener(k,fn){windowEvents[k]=fn},history:{replaceState(_,__,url){location=new URL(url,location)}}},
 navigator:{clipboard:{writeText:async text=>{if(copyBlocked)throw Error('clipboard');copies.push(text)}}},
 localStorage:{getItem:key=>{if(blocked)throw Error('storage');return storage.get(key)??null},setItem:(key,value)=>{if(blocked)throw Error('storage');writes.push([key,value]);storage.set(key,value)},removeItem:key=>{if(blocked)throw Error('storage');storage.delete(key)}},
 requestAnimationFrame:fn=>fn(),setTimeout:()=>1,clearTimeout(){}};
 vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],context);
}
const $=id=>doc.getElementById(id),click=id=>$(id).click();
const encode=data=>Buffer.from(JSON.stringify(data)).toString('base64url');
const decode=url=>JSON.parse(Buffer.from(new URL(url).hash.slice(PREFIX.length),'base64url').toString('utf8'));
const options=()=> $('answers').querySelectorAll('.option');
async function press(text,root=$('center')){const b=root.querySelectorAll('button').find(b=>b.textContent.startsWith(text));assert(b,'Missing button: '+text);await b.click()}
async function safety(){await press('Нет');await press('Нет');assert(!$('conversation').hidden)}
async function begin({pair=false,consent=false}={}){if(pair)await click('mode-pair');$('consent').checked=consent;await click('start');await press(pair?'Я первый':'Начать разговор');await safety()}
async function answerAll(value=3){for(let i=0;i<18;i++){assert.equal(options().length,5);if(value===-1)await $('skip').querySelector('button').click();else await options()[value].click()}assert(!$('center').hidden);assert($('center').textContent.includes('Чему хочется'))}
async function focus(index=0){await $('center').querySelector('.focus-grid').children[index].click()}
async function finishSolo(value=3){await begin({consent:true});await answerAll(value);await focus();assert(!$('result').hidden)}
async function firstPair({save=true}={}){await begin({pair:true,consent:save});await answerAll(4);await focus(2);assert($('result').hidden);assert.equal($('history').textContent,'');assert.equal($('question').textContent,'');assert.equal($('answers').children.length,0);assert.equal($('range-slot').children.length,0)}
async function secondPair({save=true}={}){$('partner-consent').checked=save;await press('Я второй');await safety();assert.equal($('history').textContent,'');assert($('participant-banner-slot').textContent.includes('Второй участник'));await answerAll(2);await focus(5);assert($('result').hidden);assert($('center').textContent.includes('Второй участник'))}
async function reveal(){await press('Да, я готов');assert($('result').hidden);await press('Я первый');assert($('center').textContent.includes('Первый участник'));assert($('result').hidden);await press('Да, я готов');assert(!$('result').hidden)}
function originalLogic(){
 const original=fs.readFileSync(path.join(__dirname,'../../interactives-old/my-vdvoem.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1],current=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 const data=s=>s.slice(s.indexOf('const labels='),s.indexOf('let state'));
 assert.equal(data(current),data(original),'Все вопросы, подписи, направления, шаги, вопросы безопасности сохранены');
 const fn=(s,name)=>s.match(new RegExp('^function '+name+'[^\\n]+','m'))[0];
 for(const name of ['scores','scoreText','hasBoundaryConcern','nextQuestion','finishPerson','focusDefault','stepText'])assert.equal(fn(current,name),fn(original,name),name);
 const logic=vm.runInNewContext('(()=>{'+data(current)+fn(current,'scores')+';'+fn(current,'hasBoundaryConcern')+';return {scores,questions,domains,safetyQuestions,hasBoundaryConcern}})()');
 assert.equal(logic.questions.length,18);assert.equal(logic.domains.length,6);assert.equal(logic.safetyQuestions.length,2);
 for(const value of [0,1,2,3,4,-1,null]){const stats=logic.scores(Array(18).fill(value));assert(stats.every(s=>s.count===(value===-1||value===null?0:3)&&s.value===(value===-1||value===null?null:value)))}
 const a=Array(18).fill(-1);a[0]=4;assert.equal(logic.scores(a)[0].value,null);a[1]=0;assert.equal(logic.scores(a)[0].value,2);assert.equal(logic.scores(a)[0].count,2);
 for(const i of [6,14,17]){const b=Array(18).fill(4);b[i]=1;assert(logic.hasBoundaryConcern(b));b[i]=-1;assert(!logic.hasBoundaryConcern(b))}
 console.log('PASS: исходное содержание и ключевые функции; пропуски, средние и границы безопасности');
}
async function main(){
 originalLogic();assert(!/fonts\.googleapis|prefers-reduced-motion|[↗↘↙↖]/.test(html));
 boot();await begin();assert.equal($('answer-range').style['--range-fill'],'50%');assert.equal($('range-slot').querySelector('button').disabled,true);assert.equal($('previous').disabled,true);await $('range-slot').querySelector('button').click();assert.equal($('question-counter').textContent,'Вопрос 1 из 18');
 await $('answer-range').fire('keydown',{key:'Enter'});assert(!$('range-slot').querySelector('button').disabled);await $('range-slot').querySelector('button').click();assert.equal($('question-counter').textContent,'Вопрос 2 из 18');await click('previous');assert.equal($('answer-range').value,'2');assert.equal($('answer-range').style['--range-fill'],'50%');
 $('answer-range').value='4';await $('answer-range').fire('input');assert.equal($('answer-range').style['--range-fill'],'100%');await $('range-slot').querySelector('button').click();assert($('history').textContent.includes('Почти всегда'));await $('history').querySelector('.user button').click();await options()[0].fire('keydown',{key:'End'});assert.equal(doc.activeElement,options()[4]);await options()[3].click();
 for(let i=1;i<18;i++)await $('skip').querySelector('button').click();await focus(6);assert(!$('result').hidden);assert($('data-actions').hidden);await click('copy');await click('save-result');await click('share');await click('create-link');assert.equal(writes.length,0);assert.equal(copies.length,0);assert.equal($('result-link').value,'');await click('confirm-exit');assert(!$('intro').hidden);assert.equal($('history').textContent,'');assert(!$('consent').checked);
 console.log('PASS: начальный ползунок без ответа, заливка, подтверждение, возврат/редактирование, клавиатура, пропуски, запрет действий без согласия, сброс');
 boot();await finishSolo();assert.equal(writes.length,0);await click('save-result');const soloSaved=storage.get(KEY);assert.equal(JSON.parse(soloSaved).maps.length,1);await click('copy');assert(copies[0].includes('Ваш фокус:'));await click('share');await click('create-link');const soloLink=$('result-link').value;assert.equal(location.hash,'');assert(!soloLink.includes('gdpsy-interactive-demo'));assert.equal(decode(soloLink).mode,'solo');await click('copy-link');assert.equal(copies.at(-1),soloLink);await $('result-step').querySelectorAll('.focus-chip')[4].click();await click('share');await click('create-link');assert.equal(decode($('result-link').value).resultFocus,4);assert.equal(storage.get(KEY),soloSaved);
 boot({url:soloLink});assert(!$('result').hidden);assert($('data-actions').hidden);assert.equal(writes.length,0);assert.equal($('result').querySelectorAll('.map-row').length,6);assert(!$('consent').checked);
 boot({saved:soloSaved});assert(!$('load-saved').hidden);await click('load-saved');assert($('data-actions').hidden);await click('delete-saved');assert($('load-saved').hidden);assert($('delete-saved').hidden);assert.equal(storage.get('other-widget'),'keep');
 console.log('PASS: сохранение только нажатием, текст, ссылка с фокусом, независимый снимок, просмотр/удаление без согласия');
 boot();await firstPair();await secondPair();await reveal();assert(!$('data-actions').hidden);assert.equal(writes.length,0);await click('save-result');const pairSaved=storage.get(KEY),snapshot=JSON.parse(pairSaved);assert.equal(snapshot.maps.length,2);assert.deepEqual(snapshot.maps[0].map(s=>s.value),Array(6).fill(4));assert.deepEqual(snapshot.maps[1].map(s=>s.value),Array(6).fill(2));assert.deepEqual(snapshot.focus,[2,5]);assert(!/answers|safety|permissions|consents/.test(pairSaved));await click('share');assert(!$('share-preview').textContent.includes('Когда вы делитесь переживаниями'));await click('create-link');const pairLink=$('result-link').value;boot({url:pairLink});assert(!$('result').hidden);assert.equal($('result').querySelectorAll('.dot').length,12);assert($('data-actions').hidden);
 boot();await firstPair();await secondPair({save:false});await reveal();assert($('data-actions').hidden);await click('save-result');await click('copy');assert.equal(writes.length,0);assert.equal(copies.length,0);
 boot();await firstPair({save:false});await secondPair();await reveal();assert($('data-actions').hidden);
 boot();await firstPair();await secondPair();await press('Завершить без сравнения');assert($('result').hidden);assert.equal($('history').textContent,'');assert.equal(writes.length,0);
 boot();await firstPair();await secondPair();await press('Да, я готов');await press('Я первый');await press('Завершить без сравнения');assert($('result').hidden);assert.equal(writes.length,0);
 console.log('PASS: порядок пары, скрытие первых ответов, два согласия на раскрытие, независимые согласия на данные, отказы, снимок без личных ответов');
 for(const index of [1,2]){boot();await click('mode-pair');await click('start');await press('Я первый');await $('center').querySelector('.safety-options').children[index].click();assert($('center').textContent.includes('Ваше чувство безопасности'));await press('Продолжить самостоятельно');assert(!$('conversation').hidden);await answerAll(3);await focus();assert($('result').textContent.includes('Сначала — ваше спокойствие'));assert($('result').textContent.includes('Поддержка для вас'));assert(!$('result').textContent.includes('Второй участник'));}
 boot();await firstPair();await press('Я второй');await press('Да');await press('Продолжить самостоятельно');assert.equal($('history').textContent,'');await answerAll(3);await focus();assert(!$('result').textContent.includes('Второй участник'));assert($('data-actions').hidden);
 boot();await begin();for(let i=0;i<18;i++)await options()[i===6?0:3].click();assert($('center').textContent.includes('Ваше чувство безопасности'));await press('Продолжить самостоятельно');await focus();assert($('result').textContent.includes('Поддержка для вас'));
 boot();await begin();await answerAll(-1);await focus(6);assert($('result').textContent.includes('Пока мало данных'));
 console.log('PASS: личные ветки безопасности обоих, сброс первой карты при переходе второго в соло, критические пункты, пустая карта');
 boot({failStorage:true,failCopy:true});await finishSolo();await click('save-result');assert($('notice').textContent.includes('Не удалось сохранить'));await click('copy');assert($('export-dialog').open);await click('share');await click('create-link');await click('copy-link');assert($('result-link').selected);await click('revoke');assert($('data-actions').hidden);assert(!$('share-dialog').open);assert(!$('export-dialog').open);
 boot({saved:'broken'});await click('load-saved');assert(!$('intro').hidden);await click('delete-saved-intro');assert($('load-saved').hidden);
 boot({url:'file:///tmp/my-vdvoem.html'});await finishSolo();await click('share');assert($('create-link').disabled);await $('create-link').fire('click');assert.equal($('result-link').value,'');
 const good=JSON.parse(soloSaved),invalid=[{...good,id:'33'},{...good,version:2},{...good,mode:'other'},{...good,maps:[]},{...good,focus:[6]},{...good,resultFocus:-1},{...good,caution:'yes'},{...good,maps:[Array(6).fill({count:1,value:4})]},{...good,maps:[Array(6).fill({count:2,value:4.1})]},{...good,maps:[Array(6).fill({count:3,value:2.2})]}];
 for(const data of invalid){boot({url:'https://client.example/'+PREFIX+encode(data)});assert($('result').hidden);assert($('notice').textContent);assert.equal(writes.length,0)}
 boot({url:'https://client.example/'+PREFIX+'a'.repeat(16001)});assert($('result').hidden);boot({url:'https://client.example/#bad=xx'});assert($('result').hidden);
 boot();await begin();await options()[4].click();windowEvents.pagehide();assert.equal($('history').textContent,'');windowEvents.pageshow({persisted:true});assert(!$('intro').hidden);
 console.log('PASS: ошибки хранилища/копирования, отзыв, file://, повреждённые данные и валидация версии/ID/типов/диапазонов/размера, очистка при уходе');
}
main().catch(e=>{console.error(e);process.exitCode=1});


