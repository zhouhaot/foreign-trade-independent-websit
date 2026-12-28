'use strict';
// Navigation owns pointers to existing dossiers. Prices, customers and tasks stay in the ledger.
Object.assign(icons,{
 desk:'<rect x="3" y="3" width="7" height="8" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="3" y="15" width="7" height="6" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/>',
 archive:'<path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v1M3 7v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9H3m6 4h6"/>',
 checks:'<path d="m3 6 1.8 1.8L8.2 4M12 6h9m-18 6 1.8 1.8L8.2 10M12 12h9m-18 6 1.8 1.8L8.2 16M12 18h9"/>',
 history:'<path d="M3 5v5h5M3.4 9.7a9 9 0 1 1 .6 6M12 7v5l3 2"/>',
 star:'<path d="m12 2.8 2.95 6.03 6.65.96-4.8 4.7 1.13 6.62L12 18l-5.93 3.11 1.13-6.62-4.8-4.7 6.65-.96z"/>',
 caret:'<path d="m5.5 9 6.5 6.5L18.5 9"/>',
 hamburger:'<path d="M3 5.5h18M3 12h18M3 18.5h12"/>',
 fold:'<rect x="2.5" y="4" width="19" height="16" rx="2.5"/><path d="M8 4v16m8.5-11-3 3 3 3"/>',
 network:'<rect x="3" y="8" width="7" height="8" rx="1.5"/><rect x="15" y="3" width="6" height="6" rx="1.5"/><rect x="15" y="15" width="6" height="6" rx="1.5"/><path d="M10 12h2.5a2 2 0 0 0 2-2V8M10 12h2.5a2 2 0 0 1 2 2v2"/>',
 sliders:'<path d="M3 6h8M16 6h5M3 12h3M11 12h10M3 18h11M19 18h2"/><circle cx="13.5" cy="6" r="2.2"/><circle cx="8.5" cy="12" r="2.2"/><circle cx="16.5" cy="18" r="2.2"/>',
 more:'<circle cx="5" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="19" cy="12" r="1" fill="currentColor"/>'
});
const pageNames=Object.freeze({home:'工作台',tasks:'今日待办',canvas:'项目管理',projects:'项目管理',archive:'业务档案'});
const navPanel=$('#navPanel'),railZone=$('#railZone'),railGrip=$('#railGrip');
const useDrawer=()=>innerWidth<=960;
const mastHeight=()=>design==='night'&&!useDrawer()?0:$('#mast').offsetHeight;
const findOrder=id=>orders.find(o=>o.id===id);
const recordLink=o=>'#record/'+o.id;
let navTrigger=null,navLayer='',pointerUsed=false,skipEffect=false;
function instantNavigation(){
 const skip=skipEffect;
 skipEffect=false;
 return skip||!pointerUsed||['projects','canvas'].includes(here)||/^#(?:canvas|projects)/.test(location.hash);
}
function storedIds(key,init){
 const value=safeStore.get(key,init);
 return Array.isArray(value)?[...new Set(value.filter(id=>findOrder(id)))]:init.slice();
}
let navStars=storedIds('stars',['1268','1267']);
let navRecent=storedIds('recent',[]);
const savedDocs=safeStore.get('docs',{}),navDocs={};
for(const o of orders){
 const choice=savedDocs?.[o.id];
 if(['v1','v2','compare','order','inquiry'].includes(choice)&&!(isQuote(o)&&choice==='order'))navDocs[o.id]=choice;
}
const standardDoc=o=>isQuote(o)?'compare':'order';
function resumeUrl(o){
 const state=navDocs[o.id]||standardDoc(o);
 return recordLink(o)+(state==='order'?'':'/'+state);
}
function currentDoc(){
 return doc===0?'inquiry':doc===2?'order':ver===0?'compare':'v'+ver;
}
function rememberRecord(){
 if(design!=='night'||!selected)return;
 const id=selected.id;
 navDocs[id]=currentDoc();
 navRecent=[id,...navRecent.filter(k=>k!==id)].slice(0,orders.length);
 safeStore.put('recent',navRecent);safeStore.put('docs',navDocs);
}
function starButton(o){
 const marked=navStars.includes(o.id),label=(marked?'取消固定':'固定项目')+' '+recordId(o);
 return `<button type="button" class="star-link" data-nav="star" data-record-id="${o.id}" aria-label="${label}" aria-pressed="${marked}" title="${label}">${icon('star')}</button>`;
}
function rotateStar(id){
 if(!findOrder(id))return;
 const marked=navStars.includes(id);
 navStars=marked?navStars.filter(k=>k!==id):[id,...navStars];
 safeStore.put('stars',navStars);
 updateNavigation();
 $('.dossier-crumb .star-link')?.focus({preventScroll:true});
}
function navigateTo(hash){
 if(typeof hash!=='string'||!/^#(?:home|archive|tasks|projects(?:\/126[0-8])?|canvas(?:\/(?:trade\/126[0-8](?:\/[A-Z0-9-]{1,32})?|all(?:\/126[0-8])?|126[0-8]))?|record\/126[0-8](?:\/(?:v1|v2|compare|order|inquiry))?)$/.test(hash))return;
 closeNavigation(false);
 if(hash===entryHash()){show();return;}
 location.hash=hash.slice(1);
}

// Only the current destination owns the selection. Pinning and recency are independent metadata.
function activeDestination(){
 return selected?'record/'+selected.id:here==='canvas'?'projects':here;
}
function shortcut(o,peers){
 const duplicate=peers.some(p=>p!==o&&p.name===o.name);
 const label=o.name+(duplicate?' · '+o.id:'');
 return `<a class="rail-item" data-page="record/${o.id}" data-record-id="${o.id}" href="${resumeUrl(o)}"
    aria-label="${label}，${recordId(o)}" title="${o.name} · ${recordId(o)}">${icon(o.mode)}<span>${label}</span></a>`;
}
function shortcuts(){
 const recent=navRecent.filter(id=>!navStars.includes(id));
 if(selected&&!navStars.includes(selected.id)&&!recent.includes(selected.id))recent.unshift(selected.id);
 const peers=[...navStars,...recent].map(findOrder);
 const group=(title,ids,reset=false)=>ids.length?
   `<section class="rail-group"><div class="group-caption"><h2>${title}</h2>${reset&&ids.some(id=>id!==selected?.id)?
    `<button data-nav="clear-recent" aria-label="清空最近查看" title="清空最近查看">${icon('close')}</button>`:''}</div>
    ${ids.map(id=>shortcut(findOrder(id),peers)).join('')}</section>`:'';
 return group('固定项目',navStars)+group('最近查看',recent,true);
}
function revealCurrent(){
 const current=railZone.querySelector('[aria-current="page"]');
 if(!current||!railZone.clientHeight)return;
 const area=railZone.getBoundingClientRect(),box=current.getBoundingClientRect();
 if(box.top<area.top)railZone.scrollTop+=box.top-area.top-5;
 else if(box.bottom>area.bottom)railZone.scrollTop+=box.bottom-area.bottom+5;
}
function paintRail(){
 const count=taskList().length;
 const badge=$('#primary .task-number');
 badge.hidden=!count;badge.textContent=count;
 badge.parentNode.setAttribute('aria-label',count?'今日待办，'+count+' 项':'今日待办已完成');
 const links=$('#sideLinks'),was=links.querySelector(':focus')?.dataset.page;
 const html=shortcuts();
 if(links.rendered!==html){links.innerHTML=html;links.rendered=html}
 const target=activeDestination(),map=$('#primary [data-page=projects]');
 map.href=here==='canvas'?lastCanvasLink:projectListURL(selected?.id||projectState.id);
 document.body.dataset.destination=target;
 for(const el of railZone.querySelectorAll('a')){
   const current=(el.dataset.page||el.hash.slice(1))===target;
   if(current)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');
   if(el.closest('#primary'))el.title=el.getAttribute('aria-label');
 }
 if(was)links.querySelector(`[data-page="${was}"]`)?.focus({preventScroll:true});
}
function updateNavigation(){
 const body=document.body,html=document.documentElement;
 if(design!=='night'){
   closeNavigation(false);delete body.dataset.nav;delete html.dataset.nav;
   delete body.dataset.destination;
   $$('#primary a,#sideLinks a').forEach(a=>a.removeAttribute('aria-current'));
   const section=here==='record'?origin:here;
   $('#primary [href="#'+section+'"]')?.setAttribute('aria-current',here==='record'?'location':'page');
   return;
 }
 body.dataset.nav=html.dataset.nav='side';
 paintRail();renderRailSize();revealCurrent();
 const star=$('.dossier-crumb .star-link');
 if(star&&selected)star.outerHTML=starButton(selected);
}

// Width is a preference. A small window temporarily clamps the rendered width only.
const railBounds=Object.freeze({folded:72,min:204,initial:244,max:448});
const drawerBounds=Object.freeze({min:220,initial:300,max:380});
const availableBounds=()=>useDrawer()?drawerBounds:railBounds;
const bounded=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const widthLimit=()=>useDrawer()?Math.max(drawerBounds.min,Math.min(drawerBounds.max,innerWidth-32)):
 Math.min(railBounds.max,Math.max(railBounds.min,innerWidth-728));
const rememberedDrawer=safeStore.get('drawer-width',drawerBounds.initial);
let drawerWidth=Number.isFinite(rememberedDrawer)?bounded(Math.round(rememberedDrawer),drawerBounds.min,drawerBounds.max):drawerBounds.initial;
const storedSize=safeStore.get('sidebar',null);
let railWidth=Number.isFinite(storedSize?.width)?bounded(Math.round(storedSize.width),railBounds.min,railBounds.max):railBounds.initial;
let railFolded=storedSize?.folded===true,railDrag=null;
const foldedNow=()=>railFolded&&!useDrawer();
const preferredWidth=()=>useDrawer()?drawerWidth:railWidth;
const visibleRailWidth=()=>foldedNow()?railBounds.folded:Math.min(preferredWidth(),widthLimit());
function railState(){
 return {width:visibleRailWidth(),preferredWidth:preferredWidth(),collapsed:foldedNow(),mode:useDrawer()?'drawer':'side',
  min:availableBounds().min,max:widthLimit(),active:activeDestination()};
}
function renderRailSize(){
 const w=visibleRailWidth(),folded=foldedNow();
 document.body.style.setProperty('--rail',w+'px');
 document.body.dataset.folded=String(folded);
 const toggle=$('.fold-nav');
 toggle.title=folded?'展开侧边导航':'收起侧边导航';
 toggle.setAttribute('aria-expanded',String(!folded));toggle.setAttribute('aria-label',toggle.title);
 railGrip.setAttribute('aria-valuemin',String(folded?railBounds.folded:availableBounds().min));
 railGrip.setAttribute('aria-valuemax',String(widthLimit()));
 railGrip.setAttribute('aria-valuenow',String(w));
 railGrip.setAttribute('aria-valuetext',folded?'已收起':w+' 像素');
 railGrip.title=folded?'展开侧边栏':'调整侧边栏宽度';
}
function setRail(width,folded=false,persist=true){
 if(!Number.isFinite(width))return;
 railWidth=bounded(Math.round(width),railBounds.min,railBounds.max);railFolded=folded;
 if(persist)safeStore.put('sidebar',{width:railWidth,folded:railFolded});
 renderRailSize();
}
function setDrawerWidth(width,persist=true){
 if(!Number.isFinite(width))return;
 drawerWidth=bounded(Math.round(width),drawerBounds.min,drawerBounds.max);
 if(persist)safeStore.put('drawer-width',drawerWidth);
 renderRailSize();
}
function applyWidth(px,persist=true){
 const w=bounded(px,availableBounds().min,widthLimit());
 if(useDrawer())setDrawerWidth(w,persist);else setRail(w,false,persist);
}
function endRailDrag(commit=true){
 const drag=railDrag;
 if(!drag)return;
 railDrag=null;
 document.documentElement.classList.remove('rail-moving');
 if(railGrip.hasPointerCapture?.(drag.id))railGrip.releasePointerCapture(drag.id);
 if(drag.drawer){
   if(commit&&drag.changed)setDrawerWidth(drawerWidth);
   else setDrawerWidth(drag.width,false);
   return;
 }
 if(commit&&drag.changed)setRail(railWidth,railFolded);
 else setRail(drag.width,drag.folded,false);
}
function initRailGrip(){
 railGrip.addEventListener('pointerdown',e=>{
   if(railDrag||(useDrawer()&&navLayer!=='drawer')||e.button!==0||e.isPrimary===false)return;
   e.preventDefault();
   railGrip.focus({preventScroll:true});
   railDrag={id:e.pointerId,x:e.clientX,start:visibleRailWidth(),drawer:useDrawer(),width:preferredWidth(),folded:railFolded,changed:false};
   railGrip.setPointerCapture?.(e.pointerId);
   document.documentElement.classList.add('rail-moving');
 });
 railGrip.addEventListener('pointermove',e=>{
   if(!railDrag||e.pointerId!==railDrag.id)return;
   const delta=e.clientX-railDrag.x;
   if(Math.abs(delta)<2&&!railDrag.changed)return;
   railDrag.changed=true;
   const value=railDrag.start+delta;
   if(!railDrag.drawer&&value<144)setRail(railDrag.width,true,false);
   else applyWidth(value,false);
 });
 railGrip.addEventListener('pointerup',e=>{if(railDrag?.id===e.pointerId)endRailDrag()});
 for(const type of ['pointercancel','lostpointercapture'])railGrip.addEventListener(type,e=>{
   if(railDrag?.id===e.pointerId)endRailDrag(false);
 });
 window.addEventListener('blur',()=>endRailDrag(false));
 railGrip.addEventListener('dblclick',()=>useDrawer()?setDrawerWidth(drawerBounds.initial):setRail(railBounds.initial));
 railGrip.addEventListener('keydown',e=>{
   const delta=e.shiftKey?32:8;
   if(e.key==='ArrowLeft'){if(!foldedNow())applyWidth(visibleRailWidth()-delta)}
   else if(e.key==='ArrowRight')applyWidth(visibleRailWidth()+delta);
   else if(e.key==='Home')applyWidth(availableBounds().min);
   else if(e.key==='End')applyWidth(widthLimit());
   else if(e.key==='Enter'){if(useDrawer())closeNavigation();else setRail(railWidth,!railFolded)}
   else return;
   e.preventDefault();
 });
}
function sidebarSettings(){
 const stage=visibleRailWidth(),n=foldedNow()?Math.min(railWidth,widthLimit()):stage;
 pop('侧边栏',`<div class="rail-controls">
   <label for="railWidth">宽度</label><output for="railWidth">${n} px</output>
   <input id="railWidth" type="range" min="${availableBounds().min}" max="${widthLimit()}" value="${n}" step="1">
   </div><div class="pop-bottom"><button class="textlink" data-nav="default-width">恢复默认</button>
   <button class="btn" data-cmd="close">完成</button></div>`,'rail-preferences');
 const setWidth=()=>{applyWidth(Number($('#railWidth').value));$('.rail-controls output').textContent=visibleRailWidth()+' px'};
 $('#railWidth').addEventListener('input',setWidth);
 $('[data-nav=default-width]').onclick=()=>{$('#railWidth').value=availableBounds().initial;setWidth()};
}

function searchContents(){
 return `<div class="find-head">${icon('search')}
  <input type="search" inputmode="search" id="globalQuery" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="搜索业务" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="globalMatches" aria-label="搜索客户、单号、港口或商品">
  <button type="button" data-nav="clear-search" aria-label="清空全局搜索" hidden>${icon('close')}</button>
  <button data-nav="exit" class="cancel-search" aria-keyshortcuts="Escape" aria-label="关闭搜索">取消</button></div>
  <div class="find-summary visually-hidden" role="status"></div><div id="globalMatches" role="listbox" aria-label="业务搜索结果"></div>`;
}
const normalizeSearch=text=>String(text).normalize('NFKC').toLowerCase().replace(/[‐‑–—-]/g,'');
function lookup(value){
 const normalized=normalizeSearch(value).trim();
 if(/^(?:po|sh|bl|awb|rc)\d*$|采购单|出运批次|提单|空运单|收款记录/.test(normalized))return tradeLookup(normalized);
 const tokens=normalized.split(/\s+/);
 const prefix=tokens.find(t=>/^(in|qt|so)\d*$/.test(t))?.slice(0,2);
 const versions=new Set(tokens.filter(token=>/^v[12]$/.test(token)));
 const version=versions.values().next().value;
 if(versions.size>1||version&&(prefix==='in'||prefix==='so'||normalized.includes('询盘')))return [];
 const fullTextMatch=(s)=>tokens.every(token=>s.includes(token));
 const results=[];
 const available=normalized?orders:[...new Set([...navRecent,...navStars,...taskList().map(o=>o.id),...orders.map(o=>o.id)])].map(findOrder);
 for(const o of available){
   if(isQuote(o)&&prefix==='so')continue;
   const kind=prefix==='in'||normalized.includes('询盘')?'inquiry':
     prefix==='qt'||version||normalized.includes('报价')||isQuote(o)?'quote':'order';
   const num=number(o,kind==='inquiry'?0:kind==='quote'?1:2);
   const label={inquiry:'询盘',quote:'报价',order:'订单'}[kind];
   const text=normalizeSearch([o.name,o.from,o.to,o.from+o.to,o.goods,o.qty,label,num,stage(o),o.action,
     modeNames[o.mode],o.date,o.price,money(o.price),'v1','v2'].join(' '));
   if(!fullTextMatch(text))continue;
   let url=recordLink(o);
   if(kind==='inquiry')url+='/inquiry';
   else if(kind==='quote')url+=version?'/'+version:isQuote(o)?'/compare':'/v2';
   results.push({o,label,num,url});
 }
 return results.length||!normalized||version||prefix?results:tradeLookup(normalized);
}
let matchIndex=-1,searchList=[];
function chooseMatch(n,scroll=false){
 const query=$('#globalQuery');if(!query)return;
 const rows=$$('#globalMatches [role="option"]');
 if(!rows.length){matchIndex=-1;query.removeAttribute('aria-activedescendant');return;}
 matchIndex=(n+rows.length)%rows.length;
 rows.forEach((el,i)=>el.setAttribute('aria-selected',String(i===matchIndex)));
 const current=rows[matchIndex];
 query.setAttribute('aria-activedescendant',current.id);
 if(scroll)current.scrollIntoView?.({block:'nearest'});
}
function showMatches(){
 const query=$('#globalQuery'),value=query.value.trim();
 searchList=lookup(value);
 $('[data-nav="clear-search"]').hidden=!query.value;
 $('.find-summary').textContent=value?'找到 '+searchList.length+' 笔业务':navRecent.length?'最近查看及其他业务':'全部业务';
 const list=$('#globalMatches');
 list.innerHTML=searchList.length?searchList.map(({o,num,label,url},i)=>
   `<a role="option" tabindex="-1" data-jump href="${url}" aria-selected="false" aria-label="${o.name}，${label} ${num}，${o.from} 至 ${o.to}，${o.goods}" data-option="${i}" id="match-${i}" class="nav-order search-hit">
    ${icon(o.mode)}<span class="nav-data"><strong>${o.name}</strong><span class="match-id"><bdi>${num}</bdi></span></span>
    <span class="match-route">${o.from} 至 ${o.to}<small>${o.goods}</small></span></a>`
  ).join(''):`<div class="nav-empty">${icon('search')}<strong>没有匹配的业务</strong><button data-nav="clear-search">查看全部业务</button></div>`;
 list.scrollTop=0;
 chooseMatch(0);
}
function setupSearch(){
 const query=$('#globalQuery');
 query.addEventListener('input',event=>{if(!event.isComposing)showMatches()});
 query.addEventListener('compositionend',showMatches);
 query.addEventListener('keydown',e=>{
   if(e.isComposing||e.keyCode===229)return;
   if(['ArrowUp','ArrowDown'].includes(e.key)){
     e.preventDefault();chooseMatch(matchIndex+(e.key==='ArrowDown'?1:-1),true);
   }else if(e.key==='Enter'&&matchIndex>=0){
     e.preventDefault();skipEffect=true;navigateTo(searchList[matchIndex].url);
   }
 });
 $('#globalMatches').addEventListener('pointermove',e=>{
   if(e.pointerType!=='mouse')return;
   const row=e.target.closest('[data-option]');
   if(row&&Number(row.dataset.option)!==matchIndex)chooseMatch(Number(row.dataset.option));
 });
 showMatches();
}


function closeNavigation(restore=true){
 if(!navLayer&&!navPanel.open)return;
 const trigger=navTrigger;
 if(railDrag)endRailDrag(false);
 navTrigger=null;navLayer='';
 if(navPanel.open)navPanel.close();
 if(navPanel.contains(railZone))$('#mast .tools').before(railZone);
 if(navPanel.contains(railGrip))$('#mast').append(railGrip);
 navPanel.replaceChildren();
 document.documentElement.classList.remove('nav-modal');
 $$('[data-open][aria-expanded=true]').forEach(el=>el.setAttribute('aria-expanded','false'));
 if(restore&&trigger?.isConnected)trigger.focus({preventScroll:true});
}
function openNavigation(name,trigger){
 if(design!=='night'||dialog.open||!['search','drawer'].includes(name))return;
 if(navLayer===name&&navPanel.open){closeNavigation();return}
 if(name==='drawer'&&!useDrawer())return;
 const originButton=navPanel.contains(trigger)?navTrigger:trigger;
 closeNavigation(false);hideNotice();
 navLayer=name;navTrigger=originButton;
 navPanel.dataset.layer=name;
 navTrigger?.setAttribute('aria-expanded','true');
 if(name==='drawer'){
  navPanel.innerHTML=`<div class="drawer-head"><img src="${$('#brand').getAttribute('src')}" alt="">
  <h2 id="navPanelTitle">潮汐</h2><button data-nav="exit" aria-label="关闭菜单">${icon('close')}</button></div>`;
  navPanel.append(railZone,railGrip);
 }else{
  navPanel.innerHTML='<h2 id="navPanelTitle" class="visually-hidden">搜索全部业务</h2>'+searchContents();
  setupSearch();
 }
 document.documentElement.classList.add('nav-modal');
 navPanel.showModal();
 if(name==='drawer')revealCurrent();
 (navPanel.querySelector('#globalQuery,[aria-current=page]')||navPanel.querySelector('button'))?.focus({preventScroll:true});
}
function navInteraction(e){
 if(design!=='night')return;
 const open=e.target.closest('button[data-open]'),cmd=e.target.closest('button[data-nav]');
 if(open){e.preventDefault();openNavigation(open.dataset.open,open);return}
 if(cmd){
  switch(cmd.dataset.nav){
   case 'star':rotateStar(cmd.dataset.recordId);break;
   case 'fold':setRail(railWidth,!railFolded);revealCurrent();break;
   case 'settings':sidebarSettings();break;
   case 'exit':closeNavigation();break;
   case 'clear-search':$('#globalQuery').value='';showMatches();$('#globalQuery').focus();break;
   case 'clear-recent':{
     navRecent=selected?[selected.id]:[];safeStore.put('recent',navRecent);paintRail();
     $('[aria-current=page]')?.focus({preventScroll:true});break;
   }
  }
  return;
 }
 if(e.target===navPanel){
   const rect=navPanel.getBoundingClientRect();
   if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)closeNavigation();
   return;
 }
 const link=e.target.closest('#railZone a,a[data-jump]');
 if(link&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&!e.metaKey&&e.button===0){
   e.preventDefault();
   if(link.hasAttribute('aria-current')){closeNavigation();return}
   navigateTo(link.hash);
 }
}
function menuKey(e){
 if(design!=='night'||dialog.open||e.isComposing||e.keyCode===229)return;
 if(e.key==='Escape'&&railDrag){e.preventDefault();endRailDrag(false);return}
 if(e.key==='Escape'&&navPanel.open){e.preventDefault();e.stopPropagation();closeNavigation();return}
 if(((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')||
    (e.key==='/'&&!navPanel.open&&!$('#query')&&!e.target.closest('input,textarea,select,[contenteditable]'))){
   e.preventDefault();e.stopPropagation();
   openNavigation('search',useDrawer()?$('.mobile-search'):$('.search-launch'));return;
 }
 if(navLayer==='search'||!railZone.contains(e.target)||e.altKey||e.metaKey||e.ctrlKey)return;
 if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
   const items=Array.from(railZone.querySelectorAll('.search-launch,#primary a,#sideLinks a')).filter(el=>!foldedNow()||!el.closest('#sideLinks')||el.hasAttribute('aria-current'));
   const i=items.indexOf(document.activeElement);
   if(i<0)return;
   e.preventDefault();
   const next=e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowUp'?-1:1)+items.length)%items.length;
   items[next].focus();
 }
}
function initNavigation(){
 initRailGrip();
 document.addEventListener('pointerdown',()=>{pointerUsed=true},true);
 document.addEventListener('click',navInteraction);
 document.addEventListener('keydown',menuKey,true);
 navPanel.addEventListener('cancel',e=>{e.preventDefault();closeNavigation()});
 window.addEventListener('resize',()=>{
   if(design!=='night')return;
   if(navLayer==='drawer'&&!useDrawer())closeNavigation(false);
   if(railDrag)endRailDrag(false);
   renderRailSize();
   if(dialog.open&&$('#railWidth')){
     $('#railWidth').min=availableBounds().min;$('#railWidth').max=widthLimit();$('#railWidth').value=visibleRailWidth();
     $('.rail-controls output').textContent=$('#railWidth').value+' px';
   }
 });
 window.addEventListener('storage',event=>{
   if(design!=='night')return;
   if(event.key===storagePrefix+'stars'){navStars=storedIds('stars',[]);updateNavigation()}
   if(event.key===storagePrefix+'drawer-width'&&!railDrag)setDrawerWidth(safeStore.get('drawer-width',drawerBounds.initial),false);
   if(event.key===storagePrefix+'sidebar'&&!railDrag){
    const val=safeStore.get('sidebar',{});
    if(Number.isFinite(val?.width))setRail(val.width,val.folded===true,false);
   }
 });
 const panel=preferences.get('panel');
 if(panel){
   const url=new URL(location.href);url.searchParams.delete('panel');replaceLocation(url);
   requestAnimationFrame(()=>{
     if(panel==='search')openNavigation('search',useDrawer()?$('.mobile-search'):$('.search-launch'));
     else if(panel==='drawer'&&useDrawer())openNavigation('drawer',$('.reveal-nav'));
     else if(['layout','width'].includes(panel)&&design==='night')sidebarSettings();
   });
 }
}
