(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const glyphs={
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    list:'M3 5h2M9 5h12M3 12h2M9 12h12M3 19h2M9 19h12',
    drop:'M4 14v5q0 2 2 2h12q2 0 2-2v-5M12 2v13M7 10l5 5 5-5',
    swap:'m4 8 8-5 8 5-8 5zM4 12l8 5 8-5M4 16l8 5 8-5',
    sort:'M4 5h11M4 11h8M4 17h5M18 9v11m-3-3 3 3 3-3',
    up:'M5 19 19 5M6 5h13v13',arrow:'M3 12h18M15 6l6 6-6 6',
    prev:'m14 6-6 6 6 6',next:'m10 6 6 6-6 6',
    file:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h6',
    ship:'M3 13l9-3 9 3-2 6M5 19l-2-6M6 11V6h12v5M10 6V3h4v3M3 21q3 2 6 0 3 2 6 0 3 2 6 0M12 10v8',
    folder:'M2 6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2zM2 10h20'
  };
  const svg=(n,size=18)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[n]}"/></svg>`;
  const fx=(n,opts)=>`<filter id="${n}" x="-30%" y="-40%" width="160%" height="200%" color-interpolation-filters="sRGB">${opts}</filter>`;
  const shadow=(dy,blur,opacity)=>`<feDropShadow dx="0" dy="${dy}" stdDeviation="${blur}" flood-color="#39200c" flood-opacity="${opacity}"/>`;
  const gradient=(id,cols)=>`<linearGradient id="${id}" x1="0" x2=".18" y1="0" y2="1">${cols.map((c,i)=>`<stop offset="${i/(cols.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  // Shared paper, ink, embossed ridges and deterministic grain.
  $('efiles').insertAdjacentHTML('afterbegin',`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    ${gradient('e-gold',['#ffda61','#ffca35','#f6b11d'])}
    ${gradient('e-flame',['#ff8243','#ff6027','#ee4216'])}
    ${gradient('e-stone',['#e7eaeb','#d5d9db','#b3b9bd'])}
    ${gradient('e-card',['#fffcf3','#faf7ee','#f6f2e8'])}
    ${gradient('e-crease',['#00000000','#00000044'])}
    ${fx('e-shade',shadow(1,1,.23)+shadow(6,5,.2)+shadow(14,11,.09))}
    ${fx('e-raised',shadow(1,1,.25)+shadow(3,3,.18))}
    ${fx('e-ink',shadow(.5,.4,.23))}
    ${fx('e-grain','<feTurbulence type="fractalNoise" baseFrequency=".84" numOctaves="3" stitchTiles="stitch" seed="14"/><feColorMatrix type="saturate" values="0"/>')}
    <pattern id="e-dust" patternUnits="userSpaceOnUse" width="90" height="90"><rect width="90" height="90" filter="url(#e-grain)" opacity=".26"/></pattern>
    <path id="e-lid" d="M13 64Q6 64 7 73L16 202Q17 212 27 212H293Q303 212 304 202L313 73Q314 64 306 64H236L220 77Q218 79 213 79H107Q102 79 100 77L84 64Z"/>
    <g id="e-globe" fill="none" stroke="currentColor" stroke-width="1.5">
      <ellipse rx="28" ry="22"/><ellipse rx="15" ry="22"/><path d="M0-22V22M-28 0H28M-24-11Q0-7 24-11M-24 11Q0 7 24 11"/>
      <path d="M-29 24 28-23m-15 0h15v15" stroke-width="3.8"/>
    </g>
  </defs></svg>`);
  const root=$('efiles');
  root.querySelectorAll('[data-glyph]').forEach(el=>el.innerHTML=svg(el.dataset.glyph));
  const T=window.T;
  if(!T || !T.orders?.length){
    $('eshelf').textContent='无法载入档案。请保留配套文件并刷新。';
    root.querySelectorAll('button,input').forEach(el=>el.disabled=true);return;
  }
  const isOpen=o=>o.status==='remake'&&!o.sent;
  const state=o=>o.sent?'已送审':isOpen(o)?'待重制':({pending:'改价待批',first:'首次制单',cancelled:'已取消'})[o.status]||'只读';
  const bar=Array.from({length:47},(_,i)=>`<rect x="${i*3.1}" y="0" width="${[1,2,1,1.5,2,2.6,1][i%7]}" height="11"/>`).join('');
  const paper=(kind)=>`<g transform="${kind==='CI'?'translate(94 26) rotate(-5 70 60) scale(.94 1)':'translate(170 32) rotate(6 56 55)'}" filter="url(#e-raised)">
    <rect width="123" height="104" fill="url(#e-card)" rx="2"/>
    <g transform="translate(9 14)" fill="#454449">
      <text x="${kind==='CI'?0:105}" text-anchor="${kind==='CI'?'start':'end'}" font-size="9.6" font-weight="700" letter-spacing="-.4">${kind==='CI'?'Commercial Invoice':'Packing List'}</text>
      <path d="M0 5H105M0 11H105M0 18H105M0 25H105M0 33H105M0 40H105M0 5V40M45 5V40M76 5V40M105 5V40" stroke="currentColor" opacity=".6" stroke-width=".56"/>
      <text x="3" y="9" font-size="3.7">DESCRIPTION</text><text x="50" y="9" font-size="3.7">QTY</text>
      <path d="M4 14h35m10 0h10m-55 7h25m20 0h9m23-7h18M81 21H96" stroke="currentColor" opacity=".48"/>
    </g>
  </g>`;
  function artwork(o,selected){
    const open=isOpen(o),tone=!open?'stone':selected?'flame':'gold',back=!open?'#abb0b2':selected?'#ed4913':'#efa70e';
    const ink=selected&&open?'#481b10':'#35280f';
    return `<svg class="e-object" viewBox="0 0 320 229" aria-hidden="true">
      <g>
        <use href="#e-lid" fill="${back}" filter="url(#e-shade)"/>
        <path d="M16 201V33Q16 25 24 25H95Q102 25 106 31L114 39H295Q304 39 304 48V201Q304 212 294 212H26Q16 212 16 201Z" fill="${back}" stroke="#75330740" stroke-width="1.2"/>
        <path d="M17 57V34Q17 26 24 26H95Q102 26 106 32L114 40H295Q303 40 303 48" fill="none" stroke="#ffffff6b"/>
        <text x="25" y="49" font-size="11.6" font-weight="bold" font-family="Consolas,monospace" fill="${ink}">${o.old||'—'} · ${o.flag}</text>
        <rect x="18" y="52" width="284" height="132" fill="url(#e-crease)"/>
        <g class="e-paper">${paper('PL')}${paper('CI')}</g>
        <use href="#e-lid" fill="${back}" transform="translate(0 2)" stroke="#45160733"/>
        <use href="#e-lid" fill="url(#e-${tone})" stroke="#ffffffff" stroke-opacity=".48" stroke-width="1.6"/>
        <use href="#e-lid" fill="url(#e-dust)"/>
        <path d="M24 202H296M24 206H296" stroke="#ffffff42" stroke-width="1.4"/>
        <path d="M24 201H296M24 205H296" stroke="#4c230b30" stroke-width="1.2"/>
        <g transform="translate(32 95) rotate(-.65 83 48)">
          <rect width="162" height="91" rx="3" fill="url(#e-card)" filter="url(#e-ink)"/>
          <path d="M9 28H153M9 64H153" stroke="#13171b" stroke-width="1"/>
          <text x="10" y="20" font-weight="bold" font-size="15" font-family="Consolas,monospace">${o.id}</text>
          <text x="151" text-anchor="end" y="19" font-size="10" font-weight="bold">${state(o)}</text>
          <text x="9" y="54" font-size="23" font-weight="bold">${o.name}</text>
          <g transform="translate(9 71)">${bar}</g>
        </g>
        <g fill="${ink}" color="${ink}" opacity=".9">
          <use href="#e-globe" transform="translate(249 117) scale(.83)"/>
          <text x="248" y="166" font-size="27" font-family="Arial,sans-serif" font-weight="900" text-anchor="middle" letter-spacing="-.7">${o.code}</text>
          <text x="248" y="182" font-size="11.5" font-weight="bold" text-anchor="middle" letter-spacing="1">${o.port}</text>
        </g>
      </g>
    </svg>`;
  }
  let scope='open', selected=T.todo()[0]||T.orders[0], list=false, orderByDue=true, rows=[];
  const term=$('eterm');
  const tabs=[['open','待重制'],['sent','已送审'],['all','全部']];
  const inScope=(s,o)=>s==='all'||(s==='sent'?o.sent:isOpen(o));
  function render(){
    const matches=term.value.trim()?T.match(term.value.trim()):T.orders;
    rows=matches.filter(o=>inScope(scope,o));
    const dateKey=o=>o.due.replace(/^01/,'13');
    rows.sort((a,b)=>dateKey(a).localeCompare(dateKey(b))*(orderByDue?1:-1));
    if(!rows.includes(selected))selected=rows[0];
    $('etabs').innerHTML=tabs.map(([id,label])=>`<button data-scope="${id}" aria-pressed="${id===scope}">${label}<span>${matches.filter(o=>inScope(id,o)).length}</span></button>`).join('');
    $('ecount').innerHTML=svg('folder',21)+`<b>${rows.length} 个文件夹</b>`;
    $('esort').innerHTML=svg('sort',17)+(orderByDue?'交期从近到远':'交期从远到近');
    $('esort').title=orderByDue?'改为交期从远到近':'改为交期从近到远';
    $('egrid').setAttribute('aria-pressed',String(!list));
    $('elist').setAttribute('aria-pressed',String(list));
    const shelf=$('eshelf');
    shelf.classList.toggle('e-rows',list);
    shelf.innerHTML=rows.length?rows.map(o=>`<button class="${list?'e-row':'e-folder'}" data-id="${o.id}" aria-pressed="${o===selected}" aria-label="${o.name} ${o.id} ${o.port} ${state(o)}">
      ${list?svg('folder',25)+`<b>${o.name}</b><span>${o.id}</span><span>${o.port}</span><span>${o.due}</span><small>${state(o)}</small>`:artwork(o,o===selected)+'<span aria-hidden="true" class="e-rim"><i></i><i></i><i></i><i></i></span>'}
    </button>`).join(''):`<div class="e-empty">${svg('folder',42)}<b>${term.value.trim()?'没有匹配的文件夹':scope==='sent'?'还没有送审记录':'重制任务已清空'}</b><button data-reset>查看全部档案</button></div>`;
    inspect();
  }
  const thumb=kind=>`<div class="e-thumb" aria-hidden="true"><strong>${kind}</strong><span></span></div>`;
  function inspect(){
    const o=selected, index=rows.indexOf(o), panel=$('edetail');
    panel.innerHTML=`<div class="e-pager"><span class="e-secondary">${svg('file',17)} 套单检查器</span><div class="e-nav">
      <button id="eprev" aria-label="上一票" ${index<1?'disabled':''}>${svg('prev')}</button>
      <span>${index+1} / ${rows.length}</span><button id="enext" aria-label="下一票" ${index<0||index===rows.length-1?'disabled':''}>${svg('next')}</button>
    </div></div>`;
    if(!o){panel.insertAdjacentHTML('beforeend','<p class="e-secondary">选择文件夹后可查看套单详情。</p>');return}
    const remake=o.status==='remake';
    panel.insertAdjacentHTML('beforeend',`<div class="e-overview">
      <div class="e-label"><strong>${o.id}</strong><span class="e-flag ${isOpen(o)?'e-live':''}">${state(o)}</span></div>
      <h1>${o.name}</h1>
      <div class="e-destination">${svg('ship')} ${o.from} ${svg('arrow',16)} ${o.port} <i></i> ${o.item} · ${o.qty} 件</div>
    </div>
    ${remake?`<div class="e-old">
      <div class="e-label"><b>原套单已失效</b><span>${o.old} ${svg('arrow',15)} ${o.next}</span></div>
      ${o.file?`<div class="e-fileline">${svg('file',16)} <span>${o.file}</span></div>`:''}
      <p>${o.mine?'你导出过此文件，请停用本地副本。':'如有旧版副本，请一并停用。'}</p>
    </div>
    <div class="e-documents">
      <div class="e-label"><b>${o.sent?'已送审':'需要重出'}的两张单据</b><span>${o.next}</span></div>
      <div class="e-line">${thumb('CI')}<div>
        <h2>商业发票 <small>更新金额</small></h2>
        <p class="e-money">USD <s>${T.money(o.qty*o.was)}</s> ${svg('arrow',16)} <strong>${T.money(o.qty*o.price)}</strong></p>
      </div></div>
      <div class="e-line">${thumb('PL')}<div>
        <h2>装箱单 <small>随套重出</small></h2>
        <p>${o.sent?o.sentPacking.boxes+' 箱，'+o.sentPacking.gross+' kg，已随新版发票送审。':'原 '+o.boxes+' 箱，核实包装后与发票同版。'}</p>
      </div></div>
    </div>`:`<div class="e-old"><b>无需改价重制</b><p>${o.note||state(o)}</p></div>`}
    <div class="e-bottom">
      ${isOpen(o)?`<button data-review>核对并重制套单 ${svg('arrow',22)}</button>`:`<b>${o.sent?'已送审，等待主管批准。':'本单不在重制范围内。'}</b>`}
      <div class="e-total"><span>交期 ${o.due}</span><span>本地演示 · 刷新重置</span></div>
    </div>`);
  }
  function pick(o,focus){
    if(!o||!T.orders.includes(o))return;
    selected=o;render();
    if(focus==='folder')root.querySelector('[aria-pressed="true"][data-id]')?.focus();
    if(focus==='panel'&&matchMedia('(max-width: 830px)').matches)$('edetail').scrollIntoView({block:'start'});
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b||b.disabled)return;
    if(b.hasAttribute('data-switch'))return T.switcher();
    if(b.hasAttribute('data-find'))return T.find();
    if(b.hasAttribute('data-review')&&selected&&isOpen(selected))return T.review(selected);
    if(b.dataset.id)return pick(rows.find(o=>o.id===b.dataset.id),e.detail?'panel':'folder');
    if(b.id==='eprev'||b.id==='enext'){
      pick(rows[rows.indexOf(selected)+(b.id==='eprev'?-1:1)]);
      $(b.id)?.focus({preventScroll:true});return;
    }
    if(b.hasAttribute('data-reset')){scope='all';term.value='';}
    if(b.dataset.scope)scope=b.dataset.scope;
    if(b.id==='esort')orderByDue=!orderByDue;
    if(b.id==='egrid'||b.id==='elist')list=b.id==='elist';
    render();
    if(b.dataset.scope)root.querySelector('[data-scope="'+scope+'"]').focus();
  });
  term.addEventListener('input',()=>{scope=term.value.trim()?'all':'open';render()});
  term.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&selected&&!e.isComposing){e.preventDefault();pick(selected,'folder');}
  });
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||e.target.closest('input,textarea,[contenteditable=true]'))return;
    if(e.key==='/'){e.preventDefault();term.focus();term.select();return;}
    const dir={ArrowUp:list?-1:-2,ArrowDown:list?1:2,ArrowLeft:-1,ArrowRight:1}[e.key];
    const focused=e.target.closest('[data-id]');
    const target=focused ? rows.find(o=>o.id===focused.dataset.id) : selected;
    if(dir&&target){e.preventDefault();pick(rows[rows.indexOf(target)+dir],'folder');}
    if(e.key==='Enter'&&target&&(focused||e.target===document.body)){
      e.preventDefault();
      if(focused)pick(target,'folder');
      if(isOpen(target)&&!e.repeat)T.review(target);
    }
  });
  window.addEventListener('pick',e=>{term.value='';scope=e.detail.sent?'sent':isOpen(e.detail)?'open':'all';pick(e.detail,'panel');});
  window.addEventListener('sent',e=>{term.value='';scope='sent';pick(e.detail);});
  render();
})();
