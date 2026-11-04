const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');
const start = (path = '/moe/', storage = {}) => harness({url:'https://vdoh.test'+path,storage,initial:true});
const failWrites = h => {const write=h.context.localStorage.setItem;h.context.localStorage.setItem=()=>{throw Error('QuotaExceededError')};return ()=>h.context.localStorage.setItem=write;};
const storageEvent = (h,key) => {const e=new h.context.window.Event('storage');e.key=key;h.context.window.dispatchEvent(e);h.flush();};
async function importFile(h,items) {
  const input=h.document.querySelector('[data-file]');input.files=[new Blob([JSON.stringify({app:'vdoh',v:1,items})])];
  input.dispatchEvent(new h.context.window.Event('change'));await h.settle();if(h.document.querySelector('.confirm'))await h.answer(true);
}

test('failed note draft blocks internal Back and cancellation retains latest text',()=>{
  const h=start('/moe/notes/new/');h.input('#mineNote','old');failWrites(h);h.input('#mineNote','latest');h.click('[data-mine-back]');
  assert.ok(h.document.querySelector('.diary-exit [role="dialog"]'));
  assert.equal(h.context.location.pathname,'/moe/notes/new/');h.click('[data-diary-stay]');
  assert.equal(h.document.querySelector('#mineNote').value,'latest');assert.match(h.store.get('vdoh-drafts'),/old/);
});

test('explicit discard after failed draft can leave even while storage is blocked',()=>{
  const h=start('/moe/notes/');h.click('[data-new-note]');failWrites(h);h.input('#mineNote','latest');h.click('[data-mine-back]');
  assert.ok(h.document.querySelector('[data-diary-leave]'));h.click('[data-diary-leave]');assert.equal(h.context.location.pathname,'/moe/notes/');
});

test('failed material draft protects native Back and successful retry releases guard',()=>{
  const h=start('/moe/saved/plan_/',{'vdoh-plan-hard':'{"signs":["old"]}'});h.click('[data-moe$="/edit/"]');
  const restore=failWrites(h);h.input('[data-editor-list="signs"] input','latest');h.history.back();
  assert.equal(h.context.location.pathname,'/moe/saved/plan_/edit/');assert.ok(h.document.querySelector('[data-diary-stay]'));
  h.click('[data-diary-stay]');assert.equal(h.document.querySelector('[data-editor-list="signs"] input').value,'latest');
  restore();h.input('[data-editor-list="signs"] input','saved latest');h.click('[data-mine-back]');
  assert.equal(h.context.location.pathname,'/moe/saved/plan_/');assert.equal(!!h.document.querySelector('.diary-exit [role="dialog"]'),false);
});

test('failed note draft protects reload and a storage event does not replace its editor',()=>{
  const h=start('/moe/notes/new/');failWrites(h);h.input('#mineNote','latest');
  const e=new h.context.window.Event('beforeunload',{cancelable:true});h.context.window.dispatchEvent(e);assert.equal(e.defaultPrevented,true);
  h.store.set('vdoh-fav','["exhale"]');storageEvent(h,'vdoh-fav');assert.equal(h.document.querySelector('#mineNote').value,'latest');
});

test('failed note draft guards menu navigation and retains input after cancel',()=>{
  const h=start('/moe/notes/new/');failWrites(h);h.input('#mineNote','latest');h.click('#burger');
  h.click('#menu a[href="#practices"]');assert.ok(h.document.querySelector('[data-diary-stay]'));h.click('[data-diary-stay]');
  assert.equal(h.document.querySelector('#mineNote').value,'latest');assert.equal(h.context.location.pathname,'/moe/notes/new/');
});

for(const [label,key,value] of [
  ['plan draft','vdoh-drafts',{plan_:{value:{signs:'bad'}}}],
  ['evening','vdoh-evenings',[{t:1,done:'bad'}]],
  ['unknown test','vdoh-results',{constructor:[{t:1,v:2}]}],
  ['unknown draft','vdoh-drafts',{unknown:{value:{}}}],
  ['hidden prototype id','vdoh-hidden',['constructor']],
  ['invalid diary fields','vdoh-diary',{'2026-01-01':{m:9}}],
  ['invalid value score','vdoh-values',[{t:1,v:[1,2,99],step:'test'}]]
])test(`import rejects ${label} before replacing any existing data`,async()=>{
  const original={'vdoh-voice':'["keep"]'};const h=start('/moe/data/',original);
  await importFile(h,{'vdoh-voice':'["replace"]',[key]:JSON.stringify(value)});
  assert.deepEqual(Object.fromEntries(h.store),original);assert.match(h.document.querySelector('#toast').textContent,/не удалось|поврежд|некоррект/i);
});

test('legacy import accepts optional missing fields and keeps every old list item',async()=>{
  const h=start('/moe/data/');const items={
    'vdoh-plan-hard':'{"signs":["old"],"why":"keep"}',
    'vdoh-evenings':'[{"t":1}]',
    'vdoh-drafts':'{"plan_":{"value":{"signs":["draft"]}}}',
    'vdoh-diary':'{"2026-01-01":{"m":-1,"s":2,"n":"old"}}',
    'vdoh-results':'{"needs":[{"t":1,"v":4}]}',
    'vdoh-voice':JSON.stringify(Array.from({length:24},(_,i)=>'phrase'+i))
  };await importFile(h,items);
  assert.equal(JSON.parse(h.store.get('vdoh-voice')).length,24);
  for(const path of ['/moe/saved/plan_/edit/','/moe/saved/evening_/','/moe/diary/','/moe/history/'])assert.doesNotThrow(()=>start(path,Object.fromEntries(h.store)));
  assert.equal(JSON.parse(h.store.get('vdoh-plan-hard')).why,'keep');
});

test('old backup with removed movement records imports the rest and skips those records',async()=>{
  const h=start('/moe/data/');
  await importFile(h,{'vdoh-voice':'["keep"]','vdoh-movement-sessions':'[{"id":"a","type":"charge","date":"2026-10-13","t":1}]','vdoh-movement-debug':'{"v":1}'});
  assert.equal(h.store.get('vdoh-voice'),'["keep"]');
  assert.equal(h.store.has('vdoh-movement-sessions'),false);assert.equal(h.store.has('vdoh-movement-debug'),false);
});

test('broken evening record stays isolated and can be deleted without removing a valid neighbor',()=>{
  const records=[{t:2,done:'bad'},{t:1,done:['valid neighbor']}];let h;
  assert.doesNotThrow(()=>{h=start('/moe/saved/evening_/',{'vdoh-evenings':JSON.stringify(records)})});
  assert.match(h.document.querySelector('#minePage').textContent,/valid neighbor/);assert.match(h.document.querySelector('#minePage').textContent,/поврежд|прочитать/i);
  h.click('[data-remove="0"]');assert.deepEqual(JSON.parse(h.store.get('vdoh-evenings')),[records[1]]);
});

test('broken plan draft can be discarded without changing the stored plan',()=>{
  const original='{"signs":["valid plan"]}';let h;
  assert.doesNotThrow(()=>{h=start('/moe/saved/plan_/edit/',{'vdoh-plan-hard':original,'vdoh-drafts':'{"plan_":{"value":{"signs":"bad"}}}'})});
  h.click('[data-discard-draft="plan_"]');assert.equal(h.store.get('vdoh-plan-hard'),original);
  assert.equal(h.document.querySelector('[data-editor-list="signs"] input').value,'valid plan');
});

test('unknown stored test key does not crash history or hide a valid test result',()=>{
  let h;assert.doesNotThrow(()=>{h=start('/moe/history/',{'vdoh-results':'{"constructor":[{"t":1,"v":2}],"anxiety":[{"t":1,"v":2}]}'})});
  assert.match(h.document.querySelector('#minePage').textContent,/Термометр тревоги/);
});

test('a damaged note is isolated and deletable while a valid note stays accessible',async()=>{
  const good={id:'safe',text:'valid note',t:1},bad={id:'bad" id',text:'damaged',t:2};let h;
  assert.doesNotThrow(()=>{h=start('/moe/notes/',{'vdoh-notes':JSON.stringify([bad,good])})});
  assert.ok(h.document.querySelector('[data-moe="/moe/notes/safe/"]'));assert.match(h.document.querySelector('#minePage').textContent,/поврежд|прочитать/i);
  h.click('[data-remove-note="0"]');await h.answer(true);assert.deepEqual(JSON.parse(h.store.get('vdoh-notes')),[good]);
});

test('a damaged body map does not prevent opening and deleting that record',async()=>{
  const h=start('/moe/saved/bodymap/',{'vdoh-bodymaps':'[{"t":1,"m":"bad"}]'});
  h.click('#minePage [data-moe^="/moe/saved/bodymap/"]');
  assert.match(h.document.querySelector('#minePage').textContent,/поврежд|прочитать/i);h.click('[data-delete]');await h.answer(true);assert.equal(h.store.get('vdoh-bodymaps'),'[]');
});

test('favorite mutation keeps a different item added in another tab before its event arrives',()=>{
  const h=harness();h.context.appTest.openPractice('box');h.store.set('vdoh-fav','["exhale"]');h.click('[data-intro-fav]');
  assert.deepEqual(JSON.parse(h.store.get('vdoh-fav')).sort(),['box','exhale']);
});

test('storage events refresh favorites without mutating other items',()=>{
  const h=harness();h.context.appTest.openPractice('exhale');h.store.set('vdoh-fav','["exhale","sigh"]');storageEvent(h,'vdoh-fav');
  assert.equal(h.document.querySelector('[data-intro-fav]').getAttribute('aria-pressed'),'true');h.click('[data-intro-fav]');
  assert.deepEqual(JSON.parse(h.store.get('vdoh-fav')),['sigh']);
});

test('failed favorite write leaves displayed and stored favorite unchanged',()=>{
  const h=harness();h.context.appTest.openPractice('exhale');failWrites(h);h.click('[data-intro-fav]');
  assert.equal(h.document.querySelector('[data-intro-fav]').getAttribute('aria-pressed'),'false');assert.equal(h.store.has('vdoh-fav'),false);
});

test('a failed list read never overwrites an unread existing favorite collection',()=>{
  const h=harness({storage:{'vdoh-fav':'["exhale"]'}});h.context.appTest.openPractice('box');
  h.context.localStorage.getItem=()=>{throw Error('SecurityError')};h.click('[data-intro-fav]');
  assert.equal(h.store.get('vdoh-fav'),'["exhale"]');assert.equal(h.document.querySelector('[data-intro-fav]').getAttribute('aria-pressed'),'false');
});

test('queued same-item additions use the visible intent and do not toggle one another off',async()=>{
  const a=harness(),b=harness(),shared=new Map();let tail=Promise.resolve();const names=[];
  for(const h of [a,b]){
    h.context.localStorage.getItem=k=>shared.get(k)||null;h.context.localStorage.setItem=(k,v)=>shared.set(k,v);
    h.context.navigator.locks={request(name,run){names.push(name);const p=tail.then(run);tail=p.catch(()=>{});return p;}};
    h.context.appTest.openPractice('exhale');
  }
  a.click('[data-intro-fav]');b.click('[data-intro-fav]');await tail;await Promise.resolve();
  assert.equal(names.length,2);assert.equal(names[0],names[1]);assert.deepEqual(JSON.parse(shared.get('vdoh-fav')),['exhale']);
});

test('restoring a hidden practice in Mine applies exactly one removal',()=>{
  const h=start('/moe/data/',{'vdoh-hidden':'["exhale"]'});h.click('[data-unhide="exhale"]');
  assert.deepEqual(JSON.parse(h.store.get('vdoh-hidden')),[]);
});

test('rejected favorite lock keeps the completion save button available for retry',async()=>{
  const h=harness();h.context.appTest.openPractice('ret',{start:true});
  for(let i=0;i<8 && h.document.querySelector('[data-next]');i++)h.click('[data-next]');
  h.click('#sheetBody [data-done]');
  h.context.navigator.locks={request:()=>Promise.reject(Error('lock denied'))};h.click('#sheetBody [data-fav]');
  await new Promise(resolve=>setImmediate(resolve));assert.equal(h.document.querySelector('#sheetBody [data-fav]').disabled,false);
  assert.equal(h.store.has('vdoh-fav'),false);
});

test('hidden success feedback waits for the queued write',async()=>{
  const h=harness();h.context.appTest.openPractice('exhale');let run;
  h.context.navigator.locks={request:(_,fn)=>new Promise(resolve=>{run=()=>resolve(fn())})};
  h.click('[data-hide]');assert.match(h.document.querySelector('[data-hide]').textContent,/Не моё/);
  run();await new Promise(resolve=>setImmediate(resolve));assert.match(h.document.querySelector('[data-hide]').textContent,/Вернуть/);
});

for(const material of [false,true])test(`closing menu with native Back preserves the dirty ${material?'material':'note'} editor`,()=>{
  const h=material?start('/moe/saved/plan_/',{'vdoh-plan-hard':'{"signs":["old"]}'}):start('/moe/notes/');
  h.click(material?'[data-moe$="/edit/"]':'[data-new-note]');
  const field=material?'[data-editor-list="signs"] input':'#mineNote';h.input(field,'saved text');failWrites(h);h.input(field,'latest unsaved');
  const original=h.document.querySelector(field);h.click('#burger');h.history.back();
  assert.equal(h.document.querySelector(field).value,'latest unsaved');assert.equal(h.document.querySelector(field)===original,true);
  assert.equal(h.document.querySelector('#burger').getAttribute('aria-expanded'),'false');
});

test('deleting one corrupted good entry preserves every byte of untouched record values',()=>{
  const records=[{t:2,items:'recoverable text'},{t:1,items:[{}]},{t:3,items:['valid']}];
  const h=start('/moe/saved/good3_/',{'vdoh-good':JSON.stringify(records)});h.click('[data-remove="1"]');
  assert.deepEqual(JSON.parse(h.store.get('vdoh-good')),[records[0],records[2]]);h.click('#toast button');
  assert.deepEqual(JSON.parse(h.store.get('vdoh-good')),records);
});

test('deleting a corrupted values entry preserves an unreadable neighboring value',async()=>{
  const records=[{t:2,v:'recoverable'},{t:1,v:[99]},{t:3,v:[1,2,3,4,5]}];
  const h=start('/moe/saved/values/',{'vdoh-values':JSON.stringify(records)});
  const links=[...h.document.querySelectorAll('#minePage [data-moe^="/moe/saved/values/"]')];links[2].click();h.flush();h.click('[data-delete]');await h.answer(true);
  assert.deepEqual(JSON.parse(h.store.get('vdoh-values')),[records[0],records[2]]);
});

test('deleting a phrase does not silently remove malformed neighboring voice records',()=>{
  const records=['remove me',{recoverable:'keep object'},'keep phrase'];
  const h=start('/moe/saved/voice/',{'vdoh-voice':JSON.stringify(records)});h.click('[data-remove="0"]');
  assert.deepEqual(JSON.parse(h.store.get('vdoh-voice')),records.slice(1));
});

for(const [group,key,value] of [
  ['plan_','vdoh-plan-hard',{signs:'recoverable text'}],
  ['pleasant_','vdoh-plan',{items:'recoverable tasks'}],
  ['support_','vdoh-support',{people:[{text:'recoverable'}]}]
])test(`damaged singleton ${group} can be removed and restored without changing unrelated data`,async()=>{
  const raw=JSON.stringify(value),notes='[{"id":"safe","text":"keep"}]',drafts='{"note-new":{"value":{"text":"keep draft"}}}';
  const h=start('/moe/saved/'+group+'/',{[key]:raw,'vdoh-notes':notes,'vdoh-drafts':drafts});
  assert.match(h.document.querySelector('#minePage').textContent,/поврежд|прочитать/i);assert.equal(h.store.get(key),raw);
  h.click('[data-delete-material]');assert.match(h.document.querySelector('.confirm p').textContent,/повреждённый материал/);await h.answer(true);assert.equal(h.store.has(key),false);assert.equal(h.store.get('vdoh-notes'),notes);assert.equal(h.store.get('vdoh-drafts'),drafts);
  h.click('#toast button');assert.equal(h.store.get(key),raw);
});

test('external hide and restore update the action advertised by an open practice',()=>{
  const h=harness();h.context.appTest.openPractice('exhale');h.store.set('vdoh-hidden','["exhale"]');storageEvent(h,'vdoh-hidden');
  assert.match(h.document.querySelector('[data-hide]').textContent,/Вернуть/);assert.equal(h.document.querySelector('[data-hide]').getAttribute('aria-pressed'),'true');
  h.click('[data-hide]');assert.deepEqual(JSON.parse(h.store.get('vdoh-hidden')),[]);
  h.store.set('vdoh-hidden','["exhale"]');storageEvent(h,'vdoh-hidden');h.store.set('vdoh-hidden','[]');storageEvent(h,'vdoh-hidden');
  assert.match(h.document.querySelector('[data-hide]').textContent,/Не моё/);assert.equal(h.document.querySelector('[data-hide]').getAttribute('aria-pressed'),'false');
});
