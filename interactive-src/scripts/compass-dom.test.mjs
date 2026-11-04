import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const moduleName=process.env.COMPASS_DOM_MODULE||'happy-dom';
const {Window}=await import(moduleName.startsWith('/')?pathToFileURL(moduleName).href:moduleName);
const html=fs.readFileSync(new URL('../../interactives/kompas-cennostej/index.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const windows=[];
function fresh(url='https://client.example/interactive/kompas-cennostej/'){
 const w=new Window({url,settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
 windows.push(w);w.document.write(html.replace(/<script>[\s\S]*?<\/script>/,''));
 w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};
 const effects={writes:0,copies:[]};
 const original=w.Storage.prototype.setItem;
 w.Storage.prototype.setItem=function(...args){effects.writes++;return original.apply(this,args);};
 Object.defineProperty(w.navigator,'clipboard',{configurable:true,value:{writeText:async t=>effects.copies.push(t)}});
 for(const d of w.document.querySelectorAll('dialog')){d.showModal=()=>d.open=true;d.close=()=>d.open=false;}
 w.eval(script);
 return {w,d:w.document,effects,q:s=>w.document.querySelector(s)};
}
const click=(a,s)=>{const b=a.q(s);assert(b,'Missing '+s);assert(!b.disabled,'Disabled '+s);b.click();};
const button=(a,text)=>{const b=[...a.d.querySelectorAll('#controls button')].find(b=>b.textContent===text);assert(b,'Missing button '+text);b.click();};
const answers=a=>[...a.d.querySelectorAll('#controls .answer input')];
const skipAll=a=>{for(let i=0;i<5;i++)button(a,'Пропустить сферу');button(a,'Пока без фокуса');assert(!a.q('#result').hidden);};
const text=(a,s,v)=>{a.q(s).value=v;a.q(s).dispatchEvent(new a.w.Event('input'));};
const ok=s=>console.log('OK:',s);
const advance=()=>new Promise(r=>setTimeout(r,260));
try{
 for(const bad of ['О подходе и источниках','Personal Values Card Sort','contextualscience','↗','prefers-reduced-motion','--light-blue','class="chat-line"','localStorage','consent','<em>']){assert(!html.includes(bad),'Лишнее в файле: '+bad);}
 assert(!/Вдох|ZenLib|vdoh\.greendiz|zenlib\./i.test(html));assert(!/<(?:script|link)[^>]+(?:src|href)=["']https?:/.test(html));assert.equal((html.match(/@font-face/g)||[]).length,0);
 const a=fresh();assert.equal(a.q('#start'),null);assert.equal(a.q('#intro'),null);assert(!a.q('#nav').hidden);assert(a.q('#nav-back').hidden);assert(!a.q('#question').hidden);assert(!a.q('#progress').hidden);assert(!a.q('#first-note').hidden);assert.match(a.q('#first-note').textContent,/не диагноз/);assert.equal(a.q('#about-dialog'),null);assert.equal(a.q('#consent'),null);
 assert(a.q('#continue').disabled);
 assert.equal(a.q('#question-eyebrow').textContent,'Ваши ориентиры');assert.equal(a.q('#question-title').textContent,'Отношения и близкие');assert.equal(a.q('#question-text').textContent,'Что для вас важно в этой сфере?');assert.equal(a.q('#progress-label').textContent,'Вопрос 1 из 12');assert.equal(a.q('.caption').textContent.replace(/\s+/g,' ').trim(),'Упражнение · Компас ценностей');
 assert.equal(answers(a).length,5);assert(answers(a).every(i=>i.type==='checkbox'));assert(!a.q('#controls .chosen'));
 assert(a.q('#custom-editor').hidden);skipAll(a);assert(!a.q('#nav-back').hidden);assert(a.q('#first-note').hidden);
 assert.equal(a.q('.rating').textContent,'—');assert(!a.q('#nav').hidden);assert(a.q('#progress').hidden);
 assert.equal(a.effects.writes,0);assert.equal(a.w.localStorage.length,0);assert.equal(a.w.location.hash,'');
 click(a,'#restart');click(a,'#confirm-restart');assert(!a.q('#question').hidden);assert(a.q('#nav-back').hidden);assert(!a.q('#first-note').hidden);
 ok('Прохождение с пропусками, навигация, сброс; ничего не пишется само');
 
 answers(a)[0].click();answers(a)[1].click();answers(a)[2].click();assert.equal(answers(a).filter(i=>i.checked).length,2);const nearby=a.d.querySelectorAll('.answer-item')[2];assert(!nearby.querySelector('.limit-hint').hidden);assert.match(nearby.querySelector('.limit-hint').textContent,/два/);assert.equal(nearby.querySelector('input').getAttribute('aria-describedby'),nearby.querySelector('.limit-hint').id);assert(!nearby.querySelector('input').checked);assert(a.q('#custom-editor').hidden);click(a,'#show-custom');assert(!a.q('#custom-editor').hidden);assert.equal(a.q('#show-custom').getAttribute('aria-expanded'),'true');text(a,'#custom-value','Третий ориентир');button(a,'Добавить');assert(!a.q('#custom-value-hint').hidden);assert.match(a.q('#custom-value-hint').textContent,/два/);
 answers(a)[1].click();text(a,'#custom-value','<img src=x onerror=alert(1)>');button(a,'Добавить');assert(a.q('#custom-editor').hidden);assert.equal(a.q('#show-custom').getAttribute('aria-expanded'),'false');assert.equal(answers(a).filter(i=>i.checked).length,2);click(a,'#continue');
 assert.equal(a.q('#rating-range').type,'range');assert.equal(a.q('#rating-range').min,'0');assert.equal(a.q('#rating-range').max,'10');assert(!a.q('#continue').disabled);assert.equal(a.q('#rating-value').value,'5');assert.equal(a.q('.range-heading').style.getPropertyValue('--p'),'0.5');assert.match(a.q('#question-text').textContent,/Насколько вам удавалось делать то, что важно для вас в этой сфере за последние 2 недели\?/);assert.equal(a.d.querySelectorAll('#controls .chosen li').length,2);assert.equal(a.q('#controls .chosen .small').textContent,'Вам важно:');
 click(a,'#nav-back');assert(a.q('#custom-editor'));assert.equal(answers(a).filter(i=>i.checked).length,2);click(a,'#continue');assert.equal(a.q('#rating-value').value,'5');assert.equal(a.d.querySelectorAll('.range-ticks span').length,11);assert.equal(a.q('#rating-low').textContent,'Совсем не удавалось');assert.equal(a.q('#rating-high').textContent,'Полностью удавалось');assert.equal(a.q('#controls .range-card').className,'range-card');assert.equal(a.q('.range-heading').lastElementChild.className,'range-labels');
 text(a,'#rating-range','6');assert.equal(a.q('#rating-value').value,'6');assert.equal(a.q('.range-heading').style.getPropertyValue('--p'),'0.6');
 text(a,'#rating-range','0');assert.equal(a.q('#rating-value').value,'0');assert.equal(a.q('.range-heading').style.getPropertyValue('--p'),'0');assert.equal(a.q('#rating-range').getAttribute('aria-valuetext'),'0 из 10');click(a,'#continue');for(let i=0;i<4;i++)button(a,'Пропустить сферу');
 assert.equal(a.q('#question-text').textContent.startsWith('Какому из выбранных'),true);assert(answers(a).every(i=>i.type==='radio'));answers(a)[0].click();assert.equal(a.q('#continue'),null);await advance();assert.match(a.q('#question-text').textContent,/небольшой шаг/);assert.equal(a.d.querySelectorAll('#controls .chosen li').length,1);text(a,'#custom-step','Личный шаг: 10 минут для себя.');assert(answers(a).every(i=>!i.checked));click(a,'#continue');
 assert.equal(a.effects.writes,0);assert.equal(a.q('#values-list img'),null);assert.match(a.q('.rating').textContent,/^0/);
 click(a,'#nav-back');assert.equal(a.q('#custom-step').value,'Личный шаг: 10 минут для себя.');click(a,'#nav-back');assert(!a.q('#result').hidden);assert.match(a.q('#step-title').textContent,/Личный шаг/);
 a.q('.value-row').dispatchEvent(new a.w.Event('pointerenter'));assert(a.q('.compass-chart').classList.contains('has-active'));assert.equal(a.q('#chart-values .small').textContent,'Вам важно:');assert(a.d.querySelectorAll('#chart-values .chips li').length>0);assert(a.q('.chart-domain').classList.contains('is-active'));a.q('.value-row').dispatchEvent(new a.w.Event('pointerleave'));assert(!a.q('.compass-chart').classList.contains('has-active'));assert.equal(a.q('#chart-values').children.length,0);
 click(a,'#copy');await new Promise(setImmediate);assert.match(a.effects.copies[0],/Личный шаг/);
 ok('Выбор двух, свой безопасный текст, ноль/пропуск, возврат, копирование по нажатию');
 click(a,'#share');assert(!a.q('#link-output').hidden===false);assert.doesNotMatch(a.q('#share-preview').textContent,/Личный шаг/);
 click(a,'#create-link');const link=a.q('#result-link').value;assert.match(link,/#compass-v1=/);assert.equal(a.w.location.hash,'');
 const b=fresh(link);assert(!b.q('#result').hidden);assert.equal(b.w.localStorage.length,0);assert.equal(b.effects.writes,0);assert.doesNotMatch(b.q('#step-title').textContent,/Личный шаг/);
 assert.equal(b.q('#values-list').textContent,a.q('#values-list').textContent);
 a.q('#include-step').checked=true;a.q('#include-step').dispatchEvent(new a.w.Event('change'));assert(a.q('#link-output').hidden);click(a,'#create-link');
 const full=fresh(a.q('#result-link').value);assert.match(full.q('#step-title').textContent,/Личный шаг/);
 click(a,'#copy-link');await new Promise(setImmediate);assert.equal(a.effects.copies.at(-1),a.q('#result-link').value);
 ok('Ссылки с кириллицей и своим текстом восстанавливают конкретный снимок в независимой среде; личный шаг включается явно');
 a.q('#share-dialog').close();click(a,'#review');assert(!a.q('#review-view').hidden);[...a.d.querySelectorAll('#review-list button')].find(b=>b.textContent==='Изменить оценку').click();
 text(a,'#rating-range','10');click(a,'#continue');assert.match(a.q('.rating').textContent,/^10/);
 click(a,'#review');click(a,'#nav-back');assert(!a.q('#result').hidden);
 click(a,'#review');[...a.d.querySelectorAll('#review-list button')].find(b=>b.textContent==='Изменить оценку').click();text(a,'#rating-range','3');click(a,'#nav-back');assert.match(a.q('.rating').textContent,/^10/);
 click(a,'#review');[...a.d.querySelectorAll('#review-list button')].find(b=>b.textContent==='Изменить ориентиры').click();
 button(a,'Пропустить сферу');assert.equal(a.q('.rating').textContent,'—');assert.equal(a.q('#focus-title').textContent,'Можно пока не выбирать');assert.equal(a.q('#step-title').textContent,'Шаг можно выбрать позже');
 const blocked=fresh();skipAll(blocked);
 blocked.w.navigator.clipboard.writeText=async()=>{throw Error('denied');};click(blocked,'#copy');await new Promise(setImmediate);assert(blocked.q('#export-dialog').open);assert.match(blocked.q('#export-text').value,/КОМПАС/);
 blocked.q('#export-dialog').close();click(blocked,'#share');click(blocked,'#create-link');click(blocked,'#copy-link');await new Promise(setImmediate);assert.match(blocked.q('#share-status').textContent,/вручную/);
 ok('Ручной fallback копирования текста и ссылки');
 const encode=d=>Buffer.from(JSON.stringify(d)).toString('base64url');
 const good={version:1,id:'07',answers:[0,1,2,3,4].map(()=>({values:['Тест'],rating:5,status:'answered'})),focus:null,step:''};
 const badCases=['bad','x'.repeat(16001),encode({...good,version:2}),encode({...good,id:'99'}),encode({...good,answers:[]}),encode({...good,focus:{domain:99,value:'x'}}),encode({...good,step:'x'.repeat(351)})];
 for(const raw of badCases){const x=fresh('https://client.example/interactive/kompas-cennostej/#compass-v1='+raw);assert(!x.q('#question').hidden);assert.match(x.q('#notice').textContent,/Не удалось/);}
 const unknown=fresh('https://client.example/interactive/kompas-cennostej/#compass-v2=abc');assert.match(unknown.q('#notice').textContent,/неизвестный формат/);
 const local=fresh('file:///tmp/kompas-cennostej.html');skipAll(local);click(local,'#share');assert(local.q('#create-link').disabled);assert.match(local.q('#share-status').textContent,/разместите/);
 ok('Валидация размера/версии/ID/ответов/фокуса/шага; честное ограничение ссылок для file://');
 const suggested=fresh();answers(suggested)[0].click();click(suggested,'#continue');assert.equal(suggested.q('#rating-value').value,'5');click(suggested,'#continue');for(let i=0;i<4;i++)button(suggested,'Пропустить сферу');answers(suggested)[0].click();await advance();const pick=answers(suggested)[0];const chosen=pick.value;assert(chosen);pick.click();await advance();assert(!suggested.q('#result').hidden);assert.equal(suggested.q('#step-title').textContent,chosen);assert.match(suggested.q('.rating').textContent,/^5/);assert.equal(suggested.effects.writes,0);
 ok('Range с подтверждением, автопереход фокуса и готового шага');
 console.log('PASS: DOM-сценарии (happy-dom). Это не проверка визуальной вёрстки или реального браузера.');
}finally{for(const w of windows)await w.happyDOM.close();}
