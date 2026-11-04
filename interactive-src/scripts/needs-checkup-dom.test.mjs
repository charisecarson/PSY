import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const moduleName=process.env.NEEDS_DOM_MODULE||'happy-dom';
const {Window}=await import(moduleName.startsWith('/')?pathToFileURL(moduleName).href:moduleName);
const html=fs.readFileSync(new URL('../../interactives/needs-checkup/index.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function fresh(url='https://client.example/interactive/needs-checkup/'){
 const w=new Window({url,settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
 w.document.write(html.replace(/<script>[\s\S]*?<\/script>/,''));
 w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};
 const effects={writes:0,copies:[]};
 const original=w.Storage.prototype.setItem;
 w.Storage.prototype.setItem=function(...args){effects.writes++;return original.apply(this,args);};
 Object.defineProperty(w.navigator,'clipboard',{configurable:true,value:{writeText:async t=>effects.copies.push(t)}});
 for(const d of w.document.querySelectorAll('dialog')){d.showModal=()=>d.open=true;d.close=()=>d.open=false;}
 w.eval(script);
 return {w,d:w.document,effects,q:s=>w.document.querySelector(s),all:s=>[...w.document.querySelectorAll(s)]};
}
const click=(a,s)=>{const b=a.q(s);assert(b,'Missing '+s);assert(!b.disabled,'Disabled '+s);b.click();};
const advance=()=>new Promise(r=>setTimeout(r,260));
const opts=a=>a.all('#choices label.answer');
const optText=l=>l.firstElementChild.firstChild.textContent;
const pickOpt=async(a,text)=>{const l=opts(a).find(l=>optText(l)===text);assert(l,'Missing option '+text);l.querySelector('input').click();await advance();};
const bubbles=a=>a.all('#messages .bubble');
const users=a=>a.all('#messages .chat-line.user button');
const stageText=a=>a.q('#progress-label').textContent;
const ok=s=>console.log('OK:',s);
const scale=['Почти никогда','Редко','Иногда','Часто','Почти всегда'];
const SK='Затрудняюсь ответить';
// ответы по вопросам 1–12: направление d задают вопросы d и d+6
const plan=[4,2,1,0,3,SK,0,2,3,4,SK,SK];
const answerAll=async(a,list=plan)=>{for(const v of list)await pickOpt(a,v===SK?SK:scale[v]);};
try{
 for(const bad of ['О подходе и источниках','CNVC','selfdeterminationtheory','↗','prefers-reduced-motion','--light-blue','localStorage','consent','<em>','id="intro"','Сохранить результат']){assert(!html.includes(bad),'Лишнее в файле: '+bad);}
 assert(!/Вдох|ZenLib|vdoh\.greendiz|zenlib\./i.test(html));assert(!/<(?:script|link)[^>]+(?:src|href)=["']https?:/.test(html));assert.equal((html.match(/@font-face/g)||[]).length,0);

 const a=fresh();
 assert.equal(a.q('#start'),null);assert.equal(a.q('#intro'),null);assert.equal(a.q('#about-dialog'),null);assert.equal(a.q('#consent'),null);
 assert(!a.q('#chat').hidden);assert(a.q('#result').hidden);assert(a.q('#nav-back').hidden);assert(!a.q('#progress').hidden);
 assert(!a.q('#first-note').hidden);assert.match(a.q('#first-note').textContent,/Это не диагноз\. Ответы никуда не отправляются\./);
 assert.equal(a.q('.caption').textContent.replace(/\s+/g,' ').trim(),'Квиз · Чекап потребностей');
 assert.equal(stageText(a),'Вопрос 1 из 12');
 assert.equal(bubbles(a).length,2);assert.match(bubbles(a)[0].textContent,/последние две недели/);assert.match(bubbles(a)[1].textContent,/Удавалось ли вам отдыхать/);
 assert.equal(opts(a).length,6);assert(opts(a).every(l=>l.querySelector('input').type==='radio'));assert.deepEqual(opts(a).map(optText),[...scale,SK]);
 assert.equal(a.q('#answer-prompt').textContent,'Как часто это было?');
 ok('Старт сразу с диалога и первого вопроса: «Назад» скрыта, строка про диагноз, шесть радио');

 await pickOpt(a,'Часто');
 assert.equal(stageText(a),'Вопрос 2 из 12');assert(a.q('#first-note').hidden);assert(!a.q('#nav-back').hidden);
 assert.equal(users(a).length,1);assert.equal(users(a)[0].textContent,'Часто');assert.match(users(a)[0].getAttribute('aria-label'),/^Изменить ответ: Удавалось ли вам отдыхать/);
 click(a,'#nav-back');assert.equal(stageText(a),'Вопрос 1 из 12');assert(a.q('#nav-back').hidden);assert.equal(users(a).length,0);
 assert(opts(a)[3].querySelector('input').checked);
 await pickOpt(a,'Редко');assert.equal(stageText(a),'Вопрос 2 из 12');assert.equal(users(a)[0].textContent,'Редко');
 await pickOpt(a,'Иногда');await pickOpt(a,SK);assert.equal(stageText(a),'Вопрос 4 из 12');
 users(a)[1].click();assert.equal(stageText(a),'Вопрос 2 из 12');assert.equal(users(a).length,1);
 await pickOpt(a,'Часто');assert.equal(stageText(a),'Вопрос 4 из 12');assert.equal(users(a).length,3);assert.equal(users(a)[1].textContent,'Часто');
 assert.equal(a.effects.writes,0);assert.equal(a.w.localStorage.length,0);assert.equal(a.w.location.hash,'');
 ok('Автопереход, «Назад» с сохранённым ответом, правка ответа из переписки и возврат на первый несотвеченный вопрос');

 const k=fresh();
 const first=opts(k)[0].querySelector('input');first.focus();
 const press=key=>k.q('#choices').dispatchEvent(new k.w.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
 press('ArrowDown');await advance();assert.equal(stageText(k),'Вопрос 1 из 12');assert.equal(k.d.activeElement,opts(k)[1].querySelector('input'));assert(opts(k).every(l=>!l.querySelector('input').checked));
 press('End');assert.equal(k.d.activeElement,opts(k)[5].querySelector('input'));
 ok('Стрелки переносят фокус, но не отправляют ответ');

 const b=fresh();await answerAll(b);
 assert.equal(stageText(b),'Выбор');assert.equal(bubbles(b).at(-1).textContent,'Чему хочется уделить внимание?');
 assert.equal(users(b).length,12);
 assert.equal(opts(b).length,7);assert.equal(optText(opts(b)[0]),'Отдых и восстановление');assert.equal(opts(b)[0].querySelector('small').textContent,'Почти всегда · Почти никогда');assert.equal(opts(b)[5].querySelector('small').textContent,'Затрудняюсь ответить · Затрудняюсь ответить');assert.equal(optText(opts(b)[6]),'Пока не выбирать');
 await pickOpt(b,'Безопасность и устойчивость');
 assert.equal(bubbles(b).at(-1).textContent,'Какой небольшой шаг вам подходит?');assert.equal(opts(b).length,4);assert.equal(optText(opts(b)[3]),'Пока без шага');
 click(b,'#nav-back');assert.equal(opts(b).length,7);assert(opts(b)[1].querySelector('input').checked);
 await pickOpt(b,'Безопасность и устойчивость');
 await pickOpt(b,'Составить посильный план на завтра.');
 assert.equal(stageText(b),'Готово');assert(b.q('#to-result'));assert.equal(bubbles(b).at(-1).textContent,'Спасибо. Можно посмотреть, что получилось.');
 ok('После 12 вопросов диалог продолжается выбором направления с ответами по нему и шага');
 click(b,'#to-result');
 assert(!b.q('#result').hidden);assert(b.q('#chat').hidden);assert(b.q('#progress').hidden);
 assert.equal(b.q('#focus-title').textContent,'Безопасность и устойчивость');assert.match(b.q('#focus-copy').textContent,/^Присмотритесь/);
 assert.equal(b.q('#step-title').textContent,'Составить посильный план на завтра.');assert.equal(b.q('#edit-step').textContent,'Изменить шаг');
 assert.equal(b.q('#reflection-question').textContent,'Что помогает вам чувствовать чуть больше опоры в повседневной жизни?');
 const rows=b.all('#need-list .need-row');assert.equal(rows.length,6);
 const means=rows.map(r=>r.querySelector('.need-mean').textContent);
 assert.deepEqual(means,['Иногда','Иногда','Иногда','Иногда','Часто','Нет ответов']);
 assert.equal(rows[0].style.getPropertyValue('--m'),'2');assert.equal(rows[4].style.getPropertyValue('--m'),'3');assert.equal(rows[5].style.getPropertyValue('--m'),'');
 assert.equal(rows[5].querySelector('.need-dot'),null);
 assert.match(rows[0].textContent,/Ответы заметно различаются/);assert.match(rows[3].textContent,/Ответы заметно различаются/);assert.doesNotMatch(rows[1].textContent,/заметно/);
 assert.match(rows[4].textContent,/По одному ответу, второй не учтён/);assert.match(rows[5].textContent,/Оба ответа — «Затрудняюсь ответить»/);
 assert.equal(rows[0].querySelector('.need-track').getAttribute('aria-label'),'Отдых и восстановление: средний ответ 2 из 4; 2 из 2 ответов');
 assert.equal(b.all('#values-list .value-row').length,6);assert(b.all('#values-list .value-row')[1].classList.contains('is-strong'));assert.match(b.all('#values-list .value-row')[1].textContent,/Ваш фокус/);
 assert(b.all('#need-list .need-row')[1].classList.contains('is-active'));assert(b.q('#need-list').classList.contains('has-active'));
 rows[3].dispatchEvent(new b.w.Event('pointerenter'));assert(rows[3].classList.contains('is-active'));assert(!rows[1].classList.contains('is-active'));assert(b.all('#values-list .value-row')[3].classList.contains('is-active'));
 rows[3].dispatchEvent(new b.w.Event('pointerleave'));assert(rows[1].classList.contains('is-active'));
 rows[4].click();assert(rows[4].classList.contains('is-active'));rows[4].click();assert(!rows[4].classList.contains('is-active'));assert(rows[1].classList.contains('is-active'));
 assert.equal(b.effects.writes,0);assert.equal(b.w.localStorage.length,0);
 ok('Результат: средние без общего балла, пометки, фокус и шаг, подсветка направления в списке и на шкале');

 click(b,'#copy');await new Promise(setImmediate);
 assert.equal(b.effects.copies.length,1);assert.match(b.effects.copies[0],/Отдых и восстановление: средний ответ 2 из 4 \(2 из 2 ответов\)\./);assert.match(b.effects.copies[0],/Радость и интерес к жизни: недостаточно ответов\./);assert.match(b.effects.copies[0],/Мой фокус: Безопасность и устойчивость\./);assert.match(b.effects.copies[0],/Мой небольшой шаг: Составить посильный план на завтра\./);
 click(b,'#discuss');assert(b.q('#discuss-dialog').open);assert.match(b.q('#discuss-dialog').textContent,/не отправляется автоматически/);assert.equal(b.effects.copies.length,1);
 ok('Копирование по нажатию; «Обсудить со специалистом» открывает окно без отправки');

 click(b,'#share');assert.match(b.q('#share-preview').textContent,/Ответы, включённые в ссылку:/);assert.match(b.q('#share-preview').textContent,/12\. Было ли в ваших днях что-то, чего вы ждали с интересом\? — Затрудняюсь ответить/);
 assert(b.q('#link-output').hidden);click(b,'#create-link');
 const link=b.q('#result-link').value;assert.match(link,/#needs-v1=/);assert.equal(b.w.location.hash,'');assert(!b.q('#link-output').hidden);
 const c=fresh(link);
 assert(!c.q('#result').hidden);assert.equal(c.q('#focus-title').textContent,'Безопасность и устойчивость');assert.equal(c.q('#step-title').textContent,b.q('#step-title').textContent);assert.equal(c.q('#need-list').textContent,b.q('#need-list').textContent);
 assert.equal(c.effects.writes,0);assert.equal(c.w.localStorage.length,0);
 click(b,'#copy-link');await new Promise(setImmediate);assert.equal(b.effects.copies.at(-1),link);
 ok('Ссылка восстанавливает тот же результат в независимой среде, ничего не пишется');

 const encode=d=>Buffer.from(JSON.stringify(d)).toString('base64url');
 const good={version:1,id:'existing-needs',answers:[0,1,2,3,4,0,1,2,3,4,'skip','skip'],focusDomain:null,chosenStep:null};
 const okLink=fresh('https://client.example/interactive/needs-checkup/#needs-v1='+encode(good));assert(!okLink.q('#result').hidden);assert.equal(okLink.q('#focus-title').textContent,'Можно пока не выбирать');assert.equal(okLink.q('#step-title').textContent,'Шаг можно выбрать позже');assert.equal(okLink.q('#edit-step').textContent,'Сначала выбрать направление');
 const badCases=['bad','x'.repeat(16001),encode({...good,version:2}),encode({...good,id:'99'}),encode({...good,answers:[]}),encode({...good,answers:[...good.answers.slice(0,11),5]}),encode({...good,focusDomain:6}),encode({...good,focusDomain:null,chosenStep:1}),encode({...good,focusDomain:0,chosenStep:3})];
 for(const raw of badCases){const x=fresh('https://client.example/interactive/needs-checkup/#needs-v1='+raw);assert(!x.q('#chat').hidden);assert.match(x.q('#notice').textContent,/Не удалось/);}
 assert.match(fresh('https://client.example/interactive/needs-checkup/#needs-v2=abc').q('#notice').textContent,/Не удалось/);
 ok('Проверка версии, ID, ответов, фокуса и шага во входящем снимке');

 // правка направления из результата: смена направления сбрасывает шаг и ведёт к выбору нового
 click(b,'#edit-focus');assert(!b.q('#chat').hidden);assert.equal(stageText(b),'Выбор');assert.equal(bubbles(b).at(-1).textContent,'Чему хочется уделить внимание?');
 await pickOpt(b,'Радость и интерес к жизни');assert.equal(bubbles(b).at(-1).textContent,'Какой небольшой шаг вам подходит?');assert(opts(b).every(l=>!l.querySelector('input').checked));
 await pickOpt(b,'Пока без шага');assert(!b.q('#result').hidden);assert.equal(b.q('#focus-title').textContent,'Радость и интерес к жизни');assert.match(b.q('#focus-copy').textContent,/^По ответам пока недостаточно информации/);assert.equal(b.q('#step-title').textContent,'Шаг можно выбрать позже');assert.equal(b.q('#edit-step').textContent,'Выбрать шаг');
 click(b,'#edit-step');await pickOpt(b,'Вернуться к приятному занятию.');assert.equal(b.q('#step-title').textContent,'Вернуться к приятному занятию.');
 // то же направление: шаг сохраняется
 click(b,'#edit-focus');await pickOpt(b,'Радость и интерес к жизни');assert(!b.q('#result').hidden);assert.equal(b.q('#step-title').textContent,'Вернуться к приятному занятию.');
 // без направления шаг не спрашивается
 click(b,'#edit-focus');await pickOpt(b,'Пока не выбирать');assert(!b.q('#result').hidden);assert.equal(b.q('#focus-title').textContent,'Можно пока не выбирать');assert(b.q('#focus-copy').hidden);assert.equal(b.q('#step-title').textContent,'Шаг можно выбрать позже');assert.equal(b.q('#reflection-question').textContent,'Какое небольшое изменение сделало бы ближайшие дни чуть комфортнее для вас?');
 assert(!b.q('#need-list').classList.contains('has-active'));assert.doesNotMatch(b.q('#copy').textContent,/фокус/);
 click(b,'#copy');await new Promise(setImmediate);assert.doesNotMatch(b.effects.copies.at(-1),/Мой фокус|Мой небольшой шаг/);
 click(b,'#edit-focus');click(b,'#nav-back');assert(!b.q('#result').hidden);
 ok('Правка направления и шага из результата, сброс шага при смене, отмена кнопкой «Назад»');

 // просмотр и правка ответов: возврат на просмотр, пересчёт
 click(b,'#review');assert(!b.q('#review-view').hidden);assert.equal(b.all('#review-list .review-row').length,13);
 const rb=[...b.all('#review-list button')].find(x=>x.textContent==='Почти всегда · изменить');rb.click();assert(!b.q('#chat').hidden);
 await pickOpt(b,'Почти никогда');assert(!b.q('#review-view').hidden);
 assert.match([...b.all('#review-list button')][0].textContent,/Почти никогда · изменить/);
 click(b,'#back-result');assert(!b.q('#result').hidden);assert.equal(b.q('#need-list .need-row .need-mean').textContent,'Почти никогда');
 click(b,'#review');[...b.all('#review-list button')][0].click();click(b,'#nav-back');assert(!b.q('#review-view').hidden);
 click(b,'#nav-back');assert(!b.q('#result').hidden);
 ok('Просмотр ответов: правка, пересчёт, возврат на просмотр и на результат');

 // «Назад» с результата открывает последний вопрос выбора
 click(b,'#nav-back');assert(!b.q('#chat').hidden);assert.equal(stageText(b),'Выбор');
 // сброс
 const r=fresh();await answerAll(r);await pickOpt(r,'Пока не выбирать');assert.equal(stageText(r),'Готово');click(r,'#to-result');
 click(r,'#restart');assert(r.q('#restart-dialog').open);click(r,'#cancel-restart');assert(!r.q('#result').hidden);
 click(r,'#restart');click(r,'#confirm-restart');
 assert(!r.q('#chat').hidden);assert(r.q('#nav-back').hidden);assert(!r.q('#first-note').hidden);assert.equal(stageText(r),'Вопрос 1 из 12');assert.equal(users(r).length,0);assert.equal(r.q('#progress-fill').style.width,'0%');
 await answerAll(r);assert.equal(optText(opts(r)[0]),'Отдых и восстановление');assert(opts(r).every(l=>!l.querySelector('input').checked));
 ok('Сброс с подтверждением и отменой; после сброса диалог начинается заново');

 // копирование: запасное окно
 const f=fresh();await answerAll(f);await pickOpt(f,'Пока не выбирать');click(f,'#to-result');
 f.w.navigator.clipboard.writeText=async()=>{throw Error('denied')};
 click(f,'#copy');await new Promise(setImmediate);assert(f.q('#export-dialog').open);assert.match(f.q('#export-text').value,/Чекап потребностей/);
 f.q('#export-dialog').close();click(f,'#share');click(f,'#create-link');click(f,'#copy-link');await new Promise(setImmediate);assert.match(f.q('#share-status').textContent,/вручную/);
 const local=fresh('file:///tmp/needs-checkup.html');await answerAll(local);await pickOpt(local,'Пока не выбирать');click(local,'#to-result');click(local,'#share');assert(local.q('#create-link').disabled);assert.match(local.q('#share-status').textContent,/разместите/);
 ok('Ручной запасной вариант копирования текста и ссылки; честное ограничение ссылки для file://');

 // защита вывода
 assert(!/innerHTML|insertAdjacentHTML|outerHTML|document\.write|eval\(/.test(script));
 console.log('PASS: DOM-сценарии (happy-dom). Это не проверка визуальной вёрстки или реального браузера.');
}catch(e){console.error(e);process.exitCode=1;}
