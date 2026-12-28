'use strict';
function tradeLookup(q){
 const ledger=readTradeLedger(),hits=[];
 for(const d of ledger.documents){
   if(!Object.hasOwn(tradePrefixes,d.kind))continue;
   const batch=d.batch?ledger.documents.find(s=>s.id===d.batch):null;
   const refs=d.lines||d.allocations||d.cargo||batch?.cargo||[];
   const label=tradeKinds[d.kind];
   for(const ref of refs){
     const o=tradeForCode(ref.order);
     const index=normalizeSearch([label,d.id,d.reference,d.supplier,d.category,o.name,o.goods,o.from,o.to].join(' '));
     if(q.split(/\s+/).every(token=>index.includes(token)))hits.push({o,label,num:d.id,url:tradeURL(o.id,d.id),status:d.status});
   }
 }
 return hits;
}
const tradeTransport=o=>o.mode==='air'?'airbill':'bill';
function tradeOptions(o,graph){
 const totals=graph.totals;
 if(!totals)return {};
 return {purchase:totals.uncovered,shipment:totals.unallocated,
   [tradeTransport(o)]:pendingBills(graph.documents,graph.focus).length,receipt:totals.outstanding};
}
function tradeHeading(o){
 projectState.id=o.id;
 return projectHeader(o,'graph');
}
function tradeProjectMenu(o){
 pop('切换项目',`<div id="tradeProjects">${orders.map(row=>`<a href="${here==='projects'?projectListURL(row.id):tradeURL(row.id)}" ${row===o?'aria-current="page"':''}>
   ${icon(row.mode)}<span><strong>${row.name}</strong><bdi>${recordId(row)}</bdi></span>
   <span class="trade-destination">${row.from} → ${row.to}</span>${stageHTML(row)}
  </a>`).join('')}</div>`,'trade-sheet trade-list');
 $('#tradeProjects').addEventListener('click',e=>{
   const hit=e.target.closest('a');
   if(!hit||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
   e.preventDefault();dialog.close();
   if(here==='projects'){
     const next=findOrder(hit.hash.split('/')[1]);
     if(projectState.visible.includes(next?.id))selectProject(next.id,{reveal:true});
     else if(next){makeProjectVisible(next);projectState.id=next.id;replaceLocation(hit.hash);projectList()}
     return;
   }
   navigateTo(hit.hash);
 });
 $('#tradeProjects [aria-current]')?.focus();
}
const tradeIcon=d=>({purchase:'box',shipment:d.mode,bill:'bill',airbill:'bill',receipt:'receipt',order:'doc',inquiry:'doc',quote:'quote'}[d.kind]);
const tradeTitle=d=>d.kind==='quote'?'报价 V'+d.version:tradeKinds[d.kind];
function tradeState(d){
 const tone=/待|草稿|计划/.test(d.status)?'todo':/已成交|已完成|到账|已签发|已交付|已核对|已备齐/.test(d.status)?'done':'doing';
 return `<span class="stage" data-tone="${tone}">${d.status}</span>`;
}
function tradeSummary(d){
 switch(d.kind){
  case 'inquiry':return [d.goods,tradeUnits(d.qty)];
  case 'quote':return [tradeUSD(d.cents/d.qty)+' / 件',tradeUnits(d.qty)];
  case 'order':return [d.customer,tradeUnits(d.qty)];
  case 'receipt':return [tradeUSD(d.cents),d.category];
  case 'purchase':return [d.supplier,tradeUnits(tradeSum(d.lines,l=>l.qty))];
  case 'shipment':return [d.from+' → '+d.to,tradeUnits(tradeSum(d.cargo,l=>l.qty))];
  default:return [d.reference,d.draft&&d.status!=='草稿'?'草稿':d.date.slice(5)];
 }
}
function tradeCard(n){
 const d=n.tradeDoc,o=findOrder(d.project),[text,foot]=tradeSummary(d);
 const title=tradeTitle(d),code=d.code||d.id;
 const label=escapeHTML([title,code,d.status,text,foot].join('，'));
 const hero=n.primary;
 const body=hero?`<span class="node-photo ${nightScene(o)}" aria-hidden="true"></span>
   <strong class="trade-customer">${d.customer}</strong>
   <span class="trade-goods">${d.goods} · ${tradeUnits(d.qty)}</span>
   <span class="trade-amount">${tradeUSD(d.cents)}</span>`:
   `<strong class="trade-summary">${escapeHTML(text)}</strong><span class="trade-tail">${foot}</span>`;
 return `<article class="map-node project-node trade-card ${hero?'trade-hero':''}" data-node="${n.key}" data-kind="${d.kind}"
   aria-label="${label}" style="width:${n.w}px;height:${n.h}px">
   <button type="button" class="node-pick" data-pick="${d.id}" aria-pressed="false" aria-label="选中${label}"
    aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight">
     <span class="trade-top"><span>${icon(tradeIcon(d))}${title}</span>${tradeState(d)}</span>${body}
   </button>
   <button type="button" class="node-open" data-trade-doc="${d.id}" title="查看${title}详情" aria-haspopup="dialog"
     aria-label="查看${title} ${code} 详情"><bdi>${code}</bdi>${openProjectIcon}</button>
 </article>`;
}
function tradeAction(event,o,scene,chosen){
 const el=event.target;
 if(el.closest('#tradeProject'))return tradeProjectMenu(o);
 if(el.closest('#createTrade'))return newTradeForm(o,chosen);
 const id=el.closest('[data-trade-doc]')?.dataset.tradeDoc;
 if(id)return showTradeDocument(o,id);
 const index=el.closest('[data-edge]')?.dataset.edge??el.closest('[data-wire]')?.dataset.wire;
 if(index!=null)return showTradeRelation(o,scene.edges[Number(index)].rel);
}
function tradeNotice(message,actions){
 const n=$('.notice');
 hideNotice();
 n.innerHTML=`<span>${icon('checkRing')}${escapeHTML(message)}</span>`;
 for(const [name,callback] of actions){
   const button=document.createElement('button');
   button.type='button';button.textContent=name;
   button.onclick=()=>{hideNotice();callback()};
   n.append(button);
 }
 n.hidden=false;
 noticeId=setTimeout(()=>{if(!n.matches(':focus-within,:hover'))hideNotice()},8000);
}
function createTradeLink(project,from,to,refresh){
 const error=saveTradeLink(project,from,to,'related');
 refresh(from);
 if(error){toast(error);return}
 tradeNotice('已手动关联',[
  ['设置关系',()=>{
    const edge=tradeGraphData(project).relations.find(e=>samePair(e,from,to));
    if(edge)showTradeRelation(findOrder(project),edge);
  }],
  ['撤回',()=>{removeTradeLink(from,to,'related');mapView?.refreshLinks()}]
 ]);
}

function tradeDocLink(d,note=''){
 return `<button class="trade-reference" type="button" data-show-doc="${d.id}">
   ${icon(tradeIcon(d))}<span>${tradeTitle(d)}<bdi>${d.code||d.id}</bdi></span>
   <span>${escapeHTML(note)}</span>${openProjectIcon}</button>`;
}
function tradeRefEvents(o){
 const sheet=dialog.querySelector('.pop-body');
 sheet.addEventListener('click',e=>{
   const link=e.target.closest('[data-show-doc]');
   if(link)showTradeDocument(o,link.dataset.showDoc);
 });
}
function showTradeRelation(o,e){
 const graph=tradeGraphData(o.id),from=tradeDocument(graph,e.from),to=tradeDocument(graph,e.to);
 if(!from||!to)return;
 const refs=`<div class="trade-pair">${tradeDocLink(from)}${tradeDocLink(to)}</div>`;
 if(!e.manual){
   const data=[];
   if(e.kind==='quote')data.push(['成交版本','V'+e.version],['成交金额',tradeUSD(e.cents)]);
   if(e.kind==='purchase'||e.kind==='shipment')data.push(['销售订单',e.order],['货物',tradeForCode(e.order).goods],
     [e.kind==='purchase'?'本单采购':'本批分配',tradeUnits(e.qty)]);
   if(e.kind==='bill')data.push(['运输单号',escapeHTML(to.reference)],['运输路线',from.from+' → '+from.to],
     ['本批数量',tradeUnits(tradeSum(from.cargo,l=>l.qty))]);
   if(e.kind==='receipt')data.push(['收款日期',to.date],['本次核销',tradeUSD(e.cents)],['订单未收',tradeUSD(graph.totals.outstanding)]);
   if(e.kind==='inquiry')data.push(['首次报价',tradeUSD(to.cents)]);
   if(e.kind==='revision')data.push(['报价 V1',tradeUSD(from.cents)],['报价 V2',tradeUSD(to.cents)]);
   const field={quote:'订单来源报价',inquiry:'报价来源询盘',revision:'上版报价',purchase:'采购明细中的订单',
     shipment:'出运明细中的采购单',bill:'运输单据中的批次',receipt:'收款核销明细'}[e.kind];
   pop('自动关联',refs+fields([['关联依据',field],...data],'checklist'),'trade-sheet');
   tradeRefEvents(o);return;
 }
 pop('手动关联',refs+`<form id="tradeLinkForm">
    <div class="relation-kind"><fieldset aria-label="单据关系">${Object.entries(tradeLinkKinds).map(([key,label])=>
    `<label><input type="radio" name="kind" value="${key}" ${key===e.kind?'checked':''}><span>${label}</span></label>`).join('')}</fieldset></div>
    <div class="pop-bottom"><button type="button" id="removeTradeLink" class="textlink">移除关联</button>
    <button type="submit" class="btn">保存</button></div>
   </form>`,'trade-sheet');
 tradeRefEvents(o);
 $('#tradeLinkForm').onsubmit=event=>{
   event.preventDefault();
   const kind=event.currentTarget.elements.namedItem('kind').value;
   const error=saveTradeLink(o.id,e.from,e.to,kind,true);
   dialog.close();mapView?.refreshLinks();
   toast(error||'已保存关联');
 };
 $('#removeTradeLink').onclick=()=>{
   removeTradeLink(e.from,e.to,e.kind);
   dialog.close();mapView?.refreshLinks();
   tradeNotice('已移除关联',[['撤回',()=>{
     const error=saveTradeLink(o.id,e.from,e.to,e.kind);
     if(error)toast(error);
     mapView?.refreshLinks();
   }]]);
 };
}
function tradeDetailRows(d,graph){
 const rows=[['单号',copyId(d.code||d.id)],['状态',d.status]];
 const sale=d.project?findOrder(d.project):null;
 if(d.kind==='order'){
   const balance=tradeTotals(readTradeLedger().documents,d.id);
   rows.push(['客户',sale.name],['商品',sale.goods+' · '+tradeUnits(sale.qty)],['交货日期',sale.date],
     ['已采购',tradeUnits(balance.purchased)],['已安排出运',tradeUnits(balance.allocated)],
     ['订单金额',tradeUSD(balance.total)],['已收',tradeUSD(balance.received)],['未收',tradeUSD(balance.outstanding)]);
 }else if(d.kind==='quote'||d.kind==='inquiry'){
   rows.push(['客户',sale.name],['商品',sale.goods+' · '+tradeUnits(d.qty)],['目的地',sale.to]);
   if(d.cents)rows.push(['单价',tradeUSD(d.cents/d.qty)],['报价金额',tradeUSD(d.cents)]);
 }else if(d.kind==='purchase'){
   rows.push(['供应商',escapeHTML(d.supplier)],['采购日期',d.date]);
   for(const line of d.lines){
     const owner=tradeForCode(line.order);
     rows.push([owner.name,owner.goods+' · '+tradeUnits(line.qty)]);
   }
   rows.push(['合计',tradeUnits(tradeSum(d.lines,l=>l.qty))]);
 }else if(d.kind==='shipment'){
   rows.push(['运输方式',modeNames[d.mode]],['路线',d.from+' → '+d.to]);
   if(d.carrier)rows.push([d.mode==='air'?'航班':'船名航次',d.carrier]);
   rows.push([['已订舱','计划中'].includes(d.status)?'预计出运':'出运日期',d.date]);
   if(d.eta)rows.push([d.status==='已交付'?'抵达日期':'预计抵达',d.eta]);
   for(const item of d.cargo)rows.push([item.order,tradeForCode(item.order).goods+' · '+tradeUnits(item.qty)]);
 }else if(d.batch){
   const batch=tradeDocument(graph,d.batch);
   rows.push([d.kind==='airbill'?'运单号':'提单号',escapeHTML(d.reference)],
     [d.draft?'草稿日期':'签发日期',d.date],['路线',batch.from+' → '+batch.to]);
   if(batch.carrier)rows.push([d.kind==='airbill'?'航班':'船名航次',batch.carrier]);
   rows.push(['本批数量',tradeUnits(tradeSum(batch.cargo,l=>l.qty))]);
 }else if(d.kind==='receipt'){
   rows.push(['付款方',tradeForCode(d.allocations[0].order).name],['到账日期',d.date],['款项',d.category],
     ['到账金额',tradeUSD(d.cents)],['订单累计已收',tradeUSD(graph.totals.received)],['订单未收',tradeUSD(graph.totals.outstanding)]);
 }
 return rows;
}
function showTradeDocument(o,key){
 const g=tradeGraphData(o.id),d=tradeDocument(g,key);
 if(!d){if(dialog.open)dialog.close();refreshTradeSurface();return}
 mapView?.pick(d.id);
 const refs=tradeRelations(g,key).map(e=>{
   const item=tradeDocument(g,tradeOther(e,key));
   const note=e.manual?'手动 · '+e.label:e.qty?tradeUnits(e.qty):e.cents?tradeUSD(e.cents):e.label;
   return tradeDocLink(item,note);
 }).join('');
 const actions=[];
 if(d.project){
   const owner=findOrder(d.project),url=recordLink(owner);
   const part={quote:d.version===1?'/v1':'/compare',inquiry:'/inquiry',order:'/order'}[d.kind];
   const caption={quote:d.version===1?'查看 V1':'对比报价',order:'查看订单',inquiry:'查看询盘'}[d.kind];
   if(o!==owner)actions.push(`<a class="textlink" href="${tradeURL(d.project,key)}">切换到该项目</a>`);
   actions.push(`<a class="btn" href="${url+part}">${caption}</a>`);
 }
 if(d.id==='BL-261228'&&active(o)){
   actions.push(`<button class="btn" data-cmd="review" data-id="${o.id}">核对提单</button>`);
 }
 const next=tradeNext(g,d);
 if(next)actions.push(`<button type="button" class="btn" id="nextTrade">新建${tradeKinds[next]}</button>`);
 if(d.local)actions.unshift('<button type="button" class="textlink" id="removeTrade">撤回单据</button>');
 pop(tradeTitle(d),fields(tradeDetailRows(d,g),'checklist')+`<div class="trade-refs">${refs}</div>`+
   (actions.length?`<div class="pop-bottom">${actions.join('')}</div>`:''),'trade-sheet trade-detail');
 tradeRefEvents(o);
 if($('#nextTrade'))$('#nextTrade').onclick=()=>newTradeForm(o,key);
 if($('#removeTrade'))$('#removeTrade').onclick=()=>{
   const child=g.relations.find(e=>!e.manual&&e.from===key);
   if(child){
     pop('请先撤回下游单据',tradeDocLink(tradeDocument(g,child.to)),'trade-sheet');
     tradeRefEvents(o);return;
   }
   const count=tradeRelations(g,key).filter(e=>e.manual).length;
   pop('撤回单据',fields([['单据',d.id],['内容',escapeHTML(tradeSummary(d).join(' · '))],
     ...(count?[['同时移除手动关联',count+' 条']]:[])],'checklist')+
     `<div class="pop-bottom"><button type="button" class="textlink" data-cmd="close">取消</button>
      <button type="button" id="confirmRevoke" class="btn">确认撤回</button></div>`,'trade-sheet');
   $('#confirmRevoke').onclick=()=>{dialog.close();revokeTrade(key)};
 };
}
function refreshTradeSurface(id=null){
 if(here==='projects'){
   if(id)projectState.documentByProject.set(projectState.id,id);
   projectList();
 }else if(mapView?.tradeId){
   renderCanvas(true);mapView.pick(id);
 }
}
function revokeTrade(key){
 const error=removeTradeDocument(key);
 if(!error){
   if(projectState.documentByProject.get(projectState.id)===key)projectState.documentByProject.delete(projectState.id);
   refreshTradeSurface();
 }
 toast(error||'已撤回 '+key);
}
function tradeNext(graph,d){
 if(!d||!graph.totals)return null;
 if(d.kind==='purchase'&&graph.totals.lines.some(l=>l.id===d.id&&l.available))return 'shipment';
 if(d.kind==='shipment'&&pendingBills(graph.documents,graph.focus).some(batch=>batch.id===d.id))
   return d.mode==='air'?'airbill':'bill';
 return null;
}

function newTradeForm(o,chosen){
 const ledger=readTradeLedger(),g=tradeGraphData(o.id,null,ledger),totals=g.totals;
 const choices=tradeOptions(o,g),available=Object.keys(choices).filter(k=>choices[k]);
 if(!available.length){if(dialog.open)dialog.close();refreshTradeSurface();return}
 const suggested=tradeNext(g,tradeDocument(g,chosen))||available[0];
 if(o.id==='1266'&&suggested==='receipt'){startReview(o.id);return}
 const labels={purchase:'采购单',shipment:'出运批次',bill:'提单',airbill:'空运单',receipt:'收款记录'};
 const opt=(v,label,sel)=>`<option value="${v}" ${v===sel?'selected':''}>${escapeHTML(label)}</option>`;
 pop('新建单据',`<form id="tradeForm" novalidate>
   <div class="trade-source"><span>${o.name}</span><bdi>${g.focus}</bdi></div>
   <fieldset class="trade-choices" aria-label="单据类型">${Object.entries(choices).map(([key,count])=>
    `<label><input type="radio" name="kind" value="${key}" ${key===suggested?'checked':''} ${!count?'disabled':''}>
    <span>${labels[key]}</span></label>`).join('')}</fieldset>
   <div id="tradeInputs"></div><div class="relation-error" role="alert" hidden></div>
   <div class="pop-bottom"><button type="button" class="textlink" data-cmd="close">取消</button>
   <button type="submit" class="btn">创建</button></div></form>`,'trade-sheet');
 const form=$('#tradeForm'),content=$('#tradeInputs'),error=form.querySelector('[role=alert]');
 const control=name=>form.elements.namedItem(name);
 const field=(name,label,html,note='')=>`<label for="trade-${name}">${label}${note?`<span>${escapeHTML(note)}</span>`:''}</label>${html}`;
 const input=(name,label,value,attrs='',note='')=>field(name,label,
   `<input id="trade-${name}" name="${name}" value="${escapeHTML(value)}" required ${attrs}>`,note);
 const select=(name,label,options)=>field(name,label,
   `<div class="relation-select"><select id="trade-${name}" name="${name}" required>${options}</select>${icon('caret')}</div>`);
 const qty=(n,label)=>input('qty','数量',n,'type="number" step="1" min="1" max="'+n+'" inputmode="numeric"',label+' '+tradeUnits(n));
 function renderInputs(){
   const kind=control('kind').value;
   error.hidden=true;error.textContent='';
   form.querySelector('[type=submit]').textContent={purchase:'创建采购单',shipment:'安排出运',receipt:'登记收款',bill:'创建提单草稿',airbill:'创建运单草稿'}[kind];
   if(kind==='purchase'){
     const suppliers=[...new Set(ledger.documents.filter(d=>d.kind==='purchase').map(d=>d.supplier))];
     const supplier=totals.lines.at(0)?.supplier||'';
     content.innerHTML=input('supplier','供应商',supplier,'maxlength="48" list="tradeSuppliers" autocomplete="off"')+
      `<datalist id="tradeSuppliers">${suppliers.map(s=>`<option value="${escapeHTML(s)}"></option>`).join('')}</datalist>`+
      qty(totals.uncovered,'待采购');
   }else if(kind==='shipment'){
     const lines=totals.lines.filter(line=>line.available>0);
     const source=select('source','来源采购单',lines.map(l=>opt(l.id,l.id+' · '+l.supplier,chosen)).join(''));
     content.innerHTML=source+'<div id="tradeLoad"></div>'+
       input('date','预计出运日','2026-12-31','type="date" min="2026-12-27"',o.from+' → '+o.to);
     function updateCargo(){
       const line=lines.find(l=>l.id===control('source').value);
       $('#tradeLoad').innerHTML=qty(line.available,'可安排');
     }
     control('source').onchange=updateCargo;
     updateCargo();
   }else if(kind==='receipt'){
     content.innerHTML=fields([['订单金额',tradeUSD(totals.total)],['已收',tradeUSD(totals.received)]],'checklist')+
       input('amount','本次到账（USD）',(totals.outstanding/100).toFixed(2),'inputmode="decimal" maxlength="12" autocomplete="off"','未收 '+money(totals.outstanding/100));
   }else{
     const batches=pendingBills(g.documents,g.focus);
     const options=batches.map(s=>opt(s.id,s.id+' · '+s.date+' · '+tradeUnits(tradeSum(s.cargo,l=>l.qty)),chosen));
     content.innerHTML=select('source','出运批次',options.join(''))+
       input('reference',kind==='bill'?'提单号':'空运单号','','maxlength="32" autocomplete="off"',o.from+' → '+o.to);
     const suggest=()=>{control('reference').value=(kind==='bill'?'BL':'AWB')+control('source').value.slice(3)+'D'};
     control('source').onchange=suggest;suggest();
   }
 }
 form.querySelector('.trade-choices').onchange=renderInputs;
 renderInputs();
 form.oninput=()=>{error.hidden=true};
 form.onsubmit=event=>{
   event.preventDefault();
   const kind=control('kind').value,input={kind,project:o.id};
   if(!choices[kind])return;
   if(kind==='purchase')input.supplier=control('supplier').value.trim();
   if(kind==='shipment')input.date=control('date').value;
   if(control('qty'))input.qty=Number(control('qty').value);
   if(control('source'))input.source=control('source').value;
   if(control('amount'))input.cents=tradeCents(control('amount').value);
   if(control('reference'))input.reference=control('reference').value.trim().toUpperCase();
   const result=createTradeDocument(input);
   if(result.error){error.textContent=result.error;error.hidden=false;return}
   dialog.close();
   const id=result.doc.id;
   refreshTradeSurface(id);
   const next=tradeNext(tradeGraphData(o.id),result.doc);
   const actions=next?[['新建'+labels[next],()=>newTradeForm(o,id)]]:[['查看',()=>showTradeDocument(o,id)]];
   actions.push(['撤回',()=>revokeTrade(id)]);
   tradeNotice((kind==='receipt'?'已登记 ':'已创建 ')+id,actions);
 };
}
let tradePendingSync=false;
function syncTradeGraph(){
 if(!tradePendingSync||document.hidden||dialog.open)return;
 tradePendingSync=false;
 if(here==='canvas'&&mapView?.tradeId){hideNotice();renderCanvas(true)}
 if(here==='projects'){
   hideNotice();rememberProjectPosition();projectState.restore=true;ledgerRows();
 }
}
window.addEventListener('storage',e=>{
 if(e.key===storagePrefix+tradeKey){tradePendingSync=true;syncTradeGraph()}
});
dialog.addEventListener('close',syncTradeGraph);
document.addEventListener('visibilitychange',syncTradeGraph);
