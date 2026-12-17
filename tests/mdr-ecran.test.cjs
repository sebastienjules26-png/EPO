// MDR : un seul écran (identité + choix de la manœuvre sans tirage + grille), points saisis, Modifier / Annuler
const fs=require('fs'),path=require('path'),assert=require('assert'),{JSDOM,VirtualConsole}=require('jsdom');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>{if(!/navigation|scrollTo/.test(e.message))errors.push(e.message)});
const dom=new JSDOM(html,{url:'https://example.test/EPO/?preview=1',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){w.scrollTo=()=>{};w.confirm=()=>true;w.HTMLElement.prototype.scrollIntoView=()=>{};}});
const w=dom.window,d=w.document;
const fire=(el,ev)=>el.dispatchEvent(new w.Event(ev,{bubbles:true}));
const set=(sel,v)=>{const el=d.querySelector(sel);assert(el,sel);el.value=v;fire(el,'input');fire(el,'change');};
setTimeout(()=>{try{
 const cs=d.getElementById('sCS');cs.value='MASS';fire(cs,'change');
 w.showTab('INC');w.showSub('INC','MDR');
 assert(!d.getElementById('btnStart'),'plus de bouton Démarrer / tirage');assert(!d.getElementById('family'),'plus de famille tirée au sort');
 assert(d.querySelector('#s-INC-MDR #grid'),'la grille est sur l’écran MDR');assert(d.querySelector('#grid .grid-empty'));
 set('#evaluator','adc test');set('#idCE [data-f=name]','cch un');set('#idCE [data-f=years]','4');set('#idCE [data-f=ancY]','1');set('#idSVT [data-f=name]','sap deux');set('#idSVT [data-f=years]','2');
 const man=d.querySelector('#maneuver optgroup option').value;set('#maneuver',man);
 assert.equal(d.querySelectorAll('#grid .person').length,2);assert.equal(d.querySelectorAll('#grid [data-com]').length,0,'plus de champ Remarques');
 set('#grid .person[data-slot=CE] [data-pf]','ordres clairs\nbon binôme');set('#grid .person[data-slot=CE] [data-pa]','trop rapide');
 d.getElementById('btnSave').click();
 const recs=w.eval('records');assert.equal(recs.length,1);const r=recs[0];
 assert.equal(r.manualPoints,true);assert.deepEqual(r.fortsCE,['ORDRES CLAIRS','BON BINÔME']);assert.deepEqual(r.faiblesCE,['TROP RAPIDE']);assert.deepEqual(r.fortsSVT,[]);
 // Modifier : identité modifiable sur le même écran, puis Annuler = dernière version conservée
 w.editRecord(r.id);assert(d.getElementById('s-INC-MDR').classList.contains('on'));assert.equal(d.querySelector('#idCE [data-f=name]').value,'CCH UN');
 assert.equal(d.querySelector('#grid .person[data-slot=CE] [data-pf]').value,'ORDRES CLAIRS\nBON BINÔME');
 set('#idCE [data-f=name]','cch erreur');d.getElementById('btnBarCancel').click();
 assert.equal(w.eval('records')[0].candidateCE,'CCH UN');assert(d.getElementById('s-INC-SUIVI').classList.contains('on'));
 w.editRecord(r.id);set('#idSVT [data-f=name]','sap trois');d.getElementById('btnSave').click();
 assert.equal(w.eval('records')[0].candidateSVT,'SAP TROIS');assert.equal(w.eval('records').length,1);
 // cases à cocher Chef d'équipe / Servant
 const role=(v,on)=>{const c=d.querySelector(`[name="mdr-role"][value="${v}"]`);c.checked=on;fire(c,'change');};
 assert(!d.querySelector('#idCE select[data-f=fonction]:not([hidden])'),'plus de menu fonction');
 set('#idSVT [data-f=name]','sap seul');role('CE',false);assert.equal(w.eval('F.solo'),true);assert.equal(w.eval('F.p.CE.fonction'),'SVT');assert.equal(w.eval('F.p.CE.name'),'SAP SEUL');
 role('CE',true);assert.equal(w.eval('F.solo'),false);assert.equal(w.eval('F.p.SVT.name'),'SAP SEUL');
 assert.deepEqual(errors,[]);console.log('PASS MDR écran unique, sans tirage, points saisis, Modifier / Annuler.');
}catch(e){console.error(e);process.exit(1);}finally{dom.window.close();}},300);
