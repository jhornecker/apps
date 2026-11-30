# L4-E07-F02 · « Proposer un arbitrage » depuis une alerte, rédaction par l'IA

**Epic** : L4-E07 · Décisions et instances  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (type adr et revue d'architecture : extension Architecture)  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E07-F01, L4-E02-F02  
**Référence spec** : `docs/spec-roadmap.md` › Registre des décisions et instances › Depuis les écrans  
**Maquette** : —

## Story

En tant que lecteur d'une alerte, je veux créer en un clic un brouillon de décision d'arbitrage déjà renseigné.

## Critères d'acceptation

- [x] Depuis une correspondance non tenue ou une adhérence en conflit (cas d'usage `proposerArbitrage` et composant `BoutonProposerArbitrage` livrés ; montage sur les écrans d'alerte reporté à L4-E02-F03 et L4-E03-F03) : brouillon avec les deux initiatives, l'écart et les options calculées
- [x] L'IA rédige le corps ; un humain soumet ; sans IA, corps vide

## Règles métier

Source : `docs/spec-roadmap.md` › « Registre des décisions et instances › Depuis les écrans ». L'écart vient de L4-E02-F02 (correspondance non tenue) ou L4-E03 (adhérence en conflit), qui ne sont pas livrés : le cas d'usage reçoit l'écart déjà calculé.

- Deux initiatives distinctes, une nature d'écart (`dependance_non_tenue`, `adherence_conflit`), un écart en jours facultatif.
- Les **options sont calculées par du code** (décaler, avancer, découper, abandonner, déroger) selon l'état des deux initiatives ; l'IA n'en invente aucune.
- Le brouillon est une décision `arbitrage` en `brouillon` : liens vers les deux initiatives, écart et options enregistrés ; l'IA rédige le corps (brouillon `generePar: assistant`) ; un humain complète puis soumet. Sans assistant, corps vide.
- Rien ne bloque : assistant en échec = brouillon créé quand même, corps vide.

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

Critères testables :

- Étant donné deux initiatives et un écart de 30 jours, quand on propose un arbitrage, alors une décision `arbitrage` `brouillon` existe, liée aux deux initiatives, avec les options calculées dont `decaler` 30 jours.
- Étant donné un assistant, alors le corps est rédigé, `generePar: assistant`, et l'appel est tracé ; sans assistant (ou en échec), le corps est vide et la décision existe.
- Étant donné une initiative `abandonnee`, alors ni `decaler` ni `abandonner` ne la concernent.
- Un lecteur ne peut pas proposer d'arbitrage (refus de rôle).

## Cas limites

- Deux fois la même initiative : refus de validation. Initiative inconnue : `objet_introuvable`.
- Écart inconnu (`null`) : options sans durée.
- Initiative sans lot : pas d'option `decouper`.
- Contenu des initiatives traité comme donnée dans le prompt (balisage, jamais d'instruction).
- Appel répété : deux brouillons (pas de déduplication ; l'humain supprime le superflu) — à confirmer.

## Questions ouvertes

1. Droits : l'architecte seul peut proposer (hypothèse) ; le porteur d'une des deux initiatives pourrait aussi.
2. Éviter les doublons quand un arbitrage brouillon existe déjà pour la paire : non traité.
3. Montage du composant sur les écrans d'alerte : reporté à L4-E02-F03 et L4-E03-F03 (écrans inexistants).

## Définition de terminé

- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
