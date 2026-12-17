// Équipage de 2 : la règle Firebase exige 3 personnes → place vide « absent » envoyée, retirée à la lecture.
const fs=require('fs'),assert=require('assert'),{JSDOM,VirtualConsole}=require('jsdom');
const html=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8'),source=fs.readFileSync(require('path').join(__dirname,'..','ssuap.js'),'utf8').replace("const preview = new URLSearchParams(location.search).has('preview');","const preview = false;");
const rec={schemaVersion:1,id:'pair',revision:1,date:'2026-12-17',cs:'NOIS',evaluator:'SCH DA SILVA',scenario:'MALAISE',people:['CA','E1'].map(role=>({role,name:'SAP '+role,ratings:{},observations:{},messages:'',danger:false,justification:''}))};
(async()=>{const docs=new Map();let writes=0,cb;
 const dom=new JSDOM(html,{url:'https://example.test/EPO/',runScripts:'dangerously',virtualConsole:new VirtualConsole(),beforeParse(w){w.scrollTo=()=>{};w.confirm=()=>true;w.HTMLElement.prototype.scrollIntoView=()=>{};w.localStorage.setItem('epo_ssuap_queue',JSON.stringify({[rec.id]:{record:rec,baseRevision:0,seq:'s1'}}));}}),w=dom.window;
 const db={collection:()=>({doc:id=>({id}),onSnapshot:(o,f)=>{cb=typeof o==='function'?o:f;return ()=>{}}}),runTransaction:async work=>{let staged;await work({get:async ref=>({exists:docs.has(ref.id),data:()=>docs.get(ref.id)}),set:(ref,v)=>{staged={ref,v}}});
   if(staged){if(staged.v.people.length!==3){const e=new Error('denied');e.code='permission-denied';throw e;}writes++;docs.set(staged.ref.id,staged.v);}}};
 w.mock=db;w.eval('db=window.mock');w.eval(source);w.dispatchEvent(new w.Event('epo:dbready'));w.dispatchEvent(new w.Event('online'));await new Promise(r=>setTimeout(r,30));
 assert.equal(writes,1,'envoi accepté par la règle à 3 personnes');assert.deepEqual(JSON.parse(w.localStorage.getItem('epo_ssuap_queue')),{});
 const sent=docs.get('pair');assert.equal(sent.people.length,3);assert.equal(sent.people[2].absent,true);
 cb({metadata:{fromCache:false},forEach:f=>docs.forEach((v,id)=>f({id,data:()=>v}))});
 const rows=w.EPO_SSUAP.rowsSS().filter(r=>r.id==='pair');assert.equal(rows.length,2,'la place vide n’apparaît pas dans le suivi');
 dom.window.close();console.log('PASS équipage de 2 synchronisé');})().catch(e=>{console.error(e);process.exit(1);});
