# L3-E02-F03 · Liens, lots, dépendances et portefeuille

**Epic** : L3-E02 · **Lot** : L2 · **Dépend de** : L3-E02-F01

## Story

En tant qu'architecte ou porteur, je veux dire « INI-006 vise le gap G-12, découpe INI-009 en deux lots et fais dépendre le lot 2 de INI-004 » pour que le chat prépare l'ensemble et que je le valide d'un clic.

## Critères d'acceptation

- [ ] Actions `lier` / `delier` limitées aux liens gérables (`LIENS_GERABLES`) ; attributs du lien exigés selon le type
- [ ] Actions `ajouter_lot`, `modifier_lot` (titre, livrables, taille) ; la règle « taille ≥ somme des lots » s'applique
- [ ] Action `declarer_dependance` vers une initiative ou un lot, **jamais vers une décision** ; nature et criticité par défaut proposées
- [ ] Action `rattacher` à un portefeuille ou « non affectée »
- [ ] Plusieurs actions dans une proposition, exécutées dans l'ordre du code, arrêt au premier échec avec compte rendu
- [ ] Les cibles sont résolues par `chercher_references` : un ID inconnu rejette la proposition entière

Précisés :

1. Étant donné deux lots à créer et une dépendance entre eux, alors le lot 2 existe avant la dépendance (ordre du code).
2. Étant donné une dépendance qui crée un cycle, alors l'alerte du domaine s'affiche dans la carte avant confirmation.
3. Étant donné un échec à la 3e action, alors les deux premières restent faites et le compte rendu le dit.
