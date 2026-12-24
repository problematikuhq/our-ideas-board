// The 3D brain: loads brain.json, shades it as wet tissue, and places ideas and links on it.
async function startBrain(app){
  const load=document.querySelector('#load i'), res=await fetch('brain.json');
  if(!res.ok)throw Error('brain.json '+res.status);
  const [T,{OrbitControls},json]=await Promise.all([import('three'),import('orbit'),(async()=>{
    const rd=res.body.getReader(), parts=[]; let got=0;
    for(;;){const {done,value}=await rd.read(); if(done)break; parts.push(value); got+=value.length; load.style.width=Math.min(100,got/50400)+'%'}
    return new Blob(parts).text();
  })()]);
  const M=JSON.parse(json), V=(...a)=>new T.Vector3(...a);
  document.getElementById('lic').textContent=Object.entries(M.licenses).map(e=>e.join('\n\n')).join('\n\n\n');
  const bin=await new Response(new Blob([Uint8Array.from(atob(M.data),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();

  const cv=document.getElementById('gl'), R=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
  R.setPixelRatio(Math.min(devicePixelRatio,2)); R.toneMapping=T.ACESFilmicToneMapping; R.toneMappingExposure=1.05;
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(32,1,5,2000), ctl=new OrbitControls(cam,cv);
  cam.up.set(0,0,1); ctl.enableDamping=true; ctl.enablePan=false; ctl.minDistance=95; ctl.maxDistance=1200;

  // An operating-theatre light rig, used only for reflections and soft fill.
  { const rig=new T.Scene(), lamp=(x,y,z,w,h,c,k)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);rig.add(m)};
    rig.background=new T.Color(0x0b0809);
    lamp(-3,2,9,5,3,0xfff3e8,9); lamp(5,-4,7,2.5,2.5,0xffffff,11); lamp(-9,-3,2,2,7,0xbfd4ff,3); lamp(9,4,1,2,7,0xffc7b0,3); lamp(0,9,3,7,2,0xffe9dc,3); lamp(0,0,-9,12,12,0x5a1c18,.8);
    const g=new T.PMREMGenerator(R); scene.environment=g.fromScene(rig,.015).texture; scene.environmentIntensity=.5; g.dispose(); }
  const key=new T.DirectionalLight(0xfff1e6,2.3), rim=new T.DirectionalLight(0xff9a86,1.1); cam.add(key,rim); key.position.set(-120,170,160); rim.position.set(170,-60,-140); scene.add(cam);

  // Tissue shader: baked occlusion (x: deep folds, y: contact), blood showing through where light cannot reach, fine bumps.
  const tissue=(kind,o)=>{
    const m=new T.MeshPhysicalMaterial({roughness:.5,clearcoat:1,clearcoatRoughness:.13,ior:1.38,...o});
    m.customProgramCacheKey=()=>kind;
    m.onBeforeCompile=s=>{
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 occ;varying vec2 vO;varying vec3 vP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=occ;vP=position;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vO;varying vec3 vP;
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float bump(vec3 p){
${kind==='cerebellum'?`float a=atan(p.z+34.,-(p.y+30.));return smoothstep(0.,.3,abs(sin(a*6.5+ns(p*.05)*1.5)))*1.1+ns(p*1.9)*.1;`
 :kind==='vessel'?'return ns(p*1.4)*.12;':'return ns(p*.42)*.5+ns(p*1.3)*.2+ns(p*3.7)*.07;'}}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
float deep=smoothstep(.02,.62,vO.x),near_=smoothstep(.1,.85,vO.y);
${kind==='vessel'?'diffuseColor.rgb*=.75+.5*ns(vP*.35);':`
float mott=ns(vP*.13)*.6+ns(vP*.5)*.3+ns(vP*2.6)*.1;
vec3 pale=mix(vec3(.66,.36,.30),vec3(.80,.53,.44),mott);
vec3 blood=vec3(.25,.03,.03);
diffuseColor.rgb=mix(blood,pale,deep*.8+.2*near_);
float cap=smoothstep(.56,.72,1.-abs(ns(vP*.62)*2.-1.))*smoothstep(.35,.75,ns(vP*.19+7.));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.13,.11),cap*.30);
${kind==='cerebellum'?`float an=atan(vP.z+34.,-(vP.y+30.)),lw=an*46.+ns(vP*.09)*6.,aa=length(vec2(length(dFdx(vP)),length(dFdy(vP))))*2.2;
float leaf=mix(smoothstep(0.,.55+aa*.5,abs(sin(lw))),.72,smoothstep(.5,1.5,aa)),fis=smoothstep(0.,.25,abs(sin(an*6.5+ns(vP*.05)*1.5)));
diffuseColor.rgb*=mix(vec3(.40,.17,.15),vec3(.97,.82,.77),leaf*(.45+.55*fis));`:''}
${kind==='stem'?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.76,.64),.5);':''}`}`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{float h=bump(vP);vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1)*faceDirection;
float fade=clamp(1.3-length(vec2(length(sx),length(sy)))*1.4,0.,1.);
vec3 gr=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2);normal=normalize(abs(dt)*normal-gr*fade);}`)
      .replace('#include <opaque_fragment>',`
${kind==='vessel'?'float shade=mix(.45,1.,deep);':'float shade=mix(.07,1.,smoothstep(0.,.6,vO.x))*mix(.5,1.,near_);'}
vec3 glow=vec3(.30,.045,.03)*pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.2)*.55;
outgoingLight=outgoingLight*mix(vec3(shade),vec3(1.),vec3(.13,.015,.01))+glow*shade;
#ifdef USE_CLEARCOAT
outgoingLight+=clearcoatSpecularDirect*shade*1.1;
#endif
#include <opaque_fragment>`);
    }; return m;
  };
  const mats={L:tissue('cortex'),C:tissue('cerebellum',{clearcoat:.6}),B:tissue('stem'),A:tissue('vessel',{color:0xc4181a,roughness:.3,clearcoat:1,clearcoatRoughness:.08}),V:tissue('vessel',{color:0x6a1a33,roughness:.3,clearcoat:1,clearcoatRoughness:.08})}; mats.R=mats.L;
  const brain=new T.Group(), solid=[]; scene.add(brain);
  let o=0; for(const [k,[nv,nf]] of Object.entries(M.parts)){
    const pos=new Float32Array(nv*3), nor=new Int8Array(nv*4), occ=new Uint8Array(nv*2), d=new DataView(bin), u=new Uint8Array(bin);
    for(let c=0;c<3;c++){let s=0;for(let i=0;i<nv;i++){s=(s+d.getInt16(o+(c*nv+i)*2,true))<<16>>16;pos[i*3+c]=s*M.scale}} o+=nv*6;
    for(let c=0;c<3;c++)for(let i=0;i<nv;i++)nor[i*4+c]=u[o+c*nv+i]; o+=nv*3;
    for(let i=0;i<nv;i++){occ[i*2]=u[o+i];occ[i*2+1]=u[o+nv+i]} o+=nv*2;
    const n=nf*3, idx=new Uint32Array(n); let s=0; for(let i=0;i<n;i++){s=(s+(u[o+i]|u[o+n+i]<<8|u[o+2*n+i]<<16|u[o+3*n+i]<<24))|0;idx[i]=s} o+=n*4;
    const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(pos,3)); g.setAttribute('normal',new T.InterleavedBufferAttribute(new T.InterleavedBuffer(nor,4),3,0,true)); g.setAttribute('occ',new T.BufferAttribute(occ,2,true)); g.setIndex(new T.BufferAttribute(idx,1));
    const m=new T.Mesh(g,mats[k]); brain.add(m); if('LRC'.includes(k))solid.push(m);
  }

  // Ideas: a glowing point on the surface each. Links: threads arching over the brain with a pulse running along.
  const COL={me:new T.Color('#ffcf33'),dad:new T.Color('#86c5ff')}, marks=new T.Group(), arcs=new T.Group(); scene.add(marks,arcs);
  const ball=new T.SphereGeometry(1,20,14), halo=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.25,'rgba(255,255,255,.4)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new T.CanvasTexture(c)})();
  const time={value:0}, box=document.getElementById('labels'); let labels=[], at={};
  const label=(key,cls,html,p,n,data)=>{
    let l=labels.find(l=>l.key===key); if(!l){l={key,el:document.createElement('button')};l.el.tabIndex=-1;box.append(l.el);labels.push(l)}
    l.el.className='lb '+cls; if(l.html!==html)l.el.innerHTML=l.html=html; for(const k in l.el.dataset)delete l.el.dataset[k]; Object.assign(l.el.dataset,data); l.p=p;l.n=n;l.live=true;l.w=0;
  };
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const spot=(r,by,n)=>{const s=M.spots[r][by], a=s[n%s.length], N=V(a[3],a[4],a[5]).normalize(); return{p:V(a[0],a[1],a[2]).addScaledVector(N,1.4+Math.floor(n/s.length)*5),n:N}};
  function sync(){
    const S=app.state(), count={}; at={}; labels.forEach(l=>l.live=false);
    marks.children.forEach(m=>{m.material.dispose()}); marks.clear(); arcs.children.forEach(m=>{m.geometry.dispose();m.material.dispose()}); arcs.clear();
    for(const i of [...S.ideas].reverse()){
      if(!COL[i.by])continue; const r=S.regions[i.cat], k=r+i.by, q=spot(r,i.by,count[k]=(count[k]??-1)+1), on=S.sel.includes(i.id), show=S.hit(i); at[i.id]=q;
      const c=on?new T.Color('#ff6b81'):COL[i.by], b=new T.Mesh(ball,new T.MeshBasicMaterial({color:c.clone().multiplyScalar(show?1.6:.25)})); b.position.copy(q.p); b.scale.setScalar(on?1.7:1.15);
      const h=new T.Sprite(new T.SpriteMaterial({map:halo,color:c,blending:T.AdditiveBlending,depthWrite:false,opacity:show?.9:.1})); h.position.copy(q.p).addScaledVector(q.n,1.5); h.scale.setScalar(on?19:12); marks.add(b,h);
      if(show)label('i'+i.id,on?'on':'',`<i class="dot ${i.by==='dad'?'dad':''}"></i>${esc(i.title)}`,q.p,q.n,{id:i.id});
    }
    // Each type is a bigger point above the gap between the halves, front to back in the order its regions lie.
    const back=t=>M.spots[S.regions[t.name]].me[0][1];
    [...S.types].sort((p,q)=>back(q)-back(p)).forEach((t,n,all)=>{
      const w=Math.PI*(.24+.52*(n+.5)/all.length), d=V(0,Math.cos(w),Math.sin(w)), p=d.clone().multiplyScalar(1/Math.hypot(d.y/88,d.z/66)+9), c=new T.Color(t.color); at[t.id]={p,n:d};
      const m=new T.Mesh(ball,new T.MeshBasicMaterial({color:c})); m.position.copy(p); m.scale.setScalar(2.6); const h=new T.Sprite(new T.SpriteMaterial({map:halo,color:c,blending:T.AdditiveBlending,depthWrite:false,opacity:.7})); h.position.copy(p); h.scale.setScalar(22); marks.add(m,h);
      label('h'+t.name,'hub',esc(t.text),p,d,{cat:t.name});
    });
    for(const l of S.links){
      const a=at[l.a], b=at[l.b]; if(!a||!b)continue; const on=!S.sel.length||S.sel.includes(l.a)||S.sel.includes(l.b), len=a.p.distanceTo(b.p), up=3+len*.07;
      const da=a.p.clone().normalize(), dd=b.p.clone().normalize(), far=(1-da.dot(dd))/2;
      // Follow the brain's outline (an ellipsoid just outside it), going over the top when the ends face away from each other.
      const curve=new T.CatmullRomCurve3(Array.from({length:17},(_,n)=>{const t=n/16, s=Math.sin(Math.PI*t), d=da.clone().lerp(dd,t); d.z+=.95*far*s; d.normalize();
        const shell=1/Math.hypot(d.x/74,d.y/88,d.z/66), base=T.MathUtils.lerp(a.p.length(),b.p.length(),t), k=T.MathUtils.smoothstep(Math.min(t,1-t),0,.22); return d.multiplyScalar(n%16?Math.max(base,T.MathUtils.lerp(base,shell,k))+up*s**.6:base)}));
      arcs.add(new T.Mesh(new T.TubeGeometry(curve,72,on?.36:.22,7),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:time,k:{value:on?1:.22},c:{value:new T.Color(l.color||'#ff475c').convertLinearToSRGB()}},
        vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'uniform float t,k;uniform vec3 c;varying vec2 u;void main(){float d=fract(u.x-t*.22);float p=exp(-pow((d-.5)*26.,2.));gl_FragColor=vec4(mix(c,vec3(1.,.93,.85),p)*(.75+p*2.4)*k,1.);}'})));
    }
    for(const [by,x] of [['me',-1],['dad',1]])label('s'+by,'side',`<i class="dot ${by==='dad'?'dad':''}"></i>${esc(S.names[by])}`,V(x*88,-4,34),V(x*.55,0,.83),{view:by});
    labels=labels.filter(l=>l.live||(l.el.remove(),false));
  }

  const free=app.free;
  let flight=null; const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const api={sync,spin:!calm,show:on=>R.setAnimationLoop(on?frame:null),fly(to){
    const S=app.state(), f=free(); let dir, aim=V();
    // Distance at which a w by h half-size (in mm) fills the space the panels leave free.
    const fits=(w,h)=>Math.max(w/(f.w/2),h/(f.h/2))*innerHeight/2/Math.tan(cam.fov*Math.PI/360); let dist=fits(82,94)*1.08;
    if(to==='sel'||to==='cat'){
      const q=to==='sel'?S.sel.map(i=>at[i]):S.ideas.filter(i=>i.cat===S.cat).map(i=>at[i.id]), ok=q.filter(Boolean); if(!ok.length)return;
      dir=V(); const mid=V(); ok.forEach(k=>{dir.add(k.n);dir.addScaledVector(k.p,.012);mid.add(k.p)}); mid.divideScalar(ok.length);
      const wide=Math.max(...ok.map(k=>k.p.distanceTo(mid))); if(dir.length()<.35)dir.set(0,-.35,1); aim=mid.multiplyScalar(.72); dist=Math.max(135,fits(46+wide*.8,46+wide*.6));
    }else dir=to==='me'?V(-1,-.15,.35):to==='dad'?V(1,-.15,.35):V(0,-.62,.8);
    dir.normalize(); if(Math.abs(dir.z)>.97)dir.set(0,-.22,Math.sign(dir.z)*.97).normalize();
    flight={t:0,a:ctl.target.clone(),b:aim,d0:cam.position.clone().sub(ctl.target),d1:dir.multiplyScalar(dist)}; if(calm)flight.t=1; api.spin=to==='all'&&!calm;
  }};
  let down; const ray=new T.Raycaster();
  cv.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];flight=null;cv.classList.add('drag')});
  addEventListener('pointerup',()=>cv.classList.remove('drag'));
  cv.addEventListener('wheel',()=>flight=null,{passive:true});
  cv.addEventListener('click',e=>{
    if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;
    ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam); const h=ray.intersectObjects(solid)[0]; if(!h)return;
    const near=(x,y)=>x.p.distanceTo(h.point)-y.p.distanceTo(h.point), own=Object.entries(at).filter(([id])=>id[0]!=='#').map(([id,q])=>({id,p:q.p})).sort(near)[0];
    if(own&&own.p.distanceTo(h.point)<6)return app.pick(own.id);
    app.openRegion(Object.keys(M.spots).flatMap(r=>['me','dad'].map(b=>({r,p:spot(r,b,0).p}))).sort(near)[0].r);
  });

  let W=0,H=0,ox=0,oy=0; const tmp=V(), eye=V();
  const rank=l=>l.el.classList.contains('on')?2:l.el.classList.contains('hub')?1:0, clock=new T.Clock(); cam.position.set(0,-280,250); api.fly('all'); flight.d0.multiplyScalar(1.5);
  function frame(){
    const dt=Math.min(clock.getDelta(),.05); time.value+=calm?0:dt;
    if(innerWidth!==W||innerHeight!==H){W=innerWidth;H=innerHeight;R.setSize(W,H,false);cam.aspect=W/H}
    // Keep the brain centred in the space the panels leave free.
    const f=free();
    ox+=(f.x-ox)*.12; oy+=(f.y-oy)*.12; cam.setViewOffset(W,H,-ox,-oy,W,H);
    if(flight){
      flight.t=Math.min(1,flight.t+dt/1.5); const k=flight.t*flight.t*(3-2*flight.t), q=new T.Quaternion().setFromUnitVectors(flight.d0.clone().normalize(),flight.d1.clone().normalize());
      ctl.target.lerpVectors(flight.a,flight.b,k); cam.position.copy(flight.d0).normalize().applyQuaternion(new T.Quaternion().slerp(q,k)).multiplyScalar(T.MathUtils.lerp(flight.d0.length(),flight.d1.length(),k)).add(ctl.target); if(flight.t===1)flight=null;
    }
    ctl.autoRotate=api.spin&&!flight; ctl.autoRotateSpeed=.6; ctl.update(); R.render(scene,cam);
    const used=[], edge=W/2+f.x+f.w/2; eye.copy(cam.position);
    for(const l of [...labels].sort((x,y)=>rank(y)-rank(x))){
      const face=tmp.copy(eye).sub(l.p).normalize().dot(l.n); tmp.copy(l.p).project(cam); const y=(1-tmp.y)*H/2, px=(tmp.x+1)*W/2; l.w||=l.el.offsetWidth;
      const x=px+9+l.w>edge?px-9-l.w:px+9, r=[x,y-13,x+l.w,y+13], clash=used.some(u=>r[0]<u[2]&&r[2]>u[0]&&r[1]<u[3]&&r[3]>u[1]), off=face<(l.el.classList.contains('hub')?-.35:.08)||tmp.z>1||clash;
      l.el.classList.toggle('off',off); if(!off){used.push(r);l.el.style.transform=`translate(${x}px,${y-13}px)`}
    }
  }
  sync(); document.getElementById('load').hidden=true; window.brainReady=api;
  return api;
}
