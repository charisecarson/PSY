const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const target=path.join(__dirname,'../js/possibility-courses.js');
function setup(){
 const events={};const viewport={clientWidth:600,scrollLeft:0,querySelectorAll:()=>[{}, {}, {}],addEventListener:(type,fn)=>{events[type]=fn},scrollTo({left}){this.scrollLeft=left;events.scroll?.()}};
 const prev={addEventListener:(type,fn)=>{prev.click=fn}},next={addEventListener:(type,fn)=>{next.click=fn}},counter={},controls={hidden:true};
 const steps=Array.from({length:3},()=>({disabled:true,attributes:{},setAttribute(name,value){this.attributes[name]=value},addEventListener(type,fn){this[type]=fn}}));
 const descriptions=Array.from({length:3},()=>({hidden:false}));
 const root={querySelectorAll:s=>s==='[data-course-step]'?steps:s==='[data-course-description]'?descriptions:[],querySelector:s=>({'[data-course-viewport]':viewport,'[data-course-prev]':prev,'[data-course-next]':next,'[data-course-counter]':counter,'[data-course-controls]':controls})[s]};
 let resize;
 vm.runInNewContext(fs.existsSync(target)?fs.readFileSync(target,'utf8'):'',{document:{querySelectorAll:()=>[root]},ResizeObserver:class{constructor(fn){resize=fn}observe(){}},window:{addEventListener(){}}});
 return {viewport,prev,next,counter,controls,steps,descriptions,events,get resize(){return resize}};
}
test('slider arrows stay within three slides and expose current position',()=>{
 const s=setup();assert.equal(s.controls.hidden,false);assert.equal(s.prev.disabled,true);assert.equal(s.counter.textContent,'1 / 3');
 s.next.click();assert.equal(s.viewport.scrollLeft,600);assert.equal(s.counter.textContent,'2 / 3');
 s.next.click();assert.equal(s.next.disabled,true);s.next.click();assert.equal(s.viewport.scrollLeft,1200);
 s.prev.click();assert.equal(s.counter.textContent,'2 / 3');
});
test('swipe scroll updates controls and keyboard navigation respects bounds',()=>{
 const s=setup();assert.equal(typeof s.events.scroll,'function');s.viewport.scrollLeft=1200;s.events.scroll();assert.equal(s.next.disabled,true);
 let prevented=false;s.events.keydown({key:'ArrowLeft',preventDefault(){prevented=true}});assert.equal(prevented,true);assert.equal(s.viewport.scrollLeft,600);
 s.events.keydown({key:'Home',preventDefault(){}});assert.equal(s.prev.disabled,true);
 s.events.keydown({key:'End',preventDefault(){}});assert.equal(s.counter.textContent,'3 / 3');
});
test('resize keeps the selected slide aligned',()=>{
 const s=setup();assert.equal(typeof s.resize,'function');s.next.click();s.viewport.clientWidth=320;s.resize();assert.equal(s.viewport.scrollLeft,320);assert.equal(s.counter.textContent,'2 / 3');
});

test('resize preserves the chosen step when scroll fires before the observer',()=>{
 const s=setup();s.next.click();
 s.viewport.clientWidth=320;s.events.scroll();s.resize();
 assert.equal(s.viewport.scrollLeft,320);
 assert.equal(s.counter.textContent,'2 / 3');
 assert.deepEqual(s.descriptions.map(d=>d.hidden),[true,false,true]);
});

test('choosing a journey step opens its illustration and explanation',()=>{
 const s=setup();
 assert.equal(s.steps[0].disabled,false);
 assert.deepEqual(s.descriptions.map(d=>d.hidden),[false,true,true]);
 s.steps[2].click();
 assert.equal(s.viewport.scrollLeft,1200);
 assert.equal(s.counter.textContent,'3 / 3');
 assert.deepEqual(s.steps.map(step=>step.attributes['aria-expanded']),['false','false','true']);
 assert.deepEqual(s.descriptions.map(d=>d.hidden),[true,true,false]);
});

test('swiping and arrow controls keep the visible step explanation in sync',()=>{
 const s=setup();s.viewport.scrollLeft=600;s.events.scroll();
 assert.deepEqual(s.steps.map(step=>step.attributes['aria-expanded']),['false','true','false']);
 assert.deepEqual(s.descriptions.map(d=>d.hidden),[true,false,true]);
 s.prev.click();
 assert.deepEqual(s.steps.map(step=>step.attributes['aria-expanded']),['true','false','false']);
 assert.deepEqual(s.descriptions.map(d=>d.hidden),[false,true,true]);
});

