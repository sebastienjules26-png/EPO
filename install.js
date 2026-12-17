/* No automatic reload: a running evaluation must never be interrupted. */
(() => {
  const button = document.getElementById('installEpo');
  const help = document.getElementById('installHelp');
  let pendingPrompt = null;
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const paint = () => {button.textContent = installed() ? 'Application installée' : 'Installer EPO';button.disabled=!!installed();};
  paint();
  window.addEventListener('beforeinstallprompt', event => {event.preventDefault();pendingPrompt=event;paint();});
  window.addEventListener('appinstalled', () => {pendingPrompt=null;button.textContent='Application installée';button.disabled=true;});
  button.addEventListener('click', async () => {
    if (!pendingPrompt) {help.showModal();return;}
    const prompt=pendingPrompt;pendingPrompt=null;
    try {await prompt.prompt();await prompt.userChoice;} catch {help.showModal();}
  });
  if ('serviceWorker' in navigator && ['https:','http:'].includes(location.protocol)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').then(reg => {
      // Nouvelle version prête : bouton « Mettre à jour » (l'utilisateur choisit le moment, jamais pendant une saisie)
      const notifyUpdate = () => {
        if (!reg.waiting || !navigator.serviceWorker.controller || document.getElementById('epoUpdate')) return;
        const b = document.createElement('button');
        b.id = 'epoUpdate'; b.type = 'button'; b.textContent = 'Nouvelle version · Mettre à jour';
        b.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:9999;background:#14213d;color:#fff;border:0;border-radius:999px;padding:12px 18px;font-weight:800;font-size:14px;box-shadow:0 6px 18px rgba(0,0,0,.25);min-height:44px';
        b.onclick = () => { if (!confirm('Mettre à jour EPO maintenant ?\n\nEnregistrez d’abord une évaluation en cours.')) return; let done = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!done) { done = true; location.reload(); } }); reg.waiting && reg.waiting.postMessage('epo-update'); setTimeout(() => location.reload(), 4000); };
        document.body.appendChild(b);
      };
      // vérifie s'il existe une nouvelle version à l'ouverture et au retour sur l'appli
      reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
      notifyUpdate();
      reg.addEventListener('updatefound', () => {const worker=reg.installing;if(worker)worker.addEventListener('statechange',notifyUpdate);});
    }).catch(() => {if(typeof toast === 'function') toast('Installation hors ligne indisponible. Vous pouvez continuer en ligne.','warning');}));
  }
})();
