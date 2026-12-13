# UX-E19-F05 · Routes, verrou de déploiement, maquette réelle

**Epic** : UX-E19 · **Périmètre** : API, BFF, maquette · **LLD** : §§ 8, 9, 12 · **Dépend de** : F02, F03, F04

## Story
En tant qu'architecte, je veux que la carte du Paramétrage appelle le vrai serveur, pour que l'aperçu de la maquette reflète le vrai comportement.

## Critères d'acceptation
- [ ] Deux routes ; 503 `referentiel_en_chargement` pour les autres pendant l'opération.
- [ ] `CADRE_CHARGEMENT=inactif` retire la fonction (réponse `indisponible`) ; mis à `inactif` en production (Q2).
- [ ] La simulation de la maquette est supprimée, les deux routes sortent de `ROUTES_PREVUES_SANS_VRAI_SERVEUR`.
