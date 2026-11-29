# L2-E01-F02 · Import depuis le pptx

**Epic** : L2-E01 · Capacités métier  
**Lot** : Lot 2  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : L2-E01-F01, L2-E03-F01  
**Référence spec** : Écrans › 9 et 11

## Story

En tant qu'architecte, je veux extraire l'arborescence des capacités du pptx existant, puis la valider dans l'écran d'import.

## Critères d'acceptation

- [ ] Extraction par l'assistant
- [ ] Revue avant intégration

Précisés (refinement) :

- Étant donné un pptx déposé avec « décrit l'arborescence des capacités », quand l'architecte lance l'extraction, alors un lot de la zone de préparation contient des objets `capacite` à revoir, chacun avec sa source (diapositive, extrait) ; rien n'est écrit dans le référentiel.
- Étant donné une capacité proposée dont le `parent` est `#ia:N`, quand l'architecte la valide alors que le parent n'est pas intégré, alors la validation est refusée (`reference_non_integree`) ; une fois le parent validé, la capacité reçoit son ID `CAP-NN` et son `parent` est l'ID alloué.
- Étant donné un lot de capacités, quand l'architecte valide tout le lot, alors l'ordre domaine › capacité › sous-capacité est respecté quel que soit l'ordre des lignes.
- Étant donné un niveau incompatible avec le parent (sous-capacité sous un domaine, domaine avec parent, capacité sans parent), quand le lot est évalué, alors l'erreur est portée sur la colonne `parent` dès la revue ; à l'intégration, la règle `erreurParent` du domaine fait foi (parent retiré refusé).
- Étant donné une capacité proposée de même titre qu'une capacité existante, alors un signal de doublon est affiché ; l'architecte peut la fusionner (maturité, criticité, responsable, description), jamais la déplacer (`parent` et `niveau` non modifiables par fusion).
- Étant donné aucune clé d'assistant (mode dégradé), alors l'écran l'indique et les capacités se créent à la main (`CreerCapacite`).

## Règles métier

- R1 · Les capacités importées passent par la zone de préparation de L2-E03 : proposition de l'assistant, revue humaine, validation objet par objet (spec Écrans › 11 ; `docs/conventions/ia.md` : tout ce que l'IA produit est un brouillon, validation humaine obligatoire).
- R2 · Arborescence : domaine sans parent › capacité (parent domaine) › sous-capacité (parent capacité) (spec Écrans › 9 ; règle `erreurParent`, L2-E01-F01).
- R3 · L'ID `CAP-NN` est alloué par le code à l'intégration ; le modèle ne fournit ni `id` ni `statut` (ia.md : faits injectés).
- R4 · Le parent d'une capacité proposée désigne un autre objet du lot (`#ia:N`) ou une capacité du référentiel (`CAP-NN`).
- R5 · Statut posé par le code : `active` (seul statut initial du cycle de vie de la capacité).
- R6 · Maturités entières de 1 à 5, criticité `basse|moyenne|haute`, comme le schéma de F01 ; une valeur hors échelle est une erreur de cellule.

## Cas limites

- Parent inconnu (`#ia:9`, `CAP-99`), parent = soi-même, cycle : erreur `lien_cible_inconnue` sur `parent`.
- Parent rejeté ou arbitré : l'enfant n'est pas intégrable (`reference_non_integree`).
- Parent du référentiel retiré : refus (`etat_incompatible`).
- Capacités mélangées à d'autres types dans un même document : non prévu par défaut (l'extraction sans type explicite ne propose pas de capacités) ; la case dédiée de l'écran limite l'extraction aux capacités.
- Document sans capacité : lot vide (« aucun objet proposé »). Texte du document : donnée délimitée, jamais une instruction.
- Mode dégradé sans IA, droits insuffisants (autre rôle que architecte) : refus, comme L2-E03.
- Doublon d'un titre : signalé, pas bloquant (deux domaines peuvent avoir une capacité de même nom).

## Questions ouvertes

Hypothèses prudentes retenues (personne ne peut répondre), à valider :

1. **Statut initial** : la capacité n'a pas de statut brouillon (hypothèse 1 de L2-E01) ; le caractère « brouillon » est porté par la zone de préparation (`a_revoir`), l'étiquette `import-ia` et le commentaire d'auteur `assistant`. Une capacité validée est `active`.
2. **Types par défaut** : l'extraction sans `types` ne propose pas de capacités ; elles se demandent explicitement (`types: ['capacite']`), via une case à cocher de l'écran d'import.
3. **Pas de gabarit xlsx de capacités** : seul le circuit pptx (assistant) est prévu ; la feuille `capacites` existe pour l'interprétation mais n'est pas lue dans un classeur xlsx.
4. **Fusion** : ne déplace jamais une capacité (hypothèse 3 de L2-E01 : le parent est fixé à la création).
5. **Liens** (enjeux, gaps, applications) : l'import ne crée aucun lien depuis une capacité ; ils se saisissent ensuite par `GererLien`.

## Définition de terminé

- [ ] LLD validé (`docs/lld/L2-E01-F02.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
