(() => {
"use strict";
const $ = key => document.getElementById(key);
const ticket = $("ticket");
const { T } = window;
if (!T || !T.orders.length) {
  ticket.textContent = "未读取到试用订单，请将原型文件放回同一目录后刷新。";
  return;
}
const n = v => String(v).padStart(2, "0");
const repeat = (count, fn) => Array.from({ length: count }, (_, i) => fn(i)).join("");
const ink = "var(--fp-ink)", red = "var(--fp-red)", paper = "var(--fp-paper)";
const colors = [ink, paper, red, ink, red, paper];
function box(x, y, w, h, i) {
  const c = colors[i % 6];
  return `<g transform="translate(${x},${y}) scale(${w / 50},${h / 21})">
    <path fill="${c}" stroke="${ink}" stroke-width="1.2" d="M0 0h49v20H0z"/>
    <path stroke="${c === ink ? paper : ink}" opacity=".73" stroke-width="1.25" d="${repeat(12, j => "M"+(2+j*4)+" 1.6v17")}"/>
    <path fill="${c === ink ? paper : ink}" d="M2 3h9v4H2zM43 2h4v2h-4Z"/>
    </g>`;
}
function crane(x,y,scale,offset) {
  return `<g transform="translate(${x} ${y})scale(${scale})" stroke="${ink}" fill="none">
    <path stroke-width="3" d="M-14 243 5 0h11l10 247M26 189h66M14 4l71 185M16 7l45 118M17 23l35 83M4 8-159 113M4 5-68 94M5 2-100 100"/>
    <path stroke-width="6" d="M-176 115 87 71M1 0h20M-6 150l74-23M-9 181l83-26"/>
    <path stroke-width="1.2" d="M-174 109 85 65M12 3l12 212M7 0 0 226M19 27l68 143M-4 150l79 6-7-28L-9 181m26-82L0 78l20-26L4 33l15-13-13-8"/>
    <g transform="translate(${offset} 0)">
      <path d="M-126 93v67m9-70v70m-16 0h24M-128 160l-9 11m20-11 9 11"/>
      ${box(-138,171,34,14,2)}
    </g>
    <path fill="${ink}" d="M-11 78h32v15h-32zM43 76l36-6v17l-36 4ZM-3 10h26v6H-3zM-139 103h31v8h-31Z"/>
  </g>`;
}
function print(o) {
  const i = Math.max(0,T.orders.indexOf(o));
  const sunny = [241,309,204,280][i%4];
  const panels = repeat(6, j => {
    const size=19+j*2, x=54+j*41+j*j*2;
    return repeat([3,2,3,4,5,4][j], k => box(x,333-k*size,40+4*j,size-1,j+k+i));
  });
  const hullText = o.code || "TIDE";
  return `<svg class="f-art" viewBox="0 0 600 488" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <pattern id="f-dot" width="3.4" height="3.4" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
        <circle cx="1.7" cy="1.7" r="1.24" fill="${ink}"/>
      </pattern>
      <pattern id="f-line" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
        <path d="M0 0V6" stroke="${ink}" stroke-width="3"/>
      </pattern>
      <g id="f-gull"><path d="M-18-3Q-8-5 0 1 6-8 21-9 6-5 0 5-9-2-18-3Z"/></g>
    </defs>
    <circle cx="${sunny}" cy="212" r="143" fill="${red}"/>
    <path fill="${paper}" d="M0 134h84l122 2-60 4H0zm193 39h46l48-3 86 1 95 7H279zm-170 22 119-2 37 3-119 3zM-3 214l121 2 92 4H0z"/>
    <g fill="${ink}">
      <use href="#f-gull" transform="translate(103 92)scale(.95)"/>
      <use href="#f-gull" transform="translate(63 112)scale(.51)"/>
      <use href="#f-gull" transform="translate(112 129)scale(.65)"/>
      <use href="#f-gull" transform="translate(54 75)scale(.45)"/>
    </g>
    <path fill="${paper}" d="M-6 314 62 243 84 257 133 201 144 204 162 193 273 300 382 254 401 263 493 219 512 238 600 184V406H0z"/>
    <path fill="url(#f-dot)" d="M-6 314 62 243 84 257 133 201 144 204 162 193 273 300 382 254 401 263 493 219 512 238 600 184V405H0z"/>
    <path fill="${paper}" d="m84 257 49-56 11 3 18-11 57 55-52-30 2 10-23-12-16 14 4-14ZM413 266l80-47 19 19 88-54-64 56-10-1-39 21 10-16-18-9Z"/>
    <g fill="${ink}">
      <path d="m-8 282 33-6 16 14 27-12 45 26 212 17 131-23 29 9 53-33 14 4 49-25v157H0Z"/>
      ${repeat(38,j=>`<rect x="${j*16}" y="${308+Math.sin(j*5)*28}" width="15" height="79"/>`)}
    </g>
    <path d="M0 347h600v50H0z" fill="${paper}"/>
    ${crane(38,227,.54,-15)}
    ${crane(596,165,.85,-12)}
    ${crane(505,34,1.48,-15)}
    <path d="M580 336h20v63h-84v-24h35zM-5 367h88v28H-5z" fill="${ink}"/>
    <g transform="translate(0 -6)">
      <g stroke="${ink}" fill="${paper}">
        <path stroke-width="4" d="M104 189v78m-28-47 50-6m-34-16h28m-34 7h12m10 0h14M83 230v-13m37 11v-13"/>
        <path stroke-width="2" d="M101 188 55 241 70 243 105 188l41 50m-38-43v-14M86 221v-18m36 9v-9"/>
        <path stroke-width="3" d="M68 232l65-6 11 11-9 10v100H70v-94l-9-10Z"/>
        <path fill="${ink}" d="M61 236l74-7 9 7-72 8ZM121 247l14-3v88h-14Z"/>
        ${repeat(7,j=>`<path stroke-width="2" d="M65 ${248+j*12}l63 -5"/><path fill="${ink}" d="M70 ${252+j*12}h7v3h-7zm12-1h8v3h-8zm13-1h8v3h-8zm13-1h7v3h-7z"/>`)}
      </g>
      <path fill="${ink}" d="M53 330h379v47H53Z"/>
      <g transform="matrix(1,-.09,0,1,0,8)">${panels}</g>
      <g transform="matrix(.7,.32,0,1,113,-150)">${repeat(3,j=>repeat(4,k=>box(350+47*j,350-k*28,47,28,j+k+1)))}</g>
      <path fill="${ink}" d="M31 336 308 308 435 261 528 294 492 336Q473 353 471 410L393 445 59 399ZM436 259v-48h4v53Z"/>
      <path fill="${red}" d="M41 351 316 319 433 274 421 313 359 326 53 358Z"/>
      <path fill="${paper}" d="M33 338 311 308 435 262 311 313 37 343ZM433 270 527 295 497 295Z"/>
      <path fill="${paper}" d="M435 302 480 315 459 326 450 389 423 414Z"/>
      <path fill="url(#f-line)" d="M435 302 480 315 459 326 450 389 423 414Z"/>
      <path fill="${red}" d="M55 390 408 407 416 432 366 441 69 399ZM449 406l23-23v26l-29 17Z"/>
      <g fill="${paper}">
        ${repeat(20,j=>`<rect x="${63+j*12}" y="${363-j*1.25}" width="6" height="3"/>`)}
        <circle cx="401" cy="324" r="5"/><circle cx="395" cy="325" r="3"/>
        <text x="318" y="382" transform="rotate(-8 318 382)" font-family="Arial" font-weight="900" font-size="21" letter-spacing="5">${hullText}</text>
      </g>
      <path fill="${ink}" d="M439 214h35l-9 6 9 5h-35z"/>
      <path fill="none" stroke="${ink}" stroke-width="2" d="M311 315v-18l124-44 90 31v12M314 299v14m20-23v13m19-19v13m20-21v13m20-20v13m16-19v13m46-15v9m25-1v12m20-5v11"/>
    </g>
    <path fill="${ink}" d="M0 389 42 385 169 409 289 413 411 434 513 374 600 370V488H0Z"/>
    <path fill="${paper}" d="M0 391l94 10 70-2 75 9-93-4 21 7 124 1 49 12 44 4 19 9 62-41 15 3 20-17 9 6 59-16 32 2-55 8 25 4-86 16 27 3-65 12 32 1-83 23-97-13 24-4-73-8-137-1-59-14-53-3Z"/>
    ${repeat(102,j=>{
      const x=(j*173+49)%611-48,y=408+(j*19%80);
      const w=6+(j*63)%126+j%40;
      return `<path fill="${j%5===0?red:paper}" d="M${x} ${y}l${w} ${2-j%6}-${w*.66} ${1+j%4}z"/>`;
    })}
  </svg>`;
}

const dock=T.orders.filter(o=>o.status==="remake");
let current=dock[0], drag=null;
const arrow='<svg viewBox="0 0 32 24" aria-hidden="true"><path d="M2 12h28M20 2l10 10-10 10"/></svg>';
const active = o => !o.sent && o.status==="remake";
const nav=$("index");
nav.innerHTML=dock.map((o,i)=>`<button data-index="${i}" aria-label="第 ${i+1} 票，${o.name}，${o.port}"><b>${n(i+1)}</b><span>${o.port}</span></button>`).join("");
function show(o, step=0) {
  drag=null;
  ticket.style.transform="";
  current=o;
  const ix=dock.indexOf(o);
  const count=T.todo().length;
  $("count").textContent=count ? `待处理 ${count} 票 · ${count*2} 张`:"全部已送审";
  Array.from(nav.children).forEach((btn,i)=>{
    btn.setAttribute("aria-current",String(i===ix));
    btn.classList.toggle("f-sent",dock[i].sent);
    btn.querySelector("b").textContent=dock[i].sent?"✓":n(i+1);
  });
  const head=active(o)?"2 张待重制":o.sent?"2 张已送审":"无需重制";
  const row=`<div class="f-row">
    <b class="f-abbr">CI</b>
    <div><strong>商业发票</strong><p>按新单价重开</p></div>
    <div class="f-end"><b><s>${T.money(o.was)}</s> → ${T.money(o.price)}</b><p>总额 USD ${T.money(o.qty*o.price)}</p></div>
  </div>
  <div class="f-row">
    <b class="f-abbr">PL</b>
    <div><strong>装箱单</strong><p>随新版成套重出</p></div>
    <div class="f-end"><b>${o.qty} 件 · ${o.boxes} 箱</b><p>原包装，需核对箱重</p></div>
  </div>`;
  const note=o.sent?`${o.next} 已送主管审核，批准前不能导出。`:o.note;
  const hasFocus=ticket.contains(document.activeElement);
  ticket.innerHTML=`<div class="f-stub">
    <div class="f-display">
      <b>${o.code}</b>
      <div><span>${o.portEn.toUpperCase()}</span><strong>${o.port}</strong></div>
    </div>
    ${print(o)}
  </div>
  <div class="f-ledger">
    <div class="f-id">
      <div><span>${o.id}</span><strong>${o.name}</strong></div>
      <div class="f-stripes"></div>
    </div>
    <div class="f-route"><span>${o.from} → ${o.port}　/　${o.item}</span><span>交期 ${o.due}</span></div>
    <div class="f-heading"><h2>${head}</h2><b>${ix<0?"":o.old+" → "+o.next}</b></div>
    ${active(o)?row:`<div class="f-closed"><b>${note}</b><p>${o.sent?"旧版文件仍须停用。":"本票不在改单重制队列中。"}</p></div>`}
    <div class="f-file"><div><strong>${o.file||"尚无旧件"}</strong>
    ${o.file?`<p>${o.mine?"我曾导出":"未查到我的导出记录"}${o.mine&&(ix>=0||o.status==="cancelled")?"，请停用本地旧件":""}</p>`:""}</div>
    ${ix>=0||o.status==="cancelled"?'<strong class="f-void">旧版作废</strong>':""}</div>
    <button class="f-action" ${active(o)?"data-review":"data-more"}><span>${active(o)?"核对并重制":count?"查看待处理票":"查找其他订单"}</span>${arrow}</button>
  </div>`;
  $("spoken").textContent=[o.id,o.name,o.port,head,note].join(" ");
  if(hasFocus) ticket.querySelector("button").focus({preventScroll:true});
  if(step && !matchMedia("(prefers-reduced-motion: reduce)").matches){
    ticket.animate([
      {transform:`translateX(${step*11}%) rotate(${step*3}deg) scale(.96)`,opacity:.3},
      {transform:"none",opacity:1}
    ],{duration:310,easing:"cubic-bezier(.2,.85,.24,1)"});
    ticket.querySelector(".f-void")?.animate([
      {transform:"rotate(-14deg) scale(1.6)",opacity:0},
      {transform:"rotate(-8deg) scale(.9)",opacity:1,offset:.7},
      {transform:"rotate(-8deg) scale(1)",opacity:1}
    ],{duration:200,delay:160,fill:"backwards"});
  }
}
function flip(delta){
  const i=dock.indexOf(current);
  show(dock[(i<0?(delta>0?0:dock.length-1):(i+delta+dock.length)%dock.length)], delta);
}
function detectTap(e) {
  if (e.target.closest("[data-review]") && active(current)) T.review(current);
  if (e.target.closest("[data-more]")) T.todo().length?show(T.todo()[0],1):T.find();
}
ticket.addEventListener("click",detectTap);
nav.addEventListener("click",e=>{
  const i=e.target.closest("button")?.dataset.index;
  if(i!=null)show(dock[i],Math.sign(+i-dock.indexOf(current)));
});
$("prev").onclick=()=>flip(-1);
$("next").onclick=()=>flip(1);
document.querySelector("[data-find]").onclick=()=>T.find();
document.querySelector("[data-switch]").onclick=()=>T.switcher();
window.addEventListener("keydown", e=>{
  if (document.querySelector("dialog[open]")||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.target.matches("input,textarea,select,[contenteditable]")) return;
  if (["ArrowLeft","ArrowRight"].includes(e.key)) {
    e.preventDefault();
    flip(e.key==="ArrowLeft"?-1:1);
  }
});
ticket.addEventListener("pointerdown",e=>{
  if (!e.isPrimary||e.target.closest("button,.f-file")||e.button!==0) return;
  ticket.setPointerCapture(e.pointerId);
  drag={x:e.clientX,id:e.pointerId};
});
ticket.addEventListener("pointermove",e=>{
  if(drag?.id!==e.pointerId||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const d=Math.max(-110,Math.min(110,e.clientX-drag.x));
  ticket.style.transform=`translateX(${d*.55}px) rotate(${d*.023}deg)`;
});
ticket.addEventListener("pointerup",e=>{
  if(drag?.id!==e.pointerId)return;
  const d=e.clientX-drag.x;
  if(Math.abs(d)>54)flip(d<0?1:-1);
});
ticket.addEventListener("lostpointercapture",()=>{drag=null; ticket.style.transform=""});
window.addEventListener("pick",e=>{if(T.orders.includes(e.detail))show(e.detail,1)});
window.addEventListener("sent",e=>show(e.detail || current));
show(current);
})();
