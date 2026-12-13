'use strict';
// Orthographic ray/sphere intersection in WebGL. The overlay shares its camera basis.
function createAtlas(orders, select) {
  const scene=document.getElementById('scene'), surface=document.getElementById('earth');
  const flow=document.getElementById('flow'), ctx=flow.getContext('2d');
  const pins=['origin','destination'].map(id=>document.getElementById(id));
  const rad=Math.PI/180, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const coords={
    CNSHA:[121.5,31.2],NLRTM:[4.4,51.9],CNNGB:[121.8,29.9],JPYOK:[139.7,35.4],
    CNSZX:[114.2,22.5],USLAX:[-118.25,33.7],CNQDG:[120.3,36.1],DEHAM:[10,53.5],
    CNXMN:[118.1,24.5],FRMRS:[5.34,43.3],AUSYD:[151.2,-33.9],ESVLC:[-.31,39.45],
    CAVAN:[-123.1,49.3],ITGOA:[8.9,44.4],JPOSA:[135.4,34.6],NOOSL:[10.7,59.9],GBFXT:[1.31,51.96]
  };
  const vector=([lon,lat])=>[Math.sin(lon*rad)*Math.cos(lat*rad),Math.sin(lat*rad),Math.cos(lon*rad)*Math.cos(lat*rad)];
  const arcs=orders.map((o,i)=>{
    const a=vector(coords[o.a]), b=vector(coords[o.b]);
    const angle=Math.acos(clamp(a.reduce((s,v,j)=>s+v*b[j],0),-1,1));
    return Array.from({length:121},(_,k)=>{
      const t=k/120, lift=Math.min(.34,angle*.185)*Math.sin(t*Math.PI);
      const p=a.map((v,j)=>(v*Math.sin((1-t)*angle)+b[j]*Math.sin(t*angle))/Math.sin(angle));
      return [p,lift];
    });
  });
  let seed=92;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Create a local equirectangular texture. Cities are decorative points, not measurements.
  function worldMap(){
    const map=document.createElement('canvas'), w=map.width=3072,h=map.height=w/2;
    const g=map.getContext('2d');
    g.fillStyle='#081634';g.fillRect(0,0,w,h);
    g.beginPath();
    for(const ring of geography.land){
      for(let i=0;i<ring.length;i+=2){
        const x=(.5+ring[i]/36000)*w,y=(.5-ring[i+1]/18000)*h;
        if(!i)g.moveTo(x,y);else g.lineTo(x,y);
      }
      g.closePath();
    }
    g.fillStyle='#1a4281';g.strokeStyle='#538aca';g.lineWidth=1.4;
    g.fill('evenodd');g.stroke();
    g.save();g.clip('evenodd');
    for(let y=1;y<h;y+=5){
      const step=5/Math.max(.28,Math.sin(Math.PI*y/h));
      for(let x=0;x<w;x+=step){
        const v=random();
        g.fillStyle=v>.86?'#80c1ff':v>.42?'#528de1':'#2763ad';
        g.fillRect(x,y,2.2,2.2);
      }
    }
    for(const [lon,lat] of geography.towns){
      const x=(.5+lon/360)*w,y=(.5-lat/180)*h;
      const size=3+random()*17;
      const glow=g.createRadialGradient(x,y,0,x,y,size);
      glow.addColorStop(0,'#b4dcffac');glow.addColorStop(1,'#548cff00');
      g.fillStyle=glow;g.fillRect(x-size,y-size,size*2,size*2);
      for(let k=0;k<size*3;k++){
        const a=random()*6.283,d=random()**2*size,r=.45+random()*1.7;
        g.fillStyle=k%4?'#bde7ff':'#fff4d3';
        g.fillRect(x+Math.cos(a)*d,y+Math.sin(a)*d,r,r);
      }
    }
    g.restore();
    g.fillStyle='#71baff31';
    for(let x=0;x<w;x+=w/24)g.fillRect(x,0,1,h);
    for(let y=0;y<h;y+=h/12)g.fillRect(0,y,w,1);
    return map;
  }
  const texture=worldMap();
  function webgl(gl){
    function shader(type,src){
      const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      return s;
    }
    const program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,`
      attribute vec2 a;varying vec2 uv;
      void main(){uv=a;gl_Position=vec4(a,0.,1.);}`));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
      precision highp float;
      varying vec2 uv;
      uniform sampler2D world;
      uniform vec3 camera;
      void main(){
        vec2 pos=uv/camera.z;
        float r=length(pos);
        float sun=clamp(dot(pos,vec2(-.6,.8))*.55+.55,0.,1.);
        vec3 sky=mix(vec3(.15,.25,.98),vec3(.19,.69,1.),sun);
        if(r>1.0){
          float edge=exp(-54.*(r-1.))*.50+exp(-230.*(r-1.))*.44+exp(-12.*(r-1.))*.18;
          gl_FragColor=vec4(sky,edge*(.34+.66*sun));return;
        }
        float z=sqrt(1.-r*r),c=cos(camera.y),s=sin(camera.y);
        vec2 geo=vec2((atan(pos.x,z*c-pos.y*s)+camera.x)/6.2831853,
          -asin(clamp(pos.y*c+z*s,-1.,1.))/3.14159265);
        vec3 base=texture2D(world,fract(geo+.5)).rgb;
        float shade=.33+.85*max(0.,dot(vec3(pos,z),normalize(vec3(-.45,.8,.58))));
        float rim=pow(1.-z,3.);
        vec3 color=base*shade+sky*rim*(.38+sun*.45)+vec3(.53,.77,1.)*pow(1.-z,12.)*.6;
        gl_FragColor=vec4(color,1.);
      }`));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const a=gl.getAttribLocation(program,'a'),camera=gl.getUniformLocation(program,'camera');
    gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,texture);
    return (lon,lat,scale)=>{
      gl.viewport(0,0,surface.width,surface.height);
      gl.uniform3f(camera,lon,lat,scale);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
  }
  function software(canvas){
    const g=canvas.getContext('2d'),w=texture.width,h=texture.height;
    const map=texture.getContext('2d').getImageData(0,0,w,h).data;
    return (lon,lat,scale)=>{
      const n=canvas.width,c=Math.cos(lat),s=Math.sin(lat),frame=g.createImageData(n,n);
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const u=(2*x/n-1)/scale,v=(1-2*y/n)/scale;
        if(u*u+v*v>=1)continue;
        const z=Math.sqrt(1-u*u-v*v),ix=Math.floor(w*(.5+(Math.atan2(u,z*c-v*s)+lon)/(2*Math.PI)));
        const iy=clamp(Math.floor(h*(.5-Math.asin(clamp(v*c+z*s,-1,1))/Math.PI)),0,h-1);
        const idx=4*(iy*w+(ix%w+w)%w),k=4*(y*n+x);
        const rim=150*(1-z)**4;
        for(let ch=0;ch<3;ch++)frame.data[k+ch]=map[idx+ch]*(.7+.32*v)+rim*(ch+1)*.4;
        frame.data[k+3]=255;
      }
      g.putImageData(frame,0,0);
    };
  }
  let paint, flat=false;
  function fallback(){
    const c=document.createElement('canvas');c.id='cpuEarth';surface.replaceWith(c);
    c.width=c.height=480;paint=software(c);flat=true;scene.dataset.renderer='canvas';
    document.getElementById('mode').textContent='兼容模式 · 拖动旋转';
  }
  try{
    const gl=surface.getContext('webgl',{alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true});
    if(!gl)fallback();else{paint=webgl(gl);scene.dataset.renderer='webgl'}
  }catch(e){console.warn('WebGL unavailable',e);fallback()}
  let size=0, index=0,lon=0,lat=0,targetLon=0,targetLat=0,scale=.77,goal=.77;
  let playing=!reduced.matches, visible=true,raf=0,dirty=true,drag=null,spin=0,stamp=0,projected=[];

  function project(){
    paint(lon,lat,scale);
    const c=Math.cos(lon),s=Math.sin(lon),up=Math.sin(lat),front=Math.cos(lat);
    const R=size*scale/2;
    projected=arcs.map((arc,n)=>arc.map(([[x,y,z],lift])=>{
      const depth=x*s+z*c,u=x*c-z*s,v=y*front-depth*up;
      const k=1+lift*(n===index?1.22:.28+.075*(n%7));
      const behind=y*up+depth*front<0&&k*k*(u*u+v*v)<1;
      return behind?null:[size/2+R*u*k,size/2-R*v*k];
    }));
    const pair=[projected[index][0],projected[index][120]];
    pins.forEach((el,j)=>{
      const p=pair[j];el.hidden=!p;
      if(!p)return;
      el.style.left=p[0]+'px';el.style.top=p[1]+'px';
      el.classList.toggle('under',p[1]<size*.24||(!j&&pair[1]&&Math.abs(p[0]-pair[1][0])<95));
    });
    dirty=false;
  }
  function dot(p,r,color){
    if(!p)return;
    ctx.beginPath();ctx.arc(p[0],p[1],r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
  }
  function light(p,r,color){
    if(!p)return;
    const grad=ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],r);
    grad.addColorStop(0,color);grad.addColorStop(1,'transparent');dot(p,r,grad);
  }
  function routes(){
    ctx.clearRect(0,0,size,size);
    const unit=clamp(size/760,.72,1.4);
    function trace(n,hot){
      const line=projected[n];
      ctx.beginPath();let start=true;
      for(const p of line){
        if(!p){start=true;continue}
        if(start)ctx.moveTo(...p);else ctx.lineTo(...p);
        start=false;
      }
      if(hot){
        for(const [thick,col] of [[15,'#ff81200d'],[7,'#ff6c2644'],[3.5,'#ff7923e6'],[1.3,'#ffe9a5']]){
          ctx.lineWidth=thick*unit;ctx.strokeStyle=col;ctx.stroke();
        }
      }else{
        ctx.lineWidth=unit;ctx.strokeStyle='rgba(124,186,255,.57)';ctx.stroke();
      }
      for(let j=0;j<(hot?4:2);j++){
        const t=(spin*(hot ? .185:.084+n*.003)+n*.141+j/(hot?4:2)+.11)%1;
        let head;
        for(let k=0;k<(hot?21:10);k++){
          const f=t*120-k*.53;if(f<0)break;
          const i=Math.floor(f),a=line[i],b=line[i+1];if(!a||!b)continue;
          const p=[a[0]+(b[0]-a[0])*(f-i),a[1]+(b[1]-a[1])*(f-i)];
          if(k===0)head=p;
          const v=1-k/(hot?21:10);
          dot(p,unit*v*(hot?2.7:1.48),hot?'#ffe694':'#badfff');
        }
        if(head){
          light(head,unit*(hot?15:6),hot?'#ff9f42':'#87deff');
          dot(head,unit*(hot?2.4:1.25),'#fff');
        }
      }
      for(const pin of [line[0],line[120]]){
        if(!pin)continue;
        if(hot){
          light(pin,26*unit,'#ff862ecc');
          dot(pin,6*unit,'#ff792a');dot(pin,3*unit,'white');
          ctx.beginPath();ctx.arc(...pin,unit*(12+Math.sin(spin*3)*2),0,Math.PI*2);
          ctx.strokeStyle='#ffbb78';ctx.lineWidth=1.2;ctx.stroke();
        }else{dot(pin,2.8*unit,'#a3dfff');light(pin,11*unit,'#69bdffbb')}
      }
    }
    projected.forEach((_,n)=>{if(n!==index)trace(n,false)});
    trace(index,true);
  }
  function request(){
    if(!raf&&visible&&!document.hidden&&size>0)raf=requestAnimationFrame(frame);
  }
  function frame(now){
    raf=0;
    if(!visible||document.hidden)return;
    const dt=Math.min(.06,(now-stamp)/1000);
    stamp=now;if(playing)spin+=dt;
    const offset=Math.abs(targetLon-lon)+Math.abs(targetLat-lat)+Math.abs(scale-goal);
    if(offset>0){
      const speed=offset<.00045||reduced.matches?1:1-Math.exp(-dt*6.8);
      lon+=speed*(targetLon-lon);lat+=speed*(targetLat-lat);scale+=speed*(goal-scale);
      if(speed===1){lon=targetLon;lat=targetLat;scale=goal}
      dirty=true;
    }
    if(dirty)project();
    routes();
    if(playing||offset>.00045)request();
  }
  function resize(){
    size=scene.clientWidth;
    if(!size)return;
    const ratio=Math.min(devicePixelRatio,2);
    flow.width=flow.height=Math.round(size*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    if(!flat)surface.width=surface.height=Math.round(size*Math.max(1.4,ratio));
    dirty=true;request();
  }
  function focus(n,immediate=false){
    index=n;
    const o=orders[n],[a,b]=[coords[o.a],coords[o.b]];
    const dest=b[0]<-90?b[0]+360:b[0];
    const yaw=(a[0]+dest)/2*rad;
    targetLon=yaw+Math.round((lon-yaw)/(Math.PI*2))*2*Math.PI;
    targetLat=(a[1]+b[1])*.36*rad;
    if(immediate){lon=targetLon;lat=targetLat}
    pins.forEach((el,j)=>{el.textContent=j?o.to:o.from;el.dataset.open=n;el.dataset.doc=String(!!j)});
    dirty=true;request();
  }
  flow.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    flow.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,l:lon,t:lat,id:e.pointerId};
    targetLon=lon;targetLat=lat;
  };
  flow.onpointermove=e=>{
    const box=flow.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
    if(!drag){
      flow.style.cursor=nearest(x,y)>=0?'pointer':'grab';return;
    }
    if(e.pointerId!==drag.id)return;
    targetLon=lon=drag.l-(e.clientX-drag.x)*3.45/size;
    targetLat=lat=clamp(drag.t+(e.clientY-drag.y)*3.45/size,-1.35,1.35);
    dirty=true;request();
  };
  function nearest(x,y){
    let best=-1,dist=16;
    projected.forEach((line,n)=>{
      const p=line[120];
      if(!p)return;
      const d=Math.hypot(p[0]-x,p[1]-y);
      if(d<dist){dist=d;best=n}
    });
    return best;
  }
  flow.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5){
      const box=flow.getBoundingClientRect();
      const n=nearest(e.clientX-box.left,e.clientY-box.top);
      if(n>=0)select(n);
    }
    drag=null;
  };
  flow.onlostpointercapture=()=>{drag=null};
  flow.onkeydown=e=>{
    const moves={ArrowLeft:[.18,0],ArrowRight:[-.18,0],ArrowDown:[0,.14],ArrowUp:[0,-.14]};
    if(e.key==='Home'){e.preventDefault();focus(index);return}
    const step=moves[e.key];if(!step)return;
    e.preventDefault();targetLon+=step[0];targetLat=clamp(targetLat+step[1],-1.35,1.35);request();
  };
  document.getElementById('home').onclick=()=>{goal=.77;zoomText();focus(index)};
  const motion=document.getElementById('motion'),zoom=document.getElementById('zoom');
  function zoomText(){
    zoom.title=goal>.8?'缩小地球':'放大地球';zoom.setAttribute('aria-label',zoom.title);
    zoom.innerHTML=icon(goal>.8?'shrink':'zoom');
  }
  zoom.onclick=()=>{goal=goal>.8 ? .77:.96;zoomText();request()};
  function setPlaying(state){
    playing=state;motion.title=playing?'暂停粒子':'播放粒子';motion.setAttribute('aria-label',motion.title);
    motion.innerHTML=icon(playing?'pause':'play');request();
  }
  motion.onclick=()=>setPlaying(!playing);
  reduced.addEventListener('change',()=>setPlaying(!reduced.matches));
  document.addEventListener('visibilitychange',request);
  new ResizeObserver(resize).observe(scene);
  surface.addEventListener('webglcontextlost',e=>{
    e.preventDefault();fallback();resize();
  });
  setPlaying(playing);focus(0,true);resize();
  return {focus,display(v){visible=v;if(v){resize();request()}}};
}
