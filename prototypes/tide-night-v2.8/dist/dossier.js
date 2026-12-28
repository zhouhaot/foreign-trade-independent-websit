'use strict';
function openDossier(){
 const o=selected;
 const steps=isQuote(o)?['来源询盘','客户报价']:['来源询盘','成交报价','销售订单'];
 const from=pageNames[origin],returnLink=origin==='canvas'?lastCanvasLink:origin==='projects'?projectListURL(o.id):'#'+origin;
 main.innerHTML=`<section class="night-scene brief ${nightScene(o)}" data-business="${o.id}">
 <div class="scene-photograph" aria-hidden="true"></div>
 <div class="wrap scene-inner"><div class="scene-copy">
 <div class="eyebrow dossier-crumb"><a href="${returnLink}" aria-label="返回${from}">${from}</a><span class="slash" aria-hidden="true">/</span>${copyId(recordId(o))}${starButton(o)}${origin==='canvas'?'':`<a class="map-link" href="${tradeURL(o.id)}" title="业务关系图" aria-label="在业务关系图查看 ${o.name}">${icon('network')}</a>`}</div>
 <h1 class="scene-title" tabindex="-1">${o.name}</h1>
 ${identityLine(o,false)}
 <div class="record-tail">
   <div id="act" class="record-command" role="group" aria-live="polite"></div>
   <div class="record-state">${stageHTML(o)}<span>交货日期 <time datetime="${o.date.replaceAll('.','-')}">${o.date}</time></span></div>
 </div>
 </div></div></section>
 <div class="wrap info dossier-info">
 <aside class="timeline"><h2>业务轨迹</h2>
 <ol class="trail" aria-label="关联单据">${steps.map((label,i)=>`<li><button data-cmd="document" data-id="${i}" aria-pressed="${i===doc}"><strong>${label}</strong><bdi>${number(o,i)}</bdi></button></li>`).join('')}</ol>
 </aside><section id="document" aria-live="polite"></section></div>`;
 dossierPanel();
}
function recordCommand(o){
 if(active(o)){
  if(isQuote(o)&&doc===0)return '<button class="btn" data-cmd="compare">对比报价</button>';
  if(isQuote(o)&&doc===1&&ver===1)return '<span class="visually-hidden">历史报价 V1</span><button class="btn" data-cmd="latest">查看 V2</button>';
  return `<button class="btn" data-cmd="review" data-id="${o.id}" aria-haspopup="dialog">${icon(taskIcons[o.id])}${isQuote(o)?'确认 V2 报价':o.action}</button>`;
 }
 if(done.has(o.id)){
  const next=focusTask();
  const advance=next?`<a class="btn" data-cmd="advance" data-id="${next.id}" href="#record/${next.id}${isQuote(next)?'/compare':''}" aria-label="下一项，${next.name}，${next.action}">下一项</a>`:
    `<a class="textlink" href="${origin==='canvas'?lastCanvasLink:origin==='projects'?projectListURL(o.id):'#'+origin}">返回${pageNames[origin]}</a>`;
  return `<span class="success">${icon('checkRing')}${o.result}</span>
    <button class="textlink" data-cmd="undo-action" data-id="${o.id}">撤回</button>${advance}`;
 }
 if(o.stage==='运输中'){
  const [left,eta]=o.id==='1265'?['2026.12.20','2027.02.01']:['2026.12.21','2027.01.15'];
  const stop=(date,place)=>`<span class="milestone"><time datetime="${date.replaceAll('.','-')}">${date}</time> ${place}</span>`;
  return stop(left,o.from+'离港')+stop(eta,'预计抵达'+o.to);
 }
 return '';
}
const quoteBase=o=>o.price+o.qty*2;
function offerTable(o){
 const current=o.price,original=quoteBase(o),delta=original-current;
 const pct=(100*delta/original).toFixed(2);
 return `<div class="comparison">
 <div class="compare-context">${o.goods}<span>${o.qty.toLocaleString('en-US')} 件</span><span>USD</span></div>
 <table aria-label="报价版本对比，金额单位为美元">
 <thead><tr><th scope="col">项目</th><th scope="col">V1</th><th scope="col">V2</th><th scope="col">差额</th></tr></thead>
 <tbody>
 <tr><th scope="row">单价</th><td>${amount(original/o.qty)}</td><td>${amount(current/o.qty)}</td><td>−${amount(delta/o.qty)}</td></tr>
 <tr><th scope="row">总额</th><td>${amount(original)}</td><td>${amount(current)}</td><td>−${amount(delta)}</td></tr>
 </tbody></table>
 <div class="saving">节省 <strong>USD ${amount(delta)}</strong><span>${pct}%</span></div></div>`;
}
// A quote may change. Looking at an earlier quote never changes a sales order.
function documentState(o){
 const kind=['inquiry','quote','order'][doc];
 const version=doc===1?currentDoc():null;
 const price=version==='v1'?quoteBase(o):o.price;
 return {number:number(o,doc),kind,version,price:doc===0?null:price,
  summaryPrice:isQuote(o)?price:o.price,
  status:stage(o),state:active(o)?'pending':done.has(o.id)?'confirmed':cat(o)};
}
function documentFields(o,price){
 const date=doc===0?'期望交货':'交货日期';
 const first=[['客户',o.name],['商品',o.goods],['数量',o.qty.toLocaleString('en-US')+' 件'],[date,o.date]];
 const last=doc===0?[['运输方式',modeNames[o.mode]],['目的地',o.to]]:
   [['单价',`<span>USD ${amount(price/o.qty)}</span>`],['总额',`<strong class="row-total">USD ${amount(price)}</strong>`]];
 return fields([...first,...last]);
}
function dossierPanel(){
 const o=selected,compare=doc===1&&ver===0;
 const detail=documentState(o);
 const quote=isQuote(o),past=quote&&detail.version==='v1';
 const figure=detail.summaryPrice;
 const label=quote?(past?'V1 报价':'V2 报价'):(doc===1?'订单':'');
 const price=$('.brief .hero-price');
 price.innerHTML=(label?'<span class="price-origin">'+label+'</span>':'')+'<span class="unit">USD</span>'+amount(figure);
 const heading=compare?'报价对比':['原始需求','报价明细','订单明细'][doc];
 const controls=doc===1?versionControl():'';
 const panel=$('#document');
 panel.dataset.kind=detail.kind;
 panel.dataset.number=detail.number;
 panel.setAttribute('aria-label',heading+' '+detail.number);
 if(detail.version)panel.dataset.version=detail.version;
 else delete panel.dataset.version;
 const compareLink=doc===2?`<button class="textlink" data-cmd="compare">${icon('compare')}对比报价</button>`:'';
 const trace=doc===0?`<button class="textlink" data-cmd="document" data-id="1">查看报价</button>`:
  isQuote(o)?`<button class="textlink" data-cmd="document" data-id="0">${icon('doc')}查看来源询盘</button>`:
  `<button class="textlink" data-cmd="snapshot" aria-haspopup="dialog">${icon('lock')}成交快照</button>`;
 panel.innerHTML=`<div class="linehead"><h2 tabindex="-1">${heading}</h2>${controls}</div>
 <div class="paper">${compare?offerTable(o):documentFields(o,detail.price)}
 <div class="snap"><div class="doc-links">${compareLink}${trace}</div></div></div>`;
 const content=recordCommand(o);
 const act=$('#act');
 act.hidden=!content;
 act.dataset.state=detail.state;
 act.setAttribute('aria-label',detail.status);
 if(act.innerHTML!==content)act.innerHTML=content;
}
function viewSnapshot(){
 const o=selected;if(!o||isQuote(o))return;
 pop('成交快照',`<div class="snapshot-date">${icon('lock')} <span>${o.created} 锁定</span></div>
 ${fields([['订单',recordId(o)],['来源报价',number(o,1)+' · V2'],['客户',o.name],['商品',o.goods+' · '+o.qty+' 件'],['交货日期',o.date],['成交金额','USD '+amount(o.price)]],'checklist')}
 <div class="pop-bottom"><button data-cmd="price" class="textlink">查看来源报价</button><button data-cmd="close" class="btn">完成</button></div>`,'snapshot-sheet');
}
function startReview(id){
 const o=orders.find(row=>row.id===id);
 if(!o||!active(o))return;
 if(isQuote(o)&&(!selected||o!==selected||doc!==1||ver===1)){
   if(selected===o)selectDoc(1,0,true);
   else location.hash='record/'+id+'/compare';
   return;
 }
 actionRecord=o;
 const bill=o.id==='1268',quote=isQuote(o);
 const label=bill?'核对无误':quote?'确认 V2 报价':'确认全额到账';
 const lines=[['客户',o.name],['商品',o.goods+' · '+o.qty.toLocaleString('en-US')+' 件']];
 if(bill){
   const rows=baseTradeDocuments(),draft=rows.find(d=>d.draft),batch=rows.find(d=>d.id===draft.batch);
   lines.push(['提单草稿',draft.reference],['本批数量',tradeUnits(batch.cargo[0].qty)],
     ['装货港',o.from],['卸货港',o.to],['对应订单',recordId(o)]);
 }
 else if(quote)lines.push(['报价版本',number(o,1)+' · V2'],['单价','USD '+amount(o.price/o.qty)],['报价总额','USD '+amount(o.price)]);
 else lines.push(['对应订单',recordId(o)],['应收金额','USD '+amount(o.price)],['本次到账','USD '+amount(o.price)]);
 pop(o.action,`${fields(lines,'checklist')}
 <div class="pop-bottom"><button data-cmd="close" class="textlink">取消</button><button data-cmd="approve" data-id="${o.id}" class="btn">${label}</button></div>`,'review-sheet');
}
function syncListAfterChange(id){
 if(here==='canvas'){renderCanvas(true);return;}
 if(here==='projects'){projectList();return;}
 const was=$('[data-record="'+id+'"]');
 const top=was?.getBoundingClientRect().top;
 const scroll=scrollY;
 ledgerHome();
 const after=$('[data-record="'+id+'"]');
 if(after&&scroll>0&&Number.isFinite(top))window.scrollBy(0,after.getBoundingClientRect().top-top);
 if(after&&top>=0&&top<innerHeight)after.querySelector('a.row-link')?.focus({preventScroll:true});
 else ($('.section-title button[aria-pressed="true"]')||$('.filter-button'))?.focus({preventScroll:true});
}
function approveTask(id){
 const o=actionRecord;
 if(!o||o.id!==id||!active(o)||!dialog.open)return;
 if(isQuote(o)&&(o!==selected||doc!==1||ver===1))return;
 done.add(o.id);saved(o.id);actionRecord=null;dialog.close();
 featuredID=taskList()[0]?.id||null;
 if(selected){
   record();
   $('#act a')?.focus({preventScroll:true});
 }else{
   syncListAfterChange(id);
   completeNotice(o);
 }
}
function revertTask(id){
 if(!done.has(id))return;
 done.delete(id);saved(id);featuredID=id;
 if(selected){record();$('#act button')?.focus({preventScroll:true})}
 else syncListAfterChange(id);
 toast('已恢复为待处理');
}
