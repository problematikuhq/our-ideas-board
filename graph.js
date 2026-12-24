// The ideas view: every type is a big dot with its ideas around it, every link a line, laid out by a small force simulation on a 2D canvas.
function startGraph(app){
  const cv=document.getElementById('net'), x=cv.getContext('2d'), calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const COL={me:'#ffcf33',dad:'#86c5ff',ghost:'#6b6b6b'}, HOT='#a88bfa';
  let nodes=[], edges=[], near=new Map(), heat=0, key='', goal='all', hover=null, on=false, raf=0;
  const eye={x:0,y:0,k:1}, by=id=>nodes.find(n=>n.id===id);
  const size=n=>n.by==='hub'?(eye.k<.5?17:Math.max(32,36*Math.sqrt(eye.k))):Math.max(5,9*Math.sqrt(eye.k));

  function sync(){
    const S=app.state(), old=new Map(nodes.map(n=>[n.id,n]));
    const want=[...S.types.map(t=>({id:t.id,by:'hub',cat:t.name,text:t.name,color:t.color,show:S.ideas.some(i=>i.cat===t.name&&S.hit(i))})),...S.ideas.map(i=>({id:i.id,by:i.by,cat:i.cat,text:i.title,show:S.hit(i)})),...S.ghosts.map(g=>({id:'?'+g.name.toLowerCase(),by:'ghost',text:g.name,from:g.from,show:S.hit({title:g.name,body:'',cat:''})}))];
    nodes=want.map((w,n)=>{const o=old.get(w.id), r=22*Math.sqrt(n+1), t=n*2.4; return Object.assign(o||{x:Math.cos(t)*r,y:Math.sin(t)*r,vx:0,vy:0},w,{deg:0})});
    const at=new Map(nodes.map(n=>[n.id,n])); near=new Map(nodes.map(n=>[n.id,new Set([n.id])]));
    edges=[...S.links,...S.ghosts.map(g=>({a:g.from,b:'?'+g.name.toLowerCase()}))].map(l=>[at.get(l.a),at.get(l.b),l.color]).filter(e=>e[0]&&e[1]);
    for(const [a,b] of edges){a.deg++;b.deg++;near.get(a.id).add(b.id);near.get(b.id).add(a.id)}
    const k=nodes.map(n=>n.id).join()+'|'+edges.map(e=>e[0].id+e[1].id).join();
    if(k!==key){key=k;heat=1;if(calm)while(heat>.02)step()}
    wake();
  }
  // shortcut: compares every pair of ideas, smooth to about 800 of them, use a quadtree beyond that
  function step(){
    for(let i=0;i<nodes.length;i++){const a=nodes[i];
      for(let j=i+1;j<nodes.length;j++){const b=nodes[j]; let dx=a.x-b.x||.1, dy=a.y-b.y||.1; const f=(a.by==='hub'&&b.by==='hub'?2400:800)*heat/Math.max(dx*dx+dy*dy,60); dx*=f;dy*=f; a.vx+=dx;a.vy+=dy;b.vx-=dx;b.vy-=dy}
      a.vx-=a.x*.04*heat; a.vy-=a.y*.04*heat}
    for(const [a,b] of edges){const dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,dy)||1, own=a.by==='hub', f=(d-(own?120:220))/d*(own?.3:.006)*heat; a.vx+=dx*f;a.vy+=dy*f;b.vx-=dx*f;b.vy-=dy*f}
    for(const n of nodes){if(n!==held){const v=Math.hypot(n.vx,n.vy), c=v>14?14/v:1;n.x+=n.vx*c;n.y+=n.vy*c} n.vx*=.62;n.vy*=.62}
    heat*=.985;
  }
  function aim(){
    const S=app.state(), f=app.free(), sel=new Set(S.sel.flatMap(i=>S.sel.length>1?[i]:[...near.get(i)||[]]));
    const set=nodes.filter(goal==='sel'?n=>sel.has(n.id):goal==='cat'?n=>n.cat===S.cat:goal==='all'?()=>true:n=>n.by===goal), list=set.length?set:nodes; if(!list.length)return{x:0,y:0,k:1};
    const X=list.map(n=>n.x), Y=list.map(n=>n.y), x0=Math.min(...X), x1=Math.max(...X), y0=Math.min(...Y), y1=Math.max(...Y);
    return{x:(x0+x1)/2,y:(y0+y1)/2,k:Math.max(.15,Math.min(goal==='all'?1.5:1.8,(f.w-120)/(x1-x0||1),(f.h-100)/(y1-y0||1)))};
  }
  const mid=()=>{const f=app.free();return[innerWidth/2+f.x,innerHeight/2+f.y]};
  const put=n=>{const [cx,cy]=mid();return[(n.x-eye.x)*eye.k+cx,(n.y-eye.y)*eye.k+cy]};
  const world=(px,py)=>{const [cx,cy]=mid();return[(px-cx)/eye.k+eye.x,(py-cy)/eye.k+eye.y]};

  function draw(){
    const d=Math.min(devicePixelRatio,2), W=innerWidth, H=innerHeight, S=app.state();
    if(cv.width!==Math.round(W*d)||cv.height!==Math.round(H*d)){cv.width=Math.round(W*d);cv.height=Math.round(H*d)}
    x.setTransform(d,0,0,d,0,0); x.clearRect(0,0,W,H);
    const focus=hover?[hover]:S.sel, lit=focus.length?new Set(focus.flatMap(i=>[...near.get(i)||[]])):null;
    for(const [a,b,color] of edges){const hot=focus.includes(a.id)||focus.includes(b.id), [ax,ay]=put(a), [bx,by]=put(b); x.globalAlpha=hot?1:lit||!(a.show&&b.show)?.25:1; x.strokeStyle=color||(hot?HOT:'#8a8a8a'); x.lineWidth=hot?2.2:1.4; x.beginPath();x.moveTo(ax,ay);x.lineTo(bx,by);x.stroke()}
    const rank=n=>focus.includes(n.id)?2:lit?.has(n.id)?1:0, used=[];
    for(const n of [...nodes].sort((a,b)=>rank(b)-rank(a)||(b.by==='hub')-(a.by==='hub'))){
      const [px,py]=put(n), r=size(n), dim=!n.show||lit&&!lit.has(n.id); x.globalAlpha=dim?.22:1; x.fillStyle=n.color||COL[n.by]; x.beginPath();x.arc(px,py,r,0,7);x.fill();
      if(focus.includes(n.id)){x.strokeStyle=HOT;x.lineWidth=3;x.beginPath();x.arc(px,py,r+4,0,7);x.stroke()}
      if(eye.k<.3&&!rank(n)&&n.by!=='hub')continue;
      x.font=(n.by==='hub'?'700 13px':(rank(n)===2?'600 ':'')+'13px')+' system-ui,sans-serif'; x.textAlign='center'; x.textBaseline='top';
      const t=n.text.length>34?n.text.slice(0,33)+'…':n.text, w=x.measureText(t).width/2+3, inside=n.by==='hub'&&w<r, y0=inside?py-8:py+r+5, box=[px-w,y0,px+w,y0+(n.by==='hub'?20:16)];
      if(used.some(u=>box[0]<u[2]&&box[2]>u[0]&&box[1]<u[3]&&box[3]>u[1]))continue; used.push(box);
      x.globalAlpha=dim?.3:1; if(!inside){x.lineWidth=4;x.strokeStyle='#1e1e1e';x.strokeText(t,px,box[1])} x.fillStyle=inside?'#141414':n.by==='ghost'?'#a0a0a0':'#dcddde'; x.fillText(t,px,box[1]);
    }
    x.globalAlpha=1;
  }
  function frame(){
    raf=0; if(!on)return; if(heat>.02)step();
    let moving=false; if(goal){const g=aim(), e=calm?1:.12; moving=Math.abs(g.x-eye.x)+Math.abs(g.y-eye.y)>.3||Math.abs(g.k-eye.k)>.002; for(const k in g)eye[k]+=(g[k]-eye[k])*e}
    draw(); if(heat>.02||moving)wake();
  }
  const wake=()=>{if(on&&!raf)raf=requestAnimationFrame(frame)};

  let held=null, last=null, moved=0; const fingers=new Map();
  const hit=(px,py)=>nodes.map(n=>{const [a,b]=put(n);return[Math.hypot(a-px,b-py)-Math.max(size(n)+4,16),n]}).sort((a,b)=>a[0]-b[0]).find(h=>h[0]<0)?.[1]||null;
  const zoom=(px,py,f)=>{goal=null;const [a,b]=world(px,py);eye.k=Math.max(.1,Math.min(5,eye.k*f));const [c,d]=world(px,py);eye.x+=a-c;eye.y+=b-d;wake()};
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY]);if(fingers.size===1){held=hit(e.clientX,e.clientY);moved=0;last=[e.clientX,e.clientY]}else{held=null;moved=99}});
  cv.addEventListener('pointermove',e=>{
    const p=[e.clientX,e.clientY];
    if(!fingers.has(e.pointerId)){const h=hit(...p)?.id||null;cv.style.cursor=h?'pointer':'grab';if(h!==hover){hover=h;wake()}return}
    if(fingers.size===2){const was=[...fingers.values()];fingers.set(e.pointerId,p);const now=[...fingers.values()], gap=q=>Math.hypot(q[0][0]-q[1][0],q[0][1]-q[1][1])||1;return zoom((now[0][0]+now[1][0])/2,(now[0][1]+now[1][1])/2,gap(now)/gap(was))}
    fingers.set(e.pointerId,p); moved+=Math.hypot(p[0]-last[0],p[1]-last[1]); if(moved<5){last=p;return} goal=null;
    if(held){[held.x,held.y]=world(...p);heat=Math.max(heat,.35)}else{eye.x-=(p[0]-last[0])/eye.k;eye.y-=(p[1]-last[1])/eye.k}
    last=p; wake();
  });
  const up=e=>{
    if(!fingers.delete(e.pointerId))return; const n=held; held=null;
    if(e.type==='pointerup'&&moved<5&&n){hover=null;n.by==='hub'?app.openCat(n.cat):n.by==='ghost'?app.create(n.text,n.from):app.pick(n.id,e)}
  };
  cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up); cv.addEventListener('pointerleave',()=>{hover=null;wake()});
  cv.addEventListener('wheel',e=>{e.preventDefault();zoom(e.clientX,e.clientY,Math.exp(-e.deltaY*(e.ctrlKey?.01:.0015)))},{passive:false});
  addEventListener('resize',wake);
  return{sync,wake,fly(to){goal=to;wake()},show(v){on=v;wake()},where:id=>by(id)&&put(by(id))};
}
