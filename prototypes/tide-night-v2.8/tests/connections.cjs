'use strict';
const {openPage,must,finish,packed}=require('./harness.cjs');
const assert=require('node:assert/strict');

const port=id=>'[data-port="'+id+'"]',pick=id=>'[data-pick="'+id+'"]',node=id=>'[data-node=p'+id+']';
function graph(width,hash='#canvas/all/1267',initial={}){
 const tools={};
 const api=openPage(hash,width,initial,w=>{
   Object.defineProperty(w.document,'modelContext',{value:{registerTool(t){tools[t.name]=t}}});
 });
 const {q,w,doc,all}=api;
 const stage=q('#canvasViewport'),root=q('#projectMap'),world=q('.map-world');
 const offset={left:width<=960?0:244,top:width<=960?123:80};
 stage.getBoundingClientRect=()=>offset;
 const numbers=value=>value.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number);
 const center=(id,handle=false)=>{
   const [x,y,z]=numbers(world.style.transform);
   const target=q(node(id)),[left,top]=numbers(target.style.transform);
   const width=parseFloat(target.style.width),height=parseFloat(target.style.height);
   return [x+(left+width*(handle?1:.5))*z+offset.left,y+(top+height/2)*z+offset.top];
 };
 const captures=new Map();
 w.HTMLElement.prototype.setPointerCapture=function(id){captures.set(id,this)};
 w.HTMLElement.prototype.hasPointerCapture=function(id){return captures.get(id)===this};
 w.HTMLElement.prototype.releasePointerCapture=function(id){captures.delete(id)};
 function pointer(type,subject,p,number=1,kind=width<680?'touch':'mouse'){
   const el=captures.get(number)||q(subject);
   const e=new w.MouseEvent(type,{clientX:p[0],clientY:p[1],button:0,bubbles:true,cancelable:true});
   Object.defineProperties(e,{pointerId:{value:number},pointerType:{value:kind}});
   el.dispatchEvent(e);
   if(type==='pointerup'||type==='pointercancel'||type==='lostpointercapture')captures.delete(number);
 }
 function checkSelection(current,others=[]){
   must(root.dataset.selection===current,'current '+current);
   must(all('[data-pick][aria-pressed=true]').length===(current?1:0),'one project selection');
   if(current)must(q(node(current)).dataset.emphasis==='selected'&&q(pick(current)).getAttribute('aria-pressed')==='true','selected project');
   const actual=all('.map-node[data-emphasis=related]').map(n=>n.dataset.node.slice(1)).sort();
   assert.deepEqual(actual,others.slice().sort());
   must(all('.map-node[data-emphasis=muted]').length===(current?8-others.length:0),'unrelated count');
   must(all('.edge-line[data-emphasis=related]').length===others.length&&all('.edge-name[data-emphasis=related]').length===others.length,'only direct paths and labels');
   must(all('#railZone [aria-current=page]').length===1&&q('#primary [aria-current=page]').dataset.page==='projects','graph owns sidebar selection');
   must(q('#mapScope').hidden===!current,'document entry follows selection');
   must(doc.body.dataset.view==='canvas'&&!q('#popup').open,'no unexpected navigation or blocking dialog');
 }
 function start(id){
   pointer('pointerdown',port(id),center(id,true));
   must(root.dataset.connecting===id&&q(port(id)).getAttribute('aria-pressed')==='true','connect start');
 }
 function hover(id){
   pointer('pointermove','#canvasViewport',center(id));
   must(q('.wire-draft').getAttribute('visibility')==='visible'&&q('.wire-draft path').getAttribute('d').startsWith('M'),'live wire');
   must(q(node(id)).dataset.linkState==='target','whole node is a drop target');
 }
 function drop(id){
   pointer('pointerup','#canvasViewport',center(id));
   must(!root.hasAttribute('data-connecting')&&!q('[data-link-state]')&&!q('.moving')&&!q('.held'),'clean drop');
   must(q('.wire-draft').getAttribute('visibility')==='hidden','draft removed');
   const ghost=new w.MouseEvent('click',{detail:1,cancelable:true,bubbles:true});
   must(!q(port(id)).dispatchEvent(ghost),'suppresses click after release');
 }
 function connect(a,b){
   const before=all('.map-node').map(n=>n.style.transform),cam=world.style.transform;
   start(a);hover(b);drop(b);
   assert.deepEqual(all('.map-node').map(n=>n.style.transform),before);
   must(world.style.transform===cam,'connecting preserves zoom and pan');
 }
 return {...api,stage,world,root,center,pointer,tools,checkSelection,start,hover,drop,connect};
}
async function run(width){
 const {w,doc,click,q,all,root,world,center,pointer,key,tools,text,checkSelection,start,hover,connect}=graph(width);
 const manual=()=>all('.edge-name.manual').length;
 const stored=()=>JSON.parse(w.localStorage.getItem('tide-night-24-project-links')||'[]');
 must(all('.node-open').length===9&&all('.node-port').length===9,'each project is actionable');
 must(all('[data-node] button button,button a,a button').length===0,'no nested controls');
 checkSelection('1267',['1261']);
 const historyLength=w.history.length;
 click(pick('1268'));checkSelection('1268',['1262']);
 must(w.location.hash==='#canvas/all/1268'&&q('#mapScope').hash==='#canvas/1268','shareable focus');
 click(pick('1268'));checkSelection('');
 click(pick('1266'));checkSelection('1266');
 click('#canvasViewport');checkSelection('');
 click(pick('1267'));key(pick('1267'),'Escape');checkSelection('');
 must(w.history.length===historyLength,'no history entry for every selection');
 click(pick('1267'));
 const org=width<680?'1261':'1267',dest=width<680?'1262':'1268';
 start(org);hover(dest);key('#canvasViewport','Escape');
 must(!manual()&&!root.dataset.connecting&&!q('[data-link-state]'),'cancel wire with Escape');
 checkSelection('1267',['1261']);
 for(const type of ['pointercancel','lostpointercapture']){
   start(org);hover(dest);pointer(type,'#canvasViewport',center(dest));
   must(!manual()&&!root.dataset.connecting,'cancel on '+type);
 }
 start(org);hover(dest);pointer('pointerup','#canvasViewport',[4,4]);
 must(!manual()&&!root.dataset.connecting,'no link on empty drop');
 start(org);hover(dest);pointer('pointerup','#canvasViewport',center(org));
 must(!manual()&&!root.dataset.connecting,'no self link');
 start(org);pointer('pointerdown','#canvasViewport',center(dest),2);
 must(!manual()&&!root.dataset.connecting,'second touch cancels a connection');
 start(org);w.dispatchEvent(new w.Event('blur'));
 must(!root.dataset.connecting,'window blur cancellation');
 click('[data-map=fit]');click('[data-map=minus]');
 const at=center(org);
 pointer('pointerdown','#canvasViewport',at);pointer('pointermove','#canvasViewport',[at[0]+9,at[1]+12]);pointer('pointerup','#canvasViewport',[at[0]+9,at[1]+12]);
 connect(org,dest);
 const friend=org==='1261'?'1267':'1261';
 checkSelection(org,[friend,dest]);
 must(manual()===1&&q('.edge-name.manual').dataset.kind==='related','one quick link');
 must(!q('.notice').hidden&&text('.notice').includes('已关联'),'immediate undo');
 if(!packed)assert.deepEqual(stored(),[{from:org,to:dest,kind:'related'}]);
 const data=(await tools.tide_get_workspace.execute({})).map;
 assert.deepEqual([...data.neighbors].sort(),[friend,dest].sort());
 must(data.selected===org&&data.projects.length===9&&data.relations.length===3,'machine-readable direct selection');
 click('[data-link-action=undo]');checkSelection(org,[friend]);must(!manual(),'undo new link');
 connect(org,dest);connect(dest,org);
 must(manual()===1&&text('.notice').includes('已有'),'reverse duplicate refused');
 if(!packed)must(stored().length===1,'no duplicate persisted');
 checkSelection(dest,[org,dest==='1268'?'1262':'1268']);
 click('.edge-name.manual');click('#relationForm [value=shipment]');
 must(text('#sourceProjectFacts').includes('交货')&&text('#linkedProjectFacts').includes('交货'),'shipping view identifies delivery dates');
 click('#relationForm [type=submit]');
 must(text('.edge-name.manual')==='同批出运'&&!q('.edge-line.manual path').hasAttribute('marker-end'),'undirected shipment grouping');
 click('.edge-name.manual');click('#unlinkProjects');must(!manual(),'remove drag-created link');
 click('.notice button');must(manual()===1,'undo deletion');
 click('.edge-name.manual');click('#unlinkProjects');
 click(port('1267'));click(pick('1261'));
 must(!q('[data-kind=customer]')&&manual()===1,'confirm a suggested relationship');
 click('[data-link-action=edit]');click('#relationForm [value=repeat]');
 must(text('#sourceProjectFacts').includes('600 件')&&text('#sourceProjectFacts').includes('V2 USD 20.80'),'unit quote and quantity');
 must(text('#linkedProjectFacts').includes('440 件')&&text('#linkedProjectFacts').includes('成交 USD 21.00'),'historical transaction and quantity');
 click('#swapProjects');
 must(text('#sourceProjectFacts').includes('USD 21.00')&&text('#linkedProjectFacts').includes('USD 20.80'),'prices follow the swapped projects');
 click('#swapProjects');click('#relationForm [type=submit]');
 must(text('.edge-name.manual')==='返单参考'&&q('.edge-line.manual path').hasAttribute('marker-end'),'reference order direction');
 click('.edge-name.manual');click('#unlinkProjects');
 must(!manual()&&q('[data-kind=customer]'),'revert to automatic match');
 click('[data-kind=port]');
 must(!q('#sourceProjectFacts').hidden&&text('#sourceProjectFacts').includes('宁波 → 鹿特丹')&&text('#sourceProjectFacts').includes('2027.01.30'),'shared origin, distinct destination');
 must(text('#linkedProjectFacts').includes('宁波 → 洛杉矶')&&text('#linkedProjectFacts').includes('2027.01.22'),'shipping details come from the second record');
 click('#relationForm [value=depends]');
 must(text('#linkedProjectFacts').includes('运输中')&&!text('#linkedProjectFacts').includes('洛杉矶'),'dependency shows current stage');
 click('#relationForm [data-cmd=close]');
 click(port('1267'));click(port('1268'));
 click(port('1268'));click(pick('1266'));
 checkSelection('1268',['1262','1266','1267']);
 click(pick('1267'));checkSelection('1267',['1261','1268']);
 must(q(node('1266')).dataset.emphasis==='muted'&&q(node('1262')).dataset.emphasis==='muted','two-hop projects stay muted');
 click('[data-link-action=undo]');must(manual()===1,'only last addition undone');
 click('#canvasViewport');checkSelection('');
 const from=center(org,true),end=center(dest);
 pointer('pointerdown',port(org),from);pointer('pointerup',port(org),from);
 must(root.dataset.connecting===org,'tap to arm');
 pointer('pointerdown',pick(dest),end);pointer('pointerup',pick(dest),end);
 must(!root.dataset.connecting,'tap to complete');
 click(port('1265'));key(port('1265'),'Escape');
 must(!root.dataset.connecting,'keyboard cancel');
 must(text('.task-number')==='3'&&all('#act,[data-cmd=approve]').length===0,'business status cannot change via linking');
 if(!packed){
   const saved=stored(),result=graph(width,'#canvas/all/1267',{'project-links':saved});
   must(result.all('.edge-name.manual').length===saved.length,'round-trip after reload');
 }
}
module.exports={graph};
if(require.main===module)(async()=>{
 for(const width of [1440,1200,974,390,320])await run(width);
 for(const mobile of [320,390,430]){
   const focus=graph(mobile,'#canvas/all/1260');
   focus.checkSelection('1260');
   const [x,y]=focus.center('1260');
   must(x>20&&x<mobile-20&&y>160&&y<680,'deep link reveals the selected row above the zoom controls');
 }
 const page=graph(1366,'#canvas/all/1267');
 page.checkSelection('1267',['1261']);
 finish();
})().catch(e=>{console.error(e.message?.slice(0,440),e.stack?.split('\n').slice(-6));process.exitCode=1});
