// The space view: every type is a sun, its ideas are planets moving slowly around it, links are lines of light. One 2D canvas, all pictures are computed here.
function startGraph(app){
  const cv=document.getElementById('net'), x=cv.getContext('2d'), calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const TAU=Math.PI*2, FLAT=.56, R0=88, GAP=46, COL={me:'#ffcf33',dad:'#86c5ff',ghost:'#8d94a3'}, HINT='#ff9a76';
  let suns=[], planets=[], ghosts=[], nodes=[], lines=[], hints=[], near=new Map(), goal='all', hover=null, mouse=null, on=false, raf=0, was=0, time=0, flow=1;
  const eye={x:0,y:0,k:.2}, by=id=>nodes.find(n=>n.id===id);
  const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.codePointAt(0),16777619);return(h^h>>>15)>>>0};

  // --- Pictures: a little 3D noise painted on spheres, drawn once and reused ---
  const mix=(a,b,t)=>a+(b-a)*t, clip=v=>v<0?0:v>1?1:v, rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const cell=(i,j,k)=>{let h=Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(k,1274126177)|0;h=Math.imul(h^h>>>13,1103515245);return((h^h>>>16)>>>0)/4294967295};
  const noise=(a,b,c)=>{const i=Math.floor(a),j=Math.floor(b),k=Math.floor(c),s=t=>t*t*(3-2*t),u=s(a-i),v=s(b-j),w=s(c-k),e=(q,r)=>mix(cell(i,j+q,k+r),cell(i+1,j+q,k+r),u);return mix(mix(e(0,0),e(1,0),v),mix(e(0,1),e(1,1),v),w)};
  const fbm=(a,b,c,n=5)=>{let s=0,g=.5;for(;n--;g/=2){s+=noise(a,b,c)*g;a=a*2.03+7;b=b*2.03+3;c=c*2.03+5}return s};
  const ramp=(C,t)=>{t=clip(t)*(C.length-1);const i=Math.min(C.length-2,Math.floor(t));return C[i].map((v,n)=>mix(v,C[i+1][n],t-i))};
  const paint=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),d=g.createImageData(w,h);for(let j=0,o=0;j<h;j++)for(let i=0;i<w;i++,o+=4){const p=f(i,j);if(p){d.data[o]=p[0];d.data[o+1]=p[1];d.data[o+2]=p[2];d.data[o+3]=p[3]*255}}g.putImageData(d,0,0);return c};
  const N=220, ball=f=>paint(N,N,(i,j)=>{const u=(i+.5)/N*2-1,v=(j+.5)/N*2-1,r=Math.hypot(u,v);if(r<1){const z=Math.sqrt(1-r*r),c=f(u,v,z);return[c[0],c[1],c[2],(c[3]??1)*clip((1-r)*N/2)]}});
  const bank=new Map(), once=(k,f)=>{if(!bank.has(k))bank.set(k,f());return bank.get(k)};
  const PAL={me:[['#fff3c4','#f5bf3c','#c47f1c','#ffe08a'],['#5d3208','#b8741a','#ffd257'],['#a8590f','#e39a26','#ffe07a']],dad:[['#e6f5ff','#6db9f7','#2a68c4','#bfe3ff'],['#23456f','#6fa9dc','#e8f6ff'],['#0f3f94','#2f7fd6','#69b7e8']]};
  const planet=(who,v)=>once(who+v,()=>{const C=PAL[who][v%3].map(rgb),s=v*13+(who==='me'?3:71),white=[255,255,255];return ball((a,b,c)=>{const y=b*.92+a*.39,q=a*.92-b*.39;
    if(v%3===0)return ramp(C,.5+.5*Math.sin(y*9+fbm(q*1.6+s,y*4,c*1.6,4)*6));
    if(v%3===1){const h=fbm(q*2.4+s,y*2.4,c*2.4);return ramp(C,(h-.25)*1.9-.35*clip(1-Math.abs(h-.48)*22))}
    const h=fbm(q*1.8+s,y*1.8,c*1.8),cloud=clip((fbm(q*2.6+s+40,y*4.4,c*2.6)-.5)*5),land=who==='dad'?rgb(h>.6?'#a79a63':'#4f9468'):rgb(h>.6?'#fff0b0':'#8a4a10');
    return(h>.52?land:ramp(C,h*1.7)).map((n,i)=>mix(n,white[i],cloud*.85))})});
  const shade=()=>once('shade',()=>ball((u,v,z)=>{const l=clip((u*.8+z*.6)*1.25+.12);return[3,5,14,.93*(1-l)]}));
  const sun=color=>once('sun'+color,()=>{const c=rgb(color),hot=c.map(v=>mix(v,255,.86)),dark=c.map(v=>v*.62);return ball((u,v,z)=>{const g=fbm(u*5+9,v*5,z*5),f=fbm(u*13,v*13+4,z*13,3);return ramp([dark,c,hot],.22+.55*Math.sqrt(z)+(g-.5)*1.3+(f-.45)*.7)})});
  const tinted=(k,color,src)=>once(k+color,()=>{const c=document.createElement('canvas');c.width=src.width;c.height=src.height;const g=c.getContext('2d');g.drawImage(src,0,0);g.globalCompositeOperation='source-in';g.fillStyle=color;g.fillRect(0,0,c.width,c.height);return c});
  const glow=color=>tinted('glow',color,once('glow',()=>paint(128,128,(i,j)=>{const r=Math.hypot(i-63.5,j-63.5)/64;return r<1?[255,255,255,(1-r)**2.6]:null})));
  // Fire around a sun; its edge sits at a third of the picture.
  const fire=color=>tinted('fire',color,once('fire',()=>paint(300,300,(i,j)=>{const u=(i-149.5)/50,v=(j-149.5)/50,r=Math.hypot(u,v);if(r>3||r<.8)return null;const a=fbm(u/r*2.6+5,v/r*2.6+5,r*.55,4);return[255,255,255,clip(Math.exp(-(r-1)*2.3)*(a*2.4-.45))*clip(3-r)]})));
  const sky=()=>once('sky',()=>paint(360,220,(i,j)=>{const u=i/110,v=j/110,b=(v-1.75+u*.52+(fbm(u*1.3,v*1.3,2,3)-.5)*.7),band=Math.exp(-b*b*5),n=fbm(u*2.2,v*2.2,7),d=clip((fbm(u*3.1,v*3.1,19)-.45)*4),a=clip((n-.3)*1.7)*band*(1-d*.75),h=clip(n-.42)*.5;return[6+a*(70+n*90)+h*14,8+a*86+h*46,18+a*(150-n*70)+h*96,1]}));
  const stars=n=>once('stars'+n,()=>{const c=document.createElement('canvas');c.width=c.height=900;const g=c.getContext('2d');for(let i=0;i<(n?170:520);i++){const r=cell(i,n,1)**5,w=n?.7+r*1.5:.4+r*.7,t=cell(i,n,4);g.globalAlpha=.3+.7*cell(i,n,5);g.fillStyle=t<.2?'#ffd9b0':t<.45?'#bcd4ff':'#fff';g.beginPath();g.arc(cell(i,n,2)*900,cell(i,n,3)*900,w,0,TAU);g.fill()}return c});

  // The same suns, planets and sky, for the brain view.
  const small=(w,f)=>{const c=document.createElement('canvas');c.width=c.height=w;const g=c.getContext('2d');f((p,r,turn=0)=>{g.save();g.translate(w/2,w/2);g.rotate(turn);g.drawImage(p,-r,-r,r*2,r*2);g.restore()},g);return c};
  const art={sun:color=>once('art'+color,()=>small(300,(p,g)=>{g.globalAlpha=.5;p(glow(color),150);g.globalAlpha=1;p(fire(color),150);g.globalAlpha=.7;p(fire(color),150,2);g.globalAlpha=1;p(sun(color),50)})),
    planet:(who,id)=>once('art'+who+hash(id)%6,()=>small(220,p=>{p(planet(who,hash(id)%6),108);p(shade(),108,-2.3)}))};

  // --- Who goes where ---
  function sync(){
    const S=app.state(), old=new Map(nodes.map(n=>[n.id,n])), first=c=>Math.min(...S.ideas.filter(i=>i.cat===c).map(i=>i.at||0)), wide=innerWidth>innerHeight;
    const deg={}; for(const l of S.links)if(l.a[0]!=='#'){deg[l.a]=(deg[l.a]||0)+1;deg[l.b]=(deg[l.b]||0)+1}
    planets=[]; const set=[];
    // Oldest type first, so a new idea never shuffles the sky.
    suns=S.types.map(t=>({t,at:first(t.name)})).sort((a,b)=>a.at-b.at||(a.t.name<b.t.name?-1:1)).map(({t})=>{
      const own=S.ideas.filter(i=>i.cat===t.name).sort((a,b)=>a.at-b.at||(a.id<b.id?-1:1)); let ring=0, k=0, R=R0;
      const s=Object.assign(old.get(t.id)||{},{id:t.id,by:'hub',cat:t.name,text:t.text,color:t.color,show:own.some(S.hit),size:33+Math.min(12,own.length*1.6),rings:[]});
      own.forEach((i,n)=>{ // one planet on the first orbit, two on the second, three on the third...
        const room=Math.min(ring+1,own.length-n+k), goto=k/room*TAU+ring*2.4+hash(t.name)%628/100; R=R0+ring*GAP; s.rings[ring]=R;
        const o=old.get(i.id); planets.push(Object.assign(o||{turn:goto,born:calm?1:0,tag:0},{id:i.id,by:i.by,cat:i.cat,text:i.title,show:S.hit(i),sun:s,ring,R,goto,look:hash(i.id)%6,size:14+Math.min(7,(deg[i.id]||0)*1.6)}));
        if(++k>ring){k=0;ring++}});
      s.R=R; const need=R+36;
      for(let n=0;;n++){const a=n*2.4,d=16*Math.sqrt(n),tx=Math.cos(a)*d*(wide?1.45:.7),ty=Math.sin(a)*d*(wide?.8:1.3);if(set.every(o=>Math.hypot(o.tx-tx,(o.ty-ty)/.74)>o.R+36+need)){s.tx=tx;s.ty=ty;break}}
      if(s.x==null||calm){s.x=s.tx;s.y=s.ty} set.push(s); return s;
    });
    ghosts=S.ghosts.map((g,n)=>({...(old.get('?'+g.name.toLowerCase())||{tag:0}),id:'?'+g.name.toLowerCase(),by:'ghost',text:g.name,from:g.from,home:planets.find(p=>p.id===g.from),show:S.hit({title:g.name,body:'',cat:''}),n})).filter((g,n,all)=>g.home&&all.findIndex(o=>o.id===g.id)===n);
    nodes=[...suns,...planets,...ghosts]; const at=new Map(nodes.map(n=>[n.id,n]));
    near=new Map(nodes.map(n=>[n.id,new Set([n.id])])); const tie=(a,b)=>{near.get(a.id).add(b.id);near.get(b.id).add(a.id)};
    lines=[]; for(const l of S.links){const a=at.get(l.a),b=at.get(l.b);if(a&&b){tie(a,b);if(a.by!=='hub')lines.push([a,b])}} for(const g of ghosts)tie(g.home,g);
    hints=S.hints.map(h=>[at.get(h.a),at.get(h.b)]).filter(h=>h[0]&&h[1]);
    move(0); wake();
  }
  function move(dt){
    const e=calm?1:1-Math.exp(-dt*3);
    flow+=((hover?0:app.state().sel.length?.4:1)-flow)*(1-Math.exp(-dt*9)); if(!calm)time+=dt*flow;
    for(const s of suns){s.x+=(s.tx-s.x)*e;s.y+=(s.ty-s.y)*e}
    for(const p of planets){p.turn+=(p.goto-p.turn)*e;p.born+=(1-p.born)*e;const a=p.turn+time*.055/(1+p.ring*.35);p.deep=Math.sin(a);p.x=p.sun.x+Math.cos(a)*p.R;p.y=p.sun.y+p.deep*p.R*FLAT}
    for(const g of ghosts){const a=time*.16+g.n*2.4+.8;g.x=g.home.x+Math.cos(a)*38;g.y=g.home.y+Math.sin(a)*27}
  }

  // --- Camera ---
  const size=n=>n.by==='hub'?Math.max(12,n.size*eye.k):n.by==='ghost'?Math.max(3,4.5*eye.k):Math.max(5,n.size*eye.k*(1+.13*n.deep));
  const mid=()=>{const f=app.free();return[innerWidth/2+f.x,innerHeight/2+f.y]};
  let cx=0, cy=0; const put=n=>[(n.x-eye.x)*eye.k+cx,(n.y-eye.y)*eye.k+cy], world=(px,py)=>[(px-cx)/eye.k+eye.x,(py-cy)/eye.k+eye.y];
  function aim(){
    const S=app.state(), f=app.free(), sel=goal==='sel'?new Set(S.sel.flatMap(i=>S.sel.length>1?[i]:[...near.get(i)||[]])):null;
    const some=sel?nodes.filter(n=>sel.has(n.id)):[], use=some.length?some:suns.filter(s=>goal!=='cat'||s.cat===S.cat), all=use.length?use:suns; if(!all.length)return{x:0,y:0,k:1};
    const box=all.map(n=>some.length?[n.x-70,n.x+70,n.y-50,n.y+60]:[n.tx-n.R-50,n.tx+n.R+50,n.ty-Math.max(n.R*FLAT+24,n.size+44),n.ty+n.R*FLAT+46]), x0=Math.min(...box.map(b=>b[0])), x1=Math.max(...box.map(b=>b[1])), y0=Math.min(...box.map(b=>b[2])), y1=Math.max(...box.map(b=>b[3]));
    return{x:(x0+x1)/2,y:(y0+y1)/2,k:Math.max(.12,Math.min(some.length?2.3:1.7,(f.w-24)/(x1-x0),(f.h-24)/(y1-y0)))};
  }

  // --- Drawing ---
  const pic=(p,px,py,r,turn=0)=>{x.translate(px,py);if(turn)x.rotate(turn);x.drawImage(p,-r,-r,r*2,r*2);if(turn)x.rotate(-turn);x.translate(-px,-py)};
  const oval=(px,py,a,b,from=0,to=TAU)=>{x.beginPath();x.ellipse(px,py,a,b,0,from,to);x.stroke()};
  function back(W,H){
    const s=Math.max(W/360,H/220)*1.12, dx=clip(.5+eye.x*.00006), dy=clip(.5+eye.y*.00006);
    x.drawImage(sky(),(W-360*s)*dx,(H-220*s)*dy,360*s,220*s);
    for(const n of [0,1]){const f=n?.09:.03, m=v=>((v%900)+900)%900, ox=m(-eye.x*f), oy=m(-eye.y*f); for(let a=ox-900;a<W;a+=900)for(let b=oy-900;b<H;b+=900)x.drawImage(stars(n),a,b)}
    for(let i=0;i<22;i++){const r=3+cell(i,8,1)*5;x.globalAlpha=calm?.7:.55+.45*Math.sin(time*(.5+cell(i,8,2))+i*9);pic(glow(i%3?'#dbe8ff':'#ffe2c0'),cell(i,8,3)*W,cell(i,8,4)*H,r)} x.globalAlpha=1;
  }
  // Behind the brain the sky stands still, so it is drawn once per window size.
  const still=()=>{const d=Math.min(devicePixelRatio,2);cv.width=Math.round(innerWidth*d);cv.height=Math.round(innerHeight*d);x.setTransform(d,0,0,d,0,0);back(innerWidth,innerHeight)};
  const bend=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1];return[(a[0]+b[0])/2+dy*.16,(a[1]+b[1])/2-Math.abs(dx)*.16]};
  function draw(){
    const d=Math.min(devicePixelRatio,2), W=innerWidth, H=innerHeight, S=app.state();
    if(cv.width!==Math.round(W*d)||cv.height!==Math.round(H*d)){cv.width=Math.round(W*d);cv.height=Math.round(H*d)}
    x.setTransform(d,0,0,d,0,0); back(W,H);
    const focus=hover?[hover]:S.sel, lit=focus.length?new Set(focus.flatMap(i=>[...near.get(i)||[]])):null, dim=n=>!n.show||lit&&!lit.has(n.id), at=new Map(nodes.map(n=>[n.id,put(n)]));
    for(const s of suns){const [px,py]=at.get(s.id);x.strokeStyle=s.color;for(const R of s.rings){const hot=planets.some(p=>p.sun===s&&p.R===R&&focus.includes(p.id));x.globalAlpha=hot?.85:dim(s)?.09:.26;x.lineWidth=hot?1.8:1;oval(px,py,R*eye.k,R*eye.k*FLAT)}}
    const line=([a,b],n,hint)=>{
      const p=at.get(a.id), q=at.get(b.id), m=bend(p,q), hot=focus.includes(a.id)||focus.includes(b.id), g=x.createLinearGradient(...p,...q); g.addColorStop(0,hint?HINT:COL[a.by]);g.addColorStop(1,hint?HINT:COL[b.by]);
      x.globalAlpha=hot||hint?.95:lit||!(a.show&&b.show)?.13:.5; x.strokeStyle=g; x.lineWidth=hot||hint?2.2:1.3; x.setLineDash(hint?[7,7]:[]); x.beginPath();x.moveTo(...p);x.quadraticCurveTo(...m,...q);x.stroke();x.setLineDash([]);
      if(!calm&&!hint){const t=(time*.09+n*.37)%1,u=1-t;pic(glow('#ffffff'),u*u*p[0]+2*u*t*m[0]+t*t*q[0],u*u*p[1]+2*u*t*m[1]+t*t*q[1],hot?9:6)}
    };
    lines.forEach((l,n)=>line(l,n)); hints.filter(h=>!near.get(h[0].id).has(h[1].id)).forEach((h,n)=>line(h,n,true));
    // Far things first, so a planet passes behind its sun and then in front of it.
    for(const n of [...nodes].sort((a,b)=>a.y-b.y)){
      const [px,py]=at.get(n.id), r=size(n), a=dim(n)?.25:1; if(px<-r*7||px>W+r*7||py<-r*7||py>H+r*7)continue;
      if(n.by==='hub'){
        x.globalCompositeOperation='lighter'; x.globalAlpha=a*.6; pic(glow(n.color),px,py,r*(4.6+(calm?0:.18*Math.sin(time*.9+n.x)))); x.globalAlpha=a*.95; pic(fire(n.color),px,py,r*3,time*.03); x.globalAlpha=a*.7; pic(fire(n.color),px,py,r*3.3,2-time*.022);
        x.globalCompositeOperation='source-over'; if(dim(n)){x.globalAlpha=.85;x.fillStyle='#05070f';x.beginPath();x.arc(px,py,r,0,TAU);x.fill()} x.globalAlpha=dim(n)?.35:1; pic(sun(n.color),px,py,r,time*.012); x.globalCompositeOperation='lighter'; x.globalAlpha=a*.45; pic(glow('#ffffff'),px,py,r*1.25); x.globalCompositeOperation='source-over';
      }else if(n.by==='ghost'){x.globalAlpha=a;x.strokeStyle=COL.ghost;x.lineWidth=1.3;x.setLineDash([3,3]);oval(px,py,r+1,r+1);x.setLineDash([])}
      else{
        const q=r*Math.max(.01,n.born), [sx,sy]=at.get(n.sun.id), belt=n.look===3, half=(f,t)=>{x.strokeStyle=COL[n.by];[[1.5,.5],[1.78,.8],[2.05,.35]].forEach(([w,o])=>{x.globalAlpha=a*o*.8;x.lineWidth=q*.17;oval(px,py,q*w,q*w*.34,f,t)})};
        x.globalAlpha=a*.5; pic(glow(COL[n.by]),px,py,q*1.9); if(belt)half(Math.PI,TAU);
        x.globalAlpha=dim(n)?.35:1; pic(planet(n.by,n.look),px,py,q); pic(shade(),px,py,q,Math.atan2(sy-py,sx-px)); if(belt)half(0,Math.PI);
        if(focus.includes(n.id)){x.globalAlpha=1;x.strokeStyle='#fff';x.lineWidth=2;oval(px,py,q*(belt?2.3:1)+6,q*(belt?2.3:1)+6)}
      }
    }
    // Names go on top. One that would cover another fades out until there is room.
    const rank=n=>(focus.includes(n.id)?4:0)+(lit?.has(n.id)?2:0)+(n.by==='hub'?1:0), used=[], K=calm?1:.16; x.textAlign='center'; x.textBaseline='top'; x.lineJoin='round';
    for(const n of [...nodes].sort((a,b)=>rank(b)-rank(a))){
      const [px,py]=at.get(n.id), hub=n.by==='hub', h=hub?22:17;
      // Behind the sun the name sits above the planet, in front of it below.
      if(n.deep!=null){const up=n.deep<(n.up?0:-.3);if(up!==!!n.up){n.up=up;n.tag=0}} x.font=(hub?'600 18px Outfit,':(focus.includes(n.id)?'600 ':'')+'14px Outfit,')+'system-ui,sans-serif';
      const s=n.text.length>30?n.text.slice(0,29)+'…':n.text, w=x.measureText(s).width/2+4, y=hub?(w<size(n)*1.2?py-10:py-size(n)*1.12-27):n.up?py-size(n)-(n.look===3?26:22):py+size(n)+(n.look===3?9:6), box=[px-w,y,px+w,y+h];
      const ok=(eye.k>=(n.by==='ghost'?.8:.34)||hub||rank(n)>1)&&!used.some(u=>box[0]<u[2]&&box[2]>u[0]&&box[1]<u[3]&&box[3]>u[1]); if(ok)used.push(box);
      n.tag=mix(n.tag||0,ok?1:0,K); if(n.tag<.03)continue;
      x.globalAlpha=n.tag*(dim(n)?.35:1); x.lineWidth=4; x.strokeStyle='rgba(4,6,14,.85)'; x.strokeText(s,px,y); x.fillStyle=n.by==='ghost'?'#aab0bd':'#f3f4f7'; x.fillText(s,px,y);
    }
    x.globalAlpha=1;
  }
  function frame(now){
    raf=0; if(!on)return; const g=goal&&aim(), far=g&&(Math.abs(g.x-eye.x)*eye.k+Math.abs(g.y-eye.y)*eye.k>.6||Math.abs(g.k-eye.k)>.003);
    if(!calm&&!far&&now-was<30)return wake(); // planets are slow, so 30 pictures a second are enough while the camera rests
    const dt=Math.min(.05,(now-was)/1000||0); was=now; [cx,cy]=mid(); move(dt);
    if(g){const e=calm?1:1-Math.exp(-dt*4.5);for(const k in g)eye[k]+=(g[k]-eye[k])*e}
    if(mouse&&!fingers.size)touch(); draw(); if(!calm||far)wake();
  }
  const wake=()=>{if(on&&!raf)raf=requestAnimationFrame(frame)};

  // --- Mouse and fingers ---
  let last=null, moved=0; const fingers=new Map();
  const hit=(px,py)=>nodes.map(n=>{const [a,b]=put(n);return[Math.hypot(a-px,b-py)-Math.max(size(n)+5,17),n]}).sort((a,b)=>a[0]-b[0]).find(h=>h[0]<0)?.[1]||null;
  const touch=()=>{const h=hit(...mouse)?.id||null;cv.style.cursor=h?'pointer':'';hover=h};
  const zoom=(px,py,f)=>{goal=null;const [a,b]=world(px,py);eye.k=Math.max(.08,Math.min(6,eye.k*f));const [c,d]=world(px,py);eye.x+=a-c;eye.y+=b-d;wake()};
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY]);if(fingers.size===1){moved=0;last=[e.clientX,e.clientY]}else moved=99});
  cv.addEventListener('pointermove',e=>{
    const p=[e.clientX,e.clientY]; mouse=e.pointerType==='mouse'?p:null;
    if(!fingers.has(e.pointerId))return wake();
    if(fingers.size===2){const was=[...fingers.values()];fingers.set(e.pointerId,p);const now=[...fingers.values()], gap=q=>Math.hypot(q[0][0]-q[1][0],q[0][1]-q[1][1])||1;return zoom((now[0][0]+now[1][0])/2,(now[0][1]+now[1][1])/2,gap(now)/gap(was))}
    fingers.set(e.pointerId,p); moved+=Math.hypot(p[0]-last[0],p[1]-last[1]); if(moved>=5){goal=null;cv.classList.add('drag');eye.x-=(p[0]-last[0])/eye.k;eye.y-=(p[1]-last[1])/eye.k} last=p; wake();
  });
  const up=e=>{
    if(!fingers.delete(e.pointerId))return; cv.classList.remove('drag'); const n=e.type==='pointerup'&&moved<5&&hit(e.clientX,e.clientY); if(!n)return;
    hover=mouse=null; n.by==='hub'?app.openCat(n.cat):n.by==='ghost'?app.create(n.text,n.from):app.pick(n.id,e);
  };
  cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up); cv.addEventListener('pointerleave',()=>{hover=mouse=null;wake()});
  cv.addEventListener('wheel',e=>{e.preventDefault();zoom(e.clientX,e.clientY,Math.exp(-e.deltaY*(e.ctrlKey?.01:.0015)))},{passive:false});
  addEventListener('resize',()=>on?wake():still()); document.fonts?.ready.then(wake);
  return{sync,wake,fly(to){goal=to;wake()},art,show(v){on=v;v?wake():still()},where:id=>by(id)&&put(by(id))};
}
