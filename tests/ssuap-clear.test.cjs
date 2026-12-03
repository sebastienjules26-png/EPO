const fs=require('fs'),path=require('path'),assert=require('assert'),{JSDOM,VirtualConsole}=require('jsdom');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8'),js=fs.readFileSync(path.join(root,'ssuap.js'),'utf8');
const record=id=>({schemaVersion:1,id,revision:1,date:'2026-12-03',cs:'TEST',scenario:'TEST',people:['CA','E1'].map(role=>({role,name:role,ratings:{},observations:{},messages:'',danger:false,justification:''}))});
async function check(kind){
 const records=Array.from({length:kind==='partial'||kind==='many'?401:2},(_,i)=>record('r'+i));
 const queue=Object.fromEntries([records[0],records.at(-1),record('local')].map(r=>[r.id,{record:r,baseRevision:0,seq:r.id}]));
 let prompts=0,downloads=[],commits=0,deleted=[],reads=0,transactions=0,release;
 const dom=new JSDOM(html,{url:'https://example.test/?preview=1',runScripts:'dangerously',virtualConsole:new VirtualConsole(),beforeParse(w){
  w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.prompt=()=>{prompts++;return kind==='cancel'?null:kind==='wrong'?'NON':' SUPPRIMER ';};
  w.URL.createObjectURL=blob=>{if(kind==='backupFail')throw Error('storage');downloads.push(blob);return 'blob:test';};w.URL.revokeObjectURL=()=>{};w.HTMLAnchorElement.prototype.click=()=>{};
  Object.defineProperty(w.navigator,'onLine',{value:kind!=='offline',configurable:true});
  const prefix=kind==='preview'?'epo_preview_ssuap_':'epo_ssuap_';
  w.localStorage.setItem(prefix+'cache',JSON.stringify(records));w.localStorage.setItem(prefix+'queue',JSON.stringify(queue));
  w.localStorage.setItem(prefix+'draft',JSON.stringify({...record('local'),active:0,started:true,editing:true}));
  w.localStorage.setItem('inc-preserve','unchanged');
 }}),w=dom.window;
 w.mock={collection:name=>{assert.equal(name,'evaluations_ssuap');return {onSnapshot:()=>()=>{},get:async options=>{reads++;assert.equal(options.source,'server');if(kind==='readFail')throw Error('unavailable');return {docs:records.map(r=>({id:r.id,ref:{id:r.id},data:()=>r}))};}}},batch:()=>{const ids=[];return {delete:ref=>ids.push(ref.id),commit:async()=>{commits++;if(kind==='denied'||kind==='partial'&&commits===2)throw Object.assign(Error('denied'),{code:'permission-denied'});if(kind==='race'){w.document.getElementById('ss-retry').click();await new Promise(r=>release=r);}deleted.push(...ids);}};},runTransaction:async()=>{transactions++;throw Error('unexpected write');}};
 w.eval('db=window.mock');w.eval(kind==='preview'?js:js.replace("const preview = new URLSearchParams(location.search).has('preview');","const preview = false;"));
 const button=w.document.getElementById('ss-clear');assert(button);w.document.getElementById('ssf-q').value='NO RESULTS';
 const done=button.onclick();
 if(kind==='race'){await new Promise(r=>setTimeout(r,10));assert(button.disabled);assert(w.document.getElementById('ss-form').inert);assert.equal(transactions,0);release();}
 await done;
 const prefix=kind==='preview'?'epo_preview_ssuap_':'epo_ssuap_',q=JSON.parse(w.localStorage.getItem(prefix+'queue')),cache=JSON.parse(w.localStorage.getItem(prefix+'cache'));
 assert.equal(w.localStorage.getItem('inc-preserve'),'unchanged');assert(!button.disabled);assert(!w.document.getElementById('ss-form').inert);assert.equal(transactions,0);
 if(['ok','many','race','preview'].includes(kind)){
  assert.deepEqual(q,{});assert.equal(cache.length,0);assert.equal(w.EPO_SSUAP.rowsSS().length,0);assert(!JSON.parse(w.localStorage.getItem(prefix+'draft')).started);
  assert.equal(downloads.length,1);assert.equal(deleted.length,kind==='preview'?0:records.length);
  const backup=JSON.parse(await new Promise(resolve=>{const r=new w.FileReader();r.onload=()=>resolve(r.result);r.readAsText(downloads[0]);}));
  assert.equal(backup.evaluations.length,records.length);assert.equal(Object.keys(backup.queue).length,3);assert.equal(backup.draft.id,'local');
 }else if(kind==='partial'){assert.equal(deleted.length,400);assert.equal(cache.length,1);assert(!q.r0);assert(q.r400);assert(q.local);}
 else {assert.equal(deleted.length,0);assert.deepEqual(q,queue);assert.equal(cache.length,records.length);}
 if(kind==='offline'||kind==='preview')assert.equal(reads,0);
 if(kind==='offline'||kind==='readFail')assert.equal(prompts,0);
 if(kind==='cancel'||kind==='wrong')assert.equal(downloads.length,0);
 if(kind==='many')assert.equal(commits,2);
 w.close();console.log('PASS SSUAP clear '+kind);
}
(async()=>{for(const kind of ['ok','cancel','wrong','offline','readFail','backupFail','denied','partial','many','race','preview'])await check(kind);})().catch(e=>{console.error(e);process.exit(1);});
