/* ==========================================================================
   Incendie · CT1, CGI, OGC — évaluation libre d'un manœuvrant
   Évaluation : manœuvrant (grade & nom, ancienneté), note /20 libre,
   points forts, points faibles, remarques.
   Suivi : même fonctionnement que MDR (date, CS, tri, recherche, statistiques).
   Données : collection Firestore « evaluations_incendie » + file locale hors ligne.
   ========================================================================== */
(function () {
  "use strict";
  const TYPES = ["CT1", "CGI", "OGC", "TRANS", "ENCADREMENT", "REMISE"];
  const LABEL = { CT1: "CT1", CGI: "CGI", OGC: "OGC", TRANS: "Transmissions", ENCADREMENT: "Encadrement", REMISE: "Remise" };
  const OWN = { TRANS: "trans-sec", ENCADREMENT: "encad-sec", REMISE: "remise-sec" };   // onglets à part entière (hors Incendie)
  const HOST = t => document.getElementById(OWN[t] || "inc-sec-" + t);
  const COLL = "evaluations_incendie";
  const preview = new URLSearchParams(location.search).has("preview");
  const prefix = preview ? "epo_preview_inclibre_" : "epo_inclibre_";
  const $ = id => document.getElementById(id);
  const E = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(prefix + k)); return v == null ? d : v; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(prefix + k, JSON.stringify(v)); } catch (e) {} };
  const say = (m, t) => { if (typeof toast === "function") toast(m, t || "info", 5000); };
  const today = () => { const n = new Date(); return new Date(n - n.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const M = () => (typeof meta !== "undefined" ? meta : { date: today(), cs: "", evaluator: "" });
  const uid = () => "il" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const fmtD = d => String(d || "").split("-").reverse().join("/");
  const RP = () => window.EPOReport;
  const upper = s => String(s || "").trim().toUpperCase();

  let server = load("cache", []);           // copie locale du serveur
  let queue = load("queue", {});            // envois en attente : id -> {record} | {deleted:true}
  let unsub = null, sending = false;
  const view = Object.fromEntries(TYPES.map(t => [t, "eval"]));
  const editing = {};                       // type -> id de l'évaluation corrigée

  /* ---------- Données ---------- */
  function all() {
    const map = new Map(server.map(r => [r.id, r]));
    for (const [id, q] of Object.entries(queue)) { if (q.deleted) map.delete(id); else map.set(id, { ...q.record, pending: true }); }
    return [...map.values()];
  }
  const rowsOf = type => all().filter(r => r.type === type);
  function connect() {
    if (preview || unsub || typeof db === "undefined" || !db) return;
    try {
      unsub = db.collection(COLL).onSnapshot(snap => {
        const list = []; snap.forEach(d => { const r = d.data(); if (r && TYPES.includes(r.type)) list.push({ ...r, id: d.id }); });
        server = list; save("cache", server); refresh(); flush();
      }, err => { console.warn("Suivi " + COLL, err); unsub = null; });
    } catch (e) { console.warn(e); }
  }
  async function flush() {
    if (preview || sending || typeof db === "undefined" || !db || !navigator.onLine) return;
    sending = true;
    try {
      for (const [id, q] of Object.entries(queue)) {
        const ref = db.collection(COLL).doc(id);
        try {
          const hist = q.hist || [];
          if (q.deleted) await ref.delete();
          else await ref.set(hist.length ? { ...q.record, history: firebase.firestore.FieldValue.arrayUnion(...hist) } : q.record, { merge: true });
          // copie locale à jour tout de suite (sans attendre le retour du serveur)
          const was = server.find(r => r.id === id) || {};
          server = server.filter(r => r.id !== id); if (!q.deleted) server.push({ ...q.record, pister: was.pister, history: (was.history || []).concat(hist) }); save("cache", server);
          delete queue[id]; save("queue", queue);
        } catch (e) { say("Envoi impossible (" + (e.code || e.message) + ") : l'évaluation reste sur cet appareil et repartira plus tard.", "warning"); break; }
      }
    } finally { sending = false; refresh(); }
  }
  function store(record, h) { const prev = queue[record.id]; queue[record.id] = { record, hist: [...((prev && prev.hist) || []), ...(h ? [h] : [])] }; save("queue", queue); refresh(); flush(); }
  function remove(id) { queue[id] = { deleted: true }; save("queue", queue); refresh(); flush(); }

  /* ---------- Ancienneté ---------- */
  const sen = r => r.junior ? 0 : (r.years === "" || r.years == null ? null : Number(r.years) + (Number(r.months) || 0) / 12);
  const senTxt = r => r.junior && !(Number(r.years) >= 1) ? "Moins d'un an" + (r.months ? ` (${r.months} mois)` : "") : (r.years === "" || r.years == null) ? "Non renseignée" : `${r.years} an${Number(r.years) > 1 ? "s" : ""}${Number(r.months) ? " " + r.months + " mois" : ""}`;
  const ancOf = r => (r.ancY === "" || r.ancY == null) && (r.ancM === "" || r.ancM == null) ? null : (Number(r.ancY) || 0) + (Number(r.ancM) || 0) / 12;
  const ancTxt = r => { const v = ancOf(r); if (v === null) return "Non renseignée"; const y = Number(r.ancY) || 0, m = Number(r.ancM) || 0; return y ? `${y} an${y > 1 ? "s" : ""}${m ? " " + m + " mois" : ""}` : `${m} mois`; };
  const isJr = r => r.junior || (sen(r) !== null && sen(r) < 1);
  const lines = s => String(s || "").split(/\n|;/).map(x => x.trim()).filter(Boolean);

  /* ---------- Gabarit ---------- */
  function panel(t) {
    return `<div class="subtabs il-views"><button type="button" class="subtab on" data-il-view="eval" data-il-type="${t}">Évaluation</button><button type="button" class="subtab" data-il-view="track" data-il-type="${t}">Suivi</button></div>
    <div class="il-eval" id="il-${t}-eval">
      <div class="card"><div class="card-h"><span>Évaluation ${LABEL[t]}</span><span class="il-editing" id="il-${t}-editing" hidden>Correction d'une évaluation enregistrée</span></div>
        <p class="il-session" id="il-${t}-session"></p>
        <div class="fld"><label for="il-${t}-evaluator">Évaluateur</label><input type="text" id="il-${t}-evaluator" placeholder="ex : SGT DUPONT" autocomplete="off"></div>
      </div>
      <div class="card"><h2>Manœuvrant</h2>
        <div class="fld"><label for="il-${t}-name">Grade & nom</label><input type="text" id="il-${t}-name" placeholder="ex : CPL MARTIN" autocomplete="off"></div>
        <label>Ancienneté générale</label>
        <div class="row fld"><input type="number" id="il-${t}-years" min="0" max="40" step="1" placeholder="Ans" aria-label="Ancienneté générale, années"><input type="number" id="il-${t}-months" min="0" max="11" step="1" placeholder="Mois" aria-label="Ancienneté générale, mois"></div>
        <label>Ancienneté dans la fonction</label>
        <div class="row fld"><input type="number" id="il-${t}-ancY" min="0" max="40" step="1" placeholder="Ans" aria-label="Ancienneté dans la fonction, années"><input type="number" id="il-${t}-ancM" min="0" max="11" step="1" placeholder="Mois" aria-label="Ancienneté dans la fonction, mois"></div>
      </div>
      <div class="card"><h2>Note</h2>
        <div class="il-score"><input type="text" id="il-${t}-score" inputmode="decimal" autocomplete="off" placeholder="—" aria-label="Note sur 20"><span>/ 20</span></div>
      </div>
      <div class="il-grid">
        <div class="card il-f"><h2>Points forts</h2><textarea id="il-${t}-forts" rows="5" placeholder="Un point par ligne"></textarea></div>
        <div class="card il-w"><h2>Points à améliorer</h2><textarea id="il-${t}-faibles" rows="5" placeholder="Un point par ligne"></textarea></div>
      </div>
      <p class="ss-error" id="il-${t}-error" role="status"></p>
      <div class="il-actions"><div class="il-barnote" id="il-${t}-barnote"></div><button type="button" class="btn ghost" data-il-cancel="${t}" id="il-${t}-cancel">Annuler l’évaluation</button><button type="button" class="btn red block" data-il-save="${t}">Enregistrer l'évaluation ${LABEL[t]}</button></div>
    </div>
    <div class="il-track" id="il-${t}-track" hidden>
      <div class="card"><div class="card-h"><span>Évaluations enregistrées</span></div>
        <div id="il-${t}-day"></div>
        <div class="tools"><select id="il-${t}-sort" aria-label="Classer ou filtrer"><option value="chronoAsc">Plus ancien → plus récent</option><option value="chronoDesc">Plus récent → plus ancien</option><option value="scoreDesc">Note 20 → 0</option><option value="scoreAsc">Note 0 → 20</option><option value="nameAsc">Nom A → Z</option><option value="nameDesc">Nom Z → A</option><option value="yearsDesc">Ancienneté ↓</option><option value="yearsAsc">Ancienneté ↑</option><option value="ancDesc">Ancienneté fonction ↓</option><option value="ancAsc">Ancienneté fonction ↑</option><option value="gradeDesc">Grade ↓</option><option value="gradeAsc">Grade ↑</option></select><input type="search" id="il-${t}-q" placeholder="Rechercher nom, CS, évaluateur…" aria-label="Rechercher"><select id="il-${t}-pister" class="pr-filter" aria-label="Filtrer selon le report au PISTER"><option value="">PISTER : tout afficher</option><option value="todo">Reste à reporter</option><option value="stale">Modifiées après report</option><option value="done">Déjà reportées</option></select></div>
        <div class="pr-counter" id="il-${t}-prc"></div>
        <div class="sv-list" id="il-${t}-list"></div>
        <details class="collective-details"><summary>Statistiques et bilan collectif</summary><div class="sth" style="margin-top:10px">Indicateurs globaux</div><div class="stats" id="il-${t}-st-glob"></div><div class="sth">Anciennetés moyennes</div><div class="stats" id="il-${t}-st-sen"></div><div class="sth">Parts de notes &lt; 14 et &lt; 10</div><div class="stats" id="il-${t}-st-pct"></div><div class="sth">Bilan collectif</div><div class="grid2"><div class="col-ok"><h4>3 POINTS FORTS COLLECTIFS</h4><ul id="il-${t}-gForts"></ul></div><div class="col-ko"><h4>3 POINTS À AMÉLIORER COLLECTIFS</h4><ul id="il-${t}-gFaibles"></ul></div></div></details>
      </div>
    </div>`;
  }

  /* ---------- Formulaire ---------- */
  const F = (t, k) => $(`il-${t}-${k}`);
  const draftKey = t => "draft_" + t;
  function readForm(t) {
    return { evaluator: F(t, "evaluator").value, name: F(t, "name").value, junior: false, years: F(t, "years").value, months: F(t, "months").value, ancY: F(t, "ancY").value, ancM: F(t, "ancM").value,
      score: F(t, "score").value, forts: F(t, "forts").value, faibles: F(t, "faibles").value };
  }
  function fillForm(t, d) {
    F(t, "evaluator").value = (window.EPO_USER && window.EPO_USER.name) || d.evaluator || ""; F(t, "name").value = d.name || "";     F(t, "years").value = d.years ?? ""; F(t, "months").value = d.months ?? ""; F(t, "ancY").value = d.ancY ?? ""; F(t, "ancM").value = d.ancM ?? ""; F(t, "score").value = d.score ?? "";
    F(t, "forts").value = d.forts || ""; F(t, "faibles").value = d.faibles || "";
  }
  function barNote(t) {
    const el = F(t, "barnote"); if (!el) return;
    const s = parseFloat(String(F(t, "score").value).replace(",", ".")), nm = upper(F(t, "name").value);
    el.innerHTML = `<small>${E(nm || "Manœuvrant")}</small><b>${isFinite(s) ? s.toFixed(1).replace(".", ",") : "—"}</b><i>/20</i>`;
  }
  function session(t) {
    const r = editing[t] && all().find(x => x.id === editing[t]);
    const m = M(), d = r ? r.date : m.date, c = r ? r.cs : m.cs;
    F(t, "session").innerHTML = `${r ? "Session de l'évaluation corrigée" : "Session de l'accueil"} : <b>${E(fmtD(d) || "date à choisir")}</b> · <b>${E(c || "CS à choisir dans l'accueil")}</b>`;
    barNote(t); F(t, "editing").hidden = !r; F(t, "cancel").textContent = r ? "Annuler la modification" : "Annuler l’évaluation";
  }
  function autoJunior(t, field) {
    // plus de case « < 1 an » : on complète seulement « Ans » à 0 quand seuls les mois sont saisis
    const y = F(t, "years"), mo = F(t, "months");
    if (y.value.trim() === "" && mo.value.trim() !== "" && Number(mo.value) < 12) y.value = 0;
  }
  function validate(t, d) {
    const m = M(), r = editing[t] && all().find(x => x.id === editing[t]);
    if (!r && !m.date) return "Choisissez la date dans l'accueil.";
    if (!r && !m.cs) return "Choisissez le CS dans l'accueil.";
    if (!d.evaluator.trim()) return "Renseignez l'évaluateur.";
    if (!d.name.trim()) return "Renseignez le grade et le nom du manœuvrant.";
    // anciennetés facultatives : contrôle seulement si les deux sont renseignées
    if ((d.ancY !== "" || d.ancM !== "") && (d.years !== "" || d.months !== "") && sen({ years: d.ancY, months: d.ancM }) > sen({ junior: false, years: d.years === "" ? 0 : d.years, months: d.months }) + 1e-9) return "L'ancienneté dans la fonction ne peut pas dépasser l'ancienneté générale.";
    const s = parseFloat(String(d.score).replace(",", "."));
    if (!isFinite(s) || s < 0 || s > 20) return "Notez la manœuvre entre 0 et 20.";
    return "";
  }
  function saveEval(t) {
    if (RP() && RP().isPister()) return;
    const d = readForm(t), err = validate(t, d);
    F(t, "error").textContent = err;
    if (err) { say(err, "warning"); return; }
    const old = editing[t] && all().find(x => x.id === editing[t]), m = M(), now = new Date().toISOString();
    const rec = {
      schemaVersion: 1, id: old ? old.id : uid(), type: t, date: old ? old.date : m.date, cs: old ? old.cs : upper(m.cs),
      evaluator: upper(d.evaluator), name: upper(d.name), junior: (d.years !== "" && Number(d.years) < 1) || !!(window.EPORoster && EPORoster.isJunior(d.name)),
      years: d.years === "" ? "" : Number(d.years), months: d.months === "" ? "" : Number(d.months),
      ancY: d.ancY === "" ? (d.ancM === "" ? "" : 0) : Number(d.ancY), ancM: d.ancM === "" ? "" : Number(d.ancM),
      score: Math.round(parseFloat(String(d.score).replace(",", ".")) * 10) / 10,
      forts: d.forts.trim(), faibles: d.faibles.trim(), com: old ? old.com || "" : "",
      createdAt: old ? old.createdAt || now : now, updatedAt: now
    };
    const R = RP(), h = R ? R.entry(old ? "Modification" : "Création", old ? (R.diff([["Nom", old.name, rec.name, "nom"], ["Note", old.score, rec.score, "note"], ["ancienneté", [old.years, old.months], [rec.years, rec.months]], ["ancienneté fonction", [old.ancY, old.ancM], [rec.ancY, rec.ancM]], ["points forts", old.forts || "", rec.forts], ["points à améliorer", old.faibles || "", rec.faibles]]) || "Sans changement") : `${rec.name} · ${String(rec.score).replace(".", ",")}/20`) : null;
    store(rec, h);
    if (typeof meta !== "undefined") meta.evaluator = d.evaluator;
    editing[t] = null; localStorage.removeItem(prefix + draftKey(t));
    fillForm(t, { evaluator: d.evaluator }); session(t);
    say(`Évaluation ${LABEL[t]} de ${rec.name} enregistrée (${String(rec.score).replace(".", ",")}/20). Nouvelle évaluation prête.`, "success");
    setView(t, "eval"); window.scrollTo({ top: 0 });
  }
  function startEdit(t, id) {
    if (RP() && RP().isPister()) return;
    const r = all().find(x => x.id === id); if (!r) return;
    editing[t] = id; fillForm(t, r); session(t); F(t, "error").textContent = ""; setView(t, "eval");
    F(t, "name").scrollIntoView({ block: "center", behavior: "smooth" });
  }
  // Annuler : une modification garde la dernière version enregistrée ; une évaluation en cours est effacée
  function cancelEdit(t) {
    const wasEdit = !!editing[t];
    if (!confirm(wasEdit ? "Annuler la modification ?\n\nLa dernière version enregistrée est conservée." : "Annuler l'évaluation en cours ?\n\nTout ce qui a été saisi sera effacé. Rien n'est enregistré.")) return;
    const ev = F(t, "evaluator").value;
    editing[t] = null; localStorage.removeItem(prefix + draftKey(t));
    fillForm(t, { evaluator: ev }); F(t, "error").textContent = ""; session(t);
    say(wasEdit ? "Modification annulée : la dernière version enregistrée est conservée." : "Évaluation annulée.", "info");
    if (wasEdit) setView(t, "track");
  }

  /* ---------- Suivi ---------- */
  function sortRows(rows, mode) {
    const nk = n => (typeof nameKey === "function" ? nameKey(n) : String(n || "")), gr = n => (typeof gradeRank === "function" ? gradeRank(n) : 0);
    const cn = (a, b) => nk(a.name).localeCompare(nk(b.name), "fr", { sensitivity: "base", numeric: true });
    const nl = (x, y, dir) => x == null && y == null ? 0 : x == null ? 1 : y == null ? -1 : dir * (x - y);
    const ch = (a, b) => String(a.date || "").localeCompare(String(b.date || "")) || String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
    const f = {
      chronoAsc: () => rows.sort(ch), chronoDesc: () => rows.sort((a, b) => ch(b, a)),
      scoreDesc: () => rows.sort((a, b) => nl(a.score, b.score, -1)), scoreAsc: () => rows.sort((a, b) => nl(a.score, b.score, 1)),
      nameAsc: () => rows.sort(cn), nameDesc: () => rows.sort((a, b) => cn(b, a)),
      yearsDesc: () => rows.sort((a, b) => nl(sen(a), sen(b), -1) || cn(a, b)), yearsAsc: () => rows.sort((a, b) => nl(sen(a), sen(b), 1) || cn(a, b)),
      ancDesc: () => rows.sort((a, b) => nl(ancOf(a), ancOf(b), -1) || cn(a, b)), ancAsc: () => rows.sort((a, b) => nl(ancOf(a), ancOf(b), 1) || cn(a, b)),
      gradeDesc: () => rows.sort((a, b) => gr(b.name) - gr(a.name) || cn(a, b)), gradeAsc: () => rows.sort((a, b) => gr(a.name) - gr(b.name) || cn(a, b)),
      onlyJunior: () => { rows = rows.filter(isJr).sort(ch); }
    };
    (f[mode] || f.chronoAsc)(); return rows;
  }
  function card(r, best, showCs) {
    const P = window.EPOPoints || { short: x => String(x || ""), html: () => "" };
    const fo = lines(r.forts), fa = lines(r.faibles), full = a => a.map(x => `<li>${E(x)}</li>`).join("") || "<li>—</li>";
    const cls = r.score >= 15 ? "good" : r.score >= 10 ? "middle" : "low";
    const csKey = window.EPODay ? EPODay.csKey(r.cs) : r.cs;
    return `<article class="sv-card ${cls}${r.score === best && best != null ? " best" : ""}">
      <div class="sv-main"><div class="sv-name">${E(r.name || "Manœuvrant non renseigné")}${showCs && r.cs ? `<small class="sv-cs">${E(csKey)}</small>` : ""}</div><div class="sv-score"><b>${E(Number(r.score).toFixed(1).replace(".", ","))}</b><small>/20</small></div></div>
      ${P.html(fo, fa, 3)}
      ${r.com ? `<p class="sv-rem"><b>Remarques :</b> ${E(r.com)}</p>` : ""}
      ${RP() ? RP().chip(COLL, r.id, "P", (r.pister || {}).P, RP().ms(r.updatedAt), r.pending) : ""}
      <details class="sv-more"><summary>Détails</summary><div class="sv-body">
        <div class="sv-facts"><div><span>Date</span><b>${E(fmtD(r.date))}</b></div><div><span>CS</span><b>${E(r.cs)}</b></div><div><span>Évaluateur</span><b>${E(r.evaluator)}</b></div><div><span>Ancienneté</span><b>${E(senTxt(r))}</b></div><div><span>Anc. fonction</span><b>${E(ancTxt(r))}</b></div><div><span>Module</span><b>${E(LABEL[r.type] || r.type)}</b></div></div>
        ${r.pending ? `<div class="sv-flags">${r.pending ? '<span class="wait">En attente d\'envoi</span>' : ""}</div>` : ""}
        <div class="sv-full"><div><h4>Points forts</h4><ul>${full(fo)}</ul></div><div><h4>Points à améliorer</h4><ul>${full(fa)}</ul></div></div>
        ${RP() ? RP().historyHTML(r, { at: r.createdAt, by: r.evaluator }) : ""}
        <div class="sv-actions"><button type="button" class="btn ghost sm" data-person-history="${E(r.name)}">Toutes les notes de cet évalué</button><button type="button" class="btn ghost sm" data-il-edit="${E(r.id)}" data-il-type="${r.type}">Modifier</button><button type="button" class="btn danger sm" data-il-del="${E(r.id)}" data-il-type="${r.type}">Supprimer</button></div>
      </div></details></article>`;
  }
  function stats(t, list) {
    const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, f1 = (v, u) => v == null ? "– " + u : v.toFixed(1) + " " + u;
    const pc = v => v == null ? "0%" : Math.round(v * 100) + "%", frac = (a, th) => a.length ? a.filter(x => x < th).length / a.length : null;
    const sc = list.map(r => r.score).filter(v => isFinite(v)), jr = list.filter(isJr), scj = jr.map(r => r.score), scn = list.filter(r => !isJr(r)).map(r => r.score);
    const box = (id, items) => { const el = F(t, id); if (el) el.innerHTML = items.map(([a, v, c]) => `<div class="stat"><span>${a}</span><b${c ? ` style="color:${c}"` : ""}>${v}</b></div>`).join(""); };
    box("st-glob", [["Évaluations", list.length], ["Moyenne", f1(avg(sc), "/ 20")], ["Note max", f1(sc.length ? Math.max(...sc) : null, "/ 20"), "var(--ok)"], ["Note min", f1(sc.length ? Math.min(...sc) : null, "/ 20"), "var(--bad)"]]);
    box("st-sen", [["Anc. générale moyenne", f1(avg(list.map(sen).filter(v => v !== null)), "ans")], ["Anc. fonction moyenne", f1(avg(list.map(ancOf).filter(v => v !== null)), "ans")]]);
    box("st-pct", [["% < 14", pc(frac(sc, 14)), "var(--warn)"], ["% < 10", pc(frac(sc, 10)), "var(--bad)"]]);
    const count = key => { const c = {}; list.forEach(r => new Set(lines(r[key]).map(x => x.toLowerCase())).forEach(x => { c[x] = (c[x] || { n: 0, l: lines(r[key]).find(y => y.toLowerCase() === x) }); c[x].n++; })); return Object.values(c).sort((a, b) => b.n - a.n).slice(0, 3); };
    const li = a => a.length ? a.map(x => `<li><b>${E(x.l)}</b> (${x.n} obs.)</li>`).join("") : "<li>Données insuffisantes.</li>";
    F(t, "gForts").innerHTML = li(count("forts")); F(t, "gFaibles").innerHTML = li(count("faibles"));
  }
  function renderTrack(t) {
    const D = window.EPODay, dayBox = F(t, "day"); if (!dayBox) return;
    dayBox.innerHTML = D ? D.bar() : "";
    let list = rowsOf(t); list = D ? D.filter(list) : list;
    stats(t, list);
    const term = upper(F(t, "q").value);
    let rows = sortRows(list.slice(), F(t, "sort").value);
    if (term) rows = rows.filter(r => [r.name, r.cs, r.evaluator, fmtD(r.date)].some(v => upper(v).includes(term)));
    const R = RP();
    if (R) { const pc = F(t, "prc"); const it = rows.map(r => ({ mark: (r.pister || {}).P, edited: R.ms(r.updatedAt) })); if (pc) pc.innerHTML = R.countHTML(it); rows = rows.filter(r => R.pass(`il-${t}-pister`, (r.pister || {}).P, R.ms(r.updatedAt))); }
    const sc = rows.map(r => r.score).filter(v => isFinite(v)), best = sc.length ? Math.max(...sc) : null;
    const P = window.EPOPage, lim = P ? P.limit("il" + t, [D ? D.date() : "", D ? D.all : "", D ? D.cs() : "", F(t, "sort").value, term].join("|")) : rows.length;
    if (P) P.on["il" + t] = () => renderTrack(t);
    F(t, "list").innerHTML = rows.length ? rows.slice(0, lim).map(r => card(r, best, D ? D.showCs() : true)).join("") + (P && rows.length > lim ? P.button("il" + t, rows.length - lim) : "")
      : `<div class="ss-empty"><b>Aucune évaluation ${LABEL[t]} à afficher</b><p>${list.length ? "Aucun résultat pour cette recherche." : "Changez la date ou le CS, ou choisissez « Toutes les dates » / « Tous les CS »."}</p></div>`;
  }
  function refresh() { TYPES.forEach(t => { if (F(t, "list")) { renderTrack(t); session(t); } }); }
  function setView(t, v) {
    if (v === "eval" && RP() && RP().isPister()) v = "track";
    view[t] = v;
    document.querySelectorAll(`[data-il-view][data-il-type="${t}"]`).forEach(b => b.classList.toggle("on", b.dataset.ilView === v));
    F(t, "eval").hidden = v !== "eval"; F(t, "track").hidden = v !== "track";
    if (v === "track") renderTrack(t); else session(t);
  }

  /* ---------- Mise en place ---------- */
  const searchLater = {};
  function mount() {
    TYPES.forEach(t => { let tm; searchLater[t] = () => { clearTimeout(tm); tm = setTimeout(() => renderTrack(t), 180); }; });
    TYPES.forEach(t => {
      const host = HOST(t); if (!host) return;
      host.innerHTML = panel(t);
      fillForm(t, load(draftKey(t), { evaluator: M().evaluator || "" }));
      host.addEventListener("input", e => {
        const id = e.target.id || "";
        if (id === `il-${t}-years` || id === `il-${t}-months`) autoJunior(t, "years");
                if (id === `il-${t}-q`) { if (e.isTrusted === false) renderTrack(t); else searchLater[t](); return; }
        if (id === `il-${t}-sort` || id === `il-${t}-pister`) { renderTrack(t); return; }
        if (!editing[t] && id.startsWith(`il-${t}-`) && F(t, "eval").contains(e.target)) save(draftKey(t), readForm(t));
        barNote(t);
      });
      host.addEventListener("change", e => { if (e.target.id === `il-${t}-sort`) renderTrack(t); });
      session(t); renderTrack(t);
    });
    document.addEventListener("click", e => {
      const b = e.target.closest && e.target.closest("[data-il-view],[data-il-save],[data-il-cancel],[data-il-edit],[data-il-del]");
      if (!b) return;
      if (b.dataset.ilView) setView(b.dataset.ilType, b.dataset.ilView);
      else if (b.dataset.ilSave) saveEval(b.dataset.ilSave);
      else if (b.dataset.ilCancel) cancelEdit(b.dataset.ilCancel);
      else if (b.dataset.ilEdit) startEdit(b.dataset.ilType, b.dataset.ilEdit);
      else if (b.dataset.ilDel) {
        const r = all().find(x => x.id === b.dataset.ilDel);
        if (r && confirm(`Supprimer l'évaluation ${LABEL[r.type] || r.type} de ${r.name} du ${fmtD(r.date)} ?`)) { remove(r.id); say("Évaluation supprimée.", "success"); }
      }
    });
    window.addEventListener("epo:session", refresh);
    const applyUser = () => { const u = window.EPO_USER; if (!u) return; TYPES.forEach(t => { const el = F(t, "evaluator"); if (el) { el.value = u.name; el.readOnly = true; } }); };
    window.addEventListener("epo:user", applyUser); applyUser();
    window.addEventListener("epo:dbready", () => { connect(); flush(); });
    window.addEventListener("online", flush);
    connect(); flush();
  }
  window.EPO_INCLIBRE = { TYPES, LABEL, rowsOf, all, setView, saveEval, startEdit, refresh, collection: COLL };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
