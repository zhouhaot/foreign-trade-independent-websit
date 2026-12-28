'use strict';
// Simulate the document.modelContext registration contract. This is not a browser test.
const {openPage,must,finish}=require('./harness.cjs');
const assert=require('node:assert/strict');
const names=['tide_find_records','tide_get_project_map','tide_get_trade_graph','tide_get_workspace','tide_open_document','tide_set_navigation','tide_set_project_view'];
async function run(width){
 const tools=new Map();
 const {w,doc,q,click,text,all}=openPage('#home',width,{},w=>{
   Object.defineProperty(w.document,'modelContext',{value:{
     registerTool(spec,options){
       must(!tools.has(spec.name)&&spec.inputSchema.additionalProperties===false,'unique contract');
       must(!options.signal.aborted,'active on register');
       tools.set(spec.name,spec);
       options.signal.addEventListener('abort',()=>tools.delete(spec.name));
     }
   }});
 });
 const tool=key=>tools.get('tide_'+key);
 const read=()=>tool('get_workspace').execute({});
 const open=(number,version)=>tool('open_document').execute(version?{number,version}:{number});
 const menu=width=>tool('set_navigation').execute({width});
 const find=query=>tool('find_records').execute({query});
 const same=(v,k)=>must(JSON.stringify(v)===JSON.stringify(k),'visible and agent states must match');
 same([...tools.keys()].sort(),names);
 must(tool('get_workspace').annotations.readOnlyHint&&tool('find_records').annotations.readOnlyHint,'reads');
 must(!tool('open_document').annotations.readOnlyHint&&!tool('set_navigation').annotations.readOnlyHint,'actions');
 let view=await read();
 same(view.visible,all('#rows tr[data-record]').map(r=>r.querySelector('bdi').textContent));
 must(view.tasks.length===3&&view.layout==='side'&&view.page==='home','home state');
 const query=await find('Aster');
 must(query.length===2&&query.some(x=>x.number==='QT-261267')&&query.some(x=>x.number==='SO-261261'),'distinct records for one customer');
 same(await find('SO-261267'),[]);
 same(await read(),view);
 for(const bad of [null,[],{}, {layout:5},{layout:'off'},{layout:'side',approve:1},{layout:'constructor'},{width:203},{width:900},{width:'270'},{collapsed:1}])
    await assert.rejects(tool('set_navigation').execute(bad));
 for(const bad of ['',' '.repeat(4),'q'.repeat(81),100])await assert.rejects(find(bad));
 for(const [num,ver] of [['SO-261267'],['IN-261268','v1'],['QT-261267','v3'],['SO-261268','compare'],['IN-111111'],['#home'],['QT-261267/v1']])await assert.rejects(open(num,ver));
 same(await read(),view);
 click('.search-launch');
 await assert.rejects(menu(270));
 must(q('#navPanel').open&&(await read()).menu==='search','do not dismiss a menu');
 click('#navPanel [data-nav=exit]');
 const graph=await tool('get_project_map').execute({});
 must(graph.projects.length===9&&graph.relations.length===2,'only two inferred links');
 const graphTool=tool('get_trade_graph');
 must(graphTool.annotations.readOnlyHint,'trade graph is read only');
 const trade=await graphTool.execute({project:'1268'});
 must(trade.totals.outstanding===1302000&&trade.moneyUnit==='cent'&&trade.totals.uncovered===60,'trade balance and units');
 must(trade.documents.length===7&&trade.relations.length===6&&trade.relations.every(e=>!e.manual),'all primary records and derived links');
 const two=await find('PO-261209');
 must(two.length===2&&two.every(x=>x.path.endsWith('/PO-261209')),'both orders on a shared purchase');
 await assert.rejects(graphTool.execute({project:'0000'}));
 await assert.rejects(graphTool.execute({project:'1268',receive:100}));
 const focused=await tool('get_project_map').execute({project:'1267'});
 must(focused.projects.length===2&&focused.relations[0].kind==='customer','Aster Supply history in graph');
 await assert.rejects(tool('get_project_map').execute({project:'9999'}));
 view=await open('QT-261267','v1');
 must(view.document.version==='v1'&&view.document.price===13680&&!q('#act [data-cmd=review]'),'guard old quote');
 if(width>960){
   for(const w of [224,400,244]){
     const changed=await menu(w);
     must(changed.sidebar.width===w&&changed.sidebar.active==='record/1267','width reflects visible and selected project');
     same(view.document,changed.document);
     must(changed.document.version===q('#document').dataset.version&&changed.document.number===q('#document').dataset.number,'metadata');
   }
 }else{
   const mobile=await menu(282);
   must(mobile.sidebar.width===282&&mobile.sidebar.mode==='drawer'&&mobile.sidebar.min===220,'mobile drawer width');
   same(mobile.document,view.document);
   await assert.rejects(menu(214));
   await assert.rejects(tool('set_navigation').execute({collapsed:true}));
 }
 view=await open('QT-261267','compare');
 same(view.document.totals,{v1:13680,v2:12480});
 must(text('#document h2')==='报价对比'&&q('#act [data-cmd=review]'),'comparison rendered');
 click('#act [data-cmd=review]');
 await assert.rejects(open('IN-261268'));
 await assert.rejects(menu(248));
 must((await read()).dialog&&q('#popup').open,'confirmation cannot be interrupted');
 click('#popup [data-cmd=approve]');
 view=await read();
 must(view.tasks.length===2&&view.document.state==='confirmed'&&view.document.status==='待签约','manual approval reflected');
 click('#act [data-cmd=undo-action]');
 must((await read()).tasks.length===3,'manual undo reflected');
 view=await open('QT-261268','v1');
 must(view.document.price===19200&&view.document.summaryPrice===18600&&text('.hero-price').includes('18,600.00'),'history cannot overwrite contract total');
 view=await open('IN-261268');
 must(view.document.kind==='inquiry'&&view.document.price===null&&!q('#document').hasAttribute('data-version'),'inquiry has no quoted amount');
 view=await open('SO-261268');
 must(view.document.kind==='order'&&view.document.price===18600,'order');
 same(view,await open('SO-261268'));
 const old=tool('get_workspace');
 w.dispatchEvent(new w.PageTransitionEvent('pagehide',{persisted:true}));
 must(!tools.size,'clean up all registrations');
 await assert.rejects(old.execute({}));
 w.dispatchEvent(new w.PageTransitionEvent('pageshow',{persisted:true}));
 same([...tools.keys()].sort(),names);
 same(view,await read());
}
(async()=>{
 for(const width of [1440,390])await run(width);
 for(const bad of ['throw','reject','denied']){
   const {q,click}=openPage('#home',1200,{},w=>{
     Object.defineProperty(w.document,'modelContext',{get(){
       if(bad==='denied')throw Error();
       return {registerTool(){if(bad==='throw')throw Error();return Promise.reject(Error())}};
     }});
   });
   click('.search-launch');
   must(q('#navPanel').open,'ordinary controls survive unsupported browser tools');
 }
 finish();
})().catch(err=>{console.error(err);process.exitCode=1});

