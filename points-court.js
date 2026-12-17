/* Points forts / à travailler en version courte, pour les suivis et les bilans.
   Les phrases enregistrées (« BONNE MAÎTRISE : LA MISE EN PLACE ET LE CONTRÔLE DE L'ARI ») ne changent pas :
   seul l'affichage est raccourci (« Mise en place de l'ARI »). Fonctionne aussi pour les anciennes évaluations. */
(() => {
'use strict';
const SHORT = {
  "L'ADAPTATION AUX CONTRAINTES DE L'EXCAVATION (ACCÈS, ESPACE, VICTIME)": "Adaptation à l'excavation",
  "L'ADAPTATION AUX CONTRAINTES DU TERRAIN ET À L'IMPRÉVU": "Adaptation au terrain",
  "L'ADAPTATION DE LA MISE EN ŒUVRE À LA SITUATION": "Adaptation à la situation",
  "L'ADAPTATION DE LA TECHNIQUE À L'OUVRANT ET À LA SITUATION": "Technique adaptée à l'ouvrant",
  "L'ADAPTATION DU DISPOSITIF AUX CONTRAINTES DU BÂTIMENT ET DE LA VICTIME": "Dispositif adapté au bâtiment",
  "L'ADAPTATION DU DISPOSITIF À LA CONFIGURATION DES LIEUX": "Dispositif adapté aux lieux",
  "L'ADAPTATION DU DISPOSITIF À LA SITUATION": "Dispositif adapté",
  "L'ADAPTATION DU HISSAGE À LA CONFIGURATION DU BÂTIMENT": "Hissage adapté au bâtiment",
  "L'ADAPTATION DU RELEVAGE À LA POSITION ET AU GABARIT DE LA PERSONNE RELEVÉE": "Relevage adapté à la victime",
  "L'ADAPTATION DU SAUVETAGE AUX CONTRAINTES DU MILIEU": "Sauvetage adapté au milieu",
  "L'ENGAGEMENT ET LA VIVACITÉ DANS LA MANŒUVRE": "Engagement",
  "L'ORDRE ET LA SÉQUENCE D'HABILLAGE COMAT APRF": "Habillage COMAT APRF",
  "L'ORDRE ET LA SÉQUENCE D'HABILLAGE COMAT ARI": "Habillage COMAT ARI",
  "L'ORIENTATION ET L'ADAPTATION EN MILIEU ENFUMÉ": "Orientation en fumée",
  "L'ÉTABLISSEMENT DU DISPOSITIF ET LA GESTION DES LONGUEURS DE TUYAU": "Établissement et longueurs",
  "L'ÉTABLISSEMENT ET LA PROGRESSION AVEC LA LIGNE D'ATTAQUE": "Progression avec la L.A.",
  "L'ÉTABLISSEMENT ET LA STABILITÉ DE L'ÉCHELLE": "Stabilité de l'échelle",
  "L'ÉTABLISSEMENT ET LA TENUE DE LA LANCE SUR L'ÉCHELLE": "Lance sur l'échelle",
  "LA CLARTÉ ET L'ANTICIPATION DES ORDRES DONNÉS": "Clarté des ordres",
  "LA CONDUITE DE LA MANŒUVRE ET LE CONTRÔLE DE L'ENSEMBLE DU DISPOSITIF": "Conduite de la manœuvre",
  "LA CONDUITE DE LA SÉQUENCE ET LE CONTRÔLE VISUEL DES ÉTAPES": "Contrôle des étapes",
  "LA CONNAISSANCE DE LA DOCTRINE ET DES TECHNIQUES INCENDIE LORS DU QUESTIONNEMENT": "Doctrine incendie",
  "LA CONNAISSANCE DE LA DOCTRINE ET DES TECHNIQUES NRBC LORS DU QUESTIONNEMENT": "Doctrine NRBC",
  "LA FLUIDITÉ DANS L'ENCHAÎNEMENT DES ÉTAPES": "Fluidité",
  "LA GESTION DES IMPRÉVUS ET DU RISQUE DE CONTAMINATION PENDANT LE DÉSHABILLAGE": "Contamination au déshabillage",
  "LA GESTION DES IMPRÉVUS PENDANT LA SÉQUENCE": "Gestion des imprévus",
  "LA GESTION DES TUYAUX ET DE LA PROGRESSION DANS L'ESPACE DISPONIBLE": "Gestion des tuyaux",
  "LA GESTION DES TUYAUX ET DE LA PROGRESSION SUR L'ÉCHELLE": "Tuyaux sur l'échelle",
  "LA MANIPULATION DES MATÉRIELS ET LA SÉQUENCE DES GESTES": "Manipulation du matériel",
  "LA MANIPULATION ET L'ACCROCHAGE DE L'ÉCHELLE À CROCHETS": "Accrochage de l'échelle à crochets",
  "LA MANŒUVRE ET LA SÉCURISATION DE L'ÉCHELLE À COULISSE": "Échelle à coulisse",
  "LA MAÎTRISE DU RISQUE DE CONTAMINATION CROISÉE": "Contamination croisée",
  "LA MISE EN PLACE ET LE CONTRÔLE DE L'APRF": "Mise en place de l'APRF",
  "LA MISE EN PLACE ET LE CONTRÔLE DE L'ARI": "Mise en place de l'ARI",
  "LA MISE EN PLACE ET LE CONTRÔLE DU HARNAIS ARI": "Harnais ARI",
  "LA MISE EN ŒUVRE DU PROLONGEMENT PAR L'ÉCHELLE À CROCHETS": "Prolongement par crochets",
  "LA MISE EN ŒUVRE ET LA MANIPULATION DE LA LANCE 1000": "Lance 1000",
  "LA POSITION ET LA GESTION DU JET": "Gestion du jet",
  "LA POSITION ET LA PROGRESSION SUR L'ÉCHELLE AVEC LES TUYAUX": "Progression sur l'échelle",
  "LA PRISE DE DÉCISION ET LE SUIVI DE L'ÉVOLUTION DE LA SITUATION": "Prise de décision",
  "LA PRISE EN CHARGE ET LE DÉGAGEMENT DE LA VICTIME": "Dégagement de la victime",
  "LA PRISE EN CHARGE ET LE DÉGAGEMENT DU SAUVETEUR EN DIFFICULTÉ": "Dégagement du sauveteur",
  "LA PROCÉDURE D'ALIMENTATION D'UN POINT INACCESSIBLE AU DÉVIDOIR": "Alimentation point inaccessible",
  "LA PROCÉDURE D'ÉTABLISSEMENT D'UNE LANCE HISSÉE": "Procédure lance hissée",
  "LA PROCÉDURE DE RELEVAGE AU MOYEN DU HARNAIS ARI": "Relevage harnais ARI",
  "LA PROCÉDURE DE SAUVETAGE DU SAUVETEUR": "Sauvetage du sauveteur",
  "LA PROGRESSION ET LA PRISE EN CHARGE DE LA VICTIME EN EXCAVATION": "Victime en excavation",
  "LA PRÉCISION DES GESTES ET LA MANIPULATION DES ÉQUIPEMENTS": "Précision des gestes",
  "LA PRÉCISION ET LA RIGUEUR DES GESTES TECHNIQUES": "Rigueur des gestes",
  "LA REPRISE DES ORDRES ET LES COMPTES RENDUS AU CHEF D'ÉQUIPE": "Reprise des ordres et CR",
  "LA RIGUEUR DANS LE SUIVI DE LA PROCÉDURE": "Respect de la procédure",
  "LA RÉACTION FACE À LA DÉFAILLANCE DU BINÔME ET LE DÉBUT DE SON SAUVETAGE": "Réaction binôme en difficulté",
  "LA RÉACTIVITÉ ET L'EXÉCUTION FIDÈLE DES ORDRES REÇUS": "Exécution des ordres",
  "LA RÉALISATION DU RELEVAGE ET LE MAINTIEN DE LA PERSONNE RELEVÉE": "Relevage",
  "LA SÉCURISATION DE L'OUVERTURE": "Sécurisation de l'ouverture",
  "LA SÉCURISATION DU HISSAGE ET DE LA ZONE SOUS LA CHARGE": "Sécurité du hissage",
  "LA SÉQUENCE D'HABILLAGE COMAT ET L'ÉTANCHÉITÉ DE LA TENUE": "Habillage COMAT",
  "LA SÉQUENCE ET LE CIRCUIT DE DÉSHABILLAGE TDF": "Déshabillage TDF",
  "LA TECHNIQUE D'OUVERTURE FORCÉE ET LA MANIPULATION DE L'OUTIL": "Technique d'ouverture forcée",
  "LA TECHNIQUE DE PROGRESSION ET DE REPÉRAGE EN MILIEU ENFUMÉ": "Progression en fumée",
  "LA TECHNIQUE DE TRACTION ET DE PROGRESSION AVEC LE SAUVETEUR": "Traction du sauveteur",
  "LA TRANSMISSION CLAIRE DES INFORMATIONS ET DES ALERTES": "Transmission des alertes",
  "LA TRANSMISSION DES INFORMATIONS (ANOMALIE, RESSENTI, ÉTAT DE L'ÉQUIPEMENT)": "Remontée d'informations",
  "LE CONTRÔLE DE LA TENUE ET L'ADAPTATION EN MILIEU CONTRAINT": "Contrôle de la tenue",
  "LE CONTRÔLE FINAL DE LA TENUE ET LA GESTION DU TEMPS D'HABILLAGE": "Temps d'habillage",
  "LE DÉROULÉ ET LA CHRONOLOGIE DE LA MANŒUVRE": "Chronologie de la manœuvre",
  "LE HISSAGE ET L'AMARRAGE DES TUYAUX ET DE LA LANCE": "Hissage et amarrage",
  "LE PASSAGE DE L'ARI VERS LA CARTOUCHE (VIA RD40)": "Passage ARI → cartouche",
  "LE PROLONGEMENT DU TUYAU ET LA REMISE EN ALIMENTATION": "Prolongement du tuyau",
  "LE REMPLACEMENT DU TUYAU ET LA REMISE EN ALIMENTATION": "Remplacement du tuyau",
  "LE RESPECT DE LA SÉQUENCE DE DÉSHABILLAGE TDF": "Séquence TDF",
  "LE RESPECT RIGOUREUX DES SÉQUENCES ET DE L'ÉTANCHÉITÉ DE LA TENUE": "Étanchéité de la tenue",
  "LE RYTHME D'EXÉCUTION ET L'ENCHAÎNEMENT DES ACTIONS": "Rythme",
  "LE RYTHME ET LE RESPECT DU TEMPS D'EXÉCUTION": "Respect du temps",
  "LES CONNAISSANCES THÉORIQUES INCENDIE (RÉPONSES AUX QUESTIONS)": "Questions incendie",
  "LES CONNAISSANCES THÉORIQUES NRBC (RÉPONSES AUX QUESTIONS)": "Questions NRBC",
  "LES PHASES ET LA CHRONOLOGIE DU SAUVETAGE PAR L'EXTÉRIEUR": "Phases du sauvetage",
  "LES PRINCIPES DE LA RECONNAISSANCE D'ATTAQUE (PROGRESSION, REPÉRAGE, CHEMINEMENT)": "Reconnaissance d'attaque",
  "LES PROCÉDURES D'OUVERTURE FORCÉE (D FORCIBLE)": "Procédure D forcible",
  "LES PROCÉDURES D'ÉTABLISSEMENT D'UNE LANCE À L'AIDE DE L'ÉCHELLE": "Lance par l'échelle",
  "LES PROCÉDURES D'ÉTABLISSEMENT D'UNE LIGNE D'ATTAQUE DE PLAIN-PIED OU EN RAMPANT": "Procédure L.A. plein pied",
  "LA MISE EN PLACE ET LE CONTRÔLE DU GARANT": "Mise en place du garant",
  "LA RÉALISATION DU HARNAIS TORSE RÉCHAPPE": "Harnais torse réchappe",
  "LE CONTRÔLE DU GARANT ET LA RÉALISATION DU HARNAIS TORSE RÉCHAPPE": "Garant et harnais",
  "LE MAINTIEN DU CONTACT AVEC LA LIGNE GUIDE": "Contact ligne guide",
  "LES PROCÉDURES D'ÉTABLISSEMENT ET D'UTILISATION DES ÉCHELLES": "Procédures échelles",
  "LES PROCÉDURES DE MISE EN ŒUVRE DE LA LANCE 1000": "Procédure lance 1000",
  "LES PROCÉDURES ET L'ORDRE DES ACTIONS DE LA MANŒUVRE": "Ordre des actions",
  "LES PROCÉDURES ET LES PHASES DU SAUVETAGE EN EXCAVATION": "Phases du sauvetage en excavation",
  "LES RÈGLES DE PROTECTION ET LE RESPECT DE LA PROCÉDURE NRBC": "Procédure NRBC"
};
const PREFIX = /^(MAÎTRISE EXEMPLAIRE|EXCELLENT NIVEAU|BONNE MAÎTRISE|BON NIVEAU|À PERFECTIONNER|À AFFINER|À CONSOLIDER|À TRAVAILLER|À REPRENDRE EN PRIORITÉ|LACUNES IMPORTANTES)\s*:\s*/i;
const MAT = { 'LE NOM': 'nom', 'LES EMPLACEMENTS': 'emplacements', 'LES MISSIONS': 'missions', 'LES CARACTÉRISTIQUES': 'caractéristiques', 'LE FONCTIONNEMENT': 'fonctionnement' };
const sentence = s => { s = String(s).trim().toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };
const up = s => String(s || '').trim().toUpperCase();
/* Le texte court d'un point (≈ 2 à 5 mots) */
function short(text) {
  let s = String(text || '').trim(); if (!s) return '';
  const U = up(s);
  if (/^FAUTE ÉLIMINATOIRE/.test(U)) return /GARANT/.test(U) ? 'Faute élim. (garant)' : /LIGNE GUIDE/.test(U) ? 'Faute élim. (ligne guide)' : 'Faute éliminatoire';
  const core = U.replace(PREFIX, '');
  if (SHORT[core]) return SHORT[core];
  const mat = /^(?:LA CONNAISSANCE|LA PRÉSENTATION) DU MATÉRIEL (?:PRÉSENTÉ|TIRÉ AU SORT)\s*(\(([^)]*)\))?/.exec(core);
  if (mat) return 'Matériel' + (mat[2] ? ' ' + mat[2] : '');
  const weak = /^(.*) DU MATÉRIEL PRÉSENTÉ\s*(?:\(([^)]*)\))?/.exec(core);
  if (weak) { const parts = weak[1].split(/,\s*| ET /).map(p => MAT[p.trim()] || p.trim().toLowerCase()), m = 'Matériel' + (weak[2] ? ' ' + weak[2] : ''); return parts.length > 2 ? m + ' à revoir' : m + ' : ' + parts.join(', '); }
  // texte libre (feuilles PISTER) : première ligne, sans parenthèses, raccourcie
  let t = s.split(/\n|;/)[0].replace(/\s*\([^)]*\)/g, '').replace(PREFIX, '').trim();
  if (t === t.toUpperCase() && t.split(/\s+/).filter(w => w.length > 3).length >= 3) t = sentence(t.replace(/^(?:(?:LES|LE|LA)\s+|L')/, ''));
  else t = t.charAt(0).toUpperCase() + t.slice(1);
  return t.length > 42 ? t.slice(0, 40).replace(/\s+\S*$/, '') + '…' : t;
}
/* Jusqu'à n points courts, sans doublon ; un texte libre sur plusieurs lignes compte pour plusieurs points */
function list(points, n = 3) {
  const out = [];
  (Array.isArray(points) ? points : String(points || '').split(/\n/)).forEach(p => String(p || '').split(/\n/).forEach(x => { const s = short(x); if (s && !out.some(o => o.toLowerCase() === s.toLowerCase())) out.push(s); }));
  return out.slice(0, n);
}
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* Bloc « + forts / − à travailler » du suivi */
// Points saisis par l'évaluateur : affichés tels quels (majuscules), sans reformulation
function raw(points, n = 3) {
  const out = [];
  (Array.isArray(points) ? points : [points]).forEach(p => String(p || '').split(/\n|;/).forEach(x => { const s = x.trim().toUpperCase(); if (s && !out.includes(s)) out.push(s); }));
  return out.slice(0, n);
}
function html(forts, faibles, n = 3) {
  const f = raw(forts, n), w = raw(faibles, n);
  if (!f.length && !w.length) return '<div class="pc-points pc-none">Aucun point renseigné</div>';
  return `<div class="pc-points">${f.length ? `<ul class="pc-f" aria-label="Points forts">${f.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${w.length ? `<ul class="pc-w" aria-label="Points à améliorer">${w.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>`;
}
window.EPOPoints = { short, list, raw, html, SHORT };
})();
