const {strict:assert}=require('node:assert');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const html=fs.readFileSync(path.join(__dirname,'../../interactives/kompas-cennostej/index.html'),'utf8');
const results=[];
const ok=(name)=>{results.push(name);console.log('OK:',name);};
const visible=(p,id)=>p.locator('#'+id).isVisible();
async function skipAll(p){
 for(let i=0;i<5;i++)await p.getByRole('button',{name:'Пропустить сферу',exact:true}).click();
 await p.getByRole('button',{name:'Пока без фокуса',exact:true}).click();
 assert(await visible(p,'result'));
}
async function run(){
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/kompas-cennostej.html';
 let browser;
 try{
  const launch={headless:true};
  if(process.env.COMPASS_CHROMIUM_MODULE){
   const loaded=require(process.env.COMPASS_CHROMIUM_MODULE);const runtime=loaded.default||loaded;launch.executablePath=await runtime.executablePath();launch.args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote','--single-process','--disable-crash-reporter'];
  }
  browser=await chromium.launch(launch);
  const errors=[];
  async function fresh(url=base,options={}){
   const c=await browser.newContext(options);
   await c.addInitScript(()=>{
    window.effects={writes:0,clipboard:[]};
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(...args){window.effects.writes++;return set.apply(this,args);};
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>window.effects.clipboard.push(t)}});
   });
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
   p.on('request',req=>{assert(new URL(req.url()).origin===new URL(base).origin,'External network request');});
   await p.goto(url);return p;
  }
  const p=await fresh();
  assert.equal(await p.locator('#consent').isChecked(),false);
  await p.locator('#start').focus();await p.keyboard.press('Enter');
  assert.equal(await p.locator('#continue').isDisabled(),true);
  await skipAll(p);
  assert.equal(await p.locator('.value-row').count(),5);
  assert.equal(await p.locator('.rating').allTextContents().then(v=>v.every(x=>x==='—')),true);
  assert.equal(await visible(p,'data-actions'),false);
  await p.locator('#copy').dispatchEvent('click');
  await p.locator('#save-result').dispatchEvent('click');
  await p.locator('#share').dispatchEvent('click');
  assert.deepEqual(await p.evaluate(()=>({writes:effects.writes,clipboard:effects.clipboard,hash:location.hash,stored:localStorage.length})),{writes:0,clipboard:[],hash:'',stored:0});
  ok('Без согласия: пропуски, результат, отсутствие записи/буфера/ссылки, защита обработчиков');
  await p.locator('#restart').click();await p.keyboard.press('Escape');
  assert.equal(await visible(p,'restart-dialog'),false);
  await p.locator('#restart').click();await p.locator('#confirm-restart').click();
  assert(await visible(p,'intro'));assert.equal(await p.locator('#consent').isChecked(),false);
  ok('Диалог: Escape и возврат фокуса; подтверждённый сброс');
  await p.locator('#consent').check();await p.locator('#start').click();
  await p.locator('#controls .answer').nth(0).click();await p.locator('#controls .answer').nth(1).click();await p.locator('#controls .answer').nth(2).click();
  assert.equal(await p.locator('#controls .answer input:checked').count(),2);
  assert.match(await p.locator('.answer-item .limit-hint:not([hidden])').textContent(),/два/);
  await p.locator('#controls .answer').nth(1).click();
  await p.locator('#show-custom').click();await p.locator('#custom-value').fill('<img src=x onerror=alert(1)>');
  await p.getByRole('button',{name:'Добавить',exact:true}).click();
  await p.locator('#continue').click();await p.locator('#rating-range').focus();await p.keyboard.press('Home');await p.locator('#continue').click();
  for(let i=0;i<4;i++)await p.getByRole('button',{name:'Пропустить сферу',exact:true}).click();
  await p.locator('#controls .answer').first().click();
  await p.locator('#custom-step').fill('Мой личный шаг: 10 минут для важного.');await p.locator('#continue').click();
  assert(await visible(p,'data-actions'));assert.equal(await p.evaluate(()=>effects.writes),0);
  assert.match(await p.locator('.rating').first().textContent(),/^0/);
  assert.equal(await p.locator('#values-list img').count(),0);
  await p.locator('#save-result').click();assert.equal(await p.evaluate(()=>effects.writes),1);
  await p.locator('#copy').click();assert.match(await p.evaluate(()=>effects.clipboard.at(-1)),/Мой личный шаг/);
  ok('Выбор двух ориентиров, свой текст безопасен, ноль отличается от пропуска; согласие ничего не пишет само');
  await p.locator('#share').click();assert.equal(await visible(p,'link-output'),false);
  assert.doesNotMatch(await p.locator('#share-preview').textContent(),/Мой личный шаг/);
  await p.locator('#create-link').click();const link=await p.locator('#result-link').inputValue();
  assert(link.includes('#compass-v1='));assert.equal(await p.evaluate(()=>location.hash),'');
  const receiver=await fresh(link);assert(await visible(receiver,'result'));assert.equal(await receiver.evaluate(()=>localStorage.length),0);
  assert.equal(await visible(receiver,'data-actions'),false);
  assert.doesNotMatch(await receiver.locator('#step-title').textContent(),/Мой личный шаг/);
  assert.equal(await receiver.locator('.rating').allTextContents().then(v=>v.join('|')),await p.locator('.rating').allTextContents().then(v=>v.join('|')));
  await p.locator('#include-step').check();await p.locator('#create-link').click();const fullLink=await p.locator('#result-link').inputValue();
  const fullReceiver=await fresh(fullLink);assert.match(await fullReceiver.locator('#step-title').textContent(),/Мой личный шаг/);
  await p.locator('#copy-link').click();assert.equal(await p.evaluate(()=>effects.clipboard.at(-1)),fullLink);
  await p.keyboard.press('Escape');
  ok('Ссылка восстанавливает конкретный результат в чистом контексте; шаг только по выбору, входящий результат не сохраняется');
  await p.locator('#review').click();await p.getByRole('button',{name:'Изменить оценку',exact:true}).first().click();
  await p.locator('#rating-range').focus();await p.keyboard.press('End');await p.locator('#continue').click();await p.locator('#result').waitFor({state:'visible'});
  assert.match(await p.locator('.rating').first().textContent(),/^10/);assert.equal(await p.evaluate(()=>effects.writes),1);
  await p.reload();assert(await visible(p,'intro'));assert.equal(await p.locator('#consent').isChecked(),false);
  await p.locator('#consent').check();await p.locator('#load-saved').click();
  assert.match(await p.locator('.rating').first().textContent(),/^0/);
  await p.locator('#revoke').click();assert.equal(await p.evaluate(()=>localStorage.length),0);assert.equal(await visible(p,'data-actions'),false);
  ok('Редактирование пересчитывает результат без автозаписи; повторное открытие сохранённого и отзыв согласия с удалением');
  const blocked=await fresh();await blocked.evaluate(()=>{Storage.prototype.setItem=function(){throw Error('blocked');};});
  await blocked.locator('#consent').check();await blocked.locator('#start').click();await skipAll(blocked);await blocked.locator('#save-result').click();
  assert.match(await blocked.locator('#notice').textContent(),/Сохранить не удалось/);
  await blocked.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('blocked');}}});});
  await blocked.locator('#copy').click();assert(await visible(blocked,'export-dialog'));assert.match(await blocked.locator('#export-text').inputValue(),/КОМПАС/);
  await blocked.keyboard.press('Escape');await blocked.locator('#share').click();await blocked.locator('#create-link').click();await blocked.locator('#copy-link').click();assert.match(await blocked.locator('#share-status').textContent(),/вручную/);
  ok('Ошибки хранилища и ручной fallback копирования текста и ссылки');
  for(const suffix of ['#compass-v1=bad','#compass-v2=abc','#compass-v1='+'x'.repeat(16001)]){
   const bad=await fresh(base+suffix);assert(await visible(bad,'intro'));assert.match(await bad.locator('#notice').textContent(),/ссылк|Ссылк/);await bad.context().close();
  }
  const invalid={version:1,id:'07',answers:[],focus:null,step:''};
  const encoded=Buffer.from(JSON.stringify(invalid)).toString('base64url');
  const bad=await fresh(base+'#compass-v1='+encoded);assert(await visible(bad,'intro'));
  ok('Повреждённая, длинная, неизвестная версия и некорректная структура ссылки отклонены');
  const screenshots=process.env.COMPASS_SCREENSHOTS;
  for(const width of [320,768,1024,1440]){
   const r=await fresh(base,{viewport:{width,height:900}});
   for(const state of ['intro','question','result']){
    if(state==='question')await r.locator('#start').click();
    if(state==='result')await skipAll(r);
    assert(await r.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal overflow at '+width+'/'+state);
    if(screenshots){fs.mkdirSync(screenshots,{recursive:true});await r.screenshot({path:path.join(screenshots,width+'-'+state+'.png'),fullPage:true});}
   }
   await r.context().close();
  }
  assert(!/prefers-reduced-motion/.test(html));
  assert(!/<(?:script|link)[^>]+(?:src|href)=["']https?:/.test(html));
  assert.equal(errors.length,0,errors.join('\n'));
  ok('320/768/1024/1440: старт, вопросы и результат без горизонтального переполнения; нет внешних запросов и ошибок JS; анимация сохранена');
  console.log('PASS:',results.length,'групп сценариев');
 }finally{await browser?.close();server.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
