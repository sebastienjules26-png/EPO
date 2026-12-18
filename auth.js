/* ==========================================================================
   EPO · Connexion des évaluateurs
   - Comptes Firebase Authentication (e-mail + mot de passe), un par évaluateur
   - Création du compte à la première connexion : e-mail, mot de passe, grade + nom
   - Compte « en attente » tant que l'administrateur ne l'a pas validé ; désactivable
   - Déverrouillage par empreinte / visage (capteur de l'appareil) à chaque ouverture
   - Fiche des utilisateurs : collection Firestore « users/{uid} »
   ========================================================================== */
(function () {
  "use strict";
  const ADMIN_EMAIL = "sebastien.jules26@gmail.com";
  const AUTH_LIB = "https://www.gstatic.com/firebasejs/9.22.0/firebase-auth-compat.js";
  const $ = id => document.getElementById(id);
  const E = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, del: k => { try { localStorage.removeItem(k); } catch (e) {} } };
  const say = (m, t) => { if (typeof toast === "function") toast(m, t || "info", 6000); };
  const up = s => String(s || "").trim().toLocaleUpperCase("fr-FR");

  let menuDocWired = false;
  let view = "", auth = null, fdb = null, user = null, profile = null, resolveReady = null, unlocked = false, usersUnsub = null, justSigned = false;
  // Session ouverte tant que l'appli n'est pas fermée (réduite = toujours ouverte) : repère en sessionStorage
  const ss = { get: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} }, del: k => { try { sessionStorage.removeItem(k); } catch (e) {} } };
  const ready = new Promise(r => { resolveReady = r; });

  /* ---------- Écran de connexion ---------- */
  function gate() {
    let g = $("authGate");
    if (g) return g;
    g = document.createElement("div");
    g.id = "authGate"; g.className = "auth-gate"; g.setAttribute("role", "dialog"); g.setAttribute("aria-modal", "true");
    g.innerHTML = `<div class="auth-card"><img src="./icons/g2.png" alt="" class="auth-crest"><h1>EPO · Espace évaluation</h1><p class="auth-sub">2e Groupement d’incendie et de secours</p><div id="authBody"></div></div>`;
    document.body.appendChild(g);
    g.addEventListener("submit", onSubmit);
    g.addEventListener("click", onClick);
    return g;
  }
  function show(v, msg) {
    view = v;
    gate().hidden = false; document.body.classList.add("auth-locked");
    const b = $("authBody"), err = msg ? `<p class="auth-err" role="alert">${E(msg)}</p>` : "";
    const views = {
      loading: `<p class="auth-wait">Connexion…</p>`,
      login: `<form data-form="login"><label>Adresse e-mail<input type="email" name="email" autocomplete="username" required></label><label>Mot de passe<input type="password" name="password" autocomplete="current-password" required></label>${err}<button class="btn red block" type="submit">Se connecter</button></form>
        <div class="auth-links"><button type="button" data-go="signup">Créer mon compte</button><button type="button" data-go="reset">Mot de passe oublié ?</button></div>`,
      signup: `<form data-form="signup"><p class="auth-help">Première connexion : créez votre compte. Il sera actif dès que l’administrateur l’aura validé.</p><label>Grade et nom<input type="text" name="name" placeholder="ex : SGT DUPONT" autocomplete="name" required></label><label>Adresse e-mail<input type="email" name="email" autocomplete="username" required></label><label>Mot de passe (6 caractères minimum)<input type="password" name="password" autocomplete="new-password" minlength="6" required></label><label>Confirmer le mot de passe<input type="password" name="password2" autocomplete="new-password" minlength="6" required></label>${err}<button class="btn red block" type="submit">Créer mon compte</button></form>
        <div class="auth-links"><button type="button" data-go="login">J’ai déjà un compte</button></div>`,
      reset: `<form data-form="reset"><p class="auth-help">Saisissez votre adresse : un lien pour choisir un nouveau mot de passe vous sera envoyé.</p><label>Adresse e-mail<input type="email" name="email" autocomplete="username" required></label>${err}<button class="btn red block" type="submit">Envoyer le lien</button></form>
        <div class="auth-links"><button type="button" data-go="login">Retour à la connexion</button></div>`,
      pending: `<div class="auth-state"><b>Compte en attente de validation</b><p>${E(profile && profile.name || "")}<br>L’administrateur doit valider votre compte avant que vous puissiez utiliser EPO. Rouvrez l’appli une fois prévenu.</p></div><div class="auth-links"><button type="button" data-act="recheck">Vérifier à nouveau</button><button type="button" data-act="logout">Se déconnecter</button></div>`,
      disabled: `<div class="auth-state bad"><b>Accès désactivé</b><p>Votre compte n’a plus accès à EPO. Contactez l’administrateur si c’est une erreur.</p></div><div class="auth-links"><button type="button" data-act="logout">Se déconnecter</button></div>`,
      lock: `<div class="auth-state"><b>${E(profile && profile.name || "")}</b><p>Déverrouillez EPO avec votre empreinte, votre visage ou le code de l’appareil.</p></div>${err}<button class="btn red block" type="button" data-act="unlock">Déverrouiller</button><div class="auth-links"><button type="button" data-act="logout">Changer d’utilisateur</button></div>`,
      bio: `<div class="auth-state"><b>Déverrouillage par empreinte</b><p>Voulez-vous ouvrir EPO avec votre empreinte ou votre visage sur cet appareil ? Le mot de passe ne sera plus demandé.</p></div>${err}<button class="btn red block" type="button" data-act="bio-on">Activer</button><div class="auth-links"><button type="button" data-act="bio-later">Plus tard</button></div>`,
      offline: `<div class="auth-state"><b>Connexion impossible</b><p>Le service de connexion ne répond pas. Vérifiez Internet puis réessayez.</p></div><button class="btn red block" type="button" data-act="retry">Réessayer</button>`
    };
    b.innerHTML = views[v] || views.loading;
    // focus sur le premier champ, sans jamais déplacer le curseur d'un champ déjà en cours de saisie
    const f = b.querySelector("input");
    if (f) requestAnimationFrame(() => { const a = document.activeElement; if (!a || a === document.body || !b.contains(a)) f.focus({ preventScroll: true }); });
  }
  function hide() { view = ""; const g = $("authGate"); if (g) g.hidden = true; document.body.classList.remove("auth-locked"); }

  /* ---------- Messages d'erreur Firebase en français ---------- */
  function frErr(e) {
    const c = (e && e.code) || "";
    return ({
      "auth/invalid-email": "Adresse e-mail invalide.",
      "auth/user-not-found": "E-mail ou mot de passe incorrect.",
      "auth/wrong-password": "E-mail ou mot de passe incorrect.",
      "auth/invalid-credential": "E-mail ou mot de passe incorrect.",
      "auth/invalid-login-credentials": "E-mail ou mot de passe incorrect.",
      "auth/email-already-in-use": "Un compte existe déjà avec cette adresse : connectez-vous.",
      "auth/weak-password": "Mot de passe trop court (6 caractères minimum).",
      "auth/too-many-requests": "Trop d’essais : patientez quelques minutes.",
      "auth/network-request-failed": "Pas de connexion Internet.",
      "auth/operation-not-allowed": "La connexion par e-mail n’est pas encore activée dans Firebase."
    })[c] || ("Erreur : " + (c || (e && e.message) || "inconnue"));
  }

  /* ---------- Formulaires ---------- */
  async function onSubmit(ev) {
    ev.preventDefault();
    const f = ev.target, kind = f.dataset.form, v = n => (f.elements[n] ? f.elements[n].value.trim() : "");
    const btn = f.querySelector("button[type=submit]"); if (btn) btn.disabled = true;
    try {
      justSigned = true;
      if (kind === "login") { await auth.signInWithEmailAndPassword(v("email"), f.elements.password.value); }
      else if (kind === "signup") {
        if (!v("name")) throw { code: "x", message: "Renseignez votre grade et nom." };
        if (f.elements.password.value !== f.elements.password2.value) throw { code: "x", message: "Les deux mots de passe sont différents." };
        ls.set("epo_signup_name", up(v("name")));
        await auth.createUserWithEmailAndPassword(v("email"), f.elements.password.value);
      } else if (kind === "reset") {
        await auth.sendPasswordResetEmail(v("email"));
        show("login"); say("Lien envoyé : consultez votre messagerie.", "success"); return;
      }
    } catch (e) {
      justSigned = false;
      show(kind, e.code === "x" ? e.message : frErr(e));
      const nf = $("authBody").querySelector("form");
      if (nf) ["name", "email"].forEach(n => { if (nf.elements[n] && f.elements[n]) nf.elements[n].value = f.elements[n].value; });
    }
  }
  async function onClick(ev) {
    const b = ev.target.closest("button"); if (!b) return;
    if (b.dataset.go) return show(b.dataset.go);
    const a = b.dataset.act;
    if (a === "logout") return logout();
    if (a === "recheck") return onUser(user, true);
    if (a === "retry") return location.reload();
    if (a === "unlock") return unlock();
    if (a === "bio-on") return enableBio();
    if (a === "bio-later") { ls.set(bioKey() + "_later", "1"); return open(); }
  }
  async function logout() {
    if (usersUnsub) { try { usersUnsub(); } catch (e) {} usersUnsub = null; }
    if (selfUnsub) { try { selfUnsub(); } catch (e) {} selfUnsub = null; }
    unlocked = false; profile = null; window.EPO_USER = null; ss.del("epo_open");
    window.dispatchEvent(new Event("epo:logout")); document.body.classList.remove("role-pister", "can-report");
    ["usersCard", "purgeCard", "userChip", "userMenu"].forEach(id => { const el = $(id); if (el) el.remove(); });
    { const tab = $("homeTabUsers"); if (tab) tab.hidden = true; if (typeof showHome === "function") showHome("session"); }
    try { await auth.signOut(); } catch (e) {}
    show("login");
  }

  /* ---------- Fiche utilisateur ---------- */
  const cacheKey = uid => "epo_profile_" + uid;
  async function loadProfile(u, fresh) {
    const ref = fdb.collection("users").doc(u.uid);
    let snap = null;
    try { snap = await ref.get(fresh ? { source: "server" } : undefined); }
    catch (e) { try { snap = await ref.get({ source: "cache" }); } catch (e2) { snap = null; } }
    if (snap && snap.exists) { const p = snap.data(); ls.set(cacheKey(u.uid), JSON.stringify(p)); return p; }
    if (snap && !snap.exists) {
      // première connexion : la fiche est créée (en attente, sauf pour l'administrateur)
      const isAdmin = String(u.email || "").toLowerCase() === ADMIN_EMAIL;
      const p = { email: String(u.email || "").toLowerCase(), name: ls.get("epo_signup_name") || up(String(u.email || "").split("@")[0]), status: isAdmin ? "active" : "pending", role: isAdmin ? "admin" : "user", createdAt: new Date().toISOString() };
      try { await ref.set(p); ls.del("epo_signup_name"); } catch (e) { say("Création de la fiche impossible (" + (e.code || e.message) + ").", "error"); }
      ls.set(cacheKey(u.uid), JSON.stringify(p)); return p;
    }
    try { return JSON.parse(ls.get(cacheKey(u.uid)) || "null"); } catch (e) { return null; }
  }
  async function onUser(u, fresh) {
    user = u;
    if (!u) {
      unlocked = false; ss.del("epo_open");
      // déjà sur un formulaire (saisie en cours) : un retour tardif « non connecté » ne doit pas l'effacer
      if (["login", "signup", "reset"].includes(view) && !gate().hidden) return;
      return show("login");
    }
    show("loading");
    profile = await loadProfile(u, fresh);
    if (!profile) return show("offline");
    if (profile.status === "disabled") { watchSelf(); return show("disabled"); }
    if (profile.status !== "active") { watchSelf(); return show("pending"); }
    if (unlocked || ss.get("epo_open") === u.uid) return open();          // appli seulement réduite : pas de reconnexion
    if (justSigned) { justSigned = false; if (bioPossible && !bioOn() && !ls.get(bioKey() + "_later")) return show("bio"); return open(); }
    // appli rouverte après fermeture : empreinte si activée, sinon mot de passe
    if (bioOn()) return show("lock");
    try { await auth.signOut(); } catch (e) {}
  }
  function open() {
    unlocked = true; hide(); ss.set("epo_open", user.uid);
    window.EPO_USER = { uid: user.uid, email: user.email, name: profile.name, role: profile.role };
    window.dispatchEvent(new CustomEvent("epo:user", { detail: window.EPO_USER }));
    chip(); if (profile.role === "admin") adminPanel();
    watchSelf();
    resolveReady();
  }
  // Fiche du compte suivie en direct : désactivation, validation de grade ou changement de rôle pris en compte sans relancer l'appli
  let selfUnsub = null;
  function watchSelf() {
    if (selfUnsub) { selfUnsub(); selfUnsub = null; }
    if (!fdb || !user) return;
    const uid = user.uid;
    selfUnsub = fdb.collection("users").doc(uid).onSnapshot(snap => {
      if (!user || user.uid !== uid || !snap.exists) return;
      const p = snap.data(); ls.set(cacheKey(uid), JSON.stringify(p));
      const was = profile || {}; profile = p;
      // compte validé (ou réactivé) pendant que l'écran d'attente est affiché : ouverture directe
      if (p.status === "active" && !unlocked && ["pending", "disabled"].includes(view)) return open();
      if (p.status !== "active") { unlocked = false; ss.del("epo_open"); const m = $("userMenu"); if (m) m.remove(); return show(p.status === "disabled" ? "disabled" : "pending"); }
      if (p.name !== was.name || p.role !== was.role) {
        window.EPO_USER = { uid, email: user.email, name: p.name, role: p.role };
        window.dispatchEvent(new CustomEvent("epo:user", { detail: window.EPO_USER }));
        chip();
        if (p.role === "admin" && was.role !== "admin") adminPanel();
        if (was.role === "admin" && p.role !== "admin") {   // profil administrateur retiré : les outils d'administration disparaissent
          if (usersUnsub) { try { usersUnsub(); } catch (e) {} usersUnsub = null; }
          ["usersCard", "purgeCard"].forEach(id => { const el = $(id); if (el) el.remove(); });
          const tab = $("homeTabUsers"); if (tab) tab.hidden = true; if (typeof showHome === "function" && $("home-users") && !$("home-users").hidden) showHome("session");
        }
      }
    }, () => {});
  }

  /* ---------- Déverrouillage biométrique (capteur de l'appareil) ---------- */
  let bioPossible = false;
  const bioKey = () => "epo_bio_" + (user ? user.uid : "");
  const bioOn = () => !!ls.get(bioKey());
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  async function enableBio() {
    try {
      const cred = await navigator.credentials.create({ publicKey: {
        challenge: rnd(32), rp: { name: "EPO · 2e GIS" },
        user: { id: new TextEncoder().encode(user.uid).slice(0, 64), name: user.email, displayName: profile.name || user.email },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
        timeout: 60000, attestation: "none" } });
      ls.set(bioKey(), b64(cred.rawId)); say("Déverrouillage par empreinte activé sur cet appareil.", "success"); open();
    } catch (e) { show("bio", "Activation impossible ou annulée. Vous pouvez réessayer ou choisir « Plus tard »."); }
  }
  async function unlock() {
    try {
      await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: "public-key", id: unb64(ls.get(bioKey())) }], userVerification: "required", timeout: 60000 } });
      open();
    } catch (e) { show("lock", "Déverrouillage annulé ou refusé. Réessayez, ou changez d’utilisateur pour vous connecter avec le mot de passe."); }
  }

  /* ---------- Bandeau utilisateur (en-tête) ---------- */
  function chip() {
    let c = $("userChip");
    if (!c) {
      c = document.createElement("button"); c.id = "userChip"; c.type = "button"; c.className = "user-chip"; c.setAttribute("aria-haspopup", "dialog");
      document.querySelector("header").appendChild(c);
      c.addEventListener("click", e => { e.stopPropagation(); toggleMenu(); });
    }
    c.innerHTML = `<span>${E(profile.name)}</span><small>Mon compte</small>`;
  }

  /* ---------- Mon compte : modifier son grade et nom (changement de grade), se déconnecter ---------- */
  const X = () => window.EPOExtras;
  function toggleMenu(force) {
    let m = $("userMenu");
    if (force === false) { if (m) m.hidden = true; return; }      // fermeture : ne jamais recréer le menu (ex. après déconnexion)
    if (!user || !profile) return;
    if (m && !m.hidden) { m.hidden = true; return; }
    if (!m) {
      m = document.createElement("div"); m.id = "userMenu"; m.className = "user-menu"; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", "Mon compte");
      document.body.appendChild(m);
      m.addEventListener("click", e => e.stopPropagation());
      if (!menuDocWired) { menuDocWired = true; document.addEventListener("click", () => toggleMenu(false)); }
      m.addEventListener("submit", async e => {
        e.preventDefault();
        const v = up(m.querySelector("input").value); if (!v) return;
        if (v === profile.name) return toggleMenu(false);
        try { await setName(user.uid, v); toggleMenu(false); say("Grade et nom mis à jour : " + v + ".", "success"); }
        catch (err) { say(err.code === "permission-denied" ? "Modification refusée par Firebase : demandez à l'administrateur de mettre à jour votre grade." : "Modification impossible (" + (err.code || err.message) + ").", "error"); }
      });
      m.addEventListener("click", async e => {
        const o = e.target.closest("[data-act=sun],[data-act=notif]"); if (!o || !X()) return;
        if (o.dataset.act === "sun") X().toggleSun(); else await X().toggleNotif();
        m.querySelector("[data-act=sun]").setAttribute("aria-pressed", String(X().sunOn())); m.querySelector("[data-act=notif]").setAttribute("aria-pressed", String(X().notifOn()));
      });
      m.addEventListener("click", e => { if (e.target.closest("[data-act=out]") && confirm("Se déconnecter de EPO ?\n\nLes évaluations déjà enregistrées restent dans le suivi.")) { toggleMenu(false); logout(); } });
    }
    m.innerHTML = `<form><b>Mon compte</b><small>${E(user.email)}</small><label>Grade et nom<input type="text" value="${E(profile.name)}" autocomplete="name" required></label><p>En cas de changement de grade, corrigez-le ici : il sera repris dans vos prochaines évaluations.</p><div class="row"><button class="btn sm" type="submit">Enregistrer</button><button class="btn ghost sm" type="button" data-act="out">Se déconnecter</button></div>${profile.role === "pister" ? '<p class="menu-role">Profil PISTER : consultation des suivis et report au PISTER.</p>' : ""}<div class="menu-opts"><button type="button" class="menu-opt" data-act="sun" aria-pressed="${X() && X().sunOn()}"><span>Mode plein soleil</span><small>Contraste renforcé, gros boutons</small><i></i></button><button type="button" class="menu-opt" data-act="notif" aria-pressed="${X() && X().notifOn()}"><span>Notifications</span><small>${profile.role === "admin" ? "Comptes à valider, listes publiées" : profile.role === "pister" ? "Nouvelles évaluations à reporter" : "Listes de manœuvrants publiées"}</small><i></i></button></div></form>`;
    m.hidden = false;
  }
  async function setName(uid, name) {
    await fdb.collection("users").doc(uid).update({ name, updatedAt: new Date().toISOString() });
    if (user && uid === user.uid) {
      profile.name = name; ls.set(cacheKey(uid), JSON.stringify(profile));
      window.EPO_USER = Object.assign({}, window.EPO_USER, { name });
      window.dispatchEvent(new CustomEvent("epo:user", { detail: window.EPO_USER })); chip();
    }
  }

  /* ---------- Administration : validation / désactivation des comptes ---------- */
  function adminPanel() {
    let card = $("usersCard");
    if (!card) {
      const host = $("home-users"); if (!host) return;
      const tab = $("homeTabUsers"); if (tab) tab.hidden = false;
      card = document.createElement("div"); card.id = "usersCard"; card.className = "card users-card";
      card.innerHTML = `<h2><span>Utilisateurs</span></h2><p class="muted">Validez les nouveaux comptes et désactivez ceux des personnels qui quittent le bureau. Les évaluations déjà faites restent dans le suivi.</p><div id="usersList" class="users-list"><p class="muted">Chargement…</p></div>`;
      host.appendChild(card);
      card.addEventListener("change", async e => {
        const sel = e.target.closest("[data-role-of]"); if (!sel) return;
        const lbl = { pister: "PISTER (consultation des suivis et report au PISTER, sans saisie d'évaluation)", admin: "Administrateur (évalue, valide les comptes, choisit les profils et peut libérer de l'espace)", user: "Évaluateur" }[sel.value];
        if (!confirm(`Donner à ${sel.dataset.name} le profil ${lbl} ?`)) { sel.value = sel.dataset.was; return; }
        try { await fdb.collection("users").doc(sel.dataset.roleOf).update({ role: sel.value, updatedAt: new Date().toISOString(), updatedBy: user.email }); say("Profil mis à jour.", "success"); }
        catch (err) { say("Modification impossible (" + (err.code || err.message) + ").", "error"); }
      });
      card.addEventListener("click", async e => {
        const g = e.target.closest("[data-rename]");
        if (g) {
          const v = prompt("Nouveau grade et nom :", g.dataset.name); if (!v || !up(v) || up(v) === g.dataset.name) return;
          try { await setName(g.dataset.rename, up(v)); say("Grade et nom mis à jour.", "success"); } catch (err) { say("Modification impossible (" + (err.code || err.message) + ").", "error"); }
          return;
        }
        const b = e.target.closest("[data-user]"); if (!b) return;
        const uid = b.dataset.user, st = b.dataset.status, nm = b.dataset.name;
        const q = st === "active" ? (b.dataset.was === "pending" ? "Valider le compte de " + nm + " ?" : "Réactiver le compte de " + nm + " ?") : "Désactiver le compte de " + nm + " ?\n\nIl n’aura plus accès à EPO. Ses évaluations restent dans le suivi.";
        if (!confirm(q)) return;
        try { await fdb.collection("users").doc(uid).update({ status: st, updatedAt: new Date().toISOString(), updatedBy: user.email }); say("Compte mis à jour.", "success"); }
        catch (err) { say("Modification impossible (" + (err.code || err.message) + ").", "error"); }
      });
    }
    purgePanel();
    if (usersUnsub) return;
    usersUnsub = fdb.collection("users").onSnapshot(snap => {
      if (!$("usersList")) return;
      const list = []; snap.forEach(d => list.push(Object.assign({ uid: d.id }, d.data())));
      const order = { pending: 0, active: 1, disabled: 2 };
      list.sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3) || String(a.name).localeCompare(String(b.name), "fr"));
      const lab = { pending: "En attente", active: "Actif", disabled: "Désactivé" };
      $("usersList").innerHTML = list.length ? list.map(u => `<div class="user-row ${E(u.status)}"><div><b>${E(u.name)}</b><small>${E(u.email)}${u.uid === user.uid ? " · vous" : ""}</small>${u.uid === user.uid ? `<span class="user-role-me">Administrateur</span>` : `<select class="user-role" data-role-of="${E(u.uid)}" data-name="${E(u.name)}" data-was="${E(u.role || "user")}" aria-label="Profil de ${E(u.name)}"><option value="user"${!["pister", "admin"].includes(u.role) ? " selected" : ""}>Évaluateur</option><option value="pister"${u.role === "pister" ? " selected" : ""}>PISTER (consultation et report)</option><option value="admin"${u.role === "admin" ? " selected" : ""}>Administrateur</option></select>`}</div><span class="user-st">${lab[u.status] || E(u.status)}</span><button class="btn ghost sm" data-rename="${E(u.uid)}" data-name="${E(u.name)}">Grade</button>${u.uid === user.uid ? "<span></span>" : u.status === "active"
        ? `<button class="btn danger sm" data-user="${E(u.uid)}" data-status="disabled" data-name="${E(u.name)}">Désactiver</button>`
        : `<button class="btn sm" data-user="${E(u.uid)}" data-status="active" data-was="${E(u.status)}" data-name="${E(u.name)}">${u.status === "pending" ? "Valider" : "Réactiver"}</button>`}</div>`).join("")
        : '<p class="muted">Aucun utilisateur.</p>';
      const n = list.filter(u => u.status === "pending").length;
      if (X()) X().pendingAccounts(list.filter(u => u.status === "pending"));
      const h = card.querySelector("h2 span"); if (h) h.textContent = n ? `Utilisateurs · ${n} en attente` : "Utilisateurs";
    }, err => { $("usersList").innerHTML = `<p class="muted">Liste indisponible (${E(err.code || err.message)}). Les règles Firebase doivent autoriser la collection « users ».</p>`; usersUnsub = null; });
  }

  /* ---------- Libérer de l'espace : suppression des suivis et listes anciens (administrateur) ---------- */
  const PURGE_SETS = {
    suivis: [["evaluations", "Suivi Incendie · MDR"], ["evaluations_ssuap", "Suivi SSUAP"], ["evaluations_incendie", "Suivis CT1 · CGI · OGC · Transmissions · Encadrement · Remise"], ["evaluations_planche", "Suivi Planche"]],
    listes: [["rosters", "Listes de manœuvrants"]]
  };
  let purgePlan = null;
  const isoDay = d => { const z = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
  // date d'une fiche au format AAAA-MM-JJ (date de la session, sinon date d'enregistrement) ; aucune date lisible : fiche conservée
  function docDay(r) {
    const d = String(r.date || "").trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
    const fr = d.match(/^(\d{2})\/(\d{2})\/(\d{4})$/); if (fr) return `${fr[3]}-${fr[2]}-${fr[1]}`;
    const t = r.timestamp || r.createdAt || r.updatedAt;
    const ms = t && typeof t.toMillis === "function" ? t.toMillis() : (t && t.seconds ? t.seconds * 1000 : Date.parse(t));
    return Number.isFinite(ms) ? isoDay(new Date(ms)) : "";
  }
  function purgePanel() {
    if ($("purgeCard")) return;
    const host = $("home-users"); if (!host) return;
    const card = document.createElement("div"); card.id = "purgeCard"; card.className = "card purge-card";
    card.innerHTML = `<h2><span>Libérer de l’espace</span></h2>
      <p class="muted">Supprime définitivement les évaluations et les listes de manœuvrants plus anciennes que la durée choisie, sur tous les appareils. Les comptes utilisateurs ne sont jamais touchés.</p>
      <div class="purge-grid">
        <label class="purge-field"><span>Supprimer ce qui date de plus de</span>
          <select id="purgeAge"><option value="1">1 mois</option><option value="3">3 mois</option><option value="6">6 mois</option><option value="12" selected>1 an</option><option value="24">2 ans</option><option value="0">Tout, quelle que soit la date</option></select></label>
        <div class="purge-what"><span>Données concernées</span>
          <label class="check"><input type="checkbox" id="purgeSuivis" checked> Suivis (Planche, MDR, SSUAP, CT1, CGI, OGC, Transmissions, Encadrement, Remise)</label>
          <label class="check"><input type="checkbox" id="purgeListes" checked> Listes de manœuvrants</label></div>
      </div>
      <div class="purge-actions"><button type="button" class="btn" id="purgeScan">Compter les éléments à supprimer</button></div>
      <div id="purgeResult" aria-live="polite"></div>`;
    host.appendChild(card);
    card.addEventListener("change", () => { purgePlan = null; $("purgeResult").innerHTML = ""; });
    $("purgeScan").addEventListener("click", purgeScan);
    card.addEventListener("click", e => { if (e.target.closest("#purgeGo")) purgeRun(); });
  }
  function purgeCutoff() {
    const m = Number($("purgeAge").value);
    if (!m) return { day: "9999-12-31", label: "toutes les données" };
    const d = new Date(); d.setMonth(d.getMonth() - m);
    return { day: isoDay(d), label: "les données antérieures au " + d.toLocaleDateString("fr-FR") };
  }
  async function purgeScan() {
    const out = $("purgeResult"), sets = [].concat($("purgeSuivis").checked ? PURGE_SETS.suivis : [], $("purgeListes").checked ? PURGE_SETS.listes : []);
    if (!sets.length) { out.innerHTML = '<p class="purge-note">Cochez au moins un type de données.</p>'; return; }
    if (!navigator.onLine) { out.innerHTML = '<p class="purge-note">Connexion internet nécessaire pour supprimer des données.</p>'; return; }
    const btn = $("purgeScan"); btn.disabled = true; btn.textContent = "Recherche en cours…"; out.innerHTML = "";
    const cut = purgeCutoff(), plan = [];
    try {
      for (const [coll, label] of sets) {
        const snap = await fdb.collection(coll).get();
        const refs = []; snap.forEach(d => { const day = docDay(d.data() || {}); if (day && day < cut.day) refs.push({ id: d.id, coll }); });
        plan.push({ coll, label, refs, total: snap.size });
      }
    } catch (err) { out.innerHTML = `<p class="purge-note">Recherche impossible (${E(err.code || err.message)}).</p>`; btn.disabled = false; btn.textContent = "Compter les éléments à supprimer"; return; }
    btn.disabled = false; btn.textContent = "Compter à nouveau";
    const n = plan.reduce((a, p) => a + p.refs.length, 0);
    purgePlan = { plan, n, cut };
    out.innerHTML = `<ul class="purge-list">${plan.map(p => `<li><span>${E(p.label)}</span><b>${p.refs.length}</b><small>sur ${p.total}</small></li>`).join("")}</ul>` +
      (n ? `<button type="button" class="btn danger block" id="purgeGo">Supprimer définitivement ${n} élément${n > 1 ? "s" : ""}</button>`
         : `<p class="purge-note">Rien à supprimer pour ${E(cut.label)}.</p>`);
  }
  async function purgeRun() {
    if (!purgePlan || !purgePlan.n) return;
    const { plan, n, cut } = purgePlan;
    if (!confirm(`Supprimer définitivement ${n} élément${n > 1 ? "s" : ""} (${cut.label}) ?\n\nCette suppression s’applique à tous les appareils et ne peut pas être annulée.`)) return;
    const go = $("purgeGo"); if (go) { go.disabled = true; go.textContent = "Suppression en cours…"; }
    let done = 0;
    try {
      const all = plan.flatMap(p => p.refs);
      for (let i = 0; i < all.length; i += 400) {
        const b = fdb.batch(); all.slice(i, i + 400).forEach(x => b.delete(fdb.collection(x.coll).doc(x.id))); await b.commit(); done += Math.min(400, all.length - i);
        if (go) go.textContent = `Suppression en cours… ${done}/${n}`;
      }
      // copies locales des listes supprimées sur cet appareil
      plan.filter(p => p.coll === "rosters").forEach(p => p.refs.forEach(x => { try { localStorage.removeItem("epo_roster_" + x.id); } catch (e) {} }));
      purgePlan = null; $("purgeResult").innerHTML = `<p class="purge-note ok">${done} élément${done > 1 ? "s" : ""} supprimé${done > 1 ? "s" : ""}.</p>`;
      say(`${done} élément${done > 1 ? "s" : ""} supprimé${done > 1 ? "s" : ""}.`, "success");
    } catch (err) {
      purgePlan = null; $("purgeResult").innerHTML = `<p class="purge-note">Suppression interrompue après ${done} élément(s) (${E(err.code || err.message)}). Relancez le comptage pour terminer.</p>`;
    }
  }

  /* ---------- Démarrage (appelé par bootCloud une fois Firestore prêt) ---------- */
  function loadLib() {
    if (typeof firebase !== "undefined" && typeof firebase.auth === "function") return Promise.resolve();
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = AUTH_LIB; s.onload = res; s.onerror = () => rej(new Error("auth")); document.head.appendChild(s); });
  }
  async function start(db) {
    fdb = db; show("loading");
    try {
      if (window.PublicKeyCredential && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) bioPossible = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false);
      await loadLib();
      auth = firebase.auth();
      await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});
      auth.onAuthStateChanged(u => onUser(u));
    } catch (e) { show("offline"); }
    return ready;
  }
  window.EPOAuth = { start, ready, logout, get user() { return window.EPO_USER || null; } };
})();
