# L4-E05-F03 · Décision de priorisation et lien priorise

**Epic** : L4-E05 · Priorisation  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E05-F02, L4-E07-F01  
**Référence spec** : `docs/spec-roadmap.md` › Priorisation des P1 › Décision de priorisation  
**Maquette** : —

## Story

En tant que propriétaire de portefeuille, je veux soumettre le classement au comité, afin que les rangs changent à l'acceptation.

## Critères d'acceptation

- [x] Valider le brouillon crée une décision de type `priorisation` avec un lien `priorise` (rang, priorite) par initiative, le classement précédent et les changements expliqués
- [x] Inscrite à la prochaine séance de l'instance du portefeuille ; rangs mis à jour seulement à l'acceptation
- [x] Un déclassement P1 → P2 passe par la même décision ; l'IA rédige l'argumentaire du corps

## Règles métier

Règles citées : RG-PRI-01.

- Le brouillon est la décision : « valider » la soumet (`soumettreDecision`), l'instance par défaut est le comité du portefeuille.
- L'acceptation écrit `priorite` et `rang` des initiatives citées (rang nul hors P1) ; un refus ne change rien ; tout est validé avant la première écriture.
- Alerte `priorisation_sans_effet` : décision acceptée, la plus récente du portefeuille, dont un lien n'est pas porté par l'initiative.

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

- Sans séance prévue : la validation réussit, l'alerte `aucune_seance_prevue` le dit.
- Initiative disparue, close ou changée de portefeuille entre le brouillon et l'acceptation : ignorée, la décision reste acceptée, alerte.
- P1 non citée : garde son rang ; collision : `rang_en_double`.
- Le brouillon est rafraîchi à la validation (classement précédent et changements).

## Questions ouvertes

1. Renuméroter les rangs de façon contiguë à l'acceptation d'une décision partielle ? Retenu : non, les rangs de la décision s'appliquent tels quels.
2. Une décision soumise en attente bloque-t-elle un nouveau brouillon ? Retenu : non, elle est signalée sur l'écran.

## Définition de terminé

- [x] LLD validé (`docs/lld/L4-E05-F03.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
