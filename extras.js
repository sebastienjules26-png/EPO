/* ==========================================================================
   Confort d'utilisation : dictée vocale, mode plein soleil, notifications
   ========================================================================== */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const say = (m, t, d) => { if (typeof toast === "function") toast(m, t || "info", d || 4000); };
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const user = () => window.EPO_USER || null;
  const today = () => { const n = new Date(); return new Date(n - n.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const fmtD = d => String(d || "").split("-").reverse().join("/");

  /* ---------- 1. Dictée vocale (points forts / points à améliorer) ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const DICT_SEL = "#grid textarea[data-pf], #grid textarea[data-pa], #ss-forts, #ss-ameliorer, textarea[id^='il-'][id$='-forts'], textarea[id^='il-'][id$='-faibles']";
  const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3"/></svg>';
  let rec = null, recTa = null, recBtn = null;
  function stopDict() { if (rec) { try { rec.stop(); } catch (e) {} } }
  function setRec(btn, on) {
    if (!btn) return;
    btn.classList.toggle("on", on); btn.setAttribute("aria-pressed", String(on));
    btn.setAttribute("aria-label", on ? "Arrêter la dictée" : "Dicter au micro");
    const bub = btn.parentElement && btn.parentElement.querySelector(".mic-live"); if (bub && !on) bub.hidden = true;
  }
  function append(ta, text) {
    text = String(text || "").trim(); if (!text) return;
    text = text.charAt(0).toUpperCase() + text.slice(1);
    const v = ta.value.replace(/\s+$/, "");
    ta.value = (v ? v + "\n" : "") + text;
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function startDict(ta, btn) {
    if (rec) { const same = recTa === ta; stopDict(); if (same) return; }
    if (!navigator.onLine) { say("La dictée vocale a besoin d'une connexion internet.", "warning", 5000); return; }
    const r = new SR(); rec = r; recTa = ta; recBtn = btn;
    r.lang = "fr-FR"; r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
    const bub = btn.parentElement.querySelector(".mic-live");
    r.onresult = ev => {
      let interim = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) append(ta, res[0].transcript); else interim += res[0].transcript;
      }
      if (bub) { bub.textContent = interim.trim(); bub.hidden = !interim.trim(); }
    };
    r.onerror = ev => {
      const m = { "not-allowed": "Autorisez l'accès au micro pour dicter (réglages du navigateur).", "service-not-allowed": "Autorisez l'accès au micro pour dicter (réglages du navigateur).", network: "La dictée vocale a besoin d'une connexion internet.", "audio-capture": "Aucun micro détecté sur cet appareil." }[ev.error];
      if (m) say(m, "warning", 6000);
    };
    r.onend = () => { setRec(btn, false); if (rec === r) { rec = null; recTa = null; recBtn = null; } };
    try { r.start(); setRec(btn, true); ta.focus({ preventScroll: true }); } catch (e) { rec = null; setRec(btn, false); }
  }
  function decorate(root) {
    if (!SR) return;
    (root.querySelectorAll ? root : document).querySelectorAll(DICT_SEL).forEach(ta => {
      if (ta.dataset.mic || ta.closest(".dict-wrap")) return;
      ta.dataset.mic = "1";
      const w = document.createElement("span"); w.className = "dict-wrap";
      ta.parentNode.insertBefore(w, ta); w.appendChild(ta);
      const b = document.createElement("button"); b.type = "button"; b.className = "mic-btn"; b.innerHTML = MIC;
      b.setAttribute("aria-label", "Dicter au micro"); b.setAttribute("aria-pressed", "false"); b.title = "Dicter au micro : chaque phrase devient un point";
      const bub = document.createElement("span"); bub.className = "mic-live"; bub.hidden = true; bub.setAttribute("aria-live", "polite");
      w.appendChild(b); w.appendChild(bub);
      b.addEventListener("click", e => { e.preventDefault(); startDict(ta, b); });
    });
  }
  if (SR) {
    // une seule passe groupée après chaque série de changements (les suivis ajoutent des dizaines de cartes d'un coup)
    let pend = false;
    const mo = new MutationObserver(muts => {
      if (pend) return;
      if (!muts.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && (n.matches && n.matches("textarea") || n.querySelector && n.querySelector("textarea"))))) return;
      pend = true; requestAnimationFrame(() => { pend = false; decorate(document); });
    });
    const boot = () => { decorate(document); mo.observe(document.body, { childList: true, subtree: true }); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
    document.addEventListener("visibilitychange", () => { if (document.hidden) stopDict(); });
    window.addEventListener("epo:page", stopDict);
  }

  /* ---------- 2. Mode plein soleil ---------- */
  const sunOn = () => ls.get("epo_sun") === "1";
  function applySun() {
    document.body.classList.toggle("sun", sunOn());
    const mc = document.querySelector('meta[name="theme-color"]'); if (mc) mc.setAttribute("content", sunOn() ? "#ffffff" : "#0b1d33");
  }
  function toggleSun() { ls.set("epo_sun", sunOn() ? "0" : "1"); applySun(); say(sunOn() ? "Mode plein soleil activé : contraste renforcé et gros boutons." : "Mode plein soleil désactivé.", "info", 3000); }
  if (document.body) applySun(); else document.addEventListener("DOMContentLoaded", applySun);

  /* ---------- 3. Notifications ---------- */
  const canSys = () => "Notification" in window;
  const notifOn = () => ls.get("epo_notif") === "1" && canSys() && Notification.permission === "granted";
  async function toggleNotif() {
    if (!canSys()) { say("Ce navigateur ne gère pas les notifications. Sur iPhone et iPad, installez d'abord EPO sur l'écran d'accueil.", "warning", 7000); return; }
    if (notifOn()) { ls.set("epo_notif", "0"); say("Notifications désactivées sur cet appareil.", "info"); return; }
    let p = Notification.permission;
    if (p === "default") { try { p = await Notification.requestPermission(); } catch (e) {} }
    if (p !== "granted") { say("Notifications bloquées : autorisez-les pour EPO dans les réglages du navigateur.", "warning", 7000); return; }
    ls.set("epo_notif", "1"); say("Notifications activées sur cet appareil.", "success");
  }
  // Message dans l'appli ; notification système en plus si l'appli est en arrière-plan
  function notify(title, body, tag) {
    say(title + (body ? " · " + body : ""), "info", 7000);
    if (!notifOn() || !document.hidden) return;
    const opt = { body, tag: tag || "epo", icon: "./icons/icon-192.png", badge: "./icons/icon-192.png", lang: "fr" };
    if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(r => r.showNotification(title, opt)).catch(() => {});
    else { try { new Notification(title, opt); } catch (e) {} }
  }
  const seen = { get: k => { try { return new Set(JSON.parse(ls.get(k) || "[]")); } catch (e) { return new Set(); } }, set: (k, s) => ls.set(k, JSON.stringify([...s].slice(-300))) };

  // a) Administrateur : nouveaux comptes à valider (appelé par la liste des utilisateurs)
  function pendingAccounts(list) {
    const s = seen.get("epo_seen_pending"), fresh = list.filter(u => !s.has(u.uid));
    list.forEach(u => s.add(u.uid)); seen.set("epo_seen_pending", s);
    if (fresh.length && pendingBoot) notify(fresh.length > 1 ? fresh.length + " nouveaux comptes à valider" : "Nouveau compte à valider", fresh.map(u => u.name).join(", ") + " · Accueil › Utilisateurs", "epo-users");
    pendingBoot = true;
    badge(list.length);
  }
  let pendingBoot = false;
  function badge(n) {
    const t = document.querySelector('.tab[data-tab="ACCUEIL"]'); if (!t) return;
    let b = t.querySelector(".nav-badge"); if (!b) { b = document.createElement("span"); b.className = "nav-badge"; t.appendChild(b); }
    b.textContent = n; b.hidden = !n; b.setAttribute("aria-label", n + " compte(s) à valider");
  }

  // b) Évaluateurs : liste des manœuvrants publiée ; c) PISTER : nouvelles évaluations à reporter
  let unsubs = [];
  function stopWatch() { unsubs.forEach(f => { try { f(); } catch (e) {} }); unsubs = []; }
  function watch() {
    stopWatch();
    const u = user(); if (!u || typeof db === "undefined" || !db) return;
    const t = today();
    if (u.role === "pister") {
      let burst = [], tm = null, first = {};
      const LBL = { evaluations: "MDR", evaluations_ssuap: "SSUAP", evaluations_incendie: null, evaluations_planche: "Planche" };
      const name = (c, r) => c === "evaluations" ? [r.candidateCE, r.solo ? "" : r.candidateSVT].filter(Boolean).join(" / ") : c === "evaluations_ssuap" ? (r.people || []).filter(p => !p.absent).map(p => p.name).join(" / ") : r.name;
      Object.keys(LBL).forEach(c => {
        try {
          unsubs.push(db.collection(c).where("date", ">=", t).onSnapshot(snap => {
            if (!first[c]) { first[c] = true; return; }
            snap.docChanges().forEach(ch => {
              if (ch.type !== "added" || !ch.doc || (ch.doc.metadata && ch.doc.metadata.hasPendingWrites)) return;
              const r = ch.doc.data(); burst.push(`${LBL[c] || ((window.EPO_INCLIBRE && EPO_INCLIBRE.LABEL[r.type]) || r.type)} · ${name(c, r) || "?"}${r.cs ? " (" + r.cs + ")" : ""}`);
            });
            if (burst.length) { clearTimeout(tm); tm = setTimeout(() => { const n = burst.length; notify(n > 1 ? n + " nouvelles évaluations à reporter au PISTER" : "Nouvelle évaluation à reporter au PISTER", burst.slice(0, 4).join(" · ") + (n > 4 ? "…" : ""), "epo-pister"); burst = []; }, 4000); }
          }, () => {}));
        } catch (e) {}
      });
    } else {
      let first = true; const s = seen.get("epo_seen_rosters");
      try {
        unsubs.push(db.collection("rosters").where("date", ">=", t).onSnapshot(snap => {
          snap.docChanges().forEach(ch => {
            if (ch.type === "removed" || !ch.doc || (ch.doc.metadata && ch.doc.metadata.hasPendingWrites)) return;
            const r = ch.doc.data(), sig = ch.doc.id + "@" + (r.updatedAt || "");
            if (s.has(sig)) return; s.add(sig);
            const mine = r.updatedByUid ? r.updatedByUid === u.uid : r.updatedBy === u.name;
            if (first || mine || !(r.names || []).length) return;
            notify("Liste des manœuvrants publiée", `${fmtD(r.date)} · ${r.cs} · ${(r.names || []).length} manœuvrant${(r.names || []).length > 1 ? "s" : ""}${r.updatedBy ? " · par " + r.updatedBy : ""}`, "epo-roster-" + ch.doc.id);
          });
          first = false; seen.set("epo_seen_rosters", s);
        }, () => {}));
      } catch (e) {}
    }
  }
  window.addEventListener("epo:user", e => { if (e.detail) watch(); else stopWatch(); });
  window.addEventListener("epo:logout", () => { stopWatch(); badge(0); pendingBoot = false; });

  window.EPOExtras = { toggleSun, sunOn, toggleNotif, notifOn, notify, pendingAccounts, dictation: !!SR };
})();
