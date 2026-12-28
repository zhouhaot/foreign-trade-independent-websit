'use strict';
const {openPage,must,finish,packed}=require('./harness.cjs');
const assert=require('node:assert/strict');
const delay=ms=>new Promise(res=>setTimeout(res,ms));
async function exercise(width){
 const {w,doc,q,all,text,enter,click,key}=openPage('?nav=tabs&style=night#home',width);
 function current(target){
   const list=all('#railZone [aria-current]');
   must(list.length===1,'one and only one selected link for '+target);
   const a=list[0];
   must((a.dataset.page||a.hash.slice(1))===target,'destination '+target);
   must(doc.body.dataset.destination===target&&a.getAttribute('aria-current')==='page','DOM selection contract');
   const keys=all('#sideLinks a').map(el=>el.dataset.recordId);
   must(new Set(keys).size===keys.length,'no duplicate projects');
 }
 const route=async(fn,hash)=>{
   const pending=new Promise((resolve,reject)=>{
     const timeout=setTimeout(()=>reject(Error('Missing route '+hash)),2000);
     function reached(e){
       if(new URL(e.newURL).hash!==hash)return;
       w.removeEventListener('hashchange',reached);
       clearTimeout(timeout);resolve();
     }
     w.addEventListener('hashchange',reached);
   });
   fn();await pending;
   must(w.location.hash===hash,'route '+hash);
   must(!q('#navPanel').open,'drawer closed on route change');
 };
 const go=async(selector,hash)=>route(()=>click(selector),hash);
 const drawer=()=>{
   if(width<=960){
    click('.reveal-nav');
    must(q('#navPanel').open&&q('#navPanel #railZone'),'same menu moved into drawer');
    must(q('.reveal-nav').getAttribute('aria-expanded')==='true','drawer expanded');
   }
 };
 must(doc.body.dataset.nav==='side'&&!q('.change-layout,#handDock,#workspaceBar'),'only the sidebar');
 must(all('#primary .place').length===4&&text('.task-number')==='3','four destinations');
 must(!q('.pages bdi,#feature .eyebrow,.ledger kbd'),'lean home hierarchy');
 current('home');
 const press=(el,k,props={})=>el.dispatchEvent(new w.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true,...props}));
 const pointer=(type,x,id=5)=>{
    const e=new w.MouseEvent(type,{clientX:x,clientY:125,button:0,cancelable:true,bubbles:true});
    Object.defineProperty(e,'pointerId',{value:id});q('#railGrip').dispatchEvent(e);
 };
 enter('#query','Aster');
 if(width>960){
   const grip=q('#railGrip'),rail=()=>Number(grip.getAttribute('aria-valuenow'));
   must(grip.getAttribute('role')==='separator'&&rail()===244,'default width');
   pointer('pointerdown',244);pointer('pointermove',328);pointer('pointerup',328);
   must(rail()===328&&doc.body.style.getPropertyValue('--rail')==='328px','drag width');
   if(!packed)must(JSON.parse(w.localStorage.getItem('tide-night-24-sidebar')).width===328,'width persisted');
   pointer('pointerdown',328);pointer('pointermove',206);
   press(grip,'Escape');
   must(rail()===328&&!doc.documentElement.classList.contains('rail-moving'),'escape restores initial width');
   pointer('pointerdown',328);pointer('pointermove',102);pointer('pointercancel',102);
   must(rail()===328,'pointer cancellation');
   press(grip,'ArrowLeft');must(rail()===320,'8px step');
   press(grip,'ArrowRight',{shiftKey:true});must(rail()===352,'32px step');
   press(grip,'Home');must(rail()===204,'keyboard minimum');
   press(grip,'End');must(rail()===Math.min(448,width-728),'keyboard maximum');
   grip.dispatchEvent(new w.Event('dblclick',{bubbles:true}));must(rail()===244,'double click reset');
   click('[data-nav=settings]');enter('#railWidth','315');must(rail()===315,'precision setting');
   click('#popup .btn');current('home');
   click('.fold-nav');must(rail()===72&&doc.body.dataset.folded==='true','collapse');
   press(grip,'Enter');must(rail()===315,'restore individual width');
   w.innerWidth=966;w.dispatchEvent(new w.Event('resize'));must(rail()===238,'compact workspace budget');
   w.innerWidth=width;w.dispatchEvent(new w.Event('resize'));must(rail()===315,'preference recovered');
   must(q('#query').value==='Aster'&&all('.record').length===2,'filter preserved on resize');
 }else{
   drawer();current('home');
   const grip=q('#navPanel #railGrip'),rail=()=>Number(grip.getAttribute('aria-valuenow'));
   must(rail()===300,'initial drawer width');
   pointer('pointerdown',300);pointer('pointermove',252);pointer('pointerup',252);
   must(rail()===252&&doc.body.style.getPropertyValue('--rail')==='252px','drawer resizes');
   pointer('pointerdown',252);pointer('pointermove',170);
   must(rail()===220,'minimum drawer width');key('#navPanel','Escape');
   must(rail()===252&&q('#navPanel').open,'escape restores width before closing');
   key('#navPanel','Escape');must(doc.activeElement===q('.reveal-nav')&&q('#mast #railZone')&&q('#mast #railGrip'),'restore focus and menu');
   w.innerWidth=1440;w.dispatchEvent(new w.Event('resize'));must(rail()===244,'desktop and mobile preferences are independent');
   w.innerWidth=width;w.dispatchEvent(new w.Event('resize'));must(rail()===252,'recover mobile width');
 }
 drawer();await go('#primary [href="#tasks"]','#tasks');current('tasks');
 must(all('.record').length===3&&!q('.tabs'),'only pending business on the tasks page');
 click('[data-record="1268"] .act-now');click('[data-cmd=approve]');current('tasks');
 must(all('.record').length===2&&text('.task-number')==='2','live task data');
 click('[data-cmd=undo-action]');must(all('.record').length===3,'undo in task queue');
 await go('[data-record="1268"] a.row-link','#record/1268');current('record/1268');
 must(text('.dossier-crumb a')==='今日待办','return context');
 click('.star-link');current('record/1268');
 must(q('#sideLinks [aria-current]').closest('.rail-group').querySelector('h2').textContent==='最近查看','unpin migrates highlight');
 click('.star-link');current('record/1268');
 click('[data-cmd=compare]');click('[data-cmd=version][data-id="1"]');current('record/1268');
 must(q('#sideLinks [aria-current]').hash==='#record/1268/v1','exact quote retained');
 drawer();await go('#primary [href="#archive"]','#archive');current('archive');
 press(doc.body,'k',{ctrlKey:true});
 must(q('#navPanel').open&&doc.activeElement===q('#globalQuery'),'Ctrl K');
 enter('#globalQuery','SO-261267');must(!q('.search-hit'),'no false SO');
 enter('#globalQuery','Aster V1');must(all('.search-hit').length===2,'quote search');
 enter('#globalQuery','QT-261267 v1');
 await route(()=>key('#globalQuery','Enter'),'#record/1267/v1');current('record/1267');
 must(!q('#act [data-cmd=review]'),'V1 not confirmable');
 click('#act [data-cmd=latest]');current('record/1267');must(text('.row-total')==='USD 12,480.00','view V2');
 drawer();await go('#primary [href="#home"]','#home');current('home');
 must(q('#query').value==='Aster','return to home search');
 drawer();await go('#primary [data-page=projects]','#projects/1268');current('projects');
 must(q('#projectList').dataset.selected==='1268','sidebar opens project list');
 await go('[data-project-view=graph]','#canvas/trade/1268');current('projects');
 must(q('#projectMap').dataset.scope==='trade','sidebar opens the trade graph');
 await go('#allProjects','#canvas/all/1268');current('projects');
 must(q('#projectMap').dataset.scope==='all','sidebar opens the graph');
 click('[data-pick="1267"]');current('projects');
 await go('#mapScope','#canvas/1267');current('projects');
 await go('[data-node=dv1]','#record/1267/v1');current('record/1267');
 await go('.dossier-crumb>a','#canvas/1267');current('projects');
 drawer();await go('#primary [href="#home"]','#home');
 click('.quick-design');click('#popup [data-id=snow]');must(!doc.body.dataset.nav,'legacy appearance');
 click('.quick-design');click('#popup [data-id=night]');current('home');
}
(async()=>{
 for(const size of [1440,1120,960,390])await exercise(size);
 if(!packed){
   const remembered=openPage('#record/1267/v1',1480,{sidebar:{width:325,folded:true},stars:['1261','1267','1267'],recent:['1267','1261']});
   must(remembered.doc.body.dataset.folded==='true'&&remembered.all('#railZone [aria-current]').length===1,'stored compact rail');
   remembered.click('.fold-nav');
   must(remembered.doc.body.style.getPropertyValue('--rail')==='325px','saved preference');
   must(remembered.text('[data-page="record/1261"]').includes('1261'),'disambiguate customer names');
   const empty=openPage('#tasks',1024,{done:['1266','1267','1268']});
   must(empty.q('.task-number').hidden&&!empty.q('.record'),'no pending entries');
   empty.click('[data-cmd=reset]');empty.click('[data-cmd=doreset]');must(empty.all('.record').length===3,'task reset');
 }
 const mobile=openPage('?panel=drawer#record/1268',390);await delay(90);
 assert.ok(mobile.q('#navPanel[open] #railZone'));
 finish();
})().catch(e=>{console.error(e.stack);process.exitCode=1});
