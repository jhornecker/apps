# UX-E04-F10 · Passage d'exercice

**Epic** : UX-E04 · Campagne budgétaire  
**Périmètre** : extension Budget ; domaine, application, API, front  
**Spec** : § 9 ; décision du porteur sur le run  
**Dépend de** : F01, F02

## Story

En tant qu'architecte, je veux ouvrir l'exercice suivant à partir de l'état de clôture, pour que les engagements et le run se reportent sans ressaisie.

## Critères d'acceptation

- [ ] Commande **ouvrir l'exercice N+1** (architecte), qui crée l'exercice à partir de N (paramètres recopiés, enveloppes à saisir)
- [ ] **Reliquats engagés** → « engagé reconduit » : reste à faire recalculé (part N+1 et au-delà), réestimable ; non re-priorisés par défaut, contestables (arrêt, réduction)
- [ ] **Run induit** des livraisons de N → **run existant** de N+1 (le projet a porté son run nouveau un an : il passe au global), avec le détail par initiative et par nature
- [ ] Initiatives **non retenues** : reprenables dans N+1 sans ressaisie
- [ ] Ouverture tracée (historique de l'exercice) ; un snapshot de clôture de N est pris automatiquement
- [ ] Idempotente : rouvrir N+1 ne double rien

## Critères Étant donné / Quand / Alors

- Étant donné INI-009 étalée avec 146 K€ de report et engagée, quand j'ouvre 2028, alors elle apparaît en tête en « engagé reconduit » pour 146 K€.
- Étant donné INI-001 livrée en 2027 avec 30 K€/an de run, alors le run existant 2028 inclut 30 K€ (TMA).
