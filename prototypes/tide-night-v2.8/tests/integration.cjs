// Load the unmodified HTML and its ordered resources in jsdom. No network or browser required.
'use strict';
const {JSDOM,ResourceLoader,VirtualConsole}=require('jsdom');
const {transform}=require('lightningcss');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const dist=path.resolve(__dirname,'../dist');
const origin='https://night.example.org';
const read=name=>fs.readFileSync(path.join(dist,name));
const errors=[],loaded=[];
const vc=new VirtualConsole();
vc.on('jsdomError',e=>errors.push(e.message.slice(0,320)));
const until=(win,name)=>new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(new Error('Expected '+name)),2500);
 win.addEventListener(name,()=>{clearTimeout(timer);resolve()},{once:true});
});
function mocks(w){
 Object.assign(w,{innerWidth:1300,innerHeight:980,scrollTo(){},scrollBy(){},matchMedia(q){return {matches:q.includes('680px')&&w.innerWidth<=680}}});
 w.HTMLElement.prototype.scrollIntoView=function(){};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
 Object.defineProperty(w.HTMLElement.prototype,'clientWidth',{get(){return w.innerWidth<=680?w.innerWidth:354}});
}
class Local extends ResourceLoader{
 fetch(uri,options){
   const url=new URL(uri);
   assert.equal(url.origin,origin);
   const file=url.pathname.substring(1)||'index.html';
   assert.equal(path.relative(dist,path.join(dist,file)),file);
   loaded.push(file);
   if(options.element.localName==='iframe'){mocks(options.element.contentWindow);options.element.contentWindow.innerWidth=url.searchParams.has('studio')?1180:390;}
   return Promise.resolve(read(file));
 }
}
function checkCss(name,content){
 const r=transform({filename:name,code:content,analyzeDependencies:true});
 assert.deepEqual(r.warnings,[]);
 for(const dep of r.dependencies)assert.ok(read(dep.url).length>0,dep.url);
}
const task=id=>'[data-cmd="feature"][data-id="'+id+'"]';
const pause=()=>new Promise(resolve=>setTimeout(resolve,15));
const q=(w,s)=>{const node=w.document.querySelector(s);assert.ok(node,'missing '+s);return node};
const click=(w,s)=>q(w,s).click();
const value=(w,s)=>q(w,s).textContent;
async function test(){
 const options={url:origin+'/mobile.html',resources:new Local(),runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
   mocks(w);
   w.localStorage.setItem('tide-night-24-done','["1266"]');
   w.localStorage.setItem('tide-night-24-design','snow');
 }};
 const gallery=new JSDOM(read('mobile.html'),options);
 const top=gallery.window;
 await until(top,'load');
 assert.deepEqual(errors,[]);
 for(const name of fs.readdirSync(dist).filter(n=>n.endsWith('.css')))checkCss(name,read(name));
 checkCss('mobile.html',Buffer.from(value(top,'style')));
 for(const link of top.document.querySelectorAll('a,img,iframe,link')){
   const url=new URL(link.src||link.href);assert.equal(url.origin,origin);assert.ok(read(url.pathname.slice(1)).length>0);
 }
 const prop=key=>top.document.documentElement.style.getPropertyValue('--'+key);
 for(const [width,height] of [[390,844],[430,932],[360,800]]){
   click(top,'[data-width="'+width+'"]');
   assert.equal(prop('sw'),width+'px');assert.equal(prop('sh'),height+'px');assert.equal(prop('w'),'354px');
 }
 top.innerWidth=390;top.innerHeight=776;
 top.dispatchEvent(new top.Event('resize'));
 assert.equal(prop('scale'),'1');assert.equal(prop('sw'),'390px');
 for(const i of [2,3,1]){
   click(top,'nav button:nth-child('+i+')');q(top,'section:nth-child('+i+').chosen');
 }
 const [a,b,c]=Array.from(top.document.querySelectorAll('iframe'),x=>x.contentWindow);
 for(const w of [a,b,c])q(w,'html.phone-showcase body.night');
 await new Promise(resolve=>setTimeout(resolve,45));
 assert.deepEqual([a,b,c].map(w=>w.document.body.dataset.nav),['side','side','side']);
 assert.ok(q(b,'#navPanel').open);
 click(b,'#navPanel [data-nav=exit]');
 q(c,'#projectList[data-selected="1268"]');
 const openGraph=until(c,'hashchange');click(c,'[data-project-view=graph]');await openGraph;
 q(c,'#projectMap[data-scope="trade"]');
 q(c,'[data-pick="SH-261228"]');
 click(c,'[data-pick="PO-261218"]');
 q(c,'#projectMap[data-selection="PO-261218"]');
 q(c,'[data-node="pSH-261228"][data-emphasis="related"]');
 const toAll=until(c,'hashchange');click(c,'#allProjects');await toAll;
 click(c,'[data-pick="1267"]');
 q(c,'#projectMap[data-scope="all"][data-selection="1267"]');
 q(c,'#projectMap[data-orientation="vertical"]');
 click(c,'[data-port="1267"]');click(c,'[data-pick="1266"]');
 q(c,'.edge-name.manual[data-from="1267"][data-to="1266"]');
 click(c,'[data-link-action="undo"]');
 const toProject=until(c,'hashchange');click(c,'#mapScope');await toProject;
 q(c,'#projectMap[data-scope="1267"]');
 const toQuote=until(c,'hashchange');click(c,'[data-node=p1267]');await toQuote;
 assert.equal(value(a,'.tabs .count'),'3');assert.equal(value(b,'#document h2'),'订单明细');assert.equal(value(c,'#document h2'),'报价对比');
 assert.equal(top.localStorage.getItem('tide-night-24-design'),'snow');
 assert.equal(top.localStorage.getItem('tide-night-24-done'),'["1266"]');
 const query=q(a,'#query');query.value='宁波';query.focus();query.dispatchEvent(new a.Event('input',{bubbles:true}));
 click(b,'#act .btn');click(b,'[data-cmd=approve]');await pause();
 assert.equal(value(a,'.tabs .count'),'2');assert.equal(value(a,'h1'),'Aster Supply');
 assert.equal(q(a,'#query').value,'宁波');assert.equal(a.document.activeElement,q(a,'#query'));
 click(c,'#act .btn');click(c,'[data-cmd=approve]');await pause();
 assert.equal(value(a,'.tabs .count'),'1');assert.equal(value(a,'h1'),'Mori Works');
 click(b,'[data-cmd=undo-action]');await pause();
 assert.equal(value(a,'.tabs .count'),'2');
 assert.equal(top.localStorage.getItem('tide-night-24-done'),'["1266"]');
 assert.deepEqual(JSON.parse(top.localStorage.getItem('tide-night-24-phone-done')),['1267']);
 assert.deepEqual(errors,[]);
 console.log('Mobile preview loaded all three routes. Size controls, tabs, synchronized actions, preserved query, separate settings and resource checks passed.');
 top.close();
 const galleryPage=new JSDOM(read('compare.html'),{...options,url:origin+'/compare.html'});
 const compare=galleryPage.window;await until(compare,'load');
 checkCss('compare.html',Buffer.from(value(compare,'style')));
 const demos=Array.from(compare.document.querySelectorAll('iframe'),frame=>frame.contentWindow);
 assert.deepEqual(demos.map(win=>win.document.body.dataset.nav),['side','top','tabs']);
 // jsdom does not supply a message source. Supply the parent/child identities used by the page.
 const message=(receiver,sender,data)=>receiver.dispatchEvent(new receiver.MessageEvent('message',{data,source:sender,origin}));
 demos.forEach((win,i)=>{
  win.postMessage=data=>message(win,compare,data);
  win.addEventListener('hashchange',()=>message(compare,win,{type:'night-report',op:'route',arg:win.location.hash.slice(1)}));
  message(compare,win,{type:'night-report',op:'ready'});
  assert.equal(value(win,'#primary .task-number'),'3');
  assert.ok(win.document.body.classList.contains('night'));
 });
 click(compare,'[data-route="record/1267/compare"]');
 await pause();
 demos.forEach(win=>assert.equal(value(win,'#document h2'),'报价对比'));
 click(compare,'[data-route="archive"]');await pause();
 demos.forEach(win=>assert.equal(win.document.querySelectorAll('tr.record').length,9));
 click(demos[0],'#sideLinks a[href="#record/1268"]');
 await pause();await pause();
 demos.forEach(win=>assert.equal(value(win,'#document h2'),'订单明细'));
 click(demos[1],'#act .btn');click(demos[1],'#popup [data-cmd=approve]');
 assert.equal(compare.localStorage.getItem('tide-night-24-done'),'["1266"]');
 assert.equal(compare.localStorage.getItem('tide-night-24-design'),'snow');
 assert.deepEqual(errors,[]);
 compare.close();
 console.log('Hosted comparison markup, CSS, isolated data, simulated cross-frame commands and URL changes passed.');
 const packed=process.argv[2];
 for(const file of [null,...(packed?[packed]:[])]){
   const opts={...options,beforeParse:mocks,url:file?pathToFileURL(path.resolve(file)).href:origin+'/'};
   if(file)delete opts.resources;
   const app=new JSDOM(file?fs.readFileSync(file):read('index.html'),opts);
   const w=app.window;await until(w,'load');
   const go=async(s,hash)=>{const p=until(w,'hashchange');click(w,s);await p;assert.equal(w.location.hash,hash)};
   assert.equal(value(w,'h1'),'项目管理');
   q(w,'#projectList[data-selected="1268"]');
   assert.equal(w.document.querySelectorAll('.project-row').length,9);
   await go('[data-project-view=graph]','#canvas/trade/1268');
   q(w,'#projectMap[data-scope=trade][data-selection=""]');
   assert.equal(w.document.querySelectorAll('.trade-card').length,7);
   await go('nav a[href="#home"]','#home');
   assert.equal(value(w,'h1'),'Northbay Living');
   await go('.browse-record','#record/1268');
   assert.equal(value(w,'#document h2'),'订单明细');
   click(w,'[data-cmd=compare]');click(w,'[data-cmd=version][data-id="1"]');
   assert.ok(value(w,'.hero-price').includes('18,600.00'));assert.ok(value(w,'.row-total').includes('19,200.00'));
   await go('.dossier-crumb a','#home');
   click(w,task('1267'));await go('.scene-actions .btn','#record/1267/compare');
   assert.ok(value(w,'.saving').includes('1,200.00'));
   await go('nav a[href="#archive"]','#archive');
   await go('[data-record="1265"] .journey-cell','#record/1265');
   assert.ok(value(w,'#act').includes('汉堡'));
   const back=until(w,'hashchange');w.history.back();await back;
   assert.equal(w.location.hash,'#archive');assert.equal(w.document.querySelectorAll('tr.record').length,9);
   assert.deepEqual(errors,[]);
   console.log('Link activation, hash changes, back, latest and historical amount checks passed for',file?'offline HTML':'release');
   w.close();
 }
 console.log('Local resource requests',loaded.length);
}
test().catch(e=>{console.error(e);if(errors.length)console.error(errors);process.exit(1)});
