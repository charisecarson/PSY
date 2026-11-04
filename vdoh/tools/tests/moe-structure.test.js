const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const harness = require('./helpers/app-dom.cjs');
const start = (path = '/moe/', storage = {}) => harness({ url: 'https://vdoh.test' + path, storage, initial: true });
const json = h => Object.fromEntries(h.store);
const clickLink = (h, path) => h.click(`[data-moe="${path}"]`);

test('Six sections stay present and home contains no diary or private content', () => {
  const storage = { 'vdoh-diary': '{"2026-01-01":{"n":"PRIVATE"}}', 'vdoh-future':'[{"t":1,"at":9999999999999,"text":"SEALED"}]' };
  const h = start('/moe/', storage);
  assert.equal(h.document.querySelectorAll('#minePage nav .mine-nav').length,6);
  assert.doesNotMatch(h.document.querySelector('#minePage').textContent,/PRIVATE|SEALED|undefined/);
  assert.deepEqual(json(h), storage);
});

test('Direct nested paths preserve canonical and noindex, Back/Forward restore real sections', () => {
  const h=start(); clickLink(h,'/moe/notes/'); h.click('[data-new-note]');
  assert.equal(h.context.location.pathname,'/moe/notes/new/');
  h.history.back(); assert.equal(h.document.querySelector('#minePage h1').textContent,'Заметки');
  h.history.forward(); assert.ok(h.document.querySelector('#mineNote'));
  const direct=start('/moe/saved/plan_/edit/', {'vdoh-plan-hard':'{"t":1,"signs":["old"]}'});
  assert.equal(direct.document.querySelector('[data-editor-list="signs"] input').value,'old');
  assert.equal(direct.document.querySelector('link[rel=canonical]').href,'https://vdoh.test/moe/saved/plan_/edit/');
  assert.equal(direct.document.querySelector('meta[name=robots]').content,'noindex,follow');
});

test('Notes draft survives restart, does not touch diary, empty note does not delete saved material', () => {
  const original='{"2026-01-01":{"n":"diary"}}';
  const h=start('/moe/notes/new/', {'vdoh-diary':original});
  h.input('#mineNote','first\n<script>private</script>');
  assert.equal(h.store.get('vdoh-notes'),undefined);
  const restored=start('/moe/notes/new/',json(h));
  assert.equal(restored.document.querySelector('#mineNote').value,'first\n<script>private</script>');
  restored.click('[data-editor-save]');
  const notes=JSON.parse(restored.store.get('vdoh-notes'));
  assert.equal(notes.length,1); assert.equal(restored.store.get('vdoh-diary'),original);
  assert.equal(restored.document.querySelector('#minePage script'),null);
  assert.equal(JSON.parse(restored.store.get('vdoh-drafts'))['note-new'],undefined);
  clickLink(restored,`/moe/notes/${notes[0].id}/edit/`); restored.input('#mineNote',''); restored.click('[data-editor-save]');
  assert.equal(JSON.parse(restored.store.get('vdoh-notes'))[0].text,notes[0].text);
});

test('Plan edits persist in draft, preserve done flags and imported items, explicit deletion discards only draft', () => {
  const material={t:1,mood:'ровно',items:Array.from({length:6},(_,i)=>({t:'item'+i,done:i%2===0}))};
  const h=start('/moe/saved/pleasant_/edit/',{'vdoh-plan':JSON.stringify(material)});
  h.input('[data-editor-list="items"] input','changed');
  assert.deepEqual(JSON.parse(h.store.get('vdoh-plan')),material);
  const r=start('/moe/saved/pleasant_/edit/',json(h));
  assert.equal(r.document.querySelectorAll('[data-editor-list="items"] input').length,6);
  assert.equal(r.document.querySelector('[data-editor-list="items"] input').value,'changed');
  r.click('[data-editor-add="items"]');r.input(r.document.querySelector('[data-editor-list="items"]').lastElementChild.querySelector('input'),'new');
  r.click('[data-editor-save]');const saved=JSON.parse(r.store.get('vdoh-plan'));
  assert.equal(saved.items.length,7);assert.equal(saved.items[0].done,true);assert.equal(saved.items[1].done,false);assert.equal(saved.items[6].done,false);
  clickLink(r,'/moe/saved/pleasant_/edit/');r.input('[data-editor-list="items"] input','discard');r.click('[data-mine-back]');r.click('[data-discard-draft]');
  assert.equal(JSON.parse(r.store.get('vdoh-plan')).items[0].t,'changed');
});

test('Hard plan and support edit every old field without overwriting before save', () => {
  for(const [group,key,material] of [['plan_','vdoh-plan-hard',{t:1,signs:['a'],self:['b'],people:['c'],pros:['d'],safe:['e'],why:'reason'}],['support_','vdoh-support',{t:1,people:['a'],places:['b'],acts:['c'],things:['d']}]]){
    const h=start(`/moe/saved/${group}/edit/`,{[key]:JSON.stringify(material)});
    assert.equal(h.document.querySelectorAll('[data-editor-list] input').length,group==='plan_'?5:4);
    h.input('[data-editor-list="people"] input','updated');h.click('[data-editor-save]');
    assert.equal(JSON.parse(h.store.get(key)).people[0],'updated');
    assert.equal(JSON.parse(h.store.get(key))[group==='plan_'?'self':'places'][0],'b');
  }
});

test('Failed localStorage write preserves old note and current editor and never reports saved', () => {
  const h=start('/moe/notes/new/');h.input('#mineNote','keep me');
  h.context.localStorage.setItem=()=>{throw Error('QuotaExceededError')};h.click('[data-editor-save]');
  assert.equal(h.document.querySelector('#mineNote').value,'keep me');assert.equal(h.store.get('vdoh-notes'),undefined);
  assert.doesNotMatch(h.document.querySelector('#toast').textContent,/^Сохранено/);
});

test('Sealed letters expose no text or delete action before exact opening time', () => {
  const list=[{t:1,at:Date.now()+60000,text:'SEALED'},{t:2,at:1,text:'OPEN\nTEXT'}];
  const h=start('/moe/saved/future_/',{'vdoh-future':JSON.stringify(list)});
  const links=[...h.document.querySelectorAll('#minePage [data-moe]')];
  assert.match(links[0].textContent,/Можно вернуться/);
  links[1].click();h.flush();
  assert.doesNotMatch(h.document.querySelector('#minePage').textContent,/SEALED/);
  assert.equal(h.document.querySelector('[data-delete]'),null);
  h.history.back();h.document.querySelector('[data-moe]').click();h.flush();
  assert.match(h.document.querySelector('#minePage').textContent,/OPEN\nTEXT/);assert.ok(h.document.querySelector('[data-delete]'));
});

test('Deleting last good record keeps empty group and Undo restores original data and counts', () => {
  const storage={'vdoh-good':'[{"t":1,"items":["one","two"]}]'};const h=start('/moe/saved/good3_/',storage);
  h.click('[data-remove]');assert.equal(h.context.location.pathname,'/moe/saved/good3_/');assert.match(h.document.querySelector('#minePage').textContent,/Пока нет/);
  h.click('#toast button');assert.equal(h.store.get('vdoh-good'),storage['vdoh-good']);
  h.click('[data-mine-back]');assert.match(h.document.querySelector('[data-moe="/moe/saved/good3_/"]').textContent,/1/);
});

test('Good pagination and all other imported collections remain accessible beyond former display limits', () => {
  const good=Array.from({length:95},(_,i)=>({t:i+1,items:['entry'+i]}));const h=start('/moe/saved/good3_/',{'vdoh-good':JSON.stringify(good)});
  assert.equal(h.document.querySelectorAll('[data-remove]').length,10);
  while(h.document.querySelector('[data-good-more]'))h.click('[data-good-more]');
  assert.equal(h.document.querySelectorAll('[data-remove]').length,95);
  const values=Array.from({length:15},(_,i)=>({t:i+1,v:[1,2,3,4,5],sphere:'Близкие',step:''}));const v=start('/moe/saved/values/',{'vdoh-values':JSON.stringify(values)});
  assert.equal(v.document.querySelectorAll('[data-moe^="/moe/saved/values/"]').length,15);
  assert.match(v.document.querySelector('#minePage').textContent,/Шаг не указан/);
});

test('Purchase and fund undo are atomic and zero-sum legacy tasks have their own group', () => {
  const list=[{what:'buy',sum:100,until:1},{what:'task',sum:0,until:2}];const h=start('/moe/saved/wave/',{'vdoh-deferred':JSON.stringify(list),'vdoh-fund':'50'});
  assert.doesNotMatch(h.document.querySelector('#minePage').textContent,/task/);h.click('[data-purchase][data-skip="1"]');
  assert.equal(h.store.get('vdoh-fund'),'150');assert.equal(JSON.parse(h.store.get('vdoh-deferred')).length,1);
  h.click('#toast button');assert.equal(h.store.get('vdoh-fund'),'50');assert.deepEqual(JSON.parse(h.store.get('vdoh-deferred')),list);
  h.click('[data-mine-back]');assert.ok(h.document.querySelector('[data-moe="/moe/saved/tasks/"]'));
});

test('Thought detail shows all saved fields safely and deletion cancellation keeps data', async () => {
  const item={t:1,sit:'s',th:'thought',feel:'f',before:4,after:2,pro:'PRO',con:'CON',bal:'BAL'};
  const h=start('/moe/saved/thoughts/',{'vdoh-thoughts':JSON.stringify([item])});h.document.querySelector('[data-moe]').click();h.flush();
  for(const t of ['PRO','CON','BAL','Сила чувства до','Сила чувства после'])assert.ok(h.document.querySelector('#minePage').textContent.includes(t));
  h.click('[data-delete]');await h.answer(false);assert.deepEqual(JSON.parse(h.store.get('vdoh-thoughts')),[item]);
});

test('Thought detail shows belief and patterns of a new record and ignores an empty pattern list', () => {
  const item={t:1,th:'thought',belief:8,belief2:3,dist:['Ярлык','Катастрофа'],bal:'BAL'},empty={t:2,th:'two',belief:5,belief2:5,dist:[]};
  const h=start('/moe/saved/thoughts/',{'vdoh-thoughts':JSON.stringify([item,empty])});
  h.document.querySelectorAll('[data-moe]')[0].click();h.flush();
  const first=h.document.querySelector('#minePage').textContent;
  assert.ok(first.includes('Вера в мысль до'));assert.ok(!first.includes('Шаблоны мышления'));
  h.click('[data-mine-back]');h.document.querySelectorAll('[data-moe]')[1].click();h.flush();
  const text=h.document.querySelector('#minePage').textContent;
  for(const t of ['Вера в мысль до','Вера в мысль после','Шаблоны мышления','Ярлык','Катастрофа'])assert.ok(text.includes(t),t);
  assert.equal(h.errors.length,0,String(h.errors));
});

test('History groups include all records, show latest three and comparison forbids duplicate selection', () => {
  const h=start('/moe/history/',{'vdoh-results':JSON.stringify({anxiety:[{t:1,v:2},{t:2,v:3},{t:3,v:4},{t:4,v:5}]})});
  assert.equal(h.document.querySelectorAll('details [data-moe]').length,1);
  clickLink(h,'/moe/history/anxiety/compare/');assert.match(h.document.querySelector('[data-comparison]').textContent,/Балл вырос на 1/);
  assert.equal([...h.document.querySelectorAll('[data-compare] option')].filter(x=>x.disabled).length,2);
});

test('Favorites activate home shelf and practice exit returns to exact saved group', () => {
  const h=start('/moe/',{'vdoh-fav':'["exhale"]','vdoh-voice':'["hello"]'});clickLink(h,'/#practices');
  assert.equal(h.document.querySelector('[data-shelf="fav"]').getAttribute('aria-selected'),'true');h.history.back();
  clickLink(h,'/moe/saved/');clickLink(h,'/moe/saved/voice/');h.click('[data-launch]');h.context.appTest.closeSheet();
  assert.equal(h.context.location.pathname,'/moe/saved/voice/');assert.equal(h.document.querySelector('#minePage h1').textContent,'Фразы поддержки');
});

test('Personal generated routes are offline, noindex and excluded from sitemap', () => {
  for(const path of ['diary','history','saved','notes','data','saved/plan_/edit']){
    const html=fs.readFileSync(`moe/${path}/index.html`,'utf8');assert.match(html,/name="robots" content="noindex,follow"/);assert.doesNotMatch(html,/Seed thought|PRIVATE/);
  }
  assert.doesNotMatch(fs.readFileSync('sitemap.xml','utf8'),/\/moe\//);
});

test('Full phrase collection requires consent; cancellation and quota keep existing records and save control', async () => {
  const phrases=Array.from({length:22},(_,i)=>'phrase'+i);
  const h=start('/moe/saved/voice/',{'vdoh-voice':JSON.stringify(phrases)});h.click('[data-launch]');h.click('[data-go]');
  h.input('#criticField','critical');h.input('#sheetBody .sl-in','5');h.click('#sheetBody [data-next]');for(let i=0;i<3;i++)h.click('#sheetBody [data-next]');h.input('#friendField','new phrase');h.click('#sheetBody [data-next]');h.timed();
  h.click('#sheetBody [data-save]');await h.answer(false);assert.deepEqual(JSON.parse(h.store.get('vdoh-voice')),phrases);assert.equal(h.document.querySelector('#sheetBody [data-save]').disabled,false);
  const set=h.context.localStorage.setItem;h.context.localStorage.setItem=()=>{throw Error('quota')};h.click('#sheetBody [data-save]');await h.answer(true);assert.deepEqual(JSON.parse(h.store.get('vdoh-voice')),phrases);assert.equal(h.document.querySelector('#sheetBody [data-save]').disabled,false);
  h.context.localStorage.setItem=set;h.click('#sheetBody [data-save]');await h.answer(true);const saved=JSON.parse(h.store.get('vdoh-voice'));assert.equal(saved.length,22);assert.equal(saved[0],'new phrase');assert.equal(saved.includes('phrase21'),false);
});

test('Draw limit preserves current canvas and requires choosing exactly one old drawing', async () => {
  const drawings=Array.from({length:8},(_,i)=>({t:i+1,img:'data:image/png;base64,AA=='}));const h=start('/moe/saved/draw_',{'vdoh-drawings':JSON.stringify(drawings)});h.context.appTest.openPractice('draw',{start:true});
  const canvas=h.document.querySelector('#sheetBody canvas');h.click('#sheetBody [data-save]');assert.equal(h.document.querySelector('#sheetBody canvas'),canvas);assert.equal(h.document.querySelectorAll('[data-drawing-remove]').length,8);
  h.click('[data-drawing-remove="2"]');await h.answer(false);assert.deepEqual(JSON.parse(h.store.get('vdoh-drawings')),drawings);
  h.click('[data-drawing-remove="2"]');await h.answer(true);const saved=JSON.parse(h.store.get('vdoh-drawings'));assert.equal(saved.length,8);assert.equal(saved.some(x=>x.t===3),false);assert.equal(h.document.querySelector('#sheetBody [data-save]').disabled,true);
});

async function importFile(h,data) {
  const input=h.document.querySelector('[data-file]');input.files=[new Blob([JSON.stringify(data)])];input.dispatchEvent(new h.context.window.Event('change'));await new Promise(resolve=>setImmediate(resolve));
}

test('Import validates all entries before writing; cancellation and transaction failure retain originals', async () => {
  const originals={'vdoh-voice':'["old"]','vdoh-fund':'12','vdoh-diary':'{"2026-01-01":{"n":"kept"}}'};
  const h=start('/moe/data/',originals);const bad={app:'vdoh',v:1,t:1,items:{'vdoh-voice':'["new"]','vdoh-plan':'{"items":"corrupt"}'}};await importFile(h,bad);assert.deepEqual(json(h),originals);
  const valid={app:'vdoh',v:1,t:1,items:{'vdoh-voice':'["new"]','vdoh-fund':'30','vdoh-drafts':'{"plan_":{"v":1,"t":2,"value":{"signs":["draft"]}}}'}};
  await importFile(h,valid);await h.answer(false);assert.deepEqual(json(h),originals);
  const write=h.context.localStorage.setItem;h.context.localStorage.setItem=(k,v)=>{if(k==='vdoh-fund' && v==='30')throw Error('quota');write(k,v)};await importFile(h,valid);await h.answer(true);assert.deepEqual(json(h),originals);
  h.context.localStorage.setItem=write;await importFile(h,valid);await h.answer(true);assert.equal(h.store.get('vdoh-voice'),'["new"]');assert.equal(h.store.get('vdoh-diary'),originals['vdoh-diary']);assert.ok(JSON.parse(h.store.get('vdoh-drafts')).plan_);
});

test('Wipe preserves other origin data, sessions, caches, service workers and databases', async () => {
  const h=start('/moe/data/',{'vdoh-voice':'["old"]',other:'untouched'}),sessions=new Map([['vdoh-draft','yes'],['other','keep']]),deleted=[],unregistered=[];
  h.context.sessionStorage={get length(){return sessions.size},key:i=>[...sessions.keys()][i],removeItem:k=>sessions.delete(k)};
  h.context.caches=h.context.window.caches={keys:async()=>['vdoh-v62','other-app'],delete:async k=>deleted.push(k)};
  h.context.navigator.serviceWorker={getRegistrations:async()=>[{active:{scriptURL:'https://vdoh.test/sw.js'},unregister:async()=>unregistered.push('vdoh')},{active:{scriptURL:'https://vdoh.test/other/sw.js'},unregister:async()=>unregistered.push('other')}]};
  h.context.location.replace=()=>{};h.click('[data-wipe]');assert.equal(h.document.querySelector('.confirm [data-confirm-ok]').textContent,'Стереть всё');await h.answer(true);
  assert.equal(h.store.get('other'),'untouched');assert.equal(h.store.get('vdoh-voice'),undefined);assert.deepEqual(deleted,['vdoh-v62']);assert.deepEqual(unregistered,['vdoh']);assert.equal(sessions.get('other'),'keep');
});

test('Export cancellation never reports success', async () => {
  const h=start('/moe/data/');h.context.window.showSaveFilePicker=async()=>{const e=Error();e.name='AbortError';throw e};h.click('[data-export]');await new Promise(resolve=>setImmediate(resolve));assert.doesNotMatch(h.document.querySelector('#toast').textContent,/Файл сохранён/);
});

test('Undo preserves imported identical records and only restores once', () => {
  const h=start('/moe/saved/voice/',{'vdoh-voice':'["same","same"]'});h.click('[data-remove]');const undo=h.document.querySelector('#toast button');undo.click();h.flush();assert.equal(h.store.get('vdoh-voice'),'["same","same"]');undo.click();h.flush();assert.equal(h.store.get('vdoh-voice'),'["same","same"]');
});
