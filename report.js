/* ==========================================================================
   Report au PISTER, historique des modifications et profil « PISTER »
   - Chaque personnel évalué porte une mention « Reporté au PISTER » (par qui, quand),
     enregistrée dans le champ `pister` de l'évaluation : { <emplacement>: {by, uid, at} }
     MDR : CE / SVT · SSUAP : CA / E1 / E2 · CT1, CGI, OGC, Transmissions : P
   - Une évaluation modifiée après le report est signalée « Modifiée après report ».
   - Historique : champ `history` = [{at, by, uid, action, detail}] (création, modifications, reports).
   - Profil PISTER (rôle « pister ») : consulte les suivis et coche les reports, sans saisir,
     modifier ni supprimer d'évaluation.
   ========================================================================== */
(function () {
  "use strict";
  const E = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const user = () => window.EPO_USER || {};
  const isPister = () => user().role === "pister";
  const canReport = () => ["pister", "admin"].includes(user().role);
  const ms = v => v == null || v === "" ? 0 : typeof v === "number" ? v : typeof v.toMillis === "function" ? v.toMillis() : v instanceof Date ? v.getTime() : v.seconds ? v.seconds * 1000 : (Date.parse(v) || 0);
  const day = v => { const t = ms(v); return t ? new Date(t).toLocaleDateString("fr-FR") : ""; };
  const when = v => { const t = ms(v); if (!t) return ""; const d = new Date(t); return d.toLocaleDateString("fr-FR") + " à " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); };
  const say = (m, t, d) => { if (typeof toast === "function") toast(m, t || "info", d || 4000); };
  const SLOT = { CE: "chef d'équipe", SVT: "servant", CA: "chef d'agrès", E1: "équipier 1", E2: "équipier 2", P: "" };

  /* ---------- Historique ---------- */
  function entry(action, detail) { const u = user(); return { at: new Date().toISOString(), by: u.name || "", uid: u.uid || "", action, detail: detail || "" }; }
  const num1 = v => { const n = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(n) && String(v ?? "").trim() !== "" ? n.toFixed(1).replace(".", ",") : "—"; };
  // pairs : [[libellé, avant, après, "note"|"texte"]] → « Note CE 14,2 → 15,1 · points forts »
  function diff(pairs) {
    const out = [];
    pairs.forEach(([label, a, b, kind]) => {
      const sa = JSON.stringify(a ?? ""), sb = JSON.stringify(b ?? "");
      if (sa === sb) return;
      if (kind === "note") { if (num1(a) !== num1(b)) out.push(`${label} ${num1(a)} → ${num1(b)}`); }
      else if (kind === "nom") out.push(`${label} ${String(a || "—")} → ${String(b || "—")}`);
      else out.push(label);
    });
    return [...new Set(out)].join(" · ");
  }
  function historyHTML(rec, fallback) {
    let list = Array.isArray(rec && rec.history) ? rec.history.slice() : [];
    if (!list.some(h => h.action === "Création") && fallback && fallback.at) list.unshift({ action: "Création", by: fallback.by, at: fallback.at });
    if (!list.length) return "";
    list.sort((a, b) => ms(b.at) - ms(a.at));
    return `<details class="sv-hist"><summary>Historique <small>${list.length}</small></summary><ol>${list.map(h => `<li class="h-${/report/i.test(h.action) ? "rep" : h.action === "Création" ? "new" : "mod"}"><b>${E(h.action)}</b>${h.detail ? `<span>${E(h.detail)}</span>` : ""}<small>${E(h.by || "—")} · ${E(when(h.at))}</small></li>`).join("")}</ol></details>`;
  }

  /* ---------- Report au PISTER ---------- */
  function state(mark, editedMs) { if (!mark) return "todo"; return editedMs && editedMs > ms(mark.at) + 1000 ? "stale" : "done"; }
  function chip(coll, id, slot, mark, editedMs, pending) {
    if (pending && !mark) return `<div class="pr-row"><span class="pr-chip wait"><span class="pr-box"></span><span>PISTER : en attente d'envoi</span></span></div>`;
    const st = state(mark, editedMs);
    const label = st === "todo" ? "À reporter au PISTER" : st === "done" ? "Reporté au PISTER" : "Modifiée après report";
    const sub = mark ? `${mark.by || ""} · ${day(mark.at)}` : "";
    const can = canReport() && !pending;
    const attrs = can ? `data-report="${E(coll)}|${E(id)}|${E(slot)}" data-state="${st}" aria-pressed="${st !== "todo"}"` : `aria-disabled="true" tabindex="-1"`;
    return `<div class="pr-row"><button type="button" class="pr-chip ${st}${can ? "" : " ro"}" ${attrs} title="${can ? (st === "todo" ? "Marquer comme reporté au PISTER" : st === "stale" ? "Confirmer le report de la nouvelle version" : "Retirer la mention") : "Le report est coché par le personnel PISTER"}"><span class="pr-box"></span><span>${label}</span>${sub ? `<small>${E(sub)}</small>` : ""}</button></div>`;
  }
  async function toggle(coll, id, slot, st) {
    if (!canReport()) return;
    if (typeof db === "undefined" || !db) { say("Connexion au Cloud indisponible.", "warning"); return; }
    const who = SLOT[slot] ? " (" + SLOT[slot] + ")" : "";
    const fv = firebase.firestore.FieldValue, ref = db.collection(coll).doc(id), up = {};
    if (st === "done") {
      if (!confirm("Retirer la mention « Reporté au PISTER »" + who + " ?")) return;
      up["pister." + slot] = fv.delete(); up.history = fv.arrayUnion(entry("Report PISTER retiré", SLOT[slot] || ""));
    } else {
      up["pister." + slot] = { by: user().name || "", uid: user().uid || "", at: new Date().toISOString() };
      up.history = fv.arrayUnion(entry(st === "stale" ? "Report PISTER mis à jour" : "Reporté au PISTER", SLOT[slot] || ""));
    }
    try { await ref.update(up); say(st === "done" ? "Mention retirée." : "Reporté au PISTER ✓", "success", 2500); }
    catch (err) { say(err.code === "permission-denied" ? "Report refusé par Firebase : votre compte n'a pas ce droit." : err.code === "not-found" ? "Cette évaluation n'existe plus." : "Report impossible (" + (err.code || err.message) + ").", "error", 7000); }
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-report]"); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const [coll, id, slot] = b.dataset.report.split("|"); toggle(coll, id, slot, b.dataset.state);
  }, true);

  // Filtre « PISTER » des suivis
  function filterHTML(id) {
    return `<select id="${id}" class="pr-filter" aria-label="Filtrer selon le report au PISTER"><option value="">PISTER : tout afficher</option><option value="todo">Reste à reporter</option><option value="stale">Modifiées après report</option><option value="done">Déjà reportées</option></select>`;
  }
  const filterVal = id => { const el = document.getElementById(id); return el ? el.value : ""; };
  function pass(fid, mark, editedMs) { const f = filterVal(fid); if (!f) return true; const st = state(mark, editedMs); return f === "todo" ? st !== "done" : st === f; }
  function countHTML(items) {
    const todo = items.filter(x => state(x.mark, x.edited) !== "done").length;
    return todo ? `<span class="pr-count">${todo} à reporter au PISTER</span>` : (items.length ? `<span class="pr-count ok">Tout est reporté au PISTER</span>` : "");
  }

  /* ---------- Profil PISTER : uniquement les suivis ---------- */
  function applyRole() {
    const p = isPister();
    document.body.classList.toggle("role-pister", p);
    document.body.classList.toggle("can-report", canReport());
    if (!p) return;
    // filtre « Reste à reporter » proposé par défaut, une fois par session
    try { if (!sessionStorage.getItem("epo_pr_default")) { sessionStorage.setItem("epo_pr_default", "1"); document.querySelectorAll(".pr-filter").forEach(s => { s.value = "todo"; }); } } catch (e) {}
    forceTrack();
  }
  function forceTrack() {
    if (!isPister()) return;
    try {
      if (typeof showSub === "function" && document.getElementById("p-INC")?.classList.contains("on")) {
        const on = document.querySelector("#subs-INC .subtab.on"); if (!on || on.dataset.sub !== "SUIVI") showSub("INC", "SUIVI");
      }
      const ss = document.getElementById("ss-tab-track"); if (ss && !ss.classList.contains("on") && document.getElementById("p-SSUAP")?.classList.contains("on")) ss.click();
      if (window.EPO_INCLIBRE) EPO_INCLIBRE.TYPES.forEach(t => { const tr = document.getElementById(`il-${t}-track`); if (tr && tr.hidden) EPO_INCLIBRE.setView(t, "track"); });
      if (window.EPO_PLANCHE && document.getElementById("p-PLANCHE")?.classList.contains("on") && !document.getElementById("pl-eval")?.hidden) EPO_PLANCHE.setView("track");
      const home = document.querySelector('[data-home="roster"].on'); if (home) home.parentElement.querySelector('[data-home="session"]').click();
    } catch (e) { console.warn(e); }
  }
  window.addEventListener("epo:user", () => { applyRole(); refreshAll(); });
  window.addEventListener("epo:page", forceTrack);
  function refreshAll() {
    try { if (typeof renderTable === "function") renderTable(); } catch (e) {}
    try { if (window.EPO_INCLIBRE) EPO_INCLIBRE.refresh(); } catch (e) {}
    window.dispatchEvent(new Event("epo:report-refresh"));
  }
  document.addEventListener("change", e => { if (e.target.classList && e.target.classList.contains("pr-filter")) refreshAll(); });

  window.EPOReport = { isPister, canReport, entry, diff, historyHTML, chip, state, filterHTML, pass, countHTML, ms, forceTrack, applyRole };
})();
