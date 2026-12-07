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
const opts=a=>a.all('#choices label.choice');
const optText=l=>[...l.querySelector('.choice-text').childNodes].find(n=>n.nodeType===3).textContent;
const scaleWords=['Почти никогда','Редко','Иногда','Часто','Почти всегда'];
const setScale=async(a,v,commit=true)=>{const i=a.q('#scale-input');i.value=String(v);i.dispatchEvent(new a.w.Event('input',{bubbles:true}));if(commit){i.click();await advance();}};
const pickOpt=async(a,text)=>{if(!a.q('#scale').hidden&&scaleWords.includes(text)){await setScale(a,scaleWords.indexOf(text));return;}const l=opts(a).find(l=>optText(l)===text);assert(l,'Missing option '+text);l.querySelector('input').click();await advance();};
const alt=async(a,text)=>{const b=a.q('#alt button');assert(b&&b.textContent===text,'Missing alt '+text);b.click();await advance();};
const bubbles=a=>a.all('#messages .bubble');
const users=a=>a.all('#messages .chat-line.user button');
const stageText=a=>a.q('#progress-label').textContent;
const lastBot=a=>a.all('#messages .chat-line:not(.user) .bubble').at(-1).textContent;
const ok=s=>console.log('OK:',s);
const scale=['Почти никогда','Редко','Иногда','Часто','Почти всегда'];
const SK='Затрудняюсь ответить';
// ответы по номерам вопросов 1–12: направление d задают вопросы d и d+6; на экране идут по направлениям
const plan=[4,2,1,0,3,SK,0,2,3,4,SK,SK];
const stageOrder=list=>Array.from({length:12},(_,s)=>list[(s>>1)+(s&1)*6]);
const answerAll=async(a,list=plan)=>{for(const v of stageOrder(list)){if(v===SK)await alt(a,SK);else await pickOpt(a,scale[v]);}};
const pathState=a=>a.all('#path li').map(li=>li.className.replace('is-',''));
try{
 for(const bad of ['О подходе и источниках','CNVC','selfdeterminationtheory','↗','prefers-reduced-motion','--light-blue','localStorage','consent','<em>','id="intro"','Сохранить результат','type="radio" name="answer"']){assert(!html.includes(bad),'Лишнее в файле: '+bad);}
 assert(!/Вдох|ZenLib|vdoh\.greendiz|zenlib\./i.test(html));assert(!/<(?:script|link)[^>]+(?:src|href)=["']https?:/.test(html));assert.equal((html.match(/@font-face/g)||[]).length,0);

 const a=fresh();
 assert.equal(a.q('#start'),null);assert.equal(a.q('#intro'),null);assert.equal(a.q('#about-dialog'),null);assert.equal(a.q('#consent'),null);
 assert(!a.q('#chat').hidden);assert(a.q('#result').hidden);assert(a.q('#nav-back').hidden);assert(!a.q('#progress').hidden);
 assert(!a.q('#first-note').hidden);assert.match(a.q('#first-note').textContent,/Это не диагноз\. Ответы никуда не отправляются\./);
 assert.equal(a.q('.caption').textContent.replace(/\s+/g,' ').trim(),'Квиз · Чекап потребностей');
 assert.equal(stageText(a),'Вопрос 1 из 12');assert.equal(a.q('#chat-title').textContent,'Отдых и восстановление');assert.equal(a.q('#chat-eyebrow').textContent,'Тема 1 из 6');assert(a.q('#edit-hint').hidden);
  assert.equal(bubbles(a).length,3);assert(a.all('#messages .chat-line').at(-1).firstElementChild.classList.contains('bubble-now'));assert.match(bubbles(a)[0].textContent,/последние две недели/);assert.equal(bubbles(a)[1].textContent,'Начнём с темы «Отдых и восстановление».');assert.match(bubbles(a)[2].textContent,/Удавалось ли вам отдыхать/);
 assert(!a.q('#scale').hidden);assert(a.q('#choices').hidden);assert.equal(opts(a).length,0);assert.equal(a.q('#scale-input').type,'range');assert.equal(a.q('#scale-input').min,'0');assert.equal(a.q('#scale-input').max,'4');assert.equal(a.q('#scale-input').value,'2');assert.equal(a.q('#scale').style.getPropertyValue('--p'),'0.5');
 assert.deepEqual(a.all('#scale-words span').map(x=>x.textContent),scaleWords);assert.equal(a.all('#scale-words .is-on').length,0);assert.equal(a.all('.scale-ticks span').length,5);
 assert.equal(a.q('#answer'),null);assert(!a.q('#scale').classList.contains('is-touched'));assert(a.q('#answer-prompt').hidden);
 assert.equal(a.q('#alt button').textContent,SK);assert(a.q('#alt button').classList.contains('text-button'));assert(a.q('#custom-editor').hidden);

 assert.equal(a.all('#path li').length,8);assert.deepEqual(pathState(a),['current','todo','todo','todo','todo','todo','todo','todo']);assert.equal(a.q('#path small'),null);assert.equal(a.q('#path li').getAttribute('aria-current'),'step');
 ok('Старт сразу с диалога и первого вопроса: «Назад» скрыта, строка про диагноз, пять плашек шкалы без кружков и «Затрудняюсь ответить» отдельной кнопкой, путь по темам');

 await pickOpt(a,'Часто');
 assert.equal(stageText(a),'Вопрос 2 из 12');assert(a.q('#first-note').hidden);assert(!a.q('#nav-back').hidden);
 assert.equal(users(a).length,1);assert.equal(users(a)[0].textContent,'Часто');assert(!a.q('#edit-hint').hidden);assert(a.q('.chat-line.user').classList.contains('is-new'));assert.match(users(a)[0].getAttribute('aria-label'),/^Изменить ответ: Удавалось ли вам отдыхать/);

 click(a,'#nav-back');assert.equal(stageText(a),'Вопрос 1 из 12');assert(a.q('#nav-back').hidden);assert.equal(users(a).length,0);
 assert.equal(a.q('#scale-input').value,'3');assert.equal(a.q('#scale-words .is-on').textContent,'Часто');assert(a.q('#scale').classList.contains('is-touched'));
 await pickOpt(a,'Редко');assert.equal(stageText(a),'Вопрос 2 из 12');assert.equal(users(a)[0].textContent,'Редко');
 assert.match(lastBot(a),/Получалось ли делать паузу/);
 await pickOpt(a,'Иногда');
 assert.equal(stageText(a),'Вопрос 3 из 12');assert.equal(bubbles(a).at(-2).textContent,'Дальше — «Безопасность и устойчивость».');assert.deepEqual(pathState(a).slice(0,3),['done','current','todo']);
 await alt(a,SK);assert.equal(stageText(a),'Вопрос 4 из 12');assert.deepEqual(pathState(a).slice(0,3),['done','current','todo']);
 users(a)[2].click();assert.equal(stageText(a),'Вопрос 3 из 12');assert.equal(users(a).length,2);
 await pickOpt(a,'Часто');assert.equal(stageText(a),'Вопрос 4 из 12');
 a.all('#path button')[0].click();assert.equal(stageText(a),'Вопрос 1 из 12');assert.equal(a.q('#scale-input').value,'1');
 assert.equal(a.effects.writes,0);assert.equal(a.w.localStorage.length,0);assert.equal(a.w.location.hash,'');
 ok('Автопереход, «Назад» с сохранённым ответом, правка из переписки и по пути, возврат на первый неотвеченный вопрос');

 const k=fresh();
 // слайдер: без касания нет синей полосы/точки; касание включает, Enter или клик отправляют
 assert(!k.q('#scale').classList.contains('is-touched'));assert.equal(stageText(k),'Вопрос 1 из 12');
 await setScale(k,2,false);assert(k.q('#scale').classList.contains('is-touched'));assert.equal(k.q('#scale-words .is-on').textContent,'Иногда');assert.equal(k.q('#scale').style.getPropertyValue('--p'),'0.5');
 await setScale(k,4,false);assert.equal(k.q('#scale-words .is-on').textContent,'Почти всегда');assert.equal(k.q('#scale').style.getPropertyValue('--p'),'1');assert.equal(k.q('#scale-input').getAttribute('aria-valuetext'),'Почти всегда');
 await setScale(k,0,false);assert.equal(k.q('#scale').style.getPropertyValue('--p'),'0');
 assert.equal(stageText(k),'Вопрос 1 из 12');
 k.q('#scale-input').dispatchEvent(new k.w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));await advance();assert.equal(stageText(k),'Вопрос 2 из 12');assert.equal(users(k)[0].textContent,'Почти никогда');assert(!k.q('#scale').classList.contains('is-touched'));
 ok('Слайдер: без касания ответа нет, кнопка «Ответить» включается после выбора, Enter тоже отправляет, подпись и дорожка следуют за бегунком');
 const kk=fresh();await answerAll(kk);
 const first=opts(kk)[0].querySelector('input');first.focus();
 const press=key=>kk.q('#choices').dispatchEvent(new kk.w.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
 press('ArrowDown');await advance();assert.equal(stageText(kk),'Выбор');assert.equal(kk.d.activeElement,opts(kk)[1].querySelector('input'));assert(opts(kk).every(l=>!l.querySelector('input').checked));
 press('End');assert.equal(kk.d.activeElement,opts(kk)[5].querySelector('input'));
 ok('Стрелки на плашках выбора переносят фокус, но не отправляют ответ');

 const b=fresh();await answerAll(b);
 assert.equal(stageText(b),'Выбор');assert.equal(lastBot(b),'Чему хочется уделить внимание?');
 assert.equal(users(b).length,12);assert.equal(bubbles(b).filter(x=>x.textContent==='Последняя тема — «Радость и интерес к жизни».').length,1);
 assert.deepEqual(pathState(b),['done','done','done','done','done','done','current','todo']);
 assert.equal(opts(b).length,6);assert.equal(b.q('#choices').style.getPropertyValue('--cols'),'2');
 assert.equal(optText(opts(b)[0]),'Отдых и восстановление');assert.equal(opts(b)[0].querySelector('.status-pill').textContent,'По-разному');assert.equal(opts(b)[5].querySelector('.status-pill').textContent,'Нет ответов');
 assert.equal(b.q('#alt button').textContent,'Пока не выбирать');assert(!opts(b).some(l=>optText(l)==='Пока не выбирать'));
 await pickOpt(b,'Безопасность и устойчивость');
 assert.equal(lastBot(b),'Какой небольшой шаг вам подходит?');assert.equal(opts(b).length,3);assert.equal(b.q('#alt button').textContent,'Пока без шага');assert(!b.q('#custom-editor').hidden);assert.equal(b.q('#custom-step').value,'');assert.equal(b.q('#custom-step').maxLength,150);
 click(b,'#nav-back');assert.equal(opts(b).length,6);assert(opts(b)[1].querySelector('input').checked);
 await pickOpt(b,'Безопасность и устойчивость');
 await pickOpt(b,'Составить посильный план на завтра.');
 assert(!b.q('#result').hidden);assert(b.q('#chat').hidden);
 ok('После 12 вопросов диалог продолжается выбором направления (ответы по нему под названием, «Пока не выбирать» отдельной кнопкой) и шага со своим вариантом');

 assert(b.q('#progress').hidden);
 assert.equal(b.q('#focus-title').textContent,'Безопасность и устойчивость');assert.match(b.q('#focus-copy').textContent,/^Присмотритесь/);
 assert.equal(b.q('#step-title').textContent,'Составить посильный план на завтра.');assert.equal(b.q('#edit-step').textContent,'Изменить шаг');
 assert.equal(b.q('#reflection-question').textContent,'Что помогает вам чувствовать чуть больше опоры в повседневной жизни?');
 assert.equal(b.q('#focus-answers .status-pill').textContent,'Иногда хватает');assert.equal(b.all('.ring-focus').length,1);
 const rows=b.all('#values-list .value-row');assert.equal(rows.length,6);
 assert(rows[1].classList.contains('is-strong'));assert.match(rows[1].textContent,/Ваш фокус/);assert(rows[1].classList.contains('is-active'));
 assert.equal(rows[0].querySelector('.status-pill').textContent,'По-разному');assert(rows[0].querySelector('.bar-fill'));assert.match(rows[0].textContent,/Ответы заметно различаются/);assert.match(rows[3].textContent,/Ответы заметно различаются/);assert.doesNotMatch(rows[1].textContent,/заметно/);assert.doesNotMatch(rows[2].textContent,/заметно/);
 assert.match(rows[4].textContent,/По одному ответу, второй не учтён/);assert.match(rows[5].textContent,/Оба ответа — «Затрудняюсь ответить»/);
 assert.equal(b.all('.ring-domain').length,6);assert.equal(b.all('.ring-wedge').length,9);assert.equal(b.all('.ring-skip').length,3);assert.equal(b.all('.ring-track').length,12);assert.equal(b.all('.ring-label').length,6);assert.equal(b.q('.ring-svg').getAttribute('role'),'img');
 assert.equal(b.q('#ring-title').textContent,'Устойчивость');assert.equal(b.q('#ring-sub').textContent,'ваш фокус');assert(!b.q('#ring').classList.contains('has-active'));
 assert(b.all('.ring-domain')[1].classList.contains('is-active'));
 const dom=b.all('.ring-domain');
 dom[3].dispatchEvent(new b.w.Event('pointerenter'));assert(b.q('#ring').classList.contains('has-active'));assert(dom[3].classList.contains('is-active'));assert(!dom[1].classList.contains('is-active'));assert(rows[3].classList.contains('is-active'));assert.equal(b.q('#ring-title').textContent,'Свобода выбора');assert.equal(b.q('#ring-sub').textContent,'Почти никогда · Почти всегда');
 dom[3].dispatchEvent(new b.w.Event('pointerleave'));await new Promise(r=>setTimeout(r,130));assert.equal(b.q('#ring-title').textContent,'Устойчивость');assert(!b.q('#ring').classList.contains('has-active'));assert(dom[1].classList.contains('is-active'));
 rows[5].dispatchEvent(new b.w.Event('pointerenter'));assert.equal(b.q('#ring-sub').textContent,'Нет ответов');rows[5].dispatchEvent(new b.w.Event('pointerleave'));
 dom[4].dispatchEvent(new b.w.Event('click'));assert.equal(b.q('#ring-title').textContent,'Развитие');assert.equal(b.q('#ring-sub').textContent,'Часто · Затрудняюсь ответить');dom[4].dispatchEvent(new b.w.Event('click'));assert.equal(b.q('#ring-title').textContent,'Устойчивость');
 assert.equal(b.effects.writes,0);assert.equal(b.w.localStorage.length,0);
 ok('Результат: кольцо из 12 секторов (длина по ответу, пунктир для пропуска), подпись в центре, подсветка направления в списке и на кольце, фокус и шаг');

 click(b,'#copy');await new Promise(setImmediate);
 assert.equal(b.effects.copies.length,1);assert.match(b.effects.copies[0],/Отдых и восстановление: средний ответ 2 из 4 \(2 из 2 ответов\)\./);assert.match(b.effects.copies[0],/Радость и интерес к жизни: недостаточно ответов\./);assert.match(b.effects.copies[0],/Мой фокус: Безопасность и устойчивость\./);assert.match(b.effects.copies[0],/Мой небольшой шаг: Составить посильный план на завтра\./);
 click(b,'#discuss');assert(b.q('#discuss-dialog').open);assert.match(b.q('#discuss-dialog').textContent,/не отправляется автоматически/);assert.equal(b.effects.copies.length,1);
 ok('Копирование по нажатию; «Обсудить со специалистом» открывает окно без отправки');

 click(b,'#share');assert(b.q('#include-step-row').hidden);assert.match(b.q('#share-preview').textContent,/Ответы, включённые в ссылку:/);assert.match(b.q('#share-preview').textContent,/12\. Было ли в ваших днях что-то, чего вы ждали с интересом\? — Затрудняюсь ответить/);
 assert(b.q('#link-output').hidden);click(b,'#create-link');
 const link=b.q('#result-link').value;assert.match(link,/#needs-v1=/);assert.equal(b.w.location.hash,'');assert(!b.q('#link-output').hidden);
 const c=fresh(link);
 assert(!c.q('#result').hidden);assert.equal(c.q('#focus-title').textContent,'Безопасность и устойчивость');assert.equal(c.q('#step-title').textContent,b.q('#step-title').textContent);assert.equal(c.q('#values-list').textContent,b.q('#values-list').textContent);assert.equal(c.all('.ring-wedge').length,9);
 assert.equal(c.effects.writes,0);assert.equal(c.w.localStorage.length,0);
 click(b,'#copy-link');await new Promise(setImmediate);assert.equal(b.effects.copies.at(-1),link);
 ok('Ссылка восстанавливает тот же результат в независимой среде, ничего не пишется');

 const encode=d=>Buffer.from(JSON.stringify(d)).toString('base64url');
 const good={version:1,id:'existing-needs',answers:[0,1,2,3,4,0,1,2,3,4,'skip','skip'],focusDomain:null,chosenStep:null};
 const okLink=fresh('https://client.example/interactive/needs-checkup/#needs-v1='+encode(good));assert(!okLink.q('#result').hidden);assert.equal(okLink.q('#focus-title').textContent,'Можно пока не выбирать');assert.equal(okLink.q('#step-title').textContent,'Шаг можно выбрать позже');assert.equal(okLink.q('#edit-step').textContent,'Сначала выбрать направление');assert.equal(okLink.q('#ring-title').textContent,'Ваши ответы');
 const own=fresh('https://client.example/interactive/needs-checkup/#needs-v1='+encode({...good,focusDomain:2,customStep:'Позвонить сестре'}));assert.equal(own.q('#step-title').textContent,'Позвонить сестре');
 const badCases=['bad','x'.repeat(16001),encode({...good,version:2}),encode({...good,id:'99'}),encode({...good,answers:[]}),encode({...good,answers:[...good.answers.slice(0,11),5]}),encode({...good,focusDomain:6}),encode({...good,focusDomain:null,chosenStep:1}),encode({...good,focusDomain:0,chosenStep:3}),encode({...good,customStep:'шаг без направления'}),encode({...good,focusDomain:0,customStep:''}),encode({...good,focusDomain:0,customStep:'x'.repeat(151)}),encode({...good,focusDomain:0,customStep:5}),encode({...good,focusDomain:0,chosenStep:1,customStep:'и то и другое'}),encode({...good,focusDomain:0,customStep:'с\nпереносом'})];
 for(const raw of badCases){const x=fresh('https://client.example/interactive/needs-checkup/#needs-v1='+raw);assert(!x.q('#chat').hidden);assert.match(x.q('#notice').textContent,/Не удалось/);}
 assert.match(fresh('https://client.example/interactive/needs-checkup/#needs-v2=abc').q('#notice').textContent,/Не удалось/);
 ok('Проверка версии, ID, ответов, фокуса, шага и своего шага во входящем снимке');

 // свой шаг
 const s=fresh();await answerAll(s);await pickOpt(s,'Близость и поддержка');
 click(s,'#custom-save');assert.equal(stageText(s),'Выбор');
 s.q('#custom-step').value='   ';click(s,'#custom-save');assert.equal(stageText(s),'Выбор');
 s.q('#custom-step').value='  <img src=x onerror=alert(1)>   вечером  ';click(s,'#custom-save');
 assert(!s.q('#result').hidden);assert.equal(s.q('#messages img'),null);
 assert.equal(s.q('#step-title').textContent,'<img src=x onerror=alert(1)> вечером');assert.equal(s.q('.step-card img'),null);assert.equal(s.q('#edit-step').textContent,'Изменить шаг');
 click(s,'#copy');await new Promise(setImmediate);assert.match(s.effects.copies[0],/Мой небольшой шаг: <img src=x onerror=alert\(1\)> вечером/);
 click(s,'#share');assert(!s.q('#include-step-row').hidden);assert(!s.q('#include-step').checked);assert.doesNotMatch(s.q('#share-preview').textContent,/вечером/);
 click(s,'#create-link');const plain=fresh(s.q('#result-link').value);assert.equal(plain.q('#focus-title').textContent,'Близость и поддержка');assert.equal(plain.q('#step-title').textContent,'Шаг можно выбрать позже');
 s.q('#include-step').checked=true;s.q('#include-step').dispatchEvent(new s.w.Event('change'));assert(s.q('#link-output').hidden);assert.match(s.q('#share-preview').textContent,/вечером/);
 click(s,'#create-link');const withOwn=fresh(s.q('#result-link').value);assert.equal(withOwn.q('#step-title').textContent,'<img src=x onerror=alert(1)> вечером');assert.equal(withOwn.q('.step-card img'),null);
 s.q('#share-dialog').close();click(s,'#edit-step');assert.equal(s.q('#custom-step').value,'<img src=x onerror=alert(1)> вечером');
 await pickOpt(s,'Написать человеку, с которым комфортно.');assert.equal(s.q('#step-title').textContent,'Написать человеку, с которым комфортно.');
 click(s,'#edit-step');s.q('#custom-step').value='Новый';s.q('#custom-step').dispatchEvent(new s.w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));assert.equal(s.q('#step-title').textContent,'Новый');
 click(s,'#edit-focus');await pickOpt(s,'Отдых и восстановление');assert.equal(stageText(s),'Выбор');assert.equal(s.q('#custom-step').value,'');
 ok('Свой шаг: пробелы и пустое не принимаются, текст выводится безопасно, в ссылку попадает только по галочке, правка и замена готовым, сброс при смене направления');

 // правка направления и шага из результата
 click(b,'#edit-focus');assert(!b.q('#chat').hidden);assert.equal(stageText(b),'Выбор');assert.equal(lastBot(b),'Чему хочется уделить внимание?');
 await pickOpt(b,'Радость и интерес к жизни');assert.equal(lastBot(b),'Какой небольшой шаг вам подходит?');assert(opts(b).every(l=>!l.querySelector('input').checked));
 await alt(b,'Пока без шага');assert(!b.q('#result').hidden);assert.equal(b.q('#focus-title').textContent,'Радость и интерес к жизни');assert.match(b.q('#focus-copy').textContent,/^По ответам пока недостаточно информации/);assert.equal(b.q('#step-title').textContent,'Шаг можно выбрать позже');assert.equal(b.q('#edit-step').textContent,'Выбрать шаг');
 click(b,'#edit-step');await pickOpt(b,'Вернуться к приятному занятию.');assert.equal(b.q('#step-title').textContent,'Вернуться к приятному занятию.');
 click(b,'#edit-focus');await pickOpt(b,'Радость и интерес к жизни');assert(!b.q('#result').hidden);assert.equal(b.q('#step-title').textContent,'Вернуться к приятному занятию.');
 click(b,'#edit-focus');await alt(b,'Пока не выбирать');assert(!b.q('#result').hidden);assert.equal(b.q('#focus-title').textContent,'Можно пока не выбирать');assert(b.q('#focus-copy').hidden);assert.equal(b.q('#step-title').textContent,'Шаг можно выбрать позже');assert.equal(b.q('#reflection-question').textContent,'Какое небольшое изменение сделало бы ближайшие дни чуть комфортнее для вас?');
 assert(!rows.some(r=>b.q('#values-list').contains(r)&&r.classList.contains('is-strong')));assert(b.all('.ring-domain').every(g=>!g.classList.contains('is-active')));
 click(b,'#copy');await new Promise(setImmediate);assert.doesNotMatch(b.effects.copies.at(-1),/Мой фокус|Мой небольшой шаг/);
 click(b,'#edit-focus');click(b,'#nav-back');assert(!b.q('#result').hidden);
 ok('Правка направления и шага из результата, сброс шага при смене, отмена кнопкой «Назад»');

 // просмотр и правка ответов
 click(b,'#review');assert(!b.q('#review-view').hidden);assert.equal(b.all('#review-list .review-row').length,7);
 const rb=b.all('#review-list button');assert.equal(rb[0].textContent,'Почти всегда · изменить');assert.match(b.all('#review-list .review-row')[0].textContent,/Получалось ли делать паузу/);assert.equal(b.all('#review-list .review-row h3')[0].textContent,'Отдых и восстановление');
 rb[0].click();assert(!b.q('#chat').hidden);
 await pickOpt(b,'Почти никогда');assert(!b.q('#review-view').hidden);
 assert.match(b.all('#review-list button')[0].textContent,/Почти никогда · изменить/);
 click(b,'#back-result');assert(!b.q('#result').hidden);assert.match(b.q('#values-list .value-row').textContent,/Хватает редко/);
 click(b,'#review');b.all('#review-list button')[0].click();click(b,'#nav-back');assert(!b.q('#review-view').hidden);
 click(b,'#nav-back');assert(!b.q('#result').hidden);
 ok('Просмотр ответов: правка, пересчёт, возврат на просмотр и на результат');

 click(b,'#nav-back');assert(!b.q('#chat').hidden);assert.equal(stageText(b),'Выбор');

 const r=fresh();await answerAll(r);await alt(r,'Пока не выбирать');assert(!r.q('#result').hidden);
 click(r,'#restart');assert(r.q('#restart-dialog').open);click(r,'#cancel-restart');assert(!r.q('#result').hidden);
 click(r,'#restart');click(r,'#confirm-restart');
 assert(!r.q('#chat').hidden);assert(r.q('#nav-back').hidden);assert(!r.q('#first-note').hidden);assert.equal(stageText(r),'Вопрос 1 из 12');assert.equal(users(r).length,0);assert.equal(r.q('#progress-fill').style.width,'0%');assert.deepEqual(pathState(r),['current','todo','todo','todo','todo','todo','todo','todo']);
 await answerAll(r);assert.equal(optText(opts(r)[0]),'Отдых и восстановление');assert(opts(r).every(l=>!l.querySelector('input').checked));
 ok('Сброс с подтверждением и отменой; после сброса диалог и путь начинаются заново');

 const f=fresh();await answerAll(f);await alt(f,'Пока не выбирать');assert(!f.q('#result').hidden);
 f.w.navigator.clipboard.writeText=async()=>{throw Error('denied')};
 click(f,'#copy');await new Promise(setImmediate);assert(f.q('#export-dialog').open);assert.match(f.q('#export-text').value,/Чекап потребностей/);
 f.q('#export-dialog').close();click(f,'#share');click(f,'#create-link');click(f,'#copy-link');await new Promise(setImmediate);assert.match(f.q('#share-status').textContent,/вручную/);
 const local=fresh('file:///tmp/needs-checkup.html');await answerAll(local);await alt(local,'Пока не выбирать');click(local,'#share');assert(local.q('#create-link').disabled);assert.match(local.q('#share-status').textContent,/разместите/);
 ok('Ручной запасной вариант копирования текста и ссылки; честное ограничение ссылки для file://');

 assert(!/innerHTML|insertAdjacentHTML|outerHTML|document\.write|eval\(/.test(script));
 console.log('PASS: DOM-сценарии (happy-dom). Это не проверка визуальной вёрстки или реального браузера.');
}catch(e){console.error(e);process.exitCode=1;}
