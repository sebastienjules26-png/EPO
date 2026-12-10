const assert=require('assert'),C=require('../pister-core.js');
const d=C.fresh('2026-12-10','TEST');
const row=(domain,role,exam,junior=false,ilias=null)=>({id:C.uid(),domain,role,name:C.uid(),mode:ilias===null?'Épreuve':'Épreuve + ILIAS',presence:'Présent',exam,ilias,junior,strong:'Sécurité\nCommandement',weak:'Communication'});
assert.equal(C.result(d,row('S','Chef d’agrès',10,false,20)).score,70/6);
assert.equal(C.result(d,row('S','Chef d’agrès',0)).score,0);
assert.equal(C.result(d,row('S','Chef d’agrès',null)).score,null);
assert.equal(C.result(d,{...row('S','Chef d’agrès',10),mode:'Épreuve + ILIAS'}).score,null);
assert.equal(C.result(d,{...row('S','Chef d’agrès',10),presence:'Absent'}).score,null);
const junior=row('S','Chef d’agrès',20,true);assert.equal(C.result(d,junior).score,20);assert(!C.result(d,junior).retained);
d.rows=[row('S','Chef d’agrès',10),row('S','Chef d’agrès',20),row('S','Équipier',5),junior];
assert.equal(C.summary(d).categories.find(c=>c.domain==='S').score,10); // (CA 15 + EQ 5) /2, not per-person 11.67
assert.equal(C.summary(d).individual,35/3);
d.rows.push({...row('P','Planche',null),result:20});assert.equal(C.summary(d).score,40/3); // (P20*1+S10*2)/3
const planche={...row('P','Planche',null),result:'Échec'};assert.equal(C.result(d,planche).score,0);
d.rows.push(row('T','SIC2',20));d.pvo=1;assert.equal(C.summary(d).categories.find(c=>c.domain==='T').score,20);
d.pvo=-1;assert.equal(C.summary(d).categories.find(c=>c.domain==='T').score,19.5);
assert(!C.summary(d).complete);assert.equal(C.level(d,13.999),'Performance');
const allJunior=C.fresh();allJunior.rows=[junior];assert.equal(C.summary(allJunior).score,null);
const a={...row('I','Manœuvre individuelle',null),name:'CPL ÉRIC MARTIN',mode:'ILIAS',ilias:18};const b={...row('I','Manœuvre individuelle',16),name:'SGT ERIC MARTIN'};
const base=C.fresh();base.rows=[a];let m=C.merge(base,[b,b]);assert.equal(m.dossier.rows.length,1);assert.equal(m.dossier.rows[0].ilias,18);assert.equal(m.dossier.rows[0].exam,16);assert.equal(m.dossier.rows[0].mode,'Épreuve + ILIAS');
m=C.merge(m.dossier,[{...b,exam:8}]);assert.equal(m.dossier.rows[0].exam,16);assert(m.conflicts.some(x=>x.field==='exam'));
assert.equal(C.personKey('1CL (TA) DUPONT'),C.personKey('CPL DUPONT'));
assert.equal(C.points([{weak:'Néant'},{weak:'NEANT'},{weak:'Communication\nCommunication'}],'weak').length,1);
// Small synthetic workbook, deliberately without cached formula results.
const X=require('xlsx-js-style'),wb={Sheets:{}};for(const n of ['Paramètres','P','I','S','T','E','R','Synthèse globale','Observations'])wb.Sheets[n]={};
const set=(s,c,v)=>wb.Sheets[s][c]={v};set('Paramètres','B4','Centre de secours');set('Paramètres','B5','TEST');set('Paramètres','B6',46366);set('Paramètres','B11',5);set('Paramètres','B12',1);for(let i=11;i<=16;i++)set('Paramètres','G'+i,1);
C.definitions.forEach(([domain,name,mode,pc,centre],i)=>{set('Paramètres','B'+(24+i),name);set('Paramètres','C'+(24+i),pc?'Oui':'Non');set('Paramètres','D'+(24+i),centre?'Oui':'Non');set('Paramètres','E'+(24+i),mode);});
set('P','A9','SAP TEST');set('P','B9','Moins de 1 an');set('P','C9','Présent');set('P','D9',20);set('S','A9','CPL TEST');set('S','B9','Équipier');set('S','C9','Épreuve');set('S','D9',19);
const imported=C.fromWorkbook(wb,X);assert.equal(imported.dossier.rows.length,2);assert(imported.dossier.rows.every(r=>r.junior));assert.equal(C.summary(imported.dossier).score,null);
console.log('PASS PISTER formulas, junior exclusions, missing/zero, hierarchy, PVO, merge, workbook import');
