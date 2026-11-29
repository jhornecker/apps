# L2-E02-F01 · Matrice TIME 2x2

**Epic** : L2-E02 · Vue TIME  
**Lot** : Lot 2  
**Chaîne d'agents** : refinement → dev (requête + front) → audit (LLD tenu par `docs/epics/L2-E02.md`)  
**Parallélisable** : oui (worktree)  
**Dépend de** : aucune  
**Référence spec** : Écrans › 10. Applications

## Story

En tant qu'architecte, je veux placer les applications sur un 2x2 adéquation fonctionnelle × santé technique.

## Critères d'acceptation

- [ ] Conforme à la maquette 10_applications
- [ ] Changement de classement via ADR

## Règles métier

- Le classement TIME se lit dans un 2x2 adéquation fonctionnelle (vertical) × santé technique (horizontal), chaque application dans son quadrant (spec, Écrans › 10. Applications).
- Quadrants : Migrate (bonne adéquation, technique faible), Invest (bonne, saine), Eliminate (faible, faible), Tolerate (faible, saine) (maquette 10 ; classement TIME de la spec, Types d'objets › application).
- Un changement de classement passe par un ADR (lien `modifie`, spec, Types de liens) : le 2x2 est en lecture seule.
- Le classement enregistré place l'application ; les notes (1 à 5) positionnent le point (hypothèse 2 de l'epic).
- Écran Applications : 2x2 à gauche, liste à droite, note sur l'ADR sous la liste (maquette 10).

## Critères d'acceptation détaillés

- Étant donné une application classée `migrate`, notes 4 et 2, quand j'ouvre Applications, alors son point est dans le quadrant Migrate, libellé du titre.
- Étant donné une application classée `invest` mais notes 2 et 2, alors elle est dans Invest et marquée en écart (quadrant calculé : Eliminate).
- Étant donné une application sans classement, alors elle n'est dans aucun quadrant et figure sous « Non classées ».
- Étant donné une application `decommissionnee`, alors elle n'apparaît nulle part dans le 2x2.
- Étant donné un quadrant vide, alors son titre et sa description restent affichés.
- Étant donné aucune application, alors un état vide s'affiche.
- Étant donné une panne de l'API, alors l'état d'erreur propose de réessayer.
- Quand je lis la page, alors la mention « Un changement de classement TIME passe par un ADR » est visible et aucun geste de reclassement n'existe dans le 2x2.

## Cas limites

- Notes absentes (une ou deux) : point au centre de l'axe concerné, pas d'écart signalé.
- Notes à la limite (3) : bonne note ; 2 : faible.
- Plusieurs applications aux mêmes notes : points non superposés.
- Titre long : tronqué visuellement, texte complet en info-bulle.
- Rôle : tout rôle reconnu lit ; accès sans rôle refusé par le use case.
- Mode sans IA : sans objet.

## Dépendances

Aucune feature. S'appuie sur le type `application` (MVP-E08) et le classement TIME déjà modélisé (L2-E01 pour les capacités).

## Questions ouvertes

Hypothèses 1 à 5 de `docs/epics/L2-E02.md` (seuil 3 sur 5, classement enregistré prioritaire, vue intégrée à Applications, périmètre exclu, pas de glisser-déposer) : à valider, aucune réponse disponible.

## Définition de terminé

- [ ] LLD validé (`docs/lld/L2-E02-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
