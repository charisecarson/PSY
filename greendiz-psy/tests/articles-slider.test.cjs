const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const script = fs.readFileSync(require('node:path').join(__dirname, '../js/articles.js'), 'utf8');
function fixture(shadow) {
  const node = () => ({events: {}, hidden: true, style: {setProperty(k,v){this[k]=v;}},
    classList: {add(){}}, addEventListener(k,fn){this.events[k]=fn;}});
  const viewport = Object.assign(node(), {clientWidth: 400, scrollWidth: 1000, scrollLeft: 0,
    scrollTo(options){this.scrollLeft=options.left;this.lastScroll=options;}});
  const track = node(), previous=node(), next=node(), controls=node(), progress=Object.assign(node(),{clientWidth:200}), thumb=Object.assign(node(),{offsetWidth:80}), status=node();
  const cards = [0,300,600].map(offset=>({getBoundingClientRect:()=>({left:offset-viewport.scrollLeft})}));
  const selectors = {'.gz-articles-viewport':viewport,'.gz-articles-track':track,'.gz-articles-controls':controls,'[data-articles-prev]':previous,'[data-articles-next]':next,'.gz-articles-progress':progress,'.gz-articles-progress-thumb':thumb,'#gz-articles-status':status};
  const section = Object.assign(node(),{dataset:{itemLabel:'Интерактив'},querySelector:s=>selectors[s],querySelectorAll:()=>cards});
  const scope={querySelector:s=>s==='#gz-articles'?section:null};
  const document=shadow?{querySelector:()=>null}:scope;
  const frames=[];
  const window=Object.assign(node(),{requestAnimationFrame:fn=>{frames.push(fn);return frames.length;},setTimeout:fn=>{fn();return 1;},clearTimeout(){}});
  if(shadow) window.GdpsyThemeScope=scope;
  vm.runInNewContext(script,{window,document});
  return {viewport,previous,next,controls,thumb,status,resize(){window.events.resize();while(frames.length)frames.shift()();},scroll(){viewport.events.scroll();while(frames.length)frames.shift()();}};
}
for (const shadow of [false,true]) test('Article carousel navigation and progress, shadow='+shadow,()=>{
  const f=fixture(shadow);
  assert.equal(f.previous.disabled,true);assert.equal(f.next.disabled,false);assert.equal(f.controls.hidden,false);
  f.next.events.click();assert.equal(f.viewport.scrollLeft,300);assert.equal(f.viewport.lastScroll.behavior,'smooth');
  f.scroll();assert.equal(f.previous.disabled,false);assert.equal(f.status.textContent,'Интерактив 2 из 3');
  f.next.events.click();f.scroll();assert.equal(f.viewport.scrollLeft,600);assert.equal(f.next.disabled,true);
  f.previous.events.click();assert.equal(f.viewport.scrollLeft,300);
  const key=key=>f.viewport.events.keydown({target:f.viewport,key,preventDefault(){}});
  key('Home');assert.equal(f.viewport.scrollLeft,0);key('End');assert.equal(f.viewport.scrollLeft,600);
  f.viewport.clientWidth=1000;f.viewport.scrollLeft=0;f.resize();assert.equal(f.controls.hidden,true);
  assert.equal(f.previous.disabled,true);assert.equal(f.next.disabled,true);assert.equal(f.thumb.style.width,'100%');
});
