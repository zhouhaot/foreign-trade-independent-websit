const {JSDOM,VirtualConsole}=require('jsdom');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const release=path.resolve(__dirname,'../dist');
const packed=process.argv[2];
const html=fs.readFileSync(packed||path.join(release,'index.html'),'utf8');
const scripts=[...html.matchAll(/<script defer src="\.\/([^"]+)"/g)].map(m=>fs.readFileSync(path.join(release,m[1]),'utf8'));
const errors=[];
const sourceHtml=packed?html:html.replace(/<script defer src="[^"]+"><\/script>/g,'')
 .replace('</body>',()=>scripts.map(script=>'<script>'+script+'</script>').join('\n')+'</body>');
let checks=0, activeDOM=null;
function must(ok,msg){assert.ok(ok,msg);checks++}
function openPage(hash='',width=1200,initial={},setup){
 if(activeDOM)activeDOM.window.close();
 const virtualConsole=new VirtualConsole();
 virtualConsole.on('jsdomError',e=>errors.push(String(e).slice(0,240)));
 const base=packed?pathToFileURL(path.resolve(packed)).href:'https://night.example.org/';
 const d=new JSDOM(sourceHtml,{url:base+hash,virtualConsole,runScripts:'dangerously',pretendToBeVisual:true,
  beforeParse(w){
   setup?.(w);
   Object.assign(w,{innerWidth:width,innerHeight:800,scrollTo(){},scrollBy(){},matchMedia(){return {matches:false}}});
   w.HTMLElement.prototype.scrollIntoView=function(){};
   w.HTMLDialogElement.prototype.show=w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
   w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
   if(!packed)for(const [k,v] of Object.entries(initial))w.localStorage.setItem('tide-night-24-'+k,JSON.stringify(v));
  }});
 activeDOM=d;
 const w=d.window,doc=w.document;
 assert.deepEqual(errors,[]);
 const q=s=>doc.querySelector(s),all=s=>Array.from(doc.querySelectorAll(s));
 const text=s=>q(s)?.textContent.trim().replace(/\s+/g,' ');
 const click=s=>{const el=q(s);must(el,'missing element '+s);el.click()};
 const key=(s,k)=>q(s).dispatchEvent(new w.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}));
 const enter=(s,value)=>{let el=q(s);el.value=value;el.dispatchEvent(new w.Event('input',{bubbles:true}))};
 const goto=(p)=>{w.location.hash=p;w.dispatchEvent(new w.HashChangeEvent('hashchange'));};
 return {w,doc,q,all,text,click,key,enter,goto};
}
function finish(){
 if(activeDOM)activeDOM.window.close();
 assert.deepEqual(errors,[]);
 console.log(checks,'DOM checks passed. No measurements of rendered layout in this test.');
}
module.exports={openPage,must,finish,packed,errors};
