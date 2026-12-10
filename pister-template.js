/* Patch OOXML input cells, preserving styles, drawings, charts and any VBA parts. */
(() => {
'use strict';
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
function parse(bytes){const doc=new DOMParser().parseFromString(fflate.strFromU8(bytes),'application/xml');if(doc.querySelector('parsererror'))throw Error('XML du modèle invalide');return doc;}
function write(doc){return fflate.strToU8(new XMLSerializer().serializeToString(doc));}
function set(doc,address,value){let cell=[...doc.getElementsByTagNameNS(ns,'c')].find(x=>x.getAttribute('r')===address);if(!cell){const n=Number(address.match(/\d+$/)[0]),data=doc.getElementsByTagNameNS(ns,'sheetData')[0];let row=[...data.children].find(r=>Number(r.getAttribute('r'))===n);if(!row){row=doc.createElementNS(ns,'row');row.setAttribute('r',n);const after=[...data.children].find(r=>Number(r.getAttribute('r'))>n);data.insertBefore(row,after||null);}cell=doc.createElementNS(ns,'c');cell.setAttribute('r',address);const col=s=>s.match(/^[A-Z]+/)[0].split('').reduce((v,c)=>v*26+c.charCodeAt(0)-64,0);const after=[...row.children].find(c=>col(c.getAttribute('r'))>col(address));row.insertBefore(cell,after||null);}
 while(cell.firstChild)cell.removeChild(cell.firstChild);cell.removeAttribute('t');
 if(value==null||value==='')return;
 if(typeof value==='number'){if(!Number.isFinite(value))throw Error('Nombre invalide pour '+address);const v=doc.createElementNS(ns,'v');v.textContent=value;cell.append(v);}else{cell.setAttribute('t','inlineStr');const is=doc.createElementNS(ns,'is'),t=doc.createElementNS(ns,'t');t.setAttribute('xml:space','preserve');t.textContent=String(value);is.append(t);cell.append(is);}
}
async function fill(bytes,d){
 const C=PisterCore,zip=fflate.unzipSync(bytes),book=parse(zip['xl/workbook.xml']),rels=parse(zip['xl/_rels/workbook.xml.rels']),paths={};
 for(const sheet of book.getElementsByTagNameNS(ns,'sheet')){const id=sheet.getAttribute('r:id'),rel=[...rels.documentElement.children].find(r=>r.getAttribute('Id')===id);if(!rel)continue;const target=rel.getAttribute('Target');paths[sheet.getAttribute('name')]=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'');}
 const canonical=new Map();d.rows.filter(r=>r.domain==='P').forEach(r=>canonical.set(C.personKey(r.name),r.name));d.rows.forEach(r=>{if(!canonical.has(C.personKey(r.name)))canonical.set(C.personKey(r.name),r.name);});
 const docs={};for(const name of [...Object.keys(C.domains),'Paramètres','Observations','Synthèse globale']){if(!paths[name]||!zip[paths[name]])throw Error('Ce modèle ne contient pas l’onglet '+name);docs[name]=parse(zip[paths[name]]);}
 for(const [domain,[start,end]] of Object.entries(C.ranges)){const rows=d.rows.filter(r=>r.domain===domain);if(rows.length>end-start+1)throw Error(C.domains[domain]+' : '+rows.length+' lignes dépassent la capacité du modèle ('+(end-start+1)+'). Utilisez l’export Excel standard.');const sheet=docs[domain];const columns=domain==='P'?['A','B','C','D','H']:['A','B','C','D','E','H','I'];for(let i=start;i<=end;i++)columns.forEach(c=>set(sheet,c+i,''));rows.forEach((r,j)=>{const i=start+j;if(domain==='P'){for(const [col,v] of Object.entries({A:canonical.get(C.personKey(r.name)),B:r.junior?'Moins de 1 an':'Plus de 1 an',C:r.presence,D:r.result,H:r.strong}))set(sheet,col+i,v);}else{for(const [col,v] of Object.entries({A:canonical.get(C.personKey(r.name)),B:r.role,C:r.presence!=='Présent'?r.presence:r.mode,D:r.exam,E:r.ilias,H:r.strong,I:r.weak}))set(sheet,col+i,v);}});}
 // The workbook determines junior status from the Planche roster. Include anyone
 // flagged junior elsewhere, even when they have no Planche result yet.
 const roster=d.rows.filter(r=>r.domain==='P'),juniorKeys=new Set(d.rows.filter(r=>r.junior).map(r=>C.personKey(r.name)));
 const byPerson=new Map();d.rows.forEach(r=>{const k=C.personKey(r.name);if(!byPerson.has(k))byPerson.set(k,new Set());byPerson.get(k).add(!!r.junior);});
 if([...byPerson.values()].some(s=>s.size>1))throw Error('Anciennetés contradictoires pour un même personnel dans ce dossier. Corrigez-les avant de remplir le modèle.');
 const extra=[...juniorKeys].filter(k=>!roster.some(r=>C.personKey(r.name)===k));if(roster.length+extra.length>194)throw Error('Effectif trop grand pour la planche du modèle.');
 extra.forEach((k,j)=>{const r=d.rows.find(r=>C.personKey(r.name)===k),i=9+roster.length+j;set(docs.P,'A'+i,r.name);set(docs.P,'B'+i,'Moins de 1 an');set(docs.P,'C'+i,'Présent');});
 const p=docs['Paramètres'];Object.entries({B4:d.type,B5:d.cs,B6:d.date?Math.round((Date.parse(d.date+'T00:00:00Z')-Date.UTC(1899,11,30))/86400000):'',B7:d.unit,B8:d.responsible,G4:d.headcount,G5:d.present,G7:d.pvoAmount,B11:d.weights.exam,B12:d.weights.ilias}).forEach(([a,v])=>set(p,a,v));
 Object.keys(C.domains).forEach((k,i)=>set(p,'G'+(11+i),d.coefficients[k]));d.roles.forEach((r,i)=>{for(const [col,v] of Object.entries({B:r.name,C:r.pc?'Oui':'Non',D:r.centre?'Oui':'Non',E:r.mode}))set(p,col+(24+i),v);const o=d.observations[r.domain+'|'+r.name]||{};set(docs.Observations,'A'+C.obsRows[i],o.strong||'');set(docs.Observations,'F'+C.obsRows[i],o.weak||'');});
 set(docs.Observations,'G30',d.pvo===1?'BONUS +0.5':d.pvo===-1?'Malus -0.5':'');['M11','N11','O11'].forEach((a,i)=>set(docs['Synthèse globale'],a,d.thresholds[i]));set(docs['Synthèse globale'],'A25',d.strong);set(docs['Synthèse globale'],'F25',d.priorities);
 for(const [name,doc] of Object.entries(docs))zip[paths[name]]=write(doc);
 // Clear stale computed values; let Excel rebuild every formula and chart cache.
 for(const path of Object.keys(zip).filter(k=>/^xl\/worksheets\/sheet\d+\.xml$/.test(k))){const doc=parse(zip[path]);for(const c of doc.getElementsByTagNameNS(ns,'c'))if(c.getElementsByTagNameNS(ns,'f').length)for(const v of [...c.getElementsByTagNameNS(ns,'v')])v.remove();zip[path]=write(doc);}
 let calc=book.getElementsByTagNameNS(ns,'calcPr')[0];if(!calc){calc=book.createElementNS(ns,'calcPr');book.documentElement.append(calc);}calc.setAttribute('calcMode','auto');calc.setAttribute('fullCalcOnLoad','1');calc.setAttribute('forceFullCalc','1');zip['xl/workbook.xml']=write(book);
 return fflate.zipSync(zip,{level:6});
}
window.PisterTemplate={fill};
})();
