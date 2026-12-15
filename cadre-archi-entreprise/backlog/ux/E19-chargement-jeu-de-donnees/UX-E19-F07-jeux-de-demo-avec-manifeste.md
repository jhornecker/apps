# UX-E19-F07 · Jeux de démonstration rechargeables

**Epic** : UX-E19 · **Périmètre** : seeds, scripts de génération · **Dépend de** : F05

## Story
En tant qu'architecte, je veux recharger les jeux de démo (assurance, hôpital), pour repartir d'un référentiel propre.

## Contexte
Les zips actuels de `/mnt/project-files/seeds/` n'ont **pas de manifeste** (seulement un LISEZMOI) ; le manifeste est obligatoire au chargement. Il faut les régénérer par l'export.

## Critères d'acceptation
- [ ] Les deux zips de démo sont reproduits avec manifeste et se rechargent sans rejet.
