// Points forts / à travailler : version courte des phrases enregistrées
const fs = require('fs'), path = require('path'), assert = require('assert'), vm = require('vm');
const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'points-court.js'), 'utf8'), ctx);
const P = ctx.window.EPOPoints;
assert.equal(P.short("BONNE MAÎTRISE : LA MISE EN PLACE ET LE CONTRÔLE DE L'ARI"), "Mise en place de l'ARI");
assert.equal(P.short("À REPRENDRE EN PRIORITÉ : LES CONNAISSANCES THÉORIQUES NRBC (RÉPONSES AUX QUESTIONS)"), 'Questions NRBC');
assert.equal(P.short("FAUTE ÉLIMINATOIRE (S'EST DÉTACHÉ DE LA LIGNE GUIDE)"), 'Faute élim. (ligne guide)');
assert.equal(P.short('À CONSOLIDER : LE NOM ET LES MISSIONS DU MATÉRIEL PRÉSENTÉ (KDUR)'), 'Matériel KDUR : nom, missions');
assert.equal(P.short('À CONSOLIDER : LE NOM, LES EMPLACEMENTS ET LES MISSIONS DU MATÉRIEL PRÉSENTÉ (KDUR)'), 'Matériel KDUR à revoir');
assert.equal(P.short('EXCELLENT NIVEAU : LES PROCÉDURES DE MISE EN ŒUVRE DE LA LANCE 1000'), 'Procédure lance 1000');
assert.equal(P.short('Prise en compte des renseignements (tour du feu complet et rapide)'), 'Prise en compte des renseignements');
assert.ok(P.short('Une appréciation libre beaucoup trop longue pour tenir sur une seule ligne du suivi').length <= 42);
assert.deepEqual(P.list('Commandement\nSécurité\nSécurité\nCR OGC\nDynamisme'), ['Commandement', 'Sécurité', 'CR OGC']);
assert.equal(Object.values(P.SHORT).every(v => v.split(' ').length <= 6 && v.length <= 34), true, 'libellés courts');
console.log('PASS points courts : préfixes retirés, phrases générées, matériel, fautes éliminatoires, texte libre, 3 points max');
