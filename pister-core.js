/* PISTER calculation engine: no network or personal data embedded. */
(function(root){
'use strict';
const domains={P:'Planche',I:'Incendie',S:'Secours à victime',T:'Transmissions',E:'Encadrement',R:'Remise'};
const definitions=[['P','Planche','Résultat',1,1],['I','OGC','Épreuve',1,0],['I','Chef de garde','Épreuve',1,1],['I','CT1','Épreuve',1,1],['I','Manœuvre individuelle','Épreuve',1,1],['I','ILIAS INC / NRBC','ILIAS',1,1],['S','Chef d’agrès','Épreuve + ILIAS',1,1],['S','Équipier','Épreuve',1,1],['T','SIC2','Épreuve + ILIAS',1,1],['E','CDU','Épreuve',1,0],['E','CDU adjoint','Épreuve',1,0],['E','Officier','Épreuve',1,0],['E','ADU','Épreuve',1,0],['E','Chef de centre','Épreuve',0,1],['E','Chef de garde','Épreuve + ILIAS',1,1],['E','CT1','Épreuve + ILIAS',1,1],['E','ILIAS encadrement','ILIAS',0,0],['R','Conducteur','Épreuve + ILIAS',1,1]];
const ranges={P:[9,202],I:[12,100],S:[9,106],T:[9,67],E:[15,95],R:[9,69]};
const obsRows=[7,11,13,15,17,19,23,25,29,39,41,43,45,35,37,47,49,53];
const clone=v=>JSON.parse(JSON.stringify(v));
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\s+/g,' ').trim();
const personKey=s=>norm(s).replace(/^(?:1CL|SAP|SAPEUR|CPL|CCH|SGT|SCH|ADJ|ADC|MAJ|SLT|LTN|CNE|CDT|LCL|COL)(?:\s*\(TA\))?\s+/,'');
const rowKey=r=>r.domain+'|'+norm(r.role)+'|'+personKey(r.name);
const num=v=>v===''||v==null?null:typeof v==='number'&&Number.isFinite(v)?v:null;
const valid=v=>num(v)!==null&&v>=0&&v<=20;
const avg=a=>a.length?a.reduce((s,n)=>s+n,0)/a.length:null;
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
function fresh(date='',cs=''){return {schema:1,id:uid(),revision:0,date,cs,type:'Centre de secours',unit:'',responsible:'',headcount:null,present:null,weights:{exam:5,ilias:1},coefficients:{P:1,I:2,S:2,T:1,E:2,R:1},thresholds:[17,14,10],pvo:0,pvoAmount:.5,roles:definitions.map(([domain,name,mode,pc,centre])=>({domain,name,mode,pc:!!pc,centre:!!centre})),rows:[],observations:{},strong:'',priorities:''};}
function active(d,role){return !!role&&(d.type==='PC d’unité'?role.pc:role.centre);}
function rule(d,r){return d.roles.find(x=>x.domain===r.domain&&x.name===r.role);}
function result(d,r){
 const spec=rule(d,r),mode=r.mode||spec?.mode;
 if(!String(r.name||'').trim())return {score:null,status:'Nom manquant',retained:false};
 if(!spec)return {score:null,status:'Fonction à vérifier',retained:false};
 if(['Absent','Blessé','Dispensé'].includes(r.presence)||['Absent','Blessé','Dispensé'].includes(mode))return {score:null,status:'Excusé',retained:false};
 let score=null;
 if(r.domain==='P'){if(r.presence!=='Présent')return {score:null,status:'Présence à préciser',retained:false};score=r.result==='Échec'?0:[10,15,20].includes(Number(r.result))?Number(r.result):null;}
 else if(mode==='Épreuve')score=valid(r.exam)&&num(r.ilias)===null?r.exam:null;
 else if(mode==='ILIAS')score=valid(r.ilias)&&num(r.exam)===null?r.ilias:null;
 else if(mode==='Épreuve + ILIAS'&&valid(r.exam)&&valid(r.ilias)&&d.weights.exam>0&&d.weights.ilias>0)score=(r.exam*d.weights.exam+r.ilias*d.weights.ilias)/(d.weights.exam+d.weights.ilias);
 const inScope=active(d,spec),status=!inScope?'Hors périmètre':score===null?'À compléter / vérifier':r.junior?'Moins d’un an — hors moyenne':'Évalué';
 return {score,status,retained:score!==null&&inScope&&!r.junior};
}
function level(d,v){return v===null?'Non noté':Math.round(v*100)/100>=d.thresholds[0]?'Excellence':Math.round(v*100)/100>=d.thresholds[1]?'Performance':Math.round(v*100)/100>=d.thresholds[2]?'Vigilance':'Critique';}
function points(rows,field){const counts=new Map();for(const r of rows){const seen=new Set(String(r[field]||'').split(/[\n;]+/).map(x=>x.trim()).filter(x=>x&&!/^(neant|aucun|ras|rien)\.?$/i.test(norm(x))));for(const label of seen){const k=norm(label);const x=counts.get(k)||{label,count:0};x.count++;counts.set(k,x);}}return [...counts.values()].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label,'fr')).slice(0,3);}
function summary(d,rows=d.rows){
 const items=rows.map(r=>({...r,...result(d,r)}));
 const functions=d.roles.filter(x=>active(d,x)).map(spec=>{const group=items.filter(r=>r.domain===spec.domain&&r.role===spec.name),retained=group.filter(r=>r.retained);return {...spec,count:group.length,evaluated:group.filter(r=>r.score!==null).length,retained:retained.length,score:avg(retained.map(r=>r.score)),complete:group.length>0&&group.every(r=>r.status==='Évalué'||r.status==='Excusé'||r.junior&&r.score!==null)};});
 const categories=Object.entries(domains).map(([domain,name])=>{const fs=functions.filter(x=>x.domain===domain),values=fs.map(x=>x.score).filter(x=>x!==null);let score=avg(values);if(domain==='T'&&score!==null)score=Math.max(0,Math.min(20,score+d.pvo*d.pvoAmount));const group=items.filter(r=>r.domain===domain),kept=group.filter(r=>r.retained);const vals=kept.map(r=>r.score),max=vals.length?Math.max(...vals):null;return {domain,name,score,coefficient:d.coefficients[domain],functions:fs,complete:!fs.length||fs.every(x=>x.complete),active:!!fs.length,count:group.length,evaluated:group.filter(r=>r.score!==null).length,retained:kept.length,min:vals.length?Math.min(...vals):null,max,best:kept.filter(r=>r.score===max),under14:kept.filter(r=>r.score<14),under10:kept.filter(r=>r.score<10),strong:points(group,'strong'),weak:points(group,'weak')};});
 const scored=categories.filter(c=>c.score!==null&&c.coefficient>0),den=scored.reduce((n,c)=>n+c.coefficient,0);
 return {items,functions,categories,score:den?scored.reduce((n,c)=>n+c.score*c.coefficient,0)/den:null,individual:avg(items.filter(r=>r.retained).map(r=>r.score)),complete:categories.every(c=>c.complete),retained:items.filter(r=>r.retained).length,evaluated:items.filter(r=>r.score!==null).length,juniors:items.filter(r=>r.junior).length};
}
function merge(d,incoming){const out=clone(d),keys=new Map(out.rows.map(r=>[rowKey(r),r])),conflicts=[];let added=0,filled=0;
 for(const r of incoming){const k=rowKey(r),old=keys.get(k);if(!old){const row={...r,id:uid()};out.rows.push(row);keys.set(k,row);added++;continue;}
 for(const field of ['exam','ilias','result','strong','weak']){if(r[field]==null||r[field]==='')continue;if(old[field]==null||old[field]===''){old[field]=r[field];filled++;}else if(old[field]!==r[field])conflicts.push({name:r.name,role:r.role,field,current:old[field],incoming:r[field]});}
 // A mixed evaluation becomes mixed only if both components are present.
 if(old.domain!=='P'&&num(old.exam)!==null&&num(old.ilias)!==null)old.mode='Épreuve + ILIAS';
 }
 return {dossier:out,added,filled,conflicts};
}
function fromWorkbook(wb,XLSX){
 for(const n of ['Paramètres','P','I','S','T','E','R'])if(!wb.Sheets[n])throw Error('Onglet manquant : '+n);
 const get=(s,c)=>wb.Sheets[s]?.[c]?.v??'',text=(s,c)=>String(get(s,c));const d=fresh();
 d.cs=text('Paramètres','B5');d.type=text('Paramètres','B4');if(!['Centre de secours','PC d’unité'].includes(d.type))throw Error('Type de mission non reconnu.');
 const date=get('Paramètres','B6');if(typeof date==='number'){const v=XLSX.SSF.parse_date_code(date);d.date=v?`${v.y}-${String(v.m).padStart(2,'0')}-${String(v.d).padStart(2,'0')}`:'';}else if(date instanceof Date)d.date=date.toISOString().slice(0,10);else d.date=String(date).slice(0,10);
 d.unit=text('Paramètres','B7');d.responsible=text('Paramètres','B8');d.headcount=num(get('Paramètres','G4'));d.present=num(get('Paramètres','G5'));
 d.weights={exam:num(get('Paramètres','B11')),ilias:num(get('Paramètres','B12'))};if(!(d.weights.exam>0&&d.weights.ilias>0))throw Error('Coefficients individuels invalides.');
 Object.keys(domains).forEach((key,i)=>{const v=num(get('Paramètres','G'+(11+i)));if(![1,2,3].includes(v))throw Error('Coefficient de domaine invalide : '+key);d.coefficients[key]=v;});
 d.roles=definitions.map(([domain,name,mode,pc,centre],i)=>({domain,name:text('Paramètres','B'+(24+i))||name,mode:text('Paramètres','E'+(24+i))||mode,pc:text('Paramètres','C'+(24+i))==='Oui',centre:text('Paramètres','D'+(24+i))==='Oui'}));
 d.pvoAmount=num(get('Paramètres','G7'))??.5;const bonus=norm(get('Observations','G30'));d.pvo=bonus.startsWith('BONUS')?1:bonus.startsWith('MALUS')?-1:0;
 const thresholds=['M11','N11','O11'].map(c=>num(get('Synthèse globale',c)));if(thresholds.every(v=>v!==null)&&thresholds[0]>thresholds[1]&&thresholds[1]>thresholds[2])d.thresholds=thresholds;
 const juniors=new Set();for(let i=9;i<=202;i++)if(text('P','B'+i)==='Moins de 1 an')juniors.add(personKey(text('P','A'+i)));
 for(const [domain,[start,end]] of Object.entries(ranges)){for(let i=start;i<=end;i++){const name=text(domain,'A'+i).trim();if(!name)continue;const row={id:uid(),domain,name,role:domain==='P'?'Planche':text(domain,'B'+i),junior:juniors.has(personKey(name)),presence:domain==='P'?text(domain,'C'+i):'Présent',mode:domain==='P'?'Résultat':text(domain,'C'+i),exam:domain==='P'?null:num(get(domain,'D'+i)),ilias:domain==='P'?null:num(get(domain,'E'+i)),result:domain==='P'?get(domain,'D'+i):'',strong:text(domain,'H'+i),weak:domain==='P'?'':text(domain,'I'+i)};d.rows.push(row);}}
 d.roles.forEach((role,i)=>{d.observations[role.domain+'|'+role.name]={strong:text('Observations','A'+obsRows[i]),weak:text('Observations','F'+obsRows[i])};});
 d.strong=text('Synthèse globale','A25');d.priorities=text('Synthèse globale','F25');
 const counts=new Map();d.rows.forEach(r=>counts.set(rowKey(r),(counts.get(rowKey(r))||0)+1));const warnings=[...counts].filter(([,n])=>n>1).map(([k,n])=>n+' lignes pour '+k);
 if(d.rows.some(r=>!rule(d,r)))warnings.push('Certaines fonctions ne correspondent pas aux paramètres : à vérifier.');
 return {dossier:d,warnings};
}
const api={domains,definitions,ranges,obsRows,fresh,clone,norm,personKey,rowKey,num,valid,avg,uid,active,result,summary,level,points,merge,fromWorkbook};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PisterCore=api;
})(globalThis);
