# Trajectoires — puzzles de physique

Jeu de réflexion en 2D (vue de côté), entièrement jouable au doigt sur iPad :
conduis la bille jusqu'au drapeau en plaçant des objets dans le décor, puis touche **Tester**.

## Jouer

Aucune installation : c'est une page web statique (HTML + Canvas + JavaScript, sans dépendance).

- Ouvrir `index.html` dans un navigateur, ou servir le dossier (`python3 -m http.server`) et ouvrir l'adresse sur l'iPad.
- Sur iPad, dans Safari : *Partager → Sur l'écran d'accueil* pour jouer en plein écran.

## Contenu

- **30 niveaux en 6 chapitres** : Premiers pas (rampes, plateformes), Ressorts, Souffle (ventilateurs),
  Magnétisme (aimants, bille en métal ou en bois), Portails, Grand final (combinaisons).
- **6 objets** : rampe (lisse), plateforme (adhérente, amortit), ressort (propulse selon son plateau),
  ventilateur (souffle dans sa direction), aimant (attire le métal), portail (paire entrée/sortie,
  la bille ressort côté flèche avec sa vitesse).
- **Étoiles** : 3 étoiles selon le nombre d'objets utilisés (objectif affiché en haut), plus des
  **étoiles bonus ✦** à attraper sur certains parcours. Plusieurs solutions sont acceptées.
- **Bac à sable** : tous les objets en quantité illimitée, murs, étoiles, bille (métal/bois) et drapeau déplaçables.
- **Sauvegarde automatique** (localStorage) de la progression, des constructions de chaque niveau et du bac à sable.

## Commandes tactiles

- Glisser un objet depuis la barre du bas vers le décor (ou toucher l'objet pour le poser au centre).
- Toucher un objet pour le sélectionner, le faire glisser pour le déplacer.
- Poignée bleue : rotation (par pas de 5°) — ou rotation à deux doigts. Bouton rouge ✕ : retirer.
  On peut aussi déposer l'objet sur la barre du bas pour le retirer.
- **Tester / Modifier** : lancer la simulation, revenir instantanément à la préparation.
- **Recommencer** relance l'essai, **Annuler** défait la dernière action, **Réinitialiser** vide la construction.
- **Ralenti** : ×1, ×½, ×¼. La trajectoire du dernier essai reste affichée en pointillés.
- **Indice** : montre progressivement une solution en transparence.
- Clavier (facultatif) : Espace = tester, ⌘/Ctrl+Z = annuler, Q/E = pivoter, Suppr = retirer.

## Physique

Moteur maison déterministe à pas fixe (1/480 s) : gravité, collisions bille/capsules, rebonds
(restitution par matériau), frottements, résistance au roulement. Même construction ⇒ même résultat.

## Développement

- `js/core.js` — moteur physique et définitions des objets (partagé navigateur / Node)
- `js/levels.js` — les 30 niveaux, chacun avec une solution de référence (et une « preuve » pour les étoiles bonus)
- `js/render.js` — rendu Canvas ; `js/game.js` — interface, gestes, sauvegarde
- `node tools/check.js` — vérifie que chaque niveau échoue sans objet, que sa solution réussit
  en respectant l'inventaire et les zones interdites, et que toutes les étoiles bonus sont atteignables.
- `tools/solve.js`, `tools/stars.js` — outils de conception (recherche/affinage de solutions) ;
  `tools/shot.js` — captures d'écran via Playwright.
