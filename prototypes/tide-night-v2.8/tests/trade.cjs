'use strict';
const {openPage,must,finish,packed,errors}=require('./harness.cjs');
const {graph}=require('./connections.cjs');
const assert=require('node:assert/strict');
const sales=['1268','1267','1266','1265','1264','1263','1262','1261','1260'];
const plain=data=>JSON.parse(JSON.stringify(data));
const sel=id=>'[data-pick="'+id+'"]',card=id=>'[data-node="p'+id+'"]',port=id=>'[data-port="'+id+'"]';
const details=id=>'[data-trade-doc="'+id+'"]';
const edge=(from,to)=>'[data-from="'+from+'"][data-to="'+to+'"]';
const hash=id=>'#canvas/trade/'+id;
const kinds=['purchase','shipment','bill','receipt'];
const close='#popup [data-cmd=close]',submit='#tradeForm [type=submit]';
const change=name=>'#tradeForm [name=kind][value='+name+']';
const sale='SO-261268',po='PO-261218',po2='PO-261219',sh='SH-261228',bl='BL-261228',rc='RC-261225';
function inspectAll(){
 const {w,q,all,text}=openPage(hash('1268'));
 must(text('h1')==='项目管理'&&q('[data-project-view=graph][aria-current]')&&text('#tradeProject')==='Northbay Living','default active order');
 must(q('#projectMap').dataset.selection===''&&all('[data-emphasis=muted]').length===0,'initial view without focus');
 const ledger=w.readTradeLedger(),source=ledger.documents;
 must(new Set(source.map(d=>d.id)).size===source.length,'unique document keys');
 for(const id of sales){
   const g=w.tradeGraphData(id),t=g.totals;
   must(g.focus===(id==='1267'?'QT':'SO')+'-26'+id,'valid root');
   must(g.documents.length===g.relations.length+1,'initial sample connected without duplicate paths');
   for(const rel of g.relations){
     const a=g.documents.find(d=>d.id===rel.from),b=g.documents.find(d=>d.id===rel.to);
     must(a&&b&&a!==b&&!rel.manual,'only local endpoints');
     if(rel.kind==='purchase')must(b.lines.some(l=>l.order===a.id&&l.qty===rel.qty),'purchase line matches sale');
     if(rel.kind==='shipment')must(b.cargo.some(l=>l.order===rel.order&&l.purchase===a.id&&l.qty===rel.qty)
       &&a.lines.some(l=>l.order===rel.order&&l.qty>=rel.qty),'cargo line matches correct purchase and order');
     if(rel.kind==='bill')must(b.batch===a.id&&(b.kind==='airbill')===(a.mode==='air'),'transport mode and shipment reference');
     if(rel.kind==='receipt')must(b.allocations.some(l=>l.order===a.id&&l.cents===rel.cents),'receipt allocation');
     if(rel.kind==='quote')must(a.version===2&&a.cents===b.cents&&b.quote===a.id,'signed quote');
   }
   if(id==='1267'){
     must(t===null&&g.documents.every(d=>d.kind==='quote'||d.kind==='inquiry'),'no fulfillment for inquiry');
     continue;
   }
   must(t.purchased<=t.quantity&&t.allocated<=t.purchased&&t.outstanding>=0,'no over-allocation');
   must(t.received+t.outstanding===t.total&&t.total===w.eval('findOrder("'+id+'").price')*100,'sales ledger total');
   if(['1263','1261','1260'].includes(id))must(t.outstanding===0&&t.allocated===t.quantity,'completed trade fully covered');
 }
 const totals=w.tradeGraphData('1268').totals;
 assert.deepEqual(plain([totals.uncovered,totals.unallocated,totals.allocated,totals.received,totals.outstanding]),[60,60,180,558000,1302000]);
 const joined=w.tradeGraphData('1265','PO-261209');
 assert.deepEqual(plain(joined.neighbors).sort(),['SH-261220','SH-261221','SO-261262','SO-261265']);
 must(joined.totals.quantity===480&&joined.totals.allocated===480&&w.tradeGraphData('1262').totals.allocated===360,'split a shared PO without double counting');
 const split=w.tradeGraphData('1263');
 must(split.documents.filter(d=>d.kind==='bill').length===2&&split.documents.filter(d=>d.kind==='receipt').length===2,'two loads two bills two payments');
 must(!w.tradeGraphData('1268').documents.some(d=>d.project==='1262'),'Ningbo alone is not a business link');
 must(!w.tradeGraphData('1261').documents.some(d=>d.project==='1267'),'customer alone is not a business link');
 for(const amount of ['0','-12.00','1.002','1e2','1,000','10.',Infinity,''])must(!w.tradeCents(amount),'invalid money format');
 must(w.tradeCents('0.05')===5&&w.tradeCents('1.1')===110&&w.tradeCents('13020.00')===1302000,'integer cents');
 for(const bad of [
   null,{}, {kind:'purchase',project:'1267',qty:1,supplier:'测试'},
   {kind:'purchase',project:'1268',qty:61,supplier:'测试'},
   {kind:'shipment',project:'1268',qty:20,source:'PO-261209',date:'2026-12-31'},
   {kind:'shipment',project:'1268',qty:20,source:po2,date:'2026-12-25'},
   {kind:'shipment',project:'1268',qty:65,source:po2,date:'2026-12-31'},
   {kind:'shipment',project:'1268',qty:5,source:po2,date:'2027-02-30'},
   {kind:'bill',project:'1268',source:sh,reference:'TEST000'},
   {kind:'receipt',project:'1266',cents:90000},{kind:'receipt',project:'1268',cents:1302001}
 ])must(!!w.prepareTradeDocument(source,{...bad,id:({purchase:'PO',shipment:'SH',bill:'BL',receipt:'RC'}[bad?.kind])+'-269999'}).error,'invalid entry rejected');
}
function selectionAndLinking(width){
 const api=graph(width,hash('1268'));
 const {w,doc,q,all,text,click,key,connect,start,hover,root,tools}=api;
 const expected=w.tradeGraphData('1268').totals;
 const inspect=id=>w.tradeGraphData('1268',id);
 must(all('.trade-card').length===7&&all('.node-open').length===7&&all('.node-port').length===7,'all node actions available');
 must(all('.edge-line.automatic').length===6&&!q('button button,button a,a button'),'accessible controls');
 for(const id of [sale,po,po2,sh,bl,rc,'QT-261268']){
   click(sel(id));
   const g=inspect(id);
   must(root.dataset.selection===id&&q(sel(id)).getAttribute('aria-pressed')==='true','selected '+id);
   must(w.location.hash===hash('1268')+'/'+id&&q('#primary [data-page=projects]').hash===w.location.hash,'selection deep link');
   assert.deepEqual(all('.trade-card[data-emphasis=related]').map(n=>n.dataset.node.slice(1)).sort(),plain(g.neighbors).sort());
   must(all('.trade-card[data-emphasis=muted]').length===6-g.neighbors.length,'unrelated docs muted');
   must(all('#primary [aria-current=page]').length===1&&all('.edge-name[data-emphasis=related]').length===g.neighbors.length,'one nav item, adjacent paths');
 }
 key('#canvasViewport','Escape');must(!root.dataset.selection,'clear selection');
 click(details(sale));must(text('#popup').includes('13,020.00'),'outstanding balance displayed');
 click('[data-show-doc="'+rc+'"]');must(text('#popup').includes('定金'),'linked receipt details');
 click(close);click('#canvasViewport');
 click(edge(po,sh));must(text('#pop-title')==='自动关联'&&text('#popup').includes('180 件')&&!q('#removeTradeLink'),'source evidence read only');
 click(close);
 start(po);hover(sh);key('#canvasViewport','Escape');
 must(!root.dataset.connecting&&!q('.edge-line.manual'),'cancel connection');
 if(width<=430)click('[data-map=fit]');
 connect(po,sh);
 must(!q('.edge-line.manual')&&text('.notice').includes('已有单据关联'),'automatic edge protected');
 connect(po,rc);
 must(q(edge(po,rc)).classList.contains('manual')&&q(card(rc)).dataset.emphasis==='related','manual drag adds a distinct edge');
 must(all('.edge-line.automatic').length===6,'auto links stay intact');
 click('.notice button:last-of-type');must(!q(edge(po,rc)),'undo new link');
 click(port(sh));click(sel(rc));must(q(edge(sh,rc)),'tap connection');
 click(edge(sh,rc));click('#tradeLinkForm [value=check]');click('#tradeLinkForm [type=submit]');
 must(q(edge(sh,rc)).dataset.kind==='check','edit manual link');
 click(port(rc));click(sel(sh));must(all('.trade-arrow.manual').length===1,'reverse pair blocked');
 click(edge(sh,rc));click('#removeTradeLink');must(!q(edge(sh,rc)),'remove manual');
 click('.notice button');must(q(edge(sh,rc)),'restore removal');
 assert.deepEqual(plain(inspect().totals),plain(expected));
 must(!q('#popup').open&&text('.task-number')==='3'&&doc.body.dataset.view==='canvas','manual links do not transact');
 return tools.tide_get_workspace.execute({}).then(view=>{
   must(view.map.selected===root.dataset.selection&&view.map.relations.some(e=>e.manual&&e.kind==='check'),'tool matches visible graph');
   must(view.map.totals.allocated===180&&view.map.totals.outstanding===1302000,'link cannot change stock or cash');
 });
}

function creation(width){
 const {w,q,all,click,text,enter}=openPage(hash('1268'),width);
 const balance=()=>w.tradeGraphData('1268').totals;
 const expectError=()=>must(q('#tradeForm')&&!q('#tradeForm [role=alert]').hidden&&text('#tradeForm [role=alert]'),'inline error');
 const activeKey=()=>q('#projectMap').dataset.selection;
 click('#createTrade');
 must(q(change('bill')).disabled&&q('#trade-qty').value==='60','bill blocked until another shipment');
 enter('#trade-qty',61);click(submit);expectError();
 enter('#trade-qty',60);enter('#trade-supplier','<img onerror=bad>');click(submit);expectError();
 enter('#trade-supplier','南湾 & 橡木');click(submit);
 const newPO=activeKey();
 must(balance().uncovered===0&&q(edge(sale,newPO))&&text(card(newPO)).includes('南湾 & 橡木'),'new PO automatically attached');
 click('.notice button:first-of-type');
 must(q(change('shipment')).checked&&q('#trade-source').value===newPO,'continue from selected PO');
 enter('#trade-qty',61);click(submit);expectError();
 enter('#trade-qty',53);click(submit);
 const newSH=activeKey();
 must(!!q(edge(newPO,newSH))&&balance().unallocated===67,'partial shipment on right PO');
 click('#createTrade');
 must(q(change('bill')).checked&&q('#trade-source').value===newSH,'new bill preselects batch');
 enter('#trade-reference','ngbrtm261228');click(submit);expectError();
 enter('#trade-reference','NGB-RTM/12');click(submit);
 const newBL=activeKey();
 must(!!q(edge(newSH,newBL))&&text(card(newBL)).includes('NGB-RTM/12'),'bill attaches automatically');
 click('#createTrade');must(q(change('bill')).disabled,'no second bill for same batch');
 click(change('receipt'));
 for(const invalid of ['13020.01','12.099','-10','1e3','0']){enter('#trade-amount',invalid);click(submit);expectError()}
 enter('#trade-amount','13019.95');click(submit);
 const newRC=activeKey();
 must(balance().outstanding===5&&q(edge(sale,newRC))&&text(card(newRC)).includes('分期款'),'payment exact to last five cents');
 click('#createTrade');click(change('receipt'));must(q('#trade-amount').value==='0.05','remaining cash preset');
 click(submit);must(balance().outstanding===0&&text(card(activeKey())).includes('尾款'),'settled');
 click('#createTrade');must(q(change('receipt')).disabled,'no overpayment');click(close);
 click('.trade-hero .node-open');must(text('#popup').includes('未收USD 0.00'),'refreshed totals');click(close);
 const state=plain(w.eval('safeStore.get(tradeKey,{})'));
 must(state.entries.length===5,'stored raw entries');
 click(details(newPO));click('#removeTrade');must(text('#popup').includes(newSH)&&!q('#confirmRevoke'),'cannot orphan shipments');click(close);
 for(const id of [newBL,newSH,newPO,newRC]){
   click(details(id));click('#removeTrade');click('#confirmRevoke');
   must(!q(card(id)),'remove local document '+id);
 }
 must(balance().uncovered===60&&balance().unallocated===60&&balance().outstanding===1301995,'undo recalculates balances from remaining allocations');
 if(!packed){
   const backup=openPage(hash('1268')+'/'+newBL,width,{'trade-27':state});
   must(backup.q(edge(newSH,newBL))&&backup.q(sel(newBL)).getAttribute('aria-pressed')==='true','reloaded graph and exact selection');
   must(backup.w.tradeGraphData('1268').totals.outstanding===0,'reloaded cash');
 }
}
async function workflows(){
 let {w,q,click,text,all}=openPage(hash('1266'));
 must(!q('[data-kind=receipt]')&&text('#createTrade').includes('新建'),'payment awaiting confirmation');
 click('#createTrade');must(text('#popup').includes('32,400.00'),'order-level amount to confirm');
 click('#popup [data-cmd=approve]');
 must(q(edge('SO-261266','RC-261227'))&&text('.trade-hero').includes('已完成')&&text('.task-number')==='2','receipt task creates document and updates ledger');
 click('.notice [data-cmd=undo-action]');
 must(!q(edge('SO-261266','RC-261227'))&&text('.task-number')==='3'&&w.tradeGraphData('1266').totals.outstanding===3240000,'undo reverses receipt');
 ({w,q,click,text,all}=openPage(hash('1268')));
 click(details(bl));click('#popup [data-cmd=review]');
 must(text('#popup').includes('300 件')&&text('#popup').includes('180 件')&&text('#popup').includes('NGBRTM261228'),'BL review distinguishes batch and order');
 click('#popup [data-cmd=approve]');
 must(text(card(bl)).includes('已核对')&&text(card(sale)).includes('待开船')&&text(card(sh)).includes('已订舱'),'review does not fabricate departure');
 click('.notice [data-cmd=undo-action]');must(text(card(bl)).includes('待核对'),'bill review undo');
 ({w,q,click,text,all}=openPage(hash('1264')));
 click('#createTrade');must(q(change('shipment')).checked,'air shipment');
 click(submit);
 const batch=q('#projectMap').dataset.selection;
 click('#createTrade');must(q(change('airbill')).checked&&!q(change('bill')),'air waybill instead of maritime bill');
 click(submit);must(q(edge(batch,q('#projectMap').dataset.selection))&&q('.trade-card[data-kind=airbill]'),'air waybill attached');
 ({w,q,click,text,all}=openPage(hash('1267')));
 must(!q('#createTrade')&&q('#openSale').hash==='#record/1267/compare'&&all('.trade-card').length===3,'unsigned business');
 const jump=fn=>new Promise(resolve=>{w.addEventListener('hashchange',resolve,{once:true});fn()});
 await jump(()=>click('#openSale'));
 click('#act [data-cmd=review]');click('#popup [data-cmd=approve]');
 await jump(()=>click('.dossier-crumb a'));
 must(!q('#createTrade')&&!q('[data-kind=order]')&&text('.trade-hero').includes('待签约'),'acceptance is not signing');
 click('#tradeProject');must(all('#tradeProjects a').length===9,'all orders available');
 await jump(()=>click('#tradeProjects a[href="#canvas/trade/1263"]'));
 must(all('.trade-card[data-kind=shipment]').length===2,'changing orders rebuilds graph');
 click('.search-launch');
 const query=q('#globalQuery');query.value='PO-261209';query.dispatchEvent(new w.Event('input',{bubbles:true}));
 must(all('.search-hit').length===2,'shared PO searchable');
 await jump(()=>click('.search-hit'));
 must(q('#projectMap').dataset.selection==='PO-261209'&&all('.trade-card[data-emphasis=related]').length===4,'focus shared PO from search');
}
(async()=>{
 inspectAll();
 for(const width of [1440,1200,960,390,320])await selectionAndLinking(width);
 for(const width of [1200,390])creation(width);
 await workflows();
 assert.deepEqual(errors,[]);finish();
})().catch(e=>{console.error(e.stack?.slice(0,840),errors.slice(-4));process.exitCode=1});
