'use strict';
const {openPage,must,finish,packed}=require('./harness.cjs');

async function exercise(width){
 const {w,doc,q,all,text,click}=openPage('#canvas/1267',width);
 function change(selector,value){
   const field=q(selector);field.value=value;
   field.dispatchEvent(new w.Event('change',{bubbles:true}));must(field.value===value,'project exists');
 }
 function pointer(selector,type,x,y,id=1){
   const e=new w.MouseEvent(type,{clientX:x,clientY:y,button:0,cancelable:true,bubbles:true});
   Object.defineProperty(e,'pointerId',{value:id});q(selector).dispatchEvent(e);
 }
 const key=(selector,k,extra={})=>q(selector).dispatchEvent(new w.KeyboardEvent('keydown',{bubbles:true,key:k,cancelable:true,...extra}));
 async function visit(fn,path){
   const pending=new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>reject(new Error('No route event for '+path)),2800);
     function reached(e){
       if(new URL(e.newURL).hash!==path)return;
       w.removeEventListener('hashchange',reached);
       clearTimeout(timer);resolve();
     }
     w.addEventListener('hashchange',reached);
   });
   fn();await pending;
   must(w.location.hash===path,'go to '+path);
   must(all('#railZone [aria-current]').length===1,'one selected sidebar destination for '+path);
   must(doc.body.dataset.destination===(path.startsWith('#record')?path.slice(1,12):path.startsWith('#canvas')?'projects':path.split('/')[0].slice(1)),'sidebar matches '+path);
 }
 const go=(selector,path)=>visit(()=>click(selector),path);
 const stage='#canvasViewport',root='[data-node=p1267]',peer='[data-node=p1261]',v1='[data-node=dv1]';
 const zoom=()=>Number(q('#projectMap').dataset.zoom),pos=selector=>q(selector).style.transform;
 const checkWires=()=>{
   must(all('.edge-line').every(g=>/^M/.test(g.firstChild.getAttribute('d'))&&!/NaN|Infinity|undefined/.test(g.firstChild.getAttribute('d'))),'finite wire paths');
   must(all('.edge-name').every(b=>b.getAttribute('aria-label')&&b.style.transform),'edge names and positions');
 };
 must(q('#projectMap').dataset.scope==='1267'&&text('#canvasTitle')==='项目画布','initial project');
 must(q('#projectMap').dataset.orientation===(width<680?'vertical':'horizontal'),'project orientation');
 must(text(root).includes('Aster Supply')&&text(root).includes('12,480.00')&&q(root+' .node-photo.airborne'),'current project');
 must(all('[data-node]').length===5&&all('.edge-line').length===4,'Aster and its original documents');
 must(text('.edge-name')==='同一客户'&&q(peer).hash==='#canvas/1261','derived relation');
 must(q(v1).hash==='#record/1267/v1'&&text(v1).includes('13,680.00'),'original price');
 must(text('[data-node=dv2]').includes('12,480.00')&&!q('[data-node=dorder]'),'current quote has no order');
 checkWires();
 q(peer).focus();must(all('g.traced').length===1&&q('.edge-name.traced'),'focus traces the relevant wire');
 const basePct=zoom();
 click('[data-map=minus]');must(zoom()<basePct,'zoom out');
 click('[data-map=actual]');must(zoom()===100,'actual size');
 key(stage,'+');must(zoom()===120,'keyboard zoom');
 for(let i=0;i<7;i++)click('[data-map=plus]');
 must(q('[data-map=plus]').disabled&&zoom()===200,'maximum zoom');
 key(stage,'0');must(zoom()<=100&&zoom()>=22,'fit');
 click('[data-map=actual]');
 const wheel=(deltaY,ctrlKey=false)=>q(stage).dispatchEvent(new w.WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY,clientX:175,clientY:278,ctrlKey}));
 must(wheel(50,true)&&zoom()===100,'browser zoom preserved');
 must(!wheel(65)&&zoom()<100,'wheel zoom');
 click('[data-map=actual]');
 const start=pos(root),wire=q('.edge-line path').getAttribute('d');
 pointer(root,'pointerdown',40,65);pointer(stage,'pointermove',42,67);
 must(pos(root)===start,'tiny movement is a click');
 pointer(stage,'pointermove',76,87);
 must(q(root).classList.contains('held')&&pos(root)!==start&&q('.edge-line path').getAttribute('d')!==wire,'move node and edge');
 key(stage,'Escape');must(pos(root)===start&&!q('.held'),'escape cancels node motion');
 pointer(root,'pointerdown',40,65);pointer(stage,'pointermove',82,87);pointer(stage,'pointerup',82,87);
 const moved=pos(root);must(start!==moved&&!q('.moving'),'drag committed');
 const dragClick=new w.MouseEvent('click',{detail:1,bubbles:true,cancelable:true});
 must(!q(root).dispatchEvent(dragClick),'no unintended visit on drag release');
 key(root,'ArrowRight',{altKey:true});must(pos(root)!==moved,'keyboard moves node');
 const movedAgain=pos(root);
 click('[data-map=fit]');must(pos(root)===movedAgain,'fit leaves the project in place');
 const camera=pos('.map-world');
 pointer(stage,'pointerdown',150,150);pointer(stage,'pointermove',200,120);pointer(stage,'pointerup',200,120);
 must(pos('.map-world')!==camera&&pos(root)===movedAgain,'pan without moving nodes');
 const beforePinch=zoom();
 pointer(stage,'pointerdown',75,200,10);pointer(stage,'pointerdown',200,200,11);
 pointer(stage,'pointermove',280,200,11);pointer(stage,'pointerup',280,200,11);pointer(stage,'pointerup',75,200,10);
 must(zoom()>beforePinch&&!q('.moving'),'pinch zoom');
 const beforeOpen=pos('.map-world');
 await go(v1,'#record/1267/v1');
 must(q('#document').dataset.version==='v1'&&text('.row-total')==='USD 13,680.00'&&!q('[data-cmd=review]'),'old version read only');
 await go('.dossier-crumb a','#canvas/1267');
 must(pos(root)===movedAgain&&pos('.map-world')===beforeOpen,'document return restores node and view');
 click('[data-map=arrange]');must(pos(root)===start,'arrange resets positions');
 const submit='#relationForm button[type=submit]',dep='#relationForm [value=depends]';
 function edit(a,b,kind='depends'){
   change('#sourceProject',a);change('#linkedProject',b);
   click('#relationForm [value='+kind+']');
 }
 const dismiss=()=>click('#relationForm [data-cmd=close]');
 click('#addRelation');must(q('#popup').open&&q('#sourceProject').value==='1267','focused source');
 edit('1267','1267');must(q(submit).disabled&&!q('.relation-error').hidden,'no self-link');
 edit('1267','1268');must(!q(submit).disabled,'can depend on a separate project');
 click('#swapProjects');must(q('#sourceProject').value==='1268'&&q('#linkedProject').value==='1267','swap endpoints');
 click('#swapProjects');click(submit);
 must(!q('#popup').open&&q('[data-node=p1268]')&&q('.edge-line.manual path').hasAttribute('marker-end'),'add directed edge');
 must(q('.edge-name.manual').getAttribute('aria-label').includes('1267 依赖于 Northbay Living 1268'),'direction in accessible name');
 must(all('.edge-name').length===2&&all('.edge-line').length===5,'keep inferred links');
 checkWires();
 click('#addRelation');edit('1267','1268','related');
 must(q(submit).disabled&&text('.relation-error').includes('已有'),'no duplicate manual edge');
 edit('1268','1267');
 must(q(submit).disabled&&text('.relation-error').includes('成环'),'no two-way dependency');
 dismiss();
 click('.edge-name.manual');click('#relationForm [value=related]');click(submit);
 must(text('.edge-name.manual')==='相关'&&!q('.manual path').hasAttribute('marker-end'),'edit association');
 click('.edge-name.manual');click(dep);click(submit);
 click('.edge-name.manual');click('#unlinkProjects');must(!q('.edge-name.manual')&&q('.notice button'),'remove manual edge');
 click('.notice button');must(q('.edge-name.manual')&&q('.notice').hidden,'undo removal');
 await go('#mapScope','#canvas/all/1267');
 must(all('.map-node.peer').length===9&&!q('.map-node.centre')&&all('.edge-name').length===3,'all nine businesses');
 must(q('#projectMap').dataset.orientation===(width<680?'vertical':'horizontal'),'all projects orientation');
 must(text('[data-kind=port]')==='宁波起运','shared port is explicit');
 checkWires();
 click('#addRelation');edit('1268','1260');click(submit);
 click('#addRelation');edit('1260','1267');
 must(q(submit).disabled&&text('.relation-error').includes('成环'),'indirect cycle detected');
 dismiss();
 click('[data-kind=customer]');click(submit);
 must(!q('[data-kind=customer]')&&q('[data-kind=related]')&&all('.edge-name').length===4,'explicit relation replaces automatic edge');
 click('[data-kind=related]');click('#unlinkProjects');must(q('[data-kind=customer]'),'inferred edge returns after unlink');
 checkWires();
 await go('[data-node=p1268] .node-open','#canvas/1268');
 must(q('[data-node=p1262]')&&q('[data-node=dorder]')&&q('[data-node=dorder]').hash==='#record/1268/order','order chain');
 checkWires();
 await go('[data-node=p1267]','#canvas/1267');
 await go(root,'#record/1267/compare');
 must(text('.saving').includes('1,200.00')&&q('#act [data-cmd=review]'),'quote comparison available independently');
 click('#act [data-cmd=review]');click('[data-cmd=approve]');
 must(text('.task-number')==='2','same pending count');
 await go('.dossier-crumb a','#canvas/1267');
 must(q('.edge-name.manual')&&text(root+' .stage')!=='待确认','canvas reads updated status');
 await visit(()=>{w.location.hash='record/1265'},'#record/1265');
 must(q('#primary [data-page=projects]').hash==='#projects/1265','canvas entry matches this dossier');
 await go('#primary [data-page=projects]','#projects/1265');
 must(q('#projectList').dataset.selected==='1265','dossier entry selects project in list');
 await go('[data-project-view=graph]','#canvas/trade/1265');
 await go('#primary [href="#home"]','#home');
 must(text('.task-number')==='2'&&q('#primary [data-page=projects]').hash==='#projects/1265','resume from workspace');
 await go('#primary [data-page=projects]','#projects/1265');
 for(const [hash,scope] of [['#canvas','all'],['#canvas/1261','1261'],['#canvas','all'],['#canvas/invalid','1267']]){
   await visit(()=>{w.location.hash=hash},hash);must(q('#projectMap').dataset.scope===scope,'deterministic default scope');
 }
}
// Validate the layout algorithm, independent of the browser's font and rendering engine.
function checkOverviewLabels(){
 const {w}=openPage('#canvas/all',1440);
 for(const portrait of [true,false]){
   const scene=w.sceneFor('all',portrait);
   for(const a of scene.nodes){
     const links=scene.nodes.filter(n=>n!==a).map(n=>({a:a.key,b:n.key,rel:{kind:'shipment',manual:true}}));
     const extras=scene.edges.filter(e=>e.a!==a.key&&e.b!==a.key);
     const paths=w.wireLayout({...scene,edges:[...links,...extras]});
     for(const [i,p] of paths.entries()){
       must(paths.slice(i+1).every(q=>Math.abs(q.mid[0]-p.mid[0])>=86||Math.abs(q.mid[1]-p.mid[1])>=35),
         'all outgoing links have separate label positions on '+a.key);
     }
   }
   for(const a of scene.nodes)for(const b of scene.nodes){
     if(a===b)continue;
     const remaining=scene.edges.filter(e=>![e.a,e.b].every(key=>key===a.key||key===b.key));
     const manual={a:a.key,b:b.key,rel:{kind:'depends',manual:true}};
     const paths=w.wireLayout({...scene,edges:[manual,...remaining]});
     const [first,...others]=paths;
     const [x,y]=first.mid;
     must(others.every(path=>Math.abs(path.mid[0]-x)>=72||Math.abs(path.mid[1]-y)>=34),'overview relation names do not overlap');
     must(scene.nodes.every(n=>Math.abs(n.x-x)>=(n.w+72)/2||Math.abs(n.y-y)>=(n.h+34)/2),'no relation name under a project card');
   }
 }
}
(async()=>{
 checkOverviewLabels();
 for(const width of [1440,1024,390,320])await exercise(width);
 if(!packed){
   const edge=(from,to,kind='depends')=>({from,to,kind});
   const old=openPage('#canvas/1267',1280,{
    'project-links':[null,edge('1267','1267'),edge('1267','bad'),edge('1267','1268'),edge('1267','1268'),edge('1268','1267'),edge('1267','1262','fake')],
    'project-positions-1267-wide':{p1267:[30,60],p1268:[null,400],p1261:[8000,90]}
   });
   must(old.all('.edge-name.manual').length===1&&old.all('.edge-name').length===2,'filter invalid saved relations');
   must(old.q('[data-node=p1267]').style.transform==='translate(-102px,-60px)','recover positions');
   must(!old.q('[data-node=p1261]').style.transform.includes('7888'),'reject invalid positions');
 }
 finish();
})().catch(e=>{console.error(e.message?.slice(0,400),e.stack?.split('\n').slice(-4));process.exitCode=1});
