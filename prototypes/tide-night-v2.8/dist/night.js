'use strict';
Object.assign(icons, {
 calendar:'<rect x="3.5" y="5.5" width="17" height="15" rx="2"/><path d="M7.5 3v5M16.5 3v5M4 10.5h16"/>',
 moon:'<path d="M20.8 14.3A9.2 9.2 0 0 1 9.7 3.2a9 9 0 1 0 11.1 11.1Z"/>',
 sea:'<path d="M4 16.2 2 11l10-3 10 3-2 5.2M6 9.6V5h12v4.6M10 5V2h4v3M12 8v7M2 20q2.5-3 5 0 2.5-3 5 0 2.5-3 5 0 2.5-3 5 0"/>',
 air:'<path d="m3 11 1.9-1.6 4 1.5 4.2-4-7-3.2 2.2-1.3 8.3 1.9L19 2.1c2.4-1.9 4.4.1 2.6 2.6L19 7.4l2 8.1-1.6 2.2-3.3-6.8-3.9 4.2 1.4 4-1.5 1.8-3.2-5.2Z" transform="translate(-1 1)"/>',
 bill:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7m1-18 6 6v3m-6-9v6h6M8 13h5m-5 4h3m3 0 2.6 2.6 4.9-5.4"/>',
 quote:'<path d="M9 3H4v16h5m6-16h5v16h-5M12 2v20M6.5 8h2m-2 4h2m7-4h2m-2 4h2"/>',
 receipt:'<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M5.5 12h.1M18.4 12h.1"/>',
 dense:'<path d="M4 5h16M4 10h16M4 15h16M4 20h16"/>',
 spacious:'<rect x="3" y="3" width="18" height="10" rx="1.5"/><path d="M3 17h18M3 21h18"/>',
 sort:'<path d="m8 9 4-4 4 4M8 15l4 4 4-4"/>',
 up:'<path d="m7 14 5-5 5 5"/>',
 down:'<path d="m7 10 5 5 5-5"/>',
 checkRing:'<path d="M21 12a9 9 0 1 1-4-7.5"/><path d="m8 11 4 4L22 4.5"/>',
 box:'<path d="m3 7 9-5 9 5v10l-9 5-9-5Zm0 0 9 5 9-5m-9 5v10M7 4.8l9 5"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
 doc:'<path d="M13 3H5v18h14V9Zm0 0v6h6M9 13h6m-6 4h6"/>'
});
const taskKinds={'1268':'提单','1267':'报价','1266':'收款'};
const taskIcons={'1268':'bill','1267':'compare','1266':'receipt'};
const transactionIds = Object.keys(taskKinds);
const preferences = new URLSearchParams(location.search);
let compact = preferences.get('view')==='compact' ||
 (!preferences.has('view') && safeStore.get('compact',false)===true);
let actionRecord = null;
const usesMotion=()=>typeof matchMedia==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
function replaceLocation(url){
 const target=new URL(url,location.href);
 if(location.protocol==='file:'||location.protocol==='blob:'){
   if(location.hash===target.hash)return;
   try{history.replaceState(history.state,'',target.hash || '#home')}
   catch(error){if(error.name!=='SecurityError'&&!(location.protocol==='blob:'&&error.name==='TypeError'))throw error}
 }else history.replaceState(history.state,'',target);
}
function onRouteChange(){
 if(here==='projects'&&location.hash===projectListURL(projectState.id))return;
 if(here==='canvas'&&mapView?.tradeId&&mapView.tradeId===tradeRoute()?.id&&mapView.selection()===tradeSelection())return;
 if(here==='canvas'&&mapView?.scope==='all'&&entryHash().startsWith('#canvas/all')&&mapView.selection()===selectedMapProject())return;
 const inSite = !instantNavigation()&&design==='night'&&!dialog.open&&scrollY<100&&usesMotion();
 if(!inSite||!document.startViewTransition){show();return;}
 const from=$('.night-scene')?.dataset.business;
 const to=location.hash.split('/')[1];
 const same = (here==='home'&&from&&from===to)||
    (here==='record'&&location.hash==='#home'&&from===focusTask()?.id);
 document.documentElement.classList.toggle('related',!!same);
 const tx=document.startViewTransition(show);
 tx.finished.finally(()=>document.documentElement.classList.remove('related'));
}
const nightScene=o=>o?.mode==='air'?'airborne':
 !o||o.id==='1266'||o.stage==='已完成'?'harbour':'maritime';
const focusTask=()=>taskList().find(t=>t.id===featuredID)||taskList()[0];
const copyId=(id)=>`<button type="button" class="copy-id" data-number="${id}" data-cmd="copy" title="复制单号" aria-label="复制单号 ${id}"><bdi>${id}</bdi>${icon('copy')}</button>`;
const pricing=o=>`<span class="hero-price"><span class="unit">USD</span>${amount(o.price)}</span>`;
function identityLine(o,includeGoods=true){
 const goods=includeGoods?`<span class="short-goods">${o.goods}<span>${o.qty.toLocaleString('en-US')} 件</span></span>`:'';
 return `<div class="identity-line">${route(o)}${pricing(o)}${goods}</div>`;
}
function command(o,cls,compactLabel=false){
 const name=isQuote(o)&&!compactLabel?'对比报价':o.action;
 const contents=`${cls==='btn'?icon(taskIcons[o.id]):''}<span>${name}</span>`;
 const label=`${o.name}，${name}`;
 return isQuote(o)?
 `<a href="#record/${o.id}/compare" aria-label="${label}" class="${cls}">${contents}</a>`:
 `<button type="button" class="${cls}" data-cmd="review" data-id="${o.id}" aria-haspopup="dialog" aria-label="${label}">${contents}</button>`;
}
function taskRail(tasks,focus){
 if(tasks.length<2)return '';
 return `<div class="pages" role="group" aria-label="切换今日待办">${tasks.map(o=>`<button data-cmd="feature" data-id="${o.id}" aria-label="${taskKinds[o.id]}，${o.name}" aria-pressed="${o===focus}"><span>${taskKinds[o.id]}</span></button>`).join('')}</div>`;
}
function nightCover(){
 const o=focusTask(), tasks=taskList();
 const focused=o?`<div class="scene-heading"><h1 class="scene-title">${o.name}</h1>${copyId(recordId(o))}</div>
 ${identityLine(o)}
 <div class="scene-actions">${command(o,'btn')}<a href="#record/${o.id}" class="browse-record">查看${isQuote(o)?'报价':'订单'}</a></div>`:
 `<h1 class="scene-title cn-title">今日待办已全部完成</h1>
 <div class="scene-actions"><a href="#archive" class="btn">查看业务档案</a><button class="browse-record" data-cmd="reset">恢复待办</button></div>`;
 return `<section id="feature" class="night-scene ${nightScene(o)} ${o?'':'cleared'}" data-business="${o?.id||''}" data-tasks="${tasks.length}">
 <div class="scene-photograph" aria-hidden="true"></div>
 <div class="wrap scene-inner">
 <div class="scene-copy" aria-live="polite" aria-atomic="true">${focused}</div>
 ${taskRail(tasks,o)}
 </div></section>`;
}
function focusBusiness(id){
 if(focusTask()?.id===id)return;
 featuredID=id;
 const old=$('#feature'), curr=old.querySelector('.scene-photograph');
 const template=document.createElement('template');
 template.innerHTML=nightCover();
 const next=template.content.firstElementChild;
 if(usesMotion()&&curr){
   curr.style.backgroundImage=getComputedStyle(curr).backgroundImage;
   curr.className='scene-photograph scene-previous';
   next.appendChild(curr);
   curr.addEventListener('animationend',()=>curr.remove(),{once:true});
 }
 old.replaceWith(next);
 $('#feature [aria-pressed="true"]')?.focus({preventScroll:true});
}
$('.notice').addEventListener('pointerleave',()=>{
 if($('.notice').hidden)return;
 clearTimeout(noticeId);
 noticeId=setTimeout(()=>{if(!$('.notice').matches(':focus-within,:hover'))hideNotice()},3500);
});
function hideNotice(){
 clearTimeout(noticeId);
 $('.notice').hidden=true;
}
function completeNotice(o){
 const n=$('.notice');
 clearTimeout(noticeId);
 const next=focusTask();
 n.innerHTML=`<span>${icon('checkRing')}${o.result}</span><button data-cmd="undo-action" data-id="${o.id}">撤回</button>${next?`<button data-cmd="next-action" data-id="${next.id}">下一项</button>`:''}`;
 n.hidden=false;
 noticeId=setTimeout(()=>{if(!n.matches(':focus-within,:hover'))hideNotice()},8000);
}
function nightHelp(){
 pop('夜航 V2.8',`<dl class="keymap">
  <dt>全局搜索</dt><dd><kbd>Ctrl K</kbd> / <kbd>⌘ K</kbd></dd>
  <dt>列表搜索</dt><dd><kbd>/</kbd></dd>
  <dt>选择</dt><dd><kbd>↑</kbd> <kbd>↓</kbd></dd>
  <dt>调整侧栏</dt><dd>分隔线 · <kbd>←</kbd> <kbd>→</kbd></dd>
  <dt>关联单据</dt><dd>拖动连接点或依次点选</dd>
  <dt>移动节点</dt><dd><kbd>Alt</kbd> + 方向键</dd>
  <dt>关闭菜单</dt><dd><kbd>Esc</kbd></dd>
  <dt>演示数据</dt><dd>2026.12.27 · 仅本机</dd>
 </dl><div class="pop-bottom"><button class="textlink" data-cmd="reset">恢复初始待办</button><button class="btn" data-cmd="close">关闭</button></div>`);
}
function handleNight(cmd,id){
 switch(cmd){
  case 'feature':focusBusiness(id);break;
  case 'density':toggleDensity();break;
  case 'sort':sortLedger(id);break;
  case 'filters':showFilters();break;
  case 'filter-reset':clearFilterForm();break;
  case 'drop-filter':removeFilter(id);break;
  case 'erase':setQuery('');$('#query').focus({preventScroll:true});break;
  case 'about':nightHelp();break;
  case 'review':case 'next-action':startReview(id);break;
  case 'approve':approveTask(id);break;
  case 'undo-action':revertTask(id);break;
  case 'snapshot':viewSnapshot();break;
  case 'document':selectDoc(Number(id));break;
  case 'doreset':
   done.clear();featuredID=null;saved();filter.home=defaults();filter.archive=defaults();filter.tasks=freshFilter('tasks');filter.projects=defaults();
   actionRecord=null;show();toast('已恢复 3 项待办');break;
  default:return false;
 }
 return true;
}
document.addEventListener('keydown',e=>{
 if(design!=='night'||dialog.open||navPanel.open||e.ctrlKey||e.metaKey||e.altKey)return;
 const query=$('#query');if(!query)return;
 if(e.target===query&&e.key==='Escape'){
   e.preventDefault();setQuery('');query.blur();
 }else if(e.key==='/'&&!e.target.closest('input,select,textarea,[contenteditable]')){
   e.preventDefault();query.focus();query.select();
 }
});
function syncProgress(){
 if(document.hidden||dialog.open)return;
 const ids=safeStore.get('done',null);
 if(!Array.isArray(ids)||ids.join()===Array.from(done).join())return;
 const search=$('#query');
 const cursor=search&&search===document.activeElement?[search.selectionStart,search.selectionEnd]:null;
 done.clear();ids.filter(id=>transactionIds.includes(id)).forEach(id=>done.add(id));
 hideNotice();
 if(selected)record();else listing();
 updateNavigation();
 if(cursor&&$('#query')){
   $('#query').focus({preventScroll:true});
   $('#query').setSelectionRange(...cursor);
 }
}
document.addEventListener('visibilitychange',syncProgress);
dialog.addEventListener('close',syncProgress);
window.addEventListener('storage',event=>{
 if(event.key===storagePrefix+'done')syncProgress();
});
