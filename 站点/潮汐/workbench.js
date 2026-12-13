'use strict';
const $ = id => document.getElementById(id);
const paths = {
  sideBar:'M3 5h18v14H3zM9 5v14',bottomBar:'M3 5h18v14H3zM3 13h18',
  drag:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3',
  pause:'M8 5v14m8-14v14',play:'M7 4v16l12-8z',
  zoom:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  shrink:'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4',
  locate:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6',
  left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',go:'M5 19 19 5M6 5h13v13',
  next:'M3 12h18m-7-7 7 7-7 7',filter:'M3 7h9m4 0h5M3 17h4m4 0h10M12 4v6M8 14v6',
  search:'M17 17l4 4 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
  bell:'M5 10a7 7 0 0 1 14 0c0 4 2 5 2 7H3c0-2 2-3 2-7M10 21h4',
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M19 5l-1.5 1.5M5 19l1.5-1.5M19 19l-1.5-1.5',
  moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
  close:'M5 5l14 14M19 5 5 19',sort:'M8 20V4L4 8m12-4v16l4-4',
  doc:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h4',
  ship:'M2 14l10-4 10 4-3 6H5z M6 12V6h12v6M10 6V3h4v3M12 10v7',
  check:'M4 12l5 5L20 6'
};
const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
const orders = [
  ['261208','Nordhaven B.V.','上海','鹿特丹','CNSHA','NLRTM','USD',48200,16,0,1,'荷兰','灯具','Van Dijk'],
  ['261207','Hikari Living','宁波','横滨','CNNGB','JPYOK','USD',26750,17,1,2,'日本','餐具','Sato'],
  ['261206','Westline Supply','深圳','洛杉矶','CNSZX','USLAX','USD',86400,18,0,0,'美国','户外家具','Clark'],
  ['261205','Kern & Sohn','青岛','汉堡','CNQDG','DEHAM','EUR',31500,19,2,1,'德国','五金配件','Weber'],
  ['261204','Maison Lune','厦门','马赛','CNXMN','FRMRS','EUR',52600,20,0,1,'法国','灯具','Laurent'],
  ['261203','Cobalt Home','宁波','悉尼','CNNGB','AUSYD','USD',18800,21,2,2,'澳大利亚','餐具','Thomas'],
  ['261202','Solana Casa','上海','瓦伦西亚','CNSHA','ESVLC','EUR',34800,22,1,0,'西班牙','户外家具','Ramos'],
  ['261201','Pine & Co.','深圳','温哥华','CNSZX','CAVAN','USD',70900,23,0,1,'加拿大','灯具','Miller'],
  ['261130','Orsa Studio','宁波','热那亚','CNNGB','ITGOA','EUR',39200,24,1,2,'意大利','五金配件','Romano'],
  ['261129','Sora Works','厦门','大阪','CNXMN','JPOSA','USD',41000,25,2,2,'日本','餐具','Tanaka'],
  ['261128','Fjord House','上海','奥斯陆','CNSHA','NOOSL','EUR',28500,26,2,1,'挪威','灯具','Hansen'],
  ['261127','Brookfield Ltd.','青岛','费利克斯托','CNQDG','GBFXT','USD',64900,28,2,2,'英国','户外家具','Wilson']
].map(([id,name,from,to,a,b,cur,total,day,state,pay,country,goods,contact],i)=>
  ({id:'SO-'+id,name,from,to,a,b,cur,total,day,state,pay,country,goods,contact,i}));
const names=['航线工作台','订单管理','单证中心','客户档案'];
const status=['待核对','待审核','已通过'], paid=['未收款','部分收款','已收齐'];
const money=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const amount=o=>o.cur+' '+money(o.total);
const route=o=>o.from+' '+icon('next')+' '+o.to;
const date=o=>'12 月 '+o.day+' 日';
const badge=o=>`<span class="badge state${o.state}">${status[o.state]}</span>`;
const escapeText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const logo=o=>`<span class="client"><b class="initial c${o.i%5}">${escapeText(Array.from(o.name)[0])}</b>${escapeText(o.name)}</span>`;
const link=(i,label,doc=false)=>`<button class="link" data-open="${i}" data-doc="${doc}">${label}</button>`;
let page=0, slide=0, group=-1, currency='', payment='', sort=1;
const panel=$('panel');
document.querySelectorAll('[data-symbol]').forEach(el=>el.innerHTML=icon(el.dataset.symbol));
$('next').innerHTML=icon('right');
$('prev').innerHTML=icon('left');
$('bell').innerHTML=icon('bell');
$('nav').innerHTML=names.map((n,i)=>`<button data-nav="${i}">${n}</button>`).join('');
function theme(light){
  document.body.classList.toggle('light',light);
  $('theme').innerHTML=icon(light?'moon':'sun');
  $('theme').title=light?'切换深色模式':'切换浅色模式';
  $('theme').setAttribute('aria-label',$('theme').title);
}
theme(true);

// 雾面波纹只在初始化时生成，随视口缩放。
const silk = document.querySelector('#silk g');
for (let n=0; n<38; n++){
  const t = n/37, path = document.createElementNS('http://www.w3.org/2000/svg','path');
  path.setAttribute('d',`M-20 ${480+235*t} C 350 ${940-260*t} 795 ${560+440*t} 1480 ${300+250*t}`);
  silk.append(path);
}
const wide = matchMedia('(min-width: 1100px) and (min-height: 540px)');
let side = false;
function placeTools(){
  const vertical = wide.matches && side;
  document.body.classList.toggle('side',vertical);
  const button = $('place');
  button.hidden = !wide.matches;
  button.innerHTML = icon(vertical?'bottomBar':'sideBar');
  button.title = vertical?'工具栏切换为横排':'工具栏移至左侧';
  button.setAttribute('aria-label',button.title);
}
$('place').onclick = ()=>{side = !side; placeTools()};
wide.addEventListener('change',placeTools);
placeTools();
$('theme').onclick=()=>theme(!document.body.classList.contains('light'));
const atlas=createAtlas(orders,pick);
const quiet=matchMedia('(prefers-reduced-motion:reduce)');
const digits=n=>String(n).padStart(2,'0');
const rail=$('rail');
function renderRoutes(){
  rail.innerHTML=orders.map(o=>`<button data-pick="${o.i}"><span class="rail-top"><code>${digits(o.i+1)}</code><span>${date(o)}</span></span>
<strong>${route(o)}</strong><small>${escapeText(o.name)}</small></button>`).join('');
}
renderRoutes();
function pick(n){
  slide=(n+orders.length)%orders.length;
  feature();atlas.focus(slide);
}
function feature(){
  const o=orders[slide];
  $("featured").classList.toggle("long",o.to.length>3);
  $('featured').innerHTML=`<div class="kicker"><i></i>重点跟进<span></span><code>${o.id}</code><small class="sample">演示数据</small></div>
    <h1>${o.from} <svg viewBox="0 0 80 32" aria-hidden="true"><path d="M1 16H76M61 2l15 14-15 14" stroke="currentColor" stroke-width="2.6" fill="none"/></svg> ${o.to}</h1>
    <div class="meta"><span class="clientName">${escapeText(o.name)}</span><i></i>${badge(o)}</div>
    <div class="facts"><div>订单金额<strong><em>${o.cur}</em> ${money(o.total)}</strong></div><div>交货日期<strong>12 <em>月</em> ${o.day} <em>日</em></strong></div></div>
    <div class="hero-actions"><button class="primary" data-open="${slide}" data-doc="true">${o.state===0?'核对单证':'查看单证'}</button>
    <button class="more" data-open="${slide}">订单详情</button></div>`;
  $('position').innerHTML=`<b>${digits(slide+1)}</b> / 12`;
  rail.querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed',i===slide));
  const current=rail.children[slide];
  rail.scrollTo({left:current.offsetLeft-(rail.clientWidth-current.offsetWidth)/2,behavior:quiet.matches?'instant':'smooth'});
}
$('prev').onclick=()=>pick(slide-1);
$('next').onclick=()=>pick(slide+1);
function row(o) {
  const doc=page===2, clients=page===3;
  const id=doc?'CI / PL · '+o.id.slice(3):o.id;
  const cells=clients?
    [logo(o),o.country,escapeText(o.contact),o.goods,o.id,o.cur]:
    [`<code>${id}</code>`,logo(o),`<span class="route">${route(o)}</span>`,`<strong>${amount(o)}</strong>`,date(o),badge(o),doc?'V1':`<span class="pay p${o.pay}">${paid[o.pay]}</span>`];
  return `<tr data-row="${o.i}">${cells.map((cell,i)=>`<td>${i===0?link(o.i,cell,doc):cell}</td>`).join('')}<td>${icon('right')}</td></tr>`;
}
function render(){
  const client=page===3;
  const q=$('query').value.trim().toLowerCase();
  const filtered=orders.filter(o=>(!currency||o.cur===currency)&&(payment===''||o.pay===Number(payment))&&
    [o.id,o.name,o.from,o.to,o.a,o.b,o.country,o.contact,o.goods].some(t=>t.toLowerCase().includes(q)));
  const list=filtered.filter(o=>group===-1||o.state===group).sort((a,b)=>sort*(a.day-b.day));
  $('title').innerHTML=['订单动态','全部订单','单证中心','客户档案'][page]+(page===0?'<span> /  OVERVIEW</span>':'');
  $('tabs').hidden=client;
  $('tabs').innerHTML=['全部',...status].map((label,i)=>`<button data-tab="${i-1}" aria-pressed="${group===i-1}">${label}<span>${filtered.filter(o=>!i||o.state===i-1).length}</span></button>`).join('');
  const cols=client?['客户名称','国家','联系人','采购品类','关联订单','结算币种']: [page===2?'文件组合':'订单编号','客户名称','起运港 / 目的港','订单金额',`<button id="sort" title="切换交期排序">交货日期 ${icon('sort')}</button>`,'单证状态',page===2?'版本':'收款状态'];
  $('results').className=client?'customers':'';
  $('results').innerHTML=list.length?`<table aria-label="${names[page]}"><thead><tr>${cols.map((c,i)=>`<th ${i===4&&!client?'aria-sort="'+(sort===1?'ascending':'descending')+'"':''}>${c}</th>`).join('')}<th aria-label="详情"></th></tr></thead><tbody>${list.map(row).join('')}</tbody></table>`:
    '<div class="empty">没有符合条件的记录<button class="outline" data-clear>清空查询条件</button></div>';
  $('count').textContent='共 '+list.length+(client?' 位客户':page===2?' 组单证':' 笔订单')+(sort<0&&!client?' · 交期从晚到早':'');
  $('filterCount').textContent=[currency,payment].filter(Boolean).length||'';
  $('bell').classList.toggle('notice',orders.some(o=>o.state===0));
}
function clear(){
  currency=payment=$('query').value='';
  group=-1;sort=1;render();
}
const saved=new Map();
function navigate(i){
  if(i===page && $('nav').querySelector('[aria-current]'))return;
  if(page)saved.set(page,{q:$('query').value,currency,payment,group,sort});
  const state=saved.get(i);
  page=i;
  (i ? $('queueTools') : $('landingTools')).append($('dock'));
  document.querySelector('.atlas').hidden=!!i;
  document.querySelector('.queue').hidden=!i;
  atlas.display(!i);
  if(!i)feature();
  document.body.classList.toggle('compact',i!==0);
  document.querySelectorAll('nav button').forEach((b,j)=>j===i?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  $('query').placeholder=i===3?'搜索客户、国家或联系人':'搜索订单、客户或港口';
  $('query').setAttribute('aria-label',$('query').placeholder);
  if(state){
    ({currency,payment,group,sort}=state);$('query').value=state.q;render();
  }else clear();
  window.scrollTo(0,0);
  if(!quiet.matches){
    const veil=document.querySelector('.eclipse');
    veil.getAnimations().forEach(a=>a.cancel());
    veil.animate([{transform:'translateX(-105%) rotate(-14deg)'},{transform:'translateX(110%) rotate(-14deg)'}],{duration:820,easing:'cubic-bezier(.4,0,.1,1)'});
    const block=document.querySelector(i?'.queue':'.atlas');
    block.getAnimations().forEach(a=>a.cancel());
    block.animate([{opacity:0,clipPath:'circle(0% at 72% 42%)',filter:'blur(7px)'},{opacity:1,clipPath:'circle(130% at 72% 42%)',filter:'blur(0)'}],{duration:690,easing:'cubic-bezier(.22,.82,.22,1)'});
  }
}
$('query').oninput=render;
function show(title,html,small=false){
  panel.className=small?'small':'';
  panel.innerHTML=`<div class="panelbar"><h2 id="panelTitle">${title}</h2><button class="icon" aria-label="关闭" data-close>${icon('close')}</button></div>`+html;
  if(!panel.open){panel.showModal();atlas.display(false)}
  panel.scrollTop=0;
}
$('filter').onclick=()=>{
  show('筛选条件',`<form id="options"><label>结算币种<select id="cur"><option value="">全部币种</option><option>USD</option><option>EUR</option></select></label>
    <label>收款状态<select id="pay"><option value="">全部状态</option>${paid.map((t,i)=>`<option value="${i}">${t}</option>`).join('')}</select></label>
    <div class="form-actions"><button type="button" class="outline" id="reset">重置</button><button class="primary">应用筛选</button></div></form>`,true);
  $('cur').value=currency;$('pay').value=payment;
  $('reset').onclick=()=>{$('cur').value=$('pay').value=''};
  $('options').onsubmit=e=>{e.preventDefault();currency=$('cur').value;payment=$('pay').value;panel.close();render()};
};
$('bell').onclick=()=>{
  const items=orders.filter(o=>o.state===0);
  show('待核对单证 · '+items.length,items.length?items.map(o=>link(o.i,logo(o)+'<small>'+o.id+' · '+date(o)+'</small>',true)).join(''):'<p>待核对单证已全部处理。</p>',true);
};
let active, lastFocus, timer;
const products={'灯具':['Pendant light','Desk lamp'],'餐具':['Ceramic plate','Glass bowl'],'户外家具':['Patio chair','Garden table'],'五金配件':['Drawer slide','Steel hinge']};
function detail(i,tab=0){
  const o=orders[i];
  const lines=products[o.goods].map((name,n)=>({name,qty:100,price:o.total*(n?4:6)/1000,part:o.total*(n?4:6)/10,cartons:n?10:20,kg:n?120:260}));
  if(!panel.open) lastFocus=document.activeElement;
  active=i;
  const packing=tab===2;
  let html=`<div class="summary"><div>${logo(o)}${badge(o)}</div><h3>${route(o)}</h3><p>${date(o)}交货 · ${amount(o)} · ${paid[o.pay]}</p></div>
  <div class="tabs">${['订单详情','商业发票','装箱单'].map((t,n)=>`<button data-view="${n}" aria-pressed="${tab===n}">${t}</button>`).join('')}</div>`;
  if(tab===0){
    html+=`<dl>${[['客户',o.name],['联系人',o.contact],['国家',o.country],['成交条款','FOB '+o.from],['订单版本','V1'],['交货日期','2026-12-'+digits(o.day)]].map(([a,b])=>`<div><dt>${a}</dt><dd>${escapeText(b)}</dd></div>`).join('')}</dl>
    <h4>成交明细</h4>${lines.map(l=>`<div class="line"><span>${l.name}<small>${l.qty} PCS × ${o.cur} ${money(l.price)}</small></span><b>${money(l.part)}</b></div>`).join('')}
    <div class="line">合计<strong>${amount(o)}</strong></div>
    <button class="primary wide" data-view="1">${o.state===0?'核对单证':'查看单证'}</button>`;
  }else{
    html+=`<article lang="en" class="paper"><div class="paper-head">TIDE EXPORTS <span>SAMPLE　/　V1</span></div>
      <h3>${packing?'Packing List':'Commercial Invoice'}</h3><p>${packing?'PL':'CI'}-${o.id.slice(3)}　·　${o.id}</p>
      <div class="bill"><div>CONSIGNEE<b>${escapeText(o.name)}</b></div><div>ROUTE<b>${o.a} → ${o.b}</b></div></div>
      <div class="invoice"><b>DESCRIPTION</b><b>QTY</b><b>${packing?'CTNS':'PRICE'}</b><b>${packing?'G.W. (KG)':o.cur}</b>
      ${lines.map(l=>`<span>${l.name}</span><span>${l.qty}</span><span>${packing?l.cartons:money(l.price)}</span><span>${packing?l.kg:money(l.part)}</span>`).join('')}</div>
      <div class="sum">TOTAL <b>${packing?'30 CTNS　/　380 KG':amount(o)}</b></div></article>`;
    if(!o.state)html+=`<div class="send"><label><input type="checkbox" id="checked"> 已核对发票和装箱单</label><button class="primary" disabled id="submit">模拟送审</button></div>`;
    else html+=`<p class="done">${icon('check')} ${o.state===1?'两份单证已送审，等待主管复核。':'两份单证已审核通过。'}</p>`;
  }
  show(o.id,html+'<p class="fine">合成数据 · 本地模拟，不生成正式文件，不向外发送。</p>');
  panel.querySelector('[data-view][aria-pressed="true"]').focus({preventScroll:true});
  if($('checked')){
    $('checked').onchange=()=>{$('submit').disabled=!$('checked').checked};
    $('submit').onclick=()=>{
      if(o.state||!$('checked').checked)return;
      o.state=1; panel.close(); if(!page)feature();render();
      $('toast').textContent=o.id+' 已模拟送审，等待复核';
      $('toast').classList.add('visible');clearTimeout(timer);
      timer=setTimeout(()=>$('toast').classList.remove('visible'),3200);
    };
  }
}
panel.addEventListener('close',()=>{
  atlas.display(!page);
  if(active!=null&&!lastFocus?.isConnected){
    const target=page?(document.querySelector('tbody [data-open="'+active+'"]')||$('query')):document.querySelector('#featured button');
    target.focus({preventScroll:true});
  }
  active=null;
});
panel.addEventListener('click',e=>{
  if(e.target!==panel)return;
  const b=panel.getBoundingClientRect();
  if(e.clientX<b.left||e.clientY<b.top||e.clientX>b.right||e.clientY>b.bottom)panel.close();
});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(b){
    const d=b.dataset;
    if('pick'in d)pick(+d.pick);
    if('nav'in d)navigate(+d.nav);
    if('tab'in d){group=+d.tab;render();$('tabs').querySelector('[aria-pressed=true]').focus({preventScroll:true})}
    if('clear'in d){clear();$('query').focus()}
    if('close'in d)panel.close();
    if('open'in d)detail(+d.open,d.doc==='true'?1:0);
    if('view'in d)detail(active,+d.view);
    if(b.id==='sort'){sort*=-1;render();$('sort').focus({preventScroll:true})}
    return;
  }
  const row=e.target.closest('[data-row]');
  if(row){row.querySelector('button').focus({preventScroll:true});detail(+row.dataset.row,page===2?1:0)}
});
document.addEventListener('keydown',e=>{
  if(!panel.open&&!$('editor').open&&!e.isComposing&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();search();
  }
});
function search(){if(page===0)navigate(1);$('query').focus();$('query').select()}
$('quick').onclick=search;
navigate(0);
