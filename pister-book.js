/* PISTER · le classeur devient l'application.
   Chaque onglet du classeur (Page de garde, Paramètres, P, I, S, T, E, R, Observations, Synthèse globale,
   Bilan détaillé) est une page de l'appli. Les feuilles se remplissent comme le tableur : une ligne par
   personnel et par fonction, notes et appréciations directement dans le tableau.
   Notation : chaque évaluateur choisit sa façon de noter l'épreuve — note directe /20 (comme dans l'Excel)
   ou grille détaillée par critères qui calcule la note. Les calculs restent ceux de pister-core.js. */
(() => {
'use strict';
const C = window.PisterCore, P = () => window.EPO_PISTER;
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f2 = v => v == null || !Number.isFinite(v) ? '' : Number(v).toFixed(2).replace('.', ',');
const fz = v => v == null || !Number.isFinite(v) ? '—' : Number(v).toFixed(2).replace('.', ',');
const say = (t, error) => { if (typeof toast === 'function') toast(t, error ? 'error' : 'info', 6000); };
const PAGE = { P: 'PLANCHE', I: 'INC', S: 'SSUAP', T: 'TRANS', E: 'ENCADREMENT', R: 'REMISE' };
const SHORT = { P: 'Planche', I: 'Inc', S: 'SAV', T: 'Trans', E: 'Enc', R: 'Rem' };
const EXCUSE = ['Absent', 'Blessé', 'Dispensé'];

/* ---------- Grilles de notation (modifiables dans Paramètres, propres au dossier) ----------
   Chaque critère est noté de 0 à 4 ; note de l'épreuve = Σ(coef × niveau) / Σ(coef × 4) × 20. */
const LEVELS = [[0, 'Non réalisé'], [1, 'Insuffisant'], [2, 'À consolider'], [3, 'Acquis'], [4, 'Maîtrisé']];
const G = (...items) => items.map(x => Array.isArray(x) ? { label: x[0], w: x[1] } : { label: x, w: 1 });
const DEFAULT_GRIDS = {
  'I|OGC': G('Prise de renseignements', ['Analyse et idée de manœuvre', 2], ['Commandement et ordres', 2], ['Sécurité des intervenants', 2], 'Comptes rendus et messagerie OPE', 'Coordination des moyens'),
  'I|Chef de garde': G(['Renseignements et tour du feu', 2], ['Idée de manœuvre', 2], ['Commandement et ordres', 2], ['Sécurité', 2], 'Messagerie OPE et comptes rendus', 'Demande et emploi des moyens'),
  'I|CT1': G(['Recherche de renseignements', 2], ['Idée de manœuvre', 2], ['Ordres clairs et précis', 2], ['Consignes de sécurité', 2], 'Choix du moyen hydraulique et engagement', 'Compte rendu CT1'),
  'I|Manœuvre individuelle': G(['Connaissances', 3], ['Exécution', 3], 'Pragmatisme', ['Dynamisme', 2], ['Commandement / communication', 3]),
  'S|Chef d’agrès': G('Facteur humain', 'Bilan circonstanciel', 'Bilan primaire', 'Bilan secondaire systématique', 'Bilan secondaire spécifique', 'Technique SSUAP', 'Contact / coordination / équipe médicale', 'Surveillance', 'Sécurité / hygiène', 'eFiBi'),
  'S|Équipier': G('Facteur humain', 'Bilan circonstanciel', 'Bilan primaire', 'Bilan secondaire systématique', 'Bilan secondaire spécifique', 'Technique SSUAP', 'Surveillance', 'Sécurité / hygiène'),
  'T|SIC2': G(['Connaissance du secteur', 2], ['Utilisation des outils (NEXSIS…)', 2], 'Procédures et messagerie', ['Priorisation des actions', 2], 'Déploiement opérationnel', 'Adaptabilité'),
  'E|CDU': G(['Connaissance du secteur et des risques', 2], ['Analyse et conclusion', 2], ['Commandement et organisation', 2], 'Maîtrise de la doctrine', 'Clarté des réponses'),
  'E|CDU adjoint': G(['Connaissance du secteur et des risques', 2], ['Analyse et conclusion', 2], ['Commandement et organisation', 2], 'Maîtrise de la doctrine', 'Clarté des réponses'),
  'E|Officier': G(['Connaissance du secteur et des risques', 2], ['Analyse et conclusion', 2], ['Commandement et organisation', 2], 'Maîtrise de la doctrine', 'Clarté des réponses'),
  'E|ADU': G(['Connaissance du secteur et des risques', 2], ['Analyse et conclusion', 2], ['Commandement et organisation', 2], 'Maîtrise de la doctrine', 'Clarté des réponses'),
  'E|Chef de centre': G(['Connaissance du secteur et des risques', 2], ['Analyse et conclusion', 2], ['Commandement et organisation', 2], 'Maîtrise de la doctrine', 'Clarté des réponses'),
  'E|Chef de garde': G(['Conscience de situation', 2], ['Idée de manœuvre et sectorisation', 2], 'Demande et emploi des moyens', ['Consignes de sécurité', 2], 'Messagerie OPE et comptes rendus', 'Connaissances théoriques'),
  'E|CT1': G(['Conscience de situation', 2], ['Idée de manœuvre', 2], 'Demande et emploi des moyens', ['Consignes de sécurité', 2], 'Messagerie OPE et comptes rendus', 'Connaissances théoriques'),
  'R|Conducteur': G(['Connaissance de l’engin et du matériel', 2], ['Remise en état et contrôle', 2], 'Respect des procédures', 'Hygiène et sécurité', 'Connaissances théoriques')
};
const gridKey = (domain, role) => domain + '|' + role;
const gridFor = (d, domain, role) => (d.grids && d.grids[gridKey(domain, role)]) || DEFAULT_GRIDS[gridKey(domain, role)] || G(['Connaissances', 2], ['Exécution', 2], 'Commandement / communication', 'Sécurité');
function gridScore(items) {
  if (!items || !items.length || items.some(x => !Number.isInteger(x.s))) return null;
  const den = items.reduce((n, x) => n + x.w * 4, 0);
  return den ? Math.round(items.reduce((n, x) => n + x.w * x.s, 0) / den * 2000) / 100 : null;
}

/* ---------- Évaluateur et mode de notation (sur cette tablette, par évaluateur) ---------- */
const PREF_KEY = 'epo_pister_notation_v1';
function prefs() { try { return JSON.parse(localStorage.getItem(PREF_KEY)) || {}; } catch { return {}; } }
function savePrefs(p) { try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch {} }
const evaluator = () => (prefs().current || (typeof meta !== 'undefined' && meta.evaluator) || '').trim().toUpperCase();
const modeOf = name => (prefs().modes || {})[String(name || '').toUpperCase()] || 'direct';
const myMode = () => modeOf(evaluator());

/* ---------- Dossier de travail : modifications groupées puis enregistrées sans réafficher la page ---------- */
let work = null, saveTimer = null;
function doc() { const d = P()?.current(); if (!d) { work = null; return null; } if (!work || work.id !== d.id || !saveTimer) work = C.clone(d); return work; }
function commit(now) {
  clearTimeout(saveTimer);
  const go = () => { saveTimer = null; if (work) P().saveQuiet(work); };
  if (now) go(); else saveTimer = setTimeout(go, 450);
}
window.addEventListener('pagehide', () => { if (saveTimer) commit(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && saveTimer) commit(true); });

/* ---------- Petits composants ---------- */
const opt = (v, l, cur) => `<option value="${esc(v)}" ${String(v) === String(cur ?? '') ? 'selected' : ''}>${esc(l)}</option>`;
const levelOf = (d, v) => C.level(d, v);
const lvlClass = l => ({ Excellence: 'ex', Performance: 'pf', Vigilance: 'vg', Critique: 'cr' }[l] || 'nn');
const title = (sheet, d) => `<div class="pb-title"><h2>PISTER <span>/</span> ${esc(sheet)}</h2>${d ? `<p>${esc(d.type || 'Centre de secours')} ${esc(d.cs || '')}${d.date ? ' · ' + esc(longDate(d.date)) : ''}</p>` : ''}</div>`;
function longDate(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return iso || ''; try { return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); } catch { return iso; } }
const noDossier = sheet => `${title(sheet)}<div class="card pb-empty"><p>Aucun dossier ouvert.</p><p class="muted">Créez un dossier ou importez votre classeur PISTER depuis la page de garde.</p><button class="btn" data-pi="new">Nouveau dossier</button> <button class="btn ghost" data-pi="import">Importer le classeur Excel</button></div>`;
function statusLabel(x, r) {
  if (x.status === 'Évalué') return ['Évalué', 'ok'];
  if (r.junior && x.score !== null) return ['< 1 an', 'jr'];
  if (x.status === 'Excusé') return ['Excusé', 'ex'];
  if (x.status === 'Hors périmètre') return ['Hors périmètre', 'muted'];
  if (x.status === 'Nom manquant') return ['Nom manquant', 'warn'];
  if (x.status === 'Fonction à vérifier') return ['Fonction à vérifier', 'warn'];
  if (x.status === 'Présence à préciser') return ['Présence à préciser', 'warn'];
  return [r.domain === 'P' ? 'À noter' : 'À compléter', 'warn'];
}
/* Une feuille en cours de saisie n'est pas redessinée sous les doigts : elle l'est quand on la quitte */
const busy = el => el && el.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
const later = new Set();
document.addEventListener('focusout', () => setTimeout(() => { if (later.size && !document.querySelector('.pb-live:focus-within')) { later.clear(); render(); } }, 60));

/* ======================================================================
   PAGE DE GARDE
   ====================================================================== */
function renderCover() {
  const el = $('pi-home'); if (!el) return;
  const d = P().current(), st = P().status(), all = Object.values(P().dossiers());
  const s = d ? C.summary(d) : null;
  el.className = 'card pi-home pb-cover';
  el.innerHTML = `<div class="pb-cover-sheet">
    <div class="pb-cover-brand">PISTER</div>
    <div class="pb-cover-sub">Dossier d’évaluation opérationnelle</div>
    <div class="pb-cover-domains">Planche · Incendie · Secours à victime · Transmissions · Encadrement · Remise</div>
    <div class="pb-cover-rule"></div>
    ${d ? `<div class="pb-cover-type">${esc(d.type || '')}</div><div class="pb-cover-cs">${esc((d.cs || 'CS à renseigner').toUpperCase())}</div><div class="pb-cover-unit">${esc(d.unit || '')}</div>
    <div class="pb-cover-datel">DATE DE L’ÉVALUATION</div><div class="pb-cover-date">${esc(longDate(d.date) || 'à renseigner')}</div>
    <div class="pb-cover-score"><span>Note globale</span><b>${fz(s.score)}</b><small>/20 · ${esc(levelOf(d, s.score))}${s.complete ? '' : ' · provisoire'}</small></div>` : `<p class="pb-cover-none">Aucun dossier ouvert</p>`}
  </div>
  <div class="pb-cover-tools">
    <label class="pi-session">Dossier ouvert<select id="pb-dossier"><option value="">Choisir un dossier</option>${all.map(e => opt(e.data.id, (e.data.cs || 'Nouveau CS') + ' · ' + (e.data.date || 'date à préciser'), d?.id)).join('')}</select></label>
    <div class="pi-actions"><button class="btn" data-pi="new">Nouveau dossier</button><button class="btn ghost" data-pi="import">Importer le classeur Excel / JSON</button><button class="btn ghost" data-pi="load-cloud">Charger les dossiers partagés</button></div>
    ${d ? `<p class="pi-status">${esc(st.conflict ? 'Conflit de versions : votre copie locale est conservée.' : st.shared ? (st.dirty ? 'Modifications en attente de partage.' : 'Dossier partagé entre les tablettes, à jour.') : 'Dossier enregistré sur cette tablette uniquement.')} ${esc(st.cloud || '')}</p>
    <div class="pi-actions"><button class="btn ghost" data-pi="share">${st.shared ? 'Synchroniser' : 'Partager ce dossier entre les tablettes'}</button>${st.conflict ? '<button class="btn danger" data-pi="resolve">Résoudre le conflit</button>' : ''}<button class="btn ghost" data-pb-go="PARAMETRES">Paramètres</button><button class="btn ghost" data-pi="backup">Sauvegarde JSON</button><button class="btn ghost" data-pi="excel">Exporter Excel</button><button class="btn ghost" data-pi="template">Remplir le classeur PISTER</button><button class="btn ghost" data-pi="print">Bilan PDF</button><button class="btn ghost" data-pi="use-session">Utiliser cette session sur le terrain</button></div>` : '<p class="muted">Créez un dossier ou importez votre classeur PISTER pour commencer.</p>'}
  </div>`;
  const sel = $('pb-dossier'); if (sel) sel.onchange = () => { if (saveTimer) commit(true); work = null; P().setActive(sel.value); };
}

/* ======================================================================
   PARAMÈTRES
   ====================================================================== */
function renderParams() {
  const el = $('p-PARAMETRES'); if (!el) return;
  if (busy(el)) { later.add('params'); return; }
  const d = doc();
  if (!d) { el.innerHTML = noDossier('Paramètres'); return; }
  const pr = prefs(), me = evaluator();
  const rate = d.headcount > 0 && d.present != null ? String(Math.round(d.present / d.headcount * 1000) / 10).replace('.', ',') + ' %' : '—';
  el.innerHTML = `<div class="pb-live" data-sheet="params">${title('Paramètres', d)}
  <p class="pb-hint">Renseigner la mission puis vérifier les fonctions applicables et les coefficients avant la saisie.</p>
  <section class="card pb-eval-card"><h3>Évaluateur sur cette tablette</h3>
    <div class="pb-form">
      <label>Grade et nom de l’évaluateur<input type="text" data-pref="current" value="${esc(me)}" placeholder="ex : SGT DUPONT" list="pb-evaluators"></label>
      <datalist id="pb-evaluators">${Object.keys(pr.modes || {}).map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      <fieldset class="pb-mode"><legend>Ma façon de noter les épreuves</legend>
        <label><input type="radio" name="pb-mode" value="direct" ${myMode() === 'direct' ? 'checked' : ''}><span><b>Note directe /20</b><small>Je tape la note comme dans le classeur Excel.</small></span></label>
        <label><input type="radio" name="pb-mode" value="grid" ${myMode() === 'grid' ? 'checked' : ''}><span><b>Grille détaillée</b><small>Je note chaque critère de 0 à 4, la note /20 est calculée.</small></span></label>
      </fieldset>
    </div>
    <p class="muted">Chaque évaluateur garde son choix sur la tablette. Dans les feuilles, les deux façons restent possibles ligne par ligne : bouton ▦ pour la grille, ou saisie directe de la note.</p>
  </section>
  <section class="card"><h3>Mission</h3><div class="pb-form">
    <label>Type d’évaluation<select data-f="type">${opt('Centre de secours', 'Centre de secours', d.type)}${opt('PC d’unité', 'PC d’unité', d.type)}</select></label>
    <label>Centre de secours<input type="text" data-f="cs" value="${esc(d.cs)}"></label>
    <label>Date<input type="date" data-f="date" value="${esc(d.date)}"></label>
    <label>Unité / groupement<input type="text" data-f="unit" value="${esc(d.unit)}"></label>
    <label>Responsable EPO<input type="text" data-f="responsible" value="${esc(d.responsible)}"></label>
    <label>Effectif du CS<input type="number" min="0" step="1" data-f="headcount" data-num value="${d.headcount ?? ''}"></label>
    <label>Effectif présent<input type="number" min="0" step="1" data-f="present" data-num value="${d.present ?? ''}"></label>
    <label>Taux de présence<output id="pb-rate">${rate}</output></label>
    <label>Bonus / malus PVO (points)<input type="number" min="0" max="20" step="0.1" data-f="pvoAmount" data-num value="${d.pvoAmount ?? ''}"></label>
  </div></section>
  <section class="card"><h3>Coefficients</h3><div class="pb-two">
    <div><h4>Coefficients individuels</h4><div class="pb-form">
      <label>Épreuve / entretien<input type="number" min="1" step="1" data-w="exam" value="${d.weights.exam}"></label>
      <label>Questionnaire ILIAS<input type="number" min="1" step="1" data-w="ilias" value="${d.weights.ilias}"></label></div>
      <p class="pb-note">Planche : les personnels présents de moins d’un an de service sont évalués sans entrer dans la moyenne. Échec vaut 0.</p>
      <p class="pb-note">Pour les autres ateliers, la note de 0 est comptée. En formule mixte, les deux notes sont requises. Choisir ILIAS pour un questionnaire seul.</p></div>
    <div><h4>Coefficients Chef de corps</h4><div class="pb-form">${Object.entries(C.domains).map(([k, l]) => `<label>${esc(l)}<select data-coef="${k}">${[1, 2, 3].map(v => opt(v, v, d.coefficients[k])).join('')}</select></label>`).join('')}</div></div>
  </div>
  <h4>Seuils de niveau</h4><div class="pb-form">${['Excellence', 'Performance', 'Vigilance'].map((l, i) => `<label>${l} ≥<input type="number" min="0" max="20" step="0.01" data-th="${i}" value="${d.thresholds[i]}"></label>`).join('')}</div>
  <p class="pb-note">Chaque note de domaine est la moyenne simple des fonctions actives notées. La note globale pondère les domaines par les coefficients Chef de corps et reste provisoire tant que le bilan est incomplet.</p></section>
  <section class="card"><h3>Fonctions</h3><p class="pb-note">Les fonctions ajoutées peuvent être activées par type. Éviter de compter deux fois un même questionnaire.</p>
  <div class="pb-scroll"><table class="pb-table pb-roles"><thead><tr><th>Domaine</th><th>Fonction</th><th>PC unité</th><th>Centre</th><th>Modalité par défaut</th><th>Actif</th></tr></thead><tbody>
  ${d.roles.map((r, i) => `<tr><td>${esc(C.domains[r.domain])}</td><td>${esc(r.name)}</td><td class="c"><input type="checkbox" data-role="${i}" data-k="pc" ${r.pc ? 'checked' : ''}></td><td class="c"><input type="checkbox" data-role="${i}" data-k="centre" ${r.centre ? 'checked' : ''}></td><td>${r.domain === 'P' ? 'Résultat' : `<select data-role="${i}" data-k="mode">${['Épreuve', 'ILIAS', 'Épreuve + ILIAS'].map(m => opt(m, m, r.mode)).join('')}</select>`}</td><td class="c"><b class="${C.active(d, r) ? 'pb-yes' : 'pb-no'}">${C.active(d, r) ? 'Oui' : 'Non'}</b></td></tr>`).join('')}
  </tbody></table></div></section>
  <section class="card"><h3>Grilles de notation détaillée</h3><p class="pb-note">Utilisées par les évaluateurs qui notent avec la grille. Chaque critère est noté de 0 (non réalisé) à 4 (maîtrisé) ; la note /20 tient compte du coefficient de chaque critère. Une grille modifiée s’applique aux prochaines notations : les fiches déjà notées gardent leur grille.</p>
  ${d.roles.filter(r => r.domain !== 'P' && r.mode !== 'ILIAS').map(r => { const k = gridKey(r.domain, r.name), g = gridFor(d, r.domain, r.name), own = !!(d.grids && d.grids[k]); return `<details class="pb-grid-edit" data-grid="${esc(k)}"><summary><b>${esc(C.domains[r.domain])} · ${esc(r.name)}</b><span>${g.length} critère(s)${own ? ' · modifiée' : ''}</span></summary>
    ${g.map((c, j) => `<div class="pb-crit-row"><input type="text" data-gl="${j}" value="${esc(c.label)}" aria-label="Critère ${j + 1}"><label>Coef.<select data-gw="${j}">${[1, 2, 3].map(v => opt(v, v, c.w)).join('')}</select></label><button class="btn ghost sm" data-gdel="${j}" aria-label="Retirer le critère">✕</button></div>`).join('')}
    <div class="pi-actions"><button class="btn ghost sm" data-gadd>+ Critère</button>${own ? '<button class="btn ghost sm" data-greset>Revenir à la grille par défaut</button>' : ''}</div></details>`; }).join('')}
  </section></div>`;
}
function onParamsInput(e) {
  const t = e.target, d = doc(); if (!d) return;
  if (t.dataset.pref === 'current') { const p = prefs(); p.current = t.value.trim().toUpperCase(); savePrefs(p); return; }
  if (t.name === 'pb-mode') { const p = prefs(), me = evaluator(); if (!me) { say('Renseignez d’abord le nom de l’évaluateur.', true); t.checked = false; return; } p.modes = p.modes || {}; p.modes[me] = t.value; savePrefs(p); say(t.value === 'grid' ? me + ' note avec la grille détaillée.' : me + ' saisit les notes directement /20.'); return; }
  if (t.dataset.f) {
    const k = t.dataset.f; let v = t.value;
    if (t.hasAttribute('data-num')) v = v === '' ? null : Number(v);
    if (k === 'cs') v = v.toUpperCase();
    d[k] = v;
    if (k === 'headcount' || k === 'present') { const o = $('pb-rate'); if (o) o.textContent = d.headcount > 0 && d.present != null ? String(Math.round(d.present / d.headcount * 1000) / 10).replace('.', ',') + ' %' : '—'; }
    if (k === 'type' && e.type === 'change') { commit(true); render(); return; }
  } else if (t.dataset.w) { const v = Number(t.value); if (v >= 1) d.weights[t.dataset.w] = v; else return; }
  else if (t.dataset.coef) d.coefficients[t.dataset.coef] = Number(t.value);
  else if (t.dataset.th != null) { const v = Number(t.value); if (t.value === '' || !(v >= 0 && v <= 20)) return; d.thresholds[+t.dataset.th] = v; }
  else if (t.dataset.role != null) { const r = d.roles[+t.dataset.role]; r[t.dataset.k] = t.type === 'checkbox' ? t.checked : t.value; if (e.type === 'change') { commit(true); render(); return; } }
  else if (t.dataset.gl != null || t.dataset.gw != null) {
    const box = t.closest('[data-grid]'), k = box.dataset.grid, [dom, role] = k.split('|');
    d.grids = d.grids || {}; const g = d.grids[k] || C.clone(gridFor(d, dom, role)); d.grids[k] = g;
    if (t.dataset.gl != null) g[+t.dataset.gl].label = t.value; else g[+t.dataset.gw].w = Number(t.value);
  } else return;
  commit();
}
function onParamsClick(e) {
  const b = e.target.closest('[data-gadd],[data-gdel],[data-greset]'); if (!b) return;
  const d = doc(), box = b.closest('[data-grid]'), k = box.dataset.grid, [dom, role] = k.split('|');
  d.grids = d.grids || {};
  if (b.hasAttribute('data-greset')) { if (!confirm('Revenir à la grille par défaut pour ' + role + ' ?')) return; delete d.grids[k]; }
  else { const g = d.grids[k] || C.clone(gridFor(d, dom, role)); d.grids[k] = g; if (b.hasAttribute('data-gadd')) g.push({ label: 'Nouveau critère', w: 1 }); else { if (g.length <= 1) return say('Une grille garde au moins un critère.', true); g.splice(+b.dataset.gdel, 1); } }
  commit(true); renderParams(); const again = $('p-PARAMETRES').querySelector(`[data-grid="${CSS.escape(k)}"]`); if (again) again.open = true;
}

/* ======================================================================
   FEUILLES P, I, S, T, E, R
   ====================================================================== */
const filters = {};
/* Vue des feuilles : « suivi » (cartes courtes) ou « tableau » (saisie comme dans le classeur) */
const VIEW_KEY = 'epo_pb_view';
const sheetView = () => { try { return localStorage.getItem(VIEW_KEY) || 'suivi'; } catch { return 'suivi'; } };
const EP = () => window.EPOPoints || { short: x => String(x || ''), list: a => [].concat(a || []).slice(0, 3), html: () => '' };
function suiviCards(d, k, rows) {
  const [, pf, vg] = d.thresholds, ep = EP();
  return '<div class="sv-list">' + rows.map(r => {
    const x = C.result(d, r), [st, cls] = statusLabel(x, r), g = x.score == null ? '' : x.score >= pf ? 'good' : x.score >= vg ? 'middle' : 'low';
    const spec = d.roles.find(z => z.domain === k && z.name === r.role), mode = r.mode || spec?.mode || '';
    const pts = k === 'P' ? (ep.list(r.strong, 3).length ? `<div class="pc-points"><ul class="pc-n">${ep.list(r.strong, 3).map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : '') : ep.html(r.strong, r.weak, 3);
    const all = v => String(v || '').split('\n').map(t => t.trim()).filter(Boolean).map(t => `<li>${esc(t)}</li>`).join('') || '<li>—</li>';
    const facts = k === 'P'
      ? [['Ancienneté', r.junior ? 'Moins de 1 an' : 'Plus de 1 an'], ['Présence', r.presence || 'Présent'], ['Résultat', r.result === '' ? '—' : String(r.result)], ['Contrôle', st]]
      : [['Fonction', r.role], ['Modalité', mode || '—'], ['Épreuve /20', r.exam == null ? '—' : f2(r.exam) + (r.grid ? ' (grille)' : '')], ['ILIAS /20', r.ilias == null ? '—' : f2(r.ilias)], ['Contrôle', st], ['Évaluateur', r.evaluator || '—']];
    return `<article class="sv-card ${g}" data-row="${esc(r.id)}"><div class="sv-main"><div class="sv-name">${esc(r.name || 'Personnel à renseigner')}</div><div class="sv-score"><b>${x.score == null ? '—' : f2(x.score)}</b><small>/20</small></div></div>${pts}
      <details class="sv-more"><summary>Détails</summary><div class="sv-body"><div class="sv-facts">${facts.map(([a, b]) => `<div><span>${a}</span><b>${esc(b)}</b></div>`).join('')}</div>
      ${r.junior && k !== 'P' ? '<div class="sv-flags"><span class="jr">&lt; 1 an · hors moyenne</span></div>' : ''}
      ${k === 'P' ? `<div class="sv-full"><div><h4>Observations</h4><ul>${all(r.strong)}</ul></div></div>` : `<div class="sv-full"><div><h4>Points forts</h4><ul>${all(r.strong)}</ul></div><div><h4>Points perfectibles</h4><ul>${all(r.weak)}</ul></div></div>`}
      <div class="sv-actions"><button class="btn sm" data-pb-fiche="${esc(r.id)}">Modifier la fiche</button>${k !== 'P' && (mode === 'Épreuve' || mode === 'Épreuve + ILIAS') ? `<button class="btn ghost sm" data-pb-grid="${esc(r.id)}">${r.grid ? 'Revoir la grille' : 'Noter avec la grille'}</button>` : ''}<button class="btn danger sm" data-pb-del="${esc(r.id)}">Supprimer</button></div></div></details></article>`;
  }).join('') + '</div>';
}
function headTable(d, k) {
  const s = C.summary(d), items = s.items.filter(r => r.domain === k);
  const avg = a => C.avg(a.filter(v => v != null && Number.isFinite(v)));
  if (k === 'P') {
    const line = (label, rows) => { const ev = rows.filter(r => r.score !== null), kept = rows.filter(r => r.retained); return `<tr><th>${label}</th><td>${rows.length}</td><td>${ev.length}</td><td>${kept.length}</td><td>${f2(avg(ev.map(r => r.score)))}</td><td>${f2(avg(kept.map(r => r.score)))}</td></tr>`; };
    return `<table class="pb-head"><thead><tr><th>Ancienneté</th><th>Inscrits</th><th>Évalués</th><th>Retenus</th><th>Moy. note /20</th><th>Moy. retenue /20</th></tr></thead><tbody>${line('Moins de 1 an', items.filter(r => r.junior))}${line('Plus de 1 an', items.filter(r => !r.junior))}</tbody><tfoot>${line('Ensemble', items)}</tfoot></table>`;
  }
  const roles = d.roles.filter(r => r.domain === k);
  const line = (label, rows, fn, off) => { const kept = rows.filter(r => r.retained); return `<tr class="${off ? 'pb-off' : ''}"><th>${esc(label)}${off ? ' <small>hors périmètre</small>' : ''}</th><td>${rows.length}</td><td>${kept.length}</td><td>${f2(avg(kept.map(r => r.exam)))}</td><td>${f2(avg(kept.map(r => r.ilias)))}</td><td class="pb-n">${f2(fn ? fn.score : avg(kept.map(r => r.score)))}</td></tr>`; };
  return `<table class="pb-head"><thead><tr><th>Fonction</th><th>Inscrits</th><th>Évalués</th><th>Épreuve /20</th><th>ILIAS /20</th><th>Note /20</th></tr></thead><tbody>${roles.map(r => line(r.name, items.filter(x => x.role === r.name), s.functions.find(f => f.domain === k && f.name === r.name), !C.active(d, r))).join('')}</tbody><tfoot>${line('Ensemble', items.filter(x => x.retained || x.score !== null))}</tfoot></table>`;
}
function rowHTML(d, r, k) {
  const x = C.result(d, r), [st, cls] = statusLabel(x, r);
  const name = `<td class="pb-name"><input type="text" data-c="name" value="${esc(r.name)}" list="pb-names" placeholder="GRADE NOM" autocomplete="off" aria-label="Personnel">${k !== 'P' ? `<label class="pb-jr"><input type="checkbox" data-c="junior" ${r.junior ? 'checked' : ''}> &lt; 1 an</label>` : ''}</td>`;
  const tools = `<td class="pb-tools"><button class="pb-icon" data-pb-fiche="${esc(r.id)}" title="Fiche complète" aria-label="Fiche complète">✎</button><button class="pb-icon pb-del" data-pb-del="${esc(r.id)}" title="Supprimer la ligne" aria-label="Supprimer la ligne">🗑</button></td>`;
  if (k === 'P') return `<tr data-row="${esc(r.id)}">${name}
    <td><select data-c="junior-sel">${opt('0', 'Plus de 1 an', r.junior ? '1' : '0')}${opt('1', 'Moins de 1 an', r.junior ? '1' : '0')}</select></td>
    <td><select data-c="presence">${['Présent', ...EXCUSE].map(v => opt(v, v, r.presence)).join('')}</select></td>
    <td><select data-c="result">${opt('', '—', r.result)}${[20, 15, 10].map(v => opt(v, v, r.result)).join('')}${opt('Échec', 'Échec', r.result)}</select></td>
    <td class="pb-calc" data-out="score">${f2(x.score)}</td><td class="pb-calc pb-n" data-out="kept">${x.retained ? f2(x.score) : ''}</td>
    <td data-out="st"><span class="pb-st ${cls}">${esc(st)}</span></td>
    <td><textarea data-c="strong" rows="${rowsFor(r.strong)}" placeholder="Observations individuelles">${esc(r.strong)}</textarea></td>${tools}</tr>`;
  const spec = d.roles.find(z => z.domain === k && z.name === r.role), mode = r.mode || spec?.mode || '';
  const examOn = mode === 'Épreuve' || mode === 'Épreuve + ILIAS', iliasOn = mode === 'ILIAS' || mode === 'Épreuve + ILIAS';
  const g = r.grid && r.grid.items, gs = g ? gridScore(g) : null, wantGrid = !g && myMode() === 'grid' && examOn && r.exam == null;
  const exam = !examOn ? `<td class="pb-calc pb-dim">—</td>` : g
    ? `<td class="pb-exam"><button class="pb-gridbtn on" data-pb-grid="${esc(r.id)}" title="Noté avec la grille — toucher pour la revoir">▦ ${f2(gs) || 'grille'}</button></td>`
    : wantGrid ? `<td class="pb-exam"><button class="pb-gridbtn go" data-pb-grid="${esc(r.id)}">▦ Noter</button><input type="number" min="0" max="20" step="0.01" inputmode="decimal" data-c="exam" value="" aria-label="Épreuve /20" class="pb-mini"></td>`
    : `<td class="pb-exam"><input type="number" min="0" max="20" step="0.01" inputmode="decimal" data-c="exam" value="${r.exam ?? ''}" aria-label="Épreuve /20"><button class="pb-gridbtn" data-pb-grid="${esc(r.id)}" title="Noter avec la grille détaillée" aria-label="Noter avec la grille">▦</button></td>`;
  return `<tr data-row="${esc(r.id)}">${name}
    <td><select data-c="role">${d.roles.filter(z => z.domain === k).map(z => opt(z.name, z.name + (C.active(d, z) ? '' : ' (hors périmètre)'), r.role)).join('')}${spec ? '' : opt(r.role, r.role + ' (inconnue)', r.role)}</select></td>
    <td><select data-c="mode">${opt('', 'Défaut : ' + (spec?.mode || '—'), r.mode)}${['Épreuve', 'ILIAS', 'Épreuve + ILIAS', ...EXCUSE].map(v => opt(v, v, r.mode)).join('')}</select></td>
    ${exam}
    <td>${iliasOn ? `<input type="number" min="0" max="20" step="0.01" inputmode="decimal" data-c="ilias" value="${r.ilias ?? ''}" aria-label="ILIAS /20">` : '<span class="pb-dim">—</span>'}</td>
    <td class="pb-calc pb-n" data-out="score">${f2(x.score)}</td>
    <td data-out="st"><span class="pb-st ${cls}">${esc(st)}</span>${r.evaluator ? `<small class="pb-by">${esc(r.evaluator)}</small>` : ''}</td>
    <td><textarea data-c="strong" rows="${rowsFor(r.strong)}" placeholder="Points forts">${esc(r.strong)}</textarea></td>
    <td><textarea data-c="weak" rows="${rowsFor(r.weak)}" placeholder="Points perfectibles">${esc(r.weak)}</textarea></td>${tools}</tr>`;
}
function renderSheet(k) {
  const el = $('pi-domain-' + k); if (!el) return;
  if (busy(el)) { later.add(k); return; }
  const sheet = C.domains[k], d = doc();
  if (!d) { el.innerHTML = noDossier(sheet); return; }
  const s = C.summary(d), cat = s.categories.find(c => c.domain === k), q = C.norm(filters[k] || '');
  const rows = d.rows.filter(r => r.domain === k), shown = rows.filter(r => !q || C.norm(r.name + ' ' + r.role + ' ' + r.strong + ' ' + r.weak).includes(q));
  const names = [...new Set(d.rows.map(r => r.name).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  const lvl = levelOf(d, cat.score), view = sheetView();
  const cols = k === 'P' ? ['Personnel', 'Ancienneté', 'Présence', 'Résultat', 'Note /20', 'Retenue /20', 'Contrôle', 'Observations individuelles', '']
    : ['Personnel', 'Fonction', 'Modalité', 'Épreuve /20', 'ILIAS /20', 'Note /20', 'Contrôle', 'Points forts', 'Points perfectibles', ''];
  el.innerHTML = `<div class="pb-live pb-sheet" data-sheet="${k}">${title(sheet, d)}
  <div class="pb-top"><div class="pb-scroll">${headTable(d, k)}</div>
    <div class="pb-side"><div class="pb-domain-note ${lvlClass(lvl)}" data-out="domain"><span>Note du domaine</span><b>${fz(cat.score)}<small>/20</small></b><em>${esc(lvl)}${cat.score !== null && !cat.complete ? ' · provisoire' : ''}</em>${k === 'T' && d.pvo ? `<small>PVO ${d.pvo > 0 ? '+' : '−'}${String(d.pvoAmount).replace('.', ',')} inclus</small>` : ''}</div>
    <div class="pb-consignes"><b>Consignes</b><p>${k === 'P' ? 'Inscrire tout l’effectif, y compris les absents et les blessés. Sélectionner l’ancienneté, la présence et le résultat. Seuls les « Moins de 1 an » restent hors moyenne.' : 'Une ligne par personne et par fonction. Laisser la modalité vide pour appliquer le réglage par défaut. Choisir ILIAS pour un questionnaire passé seul.'} Débriefing collectif dans Observations.</p>
    ${k !== 'P' ? `<p class="pb-me">Évaluateur : <b>${esc(evaluator() || 'non renseigné')}</b> · ${myMode() === 'grid' ? 'grille détaillée' : 'note directe /20'} <button class="pb-link" data-pb-go="PARAMETRES">changer</button></p>` : ''}</div></div>
  </div>
  <div class="pb-toolbar"><div class="sv-viewswitch" role="group" aria-label="Affichage"><button class="${view === 'suivi' ? 'on' : ''}" data-pb-view="suivi">Suivi</button><button class="${view === 'table' ? 'on' : ''}" data-pb-view="table">Tableau de saisie</button></div><input type="search" class="pb-search" data-pb-filter="${k}" value="${esc(filters[k] || '')}" placeholder="Rechercher un nom, une fonction, une appréciation…" aria-label="Rechercher">${view === 'suivi' ? `<button class="btn green" data-pi-add="${k}">+ Ajouter</button>` : `<button class="btn green" data-pb-add="${k}">+ Ajouter une ligne</button>`}${k === 'I' || k === 'S' ? '<button class="btn ghost" data-pi="bridge">Récupérer les notes terrain</button>' : ''}<button class="btn ghost" data-pb-go="OBSERVATIONS">Débriefing collectif</button></div>
  <datalist id="pb-names">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
  ${view === 'suivi' ? (shown.length ? suiviCards(d, k, shown) : `<p class="pb-emptyrow">${rows.length ? 'Aucune ligne pour cette recherche.' : 'Aucune ligne. Touchez « + Ajouter ».'}</p>`) : `<div class="pb-scroll pb-sheet-scroll"><table class="pb-table pb-entries ${k === 'P' ? 'pb-p' : ''}"><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead>
  <tbody>${shown.map(r => rowHTML(d, r, k)).join('') || `<tr><td colspan="${cols.length}" class="pb-emptyrow">${rows.length ? 'Aucune ligne pour cette recherche.' : 'Aucune ligne. Touchez « + Ajouter une ligne ».'}</td></tr>`}</tbody></table></div>`}
  <p class="pb-count">${shown.length} ligne(s)${q ? ' sur ' + rows.length : ''} · ${cat.evaluated} notée(s) · ${cat.retained} retenue(s) dans les moyennes</p></div>`;
  el.querySelectorAll('textarea').forEach(autoGrow);
}
/* hauteur des zones de texte selon leur contenu (aussi quand la page est encore masquée) */
const rowsFor = v => Math.min(8, Math.max(1, String(v || '').split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 30)), 0)));
function autoGrow(t) { if (!t.offsetParent) { t.rows = rowsFor(t.value); return; } t.style.height = 'auto'; t.style.height = Math.min(220, t.scrollHeight + 2) + 'px'; }
function refreshComputed(k, tr) {
  const d = doc(), el = $('pi-domain-' + k); if (!d || !el) return;
  if (tr) { const r = d.rows.find(x => x.id === tr.dataset.row); if (r) { const x = C.result(d, r), [st, cls] = statusLabel(x, r); const sc = tr.querySelector('[data-out="score"]'); if (sc) sc.textContent = f2(x.score); const kp = tr.querySelector('[data-out="kept"]'); if (kp) kp.textContent = x.retained ? f2(x.score) : ''; const s = tr.querySelector('[data-out="st"] .pb-st'); if (s) { s.textContent = st; s.className = 'pb-st ' + cls; } } }
  const top = el.querySelector('.pb-top .pb-scroll'); if (top) top.innerHTML = headTable(d, k);
  const cat = C.summary(d).categories.find(c => c.domain === k), box = el.querySelector('[data-out="domain"]');
  if (box) { const l = levelOf(d, cat.score); box.className = 'pb-domain-note ' + lvlClass(l); box.querySelector('b').innerHTML = fz(cat.score) + '<small>/20</small>'; box.querySelector('em').textContent = l + (cat.score !== null && !cat.complete ? ' · provisoire' : ''); }
}
function onSheetInput(e) {
  const t = e.target, k = t.closest('[data-sheet]')?.dataset.sheet;
  if (t.matches('[data-pb-filter]')) { filters[k] = t.value; clearTimeout(t._f); t._f = setTimeout(() => { renderSheet(k); const n = $('pi-domain-' + k).querySelector('.pb-search'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); return; }
  const tr = t.closest('tr[data-row]'); if (!tr || !t.dataset.c) return;
  const d = doc(), r = d.rows.find(x => x.id === tr.dataset.row); if (!r) return;
  const c = t.dataset.c;
  if (t.tagName === 'TEXTAREA') autoGrow(t);
  if (c === 'name') { r.name = t.value.toUpperCase().replace(/\s+/g, ' ').trimStart(); if (e.type === 'change') { r.name = r.name.trim(); t.value = r.name; const other = d.rows.find(x => x !== r && x.name && C.personKey(x.name) === C.personKey(r.name)); if (other) { r.junior = other.junior; const j = tr.querySelector('[data-c="junior"],[data-c="junior-sel"]'); if (j) { if (j.type === 'checkbox') j.checked = r.junior; else j.value = r.junior ? '1' : '0'; } } } }
  else if (c === 'junior' || c === 'junior-sel') { r.junior = c === 'junior' ? t.checked : t.value === '1'; if (r.name) d.rows.forEach(x => { if (C.personKey(x.name) === C.personKey(r.name)) x.junior = r.junior; }); }
  else if (c === 'exam' || c === 'ilias') { const v = t.value === '' ? null : Number(String(t.value).replace(',', '.')); if (v !== null && !(v >= 0 && v <= 20)) { t.classList.add('pb-bad'); return; } t.classList.remove('pb-bad'); r[c] = v; if (c === 'exam') { delete r.grid; if (v !== null) r.evaluator = evaluator() || r.evaluator || ''; } }
  else if (c === 'presence') { r.presence = t.value; if (t.value !== 'Présent') { r.result = ''; const res = tr.querySelector('[data-c="result"]'); if (res) res.value = ''; } }
  else if (c === 'result') { r.result = t.value === '' || t.value === 'Échec' ? t.value : Number(t.value); r.evaluator = evaluator() || r.evaluator || ''; }
  else if (c === 'role' || c === 'mode') { r[c] = t.value; if (c === 'mode' && EXCUSE.includes(t.value)) { r.exam = null; r.ilias = null; delete r.grid; } commit(); refreshComputed(k); if (e.type === 'change') { const at = tr.rowIndex; tr.outerHTML = rowHTML(d, r, k); const nt = $('pi-domain-' + k).querySelector(`tr[data-row="${CSS.escape(r.id)}"]`); nt?.querySelectorAll('textarea').forEach(autoGrow); } return; }
  else r[c] = t.value;
  commit(); refreshComputed(k, tr);
}
function onSheetClick(e) {
  const b = e.target.closest('[data-pb-add],[data-pb-del],[data-pb-grid],[data-pb-fiche]'); if (!b) return;
  const d = doc(); if (!d) return;
  const k = b.closest('[data-sheet]')?.dataset.sheet;
  if (b.dataset.pbAdd) {
    const domain = b.dataset.pbAdd, role = d.roles.find(x => x.domain === domain && C.active(d, x))?.name || d.roles.find(x => x.domain === domain)?.name || '';
    const r = { id: C.uid(), domain, name: '', role: domain === 'P' ? 'Planche' : role, junior: false, presence: 'Présent', mode: domain === 'P' ? 'Résultat' : '', exam: null, ilias: null, result: '', strong: '', weak: '' };
    d.rows.push(r); filters[domain] = ''; commit(true); renderSheet(domain);
    const tr = $('pi-domain-' + domain).querySelector(`tr[data-row="${CSS.escape(r.id)}"]`); tr?.scrollIntoView({ block: 'center' }); tr?.querySelector('[data-c="name"]')?.focus();
    return;
  }
  if (b.dataset.pbDel) {
    const r = d.rows.find(x => x.id === b.dataset.pbDel); if (!r) return;
    if ((r.name || r.exam != null || r.ilias != null || r.result !== '' || r.strong || r.weak) && !confirm('Supprimer la ligne ' + (r.name || 'sans nom') + ' · ' + r.role + ' ?')) return;
    d.rows = d.rows.filter(x => x.id !== r.id); commit(true); renderSheet(r.domain); return;
  }
  if (b.dataset.pbFiche) { if (saveTimer) commit(true); const r = d.rows.find(x => x.id === b.dataset.pbFiche); if (r) openFiche(r); return; }
  if (b.dataset.pbGrid) { const r = d.rows.find(x => x.id === b.dataset.pbGrid); if (r) openGrid(r); }
}
function openFiche(r) { const tmp = document.createElement('button'); tmp.dataset.piEdit = r.id; tmp.hidden = true; document.body.append(tmp); work = null; tmp.click(); tmp.remove(); }

/* ---------- Grille détaillée ---------- */
let gridRow = null;
function openGrid(r) {
  const d = doc(), spec = d.roles.find(z => z.domain === r.domain && z.name === r.role);
  const items = r.grid?.items ? C.clone(r.grid.items) : gridFor(d, r.domain, r.role).map(c => ({ label: c.label, w: c.w, s: null }));
  gridRow = { id: r.id, items };
  const dlg = $('pi-dialog'), box = $('pi-dialog-content');
  box.innerHTML = `<div class="eyebrow">GRILLE DÉTAILLÉE · ${esc(C.domains[r.domain]).toUpperCase()}</div><h2>${esc(r.name || 'Personnel à renseigner')}</h2><p class="muted">${esc(r.role)}${spec ? ' · modalité ' + esc(r.mode || spec.mode) : ''} · noter chaque critère de 0 à 4</p>
  <form id="pb-grid-form"><div class="pb-crits">${items.map((c, i) => `<fieldset class="pb-crit"><legend><span>${String(i + 1).padStart(2, '0')}</span> ${esc(c.label)}${c.w > 1 ? ` <small>coef. ${c.w}</small>` : ''}</legend><div class="pb-levels">${LEVELS.map(([v, l]) => `<label><input type="radio" name="g${i}" value="${v}" ${c.s === v ? 'checked' : ''}><span><b>${v}</b><small>${l}</small></span></label>`).join('')}</div></fieldset>`).join('')}</div>
  <div class="pb-grid-total"><span>Note de l’épreuve</span><b id="pb-grid-note">—</b><small id="pb-grid-of">/20</small></div>
  ${!r.strong && !r.weak ? '<label class="pi-check"><input type="checkbox" name="fill" checked> Pré-remplir les points forts (niveau 4) et perfectibles (niveau 0 à 2) avec les critères</label>' : ''}
  <p class="muted">Évaluateur : <b>${esc(evaluator() || 'non renseigné')}</b>. La note calculée remplace la note d’épreuve de cette ligne.</p>
  <div class="pi-actions"><button class="btn green">Valider la note</button>${r.grid ? '<button type="button" class="btn ghost" id="pb-grid-off">Revenir à la note directe</button>' : ''}<button type="button" class="btn ghost" data-pi-close>Annuler</button></div></form>`;
  if (dlg.showModal && !dlg.open) dlg.showModal(); else dlg.setAttribute('open', '');
  const form = $('pb-grid-form'), upd = () => { items.forEach((c, i) => { const v = form.querySelector(`[name="g${i}"]:checked`); c.s = v ? Number(v.value) : null; }); const n = gridScore(items), done = items.filter(c => c.s !== null).length; $('pb-grid-note').textContent = n === null ? done + ' / ' + items.length + ' critères notés' : f2(n); $('pb-grid-of').hidden = n === null; };
  form.addEventListener('change', upd); upd();
  form.onsubmit = ev => {
    ev.preventDefault(); upd(); const n = gridScore(items);
    if (n === null) { say('Notez tous les critères de la grille (ou annulez).', true); return; }
    const dd = doc(), row = dd.rows.find(x => x.id === gridRow.id); if (!row) return;
    row.grid = { items: C.clone(items), at: new Date().toISOString() }; row.exam = n; row.evaluator = evaluator() || row.evaluator || '';
    if (form.elements.fill?.checked) { row.strong = items.filter(c => c.s === 4).map(c => c.label).join('\n'); row.weak = items.filter(c => c.s <= 2).map(c => c.label).join('\n'); }
    commit(true); closeDlg(); renderSheet(row.domain);
  };
  const off = $('pb-grid-off'); if (off) off.onclick = () => { const dd = doc(), row = dd.rows.find(x => x.id === gridRow.id); if (!row) return; delete row.grid; commit(true); closeDlg(); renderSheet(row.domain); };
}
function closeDlg() { const d = $('pi-dialog'); if (d.close) d.close(); else d.removeAttribute('open'); }

/* ======================================================================
   OBSERVATIONS
   ====================================================================== */
function renderObs() {
  const el = $('p-OBSERVATIONS'); if (!el) return;
  if (busy(el)) { later.add('obs'); return; }
  const d = doc(); if (!d) { el.innerHTML = noDossier('Observations'); return; }
  const s = C.summary(d);
  el.innerHTML = `<div class="pb-live" data-sheet="obs">${title('Observations', d)}<p class="pb-hint">Débriefing collectif par fonction, rédigé et validé par l’évaluateur. Les appréciations individuelles restent dans chaque feuille.</p>
  ${s.categories.map(c => `<section class="pb-obs-dom"><h3><span>${esc(c.name)}</span><b>Moyenne PISTER : ${fz(c.score)} /20</b></h3>
    <div class="pb-obs-head"><span>Points forts</span><span>Points perfectibles / suites</span></div>
    ${d.roles.filter(r => r.domain === c.domain).map(r => { const o = d.observations[c.domain + '|' + r.name] || {}, f = c.functions.find(x => x.name === r.name), rows = d.rows.filter(x => x.domain === c.domain && x.role === r.name), sp = C.points(rows, 'strong'), wp = C.points(rows, 'weak');
      return `<div class="pb-obs-fn ${C.active(d, r) ? '' : 'pb-off'}"><h4><span>${esc(r.name)}${C.active(d, r) ? '' : ' <small>[' + esc(d.type) + '] — non retenue</small>'}</span><em>Moyenne : ${f ? fz(f.score) : '—'} /20</em></h4>
      <div class="pb-obs-pair"><div><textarea data-obs="${esc(c.domain + '|' + r.name)}" data-side="strong" rows="3">${esc(o.strong || '')}</textarea>${sp.length ? `<p class="pb-seen">Relevé dans les fiches : ${sp.map(p => `<button class="pb-chip" data-ins="strong" data-txt="${esc(p.label)}">${esc(p.label)} (${p.count})</button>`).join('')}</p>` : ''}</div>
      <div><textarea data-obs="${esc(c.domain + '|' + r.name)}" data-side="weak" rows="3">${esc(o.weak || '')}</textarea>${wp.length ? `<p class="pb-seen">Relevé dans les fiches : ${wp.map(p => `<button class="pb-chip" data-ins="weak" data-txt="${esc(p.label)}">${esc(p.label)} (${p.count})</button>`).join('')}</p>` : ''}</div></div></div>`; }).join('')}
    ${c.domain === 'T' ? `<div class="pb-pvo"><span>Documentation PVO (+${String(d.pvoAmount).replace('.', ',')} pt si la documentation est à jour) →</span><select data-pvo>${opt(1, 'BONUS +' + d.pvoAmount, d.pvo)}${opt(0, 'Neutre', d.pvo)}${opt(-1, 'MALUS −' + d.pvoAmount, d.pvo)}</select></div>` : ''}
  </section>`).join('')}</div>`;
  el.querySelectorAll('textarea').forEach(autoGrow);
}
function onObsInput(e) {
  const t = e.target, d = doc(); if (!d) return;
  if (t.dataset.obs) { const o = d.observations[t.dataset.obs] = d.observations[t.dataset.obs] || { strong: '', weak: '' }; o[t.dataset.side] = t.value; autoGrow(t); commit(); }
  else if (t.hasAttribute('data-pvo')) { d.pvo = Number(t.value); commit(true); }
}
function onObsClick(e) {
  const b = e.target.closest('[data-ins]'); if (!b) return;
  const ta = b.closest('.pb-obs-pair > div').querySelector('textarea'); const lines = ta.value.split('\n').map(x => x.trim()).filter(Boolean);
  if (!lines.some(l => C.norm(l) === C.norm(b.dataset.txt))) { ta.value = [...lines, b.dataset.txt].join('\n'); ta.dispatchEvent(new Event('input', { bubbles: true })); }
}

/* ======================================================================
   SYNTHÈSE GLOBALE
   ====================================================================== */
function barChart(d, s) {
  const W = 560, rowH = 30, top = 10, left = 128, right = 64, w = W - left - right, cats = s.categories, H = top + cats.length * rowH + 30, x = v => left + v / 20 * w;
  const [ex, pf, vg] = d.thresholds;
  const zones = [[0, vg, '#fde2e2'], [vg, pf, '#fdebd3'], [pf, ex, '#fef6c7'], [ex, 20, '#dcf3e3']];
  return `<svg viewBox="0 0 ${W} ${H}" class="pb-chart" role="img" aria-label="Résultats par domaine">
  ${zones.map(([a, b, c]) => `<rect x="${x(a)}" y="${top}" width="${x(b) - x(a)}" height="${cats.length * rowH}" fill="${c}"/>`).join('')}
  ${[0, 5, 10, 15, 20].map(v => `<line x1="${x(v)}" x2="${x(v)}" y1="${top}" y2="${top + cats.length * rowH}" stroke="#cbd5e1" stroke-width=".6"/><text x="${x(v)}" y="${top + cats.length * rowH + 14}" text-anchor="middle" class="pb-ax">${v}</text>`).join('')}
  ${cats.map((c, i) => { const y = top + i * rowH; return `<text x="${left - 8}" y="${y + 19}" text-anchor="end" class="pb-lab">${esc(c.name)}</text>${c.score !== null ? `<rect x="${left}" y="${y + 8}" width="${x(c.score) - left}" height="14" rx="3" fill="#14213d"/><text x="${x(c.score) + 5}" y="${y + 19}" class="pb-val">${fz(c.score)}</text>` : `<text x="${left + 4}" y="${y + 19}" class="pb-ax">${c.active ? 'non noté' : 'hors périmètre'}</text>`}<text x="${W - 6}" y="${y + 19}" text-anchor="end" class="pb-ax">coef. ${c.coefficient}</text>`; }).join('')}
  </svg>`;
}
function radar(d, s) {
  const fns = s.functions.filter(f => f.score !== null); if (fns.length < 3) return '';
  const N = fns.length, R = 120, cx = 290, cy = 165, pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / N; return [cx + Math.cos(a) * R * v / 20, cy + Math.sin(a) * R * v / 20]; };
  const ring = v => fns.map((_, i) => pt(i, v).join(',')).join(' ');
  return `<svg viewBox="0 0 580 335" class="pb-radar" role="img" aria-label="Notes par fonction">
  ${[d.thresholds[2], d.thresholds[1], d.thresholds[0], 20].map((v, j) => `<polygon points="${ring(v)}" fill="none" stroke="${['#dc2626', '#d97706', '#16a34a', '#94a3b8'][j]}" stroke-width=".8" stroke-dasharray="${j < 3 ? '3 3' : ''}"/>`).join('')}
  <polygon points="${fns.map((f, i) => pt(i, f.score).join(',')).join(' ')}" fill="rgba(22,163,74,.55)" stroke="#14532d" stroke-width="1.2"/>
  ${fns.map((f, i) => { const [x, y] = pt(i, 23.5), anchor = Math.abs(x - cx) < 10 ? 'middle' : x > cx ? 'start' : 'end'; return `<text x="${x}" y="${y}" text-anchor="${anchor}" class="pb-rl">${esc(SHORT[f.domain] + ' · ' + f.name)}</text>`; }).join('')}
  </svg>`;
}
function renderSynth() {
  const el = $('pi-summary'); if (!el) return;
  if (busy(el)) { later.add('synth'); return; }
  const d = doc(); if (!d) { el.innerHTML = noDossier('Synthèse globale'); return; }
  const s = C.summary(d), lvl = levelOf(d, s.score), pf = d.thresholds[1], vg = d.thresholds[2];
  const state = !d.cs || !d.date ? 'À compléter · Vérifier la mission et les coefficients' : s.evaluated === 0 ? 'En attente de résultats' : s.complete && !d.rows.some(r => ['Nom manquant', 'Fonction à vérifier'].includes(C.result(d, r).status)) ? 'Bilan complet' : 'Provisoire · Vérifier les passages et le bilan détaillé';
  const low = s.items.filter(r => r.retained && r.score < pf).sort((a, b) => a.score - b.score);
  el.innerHTML = `<div class="pb-live" data-sheet="synth">${title('Synthèse globale', d)}
  <table class="pb-info"><tr><th>Centre de secours</th><th>Type d’évaluation</th><th>Date</th><th>Unité / groupement</th></tr><tr><td>${esc(d.cs)}</td><td>${esc(d.type)}</td><td>${esc(d.date ? d.date.split('-').reverse().join('/') : '')}</td><td>${esc(d.unit)}</td></tr>
  <tr><th>Effectif du CS</th><th>Effectif présent</th><th>Taux de présence</th><th>Responsable EPO</th></tr><tr><td>${d.headcount ?? ''}</td><td>${d.present ?? ''}</td><td>${d.headcount > 0 && d.present != null ? Math.round(d.present / d.headcount * 100) + ' %' : ''}</td><td>${esc(d.responsible)}</td></tr></table>
  <div class="pb-global ${lvlClass(lvl)}"><div><span>Note globale /20</span><b>${fz(s.score)}</b></div><div><span>Niveau</span><b>${esc(lvl)}</b></div></div>
  <p class="pb-state">${esc(state)} · Moyenne des notes individuelles retenues : <b>${fz(s.individual)}</b> /20 · ${s.juniors} ligne(s) « moins d’un an » hors moyenne</p>
  <section class="card"><h3>Résultats par domaine</h3>${barChart(d, s)}<p class="pb-legend"><i class="cr"></i>Critique &lt; ${String(vg).replace('.', ',')} <i class="vg"></i>Vigilance <i class="pf"></i>Performance ≥ ${String(pf).replace('.', ',')} <i class="ex"></i>Excellence ≥ ${String(d.thresholds[0]).replace('.', ',')}</p></section>
  <section class="card pb-day"><div><h3>Points forts de la journée</h3><textarea data-day="strong" rows="4">${esc(d.strong || '')}</textarea></div><div><h3>Priorités et suites à donner</h3><textarea data-day="priorities" rows="4">${esc(d.priorities || '')}</textarea></div></section>
  <section class="card"><h3><span>Personnels identifiés</span><small>Note &lt; ${String(pf).replace('.', ',')} /20 : ${low.length} personnel${low.length > 1 ? 's' : ''}</small></h3>
  ${low.length ? `<div class="pb-scroll"><table class="pb-table"><thead><tr><th>Nom</th><th>Fonction</th><th>Épreuve</th><th>Note /20</th><th>Appréciations</th></tr></thead><tbody>${low.map(r => `<tr><td><button class="pi-textbtn" data-pi-person="${esc(r.name)}">${esc(r.name)}</button></td><td>${esc(r.role)}</td><td>${esc(C.domains[r.domain])}</td><td class="pb-n ${r.score < vg ? 'pb-red' : 'pb-amber'}">${f2(r.score)}</td><td class="pb-pre"><b>${r.score < vg ? '&lt; ' + vg + ' : à revoir niveau groupement' : '&lt; ' + pf + ' : à revoir niveau compagnie'}</b>${r.strong ? '\n+ ' + esc(EP().list(r.strong, 3).join(' · ')) : ''}${r.weak ? '\n– ' + esc(EP().list(r.weak, 3).join(' · ')) : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Aucun personnel retenu sous le seuil Performance.</p>'}</section>
  ${radar(d, s) ? `<section class="card"><h3>Notes par fonction</h3>${radar(d, s)}<p class="pb-legend"><i class="cr"></i>Vigilance ${vg} <i class="vg"></i>Performance ${pf} <i class="ex"></i>Excellence ${d.thresholds[0]}</p></section>` : ''}
  <div class="pi-actions noprint"><button class="btn ghost" data-pi="print">Bilan PDF / impression</button><button class="btn ghost" data-pi="excel">Exporter Excel</button><button class="btn ghost" data-pi="template">Remplir le classeur PISTER</button><button class="btn ghost" data-pb-go="BILAN">Bilan détaillé</button></div></div>`;
  el.querySelectorAll('textarea').forEach(autoGrow);
}
function onSynthInput(e) { const t = e.target, d = doc(); if (!d || !t.dataset.day) return; d[t.dataset.day] = t.value; autoGrow(t); commit(); }

/* ======================================================================
   BILAN DÉTAILLÉ
   ====================================================================== */
function renderBilan() {
  const el = $('p-BILAN'); if (!el) return;
  const d = doc(); if (!d) { el.innerHTML = noDossier('Bilan détaillé'); return; }
  const s = C.summary(d), items = s.items;
  const lines = d.roles.map(r => {
    const rows = items.filter(x => x.domain === r.domain && x.role === r.name), act = C.active(d, r), ev = rows.filter(x => x.score !== null && !x.junior && x.status === 'Évalué');
    const kept = rows.filter(x => x.retained), f = s.functions.find(x => x.domain === r.domain && x.name === r.name);
    const state = !act ? 'Hors périmètre' : !rows.length ? 'À renseigner' : rows.some(x => !['Évalué', 'Excusé'].includes(x.status) && !(x.junior && x.score !== null)) ? 'À compléter' : !kept.length ? 'Sans note retenue' : 'Complet';
    const score = act && f ? f.score : null, l = score === null ? '' : levelOf(d, score);
    return `<tr class="${act ? '' : 'pb-off'}"><td>${esc(C.domains[r.domain])}</td><td>${esc(r.name)}</td><td><span class="pb-st ${state === 'Complet' ? 'ok' : state === 'Hors périmètre' ? 'muted' : 'warn'}">${state}</span></td><td>${act ? rows.length : ''}</td><td>${act ? ev.length + rows.filter(x => x.junior && x.score !== null).length : ''}</td><td>${act ? kept.length : ''}</td><td class="pb-n">${f2(score)}</td><td>${l ? `<span class="pb-lvl ${lvlClass(l)}">${l}</span>` : ''}</td></tr>`;
  });
  el.innerHTML = `${title('Bilan détaillé', d)}<div class="card"><div class="pb-scroll"><table class="pb-table pb-bilan"><thead><tr><th>Domaine</th><th>Fonction</th><th>État de la saisie</th><th>Inscrits</th><th>Évalués</th><th>Retenus</th><th>Note /20</th><th>Niveau</th></tr></thead><tbody>${lines.join('')}</tbody>
  <tfoot>${s.categories.map(c => `<tr><th colspan="6">${esc(c.name)} <small>coef. ${c.coefficient}</small></th><td class="pb-n">${f2(c.score)}</td><td>${c.score !== null ? `<span class="pb-lvl ${lvlClass(levelOf(d, c.score))}">${levelOf(d, c.score)}</span>` : ''}</td></tr>`).join('')}<tr class="pb-total"><th colspan="6">Note globale PISTER</th><td class="pb-n">${f2(s.score)}</td><td>${s.score !== null ? `<span class="pb-lvl ${lvlClass(levelOf(d, s.score))}">${levelOf(d, s.score)}</span>` : ''}</td></tr></tfoot></table></div>
  <p class="pb-note">Inscrits = lignes nominatives. Retenus = notes entrant dans la moyenne. Une personne peut apparaître dans plusieurs fonctions.</p>
  <p class="pb-note">Niveaux sur la note affichée : excellence ≥ ${d.thresholds[0]}, performance ≥ ${d.thresholds[1]}, vigilance ≥ ${d.thresholds[2]}, critique &lt; ${d.thresholds[2]}.</p></div>`;
}

/* ======================================================================
   MONTAGE
   ====================================================================== */
function render() {
  const d = P()?.current();
  if (work && (!d || work.id !== d.id)) { if (saveTimer) commit(true); work = null; }
  if (d && !saveTimer) work = C.clone(d);
  renderCover(); renderParams(); for (const k of Object.keys(C.domains)) renderSheet(k); renderObs(); renderSynth(); renderBilan();
}
function mount() {
  // SSUAP : la feuille S s'ouvre en premier, la grille terrain reste à côté
  const ss = $('pi-ss-tab'); if (ss) { ss.textContent = 'Feuille SSUAP'; ss.parentElement.prepend(ss); }
  window.addEventListener('epo:page', () => setTimeout(() => document.querySelectorAll('.page.on .pb-live textarea').forEach(autoGrow), 30));
  let ssDone = false;
  window.addEventListener('epo:page', () => { if (!ssDone && $('p-SSUAP')?.classList.contains('on') && ss) { ssDone = true; if (localStorage.getItem('epo_ss_view') !== 'terrain') ss.click(); } });
  ['ss-tab-eval', 'ss-tab-track'].forEach(id => $(id)?.addEventListener('click', () => { try { localStorage.setItem('epo_ss_view', 'terrain'); } catch {} }));
  ss?.addEventListener('click', () => { try { localStorage.setItem('epo_ss_view', 'feuille'); } catch {} });
  document.addEventListener('input', e => { const s = e.target.closest?.('[data-sheet]'); if (!s) return; const k = s.dataset.sheet; if (k === 'params') onParamsInput(e); else if (k === 'obs') onObsInput(e); else if (k === 'synth') onSynthInput(e); else onSheetInput(e); });
  document.addEventListener('change', e => { const s = e.target.closest?.('[data-sheet]'); if (!s) return; const k = s.dataset.sheet; if (k === 'params') onParamsInput(e); else if (k === 'obs') onObsInput(e); else if (C.domains[k]) onSheetInput(e); });
  document.addEventListener('click', e => {
    const sw = e.target.closest('[data-pb-view]'); if (sw) { if (saveTimer) commit(true); try { localStorage.setItem(VIEW_KEY, sw.dataset.pbView); } catch {} for (const k of Object.keys(C.domains)) renderSheet(k); return; }
    const go = e.target.closest('[data-pb-go]'); if (go) { if (saveTimer) commit(true); showTab(go.dataset.pbGo); return; }
    const s = e.target.closest?.('[data-sheet]'); if (!s) return; const k = s.dataset.sheet;
    if (k === 'params') onParamsClick(e); else if (k === 'obs') onObsClick(e); else if (C.domains[k]) onSheetClick(e);
  });
  // la fiche complète (fenêtre) enregistre via pister.js : la copie de travail est relue après
  document.addEventListener('submit', () => { work = null; }, true);
}
window.PisterBook = { render, gridScore, gridFor, DEFAULT_GRIDS, prefs, flush: () => { if (saveTimer) commit(true); } };
mount(); render();
})();
