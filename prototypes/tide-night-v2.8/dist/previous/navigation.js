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
 layoutTop:'<rect x="2.5" y="4" width="19" height="16" rx="2.5"/><path d="M3 9h18"/>',
 layoutSide:'<rect x="2.5" y="4" width="19" height="16" rx="2.5"/><path d="M9 4v16"/>',
 layoutTabs:'<rect x="2.5" y="4" width="19" height="16" rx="2.5"/><path d="M3 10h18M9 4v6m6-6v6"/>',
 fold:'<rect x="2.5" y="4" width="19" height="16" rx="2.5"/><path d="M8 4v16m8.5-11-3 3 3 3"/>',
 moreTab:'<path d="M12 5v14M5 12h14"/>',
 unpin:'<path d="m6 6 12 12M18 6 6 18"/>',
 tabPrev:'<path d="m14 6-6 6 6 6"/>',
 tabNext:'<path d="m10 6 6 6-6 6"/>'
});
const navPanel=$('#navPanel');
const navLayouts={
 top:{label:'顶部导航',symbol:'layoutTop'},
 side:{label:'侧边导航',symbol:'layoutSide'},
 tabs:{label:'多标签',symbol:'layoutTabs'}
};
const navPref=preferences.get('nav');
const knownLayout=name=>Object.hasOwn(navLayouts,name);
let navLayout=knownLayout(navPref)?navPref:safeStore.get('layout','top');
if(!knownLayout(navLayout))navLayout='top';
let sideFolded=navPref!=='side'&&safeStore.get('folded',false)===true;
let navTrigger=null,navLayer='',pointerUsed=false,skipEffect=false;
const narrow=()=>innerWidth<=760;
const layoutLabel=key=>key==='top'&&narrow()?'底部导航':navLayouts[key].label;
const useDrawer=()=>navLayout==='side'&&innerWidth<=1020;
const sideMounted=()=>design==='night'&&navLayout==='side'&&!useDrawer();
const mastHeight=()=>sideMounted()?0:$('#mast').offsetHeight;
const findOrder=id=>orders.find(o=>o.id===id);
const isKnown=id=>!!findOrder(id);
function storedIds(key,init){
 const value=safeStore.get(key,init);
 return Array.isArray(value)?[...new Set(value.filter(isKnown))]:init.slice();
}
let navStars=storedIds('stars',['1268','1267']);
let navRecent=storedIds('recent',[]);
let navTabs=storedIds('open-tabs',['1268','1267']);
const savedDocs=safeStore.get('docs',{});
const navDocs={};
for(const o of orders){
 const choice=savedDocs?.[o.id];
 if(['v1','v2','compare','order','inquiry'].includes(choice))navDocs[o.id]=choice;
}
const standardDoc=o=>isQuote(o)?'compare':'order';
const recordLink=o=>'#record/'+o.id;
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
 if(navLayout==='tabs'&&!navTabs.includes(id)){
   navTabs.push(id);safeStore.put('open-tabs',navTabs);
 }
}
function instantNavigation(){
 const skip=skipEffect;
 skipEffect=false;
 return skip||navLayout==='tabs'||!pointerUsed;
}
function starButton(o){
 const marked=navStars.includes(o.id);
 const label=(marked?'取消固定':'固定单据')+' '+recordId(o);
 return `<button type="button" class="star-link" data-nav="star" data-record-id="${o.id}" aria-label="${label}" aria-pressed="${marked}" title="${label}">${icon('star')}</button>`;
}
function rotateStar(id,button){
 const o=findOrder(id);if(!o)return;
 const inside=navPanel.contains(button);
 const marked=navStars.includes(id);
 navStars=marked?navStars.filter(k=>k!==id):[id,...navStars];
 safeStore.put('stars',navStars);

 updateNavigation();
 if(inside){
   const next=navPanel.querySelector('[data-nav="star"][data-record-id="'+id+'"]')||navPanel.querySelector('button,a');
   next?.focus({preventScroll:true});
 }else{
   const next=$('.dossier-crumb .star-link');
   next?.focus({preventScroll:true});
   toast(marked?'已从常用单据移除':'已固定到快速访问');
 }
}
function navigateTo(hash){
 if(!/^#(?:home|archive|record\/126[0-8](?:\/(?:v1|v2|compare|order|inquiry))?)$/.test(hash))return;
 closeNavigation(false);
 if(hash===location.hash||(!location.hash&&hash==='#home')){show();return;}
 location.hash=hash.slice(1);
}
function selectLayout(value){
 if(!knownLayout(value))return;
 const trigger=navTrigger;
 closeNavigation(false);
 const key=selected?'#document':'.section-title',start=$(key);
 const before=start?.getBoundingClientRect().top,scroll=scrollY;
 navLayout=value;safeStore.put('layout',value);
 if(value==='side'){sideFolded=false;safeStore.put('folded',false)}
 const url=new URL(location.href);
 url.searchParams.set('nav',value);url.searchParams.delete('panel');
 replaceLocation(url);
 rememberRecord();updateNavigation();
 if(scroll>0&&start)window.scrollBy(0,start.getBoundingClientRect().top-before);
 (trigger?.isConnected?trigger:$('.change-layout')).focus({preventScroll:true});
}
// Use a suffix only when two visible destinations would otherwise have the same name.
function menuName(o,peers){
 return peers.some(other=>other!==o&&other.name===o.name)?o.name+' · '+o.id:o.name;
}
function sideItem(o,kind,peers){
 const target=kind==='tasks'?recordLink(o)+(isQuote(o)?'/compare':''):resumeUrl(o);
 const chosen=o===selected;
 const text=kind==='tasks'?o.action:menuName(o,peers);
 const line=kind==='tasks'?o.name:recordId(o);
 const symbol=kind==='tasks'?taskIcons[o.id]:isQuote(o)?'quote':'doc';
 return `<a class="rail-item" data-jump href="${target}" aria-label="${text}，${line}" ${chosen?'aria-current="page"':''}>${icon(symbol)}<span><strong>${text}</strong>${kind==='tasks'&&taskList().filter(t=>t.action===o.action).length>1?`<small>${line}</small>`:''}</span></a>`;
}
function railGroup(label,items,kind){
 const caption=kind==='tasks'&&!useDrawer()?'':`<h2>${label}</h2>`;
 return items.length?`<section class="rail-group" aria-label="${label}">${caption}${items.map(o=>sideItem(o,kind,items)).join('')}</section>`:'';
}
function railContent(){
 const presses=railGroup('今日待办',taskList(),'tasks');
 const pinned=railGroup('常用单据',navStars.map(findOrder),'stars');
 const recent=railGroup('最近查看',navRecent.filter(id=>!navStars.includes(id)).slice(0,4).map(findOrder),'recent');
 return presses+pinned+recent;
}
function railHeader(){
 return `<div class="drawer-routes"><a href="#home" data-jump ${here==='home'?'aria-current="page"':''}>${icon('desk')}工作台</a><a href="#archive" data-jump ${here==='archive'?'aria-current="page"':''}>${icon('archive')}业务档案</a>
 <button data-open="recent" aria-controls="navPanel" aria-haspopup="dialog">${icon('history')}快速访问</button></div>`;
}
function dockHTML(){
 const navItem=(link,label,sym)=>`<a href="#${link}" aria-label="${label}" data-jump ${(here==='record'?origin:here)===link?'aria-current="'+(selected?'location':'page')+'"':''}>${icon(sym)}<span>${label}</span></a>`;
 return navItem('home','工作台','desk')+navItem('archive','业务档案','archive')+
  `<button data-open="tasks" aria-controls="navPanel" aria-expanded="false" aria-haspopup="dialog"><span class="dock-icon">${icon('checks')}<bdi class="task-number"></bdi></span><span>今日待办</span></button>
   <button data-open="recent" aria-controls="navPanel" aria-expanded="false" aria-haspopup="dialog">${icon('history')}<span>快速访问</span></button>`;
}
function updateCounts(){
 const count=taskList().length;
 $$('.task-number').forEach(el=>{
   el.textContent=count;el.hidden=count===0;
   const button=el.closest('button');
   button.setAttribute('aria-label',count?'今日待办，剩余 '+count+' 项':'今日待办已完成');
   if(sideMounted()&&sideFolded)button.title=button.getAttribute('aria-label');
   else button.removeAttribute('title');
 });
}
function paintRail(){
 const sec=$('#sideLinks');
 const top=sec.scrollTop;
 if(sideMounted()&&!sideFolded)sec.innerHTML=railContent();else sec.replaceChildren();
 sec.scrollTop=top;
 const fold=$('.fold-nav');
 fold.title=sideFolded?'展开侧边导航':'收起侧边导航';
 fold.setAttribute('aria-label',fold.title);
 fold.setAttribute('aria-expanded',String(!sideFolded));
}
function paintTabs(){
 const bar=$('#workspaceBar');
 if(navLayout!=='tabs'){bar.replaceChildren();return;}
 const tab=(label,link,sym,active,id)=>`<div class="file-tab ${active?'chosen':''} ${id?'file-doc':'file-main'}">
 <a data-jump href="${link}" aria-label="${id?label+'，'+recordId(findOrder(id)):label}" ${active?'aria-current="page"':''}>${icon(sym)}<span>${label}</span></a>
 ${id?`<button data-nav="close-tab" data-record-id="${id}" aria-label="关闭 ${label} 的标签" title="关闭标签">${icon('close')}</button>`:''}</div>`;
 const openOrders=navTabs.map(findOrder);
 const group=tab('工作台','#home','desk',here==='home')+tab('业务档案','#archive','archive',here==='archive')+
  openOrders.map(o=>tab(menuName(o,openOrders),resumeUrl(o),isQuote(o)?'quote':'doc',o===selected,o.id)).join('');
 const oldScroll=bar.querySelector('.file-list')?.scrollLeft||0;
 bar.innerHTML=`<div class="wrap file-wrap" role="navigation" aria-label="已打开的业务">
 <button class="tab-shift" data-nav="previous" aria-label="向前浏览标签" hidden>${icon('tabPrev')}</button>
 <div class="file-list">${group}</div>
 <button class="tab-shift" data-nav="following" aria-label="向后浏览标签" hidden>${icon('tabNext')}</button>
 <button class="add-file" data-open="search" aria-controls="navPanel" aria-expanded="false" aria-haspopup="dialog" aria-label="添加业务标签" title="搜索并打开业务">${icon('moreTab')}</button></div>`;
 const list=bar.querySelector('.file-list');
 list.scrollLeft=oldScroll;
 list.addEventListener('scroll',paintTabLimits,{passive:true});
 fitTabs();
}
function fitTabs(){
 const list=$('.file-list');if(!list)return;
 const width=$('.file-wrap').clientWidth-$('.add-file').offsetWidth;
 const arrows=list.scrollWidth>width+1&&innerWidth>760;
 $$('.tab-shift').forEach(el=>el.hidden=!arrows);
 const current=list.querySelector('.chosen');
 if(current){
   const item=current.getBoundingClientRect(),visible=list.getBoundingClientRect();
   if(item.left<visible.left)list.scrollLeft+=item.left-visible.left;
   else if(item.right>visible.right)list.scrollLeft+=item.right-visible.right;
 }
 paintTabLimits();
}
function paintTabLimits(){
 const list=$('.file-list');if(!list)return;
 $('[data-nav="previous"]').disabled=list.scrollLeft<=1;
 $('[data-nav="following"]').disabled=list.scrollLeft+list.clientWidth>=list.scrollWidth-1;
}
function closeTab(id){
 const index=navTabs.indexOf(id);if(index<0)return;
 navTabs.splice(index,1);
 safeStore.put('open-tabs',navTabs);
 if(selected?.id===id){
   const next=navTabs[index]||navTabs.at(-1);
   navigateTo(next?resumeUrl(findOrder(next)):'#'+origin);
 }else{
   paintTabs();
   const next=navTabs[index]||navTabs.at(-1);
   ($('.file-tab [data-record-id="'+next+'"]')||$('.file-tab.chosen a'))?.focus({preventScroll:true});
 }
}
function paintLayoutTrigger(){
 const control=$('.change-layout');
 control.querySelector('i').innerHTML=icon(navLayouts[navLayout].symbol);
 control.setAttribute('aria-label','切换导航布局，当前为'+layoutLabel(navLayout));
}
function updateNavigation(){
 const night=design==='night';
 if(!night){closeNavigation(false);delete document.body.dataset.nav;delete document.documentElement.dataset.nav;return;}
 document.body.dataset.nav=navLayout;
 document.documentElement.dataset.nav=navLayout;
 document.body.dataset.folded=String(sideFolded);
 paintLayoutTrigger();
 $$('#handDock a').forEach(link=>{
   if(link.hash==='#'+(selected?origin:here))link.setAttribute('aria-current',selected?'location':'page');
   else link.removeAttribute('aria-current');
 });
 updateCounts();paintRail();paintTabs();
 const star=$('.dossier-crumb .star-link');
 if(star&&selected)star.outerHTML=starButton(selected);
 if(navPanel.open&&['recent','tasks','drawer'].includes(navLayer)){
   const top=navPanel.scrollTop;
   showPanelContents();navPanel.scrollTop=top;
 }
}

const panelTitles={tasks:'今日待办',recent:'快速访问',layout:'导航布局',search:'搜索全部业务',drawer:'潮汐'};
function layoutContents(){
 const canCompare=!isMenuStudio&&location.protocol!=='file:'&&location.protocol!=='blob:';
 const options=Object.keys(navLayouts).map(key=>
   `<button class="layout-choice" data-layout-option="${key}" aria-pressed="${key===navLayout}">
     <span class="layout-preview layout-${key}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
     <span>${layoutLabel(key)}</span>
    </button>`).join('');
 return `<div class="layout-options" role="group" aria-label="切换导航布局">${options}</div>${canCompare?
   `<a href="../compare.html" class="compare-nav" target="_blank" rel="noopener" aria-label="对照三种菜单，在新标签页打开">${icon('compare')}${narrow()?'切换对照':'同屏对照'}</a>`:''}`;
}
function tasksContents(){
 const upcoming=taskList();
 const items=upcoming.map(o=>`<a data-jump class="nav-order task-order" href="${recordLink(o)}${isQuote(o)?'/compare':''}">
   ${icon(taskIcons[o.id])}<span class="nav-data"><strong>${o.name}</strong><bdi>${recordId(o)}</bdi></span>
   <span class="nav-due">${o.action}</span></a>`).join('');
 return `<div class="tasks-list">${items||`<div class="nav-empty">${icon('checkRing')}<strong>今日待办已全部完成</strong></div>`}</div>
   <div class="nav-foot only-action">${upcoming.length?
      '<button data-nav="filter-tasks" aria-label="在业务档案查看待处理业务">全部待办</button>':'<button data-nav="restore">恢复初始待办</button>'}</div>`;
}
function accessRow(o){
 const resume=resumeUrl(o),state=navDocs[o.id]||standardDoc(o);
 const title=({v1:'报价 V1',v2:'报价 V2',compare:'报价对比',order:'销售订单',inquiry:'来源询盘'})[state];
 const code=number(o,state==='inquiry'?0:state==='order'?2:1);
 return `<div class="access-row"><a class="nav-order" href="${resume}" data-jump aria-label="${o.name}，${title}，${code}">
   ${icon(o.mode)}<span class="nav-data"><strong>${o.name}</strong><bdi>${code}</bdi></span>
   ${['inquiry','order'].includes(state)?'':`<span class="access-kind">${title}</span>`}</a>${starButton(o)}</div>`;
}
function recentContents(){
 const unpinned=navRecent.filter(id=>!navStars.includes(id));
 function rows(group,label){
   if(!group.length)return '';
   return `<div class="access-section"><h3>${label}</h3>${group.map(id=>accessRow(findOrder(id))).join('')}</div>`;
 }
 const items=rows(navStars,'常用单据')+rows(unpinned,'最近查看');
 return `${items||'<div class="nav-empty">暂无记录</div>'}
   <div class="nav-foot"><button data-open="search" aria-haspopup="dialog" aria-controls="navPanel">${icon('search')}搜索业务</button>
   ${navRecent.length?'<button class="muted-action" data-nav="clear-recent" aria-label="清空最近查看">清空最近</button>':''}</div>`;
}
function searchContents(){
 return `<div class="find-head">${icon('search')}
  <input type="search" inputmode="search" id="globalQuery" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="搜索业务" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="globalMatches" aria-label="搜索客户、单号、港口或商品">
  <button type="button" data-nav="clear-search" aria-label="清空全局搜索" hidden>${icon('close')}</button>
  <button data-nav="exit" class="cancel-search" aria-keyshortcuts="Escape" aria-label="关闭搜索">取消</button></div>
  <div class="find-summary visually-hidden" role="status"></div><div id="globalMatches" role="listbox" aria-label="业务搜索结果"></div>`;
}
function showPanelContents(){
 const title=panelTitles[navLayer];
 const showHeading=navPanel.dataset.modal==='true'&&navLayer!=='search';
 const heading=`<h2 id="navPanelTitle" class="${showHeading?'':'visually-hidden'}">${title}</h2>`;
 const head=showHeading?`<div class="nav-head">${navLayer==='drawer'?`<img src="${$('#brand').getAttribute('src')}" alt="">`:''}${heading}
    <button class="dismiss-nav" type="button" aria-label="关闭菜单" data-nav="exit">${icon('close')}</button></div>`:heading;
 const inner=({tasks:tasksContents,recent:recentContents,layout:layoutContents,search:searchContents,drawer:()=>railHeader()+railContent()})[navLayer]();
 navPanel.innerHTML=head+inner;
 if(navLayer==='search')setupSearch();
}
const normalizeSearch=text=>String(text).normalize('NFKC').toLowerCase().replace(/[‐‑–—-]/g,'');
function lookup(value){
 const normalized=normalizeSearch(value).trim();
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
 return results;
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

function positionPanel(){
 if(!navLayer||navPanel.dataset.modal==='true')return;
 const at=navTrigger?.getBoundingClientRect();
 if(!at)return;
 const side=sideMounted();
 const room=innerHeight-28;
 navPanel.style.setProperty('--room',Math.max(180,side?room:room-at.bottom)+'px');
 const width=navPanel.offsetWidth, height=navPanel.offsetHeight;
 const x=side?$('#mast').getBoundingClientRect().right+10:navLayer==='layout'?at.right-width:at.left-15;
 const y=side?Math.max(12,Math.min(at.top,innerHeight-height-12)):mastHeight()+7;
 const left=Math.max(12,Math.min(x,document.documentElement.clientWidth-width-12));
 navPanel.style.left=left+'px';navPanel.style.top=y+'px';
 navPanel.style.transformOrigin=side?'left '+Math.max(0,at.top+at.height/2-y)+'px':Math.min(width,Math.max(0,at.left+at.width/2-left))+'px top';
}
function closeNavigation(restore=true){
 if(!navLayer&&!navPanel.open)return;
 const trigger=navTrigger;
 navTrigger=null;navLayer='';
 if(navPanel.open)navPanel.close();
 navPanel.replaceChildren();
 navPanel.removeAttribute('style');
 document.documentElement.classList.remove('nav-modal');
 $$('[data-open][aria-expanded=true]').forEach(b=>b.setAttribute('aria-expanded','false'));
 if(restore&&trigger?.isConnected)trigger.focus({preventScroll:true});
}
function openNavigation(name,trigger,keyboard=false){
 if(design!=='night'||dialog.open||!Object.hasOwn(panelTitles,name))return;
 if(navLayer===name&&navPanel.open){closeNavigation();return;}
 const originTrigger=navPanel.contains(trigger)?navTrigger:trigger;
 closeNavigation(false);
 navLayer=name;navTrigger=originTrigger;
 const modal=narrow()||name==='search'||name==='drawer'||(useDrawer()&&name!=='layout');
 navPanel.dataset.layer=name;
 navPanel.dataset.modal=String(modal);
 navPanel.dataset.input=keyboard?'keyboard':'pointer';
 navTrigger?.setAttribute('aria-expanded','true');
 showPanelContents();hideNotice();
 if(modal){document.documentElement.classList.add('nav-modal');navPanel.showModal()}
 else if(navPanel.show)navPanel.show();
 else navPanel.setAttribute('open','');
 navPanel.scrollTop=0;
 positionPanel();
 const primary=navPanel.querySelector('#globalQuery,.layout-choice[aria-pressed="true"],.nav-order,.drawer-routes a,[data-nav="restore"]');
 if(primary)primary.focus({preventScroll:true});
 else navPanel.querySelector('button')?.focus({preventScroll:true});
}
function executeNav(control){
 const id=control.dataset.recordId;
 switch(control.dataset.nav){
  case 'exit':closeNavigation();break;
  case 'star':rotateStar(id,control);break;
  case 'fold':{
   sideFolded=!sideFolded;safeStore.put('folded',sideFolded);
   closeNavigation(false);updateNavigation();
   control.focus({preventScroll:true});break;
  }
  case 'previous':case 'following':{
   const list=$('.file-list');
   list.scrollLeft+=Math.max(150,list.clientWidth*.68)*(control.dataset.nav==='previous'?-1:1);paintTabLimits();break;
  }
  case 'close-tab':closeTab(id);break;
  case 'clear-recent':
   navRecent=[];safeStore.put('recent',[]);
   updateNavigation();positionPanel();navPanel.querySelector('.nav-order,button')?.focus({preventScroll:true});break;
  case 'clear-search':
   $('#globalQuery').value='';showMatches();$('#globalQuery').focus({preventScroll:true});break;
  case 'restore':closeNavigation();askReset();break;
  case 'filter-tasks':
   filter.archive={...defaults(),tab:'todo'};
   delete positions.archive;navigateTo('#archive');break;
 }
}
function navInteraction(e){
 if(design!=='night')return;
 const open=e.target.closest('button[data-open]');
 const cmd=e.target.closest('button[data-nav]');
 const picked=e.target.closest('[data-layout-option]');
 const jump=e.target.closest('a[data-jump]');
 if(open){
   e.preventDefault();openNavigation(open.dataset.open,open,e.detail===0);return;
 }
 if(cmd){e.preventDefault();executeNav(cmd);return;}
 if(picked){e.preventDefault();selectLayout(picked.dataset.layoutOption);return;}
 if(jump&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey){
   e.preventDefault();navigateTo(jump.hash);return;
 }
 if(e.target===navPanel){
   const b=navPanel.getBoundingClientRect();
   if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeNavigation();
 }
}
function menuKey(e){
 if(design!=='night'||e.isComposing||e.keyCode===229||dialog.open)return;
 pointerUsed=false;
 const cmdKey=e.metaKey||e.ctrlKey;
 if(cmdKey&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='k'){
  e.preventDefault();e.stopPropagation();if(e.repeat)return;
  openNavigation('search',$('.search-launch'),true);return;
 }
 if(cmdKey||e.altKey)return;
 if(!navPanel.open){
   const trigger=e.target.closest('[data-open]');
   if(trigger&&e.key==='ArrowDown'){
    e.preventDefault();openNavigation(trigger.dataset.open,trigger,true);return;
   }
   if(e.key==='/'&&selected&&!e.target.closest('input,textarea,select,[contenteditable]')){
     e.preventDefault();openNavigation('search',$('.search-launch'),true);
   }
   const file=e.target.closest('.file-tab');
   if(file){
    const tabs=$$('.file-tab a'),i=tabs.findIndex(a=>file.contains(a));
    if(e.key==='Delete'&&file.querySelector('button')){e.preventDefault();file.querySelector('button').click();return;}
    if(['ArrowLeft','ArrowRight','End','Home'].includes(e.key)){
      e.preventDefault();
      const n=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
      tabs[n]?.focus();
    }
   }
   return;
 }
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeNavigation();return;}
 if(e.key==='/')e.stopPropagation();
 if(navLayer==='search')return;
 if(navLayer==='layout'&&['ArrowLeft','ArrowRight'].includes(e.key)){
   const choices=Array.from(navPanel.querySelectorAll('.layout-choice'));
   const i=choices.indexOf(document.activeElement);
   if(i<0)return;
   e.preventDefault();
   choices[(i+(e.key==='ArrowLeft'?-1:1)+choices.length)%choices.length].focus();
   return;
 }
 if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
  const options=Array.from(navPanel.querySelectorAll('.layout-choice,.nav-order,.rail-item,.drawer-routes a,.drawer-routes button,.nav-foot button,.compare-nav'));
  if(!options.length)return;
  e.preventDefault();
  const i=options.indexOf(document.activeElement);
  const next=e.key==='Home'?0:e.key==='End'?options.length-1:(i+(e.key==='ArrowUp'?-1:1)+options.length)%options.length;
  options[next].focus();
 }
}
function navTriggerFor(name){
 if(name==='drawer')return $('.reveal-nav');
 if(name==='layout')return $('.change-layout');
 if(name==='search')return $('.search-launch');
 if(narrow()&&navLayout==='top')return $('#handDock [data-open="'+name+'"]');
 if(useDrawer())return $('.reveal-nav');
 return $('#primary [data-open="'+name+'"]');
}
function initNavigation(){
 if(isMenuStudio)initStudio();
 $('#handDock').innerHTML=dockHTML();

 document.addEventListener('pointerdown',e=>{
   pointerUsed=true;
   if(navPanel.open&&!navPanel.contains(e.target)&&!e.target.closest('button[data-open]'))closeNavigation(false);
 },true);
 document.addEventListener('focusin',e=>{
   if(navPanel.open&&navPanel.dataset.modal==='false'&&!navPanel.contains(e.target)&&e.target!==navTrigger&&!e.target.closest('button[data-open]'))closeNavigation(false);
 });
 document.addEventListener('click',navInteraction);
 document.addEventListener('keydown',menuKey,true);
 document.addEventListener('auxclick',e=>{
   const item=e.target.closest('.file-doc');
   if(e.button===1&&item){e.preventDefault();closeTab(item.querySelector('button').dataset.recordId)}
 });
 navPanel.addEventListener('cancel',e=>{e.preventDefault();closeNavigation()});
 let lastWidth=innerWidth;
 window.addEventListener('resize',()=>{
   if(design!=='night')return;
   if(lastWidth!==innerWidth){
     const changed=[760,1020].some(w=>(lastWidth<=w)!==(innerWidth<=w));
     lastWidth=innerWidth;
     if(changed){
       if(navLayer&&navLayer!=='search')closeNavigation(false);
       paintLayoutTrigger();updateCounts();paintRail();
     }
   }
   fitTabs();positionPanel();
 });
 if(document.fonts)document.fonts.ready.then(()=>{fitTabs();positionPanel()});
 const initial=preferences.get('panel');
 if(initial&&Object.hasOwn(panelTitles,initial)){
   const url=new URL(location.href);url.searchParams.delete('panel');replaceLocation(url);
   requestAnimationFrame(()=>{
     const type=initial==='drawer'&&!useDrawer()?'layout':initial;
     openNavigation(type,navTriggerFor(type),true);
   });
 }
}

// The comparison page has a private in-memory copy. Only navigation and task IDs are shared.
function reportStudio(op,arg){
 if(!isMenuStudio)return;
 parent.postMessage({type:'night-report',op,arg},location.origin==='null'?'*':location.origin);
}
function initStudio(){
 let cropped=false,commanded=null;
 window.addEventListener('message',e=>{
  if(e.source!==parent||e.data?.type!=='night-menu'||(location.origin!=='null'&&e.origin!==location.origin))return;
  const {op,arg}=e.data;
  if(op==='go'&&typeof arg==='string'){
   if(location.hash==='#'+arg||(!location.hash&&arg==='home'))return;
   commanded=arg;skipEffect=true;navigateTo('#'+arg);
  }
  if(op==='rail'){
    cropped=arg===true;
    main.inert=cropped;
    if(cropped&&sideFolded){sideFolded=false;updateNavigation()}
  }
  if(op==='done'&&Array.isArray(arg)){
   scratchStore.set('done',arg.filter(x=>transactionIds.includes(x)));
   syncProgress();
  }
 });
 document.addEventListener('click',e=>{
  const layoutOption=e.target.closest('[data-layout-option]');
  if(layoutOption){
   e.preventDefault();e.stopImmediatePropagation();closeNavigation();
   reportStudio('zoom',layoutOption.dataset.layoutOption);return;
  }
  if(cropped&&e.target.closest('[data-open],[data-cmd=styles],[data-nav=fold]'))reportStudio('zoom',navLayout);
 },true);
 document.addEventListener('keydown',e=>{
   if(cropped&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k')reportStudio('zoom',navLayout);
 },true);
 window.addEventListener('hashchange',()=>{
   const target=location.hash.slice(1)||'home';
   if(commanded!==target)reportStudio('route',target);
   commanded=null;
 });
 reportStudio('ready',navLayout);
}
