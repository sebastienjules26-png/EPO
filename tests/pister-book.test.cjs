// Classeur PISTER : pages du classeur, saisie dans les feuilles, grille détaillée ou note directe par évaluateur
const fs = require('fs'), path = require('path'), assert = require('assert'), { JSDOM, VirtualConsole } = require('jsdom');
const root = path.join(__dirname, '..'), errors = []; const vc = new VirtualConsole(); vc.on('jsdomError', e => { if (!/Not implemented/.test(e.message)) errors.push(e.message); });
const dom = new JSDOM(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), { url: 'https://example.test/?preview=1', runScripts: 'dangerously', virtualConsole: vc, beforeParse(w) { w.scrollTo = () => {}; w.confirm = () => true; w.HTMLElement.prototype.scrollIntoView = () => {}; } }), w = dom.window;
for (const p of ['points-court.js', 'ssuap.js', 'pister-core.js', 'pister-template.js', 'pister.js', 'pister-book.js']) w.eval(fs.readFileSync(path.join(root, p), 'utf8'));
const $ = id => w.document.getElementById(id), C = w.PisterCore, cur = () => w.EPO_PISTER.current();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fire = (el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true }));
const set = (el, v) => { el.value = v; fire(el, 'input'); fire(el, 'change'); };
const stored = () => JSON.parse(w.localStorage.getItem('epo_preview_pister_v1')).dossiers[cur().id].data;
(async () => {
  // navigation = onglets du classeur
  const tabs = [...w.document.querySelectorAll('#tabs .tab')].map(b => b.dataset.tab);
  assert.deepEqual(tabs.slice(0, 11), ['ACCUEIL', 'PARAMETRES', 'PLANCHE', 'INC', 'SSUAP', 'TRANS', 'ENCADREMENT', 'REMISE', 'OBSERVATIONS', 'SYNTHESE', 'BILAN']);
  // nouveau dossier → page Paramètres
  w.document.querySelector('#pi-home [data-pi="new"]').click(); await sleep(20);
  assert.ok($('p-PARAMETRES').classList.contains('on'), 'Paramètres ouverts après création');
  const P = $('p-PARAMETRES');
  set(P.querySelector('[data-f="cs"]'), 'cs essai'); set(P.querySelector('[data-f="date"]'), '2026-12-10');
  set(P.querySelector('[data-f="headcount"]'), '10'); set(P.querySelector('[data-f="present"]'), '8');
  await sleep(520);
  assert.equal(stored().cs, 'CS ESSAI'); assert.equal(stored().headcount, 10); assert.equal($('pb-rate').textContent, '80 %');
  // évaluateur + mode « grille »
  set(P.querySelector('[data-pref="current"]'), 'sgt essai');
  const g = P.querySelector('input[name="pb-mode"][value="grid"]'); g.checked = true; fire(g, 'change');
  assert.equal(w.PisterBook.prefs().modes['SGT ESSAI'], 'grid');
  // feuille Incendie : tableau de saisie, ajout d'une ligne et saisie directe
  w.localStorage.setItem('epo_pb_view', 'table');
  w.showTab('INC'); w.showSub('INC', 'PISTER');
  const I = () => $('pi-domain-I');
  I().querySelector('[data-pb-add="I"]').click(); await sleep(10);
  let tr = I().querySelector('tr[data-row]');
  set(tr.querySelector('[data-c="name"]'), 'cpl alpha');
  set(tr.querySelector('[data-c="role"]'), 'Chef de garde'); await sleep(10);
  tr = I().querySelector('tr[data-row]');
  assert.ok(tr.querySelector('.pb-gridbtn.go'), 'mode grille : bouton « Noter » proposé');
  set(tr.querySelector('[data-c="exam"]'), '14.5'); await sleep(520);
  let row = stored().rows[0];
  assert.equal(row.name, 'CPL ALPHA'); assert.equal(row.role, 'Chef de garde'); assert.equal(row.exam, 14.5); assert.equal(row.evaluator, 'SGT ESSAI');
  assert.equal(C.result(stored(), row).score, 14.5);
  assert.ok(I().querySelector('tr[data-row] [data-out="score"]').textContent.includes('14,50'), 'note recalculée dans la ligne');
  assert.ok(I().querySelector('.pb-head').textContent.includes('14,50'), 'tableau de tête recalculé');
  // note invalide refusée
  set(I().querySelector('tr[data-row] [data-c="exam"]'), '25'); await sleep(520);
  assert.equal(stored().rows[0].exam, 14.5);
  // grille détaillée : chef de garde, 6 critères (coef 2,2,2,2,1,1)
  I().querySelector('tr[data-row] [data-pb-grid]').click(); await sleep(10);
  const form = $('pb-grid-form'); assert.ok(form);
  const crit = form.querySelectorAll('.pb-crit'); assert.equal(crit.length, 6);
  [4, 3, 4, 2, 0, 4].forEach((v, i) => { const r = form.querySelector(`[name="g${i}"][value="${v}"]`); r.checked = true; fire(r, 'change'); });
  // (2·4+2·3+2·4+2·2+1·0+1·4)/(4·10)·20 = 30/40·20 = 15
  assert.equal($('pb-grid-note').textContent, '15,00');
  form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await sleep(30);
  row = stored().rows[0];
  assert.equal(row.exam, 15); assert.equal(row.grid.items.length, 6); assert.equal(row.strong, 'Renseignements et tour du feu\nCommandement et ordres\nDemande et emploi des moyens'); assert.ok(/Sécurité/.test(row.weak));
  assert.ok(I().querySelector('.pb-gridbtn.on').textContent.includes('15,00'), 'ligne notée avec la grille');
  // une note tapée à la main remplace la grille… seulement si on revient à la note directe
  I().querySelector('.pb-gridbtn.on').click(); await sleep(10);
  $('pb-grid-off').click(); await sleep(30);
  assert.equal(stored().rows[0].grid, undefined); assert.equal(stored().rows[0].exam, 15);
  // mode direct pour un autre évaluateur
  w.showTab('PARAMETRES'); set($('p-PARAMETRES').querySelector('[data-pref="current"]'), 'adj direct');
  const d2 = $('p-PARAMETRES').querySelector('input[name="pb-mode"][value="direct"]'); d2.checked = true; fire(d2, 'change');
  assert.equal(w.PisterBook.prefs().modes['ADJ DIRECT'], 'direct'); assert.equal(w.PisterBook.prefs().modes['SGT ESSAI'], 'grid');
  // feuille Planche : moins d'un an appliqué à toutes les lignes du personnel
  w.showTab('PLANCHE'); const Pl = $('pi-domain-P');
  Pl.querySelector('[data-pb-add="P"]').click(); await sleep(10);
  tr = Pl.querySelector('tr[data-row]'); set(tr.querySelector('[data-c="name"]'), 'cpl alpha'); set(tr.querySelector('[data-c="result"]'), '20');
  set(tr.querySelector('[data-c="junior-sel"]'), '1'); await sleep(520);
  assert.ok(stored().rows.every(r => r.junior), 'ancienneté reportée sur les autres lignes');
  assert.equal(C.summary(stored()).score, null, 'moins d’un an hors moyenne');
  set(Pl.querySelector('tr[data-row] [data-c="junior-sel"]'), '0'); await sleep(520);
  assert.equal(C.summary(stored()).categories.find(c => c.domain === 'P').score, 20);
  // Observations + PVO
  w.showTab('OBSERVATIONS'); const O = $('p-OBSERVATIONS');
  set(O.querySelector('[data-obs="I|Chef de garde"][data-side="strong"]'), 'Sécurité');
  set(O.querySelector('[data-pvo]'), '1'); await sleep(520);
  assert.equal(stored().observations['I|Chef de garde'].strong, 'Sécurité'); assert.equal(stored().pvo, 1);
  // Synthèse globale, bilan détaillé, page de garde
  w.showTab('SYNTHESE'); await sleep(10);
  assert.ok($('pi-summary').textContent.includes('Note globale /20'));
  // I = 15 (coef 2), P = 20 (coef 1) → 16,67
  assert.ok($('pi-summary').textContent.includes('16,67'), $('pi-summary').querySelector('.pb-global').textContent);
  set($('pi-summary').querySelector('[data-day="priorities"]'), 'Messagerie'); await sleep(520); assert.equal(stored().priorities, 'Messagerie');
  w.showTab('BILAN'); assert.ok($('p-BILAN').textContent.includes('Chef de garde') && $('p-BILAN').textContent.includes('Hors périmètre'));
  w.showTab('ACCUEIL'); assert.ok($('pi-home').textContent.includes('CS ESSAI') && $('pi-home').textContent.includes('16,67'));
  // grille modifiée dans les paramètres
  w.showTab('PARAMETRES'); const box = $('p-PARAMETRES').querySelector('[data-grid="I|CT1"]');
  box.querySelector('[data-gadd]').click(); await sleep(10);
  assert.equal(w.PisterBook.gridFor(cur(), 'I', 'CT1').length, 7);
  // vue « Suivi » : nom, note et points courts ; le reste sous « Détails »
  w.showTab('INC'); I().querySelector('[data-pb-view="suivi"]').click();
  const card = I().querySelector('.sv-card'); assert.ok(card, 'carte de suivi');
  assert.equal(card.querySelector('.sv-name').textContent, 'CPL ALPHA'); assert.equal(card.querySelector('.sv-score b').textContent, '15,00');
  assert.deepEqual([...card.querySelectorAll('.pc-f li')].map(l => l.textContent), ['Renseignements et tour du feu', 'Commandement et ordres', 'Demande et emploi des moyens']);
  assert.ok(card.querySelectorAll('.pc-w li').length >= 1 && card.querySelectorAll('.pc-w li').length <= 3);
  assert.equal(card.querySelectorAll('.sv-more').length, 1); assert.ok(!card.querySelector('.sv-more').open, 'détails repliés');
  assert.ok(!card.querySelector('.sv-main').textContent.includes('Chef de garde'), 'fonction cachée dans Détails');
  assert.ok(card.querySelector('.sv-body').textContent.includes('Chef de garde'));
  w.localStorage.setItem('epo_pb_view', 'table'); w.EPO_PISTER.render();
  // suppression d'une ligne
  w.showTab('INC'); I().querySelector('[data-pb-del]').click(); await sleep(10);
  assert.equal(stored().rows.filter(r => r.domain === 'I').length, 0);
  assert.deepEqual(errors, []);
  w.close(); console.log('PASS PISTER classeur : onglets, saisie en tableau, grille ou note directe par évaluateur, observations, synthèse, bilan');
})().catch(e => { console.error(e); process.exit(1); });
