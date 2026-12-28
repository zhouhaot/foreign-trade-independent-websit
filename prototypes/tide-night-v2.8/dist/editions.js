/* Keep business state outside the presentation. Addressable themes share one dataset. */
const editions = {
  night:'夜航', snow:'极白', flight:'凌空', classic:'原版'
};
const requestedStyle = new URLSearchParams(location.search).get('style');
const knownStyle = name => Object.hasOwn(editions,name);
const nightRoute=/^#(?:canvas|projects|tasks)(?:$|\/)/.test(location.hash);
let design=nightRoute?'night':knownStyle(requestedStyle)?requestedStyle:safeStore.get('design','night');
if (!knownStyle(design)) design='night';
let featuredID = null;
const art = (o,decorative=false) => {
  const k=orders.indexOf(o);
  return `<span class="goods g${k%3}" style="--sheet:url('./img/cargo${1+Math.floor(k/3)}.webp')" ${decorative?'aria-hidden="true"':`role="img" aria-label="${o.goods}"`}></span>`;
};
function putDesign(){
 const b=document.body;
 b.classList.remove(...Object.keys(editions));
 b.classList.add(design);
 b.dataset.view=here;
 $('#choose-style').innerHTML=Object.entries(editions).map(([id,name])=>`<button type="button" data-cmd="design" data-id="${id}" aria-pressed="${id===design}">${name}</button>`).join('');
 $('#style-name').textContent=editions[design];
 safeStore.put('design',design);
 dress();
}
function changeDesign(id){
 if(!knownStyle(id))return;
 const viaDialog=dialog.open;
 if(viaDialog)dialog.close();
 const preserve=here==='record'?'#document':'.section-title';
 const lastTop=$(preserve)?.getBoundingClientRect().top;
 const follow=scrollY>60&&lastTop<100;
 if(design==='night'&&id!=='night'){
   for(const f of Object.values(filter)){f.period='any';f.sort=null}
 }
 closeNavigation(false);closeCanvas();
 design=id;hideNotice();
 const url=new URL(location.href);
 if(id!=='night'){
   if(['tasks','canvas','projects'].includes(origin))origin='archive';
   if(['tasks','canvas','projects'].includes(here)){here='home';url.hash='home';document.title='工作台 · 潮汐'}
 }
 url.searchParams.set('style',id);
 replaceLocation(url);
 putDesign();
 if(selected)record();else listing();
 rememberRecord();updateNavigation();
 if($('.quick-design').offsetWidth)$('.quick-design').focus({preventScroll:true});
 else $('#choose-style [aria-pressed="true"]').focus({preventScroll:true});
 if(follow&&$(preserve))window.scrollBy(0,$(preserve).getBoundingClientRect().top-lastTop);
 else if(selected&&doc===1&&ver===0)$('#document').scrollIntoView({block:'nearest'});
 else if(scrollY>0)window.scrollTo(0,0);
}
function chooseDesign(){
 pop('切换设计',`<div class="chooser">${Object.entries(editions).map(([id,title])=>`<button class="choice" data-cmd="design" data-id="${id}" aria-pressed="${id===design}"><span class="mini skin-${id}"></span><span><strong>${title}</strong></span>${id===design?icon('check'):''}</button>`).join('')}</div><div class="pop-bottom"><button class="textlink" data-cmd="appearance">调整标志</button><button class="textlink" data-cmd="about">使用帮助</button></div>`,'design-dialog');
}
function snowCover(){
 const all=taskList();
 if(!all.length)return `<section class="gallery"><div class="wrap"><div class="gallery-head"><h1>今日待办已完成</h1><a class="textlink" href="#archive">查看档案</a></div></div></section>`;
 return `<section class="gallery"><div class="wrap">
 <div class="gallery-head"><h1>今日待办</h1><button class="textlink" data-cmd="todos">查看全部 (${all.length})</button></div>
 <div class="products" style="--items:${all.length}">${all.map(o=>`<a class="item" href="#record/${o.id}">${art(o,true)}<div class="item-meta"><h2>${o.goods}</h2><p>${o.name}</p><span class="take">${o.action}</span></div></a>`).join('')}</div>
 </div></section>`;
}
function flightHero(){
 const count=taskList().length;
 return `<aside class="wing">
 <div class="wing-meta"><span class="airdate">${days}　星期日</span>
 <h1>${count?`<span>${count}</span> 项待办`:'全部完成'}</h1></div>
 <div class="wing-action">${count?`<button class="btn" data-cmd="todos">查看待办</button>`:'<a class="btn" href="#archive">查看档案</a>'}</div></aside>`;
}
function headCover(){
 
 if(design==='snow')return snowCover();
 if(design==='flight')return flightHero();
 return cover();
}
function filterStrip(){
 const f=filter[here];
 return `<div class="transport" role="group" aria-label="按运输方式筛选">${[['all','不限'],['sea','海运'],['air','空运']].map(([k,v])=>`<button data-cmd="mode" data-id="${k}" aria-pressed="${f.mode===k}">${k==='all'?'':icon(k)}${v}</button>`).join('')}</div>`;
}
function cargoIcon(o){
 return design==='snow'?art(o):'';
}
function recordDesign(o){
 if(design==='classic')return;
 const page=$('#main > .wrap');
 page.classList.add('dossier');
 const brief=$('.brief');
 if(design==='snow')brief.insertAdjacentHTML('afterbegin',art(o));

 if(design==='flight'){
   const panel=document.createElement('section');
   panel.className='wing record-wing '+o.mode;
   panel.append($('.crumbs'),brief);
   page.prepend(panel);
 }
}
function handleEdition(cmd,key){
 switch(cmd){
  case 'design':changeDesign(key);break;
  case 'styles':chooseDesign();break;
  
  case 'mode':
   filter[here].mode=key;
   $('#mode').value=key;
   $$('.transport button').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.id===key)));
   rows();break;
  default: return false;
 }
 return true;
}
function cycleShipment(direction){
 const list=$$('.pages button');
 if(list.length<2)return;
 const index=list.findIndex(el=>el.getAttribute('aria-pressed')==='true');
 list[(index+direction+list.length)%list.length].click();
}
main.addEventListener('keydown',e=>{
 if(!e.target.closest('.pages')||!['ArrowLeft','ArrowRight'].includes(e.key))return;
 e.preventDefault();cycleShipment(e.key==='ArrowLeft'?-1:1);
});
let swipe=null;
main.addEventListener('touchstart',e=>{
 swipe=e.touches.length===1&&e.target.closest('#feature')&&!e.target.closest('a,button')?e.touches[0]:null;
},{passive:true});
main.addEventListener('touchend',e=>{
 if(!swipe||!e.changedTouches.length)return;
 const dx=e.changedTouches[0].clientX-swipe.clientX,dy=e.changedTouches[0].clientY-swipe.clientY;
 swipe=null;
 if(Math.abs(dx)>50&&Math.abs(dx)>2*Math.abs(dy))cycleShipment(dx<0?1:-1);
},{passive:true});
$$('[data-icon]').forEach(x=>x.innerHTML=icon(x.dataset.icon));
putDesign();
initNavigation();
show();
