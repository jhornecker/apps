# UX-E19-F03 · Remplacement atomique du référentiel

**Epic** : UX-E19 · **Périmètre** : adaptateur `fichiers` · **LLD** : § 7.2 · **Dépend de** : F01

## Story
En tant qu'architecte, je veux que le remplacement réussisse en entier ou pas du tout, pour ne jamais laisser un référentiel à moitié chargé.

## Critères d'acceptation
- [ ] Tout est validé dans un dossier de préparation avant la moindre écriture.
- [ ] Échange des dossiers de la liste blanche (jamais la racine), retour arrière en cas d'échec, reprise au démarrage.
- [ ] Le paramétrage métier du zip est chargé, celui du déploiement et des personnes est conservé (Q1).
