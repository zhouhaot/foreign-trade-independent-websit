'use strict';

// The editor stages a private draft. Only explicit saves affect browser storage.
(() => {
  const key = 'orbit.workbench.v1';
  const editor = $('editor'), form = $('editorForm'), fields = form.elements;
  const routeChoice = $('editRoute'), note = $('editMsg');
  const defaults = {
    version:1, brand:'潮汐', mark:'ORBIT', light:true, side:false, glass:32, selected:0,
    rows:orders.map(({id,name,contact,total,cur,day,pay,state})=>
      ({id,name,contact,total,cur,day,pay,state}))
  };
  let current = defaults, draft, committed = false;
  function requireValue(valid){
    if(!valid) throw new Error('请检查品牌、客户、金额及日期，或选择本站导出的有效备份。');
  }
  function label(value,max){
    requireValue(typeof value==='string' && value.trim().length>0 && value.length<=max &&
      !/[<>\u0000-\u001f\u007f]/.test(value));
    return value.trim();
  }
  function integer(n,min,max){
    requireValue(Number.isInteger(n) && n>=min && n<=max);
    return n;
  }
  // Rebuild the allowlisted fields. Backups cannot change port geometry or order IDs.
  function validate(data){
    requireValue(data?.version===1 && Array.isArray(data.rows) && data.rows.length===orders.length &&
      typeof data.side==='boolean' && typeof data.light==='boolean');
    const rows=data.rows.map((item,i)=>{
      requireValue(item?.id===orders[i].id && ['USD','EUR'].includes(item.cur) && item.total%5===0);
      return {id:item.id, name:label(item.name,32), contact:label(item.contact,20),
        total:integer(item.total,5,9999995), cur:item.cur, day:integer(item.day,1,31),
        pay:integer(item.pay,0,2), state:integer(item.state,0,2)};
    });
    return {version:1, brand:label(data.brand,8), mark:label(data.mark,12), glass:integer(data.glass,10,90),
      light:data.light, side:data.side, selected:integer(data.selected,0,orders.length-1), rows};
  }
  function appearance(config){
    $('brandName').textContent=config.brand;
    $('brandMark').textContent=config.mark;
    document.querySelector('.brand').setAttribute('aria-label',config.brand+'工作台');
    document.title=config.brand+' · 光幕｜外贸协同工作台';
    theme(config.light);
    const tint=config.light?'255 255 255':'20 41 69';
    document.body.style.setProperty('--pane','rgb('+tint+' / '+config.glass+'%)');
  }
  function apply(config){
    current=config;
    appearance(config);
    side=config.side;
    placeTools();
    config.rows.forEach((row,i)=>Object.assign(orders[i],row));
    renderRoutes();
    pick(config.selected);
    render();
  }
  function loadRow(){
    const row=draft.rows[draft.selected];
    routeChoice.value=String(draft.selected);
    fields.customer.value=row.name;
    for(const name of ['contact','day','total','cur','pay','state'])fields[name].value=row[name];
  }
  function loadDraft(data){
    draft=validate(data);
    for(const name of ['brand','mark','light','side','glass']) fields[name].value=String(draft[name]);
    $('glassValue').value=draft.glass+'%';
    loadRow();
    appearance(draft);
  }
  function readDraft(){
    if(!form.reportValidity())return false;
    const row=draft.rows[draft.selected];
    row.name=fields.customer.value;
    row.contact=fields.contact.value;
    row.cur=fields.cur.value;
    for(const name of ['day','total','pay','state'])row[name]=Number(fields[name].value);
    draft.brand=fields.brand.value;
    draft.mark=fields.mark.value;
    draft.glass=Number(fields.glass.value);
    draft.light=fields.light.value==='true';
    draft.side=fields.side.value==='true';
    try{draft=validate(draft);note.textContent='';return true}
    catch(error){note.textContent=error.message;return false}
  }
  orders.forEach((o,i)=>routeChoice.add(new Option(o.id+'　'+o.from+' → '+o.to,String(i))));
  routeChoice.onchange=()=>{
    const next=Number(routeChoice.value);
    if(!readDraft()){routeChoice.value=String(draft.selected);return}
    draft.selected=next;
    loadRow();
  };
  fields.glass.oninput=fields.light.onchange=()=>{
    draft.glass=Number(fields.glass.value);
    draft.light=fields.light.value==='true';
    $('glassValue').value=draft.glass+'%';
    appearance(draft);
  };
  $('edit').onclick=()=>{
    committed=false;
    note.textContent='';
    loadDraft({...current,light:document.body.classList.contains('light'),side,selected:slide});
    editor.showModal();
    editor.scrollTop=0;
    atlas.display(false);
  };
  $('discard').onclick=$('cancelEdit').onclick=()=>editor.close();
  editor.onclose=()=>{
    if(!committed)appearance(current);
    atlas.display(!page);
  };
  form.onsubmit=event=>{
    event.preventDefault();
    if(!readDraft())return;
    try{localStorage.setItem(key,JSON.stringify(draft))}
    catch{note.textContent='浏览器无法保存，请先导出备份。';return}
    committed=true;
    apply(draft);
    editor.close();
    $('toast').textContent='已保存到当前浏览器';
    $('toast').classList.add('visible');
    clearTimeout(timer);
    timer=setTimeout(()=>$('toast').classList.remove('visible'),2400);
  };
  $('resetDesign').onclick=()=>{
    loadDraft(defaults);
    note.textContent='已载入默认内容。点击保存修改后生效，取消可撤回。';
  };
  $('download').onclick=()=>{
    if(!readDraft())return;
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)],{type:'application/json'}));
    link.download='潮汐-站点备份.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    note.textContent='已导出当前草稿。点击保存修改可在此浏览器保留。';
  };
  $('upload').onclick=()=>$('backupFile').click();
  $('backupFile').onchange=async event=>{
    const file=event.target.files[0];
    if(!file)return;
    event.target.value='';
    const target=draft;
    try{
      requireValue(file.size<=65536);
      const data=JSON.parse(await file.text());
      if(!editor.open || target!==draft)return;
      loadDraft(data);
      note.textContent='备份已载入。请确认后保存，取消可撤回。';
    }catch{note.textContent='备份无效。请选择本站导出的 JSON 文件（最大 64 KB）。'}
  };
  for(const id of ['place','theme']){
    $(id).addEventListener('click',()=>{
      current={...current,side,light:document.body.classList.contains('light')};
      appearance(current);
    });
  }
  try{
    const raw=localStorage.getItem(key);
    if(raw)apply(validate(JSON.parse(raw)));
  }catch{
    $('toast').textContent='无法读取本地配置，本次使用默认内容。';
    $('toast').classList.add('visible');
    setTimeout(()=>$('toast').classList.remove('visible'),3600);
  }
})();
