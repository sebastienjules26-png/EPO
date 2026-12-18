/* ==========================================================================
   EPO · Liste des manœuvrants de la session (date + CS)
   Saisie à l'avance dans l'Accueil ; partagée entre les tablettes (Firestore « rosters »).
   Quand une liste existe pour la session, chaque champ « Grade & nom » des manœuvrants
   devient un menu déroulant (MDR, SSUAP, CT1, CGI, OGC, Transmissions) : plus d'erreur de saisie.
   ========================================================================== */
(function () {
  "use strict";
  const COLL = "rosters";
  const preview = new URLSearchParams(location.search).has("preview");
  const PFX = preview ? "epo_preview_roster_" : "epo_roster_";
  const $ = id => document.getElementById(id);
  const E = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const up = s => String(s || "").trim().replace(/\s+/g, " ").toLocaleUpperCase("fr-FR");
  const say = (m, t) => { if (typeof toast === "function") toast(m, t || "info", 5000); };
  const M = () => (typeof meta !== "undefined" ? meta : { date: "", cs: "" });
  const keyOf = () => { const m = M(); return m.date && m.cs ? m.date + "_" + up(m.cs) : ""; };
  const FIELDS = '#idCE [data-f="name"], #idSVT [data-f="name"], [data-identity="name"], input[id^="il-"][id$="-name"]';

  let names = [], juniors = [], unsub = null, subKey = "";
  const loadJr = k => { try { return JSON.parse(localStorage.getItem(PFX + "jr_" + k) || "[]"); } catch (e) { return []; } };
  const storeJr = (k, l) => { try { localStorage.setItem(PFX + "jr_" + k, JSON.stringify(l)); } catch (e) {} };
  const load = k => { try { return clean(JSON.parse(localStorage.getItem(PFX + k) || "[]")); } catch (e) { return []; } };
  const store = (k, l) => { try { localStorage.setItem(PFX + k, JSON.stringify(l)); } catch (e) {} };
  /* Ordre hiérarchique : du grade le plus haut au plus bas, puis noms par ordre alphabétique. */
  const RANKS = ["COL", "LCL", "CDT", "CNE", "LTN", "SLT", "ASP", "MAJ", "ADC", "ADJ", "SCH", "SGT", "CCH", "CPL", "1CL", "SAP"];
  const ALIAS = { CAP: "CNE", CAPITAINE: "CNE", LT: "LTN", LIEUTENANT: "LTN", MAJOR: "MAJ", "ADJ/C": "ADC", ADJC: "ADC", ADJUDANT: "ADJ", SERGENT: "SGT", "S/C": "SCH", SC: "SCH", CAPORAL: "CPL", "C/C": "CCH", CC: "CCH", "1C": "1CL", "1ERECL": "1CL", "1ÈRECL": "1CL", SAPEUR: "SAP", SPR: "SAP" };
  const split = n => { const m = String(n).match(/^(\S+)\s+(.*)$/); if (!m) return { r: RANKS.length, rest: n }; const g = m[1].replace(/\.$/, ""), i = RANKS.indexOf(ALIAS[g] || g); return i < 0 ? { r: RANKS.length, rest: n } : { r: i, rest: m[2] }; };
  const byRank = (a, b) => { const x = split(a), y = split(b); return x.r - y.r || x.rest.localeCompare(y.rest, "fr", { sensitivity: "base" }) || a.localeCompare(b, "fr"); };
  const clean = list => { const out = []; list.map(up).filter(Boolean).forEach(n => { if (!out.includes(n)) out.push(n); }); return out.sort(byRank); };

  /* ---------- Abonnement à la liste de la session ---------- */
  function subscribe() {
    const k = keyOf();
    if (k === subKey && (unsub || preview || typeof db === "undefined" || !db)) { names = load(k); juniors = loadJr(k); render(); apply(); return; }
    if (unsub) { try { unsub(); } catch (e) {} unsub = null; }
    subKey = k; names = k ? load(k) : []; juniors = k ? loadJr(k) : []; render(); apply();
    if (!k || preview || typeof db === "undefined" || !db) return;
    try {
      unsub = db.collection(COLL).doc(k).onSnapshot(s => {
        if (subKey !== k) return;
        names = clean((s.exists && s.data().names) || []); juniors = clean((s.exists && s.data().juniors) || []).filter(n => names.includes(n));
        store(k, names); storeJr(k, juniors); render(); apply(); window.dispatchEvent(new Event("epo:roster"));
      }, () => { unsub = null; });
    } catch (e) {}
  }
  async function saveList(list, jr) {
    const k = keyOf();
    if (!k) { say("Choisissez d’abord la date et le CS de la session.", "warning"); return false; }
    names = clean(list); juniors = clean(jr || juniors).filter(n => names.includes(n)); store(k, names); storeJr(k, juniors); render(); apply(); window.dispatchEvent(new Event("epo:roster"));
    if (preview || typeof db === "undefined" || !db) return true;
    const m = M(), u = window.EPO_USER;
    try { await db.collection(COLL).doc(k).set({ date: m.date, cs: up(m.cs), names, juniors, updatedAt: new Date().toISOString(), updatedBy: u ? u.name : "", updatedByUid: u ? u.uid : "" }); return true; }
    catch (e) { say("Liste gardée sur cette tablette : envoi refusé (" + (e.code || e.message) + ").", "warning"); return false; }
  }

  /* ---------- Renommage : les évaluations déjà enregistrées de la session suivent ---------- */
  async function renameEvaluations(oldN, newN) {
    if (preview || typeof db === "undefined" || !db) return 0;
    const m = M(), date = m.date, cs = up(m.cs), fv = firebase.firestore.FieldValue, now = new Date().toISOString();
    const sameCs = v => (window.EPODay ? EPODay.csKey(v) === EPODay.csKey(cs) : up(v) === cs);
    const R = window.EPOReport, hist = d => R ? fv.arrayUnion(R.entry("Modification", "Nom " + d + oldN + " → " + newN)) : fv.arrayUnion();
    let n = 0;
    const docs = async c => { const out = []; try { (await db.collection(c).where("date", "==", date).get()).forEach(d => { const x = d.data(); if (x && x.date === date && sameCs(x.cs)) out.push({ id: d.id, ref: d.ref || db.collection(c).doc(d.id), x }); }); } catch (e) { console.warn(c, e); } return out; };
    const jobs = [];
    // MDR : chef d'équipe et servant
    for (const d of await docs("evaluations")) {
      const up1 = {};
      ["CE", "SVT"].forEach(s => { if (up(d.x["candidate" + s]) === oldN) up1["candidate" + s] = newN; });
      if (!Object.keys(up1).length) continue;
      up1.modifiedAt = new Date(); up1.history = hist(""); n++;
      jobs.push(db.collection("evaluations").doc(d.id).update(up1));
    }
    // SSUAP : la personne renommée dans l'équipage
    for (const d of await docs("evaluations_ssuap")) {
      const people = Array.isArray(d.x.people) ? d.x.people : [];
      if (!people.some(p => p && !p.absent && up(p.name) === oldN)) continue;
      n += people.filter(p => p && !p.absent && up(p.name) === oldN).length;
      jobs.push(db.collection("evaluations_ssuap").doc(d.id).update({ people: people.map(p => p && !p.absent && up(p.name) === oldN ? { ...p, name: newN, updatedAt: now } : p), updatedAt: now, history: hist("") }));
    }
    // CT1, CGI, OGC, Transmissions
    for (const d of await docs("evaluations_incendie")) {
      if (up(d.x.name) !== oldN) continue; n++;
      jobs.push(db.collection("evaluations_incendie").doc(d.id).update({ name: newN, updatedAt: now, history: hist("") }));
    }
    // Planche : la fiche porte le nom dans son identifiant → nouvelle fiche, ancienne retirée (report et historique conservés)
    for (const d of await docs("evaluations_planche")) {
      if (up(d.x.name) !== oldN) continue; n++;
      const slug = t => up(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "");
      const nid = `${d.x.date}_${up(d.x.cs)}_${slug(newN)}`;
      const data = { ...d.x, name: newN, updatedAt: now, history: (d.x.history || []).concat(R ? [R.entry("Modification", "Nom " + oldN + " → " + newN)] : []) };
      delete data.id;
      jobs.push(db.collection("evaluations_planche").doc(nid).set(data).then(() => nid !== d.id ? db.collection("evaluations_planche").doc(d.id).delete() : null));
    }
    const res = await Promise.allSettled(jobs);
    const bad = res.filter(x => x.status === "rejected");
    if (bad.length) say(`${bad.length} évaluation(s) n'ont pas pu être renommées (${(bad[0].reason && (bad[0].reason.code || bad[0].reason.message)) || "erreur"}).`, "error");
    return n - bad.length;
  }

  /* ---------- Carte de l'Accueil ---------- */
  function card() {
    let c = $("rosterCard"); if (c) return c;
    const host = $("home-roster"); if (!host) return null;
    c = document.createElement("div"); c.id = "rosterCard"; c.className = "card roster-card";
    c.innerHTML = `<h2><span>Manœuvrants de la session</span><span class="pill" id="rosterCount"></span></h2>
      <div class="day-bar roster-session"><label>Date <input type="date" data-day-date id="rosterDate"></label><label>CS <select data-day-cs id="rosterCS"></select></label></div>
      <p class="muted" id="rosterInfo"></p>
      <div class="roster-chips" id="rosterChips"></div>
      <form id="rosterAdd" class="roster-add"><input type="text" id="rosterOne" placeholder="Grade et nom (ex : CPL MARTIN)" autocomplete="off"><label class="chk roster-jr"><input type="checkbox" id="rosterOneJr"> &lt; 1 an</label><button class="btn sm" type="submit">Ajouter</button></form>
      <p class="muted roster-hint">Touchez un nom pour corriger son grade et nom (les évaluations déjà enregistrées de cette session sont corrigées aussi), ou « &lt; 1 an » pour changer son statut.</p>
      <details class="roster-bulk"><summary>Coller une liste (un grade et nom par ligne)</summary><textarea id="rosterBulk" rows="6" placeholder="SGT DUPONT&#10;CPL MARTIN&#10;SAP DURAND"></textarea><button class="btn sm" type="button" id="rosterBulkBtn">Ajouter ces noms</button></details>`;
    host.appendChild(c);
    $("rosterAdd").addEventListener("submit", async e => { e.preventDefault(); const v = up($("rosterOne").value); if (!v) return; if (names.includes(v)) { say(v + " est déjà dans la liste.", "info"); return; } const jr = $("rosterOneJr").checked; if (await saveList(names.concat(v), jr ? juniors.concat(v) : juniors) !== false && !($("rosterOneJr").checked = false)) $("rosterOne").value = ""; $("rosterOne").focus(); });
    $("rosterBulkBtn").addEventListener("click", async () => { const l = $("rosterBulk").value.split(/\n|;/); const n0 = names.length; await saveList(names.concat(l)); $("rosterBulk").value = ""; say((names.length - n0) + " nom(s) ajouté(s).", "success"); });
    $("rosterChips").addEventListener("click", e => {
      const ed = e.target.closest("[data-edit]");
      if (ed) {
        const old = ed.dataset.edit, v = up(prompt("Modifier le grade et nom :", old) || "");
        if (!v || v === old) return;
        if (names.includes(v)) { say(v + " est déjà dans la liste.", "info"); return; }
        saveList(names.map(n => n === old ? v : n), juniors.map(n => n === old ? v : n)).then(async ok => {
          if (ok === false) return;
          const n = await renameEvaluations(old, v);
          say(old + " → " + v + (n ? ` · ${n} évaluation${n > 1 ? "s" : ""} de la session corrigée${n > 1 ? "s" : ""}` : ""), "success");
        });
        return;
      }
      const j = e.target.closest("[data-jr]"); if (j) { const v = j.dataset.jr; saveList(names, juniors.includes(v) ? juniors.filter(n => n !== v) : juniors.concat(v)); return; } const b = e.target.closest("[data-del]"); if (!b) return; const v = b.dataset.del; if (confirm("Retirer " + v + " de la liste ?")) saveList(names.filter(n => n !== v)); });
    return c;
  }
  function render() {
    const c = card(); if (!c) return;
    const m = M(), k = keyOf();
    $("rosterDate").value = m.date || "";
    if (typeof CS_G2 !== "undefined") { const cs = up(m.cs); $("rosterCS").innerHTML = '<option value="" disabled' + (cs ? "" : " selected") + '>Choisir le CS…</option>' + CS_G2.map(x => `<option value="${x}"${x === cs ? " selected" : ""}>${x}</option>`).join(""); }
    $("rosterCount").textContent = names.length ? names.length + " inscrit" + (names.length > 1 ? "s" : "") : "";
    $("rosterInfo").innerHTML = k
      ? `Session du <b>${E(String(m.date).split("-").reverse().join("/"))}</b> à <b>${E(up(m.cs))}</b>. Inscrivez les manœuvrants à l’avance : le jour J, le grade et nom se choisit dans une liste dans toutes les évaluations.`
      : "Choisissez la date et le CS pour préparer la liste des manœuvrants de cette session.";
    $("rosterAdd").hidden = !k; c.querySelector(".roster-bulk").hidden = !k;
    $("rosterChips").innerHTML = names.map(n => { const j = juniors.includes(n); return `<span class="roster-chip${j ? " jr" : ""}"><button type="button" class="roster-name" data-edit="${E(n)}" title="Modifier le grade et nom">${E(n)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg></button><button type="button" class="jr-toggle" data-jr="${E(n)}" aria-pressed="${j}" title="${j ? "Moins d'un an : toucher pour retirer" : "Toucher si moins d'un an d'ancienneté"}">&lt; 1 an</button><button type="button" data-del="${E(n)}" aria-label="Retirer ${E(n)}">×</button></span>`; }).join("");
  }

  /* ---------- Menus déroulants dans les champs « Grade & nom » ---------- */
  function apply() {
    document.querySelectorAll(FIELDS).forEach(inp => {
      let sel = inp.previousElementSibling && inp.previousElementSibling.classList.contains("roster-select") ? inp.previousElementSibling : null;
      if (!names.length) { if (sel) sel.remove(); inp.hidden = false; return; }
      if (!sel) {
        sel = document.createElement("select"); sel.className = "roster-select"; inp.parentNode.insertBefore(sel, inp);
        sel.addEventListener("change", () => { inp.value = sel.value; inp.dispatchEvent(new Event("input", { bubbles: true })); inp.dispatchEvent(new Event("change", { bubbles: true })); });
      }
      const cur = up(inp.value), opts = names.slice();
      const sig = opts.join("|") + "#" + cur;
      if (sel.dataset.sig !== sig) {
        sel.innerHTML = `<option value="">Choisir le manœuvrant…</option>` + (cur && !opts.includes(cur) ? `<option value="${E(cur)}">${E(cur)} (hors liste)</option>` : "") + opts.map(n => `<option value="${E(n)}">${E(n)}</option>`).join("");
        sel.dataset.sig = sig;
      }
      if (sel.value !== cur) sel.value = cur;
      inp.hidden = true;
    });
  }
  // les formulaires se redessinent (SSUAP, MDR…) : les menus suivent, sans calcul lourd
  let t = null;
  const mo = new MutationObserver(() => { clearTimeout(t); t = setTimeout(apply, 40); });
  function start() {
    card(); subscribe();
    mo.observe(document.body, { childList: true, subtree: true });
    setInterval(() => { if (names.length) apply(); }, 800);   // valeurs remises par le programme (annulation, modification)
    window.addEventListener("epo:session", subscribe);
    window.addEventListener("epo:dbready", () => { subKey = ""; subscribe(); });
  }
  window.EPORoster = { sort: l => l.slice().sort(byRank), get names() { return names.slice(); }, get juniors() { return juniors.slice(); }, isJunior: n => juniors.includes(up(n)), save: saveList, refresh: () => { subKey = ""; subscribe(); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0)); else setTimeout(start, 0);
})();
