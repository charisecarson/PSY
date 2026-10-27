/* Вера Миронова — сценарии страницы */
(function(){
'use strict';
var $=function(s,r){return (r||document).querySelector(s)};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var NB=' ';

/* ——— русская типографика: неразрывные пробелы после коротких слов ——— */
var SHORT={};'в к с о у и а я во ко со об на по за из от до не ни но же ли бы при про без для над под или что как мы вы ты то он она оно их его её им ей нас вас нет да уж ещё'.split(' ').forEach(function(w){SHORT[w]=1});
function typo(s){
  return s.replace(/(?<=^|[\s(«„ ])([А-Яа-яЁё]{1,3})[ \t\n]+(?=\S)/g,function(m,w){return SHORT[w.toLowerCase()]?w+NB:m})
          .replace(/[ \t\n]+(—)(?=\s)/g,NB+'$1')
          .replace(/(\d)[ \t]+(₽|мин|минут|секунд|сек|часов|часа|из)/g,'$1'+NB+'$2')
          .replace(/(\d)[ ](\d{3})(?!\d)/g,'$1'+NB+'$2');
}
function typoTree(root){
  var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:function(n){
    var p=n.parentNode;if(!p||/^(SCRIPT|STYLE|TEXTAREA|TITLE)$/.test(p.nodeName)||(p.closest&&p.closest('[data-raw]')))return NodeFilter.FILTER_REJECT;return NodeFilter.FILTER_ACCEPT}});
  var list=[];while(w.nextNode())list.push(w.currentNode);
  list.forEach(function(n){var t=typo(n.nodeValue);if(t!==n.nodeValue)n.nodeValue=t});
}
var LS={get:function(k){try{var v=localStorage.getItem(k);return v?JSON.parse(v):null}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}

/* ——— уведомление ——— */
var toastEl=$('#toast'),toastMsg=$('#toastMsg'),toastBtn=$('#toastBtn'),toastT,toastCb=null;
function toast(msg,label,cb){
  toastMsg.textContent=msg;toastCb=cb||null;toastBtn.hidden=!cb;if(cb)toastBtn.textContent=label;
  toastEl.classList.add('is-on');clearTimeout(toastT);toastT=setTimeout(function(){toastEl.classList.remove('is-on')},cb?8000:4500);
}
toastBtn.addEventListener('click',function(){var cb=toastCb;toastCb=null;toastEl.classList.remove('is-on');if(cb)cb()});

/* ——— копирование ——— */
function copyFrom(ta,text,okMsg){
  function fallback(){
    if(ta){ta.focus();ta.select()}
    var ok=false;try{ok=document.execCommand('copy')}catch(e){}
    toast(ok?okMsg:'Не удалось скопировать автоматически. Текст выделен, нажмите Ctrl+C или «Копировать» в меню.');
  }
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(function(){toast(okMsg)},fallback);
  }else fallback();
}

/* ——— шапка и меню ——— */
var topEl=$('#top'),nav=$('#nav'),burger=$('#burger');
function onScroll(){topEl.classList.toggle('is-stuck',window.scrollY>6)}
window.addEventListener('scroll',onScroll,{passive:true});onScroll();
function setNav(open){nav.dataset.open=String(open);burger.setAttribute('aria-expanded',String(open))}
function closeNav(){setNav(false)}
burger.addEventListener('click',function(){setNav(burger.getAttribute('aria-expanded')!=='true')});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&burger.getAttribute('aria-expanded')==='true'){closeNav();burger.focus()}});
document.addEventListener('click',function(e){
  var t=e.target;if(!t.closest)return;
  if(t.closest('#nav a'))closeNav();
  else if(burger.getAttribute('aria-expanded')==='true'&&!t.closest('#nav')&&!t.closest('#burger'))closeNav();
});

/* ——— раскрывающиеся блоки ——— */
function setPanel(panel,open){panel.dataset.open=String(open);var c=panel.firstElementChild;if(c){if(open)c.removeAttribute('inert');else c.setAttribute('inert','')}}
$$('.acc-panel').forEach(function(p){setPanel(p,false)});
$$('.acc-btn,.hint-btn').forEach(function(btn){
  btn.addEventListener('click',function(){
    var panel=document.getElementById(btn.getAttribute('aria-controls'));
    var open=btn.getAttribute('aria-expanded')==='true';
    btn.setAttribute('aria-expanded',String(!open));setPanel(panel,!open);
  });
});

/* ═════════ ПРИМЕРЫ ДИАЛОГОВ ═════════ */
var DIALOGS=[
{id:'quarrel',tab:'Ссоры',sub:'Когда разговор срывается',title:'Ссора из-за задержки',
 context:'Артём задержался на работе и не предупредил. Катя весь вечер ждала с ужином.',people:['Катя','Артём'],
 insight:{a:['Чувствует тревогу и обиду: весь вечер ждала и не знала, где он.','Ей нужно быть у него на виду и знать, что о ней помнят.','Поможет короткое «задерживаюсь», если планы меняются.'],b:['Чувствует усталость и обиду: в упрёке слышит, что его старания не замечают.','Ему нужно, чтобы его усталость тоже замечали и говорили без обвинений.','Поможет сообщать о задержке, а на тревогу получать вопрос «всё хорошо?» вместо упрёка. Если накалилось, можно взять паузу на двадцать минут.'],way:'Вместо упрёка назвать чувство и потребность, а потом попросить о конкретном: например, предупреждать о задержке.'},
 lines:[[0,'Ты опять не написал! Тебе вообще всё равно, что я тут сижу и жду?','Упрёк'],
        [1,'Началось. Я работаю, а не гуляю. Мне что, отчитываться каждые пять минут?','Защита'],
        [0,'Вот именно. Работа для тебя всегда важнее.','Обобщение: «всегда»'],
        [1,'С тобой невозможно нормально разговаривать.','Ярлык и уход от разговора']],
 alt:[
  {feel:['Когда я не знаю, где ты, мне становится тревожно, а потом я злюсь.','Я сидела одна, и мне стало обидно и тревожно.'],
   need:['Мне важно чувствовать, что я у тебя на виду и что обо мне помнят.','Мне важно знать, что с тобой всё в порядке.'],
   ask:['Можешь написать мне одно сообщение, если задерживаешься больше чем на полчаса?','Давай договоримся: если планы меняются, ты присылаешь короткое «задерживаюсь».']},
  {feel:['Мне обидно, когда в твоих словах я слышу, что мне всё равно.','Я устал, а в ответ слышу упрёк, и мне хочется закрыться.'],
   need:['Мне важно, чтобы мои старания и усталость тоже замечали.','Мне нужно, чтобы со мной говорили без обвинений.'],
   ask:['Давай я буду сообщать о задержке, а если ты волнуешься, спросишь «всё хорошо?» вместо упрёка.','Можем отложить этот разговор на двадцать минут? Я поем, выдохну и вернусь.']}]},
{id:'distance',tab:'Отдаление',sub:'Когда в доме стало тихо',title:'Мы живём как соседи',
 context:'Вечером оба дома, но каждый занят своим. Ира пытается заговорить о том, что её беспокоит.',people:['Ира','Максим'],
 insight:{a:['Чувствует одиночество и страх отдалиться: рядом человек, но близости нет.','Ей нужно чувствовать близость и интерес друг к другу и знать, что она по-прежнему значима.','Поможет двадцать минут по вечерам без телефонов, два раза в неделю.'],b:['Чувствует выжатость и стыд, что на близких не остаётся сил, и тревогу, что подводит.','Ему нужно время восстановиться и быть вместе без ощущения экзамена.','Поможет полчаса после работы, а затем совместное время и ужин без телефонов по расписанию.'],way:'Вместо общей претензии рассказать о своём чувстве и предложить небольшой регулярный ритуал.'},
 lines:[[0,'Мы вообще перестали разговаривать.','Общая претензия'],
        [1,'Нормально же всё. Ты что-то придумываешь.','Обесценивание'],
        [0,'Ты вечно сидишь в телефоне.','Упрёк'],
        [1,'Я устал. Оставь меня в покое.','Закрытие']],
 alt:[
  {feel:['Мне одиноко по вечерам, даже когда ты рядом.','Мне грустно и немного страшно, что мы отдаляемся.'],
   need:['Мне хочется чувствовать близость и интерес друг к другу.','Мне важно знать, что я для тебя по-прежнему значима.'],
   ask:['Давай два раза в неделю по вечерам выделим двадцать минут без телефонов. Какие дни тебе подойдут?','Можешь сегодня посидеть со мной и рассказать, как прошёл твой день?']},
  {feel:['Я чувствую себя выжатым, и мне стыдно, что на тебя не остаётся сил.','Когда ты говоришь, что мы перестали разговаривать, мне тревожно: кажется, что я тебя подвожу.'],
   need:['Мне нужно время, чтобы восстановиться, и чтобы ты не принимала это на свой счёт.','Мне важно, чтобы мы были вместе, но без ощущения экзамена.'],
   ask:['Дай мне полчаса после работы, а потом давай посидим вместе. Договорились?','Давай начнём с малого: ужин без телефонов по средам и воскресеньям.']}]},
{id:'asks',tab:'Трудности с просьбами',sub:'Когда не просишь и обижаешься',title:'«Сама справлюсь»',
 context:'Несколько недель Оля тянет всё по дому одна и не просит помощи. Сергей не понимает, что происходит.',people:['Оля','Сергей'],
 insight:{a:['Чувствует усталость, неловкость от просьбы и обиду, что приходится просить.','Ей нужно разделять заботы по дому и опираться на партнёра.','Поможет просьба о конкретном: ужин по вторникам и четвергам, список дел пополам.'],b:['Ему неприятно и тревожно узнавать об усталости, когда она уже стала обидой.','Ему нужно знать заранее, где нужна его помощь, и быть полезным, а не угадывать.','Поможет прямой разговор и пятиминутная сверка раз в неделю: кто что берёт.'],way:'Не ждать, что угадают: сказать прямо, о чём именно просишь, и оставить возможность ответить «да» или «нет».'},
 lines:[[0,'Ничего, я сама.','Отказ от помощи'],
        [1,'Ну сама так сама.','Принимает слова буквально'],
        [0,'Мог бы и сам заметить, что мне тяжело.','Ожидание, что прочитают мысли'],
        [1,'Я не умею читать мысли. Сказала бы нормально.','Защита']],
 alt:[
  {feel:['Я устала и чувствую, что всё держится на мне.','Мне неловко просить, и одновременно обидно, что приходится.'],
   need:['Мне важно разделять с тобой домашние заботы.','Мне нужна уверенность, что я могу на тебя опереться.'],
   ask:['Возьмёшь на себя ужин по вторникам и четвергам?','В эти выходные давай составим список дел и поделим его пополам. Сядем на десять минут?']},
  {feel:['Мне неприятно узнавать о твоей усталости только тогда, когда она превращается в обиду.','Мне тревожно, когда я чувствую, что что-то не так, но не понимаю, что именно.'],
   need:['Мне важно знать заранее, где нужна моя помощь.','Мне хочется быть тебе полезным, а не угадывать.'],
   ask:['Говори мне прямо, когда нужна помощь. Я отвечу «да» или предложу другое время.','Давай раз в неделю на пять минут сверяться: что нужно сделать и кто что берёт на себя.']}]},
{id:'support',tab:'Поддержка',sub:'Когда хочется, чтобы услышали',title:'Выслушать или помочь',
 context:'Настя пришла с работы расстроенной. Павел хочет помочь и делает это по-своему.',people:['Настя','Павел'],
 insight:{a:['Чувствует стыд и тяжесть после рабочей сцены, неуверенность.','Ей нужно, чтобы сначала выслушали и она почувствовала поддержку.','Поможет рассказать всё за десять минут без советов, а ещё объятие и вопрос «как ты?».'],b:['Чувствует тревогу, когда ей плохо, и желание быстрее всё исправить. Больно, что помощь не принята.','Ему нужно быть полезным и близким и понимать, чего она ждёт.','Поможет спросить: слушать, обнять или искать решение. Сначала выслушать, потом спросить, нужны ли идеи.'],way:'Сначала спросить, что нужно сейчас, и только потом предлагать решения.'},
 lines:[[0,'Меня сегодня при всех отчитали. Всё ужасно.','Неявная просьба о поддержке'],
        [1,'Не бери в голову. Или смени работу, раз так тяжело.','Быстрый совет'],
        [0,'Я не просила решать за меня.','Чувство, что не услышали'],
        [1,'Я пытаюсь помочь, а ты обижаешься.','Обида на непринятую помощь']],
 alt:[
  {feel:['Мне стыдно и тяжело после сегодняшнего.','Я расстроена и чувствую себя неуверенно.'],
   need:['Мне нужно, чтобы меня сначала просто выслушали.','Мне важно почувствовать, что ты на моей стороне.'],
   ask:['Можно я десять минут расскажу, а ты просто послушаешь, без советов?','Обними меня, пожалуйста, и спроси, как я. Идеи обсудим позже, если я попрошу.']},
  {feel:['Мне тревожно, когда тебе плохо, и хочется быстрее всё исправить.','Мне больно, когда моя помощь не принимается.'],
   need:['Мне важно быть для тебя полезным и близким.','Мне нужно понимать, чего ты ждёшь от меня сейчас.'],
   ask:['Скажи, что тебе сейчас нужнее: чтобы я слушал, обнял или помог придумать решение?','Давай я сначала послушаю, а потом спрошу, нужны ли тебе идеи.']}]}
];
var KINDS=[['feel','Чувство','k-feel','что со мной происходит'],['need','Потребность','k-need','что для меня за этим стоит'],['ask','Просьба','k-ask','что можно сделать']];
var dState={cur:0,open:{},variant:{}};
var tabsEl=$('#tabs'),panelEl=$('#dlgPanel'),insEl=$('#dlgInsight'),layoutEl=$('.dlg-layout');

function renderTabs(){
  tabsEl.innerHTML=DIALOGS.map(function(d,i){
    return '<button class="tab" role="tab" type="button" id="tab-'+d.id+'" aria-selected="'+(i===dState.cur)+'" aria-controls="dlgPanel" tabindex="'+(i===dState.cur?0:-1)+'" data-i="'+i+'"><b>'+esc(d.tab)+'</b><small>'+esc(d.sub)+'</small></button>';
  }).join('');
}
function avatar(p){
  var c=p?['#CFDCF0','#B9C9E3','#284A7C','#9DB5D6']:['#F1E6D6','#E8D3BA','#9DB5D6','#C7D7EE'];
  return '<svg class="av" viewBox="0 0 64 64" aria-hidden="true" focusable="false">'+
    '<g filter="url(#dlg-wc1)"><circle cx="32" cy="32" r="28" fill="'+c[0]+'" opacity=".95"/><circle cx="40" cy="42" r="17" fill="'+c[3]+'" opacity=".45"/></g>'+
    '<g filter="url(#dlg-wc2)"><path d="M11 58 C13 44 22 40 32 40 C42 40 51 44 53 58 Z" fill="'+c[2]+'" opacity=".7"/><circle cx="32" cy="27" r="11" fill="'+c[1]+'" opacity=".95"/><path d="M21 27 C21 17 30 13 38 16 C44 18 44 25 42 28 C38 22 28 22 21 27 Z" fill="'+c[2]+'" opacity=".55"/></g></svg>';
}
function phraseHTML(d,p,k){
  var key=d.id+'-'+p+'-'+k[0],v=dState.variant[key]||0,list=d.alt[p][k[0]];
  return '<div class="ph '+k[2]+'" data-key="'+key+'">'+
    '<p class="ph-text"><span class="sr">'+k[1]+': </span><span class="mark wash">'+esc(list[v])+'</span></p>'+
    '<button class="ph-next" type="button" data-key="'+key+'" aria-label="Показать другой вариант фразы, '+k[1].toLowerCase()+'"><svg class="ico" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M16 10a6 6 0 1 1-1.8-4.3M16 3.5v3.2h-3.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="cnt">'+(v+1)+'/'+list.length+'</span></button></div>';
}
function altHTML(d,p,open){
  return '<div class="alt" id="alt'+p+'" data-open="'+open+'"'+(open?'':' inert')+'><div class="alt-clip"><div class="alt-inner">'+
    '<div class="alt-body" role="group" aria-label="'+esc(d.people[p])+', как можно сказать иначе"><p class="alt-title" aria-hidden="true">Как можно сказать иначе</p>'+
    KINDS.map(function(k){return phraseHTML(d,p,k)}).join('')+'</div></div></div></div>';
}
function insightHTML(d,open){
  var I=d.insight;
  function person(p,x){
    return '<div class="ins-p"><div class="ins-who">'+avatar(p)+'<span>'+(p?'Он':'Она')+'</span></div>'+
      x.map(function(t){return '<p>'+esc(t)+'</p>'}).join('')+'</div>';
  }
  return '<div class="alt" id="insight" data-open="'+open+'"'+(open?'':' inert')+'><div class="alt-clip"><div class="alt-inner">'+
    '<section class="ins" aria-labelledby="insH"><p class="alt-title" id="insH">Что здесь происходит</p>'+
    '<div class="ins-people">'+person(0,I.a)+person(1,I.b)+'</div>'+
    '<p class="ins-way"><b>Правильный подход</b>'+esc(I.way)+'</p></section></div></div></div>';
}
function renderPanel(){
  var d=DIALOGS[dState.cur],open=!!dState.open[d.id],first={};
  d.lines.forEach(function(l,i){if(first[l[0]]===undefined)first[l[0]]=i});
  var chat=d.lines.map(function(l,i){
    var has=first[l[0]]===i;
    return '<li class="msg '+(l[0]?'msg--b':'msg--a')+'"><div class="msg-row">'+avatar(l[0])+
      '<div class="msg-body"><div class="msg-bubble'+(has?' has-alt':'')+(has&&open?' is-open':'')+'"><p class="msg-text"><span class="sr">'+esc(d.people[l[0]])+': </span>'+esc(l[1])+'</p><span class="msg-note">'+esc(l[2])+'</span>'+
      (has?altHTML(d,l[0],open):'')+'</div></div></div></li>';
  }).join('');
  panelEl.setAttribute('aria-labelledby','tab-'+d.id);
  panelEl.innerHTML=
    '<div class="dlg-main">'+
      '<div class="dlg-stack"><div class="sheet dlg-card">'+
        '<div class="dlg-info"><h3>'+esc(d.title)+'</h3><p>'+esc(d.context)+'</p></div>'+
        '<ol class="chat" aria-label="Разговор: '+esc(d.title)+'">'+chat+'</ol>'+
        '<div class="dlg-foot"><p class="small">Три части: чувство, потребность и конкретная просьба.</p>'+
        '<button class="btn btn--secondary" type="button" id="altToggle" aria-expanded="'+open+'" aria-controls="alt0 alt1 insight"><span>'+(open?'Скрыть другие фразы':'Показать, как сказать иначе')+'</span></button></div>'+
      '</div></div>'+
    '</div>';
  insEl.innerHTML=insightHTML(d,open);
  typoTree(panelEl);typoTree(insEl);
}
function growBubble(b,open){
  var w0=b.getBoundingClientRect().width;
  b.style.width='';b.classList.toggle('is-open',open);
  var w1=b.getBoundingClientRect().width;
  if(Math.abs(w0-w1)<1)return;
  b.style.transition='none';b.style.width=w0+'px';void b.offsetWidth;
  b.style.transition='';b.style.width=w1+'px';
  b.addEventListener('transitionend',function h(e){if(e.propertyName==='width'){b.style.width='';b.removeEventListener('transitionend',h)}});
}
function selectTab(i,focus){
  dState.cur=i;renderTabs();renderPanel();typoTree(tabsEl);
  if(focus){var t=$('#tab-'+DIALOGS[i].id);if(t)t.focus()}
}
tabsEl.addEventListener('click',function(e){var b=e.target.closest('.tab');if(b)selectTab(+b.dataset.i,false)});
tabsEl.addEventListener('keydown',function(e){
  var n=DIALOGS.length,i=dState.cur,k=e.key;
  if(k==='ArrowRight'||k==='ArrowDown')i=(i+1)%n;
  else if(k==='ArrowLeft'||k==='ArrowUp')i=(i-1+n)%n;
  else if(k==='Home')i=0;else if(k==='End')i=n-1;else return;
  e.preventDefault();selectTab(i,true);
});
panelEl.addEventListener('click',function(e){
  var t=e.target.closest('#altToggle');
  if(t){
    var d=DIALOGS[dState.cur],open=!dState.open[d.id];dState.open[d.id]=open;
    var alts=$$('.alt',layoutEl),alt=alts[0];
    $$('.msg-bubble.has-alt',panelEl).forEach(function(b){growBubble(b,open)});
    alts.forEach(function(a){a.dataset.open=String(open);if(open)a.removeAttribute('inert');else a.setAttribute('inert','')});
    t.setAttribute('aria-expanded',String(open));
    t.firstElementChild.textContent=open?'Скрыть другие фразы':'Показать, как сказать иначе';
    if(open){setTimeout(function(){var r=alt.getBoundingClientRect();if(r.bottom>window.innerHeight-40||r.top>window.innerHeight*.6){alt.scrollIntoView({behavior:'smooth',block:'nearest'})}},120)}
    return;
  }
  var n=e.target.closest('.ph-next');
  if(n){
    var key=n.dataset.key,parts=key.split('-'),d2=DIALOGS.filter(function(x){return x.id===parts[0]})[0];
    var list=d2.alt[+parts[1]][parts[2]];var v=((dState.variant[key]||0)+1)%list.length;dState.variant[key]=v;
    var ph=n.closest('.ph'),txt=$('.ph-text',ph),mk=$('.mark',ph);
    txt.classList.add('is-swap');
    setTimeout(function(){mk.textContent=typo(list[v]);$('.cnt',n).textContent=(v+1)+'/'+list.length;txt.classList.remove('is-swap')},180);
  }
});

/* ═════════ ПРАКТИКА ═════════ */
var F={event:$('#event'),feelText:$('#feelText'),need:$('#need'),ask:$('#ask'),draft:$('#draft')};
var optIntro=$('#optIntro'),optOutro=$('#optOutro');
var FEEL_ADV=['тревожно','обидно','одиноко','грустно','страшно','стыдно','больно','тяжело','досадно','неловко','горько','пусто'];
var FEEL_VERB=['злюсь','беспокоюсь'];
var chipsWrap=$('#feelChips'),sel={};
chipsWrap.innerHTML=FEEL_ADV.map(function(w){return '<button type="button" class="chip" aria-pressed="false" data-w="'+w+'" data-k="adv">'+w+'</button>'}).join('')+
  FEEL_VERB.map(function(w){return '<button type="button" class="chip" aria-pressed="false" data-w="'+w+'" data-k="verb">я '+w+'</button>'}).join('');
function cap(s){return s?s.charAt(0).toUpperCase()+s.slice(1):s}
function low(s){return /^[А-ЯЁ][а-яё]/.test(s)?s.charAt(0).toLowerCase()+s.slice(1):s}
function endp(s){s=s.trim();return /[.!?…]$/.test(s)?s:s+'.'}
function joinAnd(a){return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' и '+a[a.length-1]}
function buildDraft(v){
  var parts=[];
  if(v.intro)parts.push('Мне важны наши отношения, поэтому хочу обсудить одну ситуацию. Если сейчас неудобно, давай выберем другое время.');
  var core=[];
  var ev=v.event.trim();
  if(ev)core.push((v.intro?'':'Я хочу поговорить о том, что случилось. ')+endp(cap(ev)));
  var adv=v.adv||[],vb=v.verb||[];
  if(adv.length&&vb.length)core.push('Мне '+joinAnd(adv)+', и я '+joinAnd(vb)+'.');
  else if(adv.length)core.push('Мне '+joinAnd(adv)+'.');
  else if(vb.length)core.push('Я '+joinAnd(vb)+'.');
  if(v.feelText.trim())core.push(endp(cap(v.feelText.trim())));
  if(v.need.trim())core.push('Мне важно '+endp(low(v.need.trim())));
  if(core.length)parts.push(core.join(' '));
  if(v.ask.trim())parts.push('Я хочу попросить тебя об одном. '+endp(cap(v.ask.trim())));
  if(v.outro)parts.push('Как это выглядит для тебя? Мне важно услышать и твою сторону.');
  return parts.join('\n\n');
}
var EXAMPLE={event:'В четверг ты вернулся в одиннадцать вечера и не написал, что задерживаешься.',adv:['тревожно','обидно'],verb:[],feelText:'',need:'знать, что с тобой всё в порядке',ask:'Напиши мне, пожалуйста, если задерживаешься больше чем на полчаса.',intro:true,outro:true};
F.draft.placeholder=buildDraft(EXAMPLE);

var built='';  /* последний собранный текст, чтобы отличать ручные правки */
function readAnswers(){
  var adv=[],verb=[];
  $$('.chip[data-w]',chipsWrap).forEach(function(c){if(c.getAttribute('aria-pressed')==='true'){(c.dataset.k==='adv'?adv:verb).push(c.dataset.w)}});
  return {event:F.event.value,adv:adv,verb:verb,feelText:F.feelText.value,need:F.need.value,ask:F.ask.value,
          intro:optIntro.getAttribute('aria-pressed')==='true',outro:optOutro.getAttribute('aria-pressed')==='true'};
}
function snapshot(){var a=readAnswers();a.draft=F.draft.value;a.built=built;return a}
function applyState(s){
  F.event.value=s.event||'';F.feelText.value=s.feelText||'';F.need.value=s.need||'';F.ask.value=s.ask||'';
  $$('.chip[data-w]',chipsWrap).forEach(function(c){var on=(s.adv||[]).indexOf(c.dataset.w)>-1||(s.verb||[]).indexOf(c.dataset.w)>-1;c.setAttribute('aria-pressed',String(on))});
  optIntro.setAttribute('aria-pressed',String(s.intro!==false));optOutro.setAttribute('aria-pressed',String(s.outro!==false));
  F.draft.value=s.draft||'';built=s.built||'';refresh();
}
function answered(a){
  return [!!a.event.trim(),!!(a.adv.length||a.verb.length||a.feelText.trim()),!!a.ask.trim()];
}
var progTxt=$('#progTxt'),dots=$$('.dots i'),statusEl=$('#draftStatus'),btnBuild=$('#btnBuild'),readEl=$('#readTime');
function refresh(save){
  var a=readAnswers(),n=answered(a),c=n.filter(Boolean).length;
  progTxt.textContent='Заполнено '+c+' из 3';
  dots.forEach(function(d,i){d.classList.toggle('on',n[i])});
  var any=c>0||a.need.trim();
  btnBuild.disabled=!any;
  btnBuild.textContent=built?'Собрать заново':'Собрать черновик';
  var d=F.draft.value.trim();
  statusEl.textContent=!d?'Пока пусто, ниже пример':(d===built.trim()?'Собран из ваших ответов':'Вы изменили текст');
  if(d){var words=d.split(/\s+/).length,sec=Math.max(5,Math.round(words/2.2));
    readEl.textContent='Вслух: около '+(sec<90?sec+' сек.':Math.round(sec/60)+' мин.')}
  else readEl.textContent='Вслух читается примерно за 30 сек.';
  if(save!==false){var s=snapshot();LS.set('vm-practice-v1',s)}
  syncAttach();
}
['event','feelText','need','ask'].forEach(function(k){F[k].addEventListener('input',function(){refresh()})});
F.draft.addEventListener('input',function(){refresh()});
chipsWrap.addEventListener('click',function(e){var c=e.target.closest('.chip');if(!c)return;c.setAttribute('aria-pressed',String(c.getAttribute('aria-pressed')!=='true'));refresh()});
[optIntro,optOutro].forEach(function(b){b.addEventListener('click',function(){b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));refresh()})});
/* подставить пример в поле */
$$('.ex').forEach(function(b){b.addEventListener('click',function(){
  var f=F[b.dataset.fill],t=b.dataset.text;
  f.value=(b.dataset.mode==='replace'||!f.value.trim())?t:f.value.trim()+' '+t;
  f.focus();refresh();
})});
btnBuild.addEventListener('click',function(){
  var prev=snapshot(),hadText=!!F.draft.value.trim()&&F.draft.value.trim()!==built.trim();
  var text=buildDraft(readAnswers());if(!text)return;
  F.draft.value=text;built=text;refresh();
  if(window.innerWidth<=900){F.draft.scrollIntoView({behavior:'smooth',block:'center'})}
  toast(hadText?'Черновик собран заново, ваши правки заменены.':'Черновик готов. Его можно править.',hadText?'Вернуть прежний':null,hadText?function(){applyState(prev)}:null);
});
$('#btnCopy').addEventListener('click',function(){
  var t=F.draft.value.trim();
  if(!t){toast('Сначала соберите черновик.');return}
  copyFrom(F.draft,F.draft.value,'Черновик скопирован.');
});
$('#btnClear').addEventListener('click',function(){
  var prev=snapshot();
  if(!prev.event.trim()&&!prev.feelText.trim()&&!prev.need.trim()&&!prev.ask.trim()&&!prev.draft.trim()&&!prev.adv.length&&!prev.verb.length){toast('Здесь уже пусто.');return}
  applyState({event:'',adv:[],verb:[],feelText:'',need:'',ask:'',intro:true,outro:true,draft:'',built:''});
  toast('Ответы и черновик очищены.','Вернуть',function(){applyState(prev)});
});
$('#fillExample').addEventListener('click',function(){
  var prev=snapshot(),has=prev.event||prev.ask||prev.need||prev.feelText||prev.adv.length||prev.verb.length||prev.draft;
  var s={};for(var k in EXAMPLE)s[k]=EXAMPLE[k];
  var text=buildDraft(EXAMPLE);s.draft=text;s.built=text;applyState(s);
  if(window.innerWidth<=900)F.draft.scrollIntoView({behavior:'smooth',block:'center'});
  toast('Подставлен пример. Замените его своими словами.',has?'Вернуть мои ответы':null,has?function(){applyState(prev)}:null);
});
var saved=LS.get('vm-practice-v1');if(saved&&typeof saved==='object'){applyState(saved)}else refresh(false);

/* ═════════ ФОРМАТЫ И ОБРАЩЕНИЕ ═════════ */
var FORMATS={
  solo:{acc:'индивидуальную онлайн-встречу (50 минут, 4 500 ₽)'},
  pair:{acc:'консультацию для пары (80 минут, 7 000 ₽)'}
};
var curFmt='',fmtHint=$('#fmtHint');
function fmtHintUpdate(){fmtHint.textContent=curFmt?'Выбрано: '+(curFmt==='solo'?'индивидуальная встреча':'консультация для пары')+'. Остальные поля необязательны.':'Формат не выбран: в сообщении будет просьба обсудить его. Остальные поля необязательны.'}
var radios=$$('input[name="format"]');
var fmtBtns=$$('.fmt-pick');
function setFormat(v,fromCard){
  curFmt=v;
  radios.forEach(function(r){r.checked=(r.value===v)});
  ['solo','pair'].forEach(function(k){
    var card=$('#card-'+k),on=(k===v);card.classList.toggle('is-selected',on);
    var b=$('.fmt-pick',card);b.setAttribute('aria-pressed',String(on));
    $('span',b).textContent=on?'Выбрано':'Выбрать этот формат';$('.fmt-go',card).hidden=!on;
  });
  fmtHintUpdate();buildMessage(false);
  if(fromCard)toast('Формат добавлен в обращение.','К обращению',function(){document.getElementById('contact').scrollIntoView({behavior:'smooth',block:'start'})});
}
fmtBtns.forEach(function(b){b.addEventListener('click',function(){
  var v=b.dataset.fmt;setFormat(curFmt===v?'':v,curFmt!==v);
})});
radios.forEach(function(r){r.addEventListener('change',function(){setFormat(r.value,false)})});

/* время */
var TIMES=['Будни днём','Будни вечером','Выходные','Утром'];
var timeChips=$('#timeChips');
timeChips.innerHTML=TIMES.map(function(t){return '<button type="button" class="chip" aria-pressed="false" data-t="'+t+'">'+t+'</button>'}).join('');
timeChips.addEventListener('click',function(e){var c=e.target.closest('.chip');if(!c)return;c.setAttribute('aria-pressed',String(c.getAttribute('aria-pressed')!=='true'));buildMessage(false)});

/* сообщение */
var msg=$('#msg'),msgStatus=$('#msgStatus'),msgRebuild=$('#msgRebuild'),dirty=false,lastAuto='';
var nameI=$('#name'),timeT=$('#timeText'),topic=$('#topic'),attach=$('#attach'),attachWrap=$('#attachWrap');
var nameErr=$('#nameErr'),topicCount=$('#topicCount');
var NAME_RE=/^[\p{L}][\p{L}\s'’.\-]*$/u;
function nameOk(){var v=nameI.value.trim();return !v||NAME_RE.test(v)}
function checkName(){
  var ok=nameOk();
  nameI.setAttribute('aria-invalid',String(!ok));
  nameErr.hidden=ok;nameErr.textContent=ok?'':'Имя может содержать только буквы, пробел и дефис. В сообщение оно не попадёт, пока не исправите.';
}
function countTopic(){topicCount.textContent=topic.value.length+' из '+topic.maxLength}
nameI.addEventListener('blur',checkName);
nameI.addEventListener('input',function(){if(nameI.getAttribute('aria-invalid')==='true')checkName()});
topic.addEventListener('input',countTopic);countTopic();
function composeMessage(){
  var name=nameOk()?nameI.value.trim():'',L=['Здравствуйте, Вера!',''];
  if(name)L.push('Меня зовут '+name+'.');
  L.push(curFmt?'Хочу записаться на '+FORMATS[curFmt].acc+'.':'Хочу записаться на консультацию и обсудить формат.');
  var when=$$('.chip[aria-pressed="true"]',timeChips).map(function(c){return c.dataset.t.toLowerCase()});
  if(timeT.value.trim())when.push(timeT.value.trim());
  var w=when.join(', ');
  if(w)L.push('Мне удобно: '+endp(w));
  L.push(w?'Если это время не подойдёт, предложите, пожалуйста, другое.':'Подскажите, пожалуйста, какие окна у вас свободны.');
  if(topic.value.trim()){L.push('');L.push('Коротко о запросе: '+endp(low(topic.value.trim())))}
  if(attach.checked&&F.draft.value.trim()){L.push('');L.push('Черновик разговора, который я готовлю:');L.push(F.draft.value.trim())}
  L.push('');L.push('Спасибо!');if(name)L.push(name);
  return L.join('\n');
}
function msgUi(){
  msgStatus.textContent=dirty?'Вы изменили текст':'Обновляется по форме';
  msgRebuild.hidden=!dirty;
}
function buildMessage(force){
  if(dirty&&!force){msgUi();return}
  var t=composeMessage();msg.value=t;lastAuto=t;dirty=false;msgUi();
}
function syncAttach(){if(!attachWrap||!attach)return;var has=!!F.draft.value.trim();attachWrap.hidden=!has;if(!has&&attach.checked){attach.checked=false;buildMessage(false)}}
[nameI,timeT,topic].forEach(function(el){el.addEventListener('input',function(){buildMessage(false)})});
attach.addEventListener('change',function(){buildMessage(false)});
msg.addEventListener('input',function(){dirty=(msg.value!==lastAuto);msgUi()});
msgRebuild.addEventListener('click',function(){var prev=msg.value;buildMessage(true);toast('Сообщение собрано заново из формы.','Вернуть мой текст',function(){msg.value=prev;dirty=true;msgUi()})});
$('#msgCopy').addEventListener('click',function(){copyFrom(msg,msg.value,'Сообщение скопировано. Отправьте его в Telegram или на почту.')});
$$('.cp').forEach(function(b){b.addEventListener('click',function(){
  var v=b.dataset.copy;
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(v).then(function(){toast('Скопировано: '+v)},function(){toast('Выделите и скопируйте вручную: '+v)})}
  else toast('Выделите и скопируйте вручную: '+v);
})});
$('#reqForm').addEventListener('submit',function(e){e.preventDefault()});
syncAttach();fmtHintUpdate();buildMessage(false);

/* ═════════ СТАРТ ═════════ */
renderTabs();renderPanel();
typoTree(document.querySelector('main'));typoTree(document.querySelector('footer'));typoTree(tabsEl);
})();
