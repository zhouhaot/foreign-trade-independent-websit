'use strict';
Object.assign(icons,{
 fit:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/><rect x="8" y="9" width="8" height="6" rx="1"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 minus:'<path d="M5 12h14"/>',
 link:'<path d="m9 15 6-6m-4-2 2-2a4.3 4.3 0 1 1 6 6l-2 2m-4 4-2 2a4.3 4.3 0 1 1-6-6l2-2"/>',
 arrange:'<rect x="3" y="9" width="6" height="6" rx="1.5"/><rect x="15" y="3" width="6" height="6" rx="1.5"/><rect x="15" y="15" width="6" height="6" rx="1.5"/><path d="M9 12h3M15 6h-3v12h3"/>',
 four:'<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
 target:'<circle cx="12" cy="12" r="7.5"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>'
});

// Each reference represents one existing business. Only explicit edits can add a dependency.
const pairKey=(a,b)=>[a,b].sort().join('-');
const samePair=(e,a,b)=>pairKey(e.from,e.to)===pairKey(a,b);
const relationTypes=Object.freeze({
 related:'相关',depends:'依赖于',repeat:'返单参考',shipment:'同批出运'
});
const edgeKinds=Object.keys(relationTypes);
const isDirected=e=>e.kind==='depends'||e.kind==='repeat';
function failsRelation(edges,a,b,kind){
 if(!findOrder(a)||!findOrder(b)||!edgeKinds.includes(kind))return '请选择有效项目';
 if(a===b)return '请选择两个不同的项目';
 if(kind!=='depends')return '';
 const seen=new Set();
 function reaches(id){
   if(id===a)return true;
   if(seen.has(id))return false;
   seen.add(id);
   return edges.some(edge=>edge.kind==='depends'&&edge.from===id&&reaches(edge.to));
 }
 return reaches(b)?'依赖关系不能成环':'';
}
function readRelations(){
 const data=safeStore.get('project-links',[]),links=[];
 if(!Array.isArray(data))return links;
 for(const edge of data){
   if(!edge||typeof edge!=='object')continue;
   const {from,to,kind}=edge;
   if(!failsRelation(links,from,to,kind)&&!links.some(e=>samePair(e,from,to)))links.push({from,to,kind});
 }
 return links;
}
function projectEdges(){
 const edges=readRelations().map(edge=>({...edge,manual:true}));
 orders.forEach((a,i)=>orders.slice(i+1).forEach(b=>{
   if(edges.some(e=>samePair(e,a.id,b.id)))return;
   const kind=a.name===b.name?'customer':a.from===b.from?'port':null;
   if(kind)edges.push({from:a.id,to:b.id,kind,manual:false});
 }));
 return edges;
}
function edgeName(e){
 return {customer:'同一客户',port:findOrder(e.from).from+'起运',...relationTypes}[e.kind];
}
const projectLabel=o=>o.name+' · '+recordId(o);
const projectLinks=id=>projectEdges().filter(e=>e.from===id||e.to===id);
const otherProject=(e,id)=>findOrder(e.from===id?e.to:e.from);
let mapView=null,lastCanvasLink='#canvas/trade/1268',focusProject='1267';
const cameras=new Map();
function closeCanvas(){
 if(!mapView)return;
 mapView.destroy();
 mapView=null;
}
function activeMapId(){
 const part=entryHash().split('/')[1];
 return !part||part==='all'?'all':findOrder(part)?part:'1267';
}
function selectedMapProject(){
 const id=entryHash().split('/')[2];
 return activeMapId()==='all'?(findOrder(id)?id:null):activeMapId();
}
const overviewPath=id=>'#canvas/all'+(findOrder(id)?'/'+id:'');
function projectMapData(id=activeMapId()){
 const nodes=id==='all'?orders:[findOrder(id),...projectLinks(id).map(e=>otherProject(e,id))];
 const current=here==='canvas'?(mapView?.selection()??selectedMapProject()):null;
 const highlighted=nodes.some(o=>o.id===current)?current:null;
 const neighbors=highlighted?projectLinks(highlighted).map(e=>otherProject(e,highlighted).id).filter(key=>nodes.some(o=>o.id===key)):[];
 return {focus:id,selected:highlighted,neighbors,projects:nodes.map(o=>({id:o.id,number:recordId(o),customer:o.name,status:stage(o),goods:o.goods,amount:o.price})),
  relations:(id==='all'?projectEdges():projectLinks(id)).map(e=>({...e,label:edgeName(e)}))};
}
// These values come from the original documents. A link never copies prices or invents a shipping date.
function relationFacts(o,kind){
 const delivery=`<span>交货 <time datetime="${o.date.replaceAll('.','-')}">${o.date}</time></span>`;
 if(kind==='shipment')return `<span>${icon(o.mode)}<span class="visually-hidden">${modeNames[o.mode]}</span>${o.from} → ${o.to}</span>${delivery}`;
 if(kind==='depends')return `${stageHTML(o)}${delivery}`;
 if(kind==='repeat')return `<span>${o.goods} · ${o.qty.toLocaleString('en-US')} 件</span>
  <span>${isQuote(o)?'V2':'成交'} <bdi>USD ${money(o.price/o.qty)}</bdi> / 件</span>`;
 return `<span>${o.goods} · ${o.qty.toLocaleString('en-US')} 件</span>${stageHTML(o)}`;
}
function relationEditor(edge=null){
 const focusOnSecond=edge&&!edge.manual&&edge.to===(mapView?.selection()||activeMapId());
 const first=focusOnSecond?edge.to:edge?.from||focusProject;
 const candidate=orders.find(o=>o.id!==first&&!projectLinks(first).some(e=>otherProject(e,first)===o));
 const second=focusOnSecond?edge.from:edge?.to||candidate?.id||orders.find(o=>o.id!==first).id;
 const choice=(id,value)=>`<div class="relation-select"><select id="${id}" name="${id}" aria-describedby="${id}Facts" aria-label="${id==='sourceProject'?'项目':'关联项目'}">
   ${orders.map(o=>`<option value="${o.id}" ${value===o.id?'selected':''}>${projectLabel(o)}</option>`).join('')}
 </select>${icon('caret')}</div><div class="relation-facts" id="${id}Facts" hidden></div>`;
 pop(edge?.manual?'编辑关联':'关联项目',`<form id="relationForm">
  <label class="visually-hidden" for="sourceProject">项目</label>${choice('sourceProject',first)}
  <div class="relation-kind"><fieldset aria-label="项目关系">${Object.entries(relationTypes).map(([kind,name])=>`<label><input name="kind" type="radio" value="${kind}" ${kind===(edge?.manual?edge.kind:'related')?'checked':''}><span>${name}</span></label>`).join('')}</fieldset>
    <button type="button" class="textlink" id="swapProjects">交换项目</button></div>
  <label class="visually-hidden" for="linkedProject">关联项目</label>${choice('linkedProject',second)}
  <div class="relation-error" role="alert" hidden></div>
  <div class="pop-bottom"><button type="button" class="textlink" data-cmd="close">取消</button><span></span>
   ${edge?.manual?'<button type="button" class="textlink" id="unlinkProjects">移除关联</button>':''}
   <button class="btn" type="submit">${edge?.manual?'保存':'建立关联'}</button></div>
 </form>`,'relation-sheet');
 const form=$('#relationForm'),left=$('#sourceProject'),right=$('#linkedProject'),error=$('.relation-error');
 function current(){
   return {from:left.value,to:right.value,kind:form.elements.namedItem('kind').value};
 }
 function validate(){
   const {from,to,kind}=current();
   const a=findOrder(from),b=findOrder(to);
   const matching=a&&b&&a!==b;
   const showKind=kind!=='related'||!matching?kind:
     a.name===b.name&&a.goods===b.goods?'repeat':a.from===b.from?'shipment':'related';
   for(const [id,o] of [['sourceProject',a],['linkedProject',b]]){
     const facts=form.querySelector('#'+id+'Facts');
     const content=matching?relationFacts(o,showKind):'';
     facts.hidden=!content;facts.innerHTML=content;
   }
   const others=readRelations().filter(e=>!(edge?.manual&&samePair(e,edge.from,edge.to)));
   const invalid=failsRelation(others,from,to,kind)||(others.some(e=>samePair(e,from,to))?'这两个项目已有关联':'');
   error.textContent=invalid;error.hidden=!invalid;
   form.querySelector('[type=submit]').disabled=!!invalid;
   return invalid?null:others;
 }
 function commit(links,id){
   safeStore.put('project-links',links);dialog.close();
   if(activeMapId()!=='all'&&activeMapId()!==id)navigateTo('#canvas/'+id);
   else if(activeMapId()==='all')mapView.refreshLinks(id==='all'?mapView.selection():id);
   else renderCanvas(true);
 }
 $('#swapProjects').onclick=()=>{
  const a=left.value;left.value=right.value;right.value=a;validate();
 };
 form.onchange=validate;
 form.onsubmit=e=>{
   e.preventDefault();
   const other=validate();if(!other)return;
   const entry=current(),hereId=activeMapId();
   const candidate=hereId==='all'?mapView.selection():hereId;
   commit([...other,entry],[entry.from,entry.to].includes(candidate)?candidate:entry.from);
 };
 $('#unlinkProjects')?.addEventListener('click',()=>{
  const before=readRelations();
  const after=before.filter(e=>!samePair(e,edge.from,edge.to));
  commit(after,activeMapId());
  const n=$('.notice');clearTimeout(noticeId);
  n.innerHTML='<span>已移除关联</span><button type="button">撤回</button>';n.hidden=false;
  n.querySelector('button').onclick=()=>{
    hideNotice();
    const current=readRelations();
    if(!current.some(e=>samePair(e,edge.from,edge.to))&&!failsRelation(current,edge.from,edge.to,edge.kind)){
      safeStore.put('project-links',[...current,{from:edge.from,to:edge.to,kind:edge.kind}]);
      if(mapView?.scope==='all')mapView.refreshLinks();else if(here==='canvas')renderCanvas(true);
    }
  };
  noticeId=setTimeout(hideNotice,7000);
 });
 validate();
}


// Logical coordinates are measured from node centres. Screen transforms never change business data.
function projectNode(o,x,y,mainProject=false,vertical=false){
 const href=mainProject?recordLink(o)+(isQuote(o)?'/compare':''):'#canvas/'+o.id;
 const label=(mainProject?'打开':'展开')+projectLabel(o)+'，'+stage(o);
 const body=mainProject?
 `<div class="node-photo ${nightScene(o)}" aria-hidden="true"></div>
   <div class="project-body"><div class="project-code"><bdi>${recordId(o)}</bdi>${stageHTML(o)}</div>
   <strong>${o.name}</strong><div class="project-line"><span>${o.goods} · ${o.qty.toLocaleString('en-US')} 件</span></div>
   <div class="project-price">USD ${amount(o.price)}</div></div>`:
 `<div class="project-code"><bdi>${recordId(o)}</bdi>${stageHTML(o)}</div>
   <strong>${o.name}</strong><div class="project-line">${icon(o.mode)}<span>${o.goods} · ${o.qty.toLocaleString('en-US')} 件</span></div>`;
 return {key:'p'+o.id,id:o.id,x,y,w:mainProject?264:vertical?264:224,h:mainProject?vertical?195:240:vertical?95:126,
   kind:mainProject?'centre':'peer',label,href,body};
}
function commercialDocs(o){
 const base=recordLink(o);
 const blocks=[
  {slug:'inquiry',icon:'doc',name:'来源询盘',line:number(o,0)},
  {slug:'v1',icon:'quote',name:'报价 V1',line:'USD '+money(quoteBase(o))},
  {slug:'v2',icon:'quote',name:'报价 V2',line:'USD '+money(o.price)}
 ];
 if(!isQuote(o))blocks.push({slug:'order',icon:'bill',name:'销售订单',line:recordId(o)});
 return blocks.map(b=>({...b,href:base+'/'+b.slug}));
}
function sceneFor(scope,vertical){
 const nodes=[],edges=[];
 if(scope==='all'){
   // Start with the closest relationships side by side or stacked on a phone.
   const grid=vertical
     ?['1261','1262','1267','1268','1266','1265','1264','1263','1260']
     :['1262','1268','1266','1261','1267','1265','1264','1263','1260'];
   grid.map(findOrder).forEach((o,i)=>{
     const node=vertical
       ?projectNode(o,i%2?96:-96,(Math.floor(i/2)-2)*188,false,true)
       :projectNode(o,((i%3)-1)*346,(Math.floor(i/3)-1)*206);
     node.overview=true;
     if(vertical)Object.assign(node,{w:168,h:105});
     nodes.push(node);
   });
   edges.push(...mapEdges());
 }else{
   const o=findOrder(scope),peers=projectLinks(scope),documents=commercialDocs(o);
   nodes.push(projectNode(o,0,0,true,vertical));
   peers.forEach((rel,i)=>{
     const peer=otherProject(rel,scope);
     const x=vertical?0:-363,y=vertical?-204-i*165:(i-(peers.length-1)*.5)*178;
     nodes.push(projectNode(peer,x,y,false,vertical));
     edges.push({a:'p'+rel.from,b:'p'+rel.to,rel});
   });
   documents.forEach((file,i)=>{
     const key='d'+file.slug;
     nodes.push({key,x:vertical?0:316,y:vertical?166+i*90:(i-(documents.length-1)*.5)*117,
       w:vertical?264:196,h:vertical?66:79,kind:'paper-node',href:file.href,label:o.name+'，'+file.name+'，'+file.line,
       body:`<span class="document-symbol">${icon(file.icon)}</span><span><strong>${file.name}</strong><bdi>${file.line}</bdi></span>`});
     edges.push({a:vertical&&i?'d'+documents[i-1].slug:'p'+scope,b:key});
   });
 }
 const key=scope+(vertical?'-portrait':'-wide');
 const saved=safeStore.get('project-positions-'+key,{});
 for(const node of nodes){
   const pos=saved?.[node.key];
   if(Array.isArray(pos)&&pos.length===2&&pos.every(n=>Number.isFinite(n)&&Math.abs(n)<=4000)){
     [node.x,node.y]=pos;
   }
 }
 return {nodes,edges,key,vertical};
}
function boundsOf(nodes){
 const left=Math.min(...nodes.map(n=>n.x-n.w/2)),right=Math.max(...nodes.map(n=>n.x+n.w/2));
 const top=Math.min(...nodes.map(n=>n.y-n.h/2)),bottom=Math.max(...nodes.map(n=>n.y+n.h/2));
 return {left,top,right,bottom,w:right-left,h:bottom-top};
}
function nodeMarkup(n){
 if(n.tradeDoc)return tradeCard(n);
 if(n.overview)return overviewCard(n);
 return `<a href="${n.href}" data-node="${n.key}" class="map-node ${n.kind}" draggable="false"
  style="width:${n.w}px;height:${n.h}px" aria-label="${n.label}" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight">${n.body}</a>`;
}
function nodePosition(n){
 if(n.port)n.port.style.transform=`translate(${n.x+n.w/2}px,${n.y}px) translate(-50%,-50%)`;
 n.el.style.transform=`translate(${n.x-n.w/2}px,${n.y-n.h/2}px)`;
}
function edgeMarkup(edge,i){
 const e=edge.rel,dependency=e&&isDirected(e);
 const source=e&&findOrder(e.from),target=e&&findOrder(e.to);
 const label=e?source.name+' '+source.id+' '+edgeName(e)+' '+target.name+' '+target.id:'';
 const tag=e?`<button type="button" class="edge-name ${e.manual?'manual':''}" data-edge="${i}" data-from="${e.from}" data-to="${e.to}" data-kind="${e.kind}"
  aria-label="${label}，${e.manual?'编辑关联':'设置关联'}" aria-haspopup="dialog" title="${label}">${edgeName(e)}${e.manual?icon('more'):''}</button>`:'';
 const path=`<g data-path="${i}" class="edge-line ${e?(e.manual?'manual':'inferred'):'document'}"><path ${dependency?'marker-end="url(#flowHead)"':''}/><circle r="3"/><circle r="${dependency?0:3}"/></g>`;
 return {tag,path};
}
// Round the bends in a path whose straight runs stay in the gutters.
function curvedRoute(points){
 let path=`M${points[0]}`;
 const inset=(a,b)=>{
   const t=Math.min(.45,14/Math.max(1,Math.hypot(b[0]-a[0],b[1]-a[1])));
   return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 };
 for(let i=1;i<points.length-1;i++){
   const current=points[i];
   path+=` L${inset(current,points[i-1])} Q${current} ${inset(current,points[i+1])}`;
 }
 return path+' L'+points.at(-1);
}
// A project's direct neighbours get short paths. Longer paths use the gaps between rows.
function connection(a,b,vertical,all,index){
 const dx=b.x-a.x,dy=b.y-a.y;
 const sx=Math.sign(dx)||1,sy=Math.sign(dy)||1;
 const gapX=Math.abs(dx)-(a.w+b.w)/2,gapY=Math.abs(dy)-(a.h+b.h)/2;
 const xAxis=gapX>22&&!vertical||gapX>gapY&&gapY<32;
 let start,end,d,mid;
 const slots=[];
 function run(p,q){
   const span=Math.hypot(q[0]-p[0],q[1]-p[1]);
   const segments=Math.max(1,Math.ceil(span/21));
   for(let i=0;i<=segments;i++)slots.push([p[0]+(q[0]-p[0])*i/segments,p[1]+(q[1]-p[1])*i/segments]);
 }
 function route(points){
   for(let i=1;i<points.length-2;i++)run(points[i],points[i+1]);
   return curvedRoute(points);
 }
 if(vertical&&!all&&Math.abs(dx)<80&&gapY>120){
   const peer=a.kind==='peer'?a:b,centre=a===peer?b:a;
   const side=index%2?-1:1,x=centre.x+side*(centre.w/2+21),dir=Math.sign(centre.y-peer.y)||1;
   const y=peer.y+dir*(peer.h/2+32),port=centre.y+dir*((index-3)*12);
   const points=[[peer.x,peer.y+dir*peer.h/2],[peer.x,y],[x,y],[x,port],[centre.x+side*centre.w/2,port]];
   if(a!==peer)points.reverse();
   start=points[0];end=points.at(-1);mid=[peer.x+side*68,y];d=route(points);
 }else if(all&&vertical&&Math.abs(dx)>130&&Math.abs(dy)<80){
   // On a phone, same-row wires use the upper half of the gap and diagonals the lower half.
   const side=a.y>245?-1:1;
   const y=a.y+side*(a.h/2+21);
   start=[a.x+sx*35,a.y+side*a.h/2];end=[b.x-sx*35,b.y+side*b.h/2];mid=[(a.x+b.x)/2,y];
   d=route([start,[start[0],y],[end[0],y],end]);
 }else if(all&&((vertical&&Math.abs(dy)>230)||(!vertical&&Math.abs(dy)>310&&Math.abs(dx)>65))){
   const offset=vertical?21:38;
   const turn=vertical?0:a.x+sx*(a.w/2+58);
   start=[a.x,a.y+sy*a.h/2];end=[b.x,b.y-sy*b.h/2];
   const y1=start[1]+sy*offset,y2=end[1]-sy*offset;
   mid=[(start[0]+turn)/2,y1];
   d=route([start,[a.x,y1],[turn,y1],[turn,y2],[b.x,y2],end]);
 }else if(all&&Math.abs(dx)>110&&gapY>45){
   start=[a.x,a.y+sy*a.h/2];end=[b.x,b.y-sy*b.h/2];mid=[(a.x+b.x)/2,(start[1]+end[1])/2];
   if(vertical)mid[1]+=Math.min(20.5,(gapY-42)/2);
   d=route([start,[a.x,mid[1]],[b.x,mid[1]],end]);
 }else if(all&&Math.abs(dx)>520&&Math.abs(dy)<90){
   const above=a.y>0?-1:1;
   const h=a.y+above*(a.h/2+38+index%3*5);
   start=[a.x+sx*a.w/2,a.y];end=[b.x-sx*b.w/2,b.y];mid=[(a.x+b.x)/2,h];
   run([start[0]+sx*83,h],[end[0]-sx*83,h]);
   d=`M${start} C${start[0]+sx*63} ${a.y},${start[0]+sx*18} ${h},${start[0]+sx*83} ${h} H${end[0]-sx*83} C${end[0]-sx*18} ${h},${end[0]-sx*63} ${b.y},${end}`;
 }else if(all&&Math.abs(dy)>323&&Math.abs(dx)<60){
   const x=a.x+(a.x>0?-1:1)*(a.w/2+51);
   start=[a.x,a.y+sy*a.h/2];end=[b.x,b.y-sy*b.h/2];mid=[x,(a.y+b.y)/2];
   run([x,start[1]+sy*75],[x,end[1]-sy*75]);
   d=`M${start} C${a.x} ${start[1]+sy*50},${x} ${start[1]+sy*12},${x} ${start[1]+sy*75} V${end[1]-sy*75} C${x} ${end[1]-sy*12},${b.x} ${end[1]-sy*50},${end}`;
 }else if(xAxis){
   start=[a.x+sx*a.w/2,a.y];end=[b.x-sx*b.w/2,b.y];mid=[(start[0]+end[0])/2,(a.y+b.y)/2];
   d=`M${start} C${mid[0]} ${a.y},${mid[0]} ${b.y},${end}`;
 }else{
   start=[a.x,a.y+sy*a.h/2];end=[b.x,b.y-sy*b.h/2];mid=[(a.x+b.x)/2,(start[1]+end[1])/2];
   d=`M${start} C${a.x} ${mid[1]},${b.x} ${mid[1]},${end}`;
 }
 return {d,start,end,mid,slots};
}
// Place the least flexible label first. Other labels slide along their own wire.
function wireLayout(scene){
 const nodes=scene.byKey||new Map(scene.nodes.map(n=>[n.key,n]));
 const paths=scene.edges.map((edge,i)=>connection(nodes.get(edge.a),nodes.get(edge.b),scene.vertical,scene.key.startsWith('all-'),i));
 const tags=paths.filter((path,i)=>scene.edges[i].rel).sort((a,b)=>a.slots.length-b.slots.length);
 const occupied=scene.nodes.slice();
 const free=([x,y])=>occupied.every(rect=>Math.abs(rect.x-x)>=(rect.w+88)/2||Math.abs(rect.y-y)>=(rect.h+40)/2);
 for(const path of tags){
   const [x0,y0]=path.mid;
   const distance=point=>(point[0]-x0)**2+(point[1]-y0)**2;
   if(!free(path.mid))path.mid=path.slots.sort((a,b)=>distance(a)-distance(b)).find(free)||path.mid;
   occupied.push({x:path.mid[0],y:path.mid[1],w:88,h:40});
 }
 return paths;
}
function drawWires(scene){
 const paths=scene.trade?tradePaths(scene):wireLayout(scene);
 scene.edges.forEach((edge,index)=>{
   const {d,start,end,mid}=paths[index];
   edge.path.setAttribute('d',d);
   [start,end].forEach(([x,y],i)=>{
     edge.dots[i].setAttribute('cx',x);edge.dots[i].setAttribute('cy',y);
   });
   if(edge.tag)edge.tag.style.transform=`translate(${mid[0]}px,${mid[1]}px) translate(-50%,-50%)`;
 });
}

function renderCanvas(reset=false){
 closeCanvas();
 const trade=tradeRoute(),scope=trade?'trade':activeMapId(),all=scope==='all',interactive=!!trade||all;
 if(!all)focusProject=trade?.id||scope;
 lastCanvasLink=trade?tradeURL(trade.id):'#canvas/'+scope;
 const switchTo=all?'#canvas/'+focusProject:overviewPath(scope);
 const heading=trade?tradeHeading(trade):`<h1 id="canvasTitle" tabindex="-1">${all?'项目总览':'项目画布'}</h1>
    <div class="map-actions">
     <a href="${switchTo}" id="mapScope" aria-label="${all?'项目单据':'全部项目'}">${icon(all?'target':'four')}<span>${all?'项目单据':'全部项目'}</span></a>
     <a href="${tradeURL(focusProject)}" id="tradeScope" aria-label="业务关系图">${icon('network')}<span>业务关系图</span></a>
     <button id="addRelation" class="btn" aria-haspopup="dialog">${icon('plus')}关联项目</button>
    </div>`;
 main.innerHTML=`<section id="projectMap" data-scope="${scope}" aria-labelledby="canvasTitle">
   <div class="map-heading${trade?' project-heading':''}">${heading}</div>
   <div class="map-surface">
     <div class="map-stage" id="canvasViewport" tabindex="0" role="region" aria-label="${trade?trade.name+' 业务关系图':'项目关系画布'}">
       <div class="map-world"></div>
       <span class="visually-hidden" role="status" id="mapStatus"></span>
     </div>
     <div class="map-controls" role="group" aria-label="调整画布">
       ${trade?`<a id="allProjects" href="${overviewPath(trade.id)}" aria-label="项目总览" title="项目总览">${icon('four')}<span>项目总览</span></a><i></i>`:''}
       <button data-map="minus" aria-label="缩小" title="缩小">${icon('minus')}</button>
       <button data-map="actual" aria-label="原始比例" title="原始比例">100%</button>
       <button data-map="plus" aria-label="放大" title="放大">${icon('plus')}</button>
       <i></i><button data-map="fit" aria-label="适应窗口" title="适应窗口">${icon('fit')}</button>
       <i></i><button data-map="arrange" title="自动排布">${icon('arrange')}<span>自动排布</span></button>
     </div>
   </div>
 </section>`;
 const root=$('#projectMap'),stageEl=$('#canvasViewport'),world=$('.map-world');
 const pct=$('[data-map=actual]'),plus=$('[data-map=plus]'),minus=$('[data-map=minus]');
 const lifetime=new AbortController(),watch=(el,event,handler,opts={})=>
   el.addEventListener(event,handler,{...opts,signal:lifetime.signal});
 const pointers=new Map();
 let chosen=trade?tradeSelection():selectedMapProject();
 let scene,camera,drag,pinch,ignoreClick=false,blockTimer,observer,width=0,height=0;
 const wire=makeConnectionTool({
   view:()=>({scene,camera,width,height}),root,stage:stageEl,world,localPos,refresh:refreshLinks,
   panBy(dx,dy){
     const {x,y}=camera;
     camera.x+=dx;camera.y+=dy;keepOnStage();
     if(x===camera.x&&y===camera.y)return false;
     camera.touched=true;paint();return true;
   }
 });
 function choose(id,write=true){
   if(!interactive)return;
   if(trade){
     chosen=id&&scene.byKey.has('p'+id)?id:null;
     lastCanvasLink=tradeURL(trade.id,chosen);
     projectState.documentByProject.set(trade.id,chosen);
     root.querySelector('[data-project-view=graph]').href=lastCanvasLink;
   }else{
     chosen=findOrder(id)?id:null;
     if(chosen)focusProject=chosen;
     lastCanvasLink=overviewPath(chosen);
     const details=$('#mapScope');
     details.href='#canvas/'+focusProject;
     details.hidden=!chosen;
     details.setAttribute('aria-label',chosen?'查看 '+projectLabel(findOrder(chosen))+' 的项目单据':'项目单据');
     $('#tradeScope').href=tradeURL(focusProject);
     $('#tradeScope').setAttribute('aria-label','查看 '+projectLabel(findOrder(focusProject))+' 的业务关系图');
   }
   $('#primary [data-page=projects]').href=lastCanvasLink;
   if(write&&entryHash()!==lastCanvasLink){
     replaceLocation(lastCanvasLink);
     // Some file viewers permit a fragment change, but deny history.replaceState.
     if(entryHash()!==lastCanvasLink&&['file:','blob:'].includes(location.protocol))location.replace(lastCanvasLink);
   }
   emphasizeProject(root,scene,chosen);
 }
 function refreshLinks(id=chosen){
   if(!interactive)return;
   wire.cancel();
   if(trade){
     const graph=tradeGraphData(trade.id);
     if(graph.documents.length!==scene.nodes.length||graph.documents.some(d=>!scene.byKey.has('p'+d.id))){
       renderCanvas(true);return;
     }
     scene.graph=graph;
     scene.edges=tradeEdges(graph);
   }else scene.edges=mapEdges();
   mountWires(scene,world);
   choose(id);
 }
 function suppressClick(){
   ignoreClick=true;clearTimeout(blockTimer);
   blockTimer=setTimeout(()=>{ignoreClick=false},430);
 }
 function paint(){
   const {zoom,x,y}=camera;
   world.style.transform=`translate(${x}px,${y}px) scale(${zoom})`;
   const interval=bounded(24*zoom,12,48);
   stageEl.style.backgroundSize=interval+'px '+interval+'px';
   stageEl.style.backgroundPosition=(x%interval)+'px '+(y%interval)+'px';
   pct.textContent=Math.round(zoom*100)+'%';
   plus.disabled=zoom>=2;minus.disabled=zoom<=.22;
   root.dataset.zoom=String(Math.round(zoom*100));
   cameras.set(scene.key,{...camera,width,height});
 }
 function keepOnStage(){
   const box=boundsOf(scene.nodes),z=camera.zoom;
   camera.x=bounded(camera.x,52-box.right*z,width-52-box.left*z);
   camera.y=bounded(camera.y,48-box.bottom*z,height-96-box.top*z);
 }
 // A shared link can point to a row below the fold on a phone. Reveal it without
 // changing zoom or displacing a project that is already comfortably in view.
 function revealLinkedProject(){
   if(!interactive||!chosen)return;
   const n=scene.byKey.get('p'+chosen),z=camera.zoom;
   if(!n)return;
   const adjust=(center,size,min,max)=>size>max-min?(min+max)/2-center:
     bounded(center,min+size/2,max-size/2)-center;
   camera.x+=adjust(n.x*z+camera.x,n.w*z,18,width-18);
   camera.y+=adjust(n.y*z+camera.y,n.h*z,15,height-79);
 }
 function fit(initial=false){
   const box=boundsOf(scene.nodes);
   const available=Math.min((width-(width>690?54:36))/box.w,(height-98)/box.h);
   const readable=trade?(scene.vertical?Math.min(1,(width-34)/354):.77):
     scene.vertical&&all?Math.min(1,(width-36)/360):.88;
   const z=bounded(initial&&(trade||scene.vertical)?Math.max(readable,available):available,.22,1);
   camera={zoom:z,x:width/2-(box.left+box.right)*z/2,y:(height-56)/2-(box.top+box.bottom)*z/2};
   if(initial&&scene.vertical&&z*box.h>height-80){
     camera.y=20-box.top*z;
     if(!interactive&&scene.nodes.filter(n=>n.kind==='peer').length>1)camera.y=height*.40;
   }
   if(initial)revealLinkedProject();
   paint();
 }
 function zoomAt(value,x=width/2,y=(height-52)/2){
   const z=bounded(value,.22,2),ratio=z/camera.zoom;
   camera={zoom:z,x:x-(x-camera.x)*ratio,y:y-(y-camera.y)*ratio};
   keepOnStage();paint();
 }
 function populate(vertical,clear=false){
   wire.cancel();
   scene=trade?tradeScene(trade,vertical):sceneFor(scope,vertical);
   if(clear){
     safeStore.put('project-positions-'+scene.key,{});
     cameras.delete(scene.key);
     scene=trade?tradeScene(trade,vertical):sceneFor(scope,vertical);
   }
   root.dataset.orientation=vertical?'vertical':'horizontal';
   world.innerHTML=`<svg class="map-wires" width="1" height="1" aria-hidden="true"></svg>
    ${scene.nodes.map(n=>nodeMarkup(n)+portMarkup(n)).join('')}<div class="wire-labels"></div>`;
   scene.byKey=new Map(scene.nodes.map(n=>[n.key,n]));
   scene.nodes.forEach(n=>{
     n.el=world.querySelector('[data-node="'+n.key+'"]');
     if(n.overview||n.tradeDoc)n.port=world.querySelector('[data-port="'+n.id+'"]');
     nodePosition(n);
   });
   mountWires(scene,world);
   if(interactive)choose(chosen,false);
   const saved=cameras.get(scene.key);
   if(!reset&&saved&&saved.width===width&&saved.height===height){camera={...saved};revealLinkedProject();paint()}
   else fit(true);
   reset=false;
 }
 function measure(){
   const w=stageEl.clientWidth||Math.max(280,innerWidth-(useDrawer()?0:visibleRailWidth()));
   const h=stageEl.clientHeight||Math.max(340,innerHeight-(useDrawer()?135:80));
   if(w===width&&h===height)return;
   if(wire.active())wire.cancel();
   if(drag||pinch){finishDrag(true);pinch=null;pointers.clear()}
   const dx=(w-width)/2,dy=(h-height)/2;
   width=w;height=h;
   const vertical=width<(trade?735:680);
   if(!scene||vertical!==scene.vertical)populate(vertical);
   else if(!camera?.touched)fit(true);
   else{camera.x+=dx;camera.y+=dy;keepOnStage();paint()}
 }
 function saveNode(node){
   const key='project-positions-'+scene.key,previous=safeStore.get(key,{});
   const saved=previous&&typeof previous==='object'&&!Array.isArray(previous)?previous:{};
   safeStore.put(key,{...saved,[node.key]:[node.x,node.y]});
 }
 function moveNode(node,x,y){
   node.x=bounded(Math.round(x),-4000,4000);node.y=bounded(Math.round(y),-4000,4000);
   nodePosition(node);drawWires(scene);
 }
 function localPos(evt){
   const rect=stageEl.getBoundingClientRect();
   return {x:evt.clientX-rect.left,y:evt.clientY-rect.top};
 }
 function afterDrag(){
   stageEl.classList.remove('moving');
   if(drag?.node)drag.node.el.classList.remove('held');
   if(drag?.moved||pinch)suppressClick();
 }
 function finishDrag(cancel){
   if(drag?.moved){
     if(cancel){
       if(drag.node)moveNode(drag.node,drag.x0,drag.y0);
       camera={...drag.initial};paint();
     }else if(drag.node)saveNode(drag.node);
   }
   afterDrag();drag=null;
 }
 function handleControl(action){
   wire.cancel();
   switch(action){
    case 'plus':zoomAt(camera.zoom*1.2);break;
    case 'minus':zoomAt(camera.zoom/1.2);break;
    case 'actual':zoomAt(1);break;
    case 'fit':fit();return;
    case 'arrange':populate(scene.vertical,true);return;
    default:return;
   }
   camera.touched=true;paint();
 }
 function frameNode(node){
   const x=node.x*camera.zoom+camera.x,y=node.y*camera.zoom+camera.y;
   const hw=node.w/2*camera.zoom,hh=node.h/2*camera.zoom;
   if(x-hw<6||x+hw>width-6)camera.x=width/2-node.x*camera.zoom;
   if(y-hh<6||y+hh>height-68)camera.y=(height-62)/2-node.y*camera.zoom;
   paint();
 }
 measure();
 mapView={destroy(){
   observer?.disconnect();lifetime.abort();wire.cancel();
   if(drag)finishDrag(true);
   clearTimeout(blockTimer);
 },measure,refit:fit,scope,tradeId:trade?.id,refreshLinks,selection:()=>chosen,cancelWire:wire.cancel,
   pick(id){choose(id);const n=scene.byKey.get('p'+id);if(n)frameNode(n)}};
 watch(window,'blur',()=>{
   wire.cancel();finishDrag(true);pinch=null;pointers.clear();
 });
 if(typeof ResizeObserver==='function'){observer=new ResizeObserver(measure);observer.observe(stageEl)}
 watch(window,'resize',measure);
 watch(root,'click',e=>{
   const ctrl=e.target.closest('[data-map]');
   if(ctrl)handleControl(ctrl.dataset.map);
   if(e.target.closest('#addRelation')){wire.cancel();relationEditor()}
   const edge=e.target.closest('[data-edge]');
   if(trade){
     if(e.target.closest('button,a')&&!stageEl.contains(e.target))wire.cancel();
     tradeAction(e,trade,scene,chosen);
   }else if(edge)relationEditor(scene.edges[Number(edge.dataset.edge)].rel);
 });
 watch(stageEl,'click',e=>{
   if(ignoreClick&&e.detail!==0){e.preventDefault();e.stopPropagation();ignoreClick=false;return}
   if(!interactive||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
   if(wire.activate(e.target)){e.preventDefault();e.stopPropagation();return}
   if(e.target.closest('a,[data-edge],[data-wire],.node-open'))return;
   const card=e.target.closest('[data-node]');
   if(card){
     const id=card.dataset.node.slice(1);
     choose(id===chosen?null:id);
   }else if(chosen)choose(null);
 },{capture:true});
 watch(stageEl,'dblclick',e=>{if(!e.target.closest('a,button,[data-node]'))fit()});
 // Hover and keyboard focus reveal the same path without changing the current project.
 function trace(target){
   const node=target?.closest?.('[data-node]')?.dataset.node;
   const label=target?.closest?.('[data-edge]')?.dataset.edge??target?.closest?.('[data-wire]')?.dataset.wire;
   scene.edges.forEach((edge,i)=>{
     const traced=label===String(i)||(!all&&node!==undefined&&(edge.a===node||edge.b===node));
     edge.group.classList.toggle('traced',traced);
     edge.tag?.classList.toggle('traced',traced);
   });
 }
 watch(stageEl,'pointerover',e=>{if(e.pointerType==='mouse'&&!pointers.size)trace(e.target)});
 watch(stageEl,'pointerleave',()=>trace(document.activeElement));
 watch(stageEl,'focusout',e=>trace(e.relatedTarget));
 watch(stageEl,'focusin',e=>{
   trace(e.target);
   const key=e.target.closest('[data-node]')?.dataset.node||(e.target.dataset.port?'p'+e.target.dataset.port:null);
   if(key&&!pointers.size&&!drag&&e.target.matches(':focus-visible'))frameNode(scene.byKey.get(key));
 });
 watch(stageEl,'dragstart',e=>e.preventDefault());
 watch(stageEl,'pointerdown',e=>{
   if(e.button!==0||pointers.size>=2)return;
   ignoreClick=false;
   if(interactive&&!pointers.size&&wire.down(e))return;
   if(e.target.closest('[data-edge],[data-wire],[data-port],.node-open'))return;
   const pos=localPos(e);
   pointers.set(e.pointerId,pos);
   if(pointers.size===2){
     finishDrag(false);
     const [a,b]=Array.from(pointers.values());
     pinch={distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),zoom:camera.zoom,x:(a.x+b.x)/2,y:(a.y+b.y)/2,initial:{...camera}};
     stageEl.setPointerCapture?.(e.pointerId);return;
   }
   const node=scene.byKey.get(e.target.closest('[data-node]')?.dataset.node);
   drag={id:e.pointerId,node,pos,x0:node?.x,y0:node?.y,initial:{...camera},moved:false};
   // Capture on the anchor so a tap follows the link and a drag can end outside the node.
   (node?.el||stageEl).setPointerCapture?.(e.pointerId);
 });
 watch(stageEl,'pointermove',e=>{
   if(wire.move(e))return;
   if(!pointers.has(e.pointerId))return;
   const point=localPos(e);
   pointers.set(e.pointerId,point);
   if(pinch&&pointers.size===2){
     const [a,b]=Array.from(pointers.values());
     const z=bounded(pinch.zoom*Math.hypot(a.x-b.x,a.y-b.y)/pinch.distance,.22,2);
     camera={zoom:z,x:(a.x+b.x)/2-(pinch.x-pinch.initial.x)*z/pinch.zoom,
        y:(a.y+b.y)/2-(pinch.y-pinch.initial.y)*z/pinch.zoom,touched:true};
     keepOnStage();paint();return;
   }
   if(!drag||drag.id!==e.pointerId)return;
   const dx=point.x-drag.pos.x,dy=point.y-drag.pos.y;
   if(!drag.moved&&Math.hypot(dx,dy)<5)return;
   drag.moved=true;stageEl.classList.add('moving');
   if(drag.node){
     drag.node.el.classList.add('held');
     moveNode(drag.node,drag.x0+dx/camera.zoom,drag.y0+dy/camera.zoom);
   }else{
     camera.x=drag.initial.x+dx;camera.y=drag.initial.y+dy;camera.touched=true;keepOnStage();paint();
   }
 });
 const endPointer=e=>{
   if(wire.end(e)){suppressClick();return}
   if(!pointers.has(e.pointerId))return;
   pointers.delete(e.pointerId);
   if(pinch){afterDrag();pinch=null;pointers.clear();return}
   if(drag?.id===e.pointerId)finishDrag(e.type!=='pointerup');
 };
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])watch(stageEl,ev,endPointer);
 watch(stageEl,'wheel',e=>{
   if(e.metaKey||e.ctrlKey)return;
   e.preventDefault();
   if(wire.active())return;
   const p=localPos(e);
   if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)){
    camera.x-=e.deltaX||(e.shiftKey?e.deltaY:0);if(!e.shiftKey)camera.y-=e.deltaY;keepOnStage();
   }else zoomAt(camera.zoom*Math.exp(bounded(-e.deltaY*.0017,-.27,.27)),p.x,p.y);
   camera.touched=true;paint();
 },{passive:false});
 watch(window,'keydown',e=>{
   if(dialog.open||navPanel.open||e.isComposing||e.metaKey||e.ctrlKey)return;
   if(e.key==='Escape'&&wire.active()){e.preventDefault();wire.cancel();suppressClick();return}
   if(e.key==='Escape'&&(drag||pinch)){
    e.preventDefault();finishDrag(true);pinch=null;pointers.clear();return;
   }
   if(interactive&&e.key==='Escape'&&chosen&&!railDrag){
     if(!e.defaultPrevented){e.preventDefault();choose(null)}
     return;
   }
   if(!stageEl.contains(e.target))return;
   if(wire.active()&&e.altKey)return;
   if(['+','=','-','0'].includes(e.key)){
     e.preventDefault();handleControl(e.key==='0'?'fit':e.key==='-'?'minus':'plus');return;
   }
   const delta={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
   if(!delta)return;
   e.preventDefault();
   const node=scene.byKey.get(e.target.closest('[data-node]')?.dataset.node);
   if(e.altKey&&node){
     const jump=e.shiftKey?32:8;
     moveNode(node,node.x+delta[0]*jump,node.y+delta[1]*jump);saveNode(node);frameNode(node);
   }else{
     camera.x-=delta[0]*45;camera.y-=delta[1]*45;camera.touched=true;keepOnStage();paint();
   }
 });
}
window.addEventListener('storage',e=>{
 if(here==='canvas'&&!mapView?.tradeId&&e.key===storagePrefix+'project-links'&&!dialog.open){
   if(mapView?.scope==='all')mapView.refreshLinks();else renderCanvas(true);
 }
});
