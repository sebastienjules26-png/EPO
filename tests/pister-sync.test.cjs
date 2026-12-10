const fs=require('fs'),path=require('path'),assert=require('assert'),{JSDOM,VirtualConsole}=require('jsdom'),C=require('../pister-core');const root=path.join(__dirname,'..');
async function check(kind){let writes=0,release,callback;const d=C.fresh('2026-12-10','TEST'),docs=new Map();if(kind==='conflict')docs.set(d.id,{...d,revision:2});
const dom=new JSDOM(fs.readFileSync(path.join(root,'index.html'),'utf8'),{url:'https://example.test/?preview=1',runScripts:'dangerously',virtualConsole:new VirtualConsole(),beforeParse(w){w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};w.localStorage.setItem('epo_pister_v1',JSON.stringify({schema:1,active:d.id,dossiers:{[d.id]:{data:d,baseRevision:0,dirty:true,shared:true,token:'one'}}}));}}),w=dom.window;
w.mock={collection:name=>{if(name==='evaluations_ssuap')return {onSnapshot:()=>()=>{}};assert.equal(name,'pister_dossiers');return {onSnapshot:(options,f)=>{callback=f;return ()=>{};},doc:id=>({id})};},runTransaction:async work=>{if(kind==='denied')throw Object.assign(Error('no access'),{code:'permission-denied'});let pending;await work({get:async ref=>({exists:docs.has(ref.id),data:()=>docs.get(ref.id)}),set:(ref,data)=>{pending={ref,data}}});if(kind==='race'&&writes===0)await new Promise(r=>release=r);if(pending){writes++;docs.set(pending.ref.id,pending.data);if(callback)callback({metadata:{fromCache:false},forEach:f=>f({id:pending.ref.id,data:()=>pending.data})});}}};
w.eval('db=window.mock');for(const file of ['ssuap.js','pister-core.js','pister.js']){let s=fs.readFileSync(path.join(root,file),'utf8');if(file==='pister.js')s=s.replace("const preview=new URLSearchParams(location.search).has('preview')","const preview=false");w.eval(s);}
w.document.querySelector('[data-pi="share"]').click();await new Promise(r=>setTimeout(r,20));
if(kind==='race'){w.EPO_PISTER.saveDoc({...w.EPO_PISTER.current(),priorities:'New edit during sync'});release();await new Promise(r=>setTimeout(r,250));}
const saved=JSON.parse(w.localStorage.getItem('epo_pister_v1')).dossiers[d.id];
if(kind==='ok'){assert.equal(writes,1);assert(!saved.dirty);assert.equal(saved.baseRevision,1);}
if(kind==='denied'){assert(saved.dirty);assert.equal(writes,0);}
if(kind==='conflict'){assert(saved.conflict);assert(saved.dirty);assert.equal(writes,0);}
if(kind==='race'){assert.equal(writes,2);assert(!saved.conflict);assert(!saved.dirty);assert.equal(docs.get(d.id).priorities,'New edit during sync');assert.equal(docs.get(d.id).revision,2);}
w.close();console.log('PASS PISTER sync '+kind);
}
(async()=>{for(const kind of ['ok','denied','conflict','race'])await check(kind)})().catch(e=>{console.error(e);process.exit(1)});
