# MVP-E12-F03 · Inscription à une revue par date

**Epic** : MVP-E12 · Édition et saisie liée au référentiel  
**Lot** : MVP  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E12-F01  
**Référence spec** : Revues d'architecture ; ADR

## Story

En tant qu'architecte, je veux inscrire un ADR à une revue en retrouvant la revue par sa date, afin de ne pas connaître son identifiant : c'est la revue qui porte la date.

## Critères d'acceptation

- [ ] « Inscrire à une revue » (fiche ADR) propose un champ de recherche : on tape une date (`2026-12`, `3 décembre`) ou un mot, les revues à venir apparaissent avec leur date et leur instance
- [ ] Les revues closes ne sont pas proposées
- [ ] Depuis une revue, on peut aussi ajouter un ADR à son ordre du jour (recherche d'ADR proposés)
- [ ] La suggestion affiche « 3 décembre 2026 · Design authority » et l'ID en secondaire

## Règles métier

- Une revue est inscriptible tant qu'elle n'est ni tenue ni close.
- L'ID reste la clé technique ; la date est ce que l'utilisateur voit et tape.

## Cas limites

- Deux revues le même jour : distinguées par l'instance.
- Aucune revue à venir : message invitant à en planifier une.

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
