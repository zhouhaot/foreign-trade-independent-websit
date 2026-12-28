'use strict';
// The commercial column precedes procurement and transport. Only nodes and
// coordinates are persisted by the shared canvas. Edges are rebuilt from records.
const tradeEdges=graph=>graph.relations.map(rel=>({a:'p'+rel.from,b:'p'+rel.to,rel}));
function tradeScene(o,vertical){
 const graph=tradeGraphData(o.id),nodes=[],docs=graph.documents;
 const kind=t=>docs.filter(d=>d.kind===t),sale=tradeDocument(graph,graph.focus);
 const purchases=kind('purchase'),receipts=kind('receipt'),peers=kind('order').filter(d=>d!==sale);
 const batches=kind('shipment').sort((a,b)=>purchases.findIndex(p=>p.id===a.cargo[0].purchase)-purchases.findIndex(p=>p.id===b.cargo[0].purchase));
 const billFor=batch=>docs.find(d=>d.batch===batch.id);
 const key='trade-'+o.id+(vertical?'-portrait':'-wide');
 const saved=safeStore.get('project-positions-'+key,{});
 function add(d,x,y,w,h){
   const node={id:d.id,key:'p'+d.id,x,y,w,h,tradeDoc:d,kind:d.kind,primary:d===sale,compact:vertical};
   const xy=saved?.[node.key];
   if(Array.isArray(xy)&&xy.length===2&&xy.every(v=>Number.isFinite(v)&&Math.abs(v)<=4000)){
     [node.x,node.y]=xy;
   }
   nodes.push(node);
 }
 const middle=(i,count,gap)=>(i-(count-1)/2)*gap;
 if(isQuote(o)){
   docs.forEach((doc,i)=>{
     const hero=doc===sale;
     add(doc,vertical?0:(i-1)*310,vertical?i*193:0,vertical?308:hero?256:218,hero?180:126);
   });
 }else if(vertical){
   const col=i=>(i%2?1:-1)*99;
   const slot=(doc,i,y)=>add(doc,col(i),y+Math.floor(i/2)*151,154,110);
   const top=[kind('quote')[0],...receipts];
   top.forEach((d,i)=>slot(d,i,-157-Math.floor(i/2)*302));
   add(sale,0,0,350,132);
   let row=157;
   [...purchases,...peers].forEach((d,i)=>slot(d,i,row));
   row+=Math.ceil((purchases.length+peers.length)/2)*151;
   for(let i=0;i<batches.length;i+=2){
     const first=batches[i],second=batches[i+1];
     const lane=purchases.findIndex(p=>p.id===first.cargo[0].purchase)%2;
     slot(first,lane,row);
     if(second){
       slot(second,1-lane,row);
       row+=151;
       if(billFor(first))slot(billFor(first),lane,row);
       if(billFor(second))slot(billFor(second),1-lane,row);
       if(!billFor(first)&&!billFor(second))row-=151;
     }else if(billFor(first))slot(billFor(first),1-lane,row);
     row+=151;
   }
 }else{
   const left=-316;
   add(kind('quote')[0],left,-211,228,112);
   add(sale,left,0,254,188);
   receipts.forEach((d,i)=>add(d,left,211+i*166,228,112));
   const centre=[...purchases,...peers];
   const gap=centre.length===2?234:175;
   centre.forEach((d,i)=>add(d,10,middle(i,centre.length,gap),218,136));
   if(batches.length===1){
     const batch=batches[0],bill=billFor(batch);
     const y=bill||purchases.length===2?-117:0;
     add(batch,324,y,218,136);
     if(bill)add(bill,324,117,218,136);
   }else{
     const stack=batches.flatMap(b=>[b,billFor(b)].filter(Boolean));
     stack.forEach((d,i)=>add(d,324,middle(i,stack.length,173),218,122));
   }
 }
 return {trade:o.id,graph,nodes,edges:tradeEdges(graph),vertical,key};
}
function tradeEdgeMarkup({rel:e},i){
 const label=e.from+' → '+e.to+'，'+(e.manual?'手动关联，':'单据自动关联，')+e.label;
 const title=label+(e.qty?' '+tradeUnits(e.qty):e.cents?' '+tradeUSD(e.cents):'');
 const action=e.manual?icon('link'):'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m5 3 5 5-5 5"/></svg>';
 const tag=`<button type="button" class="edge-name trade-arrow ${e.manual?'manual':''}" data-edge="${i}"
   data-from="${e.from}" data-to="${e.to}" data-kind="${e.kind}" aria-label="${title}，${e.manual?'编辑关联':'查看依据'}"
   aria-haspopup="dialog" title="${title}">${action}</button>`;
 const path=`<g data-path="${i}" class="edge-line ${e.manual?'manual':'automatic'}"><path/><circle r="3"/><circle r="3"/><path data-wire="${i}"/></g>`;
 return {tag,path};
}
// Spread branch points along a card's side and reserve the outer gutters for
// references which would otherwise pass behind another card.
function tradePort(a,side,offset=0){
 const [x,y]=side;
 return [a.x+x*a.w/2+(y?offset:0),a.y+y*a.h/2+(x?offset:0)];
}
const tradeInside=([x,y],n,margin=0)=>Math.abs(n.x-x)<n.w/2+margin&&Math.abs(n.y-y)<n.h/2+margin;
function tradeBezier(a,b,vertical,offsetA=0,offsetB=0){
 const direction=vertical?[0,Math.sign(b.y-a.y)||1]:[Math.sign(b.x-a.x)||1,0];
 const start=tradePort(a,direction,offsetA),end=tradePort(b,direction.map(x=>-x),offsetB);
 const mid=start.map((v,k)=>(v+end[k])/2);
 const p=vertical?[start[0],mid[1]]:[mid[0],start[1]],q=vertical?[end[0],mid[1]]:[mid[0],end[1]];
 const d=`M${start} C${p} ${q} ${end}`;
 const angle=Math.atan2((end[1]-start[1])*(vertical?1:2),(end[0]-start[0])*(vertical?2:1));
 function at(t){
   const u=1-t;
   return start.map((v,i)=>v*u**3+3*p[i]*u*u*t+3*q[i]*t*t*u+end[i]*t**3);
 }
 return {d,start,end,mid,angle,at};
}
function tradeDirect(a,b,portrait){
 const gx=Math.abs(b.x-a.x)-(a.w+b.w)/2,gy=Math.abs(b.y-a.y)-(a.h+b.h)/2;
 return portrait?gy>=23||gy>gx:gx<32&&gy>gx;
}
const tradeCrosses=(a,b,n,margin=12)=>{
 const l=n.x-n.w/2-margin,r=n.x+n.w/2+margin,t=n.y-n.h/2-margin,d=n.y+n.h/2+margin;
 return Math.max(a[0],b[0])>l&&Math.min(a[0],b[0])<r&&Math.max(a[1],b[1])>t&&Math.min(a[1],b[1])<d;
};
function routedTradePath(points,obstacles){
 const start=points[0],end=points.at(-1);
 let index=1,longest=-Infinity;
 for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],mid=a.map((v,k)=>(v+b[k])/2);
   const length=Math.hypot(a[0]-b[0],a[1]-b[1])-(obstacles.some(n=>tradeInside(mid,n,18))?5000:0);
   if(length>longest){index=i;longest=length}
 }
 const a=points[index-1],b=points[index];
 return {start,end,points,d:curvedRoute(points),mid:a.map((v,k)=>(v+b[k])/2),angle:Math.atan2(b[1]-a[1],b[0]-a[0])};
}

function tradeDetour(a,b,nodes,fallback,index){
 const others=nodes.filter(n=>n!==a&&n!==b);
 const offset=20+index%4*3;
 let best=null,cost=Infinity;
 const axes=[[1,0],[-1,0],[0,1],[0,-1]];
 const near=(n,dir)=>tradePort(n,dir);
 const extend=(v,dir)=>v.map((x,k)=>x+dir[k]*offset);
 function consider(points){
   const compact=[points[0]];
   let length=0;
   for(let i=1;i<points.length;i++){
     const p=points[i],last=compact.at(-1);
     if(last[0]===p[0]&&last[1]===p[1])continue;
     length+=Math.abs(last[0]-p[0])+Math.abs(last[1]-p[1]);
     if(length>cost)return;
     const avoid=i===1||i===points.length-1?others:nodes;
     if(avoid.some(n=>tradeCrosses(last,p,n)))return;
     const prev=compact.at(-2);
     if(prev&&(prev[0]===p[0]&&p[0]===last[0]||prev[1]===p[1]&&p[1]===last[1])){
       if((last[0]-prev[0])*(p[0]-last[0])<0||(last[1]-prev[1])*(p[1]-last[1])<0)return;
       compact.pop();
     }
     compact.push(p);
   }
   const score=length+compact.length*26;
   if(score<cost){cost=score;best=compact}
 }
 for(const axis of axes){
   const start=near(a,axis),s=extend(start,axis);
   for(const endAxis of axes){
     const end=near(b,endAxis),t=extend(end,endAxis);
     consider([start,s,[s[0],t[1]],t,end]);
     consider([start,s,[t[0],s[1]],t,end]);
     if(endAxis[0]!==-axis[0]||endAxis[1]!==-axis[1])continue;
     const cross=axis[0]?1:0;
     const choices=new Set([(s[cross]+t[cross])/2]);
     for(const n of nodes){
       const center=cross?n.y:n.x,radius=(cross?n.h:n.w)/2+offset;
       choices.add(center-radius);choices.add(center+radius);
     }
     for(const c of choices){
       const p=[...s],q=[...t];
       p[cross]=q[cross]=c;
       consider([start,s,p,q,t,end]);
     }
   }
 }
 return best?routedTradePath(best,nodes):fallback;
}
function tradePath(scene,a,b,index,offsetA=0,offsetB=0){
 const vertical=tradeDirect(a,b,scene.vertical);
 const line=tradeBezier(a,b,vertical,offsetA,offsetB);
 for(const n of scene.nodes){
   if(n===a||n===b)continue;
   for(let k=1;k<24;k++){
     if(tradeInside(line.at(k/24),n,12))return tradeDetour(a,b,scene.nodes,line,index);
   }
 }
 return line;
}
const tradePreviewPath=(scene,a,b)=>tradePath(scene,a,b,scene.edges.length);
// At a wire crossing, keep the control on its own curve. Long references
// may have several straight sections, even when their midpoint is occupied.
function placeTradeButton(line,nodes,used){
 const blocked=(p,pad=16)=>used.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<34)
   ||nodes.some(n=>tradeInside(p,n,pad)||Math.hypot(p[0]-n.x-n.w/2,p[1]-n.y)<pad+5);
 if(!blocked(line.mid))return;
 const candidates=[];
 for(const t of [.5,.36,.64,.29,.71,.2,.8,.12,.88]){
   if(line.at){
     const a=line.at(t-.01),b=line.at(t+.01);
     candidates.push({mid:line.at(t),angle:Math.atan2(b[1]-a[1],b[0]-a[0])});
   }else{
     for(let i=1;i<line.points.length;i++){
       const a=line.points[i-1],b=line.points[i];
       if(Math.hypot(b[0]-a[0],b[1]-a[1])*Math.min(t,1-t)<15)continue;
       candidates.push({mid:a.map((v,k)=>v+(b[k]-v)*t),angle:Math.atan2(b[1]-a[1],b[0]-a[0])});
     }
   }
 }
 for(const pad of [17,13,10]){
   const best=candidates.find(c=>!blocked(c.mid,pad));
   if(best){Object.assign(line,best);break}
 }
}
function tradePaths(scene){
 const nodes=scene.byKey;
 const groups=new Map();
 const links=scene.edges.map(edge=>{
   const a=nodes.get(edge.a),b=nodes.get(edge.b),vertical=tradeDirect(a,b,scene.vertical);
   function position(n,other){
     const dir=vertical?(n.y<other.y?'below':'above'):(n.x<other.x?'right':'left');
     const key=n.key+dir;
     if(!groups.has(key))groups.set(key,[]);
     const rank=vertical?other.x:other.y;
     const side=groups.get(key);
     side.push({other,rank});
     return ()=>{
       if(side.length<2)return 0;
       side.sort((l,r)=>l.rank-r.rank);
       const spacing=Math.min(vertical&&scene.vertical?198:62,((vertical?n.w:n.h)-54)/(side.length-1));
       return (side.findIndex(c=>c.other===other)-(side.length-1)/2)*spacing;
     };
   }
   return {a,b,start:position(a,b),end:position(b,a)};
 });
 const paths=links.map(({a,b,start,end},i)=>tradePath(scene,a,b,i,start(),end()));
 const used=[];
 const length=line=>line.points?line.points.reduce((s,p,i)=>i?
   s+Math.hypot(p[0]-line.points[i-1][0],p[1]-line.points[i-1][1]):s,0):
   Math.hypot(line.end[0]-line.start[0],line.end[1]-line.start[1]);
 // Leave the midpoint to the shorter path when a long wire crosses a short one.
 for(const line of [...paths].sort((a,b)=>length(a)-length(b))){
   placeTradeButton(line,scene.nodes,used);
   used.push(line.mid);
 }
 paths.forEach((line,i)=>{
   const edge=scene.edges[i];
   edge.group?.querySelector('[data-wire]').setAttribute('d',line.d);
   edge.tag?.style.setProperty('--turn',line.angle+'rad');
 });
 return paths;
}
