'use strict';
// One project can appear under two views and many document selections.
// Keep their IDs separate, especially when a customer has several orders.
const projectState={
 id:'1268',visible:[],top:0,shown:null,restore:false,documentByProject:new Map()
};
const projectListURL=id=>'#projects'+(findOrder(id)?'/'+id:'');
const projectGraphURL=id=>tradeURL(id,projectState.documentByProject.get(id));
function currentProjectId(){
 if(here==='projects')return $('#projectList')?.dataset.selected||null;
 return mapView?.tradeId||selected?.id||mapView?.selection()||projectState.id;
}
function rememberProjectPosition(){
 const scroller=$('#projectScroll');
 if(scroller){
   projectState.top=scroller.scrollTop;
   projectState.shown=projectState.id;
 }
 if(mapView?.tradeId){
   projectState.id=mapView.tradeId;
   projectState.documentByProject.set(mapView.tradeId,mapView.selection());
 }
}
function projectResults(f=filter.projects,base=visibleRecords(f).result){
 const q=normalizeSearch(f.q).trim();
 if(!q)return base;
 // A PO shared by two sales orders should surface both projects.
 const ids=new Set([...base.map(o=>o.id),...tradeLookup(q).map(hit=>hit.o.id)]);
 const tokens=q.split(/\s+/);
 return sortRows(ledgerMatches({...f,q:''}).filter(o=>{
   const keys=normalizeSearch([o.name,recordId(o),number(o,0),number(o,1),o.goods,o.qty,o.from,o.to].join(' '));
   return ids.has(o.id)||tokens.every(term=>keys.includes(term));
 }),f);
}
function makeProjectVisible(o){
 // When the graph switched to a different order, only relax criteria which
 // actually exclude it. Sorting and all compatible filters stay untouched.
 const f=filter.projects;
 if(f.tab!=='all'&&f.tab!==cat(o))f.tab='all';
 if(f.mode!=='all'&&f.mode!==o.mode)f.mode='all';
 if(!dateMatches(o,f.period))f.period='any';
 if(f.q&&!projectResults(f).includes(o))f.q='';
}
const listSymbol='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4.5h10M7 10h10M7 15.5h10M3 4.5h.3M3 10h.3m-.3 5.5h.3"/></svg>';
function projectViews(o,mode){
 const list=mode==='list';
 const graphPath=o?(list?projectGraphURL(o.id):tradeURL(o.id,tradeSelection())):'';
 const graphLink=o?`href="${escapeHTML(graphPath)}"`:'role="link" aria-disabled="true"';
 return `<div class="project-identity"><h1 id="canvasTitle" tabindex="-1">项目管理</h1>
  <nav class="project-views" aria-label="项目视图">
   <a data-project-view="list" href="${projectListURL(o?.id)}" ${list?'aria-current="true"':''}>${listSymbol}列表</a>
   <a data-project-view="graph" ${graphLink} ${!list?'aria-current="true"':''}>${icon('network')}关系图</a>
  </nav></div>`;
}
function projectActions(o){
 if(!o)return '';
 const graph=tradeGraphData(o.id);
 const canCreate=Object.values(tradeOptions(o,graph)).some(Boolean);
 const action=canCreate?`<button type="button" id="createTrade" class="btn" aria-haspopup="dialog">${icon('plus')}新建单据</button>`:
  `<a id="openSale" href="${recordLink(o)}${isQuote(o)?'/compare':''}" class="btn">${icon(isQuote(o)?'compare':'doc')}${isQuote(o)?'对比报价':'查看订单'}</a>`;
 return `<button id="tradeProject" type="button" aria-haspopup="dialog" aria-label="切换项目，${projectLabel(o)}">
  <span>${o.name}</span>${icon('caret')}</button>${action}`;
}
function projectHeader(o,mode){
 return projectViews(o,mode)+`<div class="map-actions project-actions">${projectActions(o)}</div>`;
}
function projectList(){
 rememberProjectPosition();
 const f=filter.projects;
 const requested=findOrder(entryHash().split('/')[1]);
 if(requested){
   projectState.id=requested.id;
   makeProjectVisible(requested);
 }
 projectState.restore=true;
 main.innerHTML=`<section id="projectList" aria-labelledby="canvasTitle">
  <div class="map-heading project-heading">${projectHeader(null,'list')}</div>
  <div class="project-toolbar">
   <div class="tabs" role="group" aria-label="按项目状态筛选">${tabs()}</div>
   <div class="project-tools">
    <div class="project-search">
     <button type="button" data-project-search aria-label="搜索项目" aria-controls="query">${icon('search')}</button>
     <input type="search" id="query" inputmode="search" aria-keyshortcuts="/" placeholder="搜索项目" aria-label="搜索客户、商品、单号或供应商" autocomplete="off" value="${escapeHTML(f.q)}">
     <button type="button" data-cmd="erase" aria-label="清空搜索" ${f.q?'':'hidden'}>${icon('close')}</button>
    </div>
    <button class="filter-button" data-cmd="filters" aria-haspopup="dialog" aria-label="筛选与排序">${icon('filter')}<span>筛选</span><bdi hidden></bdi></button>
   </div>
  </div>
  <div class="applied" hidden></div>
  <div id="projectScroll" role="region" aria-label="项目列表" tabindex="0"><div id="rows"></div></div>
  <span class="visually-hidden" id="quantity" role="status"></span>
 </section>`;
 $('#query').addEventListener('input',e=>setQuery(e.target.value));
 $('#projectList').addEventListener('click',projectListClick);
 $('#projectList').addEventListener('keydown',projectListKeys);
 ledgerRows();
}
function projectPayment(t){
 if(!t)return '<span class="project-unsigned" aria-label="尚未签约">—</span>';
 const ratio=t.received*100/t.total;
 // Partial payments, even a final cent, cannot be mistaken for settlement.
 const label=ratio>99&&ratio<100?'>99%':ratio>0&&ratio<1?'<1%':Math.round(ratio)+'%';
 const title=`已收 ${tradeUSD(t.received)}，未收 ${tradeUSD(t.outstanding)}`;
 return `<span class="project-payment" role="img" aria-label="${title}" title="${title}" data-paid="${t.outstanding===0}">
   <span class="collection-track"><i style="width:${ratio}%"></i></span>${escapeHTML(label)}</span>`;
}
function projectRow(o,ledger){
 const code=recordId(o),balance=tradeTotals(ledger.documents,code);
 const key=projectLabel(o),count=tradeUnits(o.qty);
 const url=recordLink(o)+(isQuote(o)?'/compare':'');
 return `<tr class="project-row" data-project="${o.id}" data-current="false">
  <th class="pr-name" scope="row"><div class="pr-client">
    ${art(o,true)}
    <div><button type="button" data-select-project="${o.id}" aria-label="选择项目 ${key}" aria-pressed="false">${o.name}</button>
    <a class="pr-document" href="${url}" aria-label="查看${isQuote(o)?'报价':'订单'} ${code}"><bdi>${code}</bdi>${icon('doc')}</a></div></div>
  </th>
  <td class="pr-product"><span>${o.goods}</span><span class="pr-quantity">${count}</span></td>
  <td class="pr-route">${route(o)}</td>
  <td class="pr-money"><span class="pr-unit">USD </span>${amount(o.price)}</td>
  <td class="pr-payment">${projectPayment(balance)}</td>
  <td class="pr-date"><time datetime="${o.date.replaceAll('.','-')}" aria-label="交货日期 ${o.date}">${o.date}</time></td>
  <td class="pr-status">${stageHTML(o)}</td>
 </tr>`;
}
function projectRows(result){
 const ledger=readTradeLedger(),root=$('#projectList'),panel=$('#projectScroll');
 projectState.visible=result.map(o=>o.id);
 root.dataset.query=filter.projects.q?'filled':'';
 const head=`<thead><tr><th scope="col" class="pr-name">项目</th><th scope="col" class="pr-product">商品</th>
   <th scope="col" class="pr-route">运输路线</th>${sortColumn('price','金额 (USD)','pr-money')}
   <th scope="col" class="pr-payment">收款进度</th>${sortColumn('date','交货日期','pr-date')}
   <th scope="col" class="pr-status">状态</th></tr></thead>`;
 $('#rows').innerHTML=result.length?`<table class="project-table" aria-label="项目列表，金额单位为美元">${head}
   <tbody>${result.map(o=>projectRow(o,ledger)).join('')}</tbody></table>`:
  `<div class="empty">${icon('search')}<p>没有符合条件的项目</p>
   <button data-cmd="clear" class="textlink">清除筛选</button></div>`;
 const current=result.find(o=>o.id===projectState.id)||result[0];
 const restore=projectState.restore;
 projectState.restore=false;
 panel.scrollTop=restore?projectState.top:0;
 selectProject(current?.id,{write:!restore,reveal:!restore||projectState.shown!==current?.id});
}

function revealProjectRow(row){
 const scroll=$('#projectScroll');
 if(!scroll||!row||!scroll.clientHeight)return;
 const rect=scroll.getBoundingClientRect(),item=row.getBoundingClientRect();
 const top=rect.top+($('#projectScroll thead')?.offsetHeight||0);
 if(item.top<top)scroll.scrollTop+=item.top-top;
 else if(item.bottom>rect.bottom)scroll.scrollTop+=item.bottom-rect.bottom;
}
function selectProject(id,{write=true,reveal=false,focus=false}={}){
 const o=projectState.visible.includes(id)?findOrder(id):null;
 const root=$('#projectList');
 if(!root)return;
 root.dataset.selected=o?.id||'';
 if(o)projectState.id=o.id;
 for(const row of root.querySelectorAll('[data-project]')){
   const active=row.dataset.project===o?.id;
   row.dataset.current=String(active);
   const select=row.querySelector('[data-select-project]');
   select.setAttribute('aria-pressed',String(active));
   select.tabIndex=active?0:-1;
 }
 const graph=$('[data-project-view=graph]'),list=$('[data-project-view=list]');
 list.href=projectListURL(o?.id);
 if(o){
   graph.href=projectGraphURL(o.id);
   graph.removeAttribute('aria-disabled');graph.removeAttribute('role');
   if(write&&location.hash!==list.hash){
     replaceLocation(list.hash);
     if(location.hash!==list.hash&&['file:','blob:'].includes(location.protocol))location.replace(list.hash);
   }
 }else{
   graph.removeAttribute('href');
   graph.setAttribute('role','link');graph.setAttribute('aria-disabled','true');
 }
 $('#primary [data-page=projects]').href=projectListURL(projectState.id);
 root.querySelector('.project-actions').innerHTML=projectActions(o);
 const count=projectState.visible.length;
 $('#quantity').textContent=`共 ${count} 个项目`+(o?'，已选中 '+projectLabel(o):'');
 const row=root.querySelector('[data-current=true]');
 if(focus)row?.querySelector('[data-select-project]')?.focus({preventScroll:true});
 if(reveal)revealProjectRow(row);
}
function projectListClick(e){
 if(e.button!==0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
 const target=e.target;
 if(target.closest('[data-project-search]')){
   $('#query').focus();return;
 }
 const row=target.closest('[data-project]');
 if(row){
   if(window.getSelection()?.toString()&&!target.closest('a,button'))return;
   selectProject(row.dataset.project,{focus:!target.closest('a'),reveal:true});
   return;
 }
 const o=findOrder($('#projectList').dataset.selected);
 if(!o)return;
 if(target.closest('#tradeProject'))tradeProjectMenu(o);
 if(target.closest('#createTrade'))newTradeForm(o,null);
}
function projectListKeys(e){
 if(e.isComposing||e.altKey||e.metaKey||e.ctrlKey||dialog.open||navPanel.open)return;
 const fromSearch=e.target.id==='query',fromRow=e.target.closest('[data-select-project]');
 if(!fromRow&&!fromSearch&&e.target.id!=='projectScroll')return;
 const ids=projectState.visible;
 if(!ids.length||fromSearch&&!['ArrowDown','Enter'].includes(e.key))return;
 if(e.key==='Enter'&&!fromSearch){
   e.preventDefault();navigateTo(projectGraphURL(projectState.id));return;
 }
 if(!['ArrowDown','ArrowUp','Home','End','Enter'].includes(e.key))return;
 e.preventDefault();
 const i=ids.indexOf(projectState.id);
 const at=fromSearch?i:e.key==='Home'?0:e.key==='End'?ids.length-1:i+(e.key==='ArrowDown'?1:-1);
 selectProject(ids[bounded(at,0,ids.length-1)],{focus:true,reveal:true});
}
// Use real links for copying and opening in another tab. An already active
// view does nothing and selecting a row never adds a history entry.
main.addEventListener('click',e=>{
 const view=e.target.closest('[data-project-view]');
 if(!view||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey||e.button!==0)return;
 if(view.hasAttribute('aria-current')||!view.hasAttribute('href')){e.preventDefault();return}
 if(e.detail===0){
   const mode=view.dataset.projectView;
   window.addEventListener('hashchange',()=>{
     document.querySelector('[data-project-view="'+mode+'"]')?.focus({preventScroll:true});
   },{once:true});
 }
});
