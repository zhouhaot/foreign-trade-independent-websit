'use strict';
const periodNames={any:'全部日期',week:'未来 7 天',month:'未来 30 天',past:'交货日已过'};
const modeNames={all:'全部运输',sea:'海运',air:'空运'};
const sortOptions={'none':'默认顺序','price:desc':'金额从高到低','price:asc':'金额从低到高','date:asc':'交货日从早到晚','date:desc':'交货日从晚到早'};
const currentDay=Date.UTC(2026,11,27);
function deadlineOf(o){
 const [year,month,day]=o.date.split('.').map(Number);
 return (Date.UTC(year,month-1,day)-currentDay)/86400000;
}
function dateMatches(o,period){
 const days=deadlineOf(o);
 return period==='past'?days<0:period==='week'?days>=0&&days<7:period==='month'?days>=0&&days<30:true;
}
function ledgerMatches(f){
 const words=f.q.toLowerCase().trim().split(/\s+/);
 return orders.filter(o=>{
   if(f.tab!=='all'&&cat(o)!==f.tab)return false;
   if(f.mode!=='all'&&o.mode!==f.mode)return false;
   if(!dateMatches(o,f.period))return false;
   const text=[o.name,o.from,o.to,o.from+o.to,o.goods,o.price,money(o.price),o.date,stage(o),action(o),modeNames[o.mode],
     number(o,0),number(o,1),recordId(o)].join(' ').toLowerCase();
   return words.every(word=>text.includes(word));
 });
}
function sortRows(list,f){
 if(!f.sort||design!=='night')return list;
 const order=f.asc?1:-1;
 return list.slice().sort((a,b)=>order*(f.sort==='price'?a.price-b.price:a.date.localeCompare(b.date)));
}
function buildColumns(){
 return '<span>客户 / 单号</span><span>运输路线</span><span class="cash">金额 (USD)</span><span class="deadline">交货日期</span><span>当前状态</span><span class="next" style="color:inherit;font:inherit">下一步</span>';
}
function visibleRecords(f) {
 const recent = here==='home' && f.tab==='all' && !f.q.trim() && f.mode==='all' && f.period==='any';
 const list = ledgerMatches(f);
 return {recent, result: sortRows(recent ? list.slice(0,6) : list, f)};
}
function ledgerHome(){
 const f=filter[here],home=here==='home',tasks=here==='tasks';
 document.body.dataset.compact=String(compact);
 main.innerHTML=`${home?nightCover():''}<section class="wrap ledger shelf ${home?'':'archives'}" aria-label="${home?'近期业务':pageNames[here]}">
 <div class="section-title">
 ${home?'<h2>近期业务</h2>':`<h1>${pageNames[here]}</h1>`}
 ${tasks?'':`<div class="tabs" role="group" aria-label="按业务状态筛选">${tabs()}</div>`}
 <div class="controls">
 <div class="search">${icon('search')}<input id="query" inputmode="search" type="search" autocomplete="off" placeholder="搜索" aria-keyshortcuts="/" aria-label="搜索客户、单号、城市或商品" value="${escapeHTML(f.q)}">
 <button data-cmd="erase" aria-label="清空搜索" ${f.q?'':'hidden'}>${icon('close')}</button></div>
 <button class="filter-button" data-cmd="filters" aria-haspopup="dialog">${icon('filter')}<span>筛选</span><bdi hidden></bdi></button>
 <button data-cmd="density" class="density" aria-pressed="${compact}" aria-label="紧凑视图">${icon(compact?'spacious':'dense')}<span>${compact?'舒展':'紧凑'}</span></button>
 </div></div>
 <div class="applied" hidden></div><div id="rows"></div><span class="visually-hidden" id="quantity" role="status"></span></section>`;
 $('#query').addEventListener('input',e=>setQuery(e.target.value));
 ledgerRows();
}
function setQuery(value){
 filter[here].q=value;
 if($('#query').value!==value)$('#query').value=value;
 $('[data-cmd="erase"]').hidden=!value;
 ledgerRows();
}
function toggleDensity(){
 compact=!compact;
 safeStore.put('compact',compact);
 const url=new URL(location.href);
 if(url.searchParams.has('view')){
   url.searchParams.delete('view');
   replaceLocation(url);
 }
 const previous=$('.section-title').getBoundingClientRect().top;
 const scroll=scrollY;
 document.body.dataset.compact=String(compact);
 const toggle=$('.density');
 toggle.setAttribute('aria-pressed',String(compact));
 toggle.innerHTML=`${icon(compact?'spacious':'dense')}<span>${compact?'舒展':'紧凑'}</span>`;
 if(scroll>0)window.scrollBy(0,$('.section-title').getBoundingClientRect().top-previous);
}
function sortLedger(id){
 const f=filter[here];
 if(f.sort!==id){f.sort=id;f.asc=id==='date'}
 else if(f.asc===(id==='date'))f.asc=!f.asc;
 else f.sort=null;
 ledgerRows();
 document.querySelector(`[data-cmd="sort"][data-id="${id}"]`)?.focus({preventScroll:true});
}
function sortColumn(id,label,cls){
 const f=filter[here],active=f.sort===id;
 const next=!active?(id==='price'?'降序':'升序'):f.asc===(id==='date')?(f.asc?'降序':'升序'):'恢复默认顺序';
 return `<th class="${cls}" scope="col" aria-sort="${active?(f.asc?'ascending':'descending'):'none'}">
 <button class="sort-col" data-id="${id}" data-cmd="sort" title="${next}" aria-label="${label}，点按${next}">${label}${icon(active?(f.asc?'up':'down'):'sort')}</button></th>`;
}
function rowHTML(o){
 const url='#record/'+o.id;
 const title=`查看 ${o.name}，${recordId(o)}`;
 return `<tr class="record" data-record="${o.id}">
 <td class="customer"><a href="${url}" class="row-link" aria-label="${title}"><strong>${o.name}</strong><span class="row-meta"><bdi>${recordId(o)}</bdi><span class="compact-date">${o.date} 交货</span></span></a></td>
 <td class="journey-cell">${route(o)}</td>
 <td class="cargo-cell">${o.goods}</td>
 <td class="cash"><span class="mobile-unit">USD </span>${amount(o.price)}</td>
 <td class="deadline"><time datetime="${o.date.replaceAll('.','-')}">${o.date}</time><span class="mobile-delivery"> 交货</span></td>
 <td class="status-cell">${stageHTML(o)}</td>
 <td class="next">${active(o)?command(o,'act-now',true):`<a href="${url}" class="read-more" aria-label="${o.name}，${action(o)}">${action(o)}</a>`}</td>
 </tr>`;
}
function ledgerRows(){
 const f=filter[here],{result,recent}=visibleRecords(f);
 const applied=[];
 if(f.mode!=='all')applied.push(['mode',modeNames[f.mode]]);
 if(f.period!=='any')applied.push(['period',periodNames[f.period]]);
 if(f.sort)applied.push(['sort',sortOptions[f.sort+':'+(f.asc?'asc':'desc')]]);
 const strip=$('.applied');
 strip.hidden=applied.length===0;
 strip.classList.toggle('sort-only',applied.length===1&&!!f.sort);
 strip.innerHTML=applied.map(([key,value])=>`<button data-cmd="drop-filter" data-id="${key}" aria-label="取消${value}">${value}${icon('close')}</button>`).join('')+
   `<button data-cmd="drop-filter" data-id="all">清除筛选</button>`;
 const badge=$('.filter-button bdi');
 badge.hidden=!applied.length;badge.textContent=applied.length;
 $('.filter-button').classList.toggle('has-filter',applied.length>0);
 $('#quantity').textContent=`共 ${result.length} 笔业务`;
 if(here==='projects')return projectRows(projectResults(f,result));
 const empty=f.tab==='todo'&&!taskList().length;
 const table=`<table class="manifest" aria-label="业务列表，金额单位为美元"><thead>
 <tr><th class="customer" scope="col">客户 / 单号</th><th class="journey-cell" scope="col">运输路线</th>
 <th class="cargo-cell" scope="col">商品</th>${sortColumn('price','金额 (USD)','cash')}${sortColumn('date','交货日期','deadline')}
 <th class="status-cell" scope="col">状态</th><th class="next" scope="col">下一步</th></tr></thead>
 <tbody class="entries">${result.map(rowHTML).join('')}</tbody></table>`;
 $('#rows').innerHTML=result.length?table+`<div class="endline">${recent?'':`<span>共 ${result.length} 笔业务</span>`}${here==='home'?'<a href="#archive" class="textlink">全部业务档案</a>':''}</div>`:
 `<div class="empty">${icon(empty?'checkRing':'search')}<p>${empty?'今日待办已全部完成':'没有符合条件的业务'}</p>${here==='tasks'?(empty?'<button class="textlink" data-cmd="reset">恢复初始待办</button>':'<button data-cmd="clear" class="textlink">清除筛选</button>'):'<button data-cmd="clear" class="textlink">查看全部业务</button>'}</div>`;
}
function removeFilter(id){
 const f=filter[here],keys=id==='all'?['sort','period','mode']:[id];
 keys.forEach(key=>f[key]=defaults()[key]);
 ledgerRows();
 $('.filter-button').focus({preventScroll:true});
}
function filterValues(){
 const data=new FormData($('#ledger-filters'));
 const [key,order]=String(data.get('sort')).split(':');
 return {...filter[here],mode:data.get('mode'),period:data.get('period'),sort:key==='none'?null:key,asc:order==='asc'};
}
function showFilters(){
 const f=filter[here];
 function group(name,title,choices,current){
  return `<fieldset class="filter-${name}"><legend>${title}</legend><div class="option-grid">${Object.entries(choices).map(([value,label])=>
    `<label><input type="radio" name="${name}" value="${value}" ${value===current?'checked':''}><span>${label}</span></label>`
  ).join('')}</div></fieldset>`;
 }
 pop('筛选与排序',`<form id="ledger-filters">
 ${group('mode','运输方式',modeNames,f.mode)}
 ${group('period','交货日期',periodNames,f.period)}
 ${group('sort','排序方式',sortOptions,f.sort?f.sort+':'+(f.asc?'asc':'desc'):'none')}
 <div class="pop-bottom"><button type="button" data-cmd="filter-reset" class="textlink">重置</button>
 <button type="submit" class="btn">查看结果</button></div></form>`,'filter-sheet');
 $('#ledger-filters').addEventListener('change',updatePreviewCount);
 $('#ledger-filters').addEventListener('submit',e=>{e.preventDefault();applyFilterForm()});
 updatePreviewCount();
}
function updatePreviewCount(){
 const f=filterValues(),items=visibleRecords(f).result;
 $('#ledger-filters [type="submit"]').textContent=here==='projects'?
   `显示 ${projectResults(f,items).length} 个项目`:`显示 ${items.length} 笔业务`;
}
function clearFilterForm(){
 for(const name of ['mode','period','sort'])$(`#ledger-filters [name="${name}"]`).checked=true;
 updatePreviewCount();
}
function applyFilterForm(){
 filter[here]=filterValues();
 dialog.close();ledgerRows();$('.filter-button').focus({preventScroll:true});
}
main.addEventListener('click',e=>{
 const tr=e.target.closest('tr.record');
 if(!tr||e.target.closest('a,button')||e.button!==0||window.getSelection()?.toString())return;
 tr.querySelector('a.row-link').click();
});
