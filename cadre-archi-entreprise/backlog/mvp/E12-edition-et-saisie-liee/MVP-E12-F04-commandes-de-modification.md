# MVP-E12-F04 · Commandes de modification des objets

**Epic** : MVP-E12 · Édition et saisie liée au référentiel  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E05  
**Référence spec** : Commandes (écriture) ; Typage

## Story

En tant qu'architecte, je veux modifier à la main les champs d'un objet après sa création, afin de corriger ou compléter sans repasser par un import.

## Critères d'acceptation

- [ ] Une commande générique `ModifierObjet` (initiative, ADR, gap, enjeu, non-conformité, revue ; règle et application gardent leurs commandes), validée par le schéma du type
- [ ] Les champs **non modifiables** sont fixés par une liste blanche par type : ID, type, auteur et dates de création et de modification, historique, liens (gérés par leurs commandes dédiées), statut (géré par les transitions du cycle de vie)
- [ ] Chaque modification passe par l'historique (version précédente conservée) et met l'index à jour
- [ ] Rôle contrôlé dans chaque use case ; un porteur ne modifie que ses initiatives ; un ADR décidé n'est plus modifiable que pour ses commentaires
- [ ] Test de refus par commande ; modification d'un champ non modifiable refusée

## Règles métier

- La liste blanche d'un type est la **source** du formulaire de modification (F05) : un seul endroit décrit ce qui est éditable.
- Un objet en statut final (initiative clôturée, ADR décidé, NC levée, revue close) n'est pas modifiable, sauf champs explicitement listés.

## Cas limites

- Modification concurrente : la dernière gagne, l'autre version reste dans l'historique.
- Champ vidé : rejeté si obligatoire, mis à `null` sinon.

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
