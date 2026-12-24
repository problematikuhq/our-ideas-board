// The space view in real 3D: every type is a sun, its ideas are planets around it, links are arcs of light. Drag to look around, wheel to fly.
async function startGraph(app){
  const T=await import('three'), {OrbitControls}=await import('three/addons/controls/OrbitControls.js');
  const box=document.getElementById('space'), tags=document.getElementById('tags'), calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const TAU=Math.PI*2, FOV=42, TAN=Math.tan(FOV*Math.PI/360), COL={me:'#ffcf33',dad:'#86c5ff',ghost:'#9aa1af'}, HINT='#ff9a76', UP=new T.Vector3(0,1,0);
  // [picture, atmosphere, surface relief, extra]: warm planets for one person, cool ones for the other.
  const LOOK={me:[['venus','#ffb347',.5],['jupiter','#ffd9a0',0],['mars','#ff9a5c',.6],['saturn','#ffe2a8',0,'ring'],['clouds-gold','#ffd977',0],['makemake','#ffb08a',.7]],
    dad:[['earth','#6db4ff',.3,'clouds'],['neptune','#5f8dff',0],['uranus','#a6ecff',0,'ring'],['eris','#a9dcff',.7],['moon','#9cc4ff',.7],['haumea','#7db8ff',.7]]};
  const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.codePointAt(0),16777619);return(h^h>>>15)>>>0};
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

  T.ColorManagement.enabled=false; // the shaders below do their own light math
  const gl=new T.WebGLRenderer({canvas:document.getElementById('net'),antialias:true,powerPreference:'high-performance'}); gl.outputColorSpace=T.LinearSRGBColorSpace;
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(FOV,1,.15,9000), ctl=new OrbitControls(cam,box);
  Object.assign(ctl,{enableDamping:!calm,dampingFactor:.07,zoomToCursor:true,maxDistance:900,minDistance:2,rotateSpeed:.6}); cam.position.set(0,60,130);
  let ratio=Math.min(devicePixelRatio,2);

  // --- Pictures ---
  const bank=new Map(), blank=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1); blank.needsUpdate=true;
  const pic=(name,use)=>{ // a planet whose picture does not arrive keeps its plain color
    if(!bank.has(name))bank.set(name,fetch('tex/'+name).then(r=>{if(!r.ok)throw r.status;return r.blob()}).then(b=>createImageBitmap(b)).then(i=>{const t=new T.Texture(i);t.flipY=false;t.wrapS=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=Math.min(8,gl.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t}));
    bank.get(name).then(t=>{use(t);wake()},()=>{});
  };
  const clock={value:0}, px={value:.001};
  const VERT=`varying vec3 vN,vP;varying vec2 vUv;void main(){vUv=vec2(uv.x,1.-uv.y);vN=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
  const NOISE=`float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}
    float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}`;
  const ball=new T.SphereGeometry(1,64,40), quad=new T.PlaneGeometry(2,2), glowing={transparent:true,depthWrite:false,blending:T.AdditiveBlending};
  const mat=(uniforms,fragmentShader,more={})=>new T.ShaderMaterial({uniforms,vertexShader:VERT,fragmentShader,...more});

  const sunMat=color=>mat({map:{value:blank},c:{value:new T.Color(color)},t:clock,dim:{value:1}},`uniform sampler2D map;uniform vec3 c;uniform float t,dim;varying vec3 vN,vP;varying vec2 vUv;
    void main(){float h=texture2D(map,vUv+vec2(t*.0014,0.)).g*.62+texture2D(map,vec2(vUv.x*2.-t*.0021,vUv.y)).g*.5,m=clamp(dot(normalize(vN),normalize(cameraPosition-vP)),0.,1.);
    vec3 k=mix(c*.42,c*1.08,smoothstep(.12,.6,h));k=mix(k,mix(c,vec3(1.),.88),smoothstep(.5,1.02,h));k=k*mix(.86,1.12,m)+c*pow(1.-m,2.5)*.6;gl_FragColor=vec4(k*dim,1.);}`);
  // Fire and glow around a sun: a flat card that always faces the camera, 5 sun radii wide.
  const fireMat=(color,seed)=>mat({c:{value:new T.Color(color)},t:clock,dim:{value:1},s:{value:seed}},`uniform vec3 c;uniform float t,dim,s;varying vec2 vUv;${NOISE}
    void main(){vec2 p=(vUv*2.-1.)*5.;float r=length(p);if(r>5.)discard;vec2 d=p/max(r,.001);float q=max(r-1.,0.),n=fbm(vec3(d*2.1+s,r*.65-t*.1)),f=fbm(vec3(d*6.5-s,r*.4-t*.16));
    float a=exp(-q*3.2)*.85+exp(-q*1.35)*smoothstep(.36,.78,n*.62+f*.5)*.75+exp(-q*.95)*.2;
    gl_FragColor=vec4(mix(c,vec3(1.),exp(-q*6.)*.65)*a*smoothstep(5.,2.4,r)*dim,1.);}`,glowing);
  const LIGHT=`uniform vec3 sun,tint,air;uniform float dim;`;
  const planetMat=([,air,rough])=>mat({map:{value:blank},cloud:{value:blank},base:{value:new T.Color(air)},ready:{value:0},sea:{value:0},rough:{value:rough},sun:{value:V()},tint:{value:new T.Color('#fff')},air:{value:new T.Color(air)},dim:{value:1},t:clock},
    `uniform sampler2D map,cloud;uniform vec3 base;uniform float ready,rough,sea,t;${LIGHT}varying vec3 vN,vP;varying vec2 vUv;
    float lum(vec2 u){return dot(texture2D(map,u).rgb,vec3(.33));}
    void main(){vec3 N=normalize(vN),E=normalize(cameraPosition-vP),L=normalize(sun-vP);vec3 k=mix(base*.6,texture2D(map,vUv).rgb,ready);
    vec3 X=normalize(cross(vec3(0.,1.,.001),N)),Y=cross(N,X);float o=.0011,h=lum(vUv);vec3 B=normalize(N-rough*ready*3.*(X*(lum(vUv+vec2(o,0.))-h)-Y*(lum(vUv+vec2(0.,o))-h)));
    float w=smoothstep(.12,.75,texture2D(cloud,vUv+vec2(t*.0009,0.)).r),water=sea*ready*smoothstep(.06,.2,k.b-k.r)*(1.-w);k=pow(mix(k,vec3(1.),w*.92),vec3(2.2));
    float fill=mix(.05,.5,smoothstep(14.,70.,distance(cameraPosition,vP)))*max(dot(B,E),0.),g=dot(N,L),day=smoothstep(-.12,.3,g)*max(dot(mix(B,N,w),L)*.92+.08,0.),f=1.-max(dot(N,E),0.);
    vec3 c=k*(day*1.55*tint+fill+vec3(.017,.021,.034));c+=water*pow(max(dot(reflect(-L,N),E),0.),38.)*vec3(.9,.85,.7)*day;c+=air*air*pow(f,3.2)*(smoothstep(-.25,.6,g)*.95+.035);
    gl_FragColor=vec4(pow(c,vec3(.4545))*dim,1.);}`);
  const airMat=air=>mat({sun:{value:V()},air:{value:new T.Color(air)},dim:{value:1}},`uniform vec3 sun,air;uniform float dim;varying vec3 vN,vP;
    void main(){vec3 N=normalize(vN),E=normalize(cameraPosition-vP);float a=pow(clamp(-dot(N,E)*1.75,0.,1.),2.6)*smoothstep(-.35,.65,dot(N,normalize(sun-vP)));gl_FragColor=vec4(air*a*.85*dim,1.);}`,{...glowing,side:T.BackSide});
  const ringMat=(ice,mid)=>mat({map:{value:blank},sun:{value:V()},mid:{value:mid},r:{value:1},ice:{value:new T.Color(ice)},dim:{value:1}},`uniform sampler2D map;uniform vec3 sun,mid,ice;uniform float r,dim;varying vec3 vP;
    void main(){float d=length(vP-mid)/r,u=(d-1.3)/1.05;if(u<0.||u>1.)discard;vec4 k=texture2D(map,vec2(u,.5));vec3 L=normalize(sun-vP),q=mid-vP;float a=dot(q,L),s=a>0.?smoothstep(.93,1.04,length(q-L*a)/r):1.;
    gl_FragColor=vec4(k.rgb*ice*(.07+s*1.1)*dim,k.a*.95);}`,{transparent:true,side:T.DoubleSide,depthWrite:false});
  // Links and orbits have a width in pixels, whatever the distance.
  const strip=new T.BufferGeometry(); {const P=[],I=[],N=72;for(let i=0;i<=N;i++){P.push(i/N,-1,0,i/N,1,0);if(i<N){const a=i*2;I.push(a,a+1,a+2,a+1,a+3,a+2)}}strip.setAttribute('position',new T.Float32BufferAttribute(P,3));strip.setIndex(I)}
  const lineMat=(a,b,dash)=>new T.ShaderMaterial({uniforms:{A:{value:V()},M:{value:V()},B:{value:V()},ca:{value:new T.Color(a)},cb:{value:new T.Color(b)},k:{value:0},w:{value:1.4},p:{value:-1},dash:{value:dash?1:0},px},
    vertexShader:`uniform vec3 A,M,B;uniform float w,px;varying float t,s;vec3 at(float t){return mix(mix(A,M,t),mix(M,B,t),t);}
    void main(){t=position.x;s=position.y;vec4 p=viewMatrix*vec4(at(t),1.);vec3 g=mat3(viewMatrix)*(mix(M-A,B-M,t));p.xyz+=normalize(cross(g,p.xyz)+1e-5)*s*(w*.5+.9)*px*max(-p.z,0.);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform vec3 ca,cb;uniform float k,w,p,dash;varying float t,s;void main(){float e=smoothstep(1.,1.-1.1/(w*.5+.9),abs(s)),b=exp(-pow((t-p)*34.,2.));if(dash>.5&&fract(t*22.)>.55)discard;gl_FragColor=vec4((mix(ca,cb,t)+b*.9)*e*k*(1.+b*1.6),1.);}`,...glowing,side:T.DoubleSide});
  const circle=new T.BufferGeometry().setFromPoints(Array.from({length:181},(_,i)=>V(Math.cos(i/180*TAU),0,Math.sin(i/180*TAU))));

  // --- Sky: the Milky Way far away, and stars at different depths so that flying feels like flying ---
  const sky=new T.Mesh(ball,mat({map:{value:blank}},`uniform sampler2D map;varying vec2 vUv;void main(){vec3 k=texture2D(map,vUv).rgb;gl_FragColor=vec4(k*vec3(.86,.88,1.)*.8+vec3(.008,.01,.02),1.);}`,{side:T.BackSide,depthWrite:false,depthTest:false}));
  sky.scale.setScalar(4000); {const x=V(.12,-.5,-.86).normalize(),y=V(-.42,.8,-.4).cross(x).cross(x).negate().normalize();sky.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y)))} // its bright middle lies behind the suns
  sky.renderOrder=-9; sky.frustumCulled=false; scene.add(sky); pic('sky.jpg',t=>sky.material.uniforms.map.value=t);
  {
    const P=[],C=[],Z=[]; let q=7; const rnd=()=>(q=Math.imul(q,48271)%2147483647,(q>>>0)%1e6/1e6);
    for(let i=0;i<2600;i++){const near=i<500,u=rnd()*2-1,a=rnd()*TAU,s=Math.sqrt(1-u*u),d=near?120+rnd()*380:900+rnd()*2200,b=rnd(),c=new T.Color(b<.18?'#ffcf9e':b<.45?'#a9c8ff':'#ffffff').multiplyScalar(near?.35:.35+.65*rnd());P.push(Math.cos(a)*s*d,u*d,Math.sin(a)*s*d);C.push(c.r,c.g,c.b);Z.push(near?1.5:1.3+rnd()**9*4.2)}
    const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setAttribute('color',new T.Float32BufferAttribute(C,3)); g.setAttribute('z',new T.Float32BufferAttribute(Z,1));
    const m=new T.ShaderMaterial({uniforms:{d:{value:ratio}},vertexShader:`attribute float z;attribute vec3 color;uniform float d;varying vec3 c;void main(){c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=z*d*1.5;}`,fragmentShader:`varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(1.-r,0.),1.6)*1.5,1.);}`,...glowing});
    const s=new T.Points(g,m); s.frustumCulled=false; scene.add(s);
  }

  // --- Who goes where ---
  let suns=[], planets=[], ghosts=[], nodes=[], lines=[], near=new Map(), goal='all', since=0, pin=null, hover=null, mouse=null, raf=0, was=0, time=0, flow=1, slow=0;
  const by=id=>nodes.find(n=>n.id===id);
  const tag=n=>{const e=document.createElement('button');e.type='button';e.tabIndex=-1;e.className='lb'+(n.by==='hub'?' hub':n.by==='ghost'?' ghost':'');e.dataset.node=n.id;tags.append(e);return e};
  const name=(n,s)=>{if(n.said===s)return;n.said=s;const d=document.createElement('i');d.className='dot '+n.by;n.tag.replaceChildren(...(n.by==='hub'||n.by==='ghost'?[]:[d]),s.length>32?s.slice(0,31)+'…':s);n.wide=0};
  const drop=n=>{n.tag.remove();n.group.traverse(o=>o.material?.dispose());scene.remove(n.group)};
  function build(n){
    n.pos=V(); n.group=new T.Group(); n.see=0; n.tag=tag(n); scene.add(n.group);
    if(n.by==='hub'){n.body=new T.Mesh(ball,sunMat(n.color));n.fire=new T.Mesh(quad,fireMat(n.color,hash(n.id)%50));n.fire.scale.setScalar(5);n.group.add(n.body,n.fire);n.tilt=new T.Quaternion().setFromEuler(new T.Euler((hash(n.id+'x')%100/100-.5)*.5,0,(hash(n.id+'z')%100/100-.5)*.5));n.rings=[];pic('sun.jpg',t=>n.body.material.uniforms.map.value=t);return n}
    const look=n.by==='ghost'?['moon','#9aa1af',.6]:LOOK[n.by][hash(n.id)%6], m=planetMat(look); n.body=new T.Mesh(ball,m); n.body.rotation.z=look[3]==='ring'?.45:(hash(n.id+'t')%100/100-.5)*.8; n.group.add(n.body); n.lit=[m];
    pic(look[0]+'.jpg',t=>{m.uniforms.map.value=t;m.uniforms.ready.value=1});
    if(look[3]==='clouds'){m.uniforms.sea.value=1;pic('earth-clouds.jpg',t=>m.uniforms.cloud.value=t)}
    if(n.by!=='ghost'){const a=new T.Mesh(ball,airMat(look[1]));a.scale.setScalar(1.14);n.group.add(a);n.lit.push(a.material)}
    if(look[3]==='ring'){n.belt=new T.Mesh(new T.RingGeometry(1.3,2.35,96),ringMat(look[0]==='uranus'?'#a9d8ea':'#fff',n.pos));n.belt.rotation.set(-Math.PI/2+.12,.42,0);n.group.add(n.belt);n.lit.push(n.belt.material);pic('ring.png',t=>n.belt.material.uniforms.map.value=t)}
    return n;
  }
  function sync(){
    const S=app.state(), old=new Map(nodes.map(n=>[n.id,n])), first=c=>Math.min(...S.ideas.filter(i=>i.cat===c).map(i=>i.at||0)), wide=innerWidth>innerHeight;
    const keep=(id,kind,color)=>{const o=old.get(id);if(o&&o.by===kind&&o.color===color){old.delete(id);return o}return build({id,by:kind,color})};
    const deg={}; for(const l of S.links)if(l.a[0]!=='#'){deg[l.a]=(deg[l.a]||0)+1;deg[l.b]=(deg[l.b]||0)+1}
    planets=[]; const set=[];
    // Oldest type first, so a new idea never shuffles the sky.
    suns=S.types.map(t=>({t,at:first(t.name)})).sort((a,b)=>a.at-b.at||(a.t.name<b.t.name?-1:1)).map(({t})=>{
      const own=S.ideas.filter(i=>i.cat===t.name).sort((a,b)=>a.at-b.at||(a.id<b.id?-1:1)), s=keep(t.id,'hub',t.color), full=Math.ceil(own.length/7), rings=Math.ceil(own.length/full);
      Object.assign(s,{cat:t.name,show:own.some(S.hit),r:2.6+Math.min(1.2,own.length*.2)}); s.body.scale.setScalar(s.r); s.fire.scale.setScalar(s.r*5); name(s,t.text); const R=n=>s.r+4.2+n*3.5; s.R=R(rings-1);
      while(s.rings.length>rings){const o=s.rings.pop();s.group.remove(o);o.material.dispose()}
      while(s.rings.length<rings){const o=new T.Line(circle,new T.LineBasicMaterial({color:t.color,...glowing}));s.rings.push(o);s.group.add(o)} s.rings.forEach((o,n)=>{o.scale.setScalar(R(n));o.quaternion.copy(s.tilt)});
      own.forEach((i,n)=>{const p=keep(i.id,i.by==='dad'?'dad':'me'), ring=n%rings; Object.assign(p,{cat:i.cat,show:S.hit(i),sun:s,ring,far:R(ring),goto:ring*2.4+Math.floor(n/rings)/full*TAU+hash(t.name)%628/100,r:1.3+Math.min(.6,(deg[i.id]||0)*.13)}); p.turn??=p.goto; p.R??=calm?p.far:0; name(p,i.title); planets.push(p)});
      const need=s.R+3; for(let n=0;;n++){const a=n*2.4,d=2.2*Math.sqrt(n),x=Math.cos(a)*d*(wide?1.35:.75),z=Math.sin(a)*d*(wide?1.35:1.7);if(set.every(o=>Math.hypot(o.to.x-x,o.to.z-z)>o.R+need)){s.to=V(x,set.length?(hash(t.name+'y')%100/100-.5)*16:0,z);break}}
      if(!s.born||calm){s.born=true;s.pos.copy(s.to)} set.push(s); return s;
    });
    ghosts=[]; for(const [n,g] of S.ghosts.entries()){const id='?'+g.name.toLowerCase(), home=planets.find(p=>p.id===g.from);if(!home||ghosts.some(o=>o.id===id))continue;const o=keep(id,'ghost');Object.assign(o,{from:g.from,text:g.name,home,sun:home.sun,show:S.hit({title:g.name,body:'',cat:''}),n,r:.3});name(o,g.name);ghosts.push(o)}
    for(const o of old.values())drop(o);
    nodes=[...suns,...planets,...ghosts]; if(!nodes.includes(pin))pin=null; if(hover&&!by(hover))hover=null;
    near=new Map(nodes.map(n=>[n.id,new Set([n.id])])); const at=new Map(nodes.map(n=>[n.id,n])), tie=(a,b)=>{near.get(a.id).add(b.id);near.get(b.id).add(a.id)};
    const pairs=[]; for(const l of S.links){const a=at.get(l.a),b=at.get(l.b);if(a&&b){tie(a,b);if(a.by!=='hub')pairs.push([a,b,false])}} for(const g of ghosts)tie(g.home,g);
    for(const h of S.hints){const a=at.get(h.a),b=at.get(h.b);if(a&&b&&!near.get(a.id).has(b.id))pairs.push([a,b,true])}
    const had=new Map(lines.map(l=>[l.key,l]));
    lines=pairs.map(([a,b,hint])=>{const key=[a.id,b.id,a.by,b.by,hint].join(' ');let l=had.get(key);had.delete(key);if(!l){l={key,hint,mesh:new T.Mesh(strip,lineMat(hint?HINT:COL[a.by],hint?HINT:COL[b.by],hint))};l.mesh.frustumCulled=false;scene.add(l.mesh)}l.a=a;l.b=b;return l});
    for(const l of had.values()){scene.remove(l.mesh);l.mesh.material.dispose()}
    move(0); wake();
  }
  function move(dt){
    const e=calm?1:1-Math.exp(-dt*2.6), S=app.state(), focus=hover?[hover]:S.sel, lit=focus.length?new Set(focus.flatMap(i=>[...near.get(i)||[]])):null;
    flow+=((hover?0:S.sel.length?.35:1)-flow)*(1-Math.exp(-dt*9)); if(!calm){time+=dt*flow;clock.value+=dt}
    const fade=(n,u)=>{n.k??=1;n.k+=((!n.show?.14:lit&&hover&&!lit.has(n.id)?.45:1)-n.k)*(calm?1:Math.min(1,dt*7));for(const m of u)m.uniforms.dim.value=n.k};
    for(const s of suns){s.pos.lerp(s.to,e);s.group.position.copy(s.pos);s.body.rotation.y=time*.02;fade(s,[s.body.material,s.fire.material]);s.rings.forEach((o,n)=>o.material.opacity=planets.some(p=>p.sun===s&&p.ring===n&&focus.includes(p.id))?.75:.2*s.k)}
    const shine=(n,s)=>{n.group.position.copy(n.pos);n.group.scale.setScalar(n.r);for(const m of n.lit)m.uniforms.sun.value.copy(s.pos);n.lit[0].uniforms.tint.value.set('#fff').lerp(tone.set(s.color),.28);if(n.belt)n.belt.material.uniforms.r.value=n.r;n.body.rotation.y=time*.09+hash(n.id)%7;fade(n,n.lit)};
    for(const p of planets){p.turn+=(p.goto-p.turn)*e;p.R+=(p.far-p.R)*e;const a=p.turn+time*.05/(1+p.ring*.4);p.pos.set(Math.cos(a)*p.R,0,Math.sin(a)*p.R).applyQuaternion(p.sun.tilt).add(p.sun.pos);shine(p,p.sun)}
    for(const g of ghosts){const a=time*.14+g.n*2.4+.8;g.pos.set(Math.cos(a),.25,Math.sin(a)).multiplyScalar(g.home.r*2.5).add(g.home.pos);shine(g,g.home.sun)}
    lines.forEach((l,n)=>{const u=l.mesh.material.uniforms, hot=focus.includes(l.a.id)||focus.includes(l.b.id), k=l.hint||hot?1:lit||!(l.a.show&&l.b.show)?.06:.42; u.A.value.copy(l.a.pos);u.B.value.copy(l.b.pos);u.M.value.lerpVectors(l.a.pos,l.b.pos,.5).y+=l.a.pos.distanceTo(l.b.pos)*.3;u.k.value+=(k-u.k.value)*(calm?1:Math.min(1,dt*7));u.w.value=l.hint||hot?2.2:1.3;u.p.value=calm||l.hint?-1:(time*.08+n*.37)%1.3-.15});
  }
  const tone=new T.Color();

  // --- Camera: it glides to its goal until someone takes over, then stays with the planet it was looking at ---
  const slopes=()=>{const f=app.free();return[TAN*f.w/innerHeight,TAN*f.h/innerHeight]};
  function fit(spots,dir){ // the closest view from this side that shows every [point, radius]
    const z=dir.clone().normalize(), x=UP.clone().cross(z).normalize(), y=z.clone().cross(x), [tx,ty]=slopes(), a=spots.map(([p,r])=>[p.dot(x),p.dot(y),p.dot(z),r]);
    const m=i=>(Math.min(...a.map(q=>q[i]-q[3]))+Math.max(...a.map(q=>q[i]+q[3])))/2, cx=m(0), cy=m(1), cz=m(2);
    const d=Math.max(8,...a.map(q=>q[2]-cz+Math.max((Math.abs(q[0]-cx)+q[3])/tx,(Math.abs(q[1]-cy)+q[3])/ty)))*1.04;
    return{at:x.multiplyScalar(cx).addScaledVector(y,cy).addScaledVector(z,cz),z,d};
  }
  function aim(){
    const S=app.state(), two=goal==='sel'&&S.sel.length>1?S.sel.map(by).filter(Boolean):[], one=goal==='sel'&&S.sel.length===1&&by(S.sel[0]), sway=calm?0:Math.sin(time*.045)*.3; pin=one||null;
    if(one){const l=one.sun.pos.clone().sub(one.pos).normalize().applyAxisAngle(UP,1.02);l.y=.24;return{at:one.pos.clone(),z:l.normalize(),d:one.r*(one.belt?1.5:1)/(.4*Math.min(...slopes()))}}
    if(two.length>1)return fit(two.map(n=>[n.pos,n.r*2.6]),two[1].pos.clone().sub(two[0].pos).setY(0).cross(UP).negate().normalize().add(V(0,.55,0)));
    const some=goal==='cat'?suns.filter(s=>s.cat===S.cat):suns, use=some.length?some:suns; if(!use.length)return{at:V(),z:V(0,.45,1).normalize(),d:120};
    const edge=s=>Array.from({length:12},(_,i)=>[V(Math.cos(i/12*TAU),0,Math.sin(i/12*TAU)).multiplyScalar(s.R).applyQuaternion(s.tilt).add(s.to),1.8]);
    return fit(use.flatMap(s=>[[s.to,s.r*1.3],...edge(s)]),V(Math.sin(sway),goal==='cat'?.55:.78,Math.cos(sway)));
  }
  const shift={x:0,y:0}, spot=V(), held=V(); let far=false;
  function look(dt){
    const f=app.free(), s=calm?1:1-Math.exp(-dt*5); shift.x+=(f.x-shift.x)*s; shift.y+=(f.y-shift.y)*s; cam.aspect=innerWidth/innerHeight; cam.setViewOffset(innerWidth,innerHeight,-shift.x,-shift.y,innerWidth,innerHeight); px.value=TAN*2/innerHeight;
    if(goal){const g=aim(); since+=dt; const e=calm?1:1-Math.exp(-dt*3.1*Math.min(1,since/.9)); spot.copy(g.at).addScaledVector(g.z,g.d); far=cam.position.distanceTo(spot)>g.d*.01; ctl.target.lerp(g.at,e); cam.position.lerp(spot,e); cam.lookAt(ctl.target)}
    else{if(pin){held.subVectors(pin.pos,pin.last);cam.position.add(held);ctl.target.add(held)} ctl.minDistance=pin?pin.r*1.5:2; ctl.update(dt)}
    if(pin)(pin.last??=V()).copy(pin.pos); cam.updateMatrixWorld(); sky.position.copy(cam.position); for(const n of suns){n.fire.quaternion.copy(cam.quaternion);n.fire.material.uniforms.dim.value=n.k*(.3+.7*T.MathUtils.smoothstep(cam.position.distanceTo(n.pos),n.r*2,n.r*11))}
  }
  // Where a node is on the screen: x, y, radius and distance.
  const eye=V(), put=n=>{eye.copy(n.pos).applyMatrix4(cam.matrixWorldInverse);const deep=-eye.z;eye.applyMatrix4(cam.projectionMatrix);return{x:(eye.x+1)/2*innerWidth,y:(1-eye.y)/2*innerHeight,r:deep>0?n.r/deep/TAN*innerHeight/2:0,deep}};

  // --- Names: one that would cover another, or sits behind a sun, fades out until there is room ---
  function names(dt){
    const S=app.state(), focus=hover?[hover]:S.sel, lit=focus.length?new Set(focus.flatMap(i=>[...near.get(i)||[]])):null, used=[], f=app.free(), mid=innerWidth/2+f.x, edge=[mid-f.w/2,mid+f.w/2]; for(const n of nodes)n.at=put(n);
    const rank=n=>(focus.includes(n.id)?8:0)+(lit?.has(n.id)?4:0)+(n.by==='hub'?2:0)+(n.by==='ghost'?-1:0);
    for(const n of nodes)if(!n.wide){n.wide=n.tag.offsetWidth;n.high=n.tag.offsetHeight}
    for(const n of [...nodes].sort((a,b)=>rank(b)-rank(a)||a.at.deep-b.at.deep)){
      const {x,y,r,deep}=n.at, hub=n.by==='hub', w=n.wide, h=n.high, low=r*(n.belt?1.5:1.08)+5, side=r*(n.belt?2.4:1.1)+4;
      n.hid=deep<=0||suns.some(s=>s!==n&&s.at.deep>0&&s.at.deep<deep&&Math.hypot(s.at.x-x,s.at.y-y)<s.at.r);
      // Under the planet, above it, or beside it: the first place that covers no other name, planet or sun and stays in view. The last place is tried first, so names do not jump.
      const spots=hub?[[x-w/2,y-r*1.12-h],[x-w/2,y+r*1.12]]:[[x-w/2,y+low],[x-w/2,y-low-h],[x+side,y-h/2],[x-side-w,y-h/2]], order=[n.place||0,...spots.keys()];
      const at=k=>{const [X,Y]=spots[k];return[x>edge[0]&&x<edge[1]?Math.max(edge[0]+4,Math.min(edge[1]-w-4,X)):X,Y]};
      const free=(k,loose)=>{const [X,Y]=at(k);return!used.some(u=>X<u[2]&&X+w>u[0]&&Y<u[3]&&Y+h>u[1])&&(loose||X===spots[k][0]&&nodes.every(s=>s===n||s.at.deep<=0||Math.hypot(Math.max(X-s.at.x,s.at.x-X-w,0),Math.max(Y-s.at.y,s.at.y-Y-h,0))>s.at.r*.95))};
      const want=!n.hid&&(r>(n.by==='ghost'?5:3)||rank(n)>3)&&x>-w&&x<innerWidth+w, k=want?order.find(k=>free(k))??order.find(k=>free(k,true)):undefined, ok=k!==undefined;
      if(ok&&k!==(n.place||0)){n.place=k;n.see=0} const [X,Y]=at(n.place||0); if(ok)used.push([X,Y,X+w,Y+h]);
      n.see+=((ok?!n.show?.3:lit&&!lit.has(n.id)?.45:1:0)-n.see)*(calm?1:Math.min(1,dt*8)); const st=n.tag.style; st.opacity=n.see.toFixed(2); st.visibility=n.see<.04?'hidden':''; st.transform=`translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`; if(n.tag.classList.contains('on')!==S.sel.includes(n.id)){n.tag.classList.toggle('on');n.wide=0}
    }
  }
  function size(){gl.setPixelRatio(ratio);gl.setSize(innerWidth,innerHeight,false)}
  function frame(now){
    raf=0; if(!calm&&!far&&!mouse&&!goal&&now-was<30)return wake(); // planets are slow, so 30 pictures a second are enough at rest
    const gap=now-was, dt=Math.min(.05,gap/1000||0); was=now; slow=gap>50&&gap<1000?slow+1:Math.max(0,slow-1); if(slow>40&&ratio>1){ratio=1;slow=0;size()} // sharp pictures only on computers that keep up
    move(dt); look(dt); names(dt); if(mouse&&!down){const h=hit(...mouse)?.id||null;hover=h;box.style.cursor=h?'pointer':''} gl.render(scene,cam); if(!calm)wake();
  }
  const wake=()=>{if(!raf)raf=requestAnimationFrame(frame)};

  // --- Mouse and fingers: the controls turn and fly, a press without moving opens what is under it ---
  let down=null;
  const hit=(x,y)=>{const t=document.elementFromPoint(x,y)?.closest?.('.lb');if(t)return by(t.dataset.node);return nodes.filter(n=>n.at&&!n.hid).map(n=>[Math.hypot(n.at.x-x,n.at.y-y)-Math.max(n.at.r+4,15),n]).sort((a,b)=>a[0]-b[0]).find(h=>h[0]<0)?.[1]||null};
  box.addEventListener('pointerdown',e=>{down=down?{gone:99}:{x:e.clientX,y:e.clientY,gone:0};wake()});
  box.addEventListener('pointermove',e=>{mouse=e.pointerType==='mouse'?[e.clientX,e.clientY]:null;if(down)down.gone=Math.max(down.gone,Math.hypot(e.clientX-down.x,e.clientY-down.y)||0);if(down?.gone>=5){goal=null;hover=null;box.classList.add('drag')}wake()});
  const up=e=>{const d=down;down=null;box.classList.remove('drag');const n=e.type==='pointerup'&&d&&d.gone<5&&hit(e.clientX,e.clientY);if(!n)return;hover=mouse=null;n.by==='hub'?app.openCat(n.cat):n.by==='ghost'?app.create(n.text,n.from):app.pick(n.id,e)};
  box.addEventListener('pointerup',up); box.addEventListener('pointercancel',up); box.addEventListener('pointerleave',()=>{hover=mouse=null;wake()});
  box.addEventListener('wheel',()=>{goal=null;wake()},{passive:true,capture:true}); ctl.addEventListener('change',()=>{if(calm)wake()});
  addEventListener('resize',()=>{size();wake()}); document.fonts?.ready.then(()=>{for(const n of nodes)n.wide=0;wake()});
  size(); sync();
  return{sync,wake,fly(to){goal=to;since=0;wake()},where:id=>{const n=by(id),p=n&&put(n);return p&&[p.x,p.y]}};
}
