/* ==========================================================================
   Planche (planche à rétablissement)
   Évaluation : tous les manœuvrants inscrits pour la date et le CS de l'accueil,
   une note par personne : ÉCHEC, 10, 15 ou 20 (un appui suffit).
   Suivi : même fonctionnement que les autres onglets ; affiche les « < 1 an »,
   sans ancienneté.
   Données : Firestore « evaluations_planche », une fiche par personne et par session.
   ========================================================================== */
(function () {
  "use strict";
  const COLL = "evaluations_planche";
  const NOTES = ["ECHEC", 10, 15, 20];
  const LBL = v => v === "ECHEC" ? "Échec" : String(v);
  const $ = id => document.getElementById(id);
  const E = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const up = s => String(s || "").trim().replace(/\s+/g, " ").toLocaleUpperCase("fr-FR");
  const say = (m, t, d) => { if (typeof toast === "function") toast(m, t || "info", d || 4000); };
  const RP = () => window.EPOReport;
  const M = () => (typeof meta !== "undefined" ? meta : { date: "", cs: "" });
  const fmtD = d => String(d || "").split("-").reverse().join("/");
  const slug = s => up(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "");
  const idOf = (date, cs, name) => `${date}_${up(cs)}_${slug(name)}`;
  const scoreOf = r => r.note === "ECHEC" ? 0 : Number(r.note);
  const ld = (k, d) => { try { const v = JSON.parse(localStorage.getItem("epo_planche_" + k)); return v == null ? d : v; } catch (e) { return d; } };
  const sv = (k, v) => { try { localStorage.setItem("epo_planche_" + k, JSON.stringify(v)); } catch (e) {} };
  let list = ld("cache", []), unsub = null, view = "eval", busy = {};

  /* ---------- Données ---------- */
  function connect() {
    if (unsub || typeof db === "undefined" || !db) return;
    try {
      unsub = db.collection(COLL).onSnapshot(snap => {
        const out = []; snap.forEach(d => { const r = d.data(); if (r && r.type === "PLANCHE") out.push({ ...r, id: d.id, pending: d.metadata && d.metadata.hasPendingWrites }); });
        list = out; sv("cache", list.map(r => ({ ...r, pending: false }))); render();
      }, err => { unsub = null; if (err && err.code === "permission-denied") say("Planche : accès refusé par Firebase (règles à mettre à jour).", "error", 8000); });
    } catch (e) { console.warn(e); }
  }
  async function setNote(name, note) {
    const m = M(); if (!m.date || !m.cs) { say("Choisissez la date et le CS dans l'accueil.", "warning"); return; }
    if (typeof db === "undefined" || !db) { say("Connexion au Cloud indisponible.", "warning"); return; }
    const id = idOf(m.date, m.cs, name), old = list.find(r => r.id === id), u = window.EPO_USER || {};
    const fv = firebase.firestore.FieldValue, ref = db.collection(COLL).doc(id), now = new Date().toISOString();
    if (old && old.note === note) {
      if (!confirm(`Retirer la note de ${name} (${LBL(note)}) ?`)) return;
      busy[id] = true; render();
      try { await ref.delete(); say("Note retirée.", "info", 2500); } catch (err) { say("Suppression impossible (" + (err.code || err.message) + ").", "error"); }
      delete busy[id]; render(); return;
    }
    const jr = !!(window.EPORoster && EPORoster.isJunior(name));
    const rec = { schemaVersion: 1, type: "PLANCHE", date: m.date, cs: up(m.cs), name: up(name), junior: jr, note, score: note === "ECHEC" ? 0 : note,
      evaluator: up(u.name || m.evaluator || ""), updatedAt: now };
    if (!old) rec.createdAt = now;
    const h = RP() ? RP().entry(old ? "Modification" : "Création", old ? `Note ${LBL(old.note)} → ${LBL(note)}` : `Note ${LBL(note)}`) : null;
    if (h) rec.history = fv.arrayUnion(h);
    // affichage immédiat, même hors ligne (la base locale se synchronise ensuite)
    list = list.filter(r => r.id !== id).concat([{ ...(old || {}), ...rec, history: (old && old.history || []).concat(h ? [h] : []), id, pending: true }]); render();
    try { await ref.set(rec, { merge: true }); }
    catch (err) { say(err.code === "permission-denied" ? "Note refusée par Firebase : les règles doivent autoriser la Planche." : "Enregistrement impossible (" + (err.code || err.message) + ").", "error", 8000); }
  }

  /* ---------- Gabarit ---------- */
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path stroke-width="1.6" d="M22 3.5v18M22 19.5l-4.6-5.5"/><rect x="10.5" y="12.2" width="11.5" height="2" rx=".6" fill="currentColor" stroke="none"/><circle cx="16" cy="4.2" r="2.2" fill="currentColor" stroke="none"/><path stroke-width="2.2" d="M13.8 8.2 15 12.2"/><path stroke-width="3.2" d="M13.6 8.2 9.6 13.6"/><path stroke-width="2.4" d="M9.6 13.6 8.4 17.4 7.6 21M9.6 13.6l-2.2 3.4-1.6 3.6"/></svg>';
  function mount() {
    const host = $("planche-sec"); if (!host) return;
    host.innerHTML = `<div class="subtabs pl-views"><button type="button" class="subtab on" data-pl-view="eval">Évaluation</button><button type="button" class="subtab" data-pl-view="track">Suivi</button></div>
      <div id="pl-eval"><div class="card"><div class="card-h"><span>Évaluation Planche</span><span class="pill" id="pl-progress"></span></div>
        <p class="il-session" id="pl-session"></p>
        <p class="muted pl-help">Une note par manœuvrant : touchez <b>Échec</b>, <b>10</b>, <b>15</b> ou <b>20</b>. La note est enregistrée tout de suite. Touchez à nouveau la note choisie pour la retirer.</p>
        <div class="pl-list" id="pl-list"></div></div></div>
      <div id="pl-track" hidden><div class="card"><div class="card-h"><span>Évaluations enregistrées</span></div>
        <div id="pl-day"></div>
        <div class="tools"><select id="pl-sort" aria-label="Classer ou filtrer"><option value="nameAsc">Nom A → Z</option><option value="scoreDesc">Note 20 → Échec</option><option value="scoreAsc">Note Échec → 20</option><option value="chronoDesc">Plus récent → plus ancien</option><option value="onlyJunior">Moins d'un an</option><option value="onlyEchec">Échecs</option></select>
          <input type="search" id="pl-q" placeholder="Rechercher nom, CS, évaluateur…" aria-label="Rechercher">
          <select id="pl-pister" class="pr-filter" aria-label="Filtrer selon le report au PISTER"><option value="">PISTER : tout afficher</option><option value="todo">Reste à reporter</option><option value="stale">Modifiées après report</option><option value="done">Déjà reportées</option></select></div>
        <div class="pr-counter" id="pl-prc"></div>
        <div class="sv-list" id="pl-results"></div>
        <details class="collective-details"><summary>Statistiques et bilan collectif</summary><div class="sth" style="margin-top:10px">Indicateurs globaux</div><div class="stats" id="pl-st-glob"></div><div class="sth">Répartition des notes</div><div class="stats" id="pl-st-rep"></div></details>
      </div></div>`;
    host.addEventListener("click", e => {
      const v = e.target.closest("[data-pl-view]"); if (v) return setView(v.dataset.plView);
      const n = e.target.closest("[data-pl-note]"); if (n) { const raw = n.dataset.plNote; return setNote(n.dataset.name, raw === "ECHEC" ? raw : Number(raw)); }
      if (e.target.closest("[data-pl-roster]")) { if (typeof showTab === "function") showTab("ACCUEIL"); if (typeof showHome === "function") showHome("roster"); return; }
      const d = e.target.closest("[data-pl-del]");
      if (d) { const r = list.find(x => x.id === d.dataset.plDel); if (r && confirm(`Supprimer la note Planche de ${r.name} du ${fmtD(r.date)} ?`)) db.collection(COLL).doc(r.id).delete().then(() => say("Évaluation supprimée.", "success")).catch(err => say("Suppression impossible (" + (err.code || err.message) + ").", "error")); }
    });
    let tm;
    host.addEventListener("input", e => { if (e.target.id === "pl-q") { clearTimeout(tm); tm = setTimeout(renderTrack, 180); } if (e.target.id === "pl-sort" || e.target.id === "pl-pister") renderTrack(); });
    render();
  }
  function setView(v) {
    if (v === "eval" && RP() && RP().isPister()) v = "track";
    view = v;
    document.querySelectorAll("[data-pl-view]").forEach(b => b.classList.toggle("on", b.dataset.plView === v));
    $("pl-eval").hidden = v !== "eval"; $("pl-track").hidden = v !== "track"; render();
  }

  /* ---------- Évaluation : liste du jour ---------- */
  function renderEval() {
    const box = $("pl-list"); if (!box) return;
    const m = M(), names = window.EPORoster ? EPORoster.names : [];
    $("pl-session").innerHTML = `Session de l'accueil : <b>${E(fmtD(m.date) || "date à choisir")}</b> · <b>${E(m.cs || "CS à choisir dans l'accueil")}</b>`;
    if (!m.date || !m.cs || !names.length) {
      $("pl-progress").textContent = "";
      box.innerHTML = `<div class="ss-empty"><b>${!m.date || !m.cs ? "Choisissez la date et le CS dans l'accueil" : "Aucun manœuvrant inscrit pour cette session"}</b><p>La Planche reprend la liste des manœuvrants de l'accueil (onglet Manœuvrants).</p><button type="button" class="btn sm" data-pl-roster>Inscrire les manœuvrants</button></div>`;
      return;
    }
    const done = names.filter(n => list.some(r => r.id === idOf(m.date, m.cs, n))).length;
    $("pl-progress").textContent = `${done} / ${names.length} noté${done > 1 ? "s" : ""}`;
    box.innerHTML = names.map(n => {
      const id = idOf(m.date, m.cs, n), r = list.find(x => x.id === id), jr = (window.EPORoster && EPORoster.isJunior(n)) || (r && r.junior);
      return `<div class="pl-row${r ? " done" : ""}"><div class="pl-who"><b>${E(n)}</b>${jr ? '<span class="jr-tag">&lt; 1 an</span>' : ""}${r && r.pending ? '<small class="pl-wait">envoi…</small>' : ""}</div>
        <div class="pl-notes" role="group" aria-label="Note de ${E(n)}">${NOTES.map(v => `<button type="button" class="pl-note n-${v}${r && r.note === v ? " on" : ""}" data-pl-note="${v}" data-name="${E(n)}" aria-pressed="${!!(r && r.note === v)}"${busy[id] ? " disabled" : ""}>${LBL(v)}</button>`).join("")}</div></div>`;
    }).join("");
  }

  /* ---------- Suivi ---------- */
  function renderTrack() {
    const D = window.EPODay, out = $("pl-results"); if (!out) return;
    $("pl-day").innerHTML = D ? D.bar() : "";
    let rows = D ? D.filter(list) : list.slice();
    stats(rows);
    const term = up($("pl-q").value), mode = $("pl-sort").value;
    if (term) rows = rows.filter(r => [r.name, r.cs, r.evaluator, fmtD(r.date)].some(v => up(v).includes(term)));
    const nk = n => (typeof nameKey === "function" ? nameKey(n) : String(n || "")), cn = (a, b) => nk(a.name).localeCompare(nk(b.name), "fr", { sensitivity: "base" });
    const f = { nameAsc: () => rows.sort(cn), scoreDesc: () => rows.sort((a, b) => scoreOf(b) - scoreOf(a) || cn(a, b)), scoreAsc: () => rows.sort((a, b) => scoreOf(a) - scoreOf(b) || cn(a, b)),
      chronoDesc: () => rows.sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.updatedAt).localeCompare(String(a.updatedAt))),
      onlyJunior: () => { rows = rows.filter(r => r.junior).sort(cn); }, onlyEchec: () => { rows = rows.filter(r => r.note === "ECHEC").sort(cn); } };
    (f[mode] || f.nameAsc)();
    const R = RP();
    if (R) { $("pl-prc").innerHTML = R.countHTML(rows.map(r => ({ mark: (r.pister || {}).P, edited: R.ms(r.updatedAt) }))); rows = rows.filter(r => R.pass("pl-pister", (r.pister || {}).P, R.ms(r.updatedAt))); }
    if (!rows.length) { out.innerHTML = `<div class="ss-empty"><b>Aucune évaluation Planche à afficher</b><p>Changez la date ou le CS, ou choisissez « Toutes les dates » / « Tous les CS ».</p></div>`; return; }
    const P = window.EPOPage, lim = P ? P.limit("pl", [D ? D.date() : "", D ? D.all : "", D ? D.cs() : "", mode, term].join("|")) : rows.length;
    if (P) P.on.pl = renderTrack;
    const showCs = D ? D.showCs() : true;
    out.innerHTML = rows.slice(0, lim).map(r => {
      const sc = scoreOf(r), cls = r.note === "ECHEC" ? "low" : sc >= 15 ? "good" : "middle";
      return `<article class="sv-card pl-card ${cls}"><div class="sv-main"><div class="sv-name">${E(r.name)}${showCs && r.cs ? `<small class="sv-cs">${E(D ? D.csKey(r.cs) : r.cs)}</small>` : ""}</div><div class="sv-score">${r.note === "ECHEC" ? "<b>Échec</b>" : `<b>${E(r.note)}</b><small>/20</small>`}</div></div>
        ${r.junior || r.pending ? `<div class="sv-flags">${r.junior ? '<span class="jr">&lt; 1 an</span>' : ""}${r.pending ? '<span class="wait">En attente d’envoi</span>' : ""}</div>` : ""}
        ${R ? R.chip(COLL, r.id, "P", (r.pister || {}).P, R.ms(r.updatedAt), r.pending) : ""}
        <details class="sv-more"><summary>Détails</summary><div class="sv-body">
          <div class="sv-facts"><div><span>Date</span><b>${E(fmtD(r.date))}</b></div><div><span>CS</span><b>${E(r.cs)}</b></div><div><span>Évaluateur</span><b>${E(r.evaluator || "Non renseigné")}</b></div><div><span>Note</span><b>${E(LBL(r.note))}${r.note === "ECHEC" ? "" : " / 20"}</b></div></div>
          ${R ? R.historyHTML(r, { at: r.createdAt, by: r.evaluator }) : ""}
          <div class="sv-actions"><button type="button" class="btn ghost sm" data-person-history="${E(r.name)}">Toutes les notes de cet évalué</button><button type="button" class="btn danger sm" data-pl-del="${E(r.id)}">Supprimer</button></div>
        </div></details></article>`;
    }).join("") + (P && rows.length > lim ? P.button("pl", rows.length - lim) : "");
  }
  function stats(rows) {
    const box = (id, items) => { const el = $(id); if (el) el.innerHTML = items.map(([a, v, c]) => `<div class="stat"><span>${a}</span><b${c ? ` style="color:${c}"` : ""}>${v}</b></div>`).join(""); };
    const sc = rows.map(scoreOf), avg = sc.length ? sc.reduce((a, b) => a + b, 0) / sc.length : null, n = v => rows.filter(r => r.note === v).length;
    const pc = x => rows.length ? Math.round(x / rows.length * 100) + "%" : "0%";
    box("pl-st-glob", [["Évalués", rows.length], ["Moyenne (échec = 0)", avg == null ? "– / 20" : avg.toFixed(1).replace(".", ",") + " / 20"], ["Réussite", pc(rows.length - n("ECHEC")), "var(--ok)"], ["Moins d'un an", rows.filter(r => r.junior).length]]);
    box("pl-st-rep", [["Échec", `${n("ECHEC")} · ${pc(n("ECHEC"))}`, "var(--bad)"], ["10", `${n(10)} · ${pc(n(10))}`, "var(--warn)"], ["15", `${n(15)} · ${pc(n(15))}`], ["20", `${n(20)} · ${pc(n(20))}`, "var(--ok)"]]);
  }
  function render() { if (!$("pl-list")) return; if (view === "eval") renderEval(); else renderTrack(); }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
  window.addEventListener("epo:dbready", connect);
  ["epo:session", "epo:roster", "epo:report-refresh"].forEach(ev => window.addEventListener(ev, render));
  window.addEventListener("epo:page", () => { if ($("p-PLANCHE") && $("p-PLANCHE").classList.contains("on")) { if (RP() && RP().isPister()) setView("track"); else render(); } });
  setTimeout(connect, 0);
  window.EPO_PLANCHE = { all: () => list.slice(), setView, setNote, collection: COLL, ICON, scoreOf, label: LBL };
})();
