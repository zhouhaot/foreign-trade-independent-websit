'use strict';
// Optional browser tools use the same session, search and route handlers as the menu.
// No tool submits, confirms, reverts, exports or resets a transaction.
(()=>{
 if(isMenuStudio||isPhoneShowcase||window.top!==window)return;
 let registry;
 try{registry=document.modelContext}catch{return}
 if(typeof registry?.registerTool!=='function'||typeof AbortController!=='function')return;
 const versionNames=['v1','v2','compare'];
 const reference=/^(?:IN|QT|SO)-\d{6}$/;
 let lifetime,opening=false;

 function workspace(){
   const view={layout:navLayout,page:here,menu:navLayer||null,dialog:dialog.open,
     tasks:taskList().map(o=>({number:recordId(o),customer:o.name,action:o.action}))};
   if(selected){
     const detail=documentState(selected);
     view.document={customer:selected.name,...detail,currency:'USD'};
     if(detail.version==='compare')view.document.totals={v1:quoteBase(selected),v2:selected.price};
   }else{
     view.visible=visibleRecords(filter[here]).result.map(recordId);
     view.compact=compact;
   }
   return view;
 }
 function search({query}){
   return lookup(query).map(({o,num,label,url})=>({
     number:num,kind:label,customer:o.name,goods:o.goods,from:o.from,to:o.to,
     status:stage(o),path:url
   }));
 }
 function editable(){
   if(opening||dialog.open||navPanel.open)throw Error('Finish the open dialog or menu first.');
 }
 async function openRecord({number:code,version}){
   editable();
   if(version&&!code.startsWith('QT-'))throw Error('Only a quote has versions.');
   const hit=lookup(code).find(row=>row.num===code);
   if(!hit)throw Error('Unknown document number.');
   const path=version?recordLink(hit.o)+'/'+version:hit.url;
   opening=true;
   try{
     if(location.hash!==path){
       // Wait for hashchange, after the normal route handler has painted the document.
       await new Promise((resolve,reject)=>{
         const timer=setTimeout(()=>{cleanup();reject(Error('Navigation timed out.'))},2000);
         function cleanup(){clearTimeout(timer);window.removeEventListener('hashchange',ready)}
         function ready(){cleanup();resolve()}
         window.addEventListener('hashchange',ready);
         skipEffect=true;
         navigateTo(path);
       });
     }else navigateTo(path);
     if(selected!==hit.o||number(selected,doc)!==code||version&&currentDoc()!==version)
       throw Error('The active document changed during navigation.');
     return workspace();
   }finally{opening=false}
 }
 function setMenu({layout}){
   editable();
   selectLayout(layout);
   return workspace();
 }
 function tool(name,description,properties,required,readOnlyHint,action){
   const inputSchema={type:'object',properties,required,additionalProperties:false};
   return {name,description,inputSchema,annotations:{readOnlyHint},
     async execute(input){
       if(lifetime?.signal.aborted||design!=='night')throw Error('The night workspace is not active.');
       if(!input||typeof input!=='object'||Array.isArray(input)||required.some(k=>!Object.hasOwn(input,k)))throw TypeError('Invalid input.');
       const values={};
       for(const [key,value] of Object.entries(input)){
         if(!Object.hasOwn(properties,key))throw TypeError('Unexpected parameter.');
         const rule=properties[key];
         if(typeof value!=='string'||!value.trim()||value.length>(rule.maxLength||80)||
           (rule.enum&&!rule.enum.includes(value))||(rule.pattern&&!new RegExp(rule.pattern).test(value)))throw TypeError('Invalid '+key+'.');
         values[key]=value;
       }
       return action(values);
     }};
 }
 const string={type:'string',minLength:1,maxLength:80};
 const tools=[
  tool('tide_get_workspace','Read active menu, pending tasks and visible records or the current document, including version and totals in USD.',{},[],true,workspace),
  tool('tide_find_records','Find demo documents by customer, number, route or goods without changing the screen.',{query:string},['query'],true,search),
  tool('tide_open_document','Display an exact IN, QT or SO document. Only QT supports v1, v2 or compare. No transaction is confirmed.',{
    number:{type:'string',pattern:reference.source},version:{type:'string',enum:versionNames}
  },['number'],false,openRecord),
  tool('tide_set_navigation','Select top navigation, side navigation or document tabs. Saves the layout in the current browser only.',{
    layout:{type:'string',enum:Object.keys(navLayouts)}
  },['layout'],false,setMenu)
 ];
 const report=err=>console.warn('Optional workspace registration failed.',err?.name);
 function start(){
   if(lifetime&&!lifetime.signal.aborted)return;
   lifetime=new AbortController();
   for(const spec of tools){
     try{Promise.resolve(registry.registerTool(spec,{signal:lifetime.signal})).catch(report)}
     catch(err){report(err)}
   }
 }
 window.addEventListener('pagehide',()=>lifetime?.abort());
 window.addEventListener('pageshow',e=>{if(e.persisted)start()});
 start();
})();
