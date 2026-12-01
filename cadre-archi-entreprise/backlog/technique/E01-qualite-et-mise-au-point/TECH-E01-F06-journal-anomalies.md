# TECH-E01-F06 · Journal des anomalies et corrections à l'écran

**Epic** : TECH-E01 · Qualité, dette technique et mise au point  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement (qualification) → dev-back / dev-front (correction) → audit  
**Parallélisable** : oui, par anomalie  
**Dépend de** : TECH-E01-F05 (les anomalies naissent de la recette et de l'usage réel)  
**Référence** : `ANOMALIES.md` (même dossier)

## Story

En tant que responsable de la solution, je veux saisir au fil de l'eau tout ce que je constate dans l'IHM, afin que chaque anomalie soit qualifiée, corrigée avec un test de non-régression, et tracée.

## Fonctionnement

- Le journal vit dans `ANOMALIES.md` : une ligne par anomalie (ID `ANO-001`…, écran, ce qui est constaté, ce qui est attendu, gravité, rôle et jeu de données, capture éventuelle, état).
- Qualification : une anomalie est classée *bug* (le comportement diffère de la spec), *écart maquette*, *ergonomie* (la spec est respectée, l'usage est pénible) ou *évolution* (nouvelle demande, hors epic : elle part au backlog fonctionnel).
- Correction par lots de 2 à 3 anomalies proches (même écran ou même use case), chacune avec un **test qui échoue avant la correction**.
- Une règle de gestion qui s'avère mal spécifiée n'est pas « corrigée » dans le code : elle remonte pour arbitrage (cas RG-DEC-01 et RG-GAT-03).

## Critères d'acceptation

- [ ] `ANOMALIES.md` créé avec le gabarit et alimenté dès le premier accès à l'IHM
- [ ] Chaque anomalie fermée référence son commit, son test et son écran de vérification
- [ ] Un point de situation par semaine : ouvertes / fermées / en arbitrage
- [ ] Les anomalies de sécurité (contrôle d'accès, fuite d'une extension inactive, donnée personnelle) passent en tête, hors lot
- [ ] Les écarts d'accessibilité alimentent F03

## Questions ouvertes

- Faut-il un tableau de suivi hors dépôt (outil de tickets) ? Le dépôt suffit tant que le volume reste faible.
