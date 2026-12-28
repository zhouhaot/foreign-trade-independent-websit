'use strict';
const $=q=>document.querySelector(q);
const $$=q=>Array.from(document.querySelectorAll(q));
const icons={
 copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V4.5A1.5 1.5 0 0 0 13.5 3h-9A1.5 1.5 0 0 0 3 4.5v9A1.5 1.5 0 0 0 4.5 15H5"/>',
 compare:'<rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M12 4v16M6 9h3m6 0h3M6 13h3m6 0h3"/>',
 swatch:'<path d="M4 3h6v15a3 3 0 0 1-6 0zM10 9l5-5 4.3 4.3L9.2 19.4M14 14h7v7H7"/><circle cx="7" cy="17.6" r=".7"/>',
 help:'<circle cx="12" cy="12" r="9.5"/><path d="M9.2 9.4c.1-3.5 5.7-3.6 5.7-.2 0 2.5-2.9 2.1-2.9 4.4m0 3.1v.1"/>',
 close:'<path d="M6 6l12 12M18 6 6 18"/>',
 search:'<circle cx="10.5" cy="10.5" r="7"/><path d="M16 16l5 5"/>',
 filter:'<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
 sea:'<path d="M4 16.5 2 11l10-3 10 3-2 5.5M6 9V5h12v4M10 5V2h4v3M12 8v7M2 20q2.5 2 5 0 2.5-2 5 0t5 0q2.5-2 5 0"/>',
 air:'<path d="m4 14-2-4 1.8-.6 4 1.8 4.1-3.7L6.8 3l2.1-1 7 2.7 2.9-2.1C21 .9 23 3 21 5.3L18.2 8 21 15.5l-1.1 1.8-4.9-5.4-4.6 4 1.1 4.4-1.7.9L7 17l-3-3Z" transform="translate(0 1)"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 15v1"/>',
 check:'<path d="M4 12l5 5L20 6"/>'
};
const icon=id=>`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[id]}</svg>`;

const days='2026年12月27日';
const source=[
 ['1268','Northbay Living','宁波','鹿特丹','sea',18600,'2027.01.30','待核单','核对提单','橡木边几',300,'提单草稿已收到，请核对港口、数量和客户名称。','提单已核对','待开船'],
 ['1267','Aster Supply','上海','法兰克福','air',12480,'2027.01.08','待确认','确认报价','精密接头',600,'报价单价已下调，请确认第二版报价。','V2 报价已确认','待签约'],
 ['1266','Mori Works','深圳','横滨','sea',32400,'2026.12.16','待收款','登记收款','铝合金支架',900,'交付凭证已归档，请核对并登记本次到账金额。','收款已登记','已完成'],
 ['1265','Linden Studio','青岛','汉堡','sea',27840,'2027.02.05','运输中','查看进度','藤编扶手椅',480],
 ['1264','Field & Form','广州','新加坡','air',8640,'2027.01.06','备货中','查看订单','黄铜灯座',360],
 ['1263','Cove Atelier','厦门','悉尼','sea',15600,'2026.12.24','已完成','查看档案','陶瓷花器',1200],
 ['1262','Lark & Co.','宁波','洛杉矶','sea',36720,'2027.01.22','运输中','查看进度','收纳柜',360],
 ['1261','Aster Supply','杭州','法兰克福','air',9240,'2026.12.19','已完成','查看档案','精密接头',440],
 ['1260','Bluepine Home','天津','温哥华','sea',22440,'2026.12.17','已完成','查看档案','餐桌椅',330]
];
const orders=source.map(([id,name,from,to,mode,price,date,stage,action,goods,qty,note,result,after],i)=>({
 id,name,from,to,mode,price,date,stage,action,goods,qty,note,result,after,
 created:['2026.12.24','2026.12.26','2026.12.04','2026.12.08','2026.12.19','2026.11.08','2026.11.27','2026.12.03','2026.11.02'][i]
}));
const isPhoneShowcase=new URLSearchParams(location.search).get('phone')==='1';
const storagePrefix=isPhoneShowcase?'tide-night-24-phone-':'tide-night-24-';
if(isPhoneShowcase)document.documentElement.classList.add('phone-showcase');
const memoryStore=new Map();
const safeStore={
 get(key,fallback){
   if(memoryStore.has(key))return memoryStore.get(key);
   try{return JSON.parse(localStorage.getItem(storagePrefix+key))??fallback}catch{return fallback}
 },
 put(key,val){
   try{localStorage.setItem(storagePrefix+key,JSON.stringify(val));memoryStore.delete(key)}
   catch{memoryStore.set(key,val)}
 }
};
const symbols={solid:'剪影',line:'简线',original:'原版',wide:'横版'};
const themes={white:'素白',carbon:'墨黑',ocean:'海蓝'};
const config=safeStore.get('appearance',{});
let symbol=Object.hasOwn(symbols,config.symbol)?config.symbol:'solid';
let theme=Object.hasOwn(themes,config.theme)?config.theme:'white';
const current=safeStore.get('done',[]);
const done=new Set(Array.isArray(current)?current:[]);
function saved(changedId){
 if(changedId){
   const current=safeStore.get('done',null);
   if(Array.isArray(current)){
     const keep=done.has(changedId);
     done.clear();
     for(const id of current)if(id!==changedId&&orders.some(o=>o.id===id&&o.note))done.add(id);
     if(keep)done.add(changedId);
   }
 }
 safeStore.put('done',[...done]);
 updateNavigation();
}
const active=o=>o.note&&!done.has(o.id);
const stage=o=>done.has(o.id)&&o.after?o.after:o.stage;
const cat=o=>active(o)?'todo':stage(o)==='已完成'?'done':'doing';
const action=o=>done.has(o.id)?(cat(o)==='done'?'查看档案':'查看详情'):o.action;
const money=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
function amount(n){
 const [dollars,cents]=money(n).split('.');
 return `<span class="figures">${dollars}<span class="fraction">.${cents}</span></span>`;
}
const taskList=()=>orders.filter(active);
const route=o=>`<span class="route">${o.from}<span class="via" role="img" aria-label="${o.mode==='sea'?'海运':'空运'}">${icon(o.mode)}</span>${o.to}</span>`;
const number=(o,t=2)=>['IN','QT','SO'][t]+'-26'+o.id;
const stageHTML=o=>`<span class="stage" data-tone="${cat(o)}">${stage(o)}</span>`;
const isQuote=o=>o.id==='1267';
const recordId=o=>number(o,isQuote(o)?1:2);
const main=$('#main'),dialog=$('#popup');
function dress(){
 document.body.dataset.theme=design==='classic'?theme:'white';
 $('#brand').src='./'+symbol+'.svg';
 $('#favicon').href='./'+symbol+'.svg';
 $('meta[name="theme-color"]').content=design==='night'?'#090b0d':design==='classic'?{white:'#ffffff',carbon:'#121316',ocean:'#0a315a'}[theme]:'#ffffff';
 safeStore.put('appearance',{symbol,theme});
}
const defaults=()=>({tab:'all',mode:'all',period:'any',q:'',sort:null,asc:true});
const freshFilter=page=>page==='tasks'?{...defaults(),tab:'todo'}:defaults();
const filter={projects:defaults(),home:defaults(),archive:defaults(),tasks:freshFilter('tasks')};
const positions={};
let returnTarget=null;
if('scrollRestoration' in history)history.scrollRestoration='manual';
let here='home',origin='home',selected=null,doc=2,ver=2,noticeId;
const escapeHTML=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function cover(){
 const todo=taskList();
 return `<div class="cover"><div class="wrap"><div class="day"><span>${days}</span><span>星期日</span></div>
 <h1>${todo.length?`今天有 <em>${todo.length}</em> 项待办`:'今日待办已完成'}</h1>
 <p>${todo.length?`优先处理 · ${todo[0].name} 的${['提单草稿','新版报价','收款登记'][orders.indexOf(todo[0])]}`:'所有处理记录已同步到业务档案'}</p>
 ${todo.length?'<button class="btn" data-cmd="todos">查看待办</button>':'<a class="btn" href="#archive">查看业务档案</a>'}
 </div></div>`;
}
function tabs(){
 const f=filter[here];
 return Object.entries({all:'全部',todo:'待处理',doing:'进行中',done:'已完成'}).map(([key,label])=>`<button data-cmd="tab" data-id="${key}" aria-pressed="${f.tab===key}">${label}${key==='todo'?`<span class="count${design==='night'?' visually-hidden':''}">${taskList().length}</span>`:''}</button>`).join('');
}
function listing(){
 if(design==='night'){
   if(here==='projects')return projectList();
   return here==='canvas'?renderCanvas():ledgerHome();
 }
 const home=here==='home',f=filter[here];
 main.innerHTML=`${home?headCover():''}<div class="wrap shelf ${home?'':'archive'}">
 ${home?'':'<h1>业务档案</h1>'}
 <div class="section-title">${home?'<h2>近期业务</h2>':''}
 <div class="tabs" role="group" aria-label="业务状态">${tabs()}</div>
 <div class="controls"><label class="search">${icon('search')}<input type="search" placeholder="搜索客户、单号" aria-label="搜索客户、单号、城市或商品" value="${escapeHTML(f.q)}" id="query"></label>
 <label class="select">${icon('filter')}<select aria-label="运输方式" id="mode"><option value="all">运输方式</option><option value="sea">海运</option><option value="air">空运</option></select></label></div></div>
 ${design==='flight'?filterStrip():''}
 <div class="gridrow fields" ${design==='night'?'':'aria-hidden="true"'}>${buildColumns()}</div>
 <div id="rows" aria-live="polite"></div></div>`;
 $('#mode').value=f.mode;
 if(innerWidth<470)$('#query').placeholder=innerWidth<360?'搜索':'搜索业务';
 $('#query').addEventListener('input',e=>{f.q=e.target.value;rows()});
 $('#mode').addEventListener('change',e=>{f.mode=e.target.value;rows()});
 rows();
}
function filtered(f){
 const q=f.q.trim().toLowerCase();
 return orders.filter(o=>(f.tab==='all'||cat(o)===f.tab)&&(f.mode==='all'||f.mode===o.mode)&&
 [o.name,o.from,o.to,o.goods,number(o,0),number(o,1),recordId(o)].some(x=>x.toLowerCase().includes(q)));
}
function rows(){
 if(design==='night')return ledgerRows();
 const f=filter[here],all=filtered(f),more=here==='home'&&f.tab==='all'&&!f.q&&f.mode==='all';
 const visible=sortRows(more?all.slice(0,6):all,f);
 $('#rows').innerHTML=visible.length?`<div class="entries">${visible.map(o=>`<a class="gridrow record" data-record="${o.id}" href="#record/${o.id}">
 <span class="customer">${cargoIcon(o)}<span><strong>${o.name}</strong><bdi>${recordId(o)}</bdi></span></span>
 ${route(o)}<span class="cash">${amount(o.price)}</span><span class="deadline">${o.date}</span>
 ${stageHTML(o)}<span class="next">${action(o)}</span></a>`).join('')}</div>
 <div class="endline"><span>${more?'最近 '+visible.length+' 笔':'共 '+visible.length+' 笔业务'}</span>${here==='home'?'<a href="#archive" class="textlink">全部业务档案</a>':''}</div>`:
 `<div class="empty"><p>${f.tab==='todo'&&!taskList().length?'今日待办已完成':'没有符合条件的业务'}</p><button data-cmd="clear" class="textlink">查看全部业务</button></div>`;
}
const fields=(data,cls='attr')=>`<dl class="${cls}">${data.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
function headAction(o){
 if(!active(o))return `<div class="small due">交货日期　${o.date}</div>`;
 if(isQuote(o)&&(doc!==1||ver!==2))
  return '<button class="btn" data-cmd="latest">查看 V2 报价</button>';
 return `<button class="btn" data-cmd="verify">${isQuote(o)?'确认 V2 报价':o.action}</button>`;
}
function record(){
 if(design==='night')return openDossier();
 const o=selected,quote=isQuote(o);
 const steps=quote?['来源询盘','客户报价']:['来源询盘','成交报价','销售订单'];
 const originTitle=pageNames[origin];
 const priceTitle=quote?done.has(o.id)?'已确认报价 · V2':'最新报价 · V2':'订单金额';
 main.innerHTML=`<div class="wrap">
 <div class="crumbs"><a href="#${origin}" aria-label="返回${originTitle}">${originTitle}</a><span aria-hidden="true">/</span>${quote?'报价':'订单'}
 <button class="copy-id" data-cmd="copy" aria-label="复制单号 ${recordId(o)}" title="复制单号"><bdi>${recordId(o)}</bdi>${icon('copy')}</button></div>
 <section class="brief"><div>${stageHTML(o)}<h1 tabindex="-1">${o.name}</h1>${route(o)}</div>
 <div class="brief-main"><div class="total"><span class="price-title">${priceTitle}</span><small>USD</small><strong>${amount(o.price)}</strong></div>
 <div id="act">${headAction(o)}</div></div></section>
 <div class="info"><aside><h2>业务轨迹</h2><ol class="trail" aria-label="业务轨迹">${steps.map((s,i)=>`<li><button data-cmd="document" data-id="${i}" aria-pressed="${i===doc}"><strong>${s}</strong><bdi>${number(o,i)}</bdi></button></li>`).join('')}</ol></aside>
 <section id="document" aria-live="polite"></section></div></div>`;
 recordDesign(o);
 documentPanel();
}
function quoteView(o){
 const latest=o.price,delta=o.qty*2,first=latest+delta;
 const label=isQuote(o)?done.has(o.id)?'已确认':'最新报价':'成交报价';
 return `<div class="comparison">
 <div class="compare-context">${o.goods}<span>${o.qty.toLocaleString('en-US')} 件</span><span>USD</span></div>
 <table aria-label="报价版本对比，金额单位为美元"><thead><tr><th scope="col">项目</th><th scope="col">V1 <small>初次报价</small></th><th scope="col">V2 <small>${label}</small></th></tr></thead>
 <tbody><tr><th scope="row">单价</th><td>${amount(first/o.qty)}</td><td>${amount(latest/o.qty)}</td></tr>
 <tr><th scope="row">总额</th><td>${amount(first)}</td><td>${amount(latest)}</td></tr></tbody></table>
 <div class="change"><span>每件下调 USD 2.00</span><strong>总额减少 <span>USD ${amount(delta)}</span></strong></div></div>`;
}
function versionControl(){
 return `<div class="version" role="group" aria-label="报价版本">${[[1,'V1'],[2,'V2'],[0,'对比']].map(([v,title])=>`<button data-cmd="version" data-id="${v}" aria-pressed="${v===ver}">${title}</button>`).join('')}</div>`;
}
function selectDoc(index,version=2,focusVersion=false){
 doc=index;ver=version;
 $$('.trail button').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.id)===doc)));
 documentPanel();
 const state=currentDoc();
 const url=new URL(location.href);
 url.hash='record/'+selected.id+'/'+state;
 replaceLocation(url);
 rememberRecord();updateNavigation();
 const panel=$('#document');
 if(focusVersion) $('.version [aria-pressed="true"]')?.focus({preventScroll:true});
 else if(!document.activeElement.closest('.trail'))panel.querySelector('h2').focus({preventScroll:true});
 const r=panel.getBoundingClientRect(), mast=mastHeight();
 if(r.bottom>innerHeight-10||r.top<mast){
  const move=r.top<mast?r.top-mast-14:Math.min(r.top-mast-14,r.bottom-innerHeight+24);
  if(move>0||r.top<mast)window.scrollBy({top:move,behavior:motionOK()?'smooth':'instant'});
 }
}
const motionOK=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;
function documentPanel(){
 if(design==='night')return dossierPanel();
 const o=selected;
 const quotation=doc===1;
 const price=quotation&&ver===1?o.price+o.qty*2:o.price;
 const mainFields=[['客户',o.name],['商品',o.goods],['数量',o.qty.toLocaleString('en-US')+' 件'],['交货日期',o.date]];
 const more=doc===0?[['运输方式',o.mode==='sea'?'海运':'空运'],['目的地',o.to]]:
 [['单价','USD '+money(price/o.qty)],['总额','USD '+money(price)]];
 const compare=quotation&&ver===0;
 const tag=quotation?versionControl():`<span class="with-icon">${icon('lock')}${doc===2?'引用报价 V2':'原始询盘'}</span>`;
 const progress=o.stage==='运输中'&&doc===2?(o.id==='1265'?'2026.12.20 已从青岛离港，预计 2027.02.01 抵达汉堡。':'2026.12.21 已从宁波离港，预计 2027.01.15 抵达洛杉矶。'):'';
 const note=doc===0?'这份询盘是后续报价的来源。':quotation?(ver===1?'V1 是历史报价，最新版本为 V2。':`${isQuote(o)?(done.has(o.id)?'已确认':'待确认'):'成交采用'} V2，较初次报价减少 USD ${money(o.qty*2)}。`):`${o.created} 创建，引用报价 V2。`;
 const label=doc===0?'查看报价':quotation?(isQuote(o)?'查看来源询盘':'查看成交快照'):'查看成交快照';
 const compareLink=doc===2?`<button class="textlink compare-link" data-cmd="compare">${icon('compare')}对比报价</button>`:'';
 const nextLink=doc===0||isQuote(o)?`<button class="textlink" data-cmd="document" data-id="${doc===0?1:0}">${label}</button>`:`<button class="textlink" data-cmd="snapshot">${label}</button>`;
 $('#document').innerHTML=`<div class="linehead"><h2 tabindex="-1">${compare?'报价对比':['原始需求','报价明细','订单明细'][doc]}</h2>${tag}</div>
 <div class="paper">${compare?quoteView(o):fields([...mainFields,...more])}
 <div class="snap">${compare?'':`<p class="small">${progress||note}</p>`}<div class="doc-links">${compareLink}${nextLink}</div></div>
 ${design!=='night'&&done.has(o.id)?`<div class="line with-icon receipt">${icon('check')}${o.result}<button data-cmd="undo" class="textlink">撤回</button></div>`:''}</div>`;
 if(isQuote(o))$('#act').innerHTML=headAction(o);
}
function captureList(){
 const rows=$$('.entries .record');
 const match=rows.find(r=>r.dataset.record===returnTarget)||rows.find(r=>r.getBoundingClientRect().top>=mastHeight());
 positions[here]={top:scrollY,anchor:match?.dataset.record,y:match?.getBoundingClientRect().top,focus:returnTarget};
 returnTarget=null;
}
function resumeList(){
 const pos=positions[here];
 if(!pos)return;
 const row=$('.entries [data-record="'+pos.anchor+'"]');
 if(row&&pos.top>0){
  const y=Math.min(innerHeight-row.offsetHeight-8,Math.max(mastHeight()+4,pos.y));
  window.scrollBy(0,row.getBoundingClientRect().top-y);
 }else window.scrollTo(0,pos.top);
 if(pos.focus&&row&&pos.focus===pos.anchor){
  (row.querySelector('.row-link')||row).focus({preventScroll:true});
  row.classList.add('revisited');
 }
}
// Explicit links still open the dossier, workspace or V2.7 diagram directly.
function entryHash(){
 if(location.hash)return location.hash;
 return design==='night'&&(!location.search||location.search==='?style=night')?'#projects':'#home';
}
function show(){
 rememberProjectPosition();
 closeNavigation(false);
 closeCanvas();
 hideNotice();
 if(dialog.open)dialog.close();
 
 const previous=here,parts=entryHash().slice(1).split('/');
 const next=parts[0]==='record'?orders.find(o=>o.id===parts[1]):null;
 const back=previous==='record'&&!next;
 if(!['record','canvas','projects'].includes(previous)&&next)captureList();
 selected=next;
 here=selected?'record':Object.hasOwn(pageNames,parts[0])?parts[0]:'home';
 if(design!=='night'&&['tasks','canvas','projects'].includes(here))here='home';
 document.body.dataset.view=here;
 if(selected){
  if(previous!=='record')origin=previous;
  const choice=parts[2];
  doc=choice==='inquiry'?0:isQuote(selected)||['v1','v2','compare'].includes(choice)?1:2;
  ver=choice==='compare'?0:choice==='v1'?1:2;
  record();
 }else listing();
 document.title=(selected?selected.name:pageNames[here])+' · 潮汐';
 rememberRecord();updateNavigation();
 if(back&&here===origin&&!['canvas','projects'].includes(here))resumeList();
 else window.scrollTo(0,0);
 if(selected){
  $('.brief h1').focus({preventScroll:true});
  if(design!=='night' && doc===1 && ver===0)$('#document').scrollIntoView({block:'nearest'});
  
 }

 const url=new URL(location.href);
 if(url.searchParams.has('style')&&url.searchParams.get('style')!==design){
  url.searchParams.set('style',design);replaceLocation(url);
 }
 if(location.hash==='#logo'){replaceLocation('#home');looks()}
}
async function copyNumber(button){
 const id=button.dataset.number||recordId(selected);
 try{
  await navigator.clipboard.writeText(id);
  button.innerHTML=`<bdi>${id}</bdi>${icon('check')}`;
  toast('已复制 '+id);
  setTimeout(()=>{if(button.isConnected)button.innerHTML=`<bdi>${id}</bdi>${icon('copy')}`},1600);
 }catch{
  const range=document.createRange();range.selectNodeContents(button.querySelector('bdi'));
  const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
  toast('已选中单号，请手动复制');
 }
}
function pop(title,content,type=''){
 closeNavigation(false);
 if(design==='night')hideNotice();
 dialog.className=type;
 dialog.innerHTML=`<div class="pop-head"><h2 id="pop-title">${title}</h2><button class="iconbtn" data-cmd="close" aria-label="关闭">${icon('close')}</button></div><div class="pop-body">${content}</div>`;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
function looks(){
 const options=(items,what,choice)=>Object.entries(items).map(([key,label])=>`<button data-cmd="${what}" data-id="${key}" aria-pressed="${key===choice}">${what==='mark'?`<img src="./${key}.svg" alt="">`:`<span class="${key}"><img src="./${symbol}.svg" alt=""></span>`}${label}</button>`).join('');
 pop('外观',`<div class="proof"><span><img src="./${symbol}.svg" alt="${symbols[symbol]}标志"></span><span><img src="./${symbol}.svg" alt=""></span></div>
 <h3>标志</h3><div class="marks">${options(symbols,'mark',symbol)}</div>
 ${design==='classic'?`<h3>页头</h3><div class="themes">${options(themes,'theme',theme)}</div>`:'<button class="textlink" data-cmd="styles">切换整套设计</button>'}
 <div class="pop-bottom"><a class="textlink" id="getlogo" download="潮汐-${symbols[symbol]}.svg" href="./${symbol}.svg">下载标志 SVG</a><button class="btn" data-cmd="close">完成</button></div>`,'appearance');
}
function pick(what,k){
 if(what==='mark')symbol=k;else theme=k;
 dress();updateNavigation();
 $$('.proof img,.themes img').forEach(img=>img.src='./'+symbol+'.svg');
 $('.proof img').alt=symbols[symbol]+'标志';
 $$('#popup [data-cmd="'+what+'"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===k)));
 $('#getlogo').href='./'+symbol+'.svg';$('#getlogo').download='潮汐-'+symbols[symbol]+'.svg';
}
function toast(t,undo=false){
 const n=$('.notice');clearTimeout(noticeId);n.textContent=t;
 if(undo)n.insertAdjacentHTML('beforeend','<button data-cmd="undo">撤回</button>');
 n.hidden=false;
 noticeId=setTimeout(()=>{n.hidden=true},undo?4800:2400);
}
function verify(){
 const o=selected;
 if(isQuote(o)&&(doc!==1||ver!==2)){selectDoc(1,2,true);return}
 const common=[['客户',o.name],['货物',o.goods+' · '+o.qty+' 件']];
 const more=o.id==='1268'?[['装货港',o.from],['卸货港',o.to],['对应订单',recordId(o)]]:
 isQuote(o)?[['报价版本','V2'],['单价','USD '+money(o.price/o.qty)],['报价总额','USD '+money(o.price)]]:
 [['对应订单',recordId(o)],['应收金额','USD '+money(o.price)],['本次到账','USD '+money(o.price)]];
 pop(o.action,`<p class="small">${o.note}</p>${fields([...common,...more],'checklist')}<div class="pop-bottom"><button class="textlink" data-cmd="close">取消</button><button class="btn" data-cmd="confirm">${o.id==='1268'?'核对无误':isQuote(o)?'确认 V2 报价':'确认全额到账'}</button></div>`);
}
function askReset(){
 pop('恢复初始待办',`<div class="pop-bottom"><button class="textlink" data-cmd="close">取消</button><button data-cmd="doreset" class="btn">恢复待办</button></div>`);
}
function about(){
 pop('使用帮助',`${design==='night'?'<h3>夜航工作台</h3><p class="small">点首图下方的任务名或左右滑动首图切换待办。电脑上按 / 搜索，点金额或交货日期可排序，再点两次恢复原顺序。</p>':''}<h3>切换外观</h3><p class="small">顶部可切换夜航、极白、凌空或原版。在夜航版或手机上，点右上角的方案名即可选择。进入「调整标志」可更换图形，原版还可单独设置页头颜色。点左上角的标志即可返回工作台。</p><h3>追溯一笔业务</h3><p class="small">打开订单，点「对比报价」查看两版单价与总额。成交快照保留当时确认的价格。点击顶部单号可以复制，点击左上方的工作台或业务档案可返回原来的列表位置。</p><h3>体验环境</h3><p class="small">当前业务日期为 2026 年 12 月 27 日。客户与订单均为虚构。外观和处理进度保存在当前浏览器，操作不会发送给客户或改动真实账目。</p><div class="pop-bottom"><button class="textlink" data-cmd="reset">恢复初始待办</button><button class="btn" data-cmd="close">知道了</button></div>`);
}
document.addEventListener('click',e=>{
 const row=e.target.closest('.record[data-record]');
 if(here!=='record'&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey)returnTarget=row?.dataset.record||null;
 const el=e.target.closest('[data-cmd]');
 if(!el)return;
 const {cmd,id}=el.dataset;
 if(cmd==='start'||cmd==='advance'){
  if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&e.button===0){
   featuredID=id;
   
  }
  return;
 }
 if(design==='night' && handleNight(cmd,id))return;
 if(handleEdition(cmd,id))return;
 switch(cmd){
  case 'appearance':looks();break;
  case 'mark':case 'theme':pick(cmd,id);break;
  case 'close':dialog.close();break;
  case 'about':about();break;
  case 'todos':
   pop('今日待办',taskList().map(o=>`<a href="#record/${o.id}" class="todo"><span><strong>${o.name}</strong><span class="small">${recordId(o)}　${o.to}</span></span><span class="next">${o.action}</span></a>`).join(''));break;
  case 'tab':
   filter[here].tab=id;$$('.tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b===el)));rows();break;
  case 'clear':filter[here]=freshFilter(here);listing();break;
  case 'copy':copyNumber(el);break;
  case 'document':selectDoc(Number(id));break;
  case 'version':selectDoc(1,Number(id),true);break;
  case 'latest':selectDoc(1,2,true);break;
  case 'compare':selectDoc(1,0,true);break;
  case 'snapshot':{
   const o=selected;
   pop('成交快照',`<p class="with-icon">${icon('lock')}已锁定 · ${o.created}</p>${fields([['订单',recordId(o)],['来源报价',number(o,1)+' · V2'],['客户',o.name],['金额','USD '+money(o.price)],['交货日期',o.date]],'checklist')}<div class="pop-bottom"><button data-cmd="price" class="textlink">查看来源报价</button><button data-cmd="close" class="btn">完成</button></div>`);break;
  }
  case 'price':dialog.close();selectDoc(1,2,true);break;
  case 'verify':if(selected&&active(selected))verify();break;
  case 'confirm':
   if(!selected||!active(selected)||(isQuote(selected)&&(doc!==1||ver!==2)))break;
   done.add(selected.id);saved(selected.id);dialog.close();record();toast(selected.result,true);break;
  case 'undo':if(selected){done.delete(selected.id);saved(selected.id);record();toast('已恢复为待处理')}break;
  case 'reset':
   askReset();break;
  case 'doreset':
   done.clear();featuredID=null;saved();filter.home=defaults();filter.archive=defaults();show();toast('已恢复 3 项待办');break;
 }
});
dialog.addEventListener('click',e=>{
 if(e.target!==dialog)return;
 const r=dialog.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
});
window.addEventListener('hashchange',event=>{
 if(!event.newURL||new URL(event.newURL).hash===location.hash)onRouteChange();
});
$('.brand').addEventListener('click',()=>{filter.home=defaults();delete positions.home;if(here==='home')show()});
