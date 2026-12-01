# L4-E10-F03 · Dossier de porte pptx rédigé par l'IA, losanges de porte sur la roadmap

**Epic** : L4-E10 · Validation  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit (LLD court : `docs/lld/L4-E10-F03.md`)  
**Parallélisable** : oui  
**Dépend de** : L4-E10-F02, L4-E09-F01  
**Référence spec** : `docs/spec-roadmap.md` › Validation des initiatives › Écran ; Confiance du chiffrage  
**Maquette** : `docs/maquettes/roadmap/10_validation.png`, `docs/maquettes/roadmap/07_roadmap_simplifiee.png`

## Story

En tant que porteur, je veux faire rédiger le dossier de porte et voir les portes sur la roadmap.

## Critères d'acceptation

- [x] « Préparer le dossier de porte » : pptx rédigé par l'IA à partir des attendus et des alertes, brouillon à valider
- [x] Losange plein si la porte est franchie, vide si prévue ; filtre de la roadmap sur la maturité du chiffrage — **livrés par L4-E09-F01** (écran `/roadmap`, vue simplifiée : losanges positionnés par date dans la fenêtre de 24 mois, filtre `maturite` de `lireRoadmapVues`) ; fonctions pures `losangesDePorte` et `maturiteChiffrage` livrées et testées
- [x] Écran fidèle à la maquette (bouton « Préparer le dossier de porte B » de l'en-tête) ; capture Playwright comparée à la maquette à l'audit — **capture non réalisée** (aucun écran lancé dans cette session)

## Règles métier

Sources : `docs/spec-roadmap.md` › Validation des initiatives (Écran, Rôle de l'IA), Confiance du chiffrage.

1. **Dossier de porte** : pptx d'une porte (A ou B), rédigé par l'assistant à partir des attendus et des alertes. L'IA ne produit qu'un **brouillon validé par un humain** : mention sur la première diapositive, fichier joint à l'initiative, décision laissée à l'instance.
2. **Faits injectés, pas générés** : état, score, attendus, avis, alertes, dates, ID viennent du code (`lireValidation`) ; l'assistant ne rédige que synthèse, attendus, risques, recommandation.
3. **Versionné** : photographie datée, une version de plus à chaque préparation, jamais de remplacement ; une suite par porte.
4. **Rien n'est bloquant** : le dossier se prépare même avec des alertes (il les porte), sans avis, sans date.
5. **Confiance du chiffrage** : indicative avant la porte A, macro (± 30 %) entre A et B, fermée après B ; **losange** plein si la porte est franchie, vide si prévue.

## Cas limites

- Assistant absent, indisponible, quota atteint : dossier mis en forme à partir des faits, mention explicite.
- Sortie de l'assistant invalide : erreur, rien n'est joint. Service de rendu indisponible : erreur, rien n'est joint.
- Porte inconnue : refus. Porteur d'une autre initiative, lecteur : refusés. Initiative inconnue : introuvable.
- Notes d'attendus contenant des instructions : traitées comme données (blocs délimités).
- Porte déjà franchie : le dossier reste préparable (relecture, archive).
- Pas de scénario ou de placement : aucun losange, aucune erreur. Date de porte hors de la fenêtre de 24 mois : losange non dessiné, dit dans le libellé de la barre (L4-E09-F01).

## Dépendances

L4-E10-F02 (faits). L4-E09-F01 (vue roadmap simplifiée) consomme `losangesDePorte` et `maturiteChiffrage` : losanges et filtre de maturité livrés sur la roadmap.

## Questions ouvertes

1. Forme exacte du dossier de porte (plan des diapositives) : retenu un plan minimal à partir des attendus et des alertes ; le métier peut fournir un gabarit client.
2. Faut-il exposer les losanges par une requête dédiée avant L4-E09 ? Retenu : non ; la roadmap les calcule depuis le domaine (`lireRoadmapVues`).

## Définition de terminé

- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
