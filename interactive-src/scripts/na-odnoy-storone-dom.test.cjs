const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const htmlPath=path.join(__dirname,'../../interactives/na-odnoy-storone/index.html');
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
 constructor(tag,attrs={},text=''){this.tagName=tag.toUpperCase();this.attrs={...attrs};this._text=text;this.children=[];this.events={};this.dataset={};this.style={setProperty(k,v){this[k]=v}};this.hidden='hidden'in attrs;this.disabled='disabled'in attrs;this.checked='checked'in attrs;this.value='';this.className=attrs.class||'';this.id=attrs.id||'';this.classList={add:x=>this.className+=' '+x,toggle:(x,force)=>{const a=this.className.split(/\s+/),yes=force??!a.includes(x);this.className=a.filter(c=>c!==x).join(' ');if(yes)this.className+=' '+x;return yes}};}
 contains(node){return node===this||this.children.some(child=>child.contains(node))}
 remove(){this.parentNode.children=this.parentNode.children.filter(n=>n!==this)}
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


let doc,storage,writes,copies,blocked,copyBlocked,location,app,downloads;
const KEY='greendiz:existing-parenting:v1',PREFIX='#parenting-v1=';
function boot({url='https://client.example/interactive/na-odnoy-storone/?gdpsy-interactive-demo=1',saved=null,failStorage=false,failCopy=false,original=false}={}){
 function build(x){const n=new Node(x.tag,x.attrs,x.text||'');for(const c of x.children)n.append(build(c));return n}
 doc=build(raw);const ids=new Map();(function index(n){if(n.id)ids.set(n.id,n);n.children.forEach(index)})(doc);doc.getElementById=id=>ids.get(id)||null;doc.createElement=tag=>new Node(tag);doc.createTextNode=text=>new Node('#text',{},text);doc.body=doc.querySelector('body');
 downloads=[];storage=new Map(saved===null?[]:[[KEY,saved]]);storage.set('other-widget','keep');writes=[];copies=[];blocked=failStorage;copyBlocked=failCopy;location=new URL(url);
 const context={document:doc,location,URL:class extends URL {static createObjectURL(blob){downloads.push(blob);return 'blob:test'} static revokeObjectURL(){}},Blob,TextEncoder,TextDecoder,Uint8Array,console,btoa:s=>Buffer.from(s,'binary').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('binary'),
 window:{isSecureContext:true,scrollTo(){},history:{replaceState(_,__,url){location=new URL(url,location)}}},
 navigator:{clipboard:{writeText:async text=>{if(copyBlocked)throw Error('clipboard');copies.push(text)}}},
 localStorage:{getItem:key=>{if(blocked)throw Error('storage');return storage.get(key)??null},setItem:(key,value)=>{if(blocked)throw Error('storage');writes.push([key,value]);storage.set(key,value)},removeItem:key=>{if(blocked)throw Error('storage');storage.delete(key)}},
 requestAnimationFrame:fn=>fn(),setTimeout:()=>1,clearTimeout(){}};
 const source=(original?fs.readFileSync(path.join(__dirname,'../../interactives-old/na-odnoy-storone.html'),'utf8'):html).match(/<script>([\s\S]*?)<\/script>/)[1];
 const expose=`globalThis.app={domainStats,statusText,lowestQuestion,getFocusItem,resourceAdvice,renderResult,exportText,setState(a,r,f=0,m=false,ag=0){answers=[...a];resource=r;focus=f;manualFocus=m;age=ageDraft=ag;completed=true},state(){return {age,ageDraft,answers:[...answers],resource,stage,focus,manualFocus,completed}}};`;
 vm.runInNewContext(source.replace('})();',expose+'})();'),context);app=context.app;
}
const $=id=>doc.getElementById(id),click=id=>$(id).click();
const choices=()=> $('answers').querySelectorAll('.option');
const encode=data=>Buffer.from(JSON.stringify(data)).toString('base64url');
const plain=value=>JSON.parse(JSON.stringify(value));
async function start(consent=false,age=0){$('consent').checked=consent;await click('start');assert($('begin').disabled);await $('age-options').children[age].click();await click('begin');assert(!$('conversation').hidden);assert.equal(app.state().answers.filter(v=>v!==undefined).length,0)}
async function finish(values=Array(15).fill(2),resource=1){for(const v of values){if(v===null)await $('extras').children.at(-1).click();else if(v==='na')await $('extras').children[0].click();else await choices()[v].click()}assert.equal(choices().length,3);if(resource===null)await $('extras').children[0].click();else await choices()[resource].click();assert(!$('result').hidden)}
function savedHidden(value){for(const id of ['load-saved','delete-saved-intro','delete-saved'])assert.equal($(id).hidden,value,id)}
function output(){return plain({stats:plain(app.domainStats()),focus:app.state().focus,labels:app.domainStats().map(app.statusText),strength:$('strengths').textContent,note:$('insight-note').textContent,focusIntro:$('focus-intro').textContent,evidence:$('focus-evidence').textContent,step:[$('step-title').textContent,$('step-body').textContent,$('step-phrase').textContent,$('resource-note').textContent],text:app.exportText()})}
function preservation(){
 const original=fs.readFileSync(path.join(__dirname,'../../interactives-old/na-odnoy-storone.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
 const current=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 const data=s=>s.slice(s.indexOf('const AGES'),s.indexOf('const $'));
 assert.equal(data(current),data(original),'All ages, 45 question variants, tips, descriptions and sources preserved');
 const values=[0,1,2,3,4,null,'na'];const cases=[];
 // Every combination in a domain checks thresholds, missing data and ties.
 for(let age=0;age<3;age++)for(let domain=0;domain<5;domain++)for(const a of values)for(const b of values)for(const c of values){const answers=Array(15).fill(null);answers.splice(domain*3,3,a,b,c);cases.push({age,answers,resource:(age+domain)%3})}
 for(let age=0;age<3;age++)for(const resource of [0,1,2,null])for(const manual of [false,true])cases.push({age,answers:Array.from({length:15},(_,i)=>i%5),resource,manual});
 boot({original:true});const expected=cases.map(c=>{app.setState(c.answers,c.resource,4,!!c.manual,c.age);app.renderResult();return output()});
 boot();cases.forEach((c,i)=>{app.setState(c.answers,c.resource,4,!!c.manual,c.age);app.renderResult();assert.deepEqual(output(),expected[i],'Original result preserved: '+JSON.stringify(c))});
 console.log('PASS: original content and '+cases.length+' result scenarios');
}
(async()=>{
 if(process.argv.includes('--focus-ui')){
  boot();await start(true,1);assert.equal($('setup').querySelector('h2').textContent,'Какой возраст ребёнка?');
  assert($('age-options').children.every(b=>b.className.includes('option-surface')));
  app.setState(Array(15).fill(2),1);app.renderResult();
  const details=$('result').querySelector('.parenting-result-details');
  assert(details.contains($('strengths'))&&details.contains($('focus-picker'))&&details.contains($('step-title')));
  assert($('focus-picker').parentNode.contains($('step-title')));
  assert(!/\.(?:scrollTo|scrollIntoView|scrollBy)\(/.test(html));
  assert(!/\.focus\(\)/.test(html));
  const firstStep=$('step-body').textContent;
  assert.equal($('focus-select').tagName,'BUTTON');assert.equal($('focus-value').textContent,'Контакт и внимание');
  assert($('focus-options').hidden);assert.equal($('focus-select').getAttribute('aria-expanded'),'false');
  await click('focus-select');assert(!$('focus-options').hidden);assert.equal($('focus-options').children.length,5);
  assert.equal($('focus-options').children[0].getAttribute('aria-pressed'),'true');
  await $('focus-options').children[3].click();assert.equal(app.state().focus,3);assert(app.state().manualFocus);
  assert.equal($('focus-value').textContent,'Самостоятельность');assert($('focus-options').hidden);assert.equal(doc.activeElement,$('focus-select'));
  assert.equal($('focus-options').children[3].getAttribute('aria-pressed'),'true');assert($('focus-intro').textContent.includes('сами'));
  assert.notEqual($('step-body').textContent,firstStep);
  await click('save-result');assert.equal(JSON.parse(storage.get(KEY)).focus,3);
  await click('focus-select');await $('focus-picker').fire('keydown',{key:'Escape'});assert($('focus-options').hidden);assert.equal(doc.activeElement,$('focus-select'));
  await click('focus-select');await $('focus-picker').fire('focusout',{relatedTarget:$('focus-options').children[2]});assert(!$('focus-options').hidden);
  await $('focus-picker').fire('focusout',{relatedTarget:$('review-button')});assert($('focus-options').hidden);
  await click('focus-select');await doc.fire('pointerdown',{target:$('focus-value')});assert(!$('focus-options').hidden);
  await doc.fire('pointerdown',{target:$('result-meta')});assert($('focus-options').hidden);
  await click('focus-select');await click('review-button');assert($('focus-options').hidden);await click('review-return');assert.equal($('focus-value').textContent,'Самостоятельность');
  assert.equal($('result').querySelector('.result-heading h2').querySelector('br'),null);
  console.log('PASS: age wording/surface variant, focus picker selection and saved focus, Escape, focus/outside closing, return focus, result heading without forced break');return;
 }
 preservation();
 boot();assert(!$('consent').checked);savedHidden(true);await click('consent-info');assert(!$('consent-details').hidden);await click('consent-decline');assert($('consent-details').hidden);
 await start(false);await finish();assert($('data-actions').hidden);assert.equal(writes.length,0);
 await click('copy');await click('download');await click('save-result');await click('share');await click('create-link');assert.equal(copies.length,0);assert.equal(downloads.length,0);assert.equal(writes.length,0);assert(!$('share-dialog').open);
 await click('restart');await click('cancel-restart');assert(!$('result').hidden);await click('restart');await click('confirm-restart');assert(!$('intro').hidden);assert(!$('consent').checked);assert.equal(app.state().age,null);
 // Consent never writes automatically; export remains unavailable before completion.
 boot();await start(true,2);assert.equal(writes.length,0);await click('save-result');await click('copy');assert.equal(writes.length,0);assert.equal(copies.length,0);
 await choices()[4].click();await choices()[3].click();await click('back');assert.equal(app.state().stage,1);await choices()[0].click();assert.equal(app.state().answers[1],0);assert.equal(app.state().stage,2);
 for(let i=2;i<15;i++)await (i===4?$('extras').children[0]:i===5?$('extras').children.at(-1):choices()[2]).click();await $('extras').children[0].click();assert(!$('result').hidden);assert.equal(writes.length,0);assert.equal(app.state().resource,null);
 await click('save-result');assert.equal(writes.length,1);savedHidden(false);const saved=storage.get(KEY),snapshot=JSON.parse(saved);assert.equal(snapshot.age,2);assert.equal(snapshot.answers[4],'na');assert.equal(snapshot.answers[5],null);
 await click('copy');assert.equal(copies.length,1);assert(copies[0].includes('12–17 лет'));await click('download');assert.equal(downloads.length,1);
 await click('share');assert($('share-dialog').open);assert($('share-preview').textContent.includes('Мои силы: Пропущено'));assert.equal($('result-link').value,'');await click('create-link');const link=$('result-link').value;assert(link.includes(PREFIX));assert(!link.includes('gdpsy-interactive-demo'));assert.equal(new URL(link).hash.slice(PREFIX.length),encode(snapshot));await click('copy-link');assert.equal(copies.at(-1),link);
 await click('review-button');const first=$('review-list').querySelector('.review-row').querySelector('button');await first.click();await click('back');assert(!$('review').hidden);await first.click();await choices()[0].click();await click('review-return');assert.equal(app.state().answers[0],0);assert.equal($('result-link').value,'');assert.equal(storage.get(KEY),saved,'Edits do not overwrite saved snapshot');
 await click('focus-select');await $('focus-options').children[3].click();assert.equal(app.state().focus,3);assert(app.state().manualFocus);await click('save-result');const latest=storage.get(KEY);
 // Remote recipient: same concrete result, no consent and no automatic storage.
 const expected=output();await click('share');await click('create-link');const updatedLink=$('result-link').value;
 boot({url:updatedLink});assert(!$('result').hidden);assert.deepEqual(output(),expected);assert($('data-actions').hidden);assert.equal(writes.length,0);savedHidden(true);await click('copy');assert.equal(copies.length,0);
 boot({saved:latest});savedHidden(false);await click('load-saved');assert(!$('result').hidden);assert.deepEqual(output(),expected);assert($('data-actions').hidden);await click('delete-saved');savedHidden(true);assert.equal(storage.get('other-widget'),'keep');
 boot({saved:'{bad json'});await click('load-saved');assert(!$('intro').hidden);assert($('notice').textContent.includes('повреждено'));savedHidden(false);await click('delete-saved-intro');savedHidden(true);
 boot({failStorage:true});assert($('notice').textContent.includes('Хранилище'));await start(true);await finish();await click('save-result');assert($('notice').textContent.includes('не удалось'));await click('delete-saved');assert($('notice').textContent.includes('Не удалось удалить'));
 boot({failCopy:true});await start(true);await finish();await click('copy');assert($('export-dialog').open);assert($('export-text').value.includes('НА ОДНОЙ СТОРОНЕ'));await click('select-export');assert($('export-text').selected);
 await click('share');await click('create-link');await click('copy-link');assert($('result-link').selected);await click('revoke');assert($('data-actions').hidden);assert(!$('export-dialog').open);assert(!$('share-dialog').open);assert.equal($('result-link').value,'');await click('copy');assert.equal(copies.length,0);
 boot({url:'file:///tmp/na-odnoy-storone.html'});await start(true);await finish(Array(15).fill(null),null);assert($('result-intro').textContent.includes('ни одной'));await click('share');assert($('create-link').disabled);await click('create-link');assert.equal($('result-link').value,'');
 const good={version:1,id:'existing-parenting',age:1,answers:Array(15).fill(2),resource:1,focus:0,manualFocus:false};
 const invalid=[{...good,version:2},{...good,id:'existing-needs'},{...good,age:'1'},{...good,age:3},{...good,answers:[1]},{...good,answers:Array(15).fill(5)},{...good,answers:Array(15).fill('<script>')},{...good,answers:Array(15).fill(true)},{...good,resource:3},{...good,resource:'1'},{...good,focus:null},{...good,focus:5},{...good,manualFocus:1}];
 for(const bad of invalid){boot({url:'https://client.example/#parenting-v1='+encode(bad)});assert(!$('intro').hidden);assert($('notice').textContent.includes('повреждена'));assert.equal(writes.length,0)}
 for(const fragment of ['#parenting-v1='+('a'.repeat(16001)),'#parenting-v1=%%%','#parenting-v2=abc','#parenting-v1=_w']){boot({url:'https://client.example/'+fragment});assert(!$('intro').hidden);assert($('notice').textContent.includes('повреждена'))}
 // Complete reset removes an incoming snapshot fragment and starts with fresh consent.
 boot({url:updatedLink,saved:latest});await click('restart');await click('confirm-restart');assert.equal(location.hash,'');assert(!$('intro').hidden);assert(!$('consent').checked);assert.equal(storage.get(KEY),latest);
 // Age change with answers requires confirmation; cancelling preserves the attempt.
 boot();await start(true,0);await choices()[1].click();await click('back');await click('back');await $('age-options').children[1].click();await click('begin');assert($('restart-dialog').open);await click('cancel-restart');assert.equal(app.state().age,0);await click('begin');await click('confirm-restart');assert.equal(app.state().age,1);assert.equal(app.state().answers.filter(v=>v!==undefined).length,0);
 // Native buttons remain the keyboard controls; no custom key interception.
 assert(!html.includes('prefers-reduced-motion'));assert(!html.includes('fonts.googleapis'));assert(!html.includes('↗'));assert(!html.includes('type="range"'));assert(html.includes("$('focus-picker').addEventListener('keydown'"));
 console.log('PASS: navigation, missing/NA, edits, age reset, consent, save/load/delete, copy/download/share, snapshot validation and error paths');
})().catch(error=>{console.error(error);process.exitCode=1});

