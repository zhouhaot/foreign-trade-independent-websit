'use strict';
// Foreign trade documents live alongside the original sales ledger. Amounts in
// this module are integer USD cents. A manual reference never allocates cargo or cash.
const tradeDay='2026.12.27';
const tradeKinds=Object.freeze({
 inquiry:'来源询盘',quote:'报价单',order:'销售订单',purchase:'采购单',
 shipment:'出运批次',bill:'海运提单',airbill:'空运单',receipt:'收款记录'
});
const tradePrefixes={purchase:'PO',shipment:'SH',bill:'BL',airbill:'AWB',receipt:'RC'};
const tradeLinkKinds=Object.freeze({related:'相关',reference:'参考',check:'待核对'});
const tradeKey='trade-27';
const tradeURL=(id,key)=>'#canvas/trade/'+id+(key?'/'+key:'');
function tradeRoute(){
 const parts=entryHash().split('/');
 return parts[0]==='#canvas'&&parts[1]==='trade'?findOrder(parts[2])||findOrder('1268'):null;
}
const tradeSelection=()=>entryHash().split('/')[3]||null;
const tradeUSD=cents=>'USD '+money(cents/100);
const tradeUnits=n=>n.toLocaleString('en-US')+' 件';
const tradeOther=(e,key)=>e.from===key?e.to:e.from;
const tradeRelations=(graph,key)=>graph.relations.filter(e=>e.from===key||e.to===key);
const tradeDocument=(graph,key)=>graph.documents.find(row=>row.id===key);
const tradeForCode=key=>orders.find(o=>recordId(o)===key);
const tradeSum=(rows,get)=>rows.reduce((a,b)=>a+get(b),0);
function tradeCents(value){
 const m=/^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(String(value).trim());
 return m?Number(m[1])*100+Number((m[2]||'').padEnd(2,'0')):0;
}
function baseTradeDocuments(){
 const documents=[];
 for(const o of orders){
   const customer=o.name,order=recordId(o),quote=number(o,1);
   const common={project:o.id,customer,qty:o.qty,goods:o.goods,date:o.created};
   if(isQuote(o)){
     documents.push({...common,id:number(o,0),kind:'inquiry',status:'已报价'});
     documents.push({...common,id:quote+'-V1',code:quote,kind:'quote',status:'历史版',version:1,
       inquiry:number(o,0),cents:quoteBase(o)*100});
   }
   documents.push({...common,id:quote,kind:'quote',status:isQuote(o)?stage(o):'已成交',
     previous:isQuote(o)?quote+'-V1':undefined,version:2,cents:o.price*100});
   if(!isQuote(o))documents.push({...common,id:order,kind:'order',status:stage(o),quote,cents:o.price*100});
 }
 // A purchase order may cover several sales orders. Quantities belong to its
 // lines. Sharing a supplier, customer, route or date alone does not link orders.
 function po(serial,supplier,date,status,...lines){
   documents.push({id:'PO-'+serial,kind:'purchase',supplier,date,status,
     lines:lines.map(([id,qty])=>({order:recordId(findOrder(id)),qty}))});
 }
 po('261218','宁波和木家居','2026.12.24','已备齐',['1268',180]);
 po('261219','嘉兴森源木业','2026.12.25','备货中',['1268',60]);
 po('261204','佛山铭远金属','2026.12.04','已交付',['1266',900]);
 po('261209','安吉禾川家居','2026.12.09','已交付',['1265',480],['1262',360]);
 po('261215','中山晟光照明','2026.12.20','备货中',['1264',360]);
 po('261110','德化素瓷工坊','2026.11.10','已交付',['1263',1200]);
 po('261203','杭州启明精工','2026.12.03','已交付',['1261',440]);
 po('261104','青岛润森家居','2026.11.04','已交付',['1260',330]);
 function ship(serial,project,source,qty,date,eta,status,carrier,reference){
   const o=findOrder(project),order=recordId(o),batch='SH-'+serial;
   const kind=o.mode==='air'?'airbill':'bill',draft=project==='1268';
   documents.push({id:batch,kind:'shipment',date,eta,status,carrier,mode:o.mode,from:o.from,to:o.to,
     cargo:[{order,purchase:'PO-'+source,qty}]});
   documents.push({id:tradePrefixes[kind]+'-'+serial,kind,batch,reference,date:draft?'2026.12.26':date,
     status:draft?(done.has(project)?'已核对':'待核对'):'已签发',draft});
 }
 ship('261228','1268','261218',180,'2026.12.30','2027.01.26','已订舱','远星 072W','NGBRTM261228');
 ship('261210','1266','261204',900,'2026.12.10','2026.12.14','已交付','清风 018E','SZXYOK261210');
 ship('261220','1265','261209',480,'2026.12.20','2027.02.01','运输中','远星 070W','TAOHAM261220');
 ship('261121','1263','261110',720,'2026.11.21','2026.12.15','已交付','南星 119S','XMNSYD261121');
 ship('261127','1263','261110',480,'2026.11.27','2026.12.22','已交付','南星 120S','XMNSYD261127');
 ship('261221','1262','261209',360,'2026.12.21','2027.01.15','运输中','东海 041E','NGBLAX261221');
 ship('261214','1261','261203',440,'2026.12.14','2026.12.17','已交付','LH 7291','020-26121435');
 ship('261111','1260','261104',330,'2026.11.11','2026.12.13','已交付','海岚 085E','TSNYVR261111');
 function receive(serial,id,cents,date,category){
   const order=recordId(findOrder(id));
   documents.push({id:'RC-'+serial,kind:'receipt',category,date,status:'已到账',cents,allocations:[{order,cents}]});
 }
 receive('261225','1268',558000,'2026.12.25','定金');
 if(done.has('1266'))receive('261227','1266',findOrder('1266').price*100,tradeDay,'全款');
 receive('261209','1265',835200,'2026.12.09','定金');
 receive('261221','1264',259200,'2026.12.21','定金');
 receive('261110','1263',468000,'2026.11.10','定金');
 receive('261224','1263',1092000,'2026.12.24','尾款');
 receive('261128','1262',1101600,'2026.11.28','定金');
 receive('261219','1261',924000,'2026.12.19','全款');
 receive('261217','1260',2244000,'2026.12.17','全款');
 return documents;
}
function tradeTotals(documents,order){
 const sale=documents.find(d=>d.kind==='order'&&d.id===order);
 if(!sale)return null;
 const lines=documents.flatMap(d=>(d.lines||[]).filter(line=>line.order===order).map(line=>({...line,id:d.id,supplier:d.supplier})));
 const cargo=documents.flatMap(d=>d.cargo||[]).filter(line=>line.order===order);
 const allocations=documents.flatMap(d=>d.allocations||[]).filter(line=>line.order===order);
 for(const line of lines)line.available=line.qty-tradeSum(cargo.filter(c=>c.purchase===line.id),c=>c.qty);
 const purchased=tradeSum(lines,c=>c.qty),allocated=tradeSum(cargo,c=>c.qty),received=tradeSum(allocations,a=>a.cents);
 return {quantity:sale.qty,purchased,uncovered:sale.qty-purchased,allocated,unallocated:purchased-allocated,
   total:sale.cents,received,outstanding:sale.cents-received,lines};
}
const orderBatches=(rows,order)=>rows.filter(d=>d.cargo?.some(c=>c.order===order));
const pendingBills=(rows,order)=>orderBatches(rows,order).filter(sh=>!rows.some(d=>d.batch===sh.id));
function tradeRelationsFrom(documents){
 const edges=[],keys=new Set(documents.map(d=>d.id));
 function push(from,to,kind,label,facts={}){
   if(!keys.has(from)||!keys.has(to))return;
   edges.push({from,to,kind,label,manual:false,...facts});
 }
 for(const d of documents){
   if(d.inquiry)push(d.inquiry,d.id,'inquiry','报价');
   if(d.previous)push(d.previous,d.id,'revision','修订');
   if(d.quote)push(d.quote,d.id,'quote','成交',{cents:d.cents,version:2});
   for(const line of d.lines||[])push(line.order,d.id,'purchase','采购',{...line});
   for(const part of d.cargo||[])push(part.purchase,d.id,'shipment','配货',{...part});
   if(d.batch)push(d.batch,d.id,'bill',d.kind==='airbill'?'运单':'提单',{batch:d.batch});
   for(const a of d.allocations||[])push(a.order,d.id,'receipt','核销',{...a});
 }
 return edges;
}

// Validate both new entries and restored drafts through the same rules. The
// user's inputs are stored separately from the references derived from them.
function prepareTradeDocument(rows,input){
 const {project,kind,source,id}=input||{},o=findOrder(project);
 const fail=error=>({error});
 if(!o||isQuote(o))return fail('尚未签约，无法新建履约单据');
 if(typeof kind!=='string'||!Object.hasOwn(tradePrefixes,kind)||typeof id!=='string'||!new RegExp('^'+tradePrefixes[kind]+'-26[9][0-9]{3,}$').test(id)
   ||rows.some(d=>d.id===id))return fail('无效单号');
 const order=recordId(o),balance=tradeTotals(rows,order);
 const base={kind,id,local:true,date:tradeDay};
 const {qty}=input;
 if(kind==='purchase'||kind==='shipment'){
   if(!Number.isSafeInteger(qty)||qty<1)return fail('数量须为正整数');
 }
 if(kind==='purchase'){
   const supplier=typeof input.supplier==='string'?input.supplier.trim():'';
   if(!supplier||supplier.length>48||/[\x00-\x1f<>]/.test(supplier))return fail('请输入有效的供应商名称');
   if(qty>balance.uncovered)return fail('剩余可采购 '+tradeUnits(balance.uncovered));
   return {doc:{...base,supplier,lines:[{order,qty}],status:'待确认'}};
 }
 if(kind==='shipment'){
   const line=balance.lines.find(l=>l.id===source);
   if(!line)return fail('请选择本订单的采购单');
   if(qty>line.available)return fail('本采购单剩余可安排 '+tradeUnits(line.available));
   const date=typeof input.date==='string'?input.date:'';
   const time=new Date(date+'T00:00:00Z');
   if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(time.getTime())||time.toISOString().slice(0,10)!==date
     ||date<tradeDay.replaceAll('.','-'))return fail('预计出运日不能早于 '+tradeDay);
   return {doc:{...base,status:'计划中',date:date.replaceAll('-','.'),mode:o.mode,from:o.from,to:o.to,
     cargo:[{order,purchase:source,qty}]}};
 }
 if(kind==='bill'||kind==='airbill'){
   const batch=pendingBills(rows,order).find(s=>s.id===source);
   if(!batch)return fail('该批次已有运输单据，或未关联本订单');
   if(kind!==(batch.mode==='air'?'airbill':'bill'))return fail('运输方式与单据不一致');
   const reference=typeof input.reference==='string'?input.reference.trim().toUpperCase():'';
   if(!/^[A-Z0-9][A-Z0-9/-]{2,31}$/.test(reference))return fail('单号需为 3 至 32 位字母、数字、斜杠或短横线');
   if(rows.some(d=>d.reference===reference))return fail('该运输单号已登记');
   return {doc:{...base,batch:source,reference,draft:true,status:'草稿'}};
 }
 const cents=input.cents;
 if(project==='1266')return fail('请从收款待办核对到账金额');
 if(!Number.isSafeInteger(cents)||cents<=0)return fail('请输入有效金额，最多两位小数');
 if(cents>balance.outstanding)return fail('未收金额为 '+tradeUSD(balance.outstanding));
 const category=cents===balance.outstanding?(balance.received?'尾款':'全款'):balance.received?'分期款':'定金';
 return {doc:{...base,status:'已到账',category,cents,allocations:[{order,cents}]}};
}
function readTradeLedger(){
 const stored=safeStore.get(tradeKey,{}),documents=baseTradeDocuments(),entries=[],links=[];
 let sequence=Number.isSafeInteger(stored?.sequence)&&stored.sequence>0&&stored.sequence<1e8?stored.sequence:1;
 if(Array.isArray(stored?.entries)){
   for(const item of stored.entries){
     const {doc}=prepareTradeDocument(documents,item);
     if(!doc)continue;
     documents.push(doc);entries.push(item);
     sequence=Math.max(sequence,Number(doc.id.split('-269')[1])+1);
   }
 }
 const automatic=tradeRelationsFrom(documents),keys=new Set(documents.map(d=>d.id));
 if(Array.isArray(stored?.links)){
   for(const item of stored.links){
     const {from,to,kind}=item||{};
     if(!keys.has(from)||!keys.has(to)||from===to||typeof kind!=='string'||!Object.hasOwn(tradeLinkKinds,kind))continue;
     if(automatic.some(e=>samePair(e,from,to))||links.some(e=>samePair(e,from,to)))continue;
     links.push({from,to,kind});
   }
 }
 return {documents,entries,sequence,links,automatic};
}
function saveTradeLedger({entries,sequence,links}){
 safeStore.put(tradeKey,{entries,sequence,links});
}
function createTradeDocument(input){
 const ledger=readTradeLedger();
 if(!Object.hasOwn(tradePrefixes,input.kind))return {error:'请选择单据类型'};
 const id=tradePrefixes[input.kind]+'-269'+String(ledger.sequence).padStart(3,'0');
 const entry={...input,id},prepared=prepareTradeDocument(ledger.documents,entry);
 if(prepared.error)return prepared;
 ledger.entries.push(entry);ledger.sequence++;
 saveTradeLedger(ledger);
 return prepared;
}
function removeTradeDocument(id){
 const ledger=readTradeLedger();
 if(!ledger.entries.some(item=>item.id===id))return '该单据无法撤回';
 const child=ledger.automatic.find(e=>e.from===id);
 if(child)return '请先撤回 '+child.to;
 ledger.entries=ledger.entries.filter(item=>item.id!==id);
 ledger.links=ledger.links.filter(e=>e.from!==id&&e.to!==id);
 saveTradeLedger(ledger);
 return '';
}
// Include another order only when it has an actual line on a shared PO.
// Do not transitively absorb every project of that supplier into this graph.
function tradeGraphData(project,selectedKey=null,ledger=readTradeLedger()){
 const o=findOrder(project);
 if(!o)return null;
 const focus=recordId(o),keys=new Set([focus]);
 const sales=ledger.documents.filter(d=>d.project===project);
 for(const d of sales)keys.add(d.id);
 if(!isQuote(o)){
   for(const d of ledger.documents){
     if(d.lines?.some(line=>line.order===focus)){
       keys.add(d.id);
       for(const line of d.lines)keys.add(line.order);
     }
     if(d.allocations?.some(a=>a.order===focus))keys.add(d.id);
   }
   for(const d of ledger.documents)if(d.cargo?.some(c=>keys.has(c.purchase)))keys.add(d.id);
   for(const d of ledger.documents)if(keys.has(d.batch))keys.add(d.id);
 }
 const documents=ledger.documents.filter(d=>keys.has(d.id));
 const manual=ledger.links.map(e=>({...e,manual:true,label:tradeLinkKinds[e.kind]}));
 const relations=[...ledger.automatic,...manual].filter(e=>keys.has(e.from)&&keys.has(e.to));
 const selected=keys.has(selectedKey)?selectedKey:null;
 const neighbors=selected?relations.filter(e=>e.from===selected||e.to===selected).map(e=>tradeOther(e,selected)):[];
 return {project,focus,currency:'USD',moneyUnit:'cent',selected,neighbors,documents,relations,
   totals:tradeTotals(ledger.documents,focus)};
}
function saveTradeLink(project,from,to,kind,editing=false){
 const ledger=readTradeLedger(),graph=tradeGraphData(project,null,ledger);
 if(!graph||!tradeDocument(graph,from)||!tradeDocument(graph,to)||from===to||!Object.hasOwn(tradeLinkKinds,kind))
   return '请选择两张不同的单据';
 const old=graph.relations.find(e=>samePair(e,from,to));
 if(old&&!old.manual)return '已有单据关联';
 if(old&&!editing)return '已有手动关联';
 if(!old&&editing)return '关联已移除';
 if(old)ledger.links=ledger.links.filter(e=>!samePair(e,from,to));
 ledger.links.push({from,to,kind});
 saveTradeLedger(ledger);
 return '';
}
function removeTradeLink(from,to,kind){
 const ledger=readTradeLedger();
 ledger.links=ledger.links.filter(e=>!(e.from===from&&e.to===to&&e.kind===kind));
 saveTradeLedger(ledger);
}
