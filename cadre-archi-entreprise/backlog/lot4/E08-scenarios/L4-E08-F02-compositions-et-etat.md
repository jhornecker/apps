# L4-E08-F02 · Compositions et état de la roadmap

**Epic** : L4-E08 · Scénarios  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L4-E08-F01  
**Référence spec** : `docs/spec-roadmap.md` › Scénarios, compositions et clichés › Composition  
**Maquette** : —

## Story

En tant que lecteur, je veux composer la roadmap en choisissant un scénario par portefeuille et voir toujours son état.

## Critères d'acceptation

- [x] Composition par défaut : scénarios élus ; portefeuille sans élu = dates souhaitées
- [x] Changer un sélecteur produit une composition simulée, enregistrable et partageable
- [x] État calculé : officielle, simulée, non arbitrée ; toujours affiché et présent dans tout export

## Règles métier

Règle citée : RG-SCN-03 (l'état de la roadmap est toujours affiché et figure dans tout export). Règles raffinées :

- **Composition** : un choix par portefeuille connu (paramétrage et scénarios) : l'ID d'un scénario ou `souhaite`. Par défaut : le scénario élu, sinon les dates souhaitées.
- **État** (fonction pure) : `simulee` si un portefeuille affiche autre chose que son élu (un scénario non élu, ou `souhaite` alors qu'un élu existe) ; sinon `non_arbitree` si un portefeuille n'a aucun élu ; sinon `officielle`. Les portefeuilles qui expliquent l'état sont rendus avec lui.
- **Simulation** : changer un sélecteur ne modifie aucun scénario ; la composition simulée s'enregistre (`CMP-AAAA-NN`, écrite une fois, titre obligatoire) et se partage par son ID ; son état est recalculé à la lecture.
- Un choix qui désigne un scénario inconnu, archivé ou d'un autre portefeuille est signalé (alerte), jamais refusé ; l'affichage retombe sur le défaut du portefeuille.
- **Export** : l'état est une donnée de la composition (`etat` toujours présent) ; les exports de L4-E09 le reprendront. Aucun export n'est livré ici.

## Cas limites

- Aucun portefeuille : composition vide, état `officielle` (rien à arbitrer), affiché tel quel.
- Portefeuille sans élu mais avec brouillon choisi : `simulee`. Tous élus, un sélecteur sur un autre élu impossible (un seul élu).
- Scénario choisi devenu archivé depuis l'enregistrement : la composition enregistrée l'affiche avec une alerte `choix_invalide` et l'état est recalculé avec le défaut.
- Composition enregistrée sans titre ou avec ID inventé : refusée par le schéma (format), jamais par une règle de fond.

## Questions ouvertes

1. Précédence entre `simulee` et `non_arbitree` quand les deux conditions sont vraies : `simulee` (hypothèse, à confirmer).
2. Une composition enregistrée garde-t-elle son état au jour de l'enregistrement ? Non : seul le cliché fige l'état (F03).

## Définition de terminé

- [x] LLD validé (`docs/lld/L4-E08-F02.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
