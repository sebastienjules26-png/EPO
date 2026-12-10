# PISTER dans EPO

## Le classeur devient l’application

La navigation reprend les onglets du classeur, dans le même ordre : Page de garde, Paramètres, P · Planche, I · Incendie, S · Secours à victime, T · Transmissions, E · Encadrement, R · Remise, Observations, Synthèse globale, Bilan détaillé.

- Page de garde : CS, unité, date, note globale ; ouverture, création, import et partage des dossiers.
- Paramètres : mission, effectifs, PVO, coefficients individuels et Chef de corps, seuils, fonctions applicables (PC d’unité / Centre), grilles de notation.
- Feuilles P, I, S, T, E, R : tableau de tête (inscrits, évalués, moyennes par fonction, ensemble), note du domaine, puis une ligne par personnel et par fonction, saisie directement dans le tableau (cellules bleues). Note et contrôle sont recalculés à chaque saisie. Le bouton ✎ ouvre la fiche complète.
- Observations : débriefing collectif par fonction, moyennes, points relevés dans les fiches à insérer d’un toucher, documentation PVO.
- Synthèse globale : note et niveau, résultats par domaine, points forts de la journée et priorités, personnels sous le seuil Performance, notes par fonction.
- Bilan détaillé : état de la saisie, inscrits, évalués, retenus, note et niveau par fonction et par domaine.

Les feuilles terrain existantes restent disponibles : grille MDR et suivi dans Incendie, grille SSUAP dans Secours à victime. « Récupérer les notes terrain » les reporte dans les feuilles I et S.

## Notation : grille détaillée ou note directe

Chaque évaluateur renseigne son nom dans Paramètres et choisit sa façon de noter les épreuves, enregistrée sur la tablette :
- Note directe /20 : la note est tapée comme dans le classeur Excel ;
- Grille détaillée : chaque critère de la fonction est noté de 0 (non réalisé) à 4 (maîtrisé) ; note = Σ(coef × niveau) / Σ(coef × 4) × 20, arrondie au centième.

Les deux façons restent possibles ligne par ligne (bouton ▦). Une ligne notée avec la grille garde sa grille et son évaluateur ; une note tapée à la main remplace la grille. Les grilles par fonction sont modifiables dans Paramètres et propres au dossier ; les grilles proposées par défaut sont une base de travail à valider.

## Utilisation

Depuis l’accueil, créer un dossier ou importer un classeur au format PISTER (onglets Paramètres, P, I, S, T, E, R). L’import affiche les volumes, les notes recalculées et les éventuels doublons avant de créer une nouvelle copie locale. Il n’écrase jamais un dossier existant.

Chaque domaine propose Évaluation et Suivi. Les fiches terrain INC et SSUAP restent disponibles ; leur sous-onglet Notes PISTER complète les autres fonctions et les notes ILIAS. Le bouton « Utiliser cette session sur le terrain » reprend la date et le CS dans l’accueil, après clôture du brouillon INC éventuel.

« Récupérer les notes terrain » recherche le CS et la date du dossier actif. L’aperçu indique les ajouts, champs vides complétés et conflits. Une note existante différente n’est jamais remplacée. Plusieurs passages pour un même nom et une même fonction nécessitent de choisir la note dans la fiche PISTER ; le rapprochement conserve la première note récupérée et signale les autres.

## Calculs

- Note individuelle mixte : (épreuve × coefficient épreuve + ILIAS × coefficient ILIAS) / somme des coefficients (5 et 1 par défaut).
- Une note absente ou invalide n’est pas assimilée à zéro. Zéro est une note réelle. Les modalités mixtes nécessitent les deux notes.
- Planche : 20, 15, 10 ou Échec = 0. Absents, blessés et dispensés n’entrent pas dans les calculs.
- Les personnels de moins d’un an conservent leurs notes et appréciations dans les fiches ; leurs notes sont exclues de toutes les moyennes collectives. Une modification manuelle de l’ancienneté s’applique aux lignes de ce personnel dans le même dossier.
- Domaine : moyenne simple des fonctions actives ayant une moyenne ; chaque fonction est la moyenne des notes individuelles retenues. Les fonctions vides rendent le bilan provisoire.
- Transmissions : application du bonus/malus PVO au domaine, borné à 0–20.
- Note PISTER : moyenne pondérée des domaines notés (coefficients 1, 2, 2, 1, 2, 1 par défaut).
- La moyenne individuelle retenue est affichée séparément de la note PISTER.
- Les min/max, meilleurs résultats et listes sous 14 et 10 concernent les personnels retenus. Les appréciations des moins d’un an restent incluses dans le débriefing pédagogique.
- Les points récurrents sont comptés par formulation normalisée identique ; pas de synthèse sémantique ou de faits inventés. Le débriefing collectif est rédigé et validé par l’évaluateur.

## Identité et historique

Correspondance par nom complet sans grade, accents ou variations d’espaces. Utiliser nom et prénom pour les homonymes. La fiche personnel présente les dossiers PISTER chargés et, séparément, les passages terrain d’origine pour éviter les doubles comptes. L’ancienneté est propre à la date du dossier.

## Sauvegarde et partage

Les dossiers sont d’abord conservés sur l’appareil (`epo_pister_v1`). Exporter régulièrement une sauvegarde JSON ; elle peut être réimportée comme nouveau dossier. Le mode aperçu utilise un stockage distinct et n’envoie rien au serveur.

Le bouton Partager active la synchronisation du dossier vers la collection Firestore `pister_dossiers` du projet déjà configuré dans EPO. Les règles Firebase existantes doivent autoriser cette collection. Aucun changement de règles ou d’accès n’est réalisé par cette version. Si l’accès est refusé, les données restent locales et le message l’indique ; le partage réel dépend donc de ces permissions.

Les écritures utilisent une transaction avec révision et jeton d’idempotence. Une modification concurrente conserve la copie locale et demande une résolution explicite. Aucun écrasement automatique. Sur un autre appareil, « Charger les dossiers partagés » charge les dossiers accessibles. Ne pas saisir des notes dans un même dossier simultanément sans traiter les conflits signalés.

## Exports

- Excel standard : tableaux de notes et synthèse recalculée, sans limite de capacité du modèle.
- Remplir le modèle PISTER : sélectionner le classeur de référence si nécessaire. Les entrées sont remplacées ; les styles, formules, graphiques et éventuelles parties VBA sont conservés dans le ZIP OOXML. Le fichier demande un recalcul complet dans Excel. Les totaux ne doivent pas être lus depuis un lecteur qui ne recalcule pas les formules.
- Les limites du modèle sont contrôlées avant export. Les anciennetés contradictoires pour un même nom bloquent cet export.
- PDF : Synthèse globale → Bilan PDF / impression, puis « Enregistrer au format PDF » dans la fenêtre d’impression.

Le classeur fourni et ses données nominatives ne sont pas inclus dans le dépôt public. Seuls le code et des tests synthétiques sont publiés.

## Validation

`npm install && npm test` : tests des calculs, exclusions, rapprochements, import, interface DOM, export OOXML et synchronisation simulée. La synchronisation réelle Firebase n’a pas été testée sur les évaluations de production.
