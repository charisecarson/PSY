const fs = require('fs'), vm = require('vm'), assert = require('assert/strict'), path = require('path');
const {parseHTML} = require('linkedom');
const root = path.resolve(__dirname, '../../..');
function harness({ url = "https://vdoh.test/", storage = {}, initial = false, page = "index.html", realHistory = true, at, drafts = true, clock = false } = {}) {
  const {window} = parseHTML(fs.readFileSync(root+'/'+page,'utf8'));
  const raf = new Map(), timers = new Map(), micro = []; let seq = 0, now = 0; const T0 = Date.now();
  const errors = [], store = new Map(Object.entries(storage));
  window.Element.prototype.getBoundingClientRect = () => ({width:390,height:390,left:0,top:0,bottom:390});
  window.Element.prototype.animate = () => ({cancel(){},finished:Promise.resolve()});
  window.Element.prototype.scrollIntoView = () => {};
  window.Element.prototype.focus = function(){window.document.activeElement=this};
  window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, {get:(_,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});
  window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,AA==';
  const loc = {origin:'https://vdoh.test',pathname:'/',hash:'',search:'',href:'https://vdoh.test/'};
  const navigate = url => { const u = new URL(url, loc.href);Object.assign(loc,{href:u.href,pathname:u.pathname,hash:u.hash,search:u.search}) };
  navigate(url);
  const stack = [{ url: loc.href, state: null }]; let stackIndex = 0;
  const pop = () => { navigate(stack[stackIndex].url); const e = new window.Event('popstate'); e.state = stack[stackIndex].state; window.dispatchEvent(e); };
  const history = { get state() { return stack[stackIndex].state; },
    replaceState(state, _, u) { navigate(u); stack[stackIndex] = { url: loc.href, state }; },
    pushState(state, _, u) { navigate(u); stack.splice(++stackIndex); stack.push({ url: loc.href, state }); },
    go(n) { if (!realHistory) return; const next = stackIndex + n; if (next < 0 || next >= stack.length) return; stackIndex = next; pop(); },
    back() { this.go(-1); }, forward() { this.go(1); }
  };
  window.scrollTo = () => {};
  const context = {SHOW_DRAFTS:drafts,document:window.document,window,location:loc,history,
    navigator:{userActivation:{hasBeenActive:false}},localStorage:{get length(){ return store.size; },key:i=>[...store.keys()][i],getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},
    console:{log(){},error:e=>errors.push(String(e))},URL,Blob,Map,Set,Date:at ? class extends Date { constructor(...args) { super(...(args.length ? args : [at])); } static now() { return +new Date(at); } } : clock ? class extends Date { constructor(...args) { super(...(args.length ? args : [T0 + now])); } static now() { return T0 + now; } } : Date,Math,Promise,Event:window.Event,confirm:()=>{throw Error('native confirm')},Image:window.Image,
    innerWidth:390,innerHeight:844,devicePixelRatio:1,scrollY:0,scrollTo(){},matchMedia:()=>({matches:false,addEventListener(){}}),
    getComputedStyle:()=>({getPropertyValue:()=> '#000000'}),performance:{now:()=>now},
    addEventListener:window.addEventListener.bind(window),removeEventListener:window.removeEventListener.bind(window),
    IntersectionObserver:class {observe(){}disconnect(){}},ResizeObserver:class {observe(){}disconnect(){}},
    requestAnimationFrame:f=>{raf.set(++seq,f);return seq},cancelAnimationFrame:i=>raf.delete(i),queueMicrotask:f=>micro.push(f),
    setTimeout:f=>{timers.set(++seq,f);return seq},clearTimeout:i=>timers.delete(i),setInterval:f=>{timers.set(++seq,f);return seq},clearInterval:i=>timers.delete(i),
    AudioKit:{ensure:()=>false,hold(){},holdLater(){},sample:()=>Promise.reject(new Error("x")),chime(){},tap(){},tone(){}}};
  vm.createContext(context);vm.runInContext(fs.readFileSync(root+'/js/data.js','utf8'),context);vm.runInContext(fs.readFileSync(root+'/js/app.js','utf8').replace("  openFromURL(true);", "  this.appTest={openPractice,closeSheet,previousPracticeStep,openPicker,openMine,openFromURL,renderMoodOut,applyPick,goTests,practices:PRACTICES,setMood: (pt, words = []) => { M.pt = pt; M.words = new Set(words); }};"),context);
  if (initial) context.appTest.openFromURL(true);
  const flush = () => {while(micro.length) micro.shift()()};
  const rawOpen = context.appTest.openPractice;
  context.appTest.openPractice = (id, o) => { const r = rawOpen(id, o); if (o?.start && !o.rating) { flush(); const d = window.document; if (d.querySelector('#sheetBody [data-begin]')) { d.querySelector('#sheetBody [data-skip]')?.click(); flush(); } } return r; };
  const click = sel => {const e=window.document.querySelector(sel);assert(e,'Missing '+sel);assert(!e.disabled,'Disabled '+sel);e.click();flush();};
  const input = (sel,text) => {const e=typeof sel === 'string' ? window.document.querySelector(sel) : sel;assert(e,sel);e.value=text;e.dispatchEvent(new window.Event('input', { bubbles: true }));flush()};
  const jump = ms => { now += ms; };
  const frame = () => {now+=50;const pending=[...raf];raf.clear();for(const [_,f]of pending)f(now);flush()};
  const timed = () => {const pending=[...timers];timers.clear();for(const[_,f]of pending)f();flush()};
  const scale = v => {input('#sheetBody .sl-in',String(v));click('#sheetBody [data-next]');timed();};
  const startPractice = id => {context.appTest.openPractice(id,{start:true});flush();if(window.document.querySelector('.charge-settings'))click('#sheetBody [data-go]');};
  const settle = async () => { for (let i = 0; i < 5; i++) { await new Promise(r => setImmediate(r)); flush(); } };
  const answer = async ok => { for (let i = 0; i < 20 && !window.document.querySelector('.confirm'); i++) await new Promise(r => setImmediate(r)); click(ok ? '.confirm [data-confirm-ok]' : '.confirm [data-confirm-no]'); await settle(); };
  return {context,navigate,history,stack,document:window.document,flush,click,input,frame,jump,timed,errors,store,raf,timers,scale,startPractice,settle,answer};
}

module.exports = harness;




