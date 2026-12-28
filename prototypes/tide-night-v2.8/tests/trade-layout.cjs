'use strict';
// Sample paths in graph coordinates. No dependence on DOM font or image measurements.
const {openPage,finish}=require('./harness.cjs');
const {w}=openPage('#canvas/all',1440);
const assert=require('node:assert/strict');
const at=(p,q,u)=>p.map((x,i)=>x*(1-u)+q[i]*u);
function sample(d){
 const commands=d.match(/[MLQCHV][^MLQCHV]*/g);
 let pos;const points=[];
 for(const part of commands){
   const a=part.slice(1).trim().split(/[,\s]+/).map(Number);
   if(part[0]==='M'){pos=a;continue}
   const ctrls=[pos];
   if(part[0]==='H')ctrls.push([a[0],pos[1]]);
   else if(part[0]==='V')ctrls.push([pos[0],a[0]]);
   else for(let i=0;i<a.length;i+=2)ctrls.push(a.slice(i,i+2));
   for(let i=1;i<32;i++){
     let p=ctrls;
     while(p.length>1)p=p.slice(1).map((q,j)=>at(p[j],q,i/32));
     points.push(p[0])
   }
   pos=ctrls.at(-1);
 }
 return points;
}
const checks={nodes:0,paths:0,manual:0,saved:0};
const faults=[];
const orders=w.eval('orders'),preview=w.eval('tradePreviewPath'),inside=w.eval('tradeInside');
function check(o,narrow,tag){
 const scene=w.tradeScene(o,narrow),nodes=scene.nodes;
 scene.byKey=new Map(nodes.map(n=>[n.key,n]));
 const paths=w.tradePaths(scene);
 const key=tag+' '+(narrow?'mobile':'wide')+' '+o.id;
 for(const n of nodes){
   checks.nodes++;
   for(const m of nodes)if(m.id>n.id&&Math.abs(m.x-n.x)<(n.w+m.w)/2&&Math.abs(m.y-n.y)<(n.h+m.h)/2)
     faults.push([key,'card collision',n.id,m.id]);
 }
 const edges=scene.edges;
 for(const [i,line] of paths.entries()){
   checks.paths++;
   const edge=edges[i],samples=sample(line.d);
   for(const node of nodes){
     if(node.key!==edge.a&&node.key!==edge.b&&samples.some(p=>Math.abs(p[0]-node.x)<node.w/2+4&&Math.abs(p[1]-node.y)<node.h/2+4))
       faults.push([key,'wire obstacle',edge.rel.from,edge.rel.to,node.id]);
     if(inside(line.mid,node,13))faults.push([key,'button too close',edge.rel.from,edge.rel.to,node.id]);
   }
   for(const [j,other] of paths.entries())if(j>i&&Math.hypot(other.mid[0]-line.mid[0],other.mid[1]-line.mid[1])<29)
     faults.push([key,'button overlap',i,j]);
 }
 for(const a of nodes)for(const b of nodes){
   // Check both drag directions with an additional saved link. The little
   // chain and the automatically generated arrow must be separately clickable.
   if(tag==='original'&&a!==b&&!edges.some(e=>e.a===a.key&&e.b===b.key||e.a===b.key&&e.b===a.key)){
     edges.push({a:a.key,b:b.key,rel:{from:a.id,to:b.id,manual:true}});
     const added=w.tradePaths(scene);
     const button=added.pop();
     checks.saved++;
     if(added.some(p=>Math.hypot(p.mid[0]-button.mid[0],p.mid[1]-button.mid[1])<31))
       faults.push([key,'manual button overlap',a.id,b.id]);
     if(nodes.some(n=>inside(button.mid,n,12)))faults.push([key,'manual button hidden',a.id,b.id]);
     edges.pop();
   }
   if(a.id>=b.id)continue;
   const line=preview(scene,a,b),samples=sample(line.d);
   checks.manual++;
   for(const n of nodes)if(n!==a&&n!==b&&samples.some(p=>Math.abs(p[0]-n.x)<n.w/2&&Math.abs(p[1]-n.y)<n.h/2))
     faults.push([key,'manual path',a.id,b.id,n.id]);
 }
}
for(const o of orders)for(const narrow of [false,true])check(o,narrow,'original');
for(const item of [{kind:'purchase',qty:60,supplier:'宁波和木家居'},
 {kind:'shipment',qty:60,date:'2027-01-02',source:'PO-269001'},
 {kind:'bill',source:'SH-269002',reference:'TEST123'},
 {kind:'receipt',cents:220000},
 {kind:'shipment',qty:60,date:'2027-01-03',source:'PO-261219'},
 {kind:'bill',source:'SH-269005',reference:'TEST1234'},
 {kind:'receipt',cents:1082000}]){
 const result=w.createTradeDocument({project:'1268',...item});
 assert.ok(result.doc);
 for(const narrow of [false,true])check(orders[0],narrow,result.doc.id);
}
assert.deepEqual(faults,[]);
console.log('Trade geometry checks passed for',checks.nodes,'nodes,',checks.paths,'automatic paths and',checks.manual,'pair previews and',checks.saved,'manual link placements.');
finish();
