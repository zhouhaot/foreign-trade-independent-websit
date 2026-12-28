'use strict';
const {openPage,finish,must,packed,errors}=require('./harness.cjs');
const assert=require('node:assert/strict');
const view=mode=>'[data-project-view="'+mode+'"]';
const row=id=>'[data-project="'+id+'"]';
const select=id=>'[data-select-project="'+id+'"]';
const listURL=id=>'#projects/'+id;
const graphURL=id=>'#canvas/trade/'+id;
const ids=['1268','1267','1266','1265','1264','1263','1262','1261','1260'];
function page(width,path='',saved={}){
 const tools={};
 const a=openPage(path,width,saved,w=>Object.defineProperty(w.document,'modelContext',{value:{
   registerTool(spec){tools[spec.name]=spec}
 }}));
 const {w,doc,q,all,click,text}=a;
 function at(mode,id){
   must(all('#primary [aria-current=page]').length===1&&q('#primary [aria-current=page]').dataset.page==='projects','one sidebar destination');
   must(doc.body.dataset.destination==='projects'&&text('#canvasTitle')==='项目管理','one section title');
   must(all('[data-project-view]').length===2&&all('[data-project-view][aria-current]').length===1&&q(view(mode)).hasAttribute('aria-current'),'one current view');
   must(!q('button button, button a, a button'),'no nested actions');
   if(mode==='list'){
     must(!q('#projectMap')&&q('#projectList').dataset.selected===id,'list selection '+id);
     must(all('[data-select-project][aria-pressed=true]').length===(id?1:0),'only one current project');
     if(!id){
       must(q(view('graph')).getAttribute('aria-disabled')==='true'&&!q(view('graph')).hasAttribute('href')&&!q('#createTrade'),'no phantom project');
       return;
     }
     must(q(row(id)).dataset.current==='true'&&q(select(id)).tabIndex===0,'row, focus and ARIA agree');
     must(q(view('graph')).hash.split('/')[2]===id&&text('#tradeProject')===text(select(id)),'graph link matches selected row');
   }else{
     must(!q('#projectList')&&q('#projectMap').dataset.scope==='trade','graph rendered');
     must(w.location.hash.split('/')[2]===id&&q(view('list')).hash===listURL(id),'list link preserves project');
     must(q('.trade-hero').dataset.node.endsWith(id),'correct graph order');
     must(text('#tradeProject')===text('.trade-hero .trade-customer'),'matching customer');
   }
   must(all('#railZone [aria-current]').length===1,'pins do not look selected');
 }
 async function nav(act,path){
   const changed=new Promise((resolve,reject)=>{
     const timeout=setTimeout(()=>reject(Error('missing route '+path+' actual '+w.location.hash)),2600);
     function ready(e){
       if(new URL(e.newURL).hash!==path)return;
       w.removeEventListener('hashchange',ready);clearTimeout(timeout);resolve();
     }
     w.addEventListener('hashchange',ready);
   });
   if(typeof act==='function')act();else click(act);
   await changed;must(w.location.hash===path,'exact route '+path);
   assert.deepEqual(errors,[]);
 }
 return {...a,tools,nav,at};
}
async function allOrders(width){
 const {w,q,all,click,text,nav,at}=page(width);
 at('list','1268');
 assert.deepEqual(all('[data-project]').map(el=>el.dataset.project),ids);
 must(text(row('1268')+' .pr-payment')==='30%'&&text(row('1267')+' .pr-payment')==='—'&&text(row('1266')+' .pr-payment')==='0%','deposit, quote and zero are distinct');
 must(q(row('1268')+' .project-payment').title.includes('13,020.00'),'receivable amount');
 const before=w.history.length;
 for(const id of ids)click(row(id)+' .pr-product');
 must(w.history.length===before,'row selection does not pollute browser history');
 for(const id of ids){
   click(select(id));at('list',id);
   const number=text(row(id)+' .pr-document bdi');
   const client=text(select(id));
   const position=ids.indexOf(id)*37;
   q('#projectScroll').scrollTop=position;
   await nav(view('graph'),graphURL(id));at('graph',id);
   must(text('.trade-hero .node-open bdi')===number&&text('#tradeProject')===client,'same sales document and buyer');
   click('[data-pick="'+number+'"]');
   must(q('#projectMap').dataset.selection===number,'node selection is independent');
   await nav(view('list'),listURL(id));at('list',id);
   must(q('#projectScroll').scrollTop===position,'list scroll restored');
   must(q(view('graph')).hash===graphURL(id)+'/'+number,'document focus retained per project');
 }
 click(row('1261'));await nav(view('graph'),graphURL('1261')+'/SO-261261');
 at('graph','1261');must(q('#projectMap').dataset.selection==='SO-261261'&&q('[data-kind=airbill]'),'previous node restored on second visit');
 click('#tradeProject');await nav('#tradeProjects a[href="#canvas/trade/1267"]',graphURL('1267'));
 at('graph','1267');
 must(!q('.trade-card[data-kind=order]')&&all('.trade-card').length===3,'Aster quote is not a repeat order');
 await nav(view('list'),listURL('1267'));at('list','1267');
 must(q('#openSale').hash==='#record/1267/compare','quote action follows selected order');
}
async function filters(width){
 const {w,doc,q,all,text,click,key,enter,nav,at,tools}=page(width,'#projects');
 const shown=()=>all('[data-project]').map(n=>n.dataset.project);
 const call=(name,input={})=>tools['tide_'+name].execute(input);
 click('[data-cmd=tab][data-id=doing]');
 assert.deepEqual(shown(),['1265','1264','1262']);at('list','1265');
 click('[data-cmd=sort][data-id=price]');
 assert.deepEqual(shown(),['1262','1265','1264']);
 click('.filter-button');click('#ledger-filters [name=mode][value=sea]');click('#ledger-filters [type=submit]');
 assert.deepEqual(shown(),['1262','1265']);
 click(row('1262')+' .pr-status');
 await nav(view('graph'),graphURL('1262'));at('graph','1262');
 await nav(view('list'),listURL('1262'));at('list','1262');
 assert.deepEqual(shown(),['1262','1265']);
 must(q('th[aria-sort=descending]')&&q('[data-id=doing]').getAttribute('aria-pressed')==='true','filters and sort preserved');
 enter('#query','PO-261209');must(shown().length===2,'shared procurement searchable');
 enter('#query','安吉禾川');must(shown().length===2,'supplier searchable');
 enter('#query','Mori');at('list','');
 must(text('.empty').includes('没有符合条件')&&!await call('get_trade_graph'),'no graph behind empty filters');
 await assert.rejects(call('set_project_view',{view:'graph'}));
 click('.empty [data-cmd=clear]');at('list','1262');assert.deepEqual(shown(),ids);
 enter('#query','Aster');assert.deepEqual(shown(),['1267','1261']);
 click(row('1261')+' .pr-money');at('list','1261');
 await nav(view('graph'),graphURL('1261'));
 click('#tradeProject');await nav('#tradeProjects [href="#canvas/trade/1267"]',graphURL('1267'));
 await nav(view('list'),listURL('1267'));at('list','1267');
 must(q('#query').value==='Aster'&&shown().length===2,'compatible search preserved with new project');
 await nav(view('graph'),graphURL('1267'));
 click('#tradeProject');await nav('#tradeProjects [href="#canvas/trade/1263"]',graphURL('1263'));
 await nav(view('list'),listURL('1263'));at('list','1263');
 must(!q('#query').value&&shown().length===9,'an explicitly chosen project is always visible');
 enter('#query','SH-261228');at('list','1268');
 click('[data-cmd=erase]');key('#query','ArrowDown');
 must(doc.activeElement===q(select('1268')),'keyboard enters list');
 key(select('1268'),'ArrowDown');at('list','1267');must(doc.activeElement===q(select('1267')),'keyboard selection');
 await nav(()=>key(select('1267'),'Enter'),graphURL('1267'));at('graph','1267');
 await nav(()=>w.history.back(),listURL('1267'));at('list','1267');
 await nav(()=>w.history.forward(),graphURL('1267'));at('graph','1267');
}

async function linkedBusiness(width){
 const a=page(width,'#projects/1265');
 const {w,q,all,text,click,enter,at,nav,tools}=a;
 const call=(name,params={})=>tools['tide_'+name].execute(params);
 at('list','1265');
 await nav(row('1261')+' .pr-document','#record/1261');
 must(text('.scene-title')==='Aster Supply'&&q('.dossier-crumb a').hash===listURL('1261'),'document opens without losing list selection');
 await nav('.dossier-crumb a',listURL('1261'));at('list','1261');
 click('#tradeProject');click('#tradeProjects [href="#projects/1268"]');at('list','1268');
 click('#createTrade');click('#tradeForm [name=kind][value=receipt]');enter('#trade-amount','13019.95');
 await assert.rejects(call('set_project_view',{view:'graph'}));
 must(q('#popup').open,'agent cannot interrupt a transaction');
 click('#tradeForm [type=submit]');at('list','1268');
 must(text(row('1268')+' .project-payment')==='>99%'&&q(row('1268')+' .project-payment').title.includes('0.05'),'five cents remain unpaid');
 const graph=await call('get_trade_graph');
 must(graph.totals.outstanding===5&&graph.project==='1268','same exact data available to tools');
 const receipt=graph.documents.find(d=>d.local);
 await nav(view('graph'),graphURL('1268')+'/'+receipt.id);at('graph','1268');
 must(q('#projectMap').dataset.selection===receipt.id&&q('[data-node="p'+receipt.id+'"]'),'new receipt followed into graph');
 click('[data-trade-doc="'+receipt.id+'"]');click('#removeTrade');click('#confirmRevoke');
 await nav(view('list'),listURL('1268'));at('list','1268');
 must(text(row('1268')+' .project-payment')==='30%','graph edit reflected on list');
 click(row('1266'));click('#createTrade');click('#popup [data-cmd=approve]');at('list','1266');
 must(text(row('1266')+' .pr-status')==='已完成'&&text(row('1266')+' .project-payment')==='100%','shared task changes payment and status');
 click('.notice [data-cmd=undo-action]');at('list','1266');
 must(text(row('1266')+' .pr-status')==='待收款'&&text(row('1266')+' .project-payment')==='0%','undo settlement');
 const initial=await call('get_workspace');
 must(initial.projectView==='list'&&initial.project==='1266'&&initial.visible.length===9,'tool selection matches UI');
 const g=await call('set_project_view',{view:'graph'});at('graph','1266');
 must(g.map.project==='1266'&&g.map.totals.outstanding===3240000,'tool switches views without changing balance');
 const l=await call('set_project_view',{view:'list',project:'1267'});at('list','1267');
 must(l.project==='1267'&&l.projectView==='list'&&l.sidebar.active==='projects','exact tool destination');
 for(const bad of [{},{view:'edit'},{view:'list',project:'9000'},{view:'graph',approve:true}])await assert.rejects(call('set_project_view',bad));
 must(text('.task-number')==='3'&&!q('#popup').open&&all('[data-select-project]').length===9,'tool actions do not transact');
}
(async()=>{
 for(const width of [1440,390])await allOrders(width);
 for(const width of [1200,320]){await filters(width);await linkedBusiness(width)}
 for(const width of [1400,960,430]){
   const t=page(width,'#canvas/trade/1265/PO-261209');
   t.at('graph','1265');await t.nav(view('list'),listURL('1265'));t.at('list','1265');
   await t.nav(view('graph'),graphURL('1265')+'/PO-261209');
   must(t.q('#projectMap').dataset.selection==='PO-261209','V2.7 deep link preserved');
 }
 if(!packed){
   const state=page(1190,'#projects/1266',{done:['1266'],rail:{width:322}});
   state.at('list','1266');must(state.text(row('1266')+' .pr-payment')==='100%','V2.7 saved receipt restored');
 }
 const clean=page(1200,'?style=night');
 clean.at('list','1268');
 assert.deepEqual(errors,[]);finish();
})().catch(e=>{console.error(e.stack?.slice(0,970),errors.slice(-4));process.exitCode=1});
