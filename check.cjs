// Self-check with an in-memory stand-in for the shared store.
// node check.cjs                    notes and graph only, 3D library blocked
// node check.cjs <three@0.170 dir>  same flow with the 3D brain
const {chromium}=require('playwright'),assert=require('assert'),http=require('http'),fs=require('fs');
(async()=>{
const three=process.argv[2],type={html:'text/html',js:'text/javascript',json:'application/json',woff2:'font/woff2'};
const srv=http.createServer((q,r)=>{const f=__dirname+(q.url==='/'?'/index.html':q.url);if(!fs.existsSync(f))return r.writeHead(404).end();r.writeHead(200,{'content-type':type[f.split('.').pop()]});fs.createReadStream(f).pipe(r)}).listen(0);
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:1000,height:850},reducedMotion:'reduce'}),errs=[];
await p.route('https://cdn.jsdelivr.net/**',r=>three?r.fulfill({path:three+'/'+r.request().url().split('0.170.0/')[1],contentType:'text/javascript'}):r.abort());
p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{
  const S={},L=[];let n=0;window.S=S;
  const snap=c=>({docs:Object.keys(S).filter(k=>k.startsWith(c+'/')).map(k=>({id:k.split('/')[1],data:()=>Object.freeze({...S[k]})})),metadata:{fromCache:false}});
  const fire=()=>L.forEach(([c,f])=>f(snap(c)));
  const w=f=>async(...a)=>{if(window.fail)throw{code:'invalid_argument'};f(...a);fire()};
  const doc=k=>({set:w(d=>S[k]=d),update:w(d=>Object.assign(S[k],d)),delete:w(()=>delete S[k])});
  // A pretend Claude: window.reply is what it says, window.asked is the last question.
  const sample=async(q,o)=>{asked=q;if(window.failAsk)throw{code:failAsk};o.onText?.({text:reply.slice(0,9)});return{text:reply}};sample.json=async q=>{asked=q;if(window.failAsk)throw{code:failAsk};return reply};window.asked='';
  window.claude={use:async k=>k==='sample'?sample:({doc,collection:c=>({add:async d=>{const id='id'+(++n);await doc(c+'/'+id).set(d);return{id}},onSnapshot:f=>{L.push([c,f]);setTimeout(()=>f(snap(c)))}})})};
});
await p.goto('http://localhost:'+srv.address().port);
await p.waitForSelector('#add:not([disabled])');
const click=s=>p.evaluate(s=>document.querySelector(s).click(),s), gone=s=>p.waitForSelector(s,{state:'hidden'});
const st=()=>p.evaluate(()=>S);
const add=async(who,t,c,body='')=>{await click('#add');await click('#by-'+who);await p.fill('#f-title',t);await p.fill('#f-cat',c);await p.fill('#f-body',body);await click('#save');await gone('#ed')};
await add('me','Audit <b>dashboard</b>','code','Show evidence gaps\nper control');
await add('dad','Script to sort photos','CODE','By year, then by place');
await add('dad','Rent out the workshop','Business','Weekends only');
await add('me','Weekend repair café','constructor','Neighbours bring broken things');
assert.equal(await p.locator('.it.cat').count(),3,'code and CODE are one category');
assert.equal(await p.locator('.it b, #panel .note script').count(),0,'text is escaped');
assert.match(await p.innerText('#panel h2'),/Weekend repair/,'a new note opens after saving');
// Notes: Markdown, [[links]], backlinks, suggestions, to-dos
await click('#add');await click('#by-me');await p.fill('#f-title','Hub');await p.fill('#f-cat','Code');await p.click('#f-body');
await p.keyboard.type('# Plan\n**bold** `[[not a link]]` #audit <img src=x onerror=alert(1)>\n- [ ] first\n- [x] second\nSee [[rent');
await p.waitForSelector('#ac:not([hidden])');await p.keyboard.press('Enter');
await p.keyboard.type(' and [[Unwritten|later]] and [site](https://example.com/a) [bad](javascript:alert(1))');
assert.match(await p.inputValue('#f-body'),/See \[\[Rent out the workshop\]\] and/,'[[ completes a title');
await p.keyboard.press('Control+s');await gone('#ed');
const N='#panel .note ';
assert.equal(await p.locator(N+'h4.h1').innerText(),'Plan');assert.equal(await p.locator(N+'strong').innerText(),'bold');
assert.equal(await p.locator(N+'img').count(),0,'HTML in a note stays text');assert.equal(await p.locator(N+'a').count(),1,'only http links become links');
assert.equal(await p.locator(N+'button.ghost').count(),1);assert.equal(await p.locator(N+'code').innerText(),'[[not a link]]');
await p.locator(N+'input').first().click();await p.waitForFunction(()=>S['ideas/id5'].body.includes('- [x] first'));assert.match((await st())['ideas/id5'].body,/- \[x\] second\nSee/,'only that line changed');
await click(N+'[data-open]');assert.match(await p.innerText('#panel h2'),/Rent out/);assert.match(await p.innerText('[data-open=id5]'),/Hub/,'a mention shows as a link');
// Renaming carries the links along
await click('#e0');await p.fill('#f-title','Rent $& (barn)');await click('#save');await gone('#ed');assert.match((await st())['ideas/id5'].body,/\[\[Rent \$& \(barn\)\]\] and \[\[Unwritten\|later\]\]/);assert.equal(await p.locator('[data-open=id5]').count(),1);
// Changes are not lost: asked once before discarding, and warned when the note moved underneath
await click('#e0');await p.fill('#f-body','mine');await p.keyboard.press('Escape');assert(await p.locator('#ed').isVisible());
await p.evaluate(()=>claude.use('db').then(d=>d.doc('ideas/id3').update({body:'theirs'})));await click('#save');await p.waitForSelector('#ed-err:not([hidden])');assert.equal((await st())['ideas/id3'].body,'theirs');
await click('#cancel');if(await p.locator('#ed').isVisible())await click('#cancel');await gone('#ed');
// Unwritten link creates the note; graph click opens one; quick switcher
await click('#i-id5');await click(N+'button.ghost');assert.equal(await p.inputValue('#f-title'),'Unwritten');await click('#save');await gone('#ed');assert.equal(await p.locator('[data-open=id5]').count(),1);
await click('#close');await p.waitForTimeout(2500);const at=await p.evaluate(()=>window.graphAt('id5'));await p.mouse.click(...at);assert.match(await p.innerText('#panel h2'),/Hub/,'a graph dot opens its note');
await p.keyboard.press('Control+k');await p.keyboard.type('photos');await p.keyboard.press('Enter');assert.match(await p.innerText('#panel h2'),/Script to sort/);await p.fill('#q','');
// Every type has its own dot with one line to each of its ideas, and none of it is saved
const own=await p.evaluate(()=>graphLinks().filter(l=>l.a[0]==='#').map(l=>[l.a.slice(1),l.b])), rows=Object.entries(await st()).filter(([k])=>k.startsWith('ideas/')).map(([k,d])=>[d.cat,k.slice(6)]);
assert.deepEqual(own.map(String).sort(),rows.map(String).sort());assert(!Object.keys(await st()).some(k=>k.startsWith('links/')));
await click('#close');await p.waitForTimeout(1500);await p.mouse.click(...await p.evaluate(()=>graphAt('#Code')));assert.equal(await p.innerText('#panel h2'),'Code','a type dot opens its type');
// The brain
await click('#m-brain');
if(three){await p.waitForFunction(()=>window.brainReady,null,{timeout:25000});await click('#close');assert.equal(await p.locator('.lb[data-id]').count(),6,'every idea is on the brain');await p.waitForSelector('.lb[data-id]:not(.off)');
  // A planet or a sun on the brain opens its idea or its type
  await p.waitForTimeout(600);await p.mouse.click(...await p.evaluate(()=>brainAt('#Business')));assert.equal(await p.innerText('#panel h2'),'Business');await click('#close');await p.waitForTimeout(600);
  const vis=await p.evaluate(()=>document.querySelector('.lb[data-id]:not(.off)').dataset.id);await p.mouse.click(...await p.evaluate(i=>brainAt(i),vis));assert(await p.locator('#i-'+vis+'.on').count(),'the planet opens its idea');await click('#close')}
else await p.waitForFunction(()=>/could not load/.test(document.getElementById('load').textContent));
await click('[data-cat=Code]');assert.match(await p.innerText('#panel .fact'),/Prefrontal cortex/);assert.equal(await p.locator('#panel .row').count(),4);await click('#m-graph');
await click('#i-id3');await click('#cmp');await click('#i-id4');assert.match(await p.innerText('#panel .pair>div:first-child'),/^Me/,'left hemisphere is on the left');
await p.fill('#why','Same room, same tools');await click('#link');await p.waitForSelector('#unlink');assert.equal((await st())['links/id3_id4'].why,'Same room, same tools');
await click('#close');assert(await p.locator('#panel').isHidden());await click('#i-id2');await click('#cmp');await click('#i-id1');await click('#link');await p.waitForSelector('#unlink');
await p.setViewportSize({width:360,height:740});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=360),'no sideways scroll');await p.setViewportSize({width:1000,height:850});await click('#close');
await p.evaluate(()=>fail=true);await click('#add');await click('#by-me');await p.fill('#f-title','Keep me');await p.fill('#f-cat','Code');await click('#save');
await p.waitForSelector('#ed-err:not([hidden])');assert.equal(await p.inputValue('#f-title'),'Keep me','failed save keeps the text');
await click('#cancel');await click('#add');await click('#by-me');assert.equal(await p.inputValue('#f-title'),'Keep me','draft survives cancel');await click('#cancel');
await p.evaluate(()=>fail=false);await click('#i-id3');await click('#e0');await click('#del');assert((await st())['ideas/id3']);await click('#del');await gone('#ed');
const s=await st();assert(!s['ideas/id3']&&!s['links/id3_id4']&&s['links/id1_id2'],'delete removes the idea and only its links');
await click('#n-dad');await p.fill('#f-name','Papa');await p.press('#f-name','Enter');await gone('#nm');assert.match(await p.innerText('#n-dad'),/Papa/);
await p.fill('#q','photos');assert.equal(await p.locator('.it.idea').count(),1);await p.fill('#q','#audit');assert.equal(await p.locator('.it.idea').count(),1,'tags are searchable');
await p.fill('#q','');
// Claude's help: only real pairs of one idea each are offered, nothing is saved before a click, and its text is never page code
const n=async t=>p.evaluate(t=>JSON.parse(asked.slice(asked.indexOf('Ideas: ')+7)).find(i=>i.title===t).n,t), links=async()=>Object.keys(await st()).filter(k=>k.startsWith('links/')).length, had=await links();
await p.evaluate(()=>reply='nonsense');await click('#ask');await p.waitForSelector('#again');assert.match(await p.innerText('#panel .err'),/no new links/);
const [caf,photo,hub,aud]=[await n('Weekend repair café'),await n('Script to sort photos'),await n('Hub'),await n('Audit <b>dashboard</b>')];
await p.evaluate(r=>reply=r,[{a:hub,b:photo,why:'<img src=x onerror=alert(1)> try'},{a:photo,b:hub,why:'twice'},{a:hub,b:caf,why:'both mine'},{a:aud,b:photo,why:'already linked'},{a:99,b:'x'},null]);
await click('#again');await p.waitForSelector('.sug');assert.equal(await p.locator('.sug').count(),1);assert.equal(await p.locator('#panel img').count(),0);assert.equal(await links(),had);
await click('#t0');await p.waitForSelector('#t0[disabled]');assert.equal(await links(),had+1);await click('#close');
await p.evaluate(()=>{failAsk='rate_limited'});await click('#i-id4');await click('#how');await p.waitForSelector('#again');assert.match(await p.innerText('.claude .err'),/Too many/);
await p.evaluate(()=>{failAsk='';reply='Small.\n\n- [ ] Call <b>one</b> friend'});await click('#again');await p.waitForSelector('#keep');assert.equal(await p.locator('#ans b').count(),0);assert((await p.locator('#ans input').isDisabled()));
assert.equal((await st())['ideas/id4'].body,'Neighbours bring broken things');await click('#keep');await p.waitForSelector('#how');assert.match((await st())['ideas/id4'].body,/^Neighbours bring broken things\n\n## How to start\nSmall\.\n\n- \[ \] Call/);
// French: the words change, the saved type does not
await click('#close');await click('#fr');assert.match(await p.innerText('#add'),/Nouvelle/);assert.match(await p.innerText('#n-me'),/Moi/);await add('dad','Cabane','maison');assert.equal(Object.values(await st()).find(i=>i.title==='Cabane').cat,'Home');assert.match(await p.innerText('#items'),/Maison/);
await click('#how');await p.waitForSelector('#keep');assert.match(await p.evaluate(()=>asked),/in French/);
// With motion on, a moving planet can still be clicked, and the language is remembered
await p.emulateMedia({reducedMotion:'no-preference'});await p.reload();await p.waitForSelector('#add:not([disabled])');assert.match(await p.innerText('#add'),/Nouvelle/);await add('me','Fusée','Jeux');await add('dad','Lune','Jeux');await click('#close');await p.waitForTimeout(2500);
const a1=await p.evaluate(()=>graphAt('id1'));await p.waitForTimeout(700);const a2=await p.evaluate(()=>graphAt('id1'));assert(Math.hypot(a1[0]-a2[0],a1[1]-a2[1])>.5,'planets move');await p.mouse.move(...a2);await p.waitForTimeout(400);await p.mouse.click(...await p.evaluate(()=>graphAt('id1')));assert.match(await p.innerText('#panel h2'),/Fusée/);
assert.deepEqual(errs,[]);await b.close();srv.close();console.log('ok',three?'with 3D':'without 3D');
})().catch(e=>{console.error(e);process.exit(1)});
