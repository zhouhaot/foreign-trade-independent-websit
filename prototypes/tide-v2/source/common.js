(() => {
'use strict';
const ports = ['YVR Vancouver','YOK Yokohama','RTM Rotterdam','YUL Montréal','SIN Singapore','LEH Le Havre','HAM Hamburg','SYD Sydney','FXT Felixstowe'];
const notes = {pending:'改价尚未获批，继续使用生效版', first:'首次制单，没有旧套单', cancelled:'订单已取消，旧件停用'};
const orders=window.ORDERS.map((o,i)=>{
 const [code,...port]=ports[i].split(' '), num=o.id.slice(3);
 const oldV=o.status==='remake'?o.v-1:o.v;
 const old=o.status==='first'?'':`V${oldV}R${o.r}`;
 const file=old?`CI-PL-${num}-V${oldV}-R${o.r}.html`:'';
 return {...o,code,portEn:port.join(' '),old,file,num,mine:[0,1,3,4,6].includes(i),
  next:`V${o.v}R1`,note:notes[o.status]||'',sent:false};
});
const todo=()=>orders.filter(o=>o.status==='remake'&&!o.sent);
const norm=s=>s.toUpperCase().trim().replace(/[-\s_.]/g,'');
function match(s){
 const term=norm(String(s));
 return orders.filter(o=>[o.id,o.name,o.port,o.portEn,o.code,o.buyer,o.item,o.file,o.country,
  ...(!o.old?[]:['CI','PL'].map(k=>k+o.num+o.old))].some(k=>norm(k).includes(term)));
}
const money=v=>v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const T=window.T={orders,todo,match,money,find:()=>showFind(),review:o=>openReview(o),switcher:()=>changeView()};
const event=(name,o)=>window.dispatchEvent(new CustomEvent(name,{detail:o}));


const box=document.createElement('dialog');
box.className='td-modal';
box.setAttribute('aria-labelledby','td-title');
document.body.append(box);
function paint(title,body,foot='',type=''){
 const stamps = {d:'Tide　/　潮汐单证', e:'TIDE　/　套单档案室', f:'TIDE　/　航运印务所'};
 const stamp = stamps[document.documentElement.dataset.view];
 box.className='td-modal '+type;
 box.innerHTML=`<div class="td-top"><div><span class="td-brand">${stamp}</span><h2 id="td-title">${title}</h2></div><button type="button" class="td-close" aria-label="关闭" data-x>×</button></div><div class="td-mid">${body}</div>${foot?'<div class="td-foot">'+foot+'</div>':''}`;
 box.querySelector('[data-x]').onclick=()=>box.close();
 if(!box.open)box.showModal();
 box.querySelector('.td-mid').scrollTop=0;
 box.querySelector('[data-x]').focus({preventScroll:true});
}
const $=s=>box.querySelector(s);
const action=(name,caption,primary=false)=>`<button type="button" data-${name} class="td-action ${primary?'td-main':''}">${caption}</button>`;
const pair=(k,v)=>`<div class="td-row"><span>${k}</span><strong>${v}</strong></div>`;
const available=o=>o.status==='remake'&&!o.sent;
function showFind(file='', warning=''){
 paint('查找订单或旧文件',`<input id="td-query" type="search" autocomplete="off" placeholder="客户、目的港、订单号或旧文件名" aria-label="检索订单">
 <div class="td-hint">${warning||'可将一个样例文件拖到这里。仅匹配文件名，不读取内容。'}</div>
 <div id="td-list" aria-live="polite"></div>`,action('sample','试用旧文件名')+action('browse','选择本机文件',true)+'<input type="file" hidden id="td-file">');
 const field=$('#td-query'),list=$('#td-list');
 const draw=()=>{
   const found=match(field.value);
   list.innerHTML=found.length?found.map(o=>`<button class="td-hit" data-id="${o.id}"><span>${o.name} · ${o.port}<small>${o.id}　${o.file}</small></span><span>${available(o)?'重出 2 张':o.sent?'待审核':o.note.split('，')[0]} ↗</span></button>`).join(''):'<p class="td-none">没有匹配的样例。请检查编号和版本，或清除搜索。</p>'+action('clear','清除搜索');
   list.querySelectorAll('[data-id]').forEach(el=>el.onclick=()=>{
     const o=orders.find(row=>row.id===el.dataset.id); box.close(); event('pick',o);
   });
   if($('[data-clear]'))$('[data-clear]').onclick=()=>{field.value='';draw();field.focus()};
 };
 field.value=file; field.oninput=draw; field.onkeydown=e=>{
   if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation(); if(list.querySelectorAll('[data-id]').length===1)list.querySelector('[data-id]').click()}
 };
 $('[data-sample]').onclick=()=>{field.value=orders[0].file; draw();field.focus()};
 $('[data-browse]').onclick=()=>$('#td-file').click();
 $('#td-file').onchange=e=>accept(e.target.files);
 draw();field.focus();
}
function accept(files){
 if(files.length!==1){showFind('','一次只识别一个文件，请重新选择。');return}
 const file=files[0].name;
 const found=orders.find(o=>o.file&&o.file.toLowerCase()===file.toLowerCase());
 if(found){if(box.open)box.close();event('pick',found)}
 else showFind(file,'文件名未准确匹配样例。可修改检索内容，再手动选单。');
}
const dropping=e=>e.dataTransfer&&Array.from(e.dataTransfer.types).includes('Files');
window.addEventListener('dragover',e=>{if(dropping(e))e.preventDefault()});
window.addEventListener('drop',e=>{
 if(!dropping(e))return;
 e.preventDefault();
 if(box.open&&!$('#td-query'))return;
 accept(e.dataTransfer.files);
});
function changeView(){
 const current=document.documentElement.dataset.view;
 const options={d:['01','航线志','按目的港选单'],e:['02','档案室','从旧文件反查'],f:['03','印务所','按出运票翻阅']};
 paint('切换设计',Object.entries(options).map(([k,v])=>`<button class="td-hit td-view" data-target="${k}" ${k===current?'disabled':''}><span>${v[0]}　${v[1]}<small>${v[2]}</small></span>${k===current?'当前':'↗'}</button>`).join('')+'<p class="td-hint">三套原型独立演示，使用模拟订单。刷新重置。</p>');
 box.querySelectorAll('[data-target]').forEach(b=>b.onclick=()=>{
   box.close();
   if(typeof window.chooseTide==='function')window.chooseTide(b.dataset.target);
   else location.href=b.dataset.target+'.html';
 });
}
const drafts=new Map();
function openReview(o){
 if(!orders.includes(o)||!available(o))return;
 const draft=drafts.get(o.id)||{ci:false,pl:false,boxes:String(o.boxes),gross:String(o.gross)};
 drafts.set(o.id,draft);
 const price=`USD ${money(o.qty*o.price)}`;
 const details=`<div class="td-kicker">${o.id}　/　${o.from} → ${o.port}　/　${o.next}</div>`;
 const source=`<div class="td-fileline">${o.file}　·　旧版已失效<br>${o.mine?'我曾导出，需停用本地旧副本。':'未查到我的导出记录。'}系统不会撤回已发出的副本。</div>`;
 const preview=()=>{
  paint('新版预览 · '+o.name,`${details}<div class="td-proof"><div class="td-kicker">DRAFT　/　水印样稿</div>
  <h3>Commercial Invoice</h3>${pair(o.buyer,o.next)}${pair(o.goods+' × '+o.qty,'USD '+money(o.price)+' / 件')}${pair('合计',price)}
  <h3>Packing List</h3>${pair(o.item+' · '+o.qty+' 件',draft.boxes+' 箱')}${pair('净重 / 毛重',o.net+' / '+draft.gross+' kg')}
  </div><div class="td-hint">已保存本地演示草稿。主管批准后才能合并导出。</div><label class="td-approve"><input type="checkbox" data-approve>我已核对 ${o.next} 的金额和包装</label>`,action('back','返回核对')+action('send','模拟送审两张',true));
  $('[data-back]').onclick=edit;
  const send=$('[data-send]'), approve=$('[data-approve]');
  send.disabled=true;
  approve.onchange=()=>{send.disabled=!approve.checked};
  send.onclick=()=>{
    if(!available(o)||!approve.checked)return;
    o.sent=true; o.sentPacking={boxes:draft.boxes,gross:draft.gross}; o.note='已送审，等待主管审核';
    event('sent',o);
    paint('已模拟送审',`${details}${pair(o.name,'2 张 · 待审核')}<p class="td-hint">未向外发送文件。还有 ${todo().length} 票待重制。</p>`,action('done','完成',true));
    $('[data-done]').onclick=()=>box.close();
  };
 };
 function edit(){
  paint(o.name+' · 核对两张单据',`${details}
   <div class="td-check"><label><input type="checkbox" data-ci>商业发票<span>按新价重开</span></label>
   ${pair(o.item+' × '+o.qty,'USD '+money(o.was)+' → '+money(o.price))}${pair('总额','USD '+money(o.qty*o.was)+' → '+money(o.qty*o.price))}</div>
   <div class="td-check"><label><input type="checkbox" data-pl>装箱单<span>随新版重出</span></label>
   <div class="td-hint">原包装 ${o.boxes} 箱，毛重 ${o.gross} kg。价格不印在装箱单上，仍须同版。</div>
   <div class="td-inputs"><label>箱数<input type="number" data-boxes min="1" max="999999" step="1"></label><label>毛重 kg<input type="number" data-gross min="${o.net}" max="999999" step="0.01"></label></div></div>
   ${source}`,'<span id="td-progress" aria-live="polite"></span>'+action('save','保存并预览',true));
  const ci=$('[data-ci]'),pl=$('[data-pl]'),boxes=$('[data-boxes]'),gross=$('[data-gross]'),save=$('[data-save]');
  ci.checked=draft.ci;pl.checked=draft.pl;
  boxes.value=draft.boxes;gross.value=draft.gross;
  function validate(){
   Object.assign(draft,{ci:ci.checked,pl:pl.checked,boxes:boxes.value,gross:gross.value});
   let error='';
   if(!boxes.value||!boxes.validity.valid)error='箱数须为 1 至 999999 的整数';
   else if(!gross.value||!gross.validity.valid)error=`毛重 ${o.net}–999999 kg，最多两位小数`;
   pl.disabled=!!error;
   save.disabled=!!error||!ci.checked||!pl.checked;
   $('#td-progress').textContent=error||`已核对 ${+ci.checked+(+pl.checked)} / 2 张`;
  }
  ci.onchange=pl.onchange=validate;
  boxes.oninput=gross.oninput=()=>{pl.checked=false;validate()};
  save.onclick=()=>{validate();if(!save.disabled)preview()};
  validate();
 }
 edit();
}
})();
