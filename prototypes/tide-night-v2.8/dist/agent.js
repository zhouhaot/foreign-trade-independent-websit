'use strict';
// Optional browser tools use the same session, search and route handlers as the menu.
// No tool submits, confirms, reverts, exports or resets a transaction.
(()=>{
 if(isPhoneShowcase||window.top!==window)return;
 let registry;
 try{registry=document.modelContext}catch{return}
 if(typeof registry?.registerTool!=='function'||typeof AbortController!=='function')return;
 const versionNames=['v1','v2','compare'];
 const reference=/^(?:IN|QT|SO)-\d{6}$/;
 let lifetime,opening=false;

 function workspace(){
   const view={layout:'side',sidebar:railState(),page:here,menu:navLayer||null,dialog:dialog.open,
     tasks:taskList().map(o=>({number:recordId(o),customer:o.name,action:o.action}))};
   if(here==='projects'){
     view.projectView='list';view.project=$('#projectList').dataset.selected||null;
     view.visible=projectState.visible.map(id=>recordId(findOrder(id)));
     view.filters={...filter.projects};
   }else if(here==='canvas')view.map=mapView?.tradeId?tradeGraphData(mapView.tradeId,mapView.selection()):projectMapData();
   else if(selected){
     const detail=documentState(selected);
     view.document={customer:selected.name,...detail,currency:'USD'};
     if(detail.version==='compare')view.document.totals={v1:quoteBase(selected),v2:selected.price};
   }else{
     view.visible=visibleRecords(filter[here]).result.map(recordId);
     view.compact=compact;
   }
   if(mapView?.tradeId){view.projectView='graph';view.project=mapView.tradeId}
   return view;
 }
 function search({query}){
   return lookup(query).map(({o,num,label,url,status})=>({
     number:num,kind:label,customer:o.name,goods:o.goods,from:o.from,to:o.to,
     status:status||stage(o),path:url
   }));
 }
 function editable(){
   if(opening||dialog.open||navPanel.open||railDrag)throw Error('Finish the open dialog or menu first.');
 }
 async function openRecord({number:code,version}){
   editable();
   if(version&&!code.startsWith('QT-'))throw Error('Only a quote has versions.');
   const hit=lookup(code).find(row=>row.num===code);
   if(!hit)throw Error('Unknown document number.');
   const path=version?recordLink(hit.o)+'/'+version:hit.url;
   await openRoute(path);
   if(selected!==hit.o||number(selected,doc)!==code||version&&currentDoc()!==version)
     throw Error('The active document changed during navigation.');
   return workspace();
 }
 async function openRoute(path){
   opening=true;
   try{
     if(location.hash!==path){
       // Wait for hashchange, after the normal route handler has painted the document.
       await new Promise((resolve,reject)=>{
         const timer=setTimeout(()=>{cleanup();reject(Error('Navigation timed out.'))},2000);
         function cleanup(){clearTimeout(timer);window.removeEventListener('hashchange',ready)}
         function ready(e){
           if(location.hash!==path||(e.newURL&&new URL(e.newURL).hash!==path))return;
           cleanup();resolve();
         }
         window.addEventListener('hashchange',ready);
         skipEffect=true;
         navigateTo(path);
       });
     }else navigateTo(path);
   }finally{opening=false}
 }
 async function setProjectView({view,project}){
   editable();
   const id=project||currentProjectId();
   if(!id)throw Error('Choose a project first.');
   if(here==='projects'&&view==='list'&&projectState.visible.includes(id))selectProject(id,{reveal:true});
   else if(view==='graph'&&mapView?.tradeId===id)return workspace();
   else await openRoute(view==='list'?projectListURL(id):projectGraphURL(id));
   const result=workspace();
   if(result.projectView!==view||result.project!==id)throw Error('The requested project is no longer selected.');
   return result;
 }
 function setMenu({width,collapsed}){
   editable();
   if(useDrawer()&&collapsed!==undefined)throw Error('The mobile drawer only supports a width.');
   if(width===undefined&&collapsed===undefined)throw Error('Supply width or collapsed.');
   if(width!==undefined&&(width<availableBounds().min||width>widthLimit()))throw Error('Width is outside the supported range.');
   if(useDrawer())setDrawerWidth(width);else setRail(width??railWidth,collapsed??false);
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
         if(rule.type==='integer'){
           if(!Number.isInteger(value)||value<rule.minimum||value>rule.maximum)throw TypeError('Invalid width.');
         }else if(rule.type==='boolean'){
           if(typeof value!=='boolean')throw TypeError('Expected a boolean.');
         }else if(typeof value!=='string'||!value.trim()||value.length>(rule.maxLength||80)||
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
  tool('tide_set_navigation','Set the sidebar or mobile drawer width in CSS pixels. Check the current range in tide_get_workspace. Only the desktop sidebar can collapse.',{
    width:{type:'integer',minimum:railBounds.min,maximum:railBounds.max},collapsed:{type:'boolean'}
  },[],false,setMenu),
  tool('tide_set_project_view','Display the project list or trade graph for the current or specified project. Only changes the view and selection.',{
    view:{type:'string',enum:['list','graph']},project:{type:'string',enum:orders.map(o=>o.id)}
  },['view'],false,setProjectView),
  tool('tide_get_trade_graph','Read the selected project or a specified project with purchasing lines, shipment allocations, transport documents, receipts and manual references. Quantities are pieces. Money is in USD cents. No changes are made.',{
    project:{type:'string',enum:orders.map(o=>o.id)}
  },[],true,({project})=>{
     const id=project||currentProjectId();
     return tradeGraphData(id,id===mapView?.tradeId?mapView.selection():null);
  }),
  tool('tide_get_project_map','Read the project graph, its selected project and direct neighbors. Depends and repeat lead from the project to its prerequisite or reference. Shipment is a manual grouping. Customer and port matches are inferred. No business record is changed.',{
    project:{type:'string',enum:['all',...orders.map(o=>o.id)]}
  },[],true,({project})=>projectMapData(project||'all'))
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
