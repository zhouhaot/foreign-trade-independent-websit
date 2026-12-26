(()=>{
'use strict';
const $=s=>document.querySelector(s),ar='<svg><use href="#east"/></svg>',n=v=>String(v).padStart(2,'0'),cash=T.money;
let selected=T.orders[0];
function render(o,anim=true){
 selected=o;
 const q=T.todo(),i=q.indexOf(o),ok=i!==-1,off=q.length<2&&ok||!q.length?'disabled':'';
 $('#count').textContent=n(q.length);
 $('#route').innerHTML=`<div class="voyage"><span>${o.from}　${ar}　${o.port}，${o.country}</span><span>${o.code}</span></div><div class="destination ${o.portEn.length>10?'long':''}">${o.portEn}</div><div class="controls"><span>${ok?n(i+1):'—'}<i></i>${n(q.length)}</span><button data-dir="-1" aria-label="上一票" ${off}>${ar}</button><button data-dir="1" aria-label="下一票" ${off}>${ar}</button></div>`;
 $('#choices').innerHTML=q.map(x=>`<button data-key="${x.id}" aria-pressed="${x===o}"><span>${x.port}</span><small>${x.id}</small></button>`).join('')||'<span>全部重制任务已送审</span>';
 const base=`<div class="eyebrow"><span>${o.id}</span><b>${ok?'改价已生效':o.sent?'待审核':'无需重制'}</b></div>
 <div class="headline"><h1>${o.name}</h1>${ok?`<span class="version"><del>${o.old}</del> ${ar} ${o.next}</span>`:''}</div>
 <p class="product">${o.item}　·　${o.qty} 件　/　${o.sentPacking?.boxes||o.boxes} 箱</p>`;
 const row=(id,title,why,fig,info)=>`<details><summary><svg><use href="#${id}"/></svg><span class="why"><strong>${title}</strong><small>${why}</small></span><span class="fig">${fig}</span><i></i></summary><div class="more">${info}</div></details>`;
 $('#body').innerHTML=base+(ok?`<div class="section"><strong>需要重出的 2 张单据</strong><span>${o.next}　/　合并为 1 个文件</span></div>
 ${row('ci','商业发票','按新单价重开',`<del>${cash(o.was*o.qty)}</del><strong>USD ${cash(o.price*o.qty)}</strong>`,`${o.sku}　${o.goods}　×　${o.qty} 件<br>单价从 USD ${cash(o.was)} 改为 USD ${cash(o.price)}。合计${o.price>o.was?'增加':'减少'} USD ${cash(Math.abs(o.price-o.was)*o.qty)}。`)}
 ${row('pl','装箱单','核实包装，随新版重出',`<small>${o.boxes} 箱</small><strong>${o.gross} kg</strong>`,`上版净重 ${o.net} kg，毛重 ${o.gross} kg，体积 ${o.cbm} m³。装箱单不含价格，但必须与新版发票配套。请核实实际包装。`)}
 <div class="decision"><div><div class="retire">${o.mine?'停用本地旧文件':'旧版失效 · 未查到我的导出记录'}</div><span class="filename">${o.file}</span></div>
 <button data-review>核对两张${ar}</button></div>`:`<div class="readonly"><h2>${o.note}</h2><p>${o.sent?'两张单据已交主管审核。':'该订单不在重制待办中。'}</p>
 <button data-return>${q.length?'返回待办':'查看订单'} ${ar}</button></div>`);
 if(anim&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   for(const el of [$('#route'),$('#body')])el.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:350,easing:'ease-out'});
 }
}
function step(n){
 const q=T.todo(),i=q.indexOf(selected);
 if(q.length)render(q[i<0?0:(i+n+q.length)%q.length]);
}
$('.spread').addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b)return;
 const D=b.dataset;
 if(D.key)render(T.orders.find(o=>o.id===D.key));
 if(D.dir)step(+D.dir);
 if('review'in D)T.review(selected);
 if('find'in D)T.find();
 if('switch'in D)T.switcher();
 if('return'in D)T.todo().length?step(1):T.find();
});
window.addEventListener('keydown',e=>{
 if($('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==='/'){e.preventDefault();T.find()}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight')step(e.key==='ArrowLeft'?-1:1);
});
window.addEventListener('pick',e=>render(e.detail));
window.addEventListener('sent',()=>render(T.todo()[0]||selected));
render(selected,false);
})();
