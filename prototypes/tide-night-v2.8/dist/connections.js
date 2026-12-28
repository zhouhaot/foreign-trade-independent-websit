'use strict';
// The card, the document link and the connection point are separate controls.
const openProjectIcon='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M5 4h7v7"/></svg>';
function overviewCard(node){
 const o=findOrder(node.id);
 const label=projectLabel(o)+'，'+stage(o)+'，'+o.goods+'，'+o.from+'至'+o.to;
 return `<article data-node="${node.key}" class="map-node peer project-node"
   aria-label="${projectLabel(o)}" style="width:${node.w}px;height:${node.h}px">
   <button type="button" class="node-pick" data-pick="${o.id}" aria-pressed="false" aria-label="选中项目，${label}"
     aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight">
    <span class="project-code">${stageHTML(o)}</span>
    <strong>${o.name}</strong>
    <span class="project-line">${icon(o.mode)}<span>${o.goods} · ${o.qty.toLocaleString('en-US')} 件</span></span>
   </button>
   <a class="node-open" href="${node.href}" draggable="false" aria-label="查看${projectLabel(o)}的单据" title="查看项目单据"><bdi>${recordId(o)}</bdi>${openProjectIcon}</a>
 </article>`;
}
const nodeDescription=n=>n.tradeDoc?tradeKinds[n.tradeDoc.kind]+' '+n.id:projectLabel(findOrder(n.id));
function portMarkup(n){
 if(!n.overview&&!n.tradeDoc)return '';
 const label='从'+nodeDescription(n)+'建立关联';
 return `<button type="button" class="node-port" data-port="${n.id}" aria-label="${label}" aria-pressed="false" title="拖动连线"><span>${icon('plus')}</span></button>`;
}
const mapEdges=()=>projectEdges().map(rel=>({a:'p'+rel.from,b:'p'+rel.to,rel}));
function mountWires(scene,world){
 const graphics=scene.edges.map(scene.trade?tradeEdgeMarkup:edgeMarkup);
 world.querySelector('.map-wires').innerHTML=`<defs><marker id="flowHead" viewBox="0 0 10 10" markerWidth="8" markerHeight="8" refX="9" refY="5" orient="auto-start-reverse"><path d="M0 0L10 5 0 10 2 5Z" fill="#ecc486"/></marker></defs>
   ${graphics.map(g=>g.path).join('')}
   <g class="wire-draft" visibility="hidden"><path/><circle r="4"/></g>`;
 world.querySelector('.wire-labels').innerHTML=graphics.map(g=>g.tag).join('');
 scene.edges.forEach((e,i)=>{
   const group=world.querySelector('[data-path="'+i+'"]');
   e.group=group;e.path=group.querySelector('path');
   e.dots=group.querySelectorAll('circle');e.tag=world.querySelector('[data-edge="'+i+'"]');
 });
 drawWires(scene);
}
function neighborsOf(scene,id){
 const neighbors=new Set();
 if(id)for(const edge of scene.edges){
   const e=edge.rel;
   if(e?.from===id)neighbors.add(e.to);
   if(e?.to===id)neighbors.add(e.from);
 }
 return neighbors;
}
function emphasizeProject(root,scene,id){
 const neighbors=neighborsOf(scene,id);
 root.dataset.selection=id||'';
 for(const n of scene.nodes){
   const state=!id?'idle':n.id===id?'selected':neighbors.has(n.id)?'related':'muted';
   n.el.dataset.emphasis=state;
   n.el.querySelector('[data-pick]')?.setAttribute('aria-pressed',String(n.id===id));
   if(n.port)n.port.dataset.emphasis=state;
 }
 for(const edge of scene.edges){
   const e=edge.rel;
   const state=!id?'idle':e?.from===id||e?.to===id?'related':'muted';
   edge.group.dataset.emphasis=state;
   if(edge.tag)edge.tag.dataset.emphasis=state;
 }
 const status=root.querySelector('#mapStatus');
 const describe=key=>scene.trade?nodeDescription(scene.byKey.get('p'+key)):projectLabel(findOrder(key));
 status.textContent=id?'已选中 '+describe(id)+'。直接关联 '+(Array.from(neighbors,describe).join('、')||'无'):(scene.trade?'显示全部单据':'显示全部项目');
}

// Save a drag as a neutral association. Only an explicit edit can add commercial meaning.
function createProjectLink(from,to,refresh){
 if(failsRelation([],from,to,'related'))return;
 const current=readRelations(),duplicate=current.find(e=>samePair(e,from,to));
 if(duplicate){
   refresh(from);
   const tag=$('[data-edge][data-from="'+duplicate.from+'"][data-to="'+duplicate.to+'"]');
   tag?.focus({preventScroll:true});
   toast('这两个项目已有关联');return;
 }
 const entry={from,to,kind:'related'};
 safeStore.put('project-links',[...current,entry]);
 refresh(from);
 const box=$('.notice');
 clearTimeout(noticeId);
 box.innerHTML=`<span>${icon('checkRing')}已关联</span><button type="button" data-link-action="edit">设置关系</button><button type="button" data-link-action="undo">撤回</button>`;
 box.hidden=false;
 box.querySelector('[data-link-action=edit]').onclick=()=>{
   hideNotice();
   const saved=readRelations().find(e=>samePair(e,from,to));
   if(saved)relationEditor({...saved,manual:true});
 };
 box.querySelector('[data-link-action=undo]').onclick=()=>{
   hideNotice();
   const latest=readRelations();
   const keep=latest.filter(e=>e.from!==from||e.to!==to||e.kind!==entry.kind);
   if(keep.length!==latest.length)safeStore.put('project-links',keep);
   if(mapView?.scope==='all')mapView.refreshLinks();
 };
 noticeId=setTimeout(hideNotice,7500);
}

// World coordinates keep the hit area aligned with the cards at any zoom level.
function projectAt(scene,x,y){
 for(let i=scene.nodes.length-1;i>=0;i--){
   const n=scene.nodes[i];
   if(n.id&&Math.abs(n.x-x)<=n.w/2&&Math.abs(n.y-y)<=n.h/2)return n;
 }
 return scene.nodes.find(n=>n.id&&Math.hypot(n.x+n.w/2-x,n.y-y)<14);
}
function makeConnectionTool({view,root,stage,world,localPos,refresh,panBy}){
 let state=null,scrollFrame=0;
 const label=()=>root.querySelector('#mapStatus');
 function clean(){
   if(!state)return;
   const old=state;
   state=null;
   if(scrollFrame)cancelAnimationFrame(scrollFrame);
   scrollFrame=0;
   delete root.dataset.connecting;
   world.querySelector('.wire-draft')?.setAttribute('visibility','hidden');
   for(const el of world.querySelectorAll('[data-link-state]'))delete el.dataset.linkState;
   old.source.port.setAttribute('aria-pressed','false');
   if(old.capture?.hasPointerCapture?.(old.pointer))old.capture.releasePointerCapture(old.pointer);
   label().textContent='';
 }
 function begin(source){
   hideNotice();
   const draft=world.querySelector('.wire-draft');
   state={source,draft,target:null,pointer:null,moved:false,armed:false,position:null};
   root.dataset.connecting=source.id;
   source.el.dataset.linkState=source.port.dataset.linkState='source';
   source.port.setAttribute('aria-pressed','true');
   label().textContent='从 '+nodeDescription(source)+' 建立关联。选择另一张卡片，按 Esc 取消。';
 }
 function nextTarget(target){
   if(target===state.source)target=null;
   if(target===state.target)return;
   if(state.target){
     delete state.target.el.dataset.linkState;
     delete state.target.port.dataset.linkState;
   }
   state.target=target||null;
   if(target){
     target.el.dataset.linkState=target.port.dataset.linkState='target';
     label().textContent='关联至 '+nodeDescription(target);
   }
 }
 function preview(pos){
   const {scene,camera,width,height}=view();
   const {source,draft}=state;
   const x=(pos.x-camera.x)/camera.zoom,y=(pos.y-camera.y)/camera.zoom;
   state.position=pos;
   const inside=pos.x>=0&&pos.y>=0&&pos.x<=width&&pos.y<=height;
   nextTarget(inside?projectAt(scene,x,y):null);
   const sx=source.x+source.w/2,sy=source.y;
   const radius=bounded(Math.abs(x-sx)*.48,32,135);
   let path=`M${sx} ${sy} C${sx+radius} ${sy},${x-radius} ${y},${x} ${y}`;
   let end=[x,y];
   if(state.target){
     const shape=scene.trade?tradePreviewPath(scene,source,state.target):connection(source,state.target,scene.vertical,true,0);
     path=shape.d;end=shape.end;
   }else if(x<sx-20){
     const elbow=sy+(y<sy?-1:1)*(source.h/2+28);
     const turn=Math.min(sx-30,x+42);
     path=`M${sx} ${sy} C${sx+42} ${sy} ${sx+42} ${elbow} ${sx} ${elbow} H${turn} Q${x} ${elbow} ${x} ${y}`;
   }
   draft.setAttribute('visibility','visible');
   draft.querySelector('path').setAttribute('d',path);
   draft.querySelector('circle').setAttribute('cx',end[0]);
   draft.querySelector('circle').setAttribute('cy',end[1]);
 }
 function edgeScroll(){
   scrollFrame=0;
   if(!state?.moved||!state.position||state.pointer===null||state.target)return;
   const {width,height}=view(),{x,y}=state.position;
   const shift=(p,max)=>p<0||p>max?0:p<26?(26-p)*.45:p>max-26?(max-26-p)*.45:0;
   const dx=shift(x,width),dy=shift(y,height);
   if((dx||dy)&&panBy(dx,dy)){
     preview(state.position);
     scrollFrame=requestAnimationFrame(edgeScroll);
   }
 }
 function commit(to){
   const from=state.source.id;
   clean();
   if(!to||from===to)return;
   if(view().scene.trade)createTradeLink(view().scene.trade,from,to,refresh);
   else createProjectLink(from,to,refresh);
 }
 function down(e){
   const handle=e.target.closest('[data-port]');
   if(!handle&&!state)return false;
   if(state&&state.pointer!==null){clean();return true}
   if(!state)begin(view().scene.byKey.get('p'+handle.dataset.port));
   if(e.target.closest('[data-edge]')){clean();return true}
   state.pointer=e.pointerId;state.start=localPos(e);state.moved=false;
   state.capture=handle||stage;
   state.capture.setPointerCapture?.(e.pointerId);
   e.preventDefault();
   return true;
 }
 function move(e){
   if(!state)return false;
   const pos=localPos(e);
   if(state.pointer===null){
     if(state.armed&&e.pointerType!=='touch')preview(pos);
     return true;
   }
   if(e.pointerId!==state.pointer)return true;
   if(!state.moved&&Math.hypot(pos.x-state.start.x,pos.y-state.start.y)<4)return true;
   state.moved=true;
   preview(pos);
   if(!scrollFrame&&!state.target)scrollFrame=requestAnimationFrame(edgeScroll);
   return true;
 }
 function end(e){
   if(!state||state.pointer!==e.pointerId)return false;
   if(e.type!=='pointerup'){clean();return true}
   const pos=localPos(e);
   const moved=state.moved||Math.hypot(pos.x-state.start.x,pos.y-state.start.y)>=4;
   if(!moved&&!state.armed){
     state.pointer=null;state.armed=true;state.capture=null;
     return true;
   }
   preview(pos);
   commit(state.target?.id);
   return true;
 }
 function activate(el){
   const port=el.closest('[data-port]');
   if(state){
     const to=port?.dataset.port||el.closest('[data-node]')?.dataset.node.slice(1);
     commit(to);
     return true;
   }
   if(!port)return false;
   begin(view().scene.byKey.get('p'+port.dataset.port));
   state.armed=true;return true;
 }
 return {down,move,end,activate,cancel:clean,active:()=>!!state};
}
