const {JSDOM,VirtualConsole}=require('jsdom');
const {transform}=require('lightningcss');
const fs=require('fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const file=require('node:path').resolve(process.argv[2]||'release/navigation-compare.html');
const vc=new VirtualConsole(),errors=[],pages=[],windows=[];
vc.on('jsdomError',e=>errors.push(e.message.slice(0,300)));
const observe=(w,s)=>{const node=w.document.querySelector(s);assert.ok(node,'missing '+s);return node};
const click=(w,s)=>observe(w,s).click();
// A route can cross two message queues before hashchange. Wait for all three
// results instead of assuming the machines running the test have the same speed.
async function until(predicate,step){
 const stop=Date.now()+2500;
 while(!predicate()){
   assert.ok(Date.now()<stop,'No response to '+step);
   await new Promise(resolve=>setTimeout(resolve,8));
 }
}
const allText=(s,expected)=>until(()=>windows.every(w=>w.document.querySelector(s)?.textContent===expected),s+' = '+expected);
function mocks(w){
 Object.assign(w,{innerWidth:1340,innerHeight:770,matchMedia(){return {matches:false}},scrollTo(){},scrollBy(){}});
 w.HTMLElement.prototype.scrollIntoView=function(){};
 w.HTMLDialogElement.prototype.show=w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.HTMLDialogElement.prototype.close=function(){this.open=false};
 Object.defineProperty(w.HTMLElement.prototype,'clientWidth',{get(){return this.closest('#side')?222:1060}});
 Object.defineProperty(w.HTMLElement.prototype,'clientHeight',{get(){return this.closest('#side')?652:300}});
}
async function test(){
 const board=new JSDOM(fs.readFileSync(file,'utf8'),{url:pathToFileURL(file).href,runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,beforeParse(w){
  mocks(w);
  w.Blob=class{constructor(parts,type){this.html=parts[0];this.type=type.type}};
  w.URL.createObjectURL=b=>{pages.push(b.html);return 'blob:null/25581b6e-b2e6-40a9-aaef-a235ad388fa'+pages.length};
 }});
 const p=board.window;
 assert.equal(pages.length,3);
 assert.deepEqual(transform({filename:'board.css',code:Buffer.from(observe(p,'style').textContent)}).warnings,[]);
 const frames=Array.from(p.document.querySelectorAll('iframe'));
 const send=(target,source,data)=>target.dispatchEvent(new target.MessageEvent('message',{source,data}));
 const signals=[];
 for(const [i,frame] of frames.entries()){
  const child=new JSDOM(pages[i],{url:frame.src,runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,beforeParse(w){
   mocks(w);
   w.postMessage=(data)=>{if(data.op==='ready')return;setTimeout(()=>send(p,frame.contentWindow,data),0)};
   frame.contentWindow.postMessage=data=>{signals.push([i,data.op]);setTimeout(()=>send(w,w.parent,data),0)};
  }});
  windows.push(child.window);
 }
 for(const frame of frames)send(p,frame.contentWindow,{type:'night-report',op:'ready'});
 await until(()=>windows[0].document.querySelector('#main').inert===true,'sidebar clipping');
 assert.deepEqual(errors,[]);
 assert.deepEqual(windows.map(w=>w.document.body.dataset.nav),['side','top','tabs']);
 assert.equal(observe(windows[0],'#main').inert,true);
 assert.equal(observe(windows[1],'#main').inert,false);
 for(const w of windows)assert.equal(observe(w,'h1').textContent,'Northbay Living');
 click(p,'button[data-route="record/1267/compare"]');await allText('#document h2','报价对比');
 click(windows[2],'[data-cmd=version][data-id="1"]');await allText('.row-total','USD 13,680.00');
 click(p,'button[data-route=archive]');await until(()=>windows.every(w=>w.document.querySelectorAll('tr.record').length===9),'nine records');
 click(windows[0],'#sideLinks a[href="#record/1268"]');await allText('#document h2','订单明细');
 click(windows[1],'#act .btn');click(windows[1],'[data-cmd=approve]');await allText('#primary .task-number','2');
 click(windows[0],'.change-layout');await until(()=>observe(p,'main').dataset.view==='side','show side');
 click(windows[0],'[data-layout-option=tabs]');await until(()=>observe(p,'main').dataset.view==='tabs','show tabs');
 click(p,'button[data-mode=all]');await until(()=>observe(p,'main').dataset.view==='all','show all');
 assert.deepEqual(errors,[]);assert.ok(signals.length<100,'No runaway message loop');
 console.log('All three embedded modes loaded. Shared navigation, quote history, task count, rail expansion and layout switching passed.',signals.length,'routed messages.');
 for(const win of windows)win.close();
 p.close();
}
test().catch(e=>{console.error(e.message.slice(0,300),e.stack.split('\n').slice(-4).join('\n'),errors);process.exit(1)})
