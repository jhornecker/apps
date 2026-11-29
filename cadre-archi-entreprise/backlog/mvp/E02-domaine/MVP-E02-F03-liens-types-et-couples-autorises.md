# MVP-E02-F03 · Liens typés et couples autorisés

**Epic** : MVP-E02 · Domaine  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E02-F02  
**Référence spec** : Modèle de données › Types de liens

## Story

En tant que développeur, je veux que les liens soient typés avec leurs attributs et que seuls les couples autorisés soient acceptés, afin de garantir l'intégrité du modèle.

## Critères d'acceptation

- [x] Table des couples (source, lien, cible) conforme à la spec
- [x] Schéma d'attributs par type de lien (niveau, bloquant, requis_avant, issue…)
- [x] Un lien hors table est rejeté avec une erreur métier explicite
- [x] Un lien est déclaré dans le fichier de sa source uniquement

## Règles métier

- Spec d'epic `docs/epics/MVP-E02.md` (lot L2).
- `COUPLES` : les 16 couples de la spec (hors capacités, lot 2). `verifierLien`, `erreursLiens`, `liensEntrants`.
- Un lien n'existe que dans l'objet source ; le sens inverse se calcule sur un ensemble d'objets (l'index SQLite le fournira en E03).
- Attributs par type de lien : schémas de `liens.ts` (E02-F02).

## Cas limites

- Lien vers soi-même : refusé (`lien_vers_soi_meme`) ; lien en double (même type et même cible) : refusé (`lien_en_double`).
- Une règle ou un enjeu ne déclare aucun lien (aucun couple ne les a pour source).
- `concerne` a deux cibles autorisées (initiative, application) ; `remplace` relie un ADR à un ADR.
- La cible d'un lien est typée par son ID : un ID mal formé est déjà rejeté par le schéma.

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [x] LLD validé (`docs/lld/MVP-E02-F03.md`) si la chaîne le prévoit
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
