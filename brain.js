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
  // Places for ideas are taken in an order that keeps each new one as far as possible from the ones before it.
  for(const r of Object.values(M.spots))for(const by in r){const rest=[...r[by]], out=[rest.shift()], gap=a=>Math.min(...out.map(b=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])));while(rest.length){rest.sort((a,b)=>gap(b)-gap(a));out.push(rest.shift())}r[by]=out}
  document.getElementById('lic').textContent=Object.entries(M.licenses).map(e=>e.join('\n\n')).join('\n\n\n');
  const bin=await new Response(new Blob([Uint8Array.from(atob(M.data),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();

  const cv=document.getElementById('gl'), R=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
  R.setPixelRatio(Math.min(devicePixelRatio,2)); R.toneMapping=T.ACESFilmicToneMapping; R.toneMappingExposure=1;
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(32,1,5,2000), ctl=new OrbitControls(cam,cv);
  cam.up.set(0,0,1); ctl.enableDamping=true; ctl.enablePan=false; ctl.minDistance=95; ctl.maxDistance=1200;

  // An operating-theatre light rig, used only for reflections and soft fill.
  { const rig=new T.Scene(), lamp=(x,y,z,w,h,c,k)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);rig.add(m)};
    rig.background=new T.Color(0x0b0809);
    lamp(-3,2,9,5,3,0xfff3e8,9); lamp(5,-4,7,2.5,2.5,0xffffff,11); lamp(-9,-3,2,2,7,0xbfd4ff,3); lamp(9,4,1,2,7,0xffc7b0,3); lamp(0,9,3,7,2,0xffe9dc,3); lamp(0,0,-9,12,12,0x5a1c18,.8);
    const g=new T.PMREMGenerator(R); scene.environment=g.fromScene(rig,.015).texture; scene.environmentIntensity=.42; g.dispose(); }
  const key=new T.DirectionalLight(0xfff0e4,1.75), rim=new T.DirectionalLight(0x8db8ff,2.6), warm=new T.DirectionalLight(0xffa270,1.3); cam.add(key,rim,warm); key.position.set(-120,170,160); rim.position.set(170,60,-120); warm.position.set(-170,-90,-110); scene.add(cam);

  // The part of the brain that belongs to the open type or idea lights up in its color.
  const hot={hotA:{value:V()},hotB:{value:V()},hotC:{value:new T.Color()},hotK:{value:0}}; let heat=0;

  // Tissue shader: baked occlusion (x: deep folds, y: contact), blood showing through where light cannot reach, fine bumps.
  const tissue=(kind,o)=>{
    const m=new T.MeshPhysicalMaterial({roughness:.5,clearcoat:.85,clearcoatRoughness:.2,ior:1.38,...o});
    m.customProgramCacheKey=()=>kind;
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,hot);
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 occ;attribute float wide;varying vec2 vO;varying vec3 vP;varying float vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=occ;vP=position;vW=wide;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform vec3 hotA,hotB,hotC;uniform float hotK;varying vec2 vO;varying vec3 vP;varying float vW;
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float bump(vec3 p){
${kind==='cerebellum'?`float a=atan(p.z+34.,-(p.y+30.));return smoothstep(0.,.3,abs(sin(a*6.5+ns(p*.05)*1.5)))*1.1+ns(p*1.9)*.1;`
 :kind==='vessel'?'return ns(p*1.4)*.12;':'return ns(p*.42)*.5+ns(p*1.3)*.2+ns(p*3.7)*.07;'}}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
float deep=smoothstep(.02,.62,vO.x),near_=smoothstep(.1,.85,vO.y);
${kind==='vessel'?'diffuseColor.rgb*=.75+.5*ns(vP*.35);float big=smoothstep(.09,.34,vW);diffuseColor.rgb=mix(vec3(.50,.13,.11),diffuseColor.rgb,big);diffuseColor.a*=mix(.30,.96,big);':`
float mott=ns(vP*.13)*.6+ns(vP*.5)*.3+ns(vP*2.6)*.1;
vec3 pale=mix(vec3(.56,.285,.225),vec3(.74,.50,.40),mott);
vec3 blood=vec3(.27,.028,.03);
diffuseColor.rgb=mix(blood,pale,deep*.8+.2*near_);
float cap=smoothstep(.56,.72,1.-abs(ns(vP*.62)*2.-1.))*smoothstep(.35,.75,ns(vP*.19+7.));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.11,.10),cap*.34);
float web=smoothstep(.80,.96,1.-abs(ns(vP*1.15+3.)*2.-1.))*smoothstep(.3,.7,ns(vP*.23+2.));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.10,.10),web*.30*deep);
${kind==='cerebellum'?`float an=atan(vP.z+34.,-(vP.y+30.)),lw=an*46.+ns(vP*.09)*6.,aa=length(vec2(length(dFdx(vP)),length(dFdy(vP))))*2.2;
float leaf=mix(smoothstep(0.,.55+aa*.5,abs(sin(lw))),.72,smoothstep(.5,1.5,aa)),fis=smoothstep(0.,.25,abs(sin(an*6.5+ns(vP*.05)*1.5)));
diffuseColor.rgb*=mix(vec3(.40,.17,.15),vec3(.97,.82,.77),leaf*(.45+.55*fis));`:''}
${kind==='stem'?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.76,.64),.5);':''}`}`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{float h=bump(vP);vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1)*faceDirection;
float fade=clamp(1.3-length(vec2(length(sx),length(sy)))*1.4,0.,1.);
vec3 gr=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2);normal=normalize(abs(dt)*normal-gr*fade);}`)
      .replace('#include <clearcoat_normal_fragment_maps>','#include <clearcoat_normal_fragment_maps>\nclearcoatNormal=normalize(mix(clearcoatNormal,normal,.65));') // the wet film follows the bumps, so it glistens in small spots
      .replace('#include <opaque_fragment>',`
${kind==='vessel'?'float shade=mix(.45,1.,deep);':'float shade=mix(.07,1.,smoothstep(0.,.6,vO.x))*mix(.5,1.,near_);'}
vec3 glow=vec3(.30,.045,.03)*pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.2)*.55;
outgoingLight=outgoingLight*mix(vec3(shade),vec3(1.),vec3(.13,.015,.01))+glow*shade;
{ // light leaks through soft tissue where it turns away from the lamp
float nl=dot(normal,normalize(vec3(-120.,170.,160.)));outgoingLight+=vec3(.20,.028,.02)*smoothstep(-.4,.08,nl)*(1.-smoothstep(.08,.6,nl))*shade;
float hd=min(distance(vP,hotA),distance(vP,hotB)),hz=hotK*exp(-hd*hd/760.);outgoingLight=mix(outgoingLight,dot(outgoingLight,vec3(.4,.4,.2))*hotC*2.3+hotC*.05,hz);}
#ifdef USE_CLEARCOAT
outgoingLight+=clearcoatSpecularDirect*shade*.75;
#endif
#include <opaque_fragment>`);
    }; return m;
  };
  const mats={L:tissue('cortex'),C:tissue('cerebellum',{clearcoat:.6}),B:tissue('stem'),A:tissue('vessel',{color:0xa81c1c,transparent:true,roughness:.3,clearcoat:1,clearcoatRoughness:.08}),V:tissue('vessel',{color:0x5a1a34,transparent:true,roughness:.3,clearcoat:1,clearcoatRoughness:.08})}; mats.R=mats.L;
  const brain=new T.Group(), solid=[]; scene.add(brain);
  let o=0; for(const [k,[nv,nf]] of Object.entries(M.parts)){
    const pos=new Float32Array(nv*3), nor=new Int8Array(nv*4), occ=new Uint8Array(nv*2), d=new DataView(bin), u=new Uint8Array(bin);
    for(let c=0;c<3;c++){let s=0;for(let i=0;i<nv;i++){s=(s+d.getInt16(o+(c*nv+i)*2,true))<<16>>16;pos[i*3+c]=s*M.scale}} o+=nv*6;
    for(let c=0;c<3;c++)for(let i=0;i<nv;i++)nor[i*4+c]=u[o+c*nv+i]; o+=nv*3;
    for(let i=0;i<nv;i++){occ[i*2]=u[o+i];occ[i*2+1]=u[o+nv+i]} o+=nv*2;
    const n=nf*3, idx=new Uint32Array(n); let s=0; for(let i=0;i<n;i++){s=(s+(u[o+i]|u[o+n+i]<<8|u[o+2*n+i]<<16|u[o+3*n+i]<<24))|0;idx[i]=s} o+=n*4;
    const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(pos,3)); g.setAttribute('normal',new T.InterleavedBufferAttribute(new T.InterleavedBuffer(nor,4),3,0,true)); g.setAttribute('occ',new T.BufferAttribute(occ,2,true)); // Vessels are tubes made of rings of 5 (arteries) or 7 (veins) points, so a ring's size is the vessel's thickness.
    const side={A:5,V:7}[k], w=new Float32Array(nv).fill(1); if(side)for(let i=0;i<nv;i+=side){const c=[0,1,2].map(a=>{let q=0;for(let j=0;j<side;j++)q+=pos[(i+j)*3+a];return q/side});w.fill(Math.hypot(pos[i*3]-c[0],pos[i*3+1]-c[1],pos[i*3+2]-c[2]),i,i+side)} g.setAttribute('wide',new T.BufferAttribute(w,1)); g.setIndex(new T.BufferAttribute(idx,1));
    const m=new T.Mesh(g,mats[k]); brain.add(m); if('LRC'.includes(k))solid.push(m);
  }

  // Ideas: a glowing point on the surface each. Links: threads arching over the brain with a pulse running along.
  const COL={me:new T.Color('#ffcf33'),dad:new T.Color('#86c5ff')}, marks=new T.Group(), arcs=new T.Group(); scene.add(marks,arcs);
  const pics=new Map(), pic=c=>{if(!pics.has(c)){const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;pics.set(c,t)}return new T.Sprite(new T.SpriteMaterial({map:pics.get(c),depthWrite:false,toneMapped:false}))}, halo=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.25,'rgba(255,255,255,.4)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new T.CanvasTexture(c)})();
  const time={value:0}, box=document.getElementById('labels'); let labels=[], at={};
  const label=(key,cls,html,p,n,data)=>{
    let l=labels.find(l=>l.key===key); if(!l){l={key,el:document.createElement('button')};l.el.tabIndex=-1;box.append(l.el);labels.push(l)}
    l.el.className='lb '+cls; if(l.html!==html)l.el.innerHTML=l.html=html; for(const k in l.el.dataset)delete l.el.dataset[k]; Object.assign(l.el.dataset,data); l.p=p;l.n=n;l.live=true;l.w=0;
  };
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const spot=(r,by,n)=>{const s=M.spots[r][by], a=s[n%s.length], N=V(a[3],a[4],a[5]).normalize(); return{p:V(a[0],a[1],a[2]).addScaledVector(N,4+Math.floor(n/s.length)*5),n:N}};
  function sync(){
    const S=app.state(), count={}; at={}; labels.forEach(l=>l.live=false);
    marks.children.forEach(m=>{m.material.dispose()}); marks.clear(); arcs.children.forEach(m=>{m.geometry.dispose();m.material.dispose()}); arcs.clear();
    for(const i of [...S.ideas].reverse()){
      if(!COL[i.by])continue; const r=S.regions[i.cat], k=r+i.by, q=spot(r,i.by,count[k]=(count[k]??-1)+1), on=S.sel.includes(i.id), show=S.hit(i); at[i.id]=q; q.c=COL[i.by];
      const c=on?new T.Color('#fff'):COL[i.by], b=pic(app.art.planet(i.by,i.id)); b.material.opacity=show?1:.25; b.position.copy(q.p); b.scale.setScalar(on?10:7); b.renderOrder=2;
      const h=new T.Sprite(new T.SpriteMaterial({map:halo,color:c,blending:T.AdditiveBlending,depthWrite:false,opacity:show?.42:.06})); h.position.copy(q.p); h.scale.setScalar(on?25:17); h.renderOrder=1; marks.add(b,h);
      if(show)label('i'+i.id,on?'on':'',`<i class="dot ${i.by==='dad'?'dad':''}"></i>${esc(i.title)}`,q.p,q.n,{id:i.id});
    }
    // Each type is a bigger point above the gap between the halves, front to back in the order its regions lie.
    const back=t=>M.spots[S.regions[t.name]].me[0][1];
    [...S.types].sort((p,q)=>back(q)-back(p)).forEach((t,n,all)=>{
      const w=Math.PI*(.27+.56*(n+.5)/all.length), d=V(0,Math.cos(w),Math.sin(w)), p=d.clone().multiplyScalar(1/Math.hypot(d.y/88,d.z/66)+12), c=new T.Color(t.color); at[t.id]={p,n:d,c,cat:t.name};
      const m=pic(app.art.sun(t.color)); m.position.copy(p); m.scale.setScalar(33); m.renderOrder=3; marks.add(m);
      label('h'+t.name,'hub',esc(t.text),p,d,{cat:t.name});
    });
    for(const l of S.links){
      const a=at[l.a], b=at[l.b]; if(!a||!b)continue; const own=l.a[0]==='#', on=S.sel.includes(l.a)||S.sel.includes(l.b), len=a.p.distanceTo(b.p);
      const da=a.p.clone().normalize(), dd=b.p.clone().normalize(), lift=T.MathUtils.smoothstep((1-da.dot(dd))/2,.55,.9);
      // One smooth arch that clears the brain's outline (an ellipsoid just outside it), over the top when the ends face away from each other.
      const curve=new T.CatmullRomCurve3(Array.from({length:25},(_,n)=>{const t=n/24, s=Math.sin(Math.PI*t), d=da.clone().lerp(dd,t); d.z+=.95*lift*s; d.normalize();
        const base=T.MathUtils.lerp(a.p.length(),b.p.length(),t), shell=1/Math.hypot(d.x/74,d.y/88,d.z/66); return d.multiplyScalar(base+(Math.max(0,shell-base)+len*.09)*s**.8)}));
      const m=new T.Mesh(new T.TubeGeometry(curve,80,on?.34:own?.16:.24,6),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:time,o:{value:arcs.children.length*.37},k:{value:on?1:S.sel.length?.12:own?.45:.75},c:{value:a.c.clone().convertLinearToSRGB()},e:{value:b.c.clone().convertLinearToSRGB()}},
        vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'uniform float t,k,o;uniform vec3 c,e;varying vec2 u;void main(){float d=fract(u.x-t*.13-o);float p=exp(-pow((d-.5)*44.,2.));gl_FragColor=vec4(mix(mix(c,e,u.x),vec3(1.),p*.65),min(1.,k*(.85+p)));}'})); m.renderOrder=1; arcs.add(m);
    }
    const pick=S.sel.length?S.sel.map(i=>at[i]).filter(Boolean):S.cat&&S.regions[S.cat]?['me','dad'].map(b=>spot(S.regions[S.cat],b,0)):[];
    heat=pick.length?.85:0; if(heat){hot.hotA.value.copy(pick[0].p);hot.hotB.value.copy(pick.at(-1).p);const c=S.cat||S.ideas.find(i=>i.id===S.sel[0])?.cat;const q=hot.hotC.value.copy(at['#'+c]?.c||COL.me), m=Math.max(q.r,q.g,q.b);q.setRGB((q.r/m)**1.7,(q.g/m)**1.7,(q.b/m)**1.7)}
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
    const seen=q=>{const v=q.p.clone().project(cam);if(v.z>1)return 99;ray.set(cam.position,q.p.clone().sub(cam.position).normalize());const b=ray.intersectObjects(solid)[0];return b&&b.distance<cam.position.distanceTo(q.p)-4?99:Math.hypot((v.x+1)*W/2-e.clientX,(1-v.y)*H/2-e.clientY)};
    const best=Object.entries(at).map(([id,q])=>({id,q,d:seen(q)})).sort((x,y)=>x.d-y.d)[0]; if(best?.d<18)return best.q.cat?app.openCat(best.q.cat):app.pick(best.id,e);
    ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam); const h=ray.intersectObjects(solid)[0]; if(!h)return;
    const near=(x,y)=>x.p.distanceTo(h.point)-y.p.distanceTo(h.point);
    app.openRegion(Object.keys(M.spots).flatMap(r=>['me','dad'].map(b=>({r,p:spot(r,b,0).p}))).sort(near)[0].r);
  });

  let W=0,H=0,ox=0,oy=0; const tmp=V(), eye=V();
  const rank=l=>l.el.classList.contains('on')?2:l.el.classList.contains('hub')?1:0, clock=new T.Clock(); cam.position.set(0,-280,250); api.fly('all'); flight.d0.multiplyScalar(1.5);
  function frame(){
    const dt=Math.min(clock.getDelta(),.05); time.value+=calm?0:dt; hot.hotK.value+=(heat-hot.hotK.value)*(calm?1:1-Math.exp(-dt*4));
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
      const hub=l.el.classList.contains('hub'), x=hub?px-l.w/2:l.key[0]==='s'?Math.max(8,Math.min(W-8-l.w,px+13)):px+13+l.w>edge?px-13-l.w:px+13, r=[x,y-13,x+l.w,y+13], clash=used.some(u=>r[0]<u[2]&&r[2]>u[0]&&r[1]<u[3]&&r[3]>u[1]), off=face<(hub?-.35:.08)||tmp.z>1||clash;
      l.el.classList.toggle('off',off); if(!off){used.push(r);l.el.style.transform=`translate(${x}px,${y-(hub?16:13)}px)`}
    }
  }
  sync(); document.getElementById('load').hidden=true; window.brainReady=api;
  window.brainAt=id=>{const v=at[id].p.clone().project(cam);return[(v.x+1)*W/2,(1-v.y)*H/2]};
  return api;
}
